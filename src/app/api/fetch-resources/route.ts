import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { GoogleGenAI } from "@google/genai";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

interface YouTubePlaylistItem {
  id?: {
    videoId?: string;
  };
  snippet?: {
    title?: string;
    description?: string;
    channelTitle?: string;
    thumbnails?: {
      default?: { url?: string };
      medium?: { url?: string };
      high?: { url?: string };
    };
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { topicId, topicTitle } = body;

    if (!topicId || !topicTitle) {
      return NextResponse.json(
        { error: "Missing topicId or topicTitle in request body." },
        { status: 400 }
      );
    }

    console.log(`[Fetch-Resources] Processing request for topicId: ${topicId}, title: "${topicTitle}"`);

    // 1. Resolve actual database topic ID
    let actualTopicId = "";

    let dbTopic = await prisma.topic.findUnique({
      where: { id: topicId },
    });

    if (!dbTopic) {
      dbTopic = await prisma.topic.findFirst({
        where: {
          OR: [
            { slug: topicId },
            { title: topicTitle },
            { slug: topicId.toLowerCase().replace(/[^a-z0-9]+/g, "-") }
          ]
        }
      });
    }

    if (dbTopic) {
      actualTopicId = dbTopic.id;
    } else {
      console.log(`[Fetch-Resources] Topic not found in database. Seeding placeholder topic...`);
      
      const domain = await prisma.domain.upsert({
        where: { slug: "general" },
        update: {},
        create: {
          name: "General Engineering",
          slug: "general",
          description: "General engineering roadmaps.",
          summary: "General tracks.",
        }
      });

      let subDomain = await prisma.subDomain.findFirst({
        where: { slug: "general-topics", domainId: domain.id },
      });
      if (!subDomain) {
        subDomain = await prisma.subDomain.create({
          data: {
            name: "General Topics",
            slug: "general-topics",
            domainId: domain.id,
            description: "General learning topics.",
            summary: "General list.",
          }
        });
      }

      const topicSlug = topicId.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const newTopic = await prisma.topic.create({
        data: {
          subDomainId: subDomain.id,
          title: topicTitle,
          slug: topicSlug,
          summary: "Aggregated learning topic.",
          skillLevel: "INTERMEDIATE",
          displayOrder: 1,
        }
      });
      actualTopicId = newTopic.id;
    }

    console.log(`[Fetch-Resources] Resolved database topic ID to: ${actualTopicId}`);

    const session = await getServerSession(authOptions);
    if (session?.user?.id && actualTopicId) {
      try {
        await prisma.enrolledTopic.upsert({
          where: {
            userId_topicId: {
              userId: session.user.id,
              topicId: actualTopicId,
            },
          },
          update: {},
          create: {
            userId: session.user.id,
            topicId: actualTopicId,
          },
        });
        console.log(`[Fetch-Resources] Enrolled user "${session.user.id}" in topic "${actualTopicId}"`);
      } catch (enrollError) {
        console.error("[Fetch-Resources] Enrollment error:", enrollError);
      }
    }

    // 1. Check database cache
    const existingResources = await prisma.resource.findMany({
      where: { topicId: actualTopicId },
    });

    if (existingResources.length > 0) {
      console.log(`[Fetch-Resources] Cache hit: found ${existingResources.length} resources for topicId: ${actualTopicId}`);
      return NextResponse.json({
        resources: existingResources,
        source: "cache",
      });
    }

    console.log(`[Fetch-Resources] Cache miss. Generating search query with Gemini...`);

    // 2. Initialize Gemini API Client
    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      console.error("[Fetch-Resources] GEMINI_API_KEY environment variable is not set.");
      return NextResponse.json(
        { error: "Gemini API key configuration error." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    // 3. Optimize search query using gemini-2.5-flash
    const systemPrompt = `You are a search query optimizer. The user wants to search for programming and software engineering tutorial videos on YouTube.
Your task is to take the given Topic Title and output ONLY an optimized, search-engine-friendly query string.
- Strip away any conversational filler, punctuation, markdown, or greetings.
- Keep only relevant terms needed to find high-quality engineering tutorials.
- Output ONLY the query string, with no other text or explanation.`;

    let optimizedQuery = topicTitle;
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Optimize this topic for a YouTube search: "${topicTitle}"`,
        config: {
          systemInstruction: systemPrompt,
        },
      });

      optimizedQuery = response.text?.trim() || topicTitle;
      console.log(`[Fetch-Resources] Optimized search query: "${optimizedQuery}"`);
    } catch (genError: unknown) {
      const errorMsg = genError instanceof Error ? genError.message : String(genError);
      if (
        errorMsg.includes("429") || 
        errorMsg.toLowerCase().includes("quota exceeded") || 
        errorMsg.toLowerCase().includes("rate limit")
      ) {
        console.warn(`[Fetch-Resources] Gemini rate limited. Falling back to raw title string.`);
      } else {
        console.error(`[Fetch-Resources] Unexpected error during search query optimization:`, genError);
      }
      optimizedQuery = topicTitle;
    }

    // 4. Fetch YouTube search results
    const youtubeApiKey = process.env.YOUTUBE_API_KEY || "";
    if (!youtubeApiKey) {
      console.error("[Fetch-Resources] YOUTUBE_API_KEY environment variable is not set.");
      return NextResponse.json(
        { error: "YouTube API key configuration error." },
        { status: 500 }
      );
    }

    const encodedQuery = encodeURIComponent(optimizedQuery);
    const youtubeUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodedQuery}&type=video&maxResults=5&videoEmbeddable=true&key=${youtubeApiKey}`;

    console.log(`[Fetch-Resources] Fetching from YouTube API...`);
    const youtubeResponse = await fetch(youtubeUrl);
    
    if (!youtubeResponse.ok) {
      const errorText = await youtubeResponse.text();
      console.error(`[Fetch-Resources] YouTube API returned status ${youtubeResponse.status}: ${errorText}`);
      return NextResponse.json(
        { error: "Failed to fetch resources from YouTube." },
        { status: 502 }
      );
    }

    const youtubeData = await youtubeResponse.json();
    const items = youtubeData.items || [];

    if (items.length === 0) {
      console.log(`[Fetch-Resources] No video resources found on YouTube for query: "${optimizedQuery}"`);
      return NextResponse.json({
        resources: [],
        source: "network",
      });
    }

    // 5. Transform items into Prisma schema Resource objects
    const resourcesData = items.map((item: YouTubePlaylistItem) => {
      const videoId = item.id?.videoId || "";
      const snippet = item.snippet || {};
      const title = snippet.title || "No Title";
      const url = `https://www.youtube.com/embed/${videoId}`;
      const thumbnail = snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || null;
      const author = snippet.channelTitle || null;
      const source = "YouTube";
      const summary = snippet.description || null;

      return {
        topicId: actualTopicId,
        type: "YOUTUBE" as const,
        title,
        url,
        thumbnail,
        author,
        source,
        summary,
      };
    });

    console.log(`[Fetch-Resources] Saving ${resourcesData.length} new resources to the database...`);

    // 6. Write resources to the database
    await prisma.resource.createMany({
      data: resourcesData,
    });

    // 7. Retrieve the newly saved resources (this ensures we have the auto-generated CUID IDs)
    const newlySavedResources = await prisma.resource.findMany({
      where: { topicId: actualTopicId },
    });

    console.log(`[Fetch-Resources] Successfully saved and returning resources from network.`);

    return NextResponse.json({
      resources: newlySavedResources,
      source: "network",
    });

  } catch (error: unknown) {
    console.error(`[Fetch-Resources] Error in handler:`, error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error.";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

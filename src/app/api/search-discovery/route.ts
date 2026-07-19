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
    const { searchQuery } = body;

    if (!searchQuery || typeof searchQuery !== "string" || !searchQuery.trim()) {
      return NextResponse.json(
        { error: "Missing or invalid searchQuery in request body." },
        { status: 400 }
      );
    }

    const cleanQuery = searchQuery.trim();
    const querySlug = cleanQuery.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    console.log(`[Search-Discovery] Received search query: "${cleanQuery}" (slug: "${querySlug}")`);

    // 1. Check if a topic matches the query closely
    const matchedTopic = await prisma.topic.findFirst({
      where: {
        OR: [
          { title: { equals: cleanQuery, mode: "insensitive" } },
          { slug: { equals: querySlug, mode: "insensitive" } },
          { title: { contains: cleanQuery, mode: "insensitive" } },
          { slug: { contains: querySlug, mode: "insensitive" } },
        ],
      },
      include: {
        resources: true,
      },
    });

    const session = await getServerSession(authOptions);

    if (matchedTopic) {
      console.log(`[Search-Discovery] Cache hit: topic "${matchedTopic.title}" closely matches query. Returning existing ${matchedTopic.resources.length} resources.`);
      
      // Auto-enroll user if logged in
      if (session?.user?.id) {
        try {
          await prisma.enrolledTopic.upsert({
            where: {
              userId_topicId: {
                userId: session.user.id,
                topicId: matchedTopic.id,
              },
            },
            update: {},
            create: {
              userId: session.user.id,
              topicId: matchedTopic.id,
            },
          });
          console.log(`[Search-Discovery] Enrolled user "${session.user.id}" in topic "${matchedTopic.id}"`);
        } catch (enrollError) {
          console.error("[Search-Discovery] Enrollment error:", enrollError);
        }
      }

      return NextResponse.json({
        resources: matchedTopic.resources,
        topic: {
          id: matchedTopic.id,
          title: matchedTopic.title,
          slug: matchedTopic.slug,
          summary: matchedTopic.summary,
          skillLevel: matchedTopic.skillLevel,
        },
        source: "database",
      });
    }

    console.log(`[Search-Discovery] Cache miss: no matching topic found. Initializing AI generation flow...`);

    // 2. Initialize Gemini API Client
    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      console.error("[Search-Discovery] GEMINI_API_KEY is not configured.");
      return NextResponse.json(
        { error: "Gemini API key is not configured in server environment." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    // 3. Generate clean title and 1-sentence description using gemini-2.5-flash
    const systemPrompt = `You are an educational curriculum assistant. The user wants to learn about a topic search query.
Generate a clean, clear, academic title for this topic (properly capitalized) and a clean 1-sentence description summarizing it.
Output ONLY a raw, valid JSON object with no markdown wrappers, conversational text, or explanation.
The JSON object must have exactly these keys:
{
  "title": "Clean, descriptive topic title",
  "description": "A concise, informative 1-sentence description of the topic."
}`;

    let generatedTitle = cleanQuery;
    let generatedDescription = `On-demand resource track for ${cleanQuery}.`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Generate a clean title and a 1-sentence description for the topic query: "${cleanQuery}"`,
        config: {
          systemInstruction: systemPrompt,
        },
      });

      let responseText = response.text?.trim() || "";
      console.log(`[Search-Discovery] Gemini raw response: "${responseText}"`);

      if (responseText.startsWith("```")) {
        responseText = responseText
          .replace(/^```json\s*/, "")
          .replace(/^```\s*/, "")
          .replace(/\s*```$/, "");
      }
      responseText = responseText.trim();

      const parsed = JSON.parse(responseText);
      if (parsed.title && parsed.description) {
        generatedTitle = parsed.title;
        generatedDescription = parsed.description;
      }
    } catch (geminiError: unknown) {
      console.warn(`[Search-Discovery] Gemini generation failed or timed out. Falling back to defaults.`, geminiError);
    }

    console.log(`[Search-Discovery] Topic resolved -> Title: "${generatedTitle}", Description: "${generatedDescription}"`);

    // 4. Ensure global domain "On-Demand Discoveries" and subdomain "Discoveries" exist
    const domainName = "On-Demand Discoveries";
    const domainSlug = "on-demand-discoveries";
    const domain = await prisma.domain.upsert({
      where: { slug: domainSlug },
      update: {},
      create: {
        name: domainName,
        slug: domainSlug,
        description: "Explore on-demand AI discovered topics and resources.",
        summary: "On-demand educational topics.",
      },
    });

    const subDomainName = "On-Demand Topics";
    const subDomainSlug = "on-demand-topics";
    let subDomain = await prisma.subDomain.findFirst({
      where: { slug: subDomainSlug, domainId: domain.id },
    });

    if (!subDomain) {
      subDomain = await prisma.subDomain.create({
        data: {
          name: subDomainName,
          slug: subDomainSlug,
          domainId: domain.id,
          description: "Topics generated on-the-fly from search queries.",
          summary: "On-demand discovered topics.",
        },
      });
    }

    // 5. Insert new topic into database
    const newTopicSlug = generatedTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    
    // Resolve duplicate slugs by suffixing a counter
    let finalTopicSlug = newTopicSlug;
    let counter = 1;
    while (await prisma.topic.findFirst({ where: { slug: finalTopicSlug } })) {
      finalTopicSlug = `${newTopicSlug}-${counter}`;
      counter++;
    }

    const newTopic = await prisma.topic.create({
      data: {
        subDomainId: subDomain.id,
        title: generatedTitle,
        slug: finalTopicSlug,
        summary: generatedDescription,
        skillLevel: "INTERMEDIATE",
        displayOrder: 1,
      },
    });

    console.log(`[Search-Discovery] Created new topic in DB: "${newTopic.title}" (ID: ${newTopic.id}, Slug: ${newTopic.slug})`);

    // Auto-enroll user if logged in
    if (session?.user?.id) {
      try {
        await prisma.enrolledTopic.upsert({
          where: {
            userId_topicId: {
              userId: session.user.id,
              topicId: newTopic.id,
            },
          },
          update: {},
          create: {
            userId: session.user.id,
            topicId: newTopic.id,
          },
        });
        console.log(`[Search-Discovery] Enrolled user "${session.user.id}" in new topic "${newTopic.id}"`);
      } catch (enrollError) {
        console.error("[Search-Discovery] Enrollment error for new topic:", enrollError);
      }
    }

    // 6. Fetch 5 embeddable video elements using the YouTube Search API
    const youtubeApiKey = process.env.YOUTUBE_API_KEY || "";
    if (!youtubeApiKey) {
      console.error("[Search-Discovery] YOUTUBE_API_KEY is not configured.");
      return NextResponse.json(
        { error: "YouTube API key configuration error on server." },
        { status: 500 }
      );
    }

    const encodedQuery = encodeURIComponent(generatedTitle);
    const youtubeUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodedQuery}&type=video&maxResults=5&videoEmbeddable=true&key=${youtubeApiKey}`;

    console.log(`[Search-Discovery] Fetching videos from YouTube for query: "${generatedTitle}"`);
    const youtubeResponse = await fetch(youtubeUrl);

    if (!youtubeResponse.ok) {
      const errorText = await youtubeResponse.text();
      console.error(`[Search-Discovery] YouTube API returned status ${youtubeResponse.status}: ${errorText}`);
      return NextResponse.json(
        { error: "Failed to fetch resources from YouTube." },
        { status: 502 }
      );
    }

    const youtubeData = await youtubeResponse.json();
    const items: YouTubePlaylistItem[] = youtubeData.items || [];

    if (items.length === 0) {
      console.log(`[Search-Discovery] No videos returned from YouTube API.`);
      return NextResponse.json({
        resources: [],
        topic: {
          id: newTopic.id,
          title: newTopic.title,
          slug: newTopic.slug,
          summary: newTopic.summary,
          skillLevel: newTopic.skillLevel,
        },
        source: "gemini-youtube-empty",
      });
    }

    // 7. Map items to Resource schema and batch-insert
    const resourcesData = items.map((item) => {
      const videoId = item.id?.videoId || "";
      const snippet = item.snippet || {};
      const title = snippet.title || "No Title";
      const url = `https://www.youtube.com/embed/${videoId}`;
      const thumbnail = snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || null;
      const author = snippet.channelTitle || null;
      const source = "YouTube";
      const summary = snippet.description || null;

      return {
        topicId: newTopic.id,
        type: "YOUTUBE" as const,
        title,
        url,
        thumbnail,
        author,
        source,
        summary,
      };
    });

    console.log(`[Search-Discovery] Inserting ${resourcesData.length} resources into Supabase via Prisma...`);
    await prisma.resource.createMany({
      data: resourcesData,
    });

    // 8. Fetch and return the newly created resources with database IDs
    const newlyCreatedResources = await prisma.resource.findMany({
      where: { topicId: newTopic.id },
    });

    console.log(`[Search-Discovery] Operation complete. Returning ${newlyCreatedResources.length} newly discovered resources.`);

    return NextResponse.json({
      resources: newlyCreatedResources,
      topic: {
        id: newTopic.id,
        title: newTopic.title,
        slug: newTopic.slug,
        summary: newTopic.summary,
        skillLevel: newTopic.skillLevel,
      },
      source: "gemini-youtube",
    });

  } catch (error: unknown) {
    console.error(`[Search-Discovery] Unhandled error:`, error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error.";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

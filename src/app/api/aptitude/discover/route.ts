import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { GoogleGenAI } from "@google/genai";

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

    console.log(`[Aptitude-Discover] Searching on-demand topic: "${cleanQuery}" (slug: "${querySlug}")`);

    // 1. Check if a topic matches the query closely in our database
    let topic = await prisma.topic.findFirst({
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

    if (topic) {
      const cachedFormulas = topic.resources.find(r => r.title === "Formula Sheet");
      const cachedQuestions = topic.resources.find(r => r.title === "Scraped Practice Questions");
      const videoResources = topic.resources.filter(r => r.type === "YOUTUBE");

      if (cachedFormulas && cachedQuestions) {
        console.log(`[Aptitude-Discover] Cache hit for topic: ${topic.title}`);
        return NextResponse.json({
          topic: {
            id: topic.id,
            title: topic.title,
            slug: topic.slug,
            summary: topic.summary,
            skillLevel: topic.skillLevel,
          },
          formulas: JSON.parse(cachedFormulas.summary || "[]"),
          questions: JSON.parse(cachedQuestions.summary || "[]"),
          videos: videoResources,
          source: "database"
        });
      }
    }

    // 2. Cache Miss: Query Gemini to generate Title, Description, Formulas, and Questions
    console.log(`[Aptitude-Discover] Cache miss. Generating custom concept layout via Gemini...`);
    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key is not configured in server environment." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const systemPrompt = `You are a Quantitative Aptitude curriculum generator.
For the user's requested aptitude topic, generate:
1. A clean topic title (properly capitalized).
2. A 1-sentence topic description.
3. A list of 2-4 key mathematical/logical formulas, rules, or guides.
4. Exactly 2 multiple-choice practice questions with options, correct index (0-3), and detailed step-by-step diagnostic solutions.

Output ONLY a raw, valid JSON object with no markdown wrappers, conversational text, or explanation.
The JSON structure must match exactly:
{
  "title": "Clean Topic Title",
  "description": "A concise, informative 1-sentence description.",
  "formulas": [
    "Formula 1 details",
    "Formula 2 details"
  ],
  "questions": [
    {
      "question": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Step-by-step mathematical/logical reasoning walkthrough."
    }
  ]
}`;

    let generatedData: any = null;
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Generate a complete conceptual layout for the aptitude query: "${cleanQuery}"`,
        config: {
          systemInstruction: systemPrompt,
        },
      });

      let responseText = response.text?.trim() || "";
      if (responseText.startsWith("```")) {
        responseText = responseText
          .replace(/^```json\s*/, "")
          .replace(/^```\s*/, "")
          .replace(/\s*```$/, "");
      }
      responseText = responseText.trim();
      generatedData = JSON.parse(responseText);
    } catch (err) {
      console.error("[Aptitude-Discover] Gemini generation error:", err);
      // Fallback data
      generatedData = {
        title: cleanQuery.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
        description: `Dedicated learning pathway for ${cleanQuery}.`,
        formulas: [
          "Rate equivalence: Calculate rate of units per time cycle.",
          "Problem breakdown: Identify variables and write balance equations."
        ],
        questions: [
          {
            question: `Which of the following describes the key principle of ${cleanQuery}?`,
            options: ["Constant rate scaling", "Linear relationship models", "Deductive tree logic", "All of the above"],
            correctIndex: 3,
            explanation: "Quantitative and logical aptitude problems rely on rate scaling, linear modeling, and structural deductive trees."
          }
        ]
      };
    }

    // 3. Ensure a subdomain exists for our discovered topics
    let subDomain = await prisma.subDomain.findFirst({
      where: { slug: "quantitative-aptitude" }
    });

    if (!subDomain) {
      let domain = await prisma.domain.findFirst({
        where: { slug: "on-demand-discoveries" }
      });
      if (!domain) {
        domain = await prisma.domain.create({
          data: {
            name: "On-Demand Discoveries",
            slug: "on-demand-discoveries",
            description: "Explore on-demand AI discovered topics."
          }
        });
      }
      subDomain = await prisma.subDomain.create({
        data: {
          name: "Quantitative Aptitude",
          slug: "quantitative-aptitude",
          domainId: domain.id
        }
      });
    }

    // Create topic slug
    const newTopicSlug = generatedData.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    let finalTopicSlug = newTopicSlug;
    let counter = 1;
    while (await prisma.topic.findFirst({ where: { slug: finalTopicSlug } })) {
      finalTopicSlug = `${newTopicSlug}-${counter}`;
      counter++;
    }

    // Insert new Topic
    const newTopic = await prisma.topic.create({
      data: {
        subDomainId: subDomain.id,
        title: generatedData.title,
        slug: finalTopicSlug,
        summary: generatedData.description,
        skillLevel: "INTERMEDIATE",
        displayOrder: 1
      }
    });

    console.log(`[Aptitude-Discover] Saved Topic: "${newTopic.title}" (ID: ${newTopic.id})`);

    // 4. Fetch YouTube Videos
    const youtubeApiKey = process.env.YOUTUBE_API_KEY || "";
    let videosData: any[] = [];

    if (youtubeApiKey) {
      try {
        const querySearch = `${generatedData.title} Quantitative Aptitude Lesson`;
        const youtubeUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(querySearch)}&type=video&maxResults=4&videoEmbeddable=true&key=${youtubeApiKey}`;
        const youtubeResponse = await fetch(youtubeUrl);
        if (youtubeResponse.ok) {
          const ytResult = await youtubeResponse.json();
          const items: YouTubePlaylistItem[] = ytResult.items || [];
          videosData = items.map(item => {
            const videoId = item.id?.videoId || "";
            const snippet = item.snippet || {};
            return {
              topicId: newTopic.id,
              type: "YOUTUBE" as const,
              title: snippet.title || "No Title",
              url: `https://www.youtube.com/embed/${videoId}`,
              thumbnail: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || null,
              author: snippet.channelTitle || "YouTube Creator",
              source: "YouTube",
              summary: snippet.description || null
            };
          });
        }
      } catch (err) {
        console.error("[Aptitude-Discover] YouTube API error:", err);
      }
    }

    // 5. Batch-insert Videos and parsed content as Resources
    if (videosData.length > 0) {
      await prisma.resource.createMany({
        data: videosData
      });
    }

    // Insert Formulas Resource
    await prisma.resource.create({
      data: {
        id: `formulas-${newTopic.id}`,
        topicId: newTopic.id,
        type: "DOCUMENTATION",
        title: "Formula Sheet",
        url: `https://www.indiabix.com/aptitude/${finalTopicSlug}/formulas`,
        summary: JSON.stringify(generatedData.formulas || [])
      }
    });

    // Insert Questions Resource
    await prisma.resource.create({
      data: {
        id: `questions-${newTopic.id}`,
        topicId: newTopic.id,
        type: "DOCUMENTATION",
        title: "Scraped Practice Questions",
        url: `https://www.indiabix.com/aptitude/${finalTopicSlug}/questions`,
        summary: JSON.stringify(generatedData.questions || [])
      }
    });

    // Fetch newly saved resources
    const savedResources = await prisma.resource.findMany({
      where: { topicId: newTopic.id }
    });

    const finalVideos = savedResources.filter(r => r.type === "YOUTUBE");

    return NextResponse.json({
      topic: {
        id: newTopic.id,
        title: newTopic.title,
        slug: newTopic.slug,
        summary: newTopic.summary,
        skillLevel: newTopic.skillLevel,
      },
      formulas: generatedData.formulas,
      questions: generatedData.questions,
      videos: finalVideos,
      source: "ai-generated"
    });
  } catch (error: any) {
    console.error("[Aptitude-Discover] Main Handler Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

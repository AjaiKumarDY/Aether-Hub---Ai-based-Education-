import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { GoogleGenAI } from "@google/genai";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in to access the AI Copilot." },
        { status: 401 }
      );
    }

    // 1. Fetch user's historical topic enrollment records from Supabase
    const enrollments = await prisma.enrolledTopic.findMany({
      where: { userId: session.user.id },
      include: {
        topic: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const topicTitles = enrollments.map((e) => e.topic.title);

    // 2. Parse query parameters for generateMap flag
    const { searchParams } = new URL(req.url);
    const generateMap = searchParams.get("generateMap") === "true";

    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      console.error("[AI-Assistant] GEMINI_API_KEY is not configured.");
      return NextResponse.json(
        { error: "Gemini API key is not configured in server environment." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    if (generateMap) {
      console.log(`[AI-Assistant] Generating Mermaid.js knowledge map for user: "${session.user.id}"`);

      const systemInstruction = `You are a curriculum mindmap generator.
Analyze the user's learning history (enrolled topics list) and generate a visual flowchart as a Mermaid.js diagram (graph TD).
- Show how their enrolled topics logically connect or sequence together.
- Suggest 1-2 new logical next step topics they should study, connecting them to their existing topics.
- Keep the flowchart clean, structured, and easy to read.
- Output ONLY the raw Mermaid.js text starting with 'graph TD;'.
- Do NOT wrap in markdown code blocks (like \`\`\`mermaid or \`\`\`), and write NO explanations, descriptions, or conversational text.`;

      const prompt = `User's enrolled learning history: ${JSON.stringify(topicTitles)}.
Generate a flowchart using these topics, displaying logical prerequisites and suggesting new topics.`;

      let mapText = "";
      try {
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
          config: {
            systemInstruction,
          },
        });

        mapText = response.text?.trim() || "";
        if (mapText.startsWith("```")) {
          mapText = mapText
            .replace(/^```mermaid\s*/, "")
            .replace(/^```json\s*/, "")
            .replace(/^```\s*/, "")
            .replace(/\s*```$/, "");
        }
        mapText = mapText.trim();
      } catch (geminiErr: any) {
        console.error("[AI-Assistant] Gemini mindmap error, falling back to static map:", geminiErr);
        // Fallback static map
        if (topicTitles.length > 0) {
          mapText = `graph TD;\n  ${topicTitles.map((t, idx) => `T${idx}["${t}"]`).join(" --> ")};\n  T${topicTitles.length - 1} --> Next["Suggested Next Step"];`;
        } else {
          mapText = `graph TD;\n  Start["No enrolled topics yet"] --> Search["Search your first topic!"];`;
        }
      }

      return NextResponse.json({ map: mapText });
    } else {
      // Conversational Study Copilot
      const body = await req.json();
      const { message } = body;

      if (!message || typeof message !== "string" || !message.trim()) {
        return NextResponse.json(
          { error: "Missing or invalid message in request body." },
          { status: 400 }
        );
      }

      console.log(`[AI-Assistant] Answering copilot chat for user: "${session.user.id}"`);

      const systemInstruction = `You are a helpful, encouraging, and intelligent AI Study Copilot named AETHER COPILOT.
Your goal is to answer learning questions, suggest study plans, and guide users on their engineering roadmap.
You have access to the user's historical topic enrollment records (their study history). Reference their enrolled topics when advising them!
User's learning history (enrolled topics): ${JSON.stringify(topicTitles)}.
Keep your answers concise, structured, and focused on helping them learn. Always use high-tech terms, proper headings, and clean markdown.`;

      const prompt = `User message: "${message.trim()}"`;

      let reply = "";
      try {
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
          config: {
            systemInstruction,
          },
        });
        reply = response.text?.trim() || "I apologize, but I could not formulate a response.";
      } catch (geminiErr: any) {
        console.error("[AI-Assistant] Gemini chat error:", geminiErr);
        reply = "AETHER connection error. I am currently offline. Please try again in a moment.";
      }

      return NextResponse.json({ reply });
    }
  } catch (error: any) {
    console.error("[AI-Assistant-API] Error:", error);
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}

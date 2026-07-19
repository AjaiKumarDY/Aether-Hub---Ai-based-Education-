import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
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

    console.log(`[Quiz-Generation] Generating quiz for topic: "${topicTitle}" (ID: ${topicId})`);

    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      console.error("[Quiz-Generation] GEMINI_API_KEY is not configured.");
      return NextResponse.json(
        { error: "Gemini API key is not configured in server environment." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const systemPrompt = `You are an educational quiz generation assistant.
The user wants to take a multiple-choice quiz on the topic: "${topicTitle}".
Generate exactly 5 high-quality, relevant multiple-choice questions for this topic.
Each question must have exactly 4 choices (options) and a single correct option.
Output ONLY a raw JSON array of objects representing these questions. Do not wrap in markdown code blocks, and write no other text.
The JSON array must strictly match this schema:
[
  {
    "question": "What is the primary function of ...?",
    "options": [
      "Option 0 description",
      "Option 1 description",
      "Option 2 description",
      "Option 3 description"
    ],
    "correctIndex": number // integer from 0 to 3 corresponding to the correct option index in the options array
  }
]`;

    let quizQuestions: QuizQuestion[] = [];
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Generate a 5-question quiz for the topic: "${topicTitle}"`,
        config: {
          systemInstruction: systemPrompt,
        },
      });

      let text = response.text?.trim() || "";
      if (text.startsWith("```")) {
        text = text.replace(/^```json\s*/, "").replace(/^```\s*/, "").replace(/\s*```$/, "");
      }
      text = text.trim();

      const parsed = JSON.parse(text);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Validate question structure
        quizQuestions = parsed.map((item: any) => {
          const q = String(item.question || "Invalid Question");
          const opts = Array.isArray(item.options) ? item.options.map(String) : ["A", "B", "C", "D"];
          const correctIdx = typeof item.correctIndex === "number" && item.correctIndex >= 0 && item.correctIndex < 4 ? item.correctIndex : 0;
          return {
            question: q,
            options: opts.slice(0, 4),
            correctIndex: correctIdx,
          };
        });
      } else {
        throw new Error("Invalid array returned");
      }
    } catch (apiError) {
      console.warn("[Quiz-Generation] Gemini API error, using dynamic fallback questions:", apiError);
      
      quizQuestions = [
        {
          question: `What is the core concept of ${topicTitle}?`,
          options: [
            "A structural testing paradigm",
            "An optimization design pattern",
            "A fundamental building block and theory",
            "A secondary debugging utility"
          ],
          correctIndex: 2
        },
        {
          question: `Which of the following benefits is most associated with ${topicTitle}?`,
          options: [
            "Increased runtime errors",
            "Enhanced architecture scalability and throughput",
            "Strict hardware dependencies",
            "Random memory leaks"
          ],
          correctIndex: 1
        },
        {
          question: `What is a common challenge faced when implementing ${topicTitle}?`,
          options: [
            "Memory buffer overrides",
            "Syntax parser deprecations",
            "Architectural layout complexity and edge cases",
            "Zero standard document support"
          ],
          correctIndex: 2
        },
        {
          question: `How does ${topicTitle} improve engineering workflows?`,
          options: [
            "By offering structured and predictable behavior patterns",
            "By deprecating older protocols completely",
            "By automating hardware routing layers",
            "By executing random background processes"
          ],
          correctIndex: 0
        },
        {
          question: `Which industry standards leverage concepts related to ${topicTitle}?`,
          options: [
            "Cloud native service meshes",
            "Modern frontend runtime frameworks",
            "Distributed ledger database instances",
            "All of the above"
          ],
          correctIndex: 3
        }
      ];
    }

    return NextResponse.json({ questions: quizQuestions.slice(0, 5) });
  } catch (error: any) {
    console.error("[Quiz-Generation-API] Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

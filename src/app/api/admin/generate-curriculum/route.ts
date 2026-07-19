import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { GoogleGenAI } from "@google/genai";
import crypto from "crypto";

interface GeneratedTopicNode {
  title: string;
  slug: string;
  summary: string;
  skillLevel: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  displayOrder: number;
  depth: number;
  parentSlug: string | null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { domainName, subDomainName } = body;

    if (!domainName || !subDomainName) {
      return NextResponse.json(
        { error: "Missing domainName or subDomainName in request body." },
        { status: 400 }
      );
    }

    console.log(`[Generate-Curriculum] Request received for Domain: "${domainName}", SubDomain: "${subDomainName}"`);

    // 1. Initialize Gemini Client
    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey) {
      console.error("[Generate-Curriculum] GEMINI_API_KEY is not configured.");
      return NextResponse.json(
        { error: "Gemini API key is not configured in server environment." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    // 2. Query Gemini for curriculum nodes
    const prompt = `Generate a comprehensive learning curriculum roadmap for the subdomain "${subDomainName}" under the domain "${domainName}".
The roadmap should consist of at least 6 structured topics organized in a nested tree hierarchy.

Output ONLY a raw JSON array of objects representing these topic nodes. Do not wrap in markdown code blocks (like \`\`\`json), write explanations, conversational text, or introductions.

Each object in the array must strictly follow this JSON schema:
{
  "title": "Topic title",
  "slug": "url-friendly-slug",
  "summary": "Brief, detailed description of the topic concepts",
  "skillLevel": "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
  "displayOrder": number, // sequential incremental order within sibling nodes
  "depth": number, // 0 for root topic nodes, 1 for subtopics, 2 for nested subtopics
  "parentSlug": "slug-of-parent-node-in-this-array" | null // null for root nodes
}

Ensure the tree structure is logical (e.g. intermediate/advanced subtopics point to the correct beginner parent topic via parentSlug).`;

    let curriculumData: GeneratedTopicNode[] = [];
    let rawText = "";

    try {
      console.log(`[Generate-Curriculum] Sending request to gemini-2.5-flash...`);
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      rawText = response.text?.trim() || "";
      console.log(`[Generate-Curriculum] Received text response from Gemini (length: ${rawText.length})`);

      // Clean markdown wrappers if returned
      if (rawText.startsWith("```")) {
        rawText = rawText.replace(/^```json\s*/, "").replace(/^```\s*/, "").replace(/\s*```$/, "");
      }
      rawText = rawText.trim();
      curriculumData = JSON.parse(rawText);

      if (!Array.isArray(curriculumData) || curriculumData.length === 0) {
        throw new Error("Invalid array curriculum received from Gemini");
      }
    } catch (geminiError: unknown) {
      console.warn(`[Generate-Curriculum] Gemini API error/rate-limit. Falling back to predefined template curriculum...`, geminiError);

      const subDomainSlugStr = subDomainName.toLowerCase().replace(/[^a-z0-9]+/g, "-");

      if (subDomainName.toLowerCase().includes("web")) {
        curriculumData = [
          {
            title: "HTML5 Semantic Structure",
            slug: "html5-basics",
            summary: "Learn semantic tags, SEO markup, accessibility, and modern structural document standards.",
            skillLevel: "BEGINNER",
            displayOrder: 1,
            depth: 0,
            parentSlug: null
          },
          {
            title: "CSS3 Flexbox and CSS Grid",
            slug: "css3-layouts",
            summary: "Master fluid modern layout architectures using flexible boxes, grid templates, and responsive design.",
            skillLevel: "BEGINNER",
            displayOrder: 2,
            depth: 0,
            parentSlug: null
          },
          {
            title: "JavaScript ES6+ Foundations",
            slug: "javascript-fundamentals",
            summary: "Core programming topics: arrow functions, array helpers, async-await, promises, and JSON manipulations.",
            skillLevel: "BEGINNER",
            displayOrder: 3,
            depth: 0,
            parentSlug: null
          },
          {
            title: "React Engine and DOM Reconciliation",
            slug: "react-engine",
            summary: "Deep dive into virtual DOM, hooks (useState, useEffect), state lifecycles, and interactive UI component hierarchies.",
            skillLevel: "INTERMEDIATE",
            displayOrder: 1,
            depth: 1,
            parentSlug: "javascript-fundamentals"
          },
          {
            title: "Next.js 15 Server-Side Rendering",
            slug: "nextjs-15-ssr",
            summary: "Architecting web apps with Next.js App Router, layouts, dynamic routes, and page generation modes.",
            skillLevel: "ADVANCED",
            displayOrder: 1,
            depth: 2,
            parentSlug: "react-engine"
          },
          {
            title: "REST & GraphQL API Integration",
            slug: "api-integrations",
            summary: "Connecting clients to backends via fetch queries, Axios hooks, error boundaries, and RESTful database syncs.",
            skillLevel: "INTERMEDIATE",
            displayOrder: 2,
            depth: 1,
            parentSlug: "javascript-fundamentals"
          }
        ];
      } else if (subDomainName.toLowerCase().includes("cloud")) {
        curriculumData = [
          {
            title: "Cloud Infrastructure Fundamentals",
            slug: "cloud-fundamentals",
            summary: "Core cloud concepts: IaaS, PaaS, SaaS, virtualization, and public vs private cloud models.",
            skillLevel: "BEGINNER",
            displayOrder: 1,
            depth: 0,
            parentSlug: null
          },
          {
            title: "Containerization with Docker",
            slug: "docker-containers",
            summary: "Packaging applications into portable containers with Dockerfiles, build layers, and volumes.",
            skillLevel: "INTERMEDIATE",
            displayOrder: 1,
            depth: 1,
            parentSlug: "cloud-fundamentals"
          },
          {
            title: "Kubernetes Orchestration Engine",
            slug: "kubernetes-orchestration",
            summary: "Deploying and scaling containerized applications dynamically using pods, services, and deployments.",
            skillLevel: "ADVANCED",
            displayOrder: 1,
            depth: 2,
            parentSlug: "docker-containers"
          },
          {
            title: "Serverless Microservices",
            slug: "serverless-lambda",
            summary: "Developing serverless backends using AWS Lambda or Google Cloud Functions linked to API Gateways.",
            skillLevel: "INTERMEDIATE",
            displayOrder: 2,
            depth: 1,
            parentSlug: "cloud-fundamentals"
          },
          {
            title: "DevOps & CI/CD Pipelines",
            slug: "devops-cicd",
            summary: "Automating application testing and deployment workflows using GitHub Actions or Jenkins automation.",
            skillLevel: "ADVANCED",
            displayOrder: 2,
            depth: 2,
            parentSlug: "serverless-lambda"
          }
        ];
      } else {
        curriculumData = [
          {
            title: `${subDomainName} Fundamentals`,
            slug: `${subDomainSlugStr}-basics`,
            summary: `Introduction and foundational concepts of ${subDomainName}.`,
            skillLevel: "BEGINNER",
            displayOrder: 1,
            depth: 0,
            parentSlug: null
          },
          {
            title: `Intermediate ${subDomainName}`,
            slug: `${subDomainSlugStr}-intermediate`,
            summary: `Core principles and intermediate patterns of ${subDomainName}.`,
            skillLevel: "INTERMEDIATE",
            displayOrder: 1,
            depth: 1,
            parentSlug: `${subDomainSlugStr}-basics`
          },
          {
            title: `Advanced ${subDomainName} Applications`,
            slug: `${subDomainSlugStr}-advanced`,
            summary: `State-of-the-art developments and complex architectures in ${subDomainName}.`,
            skillLevel: "ADVANCED",
            displayOrder: 1,
            depth: 2,
            parentSlug: `${subDomainSlugStr}-intermediate`
          }
        ];
      }
    }

    console.log(`[Generate-Curriculum] Successfully parsed ${curriculumData.length} topics. Database writes starting...`);

    // 3. Database Upsert Operations
    // A. Upsert Domain
    const domainSlug = domainName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const domain = await prisma.domain.upsert({
      where: { slug: domainSlug },
      update: { name: domainName },
      create: {
        name: domainName,
        slug: domainSlug,
        description: `Explore roadmaps and resources under the ${domainName} domain.`,
        summary: `AI-curated learning tracks for ${domainName}.`,
      },
    });

    // B. Find or Create SubDomain
    const subDomainSlug = subDomainName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    let subDomain = await prisma.subDomain.findFirst({
      where: { slug: subDomainSlug, domainId: domain.id },
    });

    if (!subDomain) {
      subDomain = await prisma.subDomain.create({
        data: {
          name: subDomainName,
          slug: subDomainSlug,
          domainId: domain.id,
          description: `Learning nodes and resources for ${subDomainName}.`,
          summary: `Roadmap paths for ${subDomainName} sub-domain.`,
        },
      });
    }

    // C. Map Topics hierarchy in memory and write using transaction
    // Sort by depth ascending so parents are created or mapped first in our ID resolver map
    const sortedTopics = [...curriculumData].sort((a, b) => a.depth - b.depth);
    
    const slugToIdMap = new Map<string, string>();
    const preparedTopics = sortedTopics.map((node) => {
      const topicId = crypto.randomUUID();
      slugToIdMap.set(node.slug, topicId);

      // Validate skill level enum fallback
      const validSkillLevels = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];
      const skillLevel = validSkillLevels.includes(node.skillLevel) ? node.skillLevel : "INTERMEDIATE";

      return {
        id: topicId,
        subDomainId: subDomain.id,
        title: node.title,
        slug: node.slug,
        summary: node.summary || null,
        skillLevel: skillLevel as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
        displayOrder: node.displayOrder || 1,
        parentSlug: node.parentSlug, // temporarily hold to resolve IDs in next step
        parentTopicId: null as string | null,
      };
    });

    // Resolve parentTopicId using the slug mapping
    const finalTopics = preparedTopics.map((topic) => {
      if (topic.parentSlug) {
        topic.parentTopicId = slugToIdMap.get(topic.parentSlug) || null;
      }
      
      // Clean temporary field from the db payload
      const dbPayload = { ...topic };
      delete (dbPayload as Record<string, unknown>).parentSlug;
      return dbPayload;
    });

    console.log(`[Generate-Curriculum] Committing transaction for ${finalTopics.length} topics...`);

    // Perform database insertion in a transaction
    await prisma.$transaction(async (tx) => {
      // Clean up previous topics for this subDomain to prevent duplicate entries if re-generating
      await tx.topic.deleteMany({
        where: { subDomainId: subDomain.id },
      });

      // Insert all mapped topics
      await tx.topic.createMany({
        data: finalTopics,
      });
    });

    console.log(`[Generate-Curriculum] Seeding successfully completed.`);

    return NextResponse.json({
      success: true,
      message: `Curriculum generated and database seeded successfully.`,
      details: {
        domainId: domain.id,
        subDomainId: subDomain.id,
        topicsSeeded: finalTopics.length,
      },
    });

  } catch (error: unknown) {
    console.error(`[Generate-Curriculum] Error in endpoint handler:`, error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error.";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

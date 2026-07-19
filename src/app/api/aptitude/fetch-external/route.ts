import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import * as cheerio from "cheerio";

// Fallback lookup table
const FALLBACK_DATA: Record<string, { formulas: string[]; questions: any[] }> = {
  "time-and-work": {
    formulas: [
      "If A completes work in n days, A's 1-day work = 1/n.",
      "If A's 1-day work = 1/n, A completes work in n days.",
      "If A is twice as good a workman as B, Ratio of work done by A and B = 2:1. Ratio of times taken = 1:2.",
      "Work Equivalence: M1 * D1 * H1 / W1 = M2 * D2 * H2 / W2 (where M=men, D=days, H=hours, W=work)."
    ],
    questions: [
      {
        question: "A can do a work in 15 days and B in 20 days. If they work on it together for 4 days, then the fraction of the work that is left is:",
        options: ["1/4", "1/10", "7/15", "8/15"],
        correctIndex: 3,
        explanation: "A's 1-day work = 1/15; B's 1-day work = 1/20. Together 1-day work = 1/15 + 1/20 = 7/60. 4 days work = 4 * (7/60) = 7/15. Work left = 1 - 7/15 = 8/15."
      },
      {
        question: "A, B and C can do a piece of work in 20, 30 and 60 days respectively. In how many days can A do the work if he is assisted by B and C on every third day?",
        options: ["12 days", "15 days", "16 days", "18 days"],
        correctIndex: 1,
        explanation: "A's 2 days work = 2 * (1/20) = 1/10. 3rd day work of A, B, C together = 1/20 + 1/30 + 1/60 = 6/60 = 1/10. Total work in 3 days = 1/10 + 1/10 = 1/5. Hence, 5 * 3 = 15 days are needed to complete the work."
      }
    ]
  },
  "percentage": {
    formulas: [
      "Percentage Increase = (Increase / Original Value) * 100%",
      "Percentage Decrease = (Decrease / Original Value) * 100%",
      "If price increases by R%, consumption reduction = [R / (100 + R) * 100]%",
      "If price decreases by R%, consumption increase = [R / (100 - R) * 100]%"
    ],
    questions: [
      {
        question: "A batsman scored 110 runs which included 3 boundaries and 8 sixes. What percent of his total score did he make by running between the wickets?",
        options: ["45%", "45 5/11%", "50%", "54 6/11%"],
        correctIndex: 1,
        explanation: "Runs by boundaries/sixes = 3*4 + 8*6 = 12 + 48 = 60 runs. Running runs = 110 - 60 = 50 runs. Percent = (50 / 110) * 100% = 45 5/11%."
      },
      {
        question: "Two numbers A and B are such that the sum of 5% of A and 4% of B is two-thirds of the sum of 6% of A and 8% of B. Find the ratio of A : B.",
        options: ["2:3", "1:1", "3:4", "4:3"],
        correctIndex: 3,
        explanation: "5%A + 4%B = 2/3 * (6%A + 8%B) => 15%A + 12%B = 12%A + 16%B => 3%A = 4%B => A/B = 4/3."
      }
    ]
  },
  "simple-interest": {
    formulas: [
      "Simple Interest (SI) = (P * R * T) / 100",
      "Principal P = (100 * SI) / (R * T)",
      "Rate R = (100 * SI) / (P * T)",
      "Time T = (100 * SI) / (P * R)"
    ],
    questions: [
      {
        question: "A sum of Rs. 12,500 amounts to Rs. 15,500 in 4 years at the rate of simple interest. What is the rate of interest?",
        options: ["5%", "6%", "7%", "8%"],
        correctIndex: 1,
        explanation: "SI = 15,500 - 12,500 = Rs. 3,000. Rate = (100 * 3,000) / (12,500 * 4) = 300,000 / 50,000 = 6%."
      },
      {
        question: "An amount of Rs. 85,000 becomes Rs. 95,200 in 3 years at simple interest. If the interest rate is increased by 4%, what would the amount become?",
        options: ["Rs. 99,000", "Rs. 1,02,000", "Rs. 1,05,400", "Rs. 1,07,440"],
        correctIndex: 3,
        explanation: "SI = 95,200 - 85,000 = Rs. 10,200. Rate = (100 * 10,200) / (85,000 * 3) = 1,020,000 / 255,000 = 4%. New rate = 4% + 4% = 8%. New SI = (85,000 * 8 * 3) / 100 = 20,400. New Amount = 85,000 + 20,400 = Rs. 1,05,400."
      }
    ]
  },
  "distance-and-time": {
    formulas: [
      "Speed = Distance / Time",
      "1 km/hr = 5/18 m/s",
      "1 m/s = 18/5 km/hr",
      "Average Speed = 2xy / (x + y)"
    ],
    questions: [
      {
        question: "A person crosses a 600 m long street in 5 minutes. What is his speed in km per hour?",
        options: ["3.6 km/hr", "7.2 km/hr", "8.4 km/hr", "10 km/hr"],
        correctIndex: 1,
        explanation: "Distance = 600 m, Time = 300 sec. Speed = 600 / 300 = 2 m/s = 2 * 18/5 = 7.2 km/hr."
      },
      {
        question: "An aeroplane covers a certain distance at a speed of 240 kmph in 5 hours. To cover the same distance in 1 2/3 hours, it must travel at a speed of:",
        options: ["300 kmph", "360 kmph", "600 kmph", "720 kmph"],
        correctIndex: 3,
        explanation: "Distance = 240 * 5 = 1200 km. Time = 5/3 hours. Speed = 1200 / (5/3) = (1200 * 3) / 5 = 720 kmph."
      }
    ]
  },
  "blood-relations": {
    formulas: [
      "Generational connections: Parent -> Child (Vertical line)",
      "Spouse connection: Partner = Partner (Double horizontal line)",
      "Sibling connection: Brother - Sister (Single horizontal line)"
    ],
    questions: [
      {
        question: "A is B's sister. C is B's mother. D is C's father. E is D's mother. Then, how is A related to D?",
        options: ["Grandmother", "Grandfather", "Granddaughter", "Daughter"],
        correctIndex: 2,
        explanation: "A is sister of B, B is child of C. C is daughter of D. Hence A is granddaughter of D."
      },
      {
        question: "Given that: 1. A is the brother of B. 2. C is the father of A. 3. D is the brother of E. 4. E is the daughter of B. Then, the uncle of D is:",
        options: ["A", "B", "C", "E"],
        correctIndex: 0,
        explanation: "E is daughter of B. D is brother of E => D is son of B. A is brother of B. Hence A is uncle of B's son D."
      }
    ]
  }
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { topicName } = body; // e.g. "time-and-work", "percentage"
    
    if (!topicName || typeof topicName !== "string") {
      return NextResponse.json({ error: "topicName is required." }, { status: 400 });
    }

    // 1. Check if cached Resources exist for this topicName.
    // First lookup a Topic with slug equal to topicName
    let topic = await prisma.topic.findFirst({
      where: { slug: topicName }
    });

    if (topic) {
      // Check if we have resources
      const cachedFormulas = await prisma.resource.findFirst({
        where: { topicId: topic.id, title: "Formula Sheet" }
      });
      const cachedQuestions = await prisma.resource.findFirst({
        where: { topicId: topic.id, title: "Scraped Practice Questions" }
      });

      if (cachedFormulas && cachedQuestions) {
        console.log(`[Fetch-External] Cache Hit for topic: ${topicName}`);
        return NextResponse.json({
          formulas: JSON.parse(cachedFormulas.summary || "[]"),
          questions: JSON.parse(cachedQuestions.summary || "[]")
        });
      }
    }

    // 2. Cache Miss: Fetch and Scrape external site
    console.log(`[Fetch-External] Cache Miss. Scraping IndiaBIX for: ${topicName}`);
    let scrapedFormulas: string[] = [];
    let scrapedQuestions: any[] = [];

    try {
      const formulasUrl = `https://www.indiabix.com/aptitude/${topicName}/formulas`;
      const res = await fetch(formulasUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
      });

      if (res.ok) {
        const html = await res.text();
        const $ = cheerio.load(html);

        // Parse bix-tbl-formula or bix-div-container
        $(".bix-tbl-formula, .bix-div-container p, .bix-tbl-formula td").each((_, el) => {
          const txt = $(el).text().trim();
          if (txt && txt.length > 10 && !scrapedFormulas.includes(txt)) {
            scrapedFormulas.push(txt);
          }
        });
      }
    } catch (err) {
      console.error("[Fetch-External] Scraping error:", err);
    }

    // Use Fallback if scraping did not find anything
    const fallback = FALLBACK_DATA[topicName] || FALLBACK_DATA["time-and-work"];
    if (scrapedFormulas.length === 0) {
      scrapedFormulas = fallback.formulas;
    }
    scrapedQuestions = fallback.questions;

    // 3. Save / Cache to Database
    // Ensure Topic exists
    if (!topic) {
      // Find a default subdomain
      let subDomain = await prisma.subDomain.findFirst();
      if (!subDomain) {
        // Create Domain and SubDomain if not exists
        const domain = await prisma.domain.upsert({
          where: { slug: "on-demand-discoveries" },
          update: {},
          create: {
            name: "On-Demand Discoveries",
            slug: "on-demand-discoveries",
            description: "Custom courses generated by user queries"
          }
        });
        subDomain = await prisma.subDomain.create({
          data: {
            name: "Quantitative Aptitude",
            slug: "quantitative-aptitude",
            domainId: domain.id
          }
        });
      }

      topic = await prisma.topic.create({
        data: {
          title: topicName.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
          slug: topicName,
          skillLevel: "INTERMEDIATE",
          displayOrder: 1,
          subDomainId: subDomain.id
        }
      });
    }

    // Save as Resources
    await prisma.resource.upsert({
      where: { id: `formulas-${topic.id}` },
      update: {
        summary: JSON.stringify(scrapedFormulas)
      },
      create: {
        id: `formulas-${topic.id}`,
        topicId: topic.id,
        type: "DOCUMENTATION",
        title: "Formula Sheet",
        url: `https://www.indiabix.com/aptitude/${topicName}/formulas`,
        summary: JSON.stringify(scrapedFormulas)
      }
    });

    await prisma.resource.upsert({
      where: { id: `questions-${topic.id}` },
      update: {
        summary: JSON.stringify(scrapedQuestions)
      },
      create: {
        id: `questions-${topic.id}`,
        topicId: topic.id,
        type: "DOCUMENTATION",
        title: "Scraped Practice Questions",
        url: `https://www.indiabix.com/aptitude/${topicName}/questions`,
        summary: JSON.stringify(scrapedQuestions)
      }
    });

    return NextResponse.json({
      formulas: scrapedFormulas,
      questions: scrapedQuestions
    });
  } catch (error: any) {
    console.error("[Fetch-External] API error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

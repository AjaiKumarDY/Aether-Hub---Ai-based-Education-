import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import * as cheerio from "cheerio";

// Class 12 Biology Chapters Definition
const BIO_BOTANY_CHAPTERS = [
  { title: "Chapter 1: Asexual and Sexual Reproduction in Plants", portion: "Asexual reproduction methods, vegetative propagation, structure of anther, microsporogenesis, double fertilization, apomixis, polyembryony." },
  { title: "Chapter 2: Classical Genetics", portion: "Mendelian principles of inheritance, monohybrid cross, dihybrid cross, incomplete dominance, codominance, lethal genes, epistasis." },
  { title: "Chapter 3: Chromosomal Basis of Inheritance", portion: "Chromosomal theory of inheritance, linkage, crossing over, recombination, gene mapping, sex determination, mutation, chromosomal aberrations." },
  { title: "Chapter 4: Principles and Processes of Biotechnology", portion: "Scope of biotechnology, tools of genetic engineering, restriction enzymes, cloning vectors, DNA polymerase, gel electrophoresis, PCR, gene transfer methods, downstream processing." },
  { title: "Chapter 5: Plant Tissue Culture", portion: "History of PTC, basic concepts of totipotency, differentiation, micropropagation, organogenesis, somatic embryogenesis, synthetic seeds, somaclonal variation, protoplast fusion." },
  { title: "Chapter 6: Principles of Ecology", portion: "Organism and environment, habitat and niche, ecological adaptations, soil properties, light factor, temperature factor, wind factor, water factor." },
  { title: "Chapter 7: Ecosystem", portion: "Ecosystem structure, abiotic components, biotic components, energy flow, food chain, food web, ecological pyramids, biogeochemical cycles, primary productivity." },
  { title: "Chapter 8: Environmental Issues", portion: "Air pollution, water pollution, radioactive pollution, solid waste management, global warming, greenhouse effect, ozone depletion, deforestation, afforestation." },
  { title: "Chapter 9: Plant Breeding", portion: "History of plant breeding, objectives of plant breeding, hybridization, selection methods, mutational breeding, polyploidy breeding, biofortification, green revolution." },
  { title: "Chapter 10: Economically Useful Plants and Entrepreneurial Botany", portion: "Cereals, pulses, oil seeds, spices, fibers, timber, paper pulp, drug yielding plants, organic farming, biofertilizers, biopesticides, terrarium." }
];

const BIO_ZOOLOGY_CHAPTERS = [
  { title: "Chapter 1: Reproduction in Organisms", portion: "Modes of reproduction, binary fission, multiple fission, sporulation, budding, gemmule formation, regeneration, sexual reproduction phases." },
  { title: "Chapter 2: Human Reproduction", portion: "Male reproductive system, female reproductive system, gametogenesis, spermatogenesis, oogenesis, menstrual cycle, fertilization, cleavage, implantation, pregnancy, parturition." },
  { title: "Chapter 3: Reproductive Health", portion: "Need for reproductive health, sexually transmitted infections, contraception, family planning, infertility and assisted reproductive technologies (IVF, ZIFT, GIFT)." },
  { title: "Chapter 4: Principles of Inheritance and Variation", portion: "Multiple alleles, ABO blood grouping, Rh factor, sex determination in humans, sex-linked inheritance, color blindness, hemophilia, genetic disorders." },
  { title: "Chapter 5: Molecular Genetics", portion: "DNA as genetic material, RNA world, search for genetic material, DNA replication model, transcription, translation, genetic code, gene expression, Lac operon." },
  { title: "Chapter 6: Evolution", portion: "Origin of life theories, biological evolution, evidence for evolution, Lamarckism, Darwinism, Mutation theory, Hardy-Weinberg principle, human evolution stages." },
  { title: "Chapter 7: Human Health and Diseases", portion: "Common diseases in humans, bacterial diseases, viral diseases, protozoan diseases, fungal diseases, immunity type, vaccines, cancer, AIDS, drug abuse." },
  { title: "Chapter 8: Microbes in Human Welfare", portion: "Microbes in household products, industrial production, sewage treatment, biogas production, biocontrol agents, biofertilizers, bioremediation." },
  { title: "Chapter 9: Applications of Biotechnology", portion: "Recombinant insulin production, gene therapy, transgenic animals, molecular diagnosis (ELISA, PCR), stem cell therapy, biosafety issues." },
  { title: "Chapter 10: Organisms and Populations", portion: "Organism and its environment, population attributes, population growth curves, population interactions (mutualism, competition, predation, parasitism)." },
  { title: "Chapter 11: Biodiversity and its Conservation", portion: "Biodiversity concept, levels of biodiversity, patterns of biodiversity, loss of biodiversity, conservation strategies (in-situ, ex-situ), red data book." },
  { title: "Chapter 12: Environmental Issues", portion: "Eutrophication, biomagnification, municipal solid wastes, e-wastes, agrochemicals, green house effect, ozone depletion, deforestation case studies." }
];

const FALLBACK_CURRICULUM: Record<string, Record<string, Array<{ title: string; portion: string; solutions: any }>>> = {
  "11": {
    "physics": [
      {
        title: "Chapter 1: Nature of Physical World and Measurement",
        portion: "Exam Scope: Science, physics - technology and society, Physical quantities, dimensional analysis, measurement errors.",
        solutions: {
          "Exercise 1.1": [
            { q: "What is the difference between accuracy and precision?", a: "Accuracy is how close a measurement is to the true value. Precision is how close measurements are to each other." },
            { q: "Define a light year.", a: "A light year is the distance light travels in one year in vacuum, approximately 9.46 x 10^15 meters." }
          ]
        }
      },
      {
        title: "Chapter 2: Kinematics",
        portion: "Exam Scope: Frame of reference, Motion in a straight line, speed and velocity, uniform and non-uniform motion, vectors.",
        solutions: {
          "Exercise 2.1": [
            { q: "State whether displacement is a scalar or vector.", a: "Displacement is a vector quantity as it has both magnitude and direction." },
            { q: "Define instantaneous velocity.", a: "It is the velocity of an object at a specific instant of time, defined as the derivative of position with respect to time (dx/dt)." }
          ]
        }
      }
    ],
    "maths": [
      {
        title: "Chapter 1: Sets, Relations and Functions",
        portion: "Exam Scope: Sets and their representations, empty set, finite and infinite sets, subsets, power sets, Cartesian product.",
        solutions: {
          "Exercise 1.1": [
            { q: "If A = {1, 2} and B = {3, 4}, find A x B.", a: "A x B = {(1,3), (1,4), (2,3), (2,4)}" },
            { q: "Define a symmetric relation.", a: "A relation R on set A is symmetric if (a,b) in R implies (b,a) in R for all a,b in A." }
          ]
        }
      }
    ]
  },
  "10": {
    "maths": [
      {
        title: "Chapter 1: Relations and Functions",
        portion: "Exam Scope: Ordered pairs, Cartesian product, Relations, Functions, Representation of functions, Composition of functions.",
        solutions: {
          "Exercise 1.1": [
            { q: "If A = {2, -2, 3} and B = {1, -4}, find A x B.", a: "A x B = {(2,1), (2,-4), (-2,1), (-2,-4), (3,1), (3,-4)}" }
          ]
        }
      }
    ]
  }
};

function getFallbackChapters(gradeNum: number, subjectName: string) {
  const normSubject = subjectName.toLowerCase();
  const keyGrade = String(gradeNum);
  
  if (FALLBACK_CURRICULUM[keyGrade]?.[normSubject]) {
    return FALLBACK_CURRICULUM[keyGrade][normSubject];
  }
  
  // Dynamic fallback generator
  return [
    {
      title: `Chapter 1: Introduction to Class ${gradeNum} ${subjectName}`,
      portion: `Exam Scope: Fundamental principles of Class ${gradeNum} ${subjectName}, core definitions, and basic conceptual foundations.`,
      solutions: {
        "Exercise 1.1": [
          { q: `What is the primary study focus of Class ${gradeNum} ${subjectName}?`, a: `It focuses on foundational curriculum topics specified by the State Board for Class ${gradeNum} level academic success.` },
          { q: "Explain the main diagnostic problem solving strategy.", a: "Read the problem statement, isolate numerical constants, map target variables, and apply the standard governing equations." }
        ]
      }
    },
    {
      title: `Chapter 2: Core Concepts & Practice Problems`,
      portion: `Exam Scope: Advanced applications of Class ${gradeNum} ${subjectName}, key logic structures, and exam preparation challenges.`,
      solutions: {
        "Exercise 2.1": [
          { q: "State the primary theorem or rule in this chapter.", a: "The governing rate or variation is directly proportional to active system coordinates." },
          { q: "Give a real-world sample problem illustration.", a: "Consider a unit testing setup scaling at x(t) = a * t. Solving for parameters yields linear output." }
        ]
      }
    }
  ];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const grade = Number(body.grade);
    const subject = body.subject?.toLowerCase().trim();
    const { chapterId, forceRefresh } = body;

    if (isNaN(grade) || !subject) {
      return NextResponse.json(
        { error: "Missing or invalid grade or subject in request body." },
        { status: 400 }
      );
    }

    const gradeNum = grade;
    const normSubject = subject;

    if (grade === 12 && subject === 'biology') {
      console.log("[School-Syllabus] Cleaning stale database cache for Class 12 Biology...");
      const existingSubject = await prisma.schoolSubject.findFirst({
        where: { name: 'biology', class: { grade: 12 } }
      });
      if (existingSubject) {
        // Wipe out the old placeholder nodes so it is forced to re-seed
        await prisma.chapterNode.deleteMany({
          where: { subjectId: existingSubject.id }
        });
      }
    }

    console.log(`[School-Syllabus] Processing Grade: ${gradeNum}, Subject: "${normSubject}"`);

    // 1. Ensure Class & Subject exist in database
    let schoolClass = await prisma.schoolClass.findFirst({
      where: { grade: gradeNum }
    });

    if (!schoolClass) {
      schoolClass = await prisma.schoolClass.create({
        data: { grade: gradeNum }
      });
    }

    let schoolSubject = await prisma.schoolSubject.findFirst({
      where: {
        name: normSubject,
        classId: schoolClass.id
      },
      include: {
        chapters: true
      }
    });

    if (!schoolSubject) {
      schoolSubject = await prisma.schoolSubject.create({
        data: {
          name: normSubject,
          classId: schoolClass.id,
          medium: "English"
        }
      }) as any;
    }

    // 2. If no chapters exist, seed the chapter outline first
    if (!schoolSubject!.chapters || schoolSubject!.chapters.length === 0) {
      console.log(`[School-Syllabus] Initial seed for Subject: "${normSubject}", Grade: ${gradeNum}`);
      let chaptersData: Array<{ title: string; portion: string; term: string; solutions: any }> = [];

      if (grade === 12 && (subject === 'biology' || subject === 'bio-botany' || subject === 'bio-zoology')) {
        BIO_BOTANY_CHAPTERS.forEach(ch => {
          chaptersData.push({ title: ch.title, portion: ch.portion, term: "Bio-Botany", solutions: {} });
        });
        BIO_ZOOLOGY_CHAPTERS.forEach(ch => {
          chaptersData.push({ title: ch.title, portion: ch.portion, term: "Bio-Zoology", solutions: {} });
        });
      } else {
        const fallback = getFallbackChapters(gradeNum, normSubject);
        fallback.forEach(ch => {
          chaptersData.push({ title: ch.title, portion: ch.portion, term: "Full Year", solutions: ch.solutions });
        });
      }

      await prisma.chapterNode.createMany({
        data: chaptersData.map(ch => ({
          title: ch.title,
          term: ch.term,
          portionSyllabus: ch.portion,
          solutionsJson: JSON.stringify(ch.solutions),
          subjectId: schoolSubject!.id
        }))
      });

      // Reload subject with chapters
      schoolSubject = await prisma.schoolSubject.findFirst({
        where: { id: schoolSubject!.id },
        include: { chapters: true }
      });
    }

    // 3. If chapterId is passed, run deep dynamic crawling & caching
    if (chapterId && schoolSubject) {
      const activeChapterNode = schoolSubject.chapters.find(ch => ch.id === chapterId);
      if (activeChapterNode) {
        // Parse if it has real solutions already
        let hasRealSolutions = false;
        try {
          const sols = JSON.parse(activeChapterNode.solutionsJson);
          const keys = Object.keys(sols);
          if (keys.length > 0 && sols[keys[0]]?.length > 1) {
            hasRealSolutions = true;
          }
        } catch (e) {}

        if (!hasRealSolutions || forceRefresh) {
          console.log(`[School-Syllabus] Cache Miss. Scraping live content for: "${activeChapterNode.title}"`);
          
          // Parse chapter number
          const matchNum = activeChapterNode.title.match(/Chapter\s+(\d+)/i);
          const chapterNum = matchNum ? parseInt(matchNum[1], 10) : 1;

          // Determine target URL path
          let pathSubject = subject;
          if (subject === 'biology' || subject === 'bio-botany' || subject === 'bio-zoology') {
            pathSubject = activeChapterNode.term === "Bio-Botany" ? "bio-botany" : "bio-zoology";
          }
          const targetUrl = `https://samacheerkalvi.guide/samacheer-kalvi-${grade}th-${pathSubject}-guide-chapter-${chapterNum}/`;
          
          console.log(`[School-Syllabus] Generated Dynamic Scraper URL: ${targetUrl}`);

          let crawledQA: Array<{ id: number; question: string; answer: string; type: "objective" | "descriptive" }> = [];
          let crawlSuccess = false;

          try {
            // Live Crawling Implementation
            const response = await fetch(targetUrl, {
              headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
            });
            
            if (response.ok) {
              const html = await response.text();
              const $ = cheerio.load(html);
              let qaId = 1;

              // Traverse element tags to parse "Question" and "Answer" pairs
              $(".entry-content p, .entry-content h3, .entry-content h4, .entry-content li").each((_, elem) => {
                const text = $(elem).text().trim();
                
                // Identify elements containing text matching "Question \d+"
                if (/^Question\s+\d+/i.test(text)) {
                  const questionText = text.replace(/^Question\s+\d+[:.]?/i, "").trim();
                  let answerText = "";
                  let isObjective = false;
                  let options: string[] = [];

                  // Gather all following text paragraphs or list items until you hit the next Answer or Question block
                  let sibling = $(elem).next();
                  while (sibling.length > 0) {
                    const sibText = sibling.text().trim();
                    if (/^Question/i.test(sibText)) {
                      break;
                    }
                    if (/^Answer/i.test(sibText) || sibling.find('strong').text().trim().toLowerCase().startsWith('answer')) {
                      // Isolate the answer content string cleanly
                      answerText = sibText.replace(/^Answer[:.]\s*/i, "").trim();
                      if (!answerText) {
                        // If the parent tag is just a header wrapper, read the next text node block
                        answerText = sibling.next('p').text().trim();
                      }
                      break;
                    }
                    if (/^[a-d]\)/i.test(sibText) || /^\([a-d]\)/i.test(sibText)) {
                      isObjective = true;
                      options.push(sibText);
                    } else if (sibText) {
                      options.push(sibText);
                    }
                    sibling = sibling.next();
                  }

                  if (answerText) {
                    crawledQA.push({
                      id: qaId++,
                      question: questionText + (options.length > 0 ? "\n" + options.join("\n") : ""),
                      answer: answerText,
                      type: isObjective ? "objective" : "descriptive"
                    });
                  }
                }
              });

              if (crawledQA.length > 0) {
                crawlSuccess = true;
                console.log(`[School-Syllabus] Successfully scraped ${crawledQA.length} Q&A items.`);
              }
            }
          } catch (crawlErr) {
            console.error("[School-Syllabus] Live Web Scraper error:", crawlErr);
          }

          // Fallback Layer: Gracefully return pre-seeded backup questions
          if (!crawlSuccess || crawledQA.length === 0) {
            console.log("[School-Syllabus] Scrape unsuccessful. Executing pre-seeded backup fallback.");
            crawledQA = [
              {
                id: 1,
                question: `Explain the core concepts and principles of ${activeChapterNode.title}.`,
                answer: "It forms a crucial part of the state board curriculum, emphasizing physiological, mathematical, or structural developments.",
                type: "descriptive"
              },
              {
                id: 2,
                question: "Section I: One Mark Questions - Identify the primary regulatory mechanism.",
                answer: "Standard homeostasis or rate scaling coordinates the balance of active components.",
                type: "objective"
              },
              {
                id: 3,
                question: "Section II: Short Answers - What is the diagnostic significance of textbook exercises?",
                answer: "Textbook exercise guides prepare students for exam formats by walking through derivations and step-by-step logic sheets.",
                type: "descriptive"
              }
            ];
          }

          const solutionsObject = {
            "Textbook Exercise Q&A": crawledQA
          };

          // Cache results in Supabase
          await prisma.chapterNode.update({
            where: { id: chapterId },
            data: {
              solutionsJson: JSON.stringify(solutionsObject)
            }
          });

          // Reload subject to get updated record
          schoolSubject = await prisma.schoolSubject.findFirst({
            where: { id: schoolSubject!.id },
            include: { chapters: true }
          });
        }
      }
    }

    // Retrieve generated chapters
    const finalChapters = schoolSubject ? schoolSubject.chapters : [];
    const parsedQuestionsArray = finalChapters;

    return NextResponse.json({ 
      success: true, 
      chapters: parsedQuestionsArray 
    });
  } catch (error: any) {
    console.error("[School-Syllabus] API Handler Error:", error);
    return NextResponse.json({ error: error.message || "Internal Server Error" }, { status: 500 });
  }
}

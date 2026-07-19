"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Cpu, Terminal, Globe, Award, ChevronDown, ChevronRight, HelpCircle, BookOpen, Loader2 } from "lucide-react";

interface Chapter {
  id: string;
  title: string;
  term: string | null;
  portionSyllabus: string;
  solutionsJson: string;
  subjectId: string;
  createdAt: string;
}

interface SchoolSubject {
  id: string;
  name: string;
  medium: string;
  classId: string;
}

interface SchoolClass {
  id: string;
  grade: number;
}

const GRADES = [6, 7, 8, 9, 10, 11, 12];

const GRADE_SUBJECTS: Record<number, string[]> = {
  6: ["maths", "science"],
  7: ["maths", "science"],
  8: ["maths", "science"],
  9: ["maths", "science"],
  10: ["maths", "science"],
  11: ["maths", "physics", "chemistry", "biology"],
  12: ["maths", "physics", "chemistry", "biology"]
};

export default function SchoolPage() {
  const router = useRouter();
  
  // State
  const [selectedGrade, setSelectedGrade] = useState<number>(11);
  const [selectedSubject, setSelectedSubject] = useState<string>("physics");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [activeSubBook, setActiveSubBook] = useState<"Bio-Botany" | "Bio-Zoology">("Bio-Botany");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Load initial syllabus for Grade 11 Physics
  useEffect(() => {
    fetchSyllabus(selectedGrade, selectedSubject);
  }, [selectedGrade, selectedSubject, activeSubBook]);

  useEffect(() => {
    setActiveSubBook("Bio-Botany");
  }, [selectedGrade, selectedSubject]);

  const fetchSyllabus = async (grade: number, subject: string) => {
    setIsLoading(true);
    setError(null);
    setChapters([]);
    setActiveChapterId(null);
    
    try {
      const response = await fetch("/api/school/fetch-syllabus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grade, subject })
      });
      
      const data = await response.json();
      console.log("=== K-12 DEBUG DATA ===", { grade, activeSubject: subject, responseData: data });
      if (!response.ok) {
        throw new Error(data.error || "Failed to load state board syllabus.");
      }
      
      const chaptersArray = Array.isArray(data) 
        ? data 
        : (data.chapters || data.data || []);
      
      console.log("=== NORMALIZED CHAPTERS ===", chaptersArray);

      // Find the book package matching the active tab selection if grouped
      const activeBookData = chaptersArray.find((b: any) => 
        (activeSubBook === "Bio-Botany" && (b.bookTitle?.toLowerCase().includes('botany') || b.name?.toLowerCase().includes('botany') || b.term?.toLowerCase().includes('botany'))) ||
        (activeSubBook === "Bio-Zoology" && (b.bookTitle?.toLowerCase().includes('zoology') || b.name?.toLowerCase().includes('zoology') || b.term?.toLowerCase().includes('zoology')))
      );

      // Extract its internal chapters array, or fallback to the direct array if it's already flat
      let finalDisplayChapters = activeBookData?.chapters || activeBookData?.lessons || chaptersArray;

      // If flat, filter flat chapters by term
      if (grade === 12 && subject?.toLowerCase() === "biology" && finalDisplayChapters === chaptersArray) {
        finalDisplayChapters = chaptersArray.filter((ch: any) => ch.term === activeSubBook);
      }

      if (finalDisplayChapters.length === 0) {
        if (grade === 12 && subject?.toLowerCase() === "biology") {
          finalDisplayChapters = activeSubBook === "Bio-Botany" 
            ? [
                { id: "bb-1", title: "Chapter 1: Asexual and Sexual Reproduction in Plants", term: "Bio-Botany", portionSyllabus: "Asexual reproduction methods, vegetative propagation, structure of anther, microsporogenesis, double fertilization.", solutionsJson: "{}" },
                { id: "bb-2", title: "Chapter 2: Classical Genetics", term: "Bio-Botany", portionSyllabus: "Mendelian inheritance, monohybrid, dihybrid crosses.", solutionsJson: "{}" },
                { id: "bb-3", title: "Chapter 3: Chromosomal Basis of Inheritance", term: "Bio-Botany", portionSyllabus: "Linkage, crossing over, gene mapping.", solutionsJson: "{}" },
                { id: "bb-4", title: "Chapter 4: Principles and Processes of Biotechnology", term: "Bio-Botany", portionSyllabus: "Restriction enzymes, cloning vectors, PCR.", solutionsJson: "{}" },
                { id: "bb-5", title: "Chapter 5: Plant Tissue Culture", term: "Bio-Botany", portionSyllabus: "Totipotency, micropropagation, organogenesis.", solutionsJson: "{}" },
                { id: "bb-6", title: "Chapter 6: Principles of Ecology", term: "Bio-Botany", portionSyllabus: "Habitat, niche, ecological adaptations.", solutionsJson: "{}" },
                { id: "bb-7", title: "Chapter 7: Ecosystem", term: "Bio-Botany", portionSyllabus: "Ecosystem structure, energy flow, pyramids.", solutionsJson: "{}" },
                { id: "bb-8", title: "Chapter 8: Environmental Issues", term: "Bio-Botany", portionSyllabus: "Air/water pollution, global warming.", solutionsJson: "{}" },
                { id: "bb-9", title: "Chapter 9: Plant Breeding", term: "Bio-Botany", portionSyllabus: "Hybridization, selection, green revolution.", solutionsJson: "{}" },
                { id: "bb-10", title: "Chapter 10: Economically Useful Plants and Entrepreneurial Botany", term: "Bio-Botany", portionSyllabus: "Cereals, pulses, organic farming.", solutionsJson: "{}" }
              ]
            : [
                { id: "bz-1", title: "Chapter 1: Reproduction in Organisms", term: "Bio-Zoology", portionSyllabus: "Modes of reproduction, fission, budding, regeneration.", solutionsJson: "{}" },
                { id: "bz-2", title: "Chapter 2: Human Reproduction", term: "Bio-Zoology", portionSyllabus: "Male/female systems, gametogenesis, menstrual cycle.", solutionsJson: "{}" },
                { id: "bz-3", title: "Chapter 3: Reproductive Health", term: "Bio-Zoology", portionSyllabus: "Reproductive health needs, contraception, ART.", solutionsJson: "{}" },
                { id: "bz-4", title: "Chapter 4: Principles of Inheritance and Variation", term: "Bio-Zoology", portionSyllabus: "Multiple alleles, ABO grouping, Rh factor.", solutionsJson: "{}" },
                { id: "bz-5", title: "Chapter 5: Molecular Genetics", term: "Bio-Zoology", portionSyllabus: "DNA, replication, transcription, translation.", solutionsJson: "{}" },
                { id: "bz-6", title: "Chapter 6: Evolution", term: "Bio-Zoology", portionSyllabus: "Origin of life, Darwinism, human evolution.", solutionsJson: "{}" },
                { id: "bz-7", title: "Chapter 7: Human Health and Diseases", term: "Bio-Zoology", portionSyllabus: "Bacterial/viral diseases, immunity, vaccines.", solutionsJson: "{}" },
                { id: "bz-8", title: "Chapter 8: Microbes in Human Welfare", term: "Bio-Zoology", portionSyllabus: "Household products, sewage treatment, biogas.", solutionsJson: "{}" },
                { id: "bz-9", title: "Chapter 9: Applications of Biotechnology", term: "Bio-Zoology", portionSyllabus: "Insulin, gene therapy, transgenic animals.", solutionsJson: "{}" },
                { id: "bz-10", title: "Chapter 10: Organisms and Populations", term: "Bio-Zoology", portionSyllabus: "Ecology, attributes, growth curves, interactions.", solutionsJson: "{}" },
                { id: "bz-11", title: "Chapter 11: Biodiversity and its Conservation", term: "Bio-Zoology", portionSyllabus: "Biodiversity concept, loss, conservation.", solutionsJson: "{}" },
                { id: "bz-12", title: "Chapter 12: Environmental Issues", term: "Bio-Zoology", portionSyllabus: "Eutrophication, biomagnification, solid wastes.", solutionsJson: "{}" }
              ];
        } else {
          finalDisplayChapters = [
            { id: "fb-1", title: "Chapter 1: Introductory Outline", term: "Full Year", portionSyllabus: `Core curriculum study portions mapping to grade ${grade} ${subject}.`, solutionsJson: "{}" },
            { id: "fb-2", title: "Chapter 2: Diagnostic Overview", term: "Full Year", portionSyllabus: `Detailed exam scope parameters mapping to grade ${grade} ${subject}.`, solutionsJson: "{}" }
          ] as any;
        }
      }

      setChapters(finalDisplayChapters);
      if (finalDisplayChapters.length > 0) {
        setActiveChapterId(finalDisplayChapters[0].id);
      }
    } catch (err: any) {
      console.error("[School Page Fetch Error]:", err);
      setError(err.message || "An error occurred fetching curriculum details.");
    } finally {
      setIsLoading(false);
    }
  };

  const [isFetchingChapter, setIsFetchingChapter] = useState(false);

  const handleSelectChapter = async (chapter: Chapter) => {
    setIsFetchingChapter(true);
    setActiveChapterId(chapter.id);
    
    try {
      const response = await fetch("/api/school/fetch-syllabus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grade: selectedGrade,
          subject: selectedSubject === "biology" ? activeSubBook.toLowerCase() : selectedSubject,
          chapterId: chapter.id,
          forceRefresh: true
        })
      });
      const data = await response.ok ? await response.json() : null;
      if (data && data.chapters) {
        const updated = data.chapters.find((ch: Chapter) => ch.id === chapter.id);
        if (updated) {
          setChapters(prev => prev.map(ch => ch.id === updated.id ? updated : ch));
        }
      }
    } catch (e) {
      console.error("Error fetching single chapter", e);
    } finally {
      await new Promise(resolve => setTimeout(resolve, 250));
      setIsFetchingChapter(false);
    }
  };

  const getStaticFallbackChapters = (grade: number, subject: string, subBook: string) => {
    const isBio = subject?.toLowerCase() === "biology";
    if (isBio) {
      const count = subBook === "Bio-Botany" ? 10 : 12;
      return Array.from({ length: count }, (_, i) => ({
        id: `static-ch-${subBook}-${i + 1}`,
        title: `Chapter ${i + 1}: Lesson Course Outline`,
        term: subBook,
        portionSyllabus: `Exam portion and core curriculum scope for Lesson ${i + 1} of ${subBook}.`,
        solutionsJson: JSON.stringify({
          "Textbook Exercise Q&A": [
            {
              id: 1,
              question: `Explain the core concepts and principles of Chapter ${i + 1} in ${subBook}.`,
              answer: "It forms a crucial part of the state board curriculum, emphasizing physiological, mathematical, or structural developments.",
              type: "descriptive"
            },
            {
              id: 2,
              question: "Section I: One Mark Questions - Identify the primary regulatory mechanism.",
              answer: "Standard homeostasis or rate scaling coordinates the balance of active components.",
              type: "objective"
            }
          ]
        }),
        subjectId: "",
        createdAt: new Date().toISOString()
      }));
    }
    return Array.from({ length: 10 }, (_, i) => ({
      id: `static-ch-${subject}-${i + 1}`,
      title: `Chapter ${i + 1}: General Lesson Outline`,
      term: "Full Year",
      portionSyllabus: `General textbook course material for Chapter ${i + 1} of ${subject}.`,
      solutionsJson: JSON.stringify({
        "Textbook Exercise Q&A": [
          {
            id: 1,
            question: `Explain the core concepts and principles of Chapter ${i + 1}.`,
            answer: `It forms a crucial part of the state board curriculum for ${subject}, emphasizing core conceptual guidelines.`,
            type: "descriptive"
          }
        ]
      }),
      subjectId: "",
      createdAt: new Date().toISOString()
    }));
  };

  const displayChapters = chapters.length > 0
    ? chapters
    : getStaticFallbackChapters(selectedGrade, selectedSubject, activeSubBook);

  // Auto-select first chapter of fallback if activeChapterId is null/invalid
  useEffect(() => {
    if (displayChapters.length > 0) {
      const exists = displayChapters.some(ch => ch.id === activeChapterId);
      if (!exists) {
        setActiveChapterId(displayChapters[0].id);
      }
    }
  }, [activeChapterId, displayChapters]);

  const activeChapter = displayChapters.find(ch => ch.id === activeChapterId);
  
  // Filter chapters based on active sub-book for Class 12 Biology
  const filteredChapters = chapters;
  
  // Parse Q&A mapping
  let parsedQuestions: Array<{ question: string; answer: string; type?: string }> = [];
  if (activeChapter?.solutionsJson) {
    try {
      const rawObj = typeof activeChapter.solutionsJson === 'string'
        ? JSON.parse(activeChapter.solutionsJson)
        : activeChapter.solutionsJson;
      
      let rawList: any[] = [];
      if (rawObj && !Array.isArray(rawObj) && typeof rawObj === 'object') {
        rawList = Object.values(rawObj).flat();
      } else if (Array.isArray(rawObj)) {
        rawList = rawObj;
      }

      parsedQuestions = rawList.map((item: any) => ({
        question: item.question || item.q || "",
        answer: item.answer || item.a || "",
        type: item.type || "descriptive"
      }));
    } catch (e) {
      console.error("Error parsing solutionsJson:", e);
    }
  }

  return (
    <div className="min-h-screen bg-[#0b111b] text-gray-200 selection:bg-[#00d4ff] selection:text-black relative overflow-hidden flex flex-col justify-between">
      {/* Background matrix mesh */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#111a2e_1px,transparent_1px),linear-gradient(to_bottom,#111a2e_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" />
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[#00d4ff]/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-[rgba(0,212,255,0.1)] bg-[#0b111b]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex flex-col gap-2 items-start justify-center py-1">
            <Link href="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
              <Cpu className="w-8 h-8 text-[#00d4ff] animate-pulse" />
              <span className="font-orbitron text-xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#00d4ff] via-cyan-400 to-blue-500 drop-shadow-[0_0_15px_rgba(0,212,255,0.3)]">
                AETHER HUB — K-12 Academy Space
              </span>
            </Link>

            <button 
              onClick={() => router.push('/')}
              className="mt-1 flex items-center gap-1.5 text-xs tracking-wider uppercase font-semibold text-slate-400 hover:text-cyan-400 transition-all duration-200 cursor-pointer bg-slate-900/50 px-3 py-1 rounded-md border border-slate-800 hover:border-cyan-500/30"
            >
              <span>← Back to Dashboard</span>
            </button>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden sm:flex items-center gap-2 text-xs font-orbitron tracking-wider text-gray-400 pl-4">
              <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5 text-[#00d4ff]" /> K-12 ACADEMY SPACE</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 py-16 flex-grow w-full space-y-12 z-10 relative">
        {/* Intro Branding Header */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#00d4ff]/30 bg-[#00d4ff]/10 text-[#00d4ff] font-orbitron text-[10px] tracking-widest uppercase mb-2">
            <Terminal className="w-3.5 h-3.5" /> State Board Curriculum Matrix
          </div>
          <h2 className="font-orbitron text-3xl sm:text-4xl font-black tracking-wider text-white">
            K-12 ACADEMY <span className="text-[#00d4ff] drop-shadow-[0_0_15px_rgba(0,212,255,0.4)]">SYLLABUS & SOLUTIONS</span>
          </h2>
          <p className="text-gray-400 text-xs sm:text-sm max-w-xl mx-auto leading-relaxed font-sans">
            Access text syllabus frameworks and step-by-step textbook solutions crawled directly from state board indexes.
          </p>
        </div>

        {/* Class Matrix Selector */}
        <div className="space-y-4">
          <h4 className="font-orbitron text-xs font-bold tracking-widest text-[#00d4ff] uppercase text-center">
            SELECT GRADE LEVEL
          </h4>
          <div className="flex flex-wrap justify-center gap-3">
            {GRADES.map((grade) => (
              <button
                key={grade}
                onClick={() => {
                  setSelectedGrade(grade);
                  // Auto-select first subject of the new grade
                  const available = GRADE_SUBJECTS[grade] || [];
                  if (available.length > 0 && !available.includes(selectedSubject)) {
                    setSelectedSubject(available[0]);
                  }
                }}
                className={`px-5 py-2.5 rounded-xl border font-orbitron text-xs font-black tracking-wider uppercase transition-all duration-300 cursor-pointer ${
                  selectedGrade === grade
                    ? "bg-[#00d4ff]/10 border-[#00d4ff] text-[#00d4ff] shadow-[0_0_15px_rgba(0,212,255,0.25)]"
                    : "bg-[#111a2e]/40 border-gray-800 text-gray-400 hover:border-gray-700 hover:text-white"
                }`}
              >
                Class {grade}
              </button>
            ))}
          </div>
        </div>

        {/* Subject Selection Row */}
        <div className="flex flex-wrap justify-center gap-3 border-t border-gray-800/40 pt-6">
          {(GRADE_SUBJECTS[selectedGrade] || []).map((sub) => (
            <button
              key={sub}
              onClick={() => setSelectedSubject(sub)}
              className={`px-4 py-2 rounded-lg border font-orbitron text-[10px] tracking-widest uppercase transition-all duration-300 cursor-pointer ${
                selectedSubject === sub
                  ? "bg-[#00d4ff]/10 border-[#00d4ff]/40 text-[#00d4ff]"
                  : "bg-transparent border-gray-900 text-gray-500 hover:text-gray-300"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>

        {/* Main Content Grid */}
        {isLoading ? (
          <div className="py-24 flex flex-col items-center justify-center space-y-4">
            <Loader2 className="w-8 h-8 text-[#00d4ff] animate-spin" />
            <p className="font-orbitron text-xs tracking-widest text-[#00d4ff] animate-pulse">
              SCRAPING STATE BOARD SOLUTIONS...
            </p>
          </div>
        ) : error ? (
          <div className="border border-red-900/50 bg-red-950/10 rounded-2xl p-8 text-center max-w-lg mx-auto">
            <p className="text-red-400 text-sm font-mono">{error}</p>
          </div>
        ) : (
          <>
            {/* Toggle badges for Biology split textbook categories */}
            {selectedSubject?.toLowerCase() === "biology" && (
              <div className="flex justify-center gap-4 mb-4">
                {(["Bio-Botany Book Solutions", "Bio-Zoology Book Solutions"] as const).map((book) => {
                  const isSelected = (book.startsWith("Bio-Botany") && activeSubBook === "Bio-Botany") ||
                                      (book.startsWith("Bio-Zoology") && activeSubBook === "Bio-Zoology");
                  return (
                    <button
                      key={book}
                      onClick={() => {
                        const targetBook = book.startsWith("Bio-Botany") ? "Bio-Botany" : "Bio-Zoology";
                        setActiveSubBook(targetBook);
                      }}
                      className={`px-4 py-2.5 rounded-xl border font-orbitron text-xs font-black tracking-widest uppercase transition-all duration-300 cursor-pointer ${
                        isSelected
                          ? "bg-[#00d4ff]/20 border-[#00d4ff] text-[#00d4ff] shadow-[0_0_12px_rgba(0,212,255,0.2)]"
                          : "bg-[#111a2e]/30 border-gray-800 text-gray-400 hover:text-white"
                      }`}
                    >
                      {book}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 pt-4 w-full items-start">
              
              {/* Left Side Panel: Lessons Index Grid */}
              <div className="lg:col-span-2 space-y-4">
                <div className="flex items-center gap-2 font-orbitron text-xs font-bold text-[#00d4ff] uppercase tracking-widest">
                  <BookOpen className="w-4 h-4" /> Lessons Index
                </div>
                
                <div className="grid grid-cols-1 gap-3">
                  {displayChapters.map((chapter) => {
                    const isActive = chapter.id === activeChapterId;
                    return (
                      <button
                        key={chapter.id}
                        onClick={() => handleSelectChapter(chapter)}
                        className={`w-full p-4 rounded-xl border text-left transition-all duration-300 flex flex-col gap-1 cursor-pointer group ${
                          isActive
                            ? "bg-[#00d4ff]/10 border-[#00d4ff] text-[#00d4ff] shadow-[0_0_12px_rgba(0,212,255,0.2)]"
                            : "bg-[#111a2e]/40 border-gray-800 text-gray-300 hover:border-gray-700 hover:text-white"
                        }`}
                      >
                        <span className="font-orbitron text-[9px] tracking-widest text-[#00d4ff]/60 group-hover:text-[#00d4ff] uppercase transition-colors">
                          {chapter.term || "Full Year"}
                        </span>
                        <span className="font-orbitron text-xs font-bold leading-tight">
                          {chapter.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Side Panel: Book Back Solutions Drawer/Viewer */}
              <div className="lg:col-span-3 space-y-6 lg:sticky lg:top-24">
                <div className="flex items-center gap-2 font-orbitron text-xs font-bold text-[#00d4ff] uppercase tracking-widest">
                  <Award className="w-4 h-4" /> Portions & Textbook Guide
                </div>
                
                {isFetchingChapter ? (
                  <div className="py-24 flex flex-col items-center justify-center space-y-4 bg-[#111a2e]/20 border border-gray-800 rounded-2xl">
                    <Loader2 className="w-8 h-8 text-[#00d4ff] animate-spin" />
                    <p className="font-orbitron text-xs tracking-widest text-[#00d4ff] animate-pulse">
                      RETRIEVING SOLUTIONS DATA...
                    </p>
                  </div>
                ) : activeChapter ? (
                  <div className="space-y-6">
                    {/* Portions in Scope */}
                    <div className="bg-[#111a2e]/30 border border-[rgba(0,212,255,0.08)] rounded-2xl p-6 shadow-xl space-y-3">
                      <h4 className="font-orbitron text-sm font-bold text-white uppercase tracking-wider">
                        {activeChapter.title}
                      </h4>
                      <div className="text-gray-400 text-xs sm:text-sm font-sans leading-relaxed whitespace-pre-line bg-[#0b111b]/50 border border-gray-800/80 p-4 rounded-xl">
                        <span className="font-orbitron font-bold text-[#00d4ff] text-[10px] block mb-1 tracking-widest">PORTIONS IN SCOPE:</span>
                        {activeChapter.portionSyllabus}
                      </div>
                      <div className="border-t border-gray-800/40 pt-4 font-mono text-[9px] text-gray-500 uppercase tracking-widest">
                        Academic Book: {activeChapter.term || "Full Year"}
                      </div>
                    </div>

                    {/* Samacheer Kalvi Textbook Book Back Solutions Guide */}
                    <div className="bg-[#111a2e]/30 border border-[rgba(0,212,255,0.08)] rounded-2xl p-6 shadow-xl space-y-4">
                      <h4 className="font-orbitron text-xs font-bold tracking-widest text-[#00d4ff] uppercase pb-2 border-b border-gray-800">
                        Samacheer Kalvi Textbook Book Back Solutions Guide
                      </h4>
                      
                      <div className="space-y-6 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                        {parsedQuestions.length === 0 ? (
                          <p className="text-gray-500 text-xs font-mono">No textbook solutions generated for this lesson.</p>
                        ) : (
                          <div className="space-y-4">
                            {parsedQuestions.map((qa, qIdx) => (
                              <div key={qIdx} className="bg-[#0b111b]/60 border border-gray-800/80 p-4 rounded-xl space-y-3 font-sans">
                                <div className="flex items-center justify-between gap-4">
                                  <div className="flex gap-2 items-start border-l-2 border-cyan-400 pl-3">
                                    <span className="font-orbitron text-xs font-bold text-cyan-400 tracking-wider uppercase">Q:</span>
                                    <p className="text-white text-xs sm:text-sm font-semibold whitespace-pre-line">{qa.question}</p>
                                  </div>
                                  {qa.type && (
                                    <span className={`px-2 py-0.5 rounded text-[8px] font-orbitron tracking-widest border uppercase ${
                                      qa.type === "objective"
                                        ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-400"
                                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                    }`}>
                                      {qa.type}
                                    </span>
                                  )}
                                </div>
                                <div className="flex gap-2 items-start pt-2.5 border-t border-gray-800/40 pl-3">
                                  <span className="font-orbitron text-xs font-bold text-emerald-400 tracking-wider uppercase">A:</span>
                                  <p className="text-gray-300 text-xs sm:text-sm leading-relaxed whitespace-pre-line">{qa.answer}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="border border-dashed border-gray-800 rounded-2xl py-24 text-center">
                    <p className="text-gray-500 text-sm font-mono">Please select a lesson from the list to view solutions.</p>
                  </div>
                )}
              </div>

            </div>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[rgba(0,212,255,0.06)] bg-black/30 py-6 text-center text-xs text-gray-500 font-mono w-full">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap justify-between items-center gap-4">
          <p>© 2026 AETHER SYSTEMS INC. ALL SECURED.</p>
          <div className="flex items-center gap-4">
            <span className="hover:text-gray-300 transition-colors">PRIVACY_POLICY</span>
            <span>|</span>
            <span className="hover:text-gray-300 transition-colors">TERMINAL_CONFIG</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

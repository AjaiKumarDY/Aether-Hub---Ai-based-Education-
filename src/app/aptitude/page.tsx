"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Cpu, Terminal, Globe, ArrowRight, Video, ChevronDown, ChevronRight, HelpCircle, Award, Search } from "lucide-react";

interface Resource {
  id: string;
  topicId: string;
  type: string;
  title: string;
  url: string;
  thumbnail: string | null;
  author: string | null;
  source: string | null;
  summary: string | null;
}

interface DiagnosticQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const APTITUDE_DOMAINS = [
  {
    id: "distance-time-problems",
    title: "Distance-Time Word Problems",
    description: "Master relative speed, train problems, upstream/downstream boats, and acceleration calculations.",
    query: "Distance Time Speed Word Problems",
    apiTopicName: "distance-and-time"
  },
  {
    id: "blood-relations-reasoning",
    title: "Blood Relation Logical Reasoning",
    description: "Decode complex family trees, coded relations, and generational relationship puzzles.",
    query: "Blood Relation Logical Reasoning Aptitude",
    apiTopicName: "blood-relations"
  },
  {
    id: "time-work-foundations",
    title: "Time and Work Foundations",
    description: "Master individual work rates, shared labor efficiency, pipelines, pipes and cistern flow rates.",
    query: "Time and Work Aptitude placement problems",
    apiTopicName: "time-and-work"
  },
  {
    id: "percentage-ratio-variations",
    title: "Percentage & Ratio Variations",
    description: "Learn commodity price fluctuations, ratio distributions, partner splits, and mixtures.",
    query: "Percentage and Ratio Variations Aptitude",
    apiTopicName: "percentage"
  },
  {
    id: "interest-systems",
    title: "Simple & Compound Interest Systems",
    description: "Analyze simple interest, compounded balances, dynamic interest cycles, and dual yield systems.",
    query: "Simple and Compound Interest Aptitude placement",
    apiTopicName: "simple-interest"
  }
];

export default function AptitudePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [selectedDomainId, setSelectedDomainId] = useState<string | null>(null);
  
  // Media state
  const [videos, setVideos] = useState<Resource[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Scraped dynamic data state
  const [scrapedFormulas, setScrapedFormulas] = useState<string[]>([]);
  const [scrapedQuestions, setScrapedQuestions] = useState<DiagnosticQuestion[]>([]);
  const [isLoadingScraping, setIsLoadingScraping] = useState(false);
  const [scrapingError, setScrapingError] = useState<string | null>(null);

  // Diagnostic states
  const [revealedExplanations, setRevealedExplanations] = useState<Record<string, boolean>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  // Formula drawer state
  const [isFormulaOpen, setIsFormulaOpen] = useState(false);

  // On-demand search states
  const [aptitudeQuery, setAptitudeQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [discoveredDomain, setDiscoveredDomain] = useState<{ id: string; title: string; slug: string; summary: string | null } | null>(null);

  // Active domain metadata
  const rawActiveDomain = APTITUDE_DOMAINS.find(d => d.id === selectedDomainId) || discoveredDomain;
  const activeDomain = rawActiveDomain ? {
    id: rawActiveDomain.id,
    title: rawActiveDomain.title,
    slug: ('slug' in rawActiveDomain ? rawActiveDomain.slug : rawActiveDomain.id),
    description: ('description' in rawActiveDomain ? rawActiveDomain.description : rawActiveDomain.summary) || "Explore quantitative rules, formulas, and practices.",
  } : null;

  useEffect(() => {
    const staticDomain = APTITUDE_DOMAINS.find(d => d.id === selectedDomainId);
    if (!selectedDomainId || !staticDomain) return;

    // Reset states
    setVideos([]);
    setScrapedFormulas([]);
    setScrapedQuestions([]);
    setRevealedExplanations({});
    setSelectedAnswers({});
    setIsFormulaOpen(false);
    setMediaError(null);
    setScrapingError(null);
    setIsLoadingMedia(true);
    setIsLoadingScraping(true);

    async function fetchDomainMedia() {
      try {
        const response = await fetch("/api/search-discovery", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ searchQuery: staticDomain!.query }),
        });

        if (!response.ok) {
          throw new Error("Failed to load lecture resources.");
        }

        const data = await response.json();
        setVideos(data.resources || []);
      } catch (err: any) {
        console.error("[Aptitude Media Fetch Error]:", err);
        setMediaError(err.message || "An error occurred fetching video resources.");
      } finally {
        setIsLoadingMedia(false);
      }
    }

    async function fetchDynamicAptitudeContent() {
      try {
        const response = await fetch("/api/aptitude/fetch-external", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ topicName: staticDomain!.apiTopicName }),
        });

        if (!response.ok) {
          throw new Error("Failed to dynamically aggregate aptitude practice content.");
        }

        const data = await response.json();
        setScrapedFormulas(data.formulas || []);
        
        // Ensure questions have IDs
        const formattedQuestions = (data.questions || []).map((q: any, index: number) => ({
          ...q,
          id: q.id || `scraped-q-${index}`
        }));
        setScrapedQuestions(formattedQuestions);
      } catch (err: any) {
        console.error("[Aptitude Content Scraping Error]:", err);
        setScrapingError(err.message || "Could not retrieve scraped practice material.");
      } finally {
        setIsLoadingScraping(false);
      }
    }

    fetchDomainMedia();
    fetchDynamicAptitudeContent();
  }, [selectedDomainId]);

  const toggleExplanation = (questionId: string) => {
    setRevealedExplanations(prev => ({
      ...prev,
      [questionId]: !prev[questionId]
    }));
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: optionIdx
    }));
  };

  const handleDiscoverAptitude = async () => {
    if (!aptitudeQuery.trim() || isSearching) return;
    setIsSearching(true);
    setSearchError(null);
    setSelectedDomainId(null);
    setDiscoveredDomain(null);
    setVideos([]);
    setScrapedFormulas([]);
    setScrapedQuestions([]);
    setRevealedExplanations({});
    setSelectedAnswers({});
    setIsFormulaOpen(false);

    try {
      const res = await fetch("/api/aptitude/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ searchQuery: aptitudeQuery.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to discover concept.");
      
      setDiscoveredDomain(data.topic);
      setVideos(data.videos || []);
      setScrapedFormulas(data.formulas || []);
      
      const formattedQuestions = (data.questions || []).map((q: any, index: number) => ({
        ...q,
        id: q.id || `scraped-q-${index}`
      }));
      setScrapedQuestions(formattedQuestions);
    } catch (err: any) {
      console.error("[Aptitude Discover Error]:", err);
      setSearchError(err.message || "Failed to search and discover concept.");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b111b] text-gray-200 selection:bg-[#00d4ff] selection:text-black relative overflow-hidden flex flex-col justify-between">
      {/* Background Cyber matrix */}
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
                AETHER HUB
              </span>
            </Link>

            <button 
              onClick={() => {
                setSelectedDomainId(null);
                setDiscoveredDomain(null);
                setAptitudeQuery("");
                setSearchError(null);
                router.push('/');
              }}
              className="mt-1 flex items-center gap-1.5 text-xs tracking-wider uppercase font-semibold text-slate-400 hover:text-cyan-400 transition-all duration-200 cursor-pointer bg-slate-900/50 px-3 py-1 rounded-md border border-slate-800 hover:border-cyan-500/30"
            >
              <span>← Back to Dashboard</span>
            </button>
          </div>

          <div className="flex items-center gap-6">
            <Link 
              href="/" 
              className="text-xs font-orbitron font-bold tracking-wider text-gray-400 hover:text-[#00d4ff] transition-all animate-none"
            >
              [BACK TO ROADMAPS]
            </Link>
            <div className="hidden sm:flex items-center gap-2 text-xs font-orbitron tracking-wider text-gray-400 border-l border-gray-800 pl-4">
              <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5 text-[#00d4ff]" /> APTITUDE EDGE</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Landing Dashboard */}
      <main className="max-w-6xl mx-auto px-4 py-16 flex-grow flex flex-col justify-center space-y-12 relative z-10 w-full">
        
        
        {/* Aptitude Search Bar */}
        {!selectedDomainId && !discoveredDomain && !isSearching && (
          <div className="max-w-2xl mx-auto w-full space-y-4">
            <div className="relative flex items-center bg-[#111a2e]/60 border border-[rgba(0,212,255,0.15)] focus-within:border-[#00d4ff] focus-within:shadow-[0_0_20px_rgba(0,212,255,0.3)] rounded-xl overflow-hidden p-1.5 transition-all duration-300">
              <div className="pl-3.5 pr-2 text-gray-500 flex items-center">
                <Search className="w-5 h-5 text-gray-400 focus-within:text-[#00d4ff]" />
              </div>
              <input
                type="text"
                value={aptitudeQuery}
                onChange={(e) => setAptitudeQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleDiscoverAptitude();
                }}
                placeholder="Search any aptitude topic or problem type (e.g., Pipes & Cisterns, Logic Puzzles)..."
                className="w-full bg-transparent border-0 outline-none text-white placeholder-gray-500 font-mono text-xs sm:text-sm pr-4 py-2"
                disabled={isSearching}
              />
              <button
                onClick={handleDiscoverAptitude}
                disabled={isSearching}
                className="bg-[#00d4ff]/10 hover:bg-[#00d4ff]/20 text-[#00d4ff] border border-[#00d4ff]/30 hover:border-[#00d4ff]/60 px-5 py-2 rounded-lg font-orbitron font-bold text-xs tracking-wider uppercase transition-all duration-300 disabled:opacity-50 shrink-0 cursor-pointer"
              >
                Discover Concept
              </button>
            </div>
            {searchError && (
              <p className="text-red-500 text-xs font-mono text-center">{searchError}</p>
            )}
          </div>
        )}

        {/* Title view switcher */}
        {isSearching ? (
          <div className="space-y-4 w-full pt-12 flex flex-col items-center justify-center">
            <LoaderIcon />
            <h3 className="font-orbitron text-xs tracking-widest text-[#00d4ff] animate-pulse text-center uppercase">
              Compiling Quantitative Concept Grid...
            </h3>
          </div>
        ) : !selectedDomainId && !discoveredDomain ? (
          /* Hub Landing dashboard */
          <div className="space-y-12 pt-4">
            <div className="text-center space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#00d4ff]/30 bg-[#00d4ff]/10 text-[#00d4ff] font-orbitron text-[10px] tracking-widest uppercase mb-2 animate-bounce">
                <Terminal className="w-3.5 h-3.5" /> Quantitative & Logical Diagnostics
              </div>
              <h2 className="font-orbitron text-4xl sm:text-5xl font-black tracking-wider text-white">
                APTITUDE <span className="text-[#00d4ff] drop-shadow-[0_0_15px_rgba(0,212,255,0.4)]">DIAGNOSTICS</span>
              </h2>
              <p className="text-gray-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed font-sans">
                Hone mathematical reasoning and deductive logic. Access crawled video lectures, and practice verified problems with instant interactive explanations.
              </p>
            </div>

            {/* Matrix Domains Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 w-full">
              {APTITUDE_DOMAINS.map((domain) => (
                <button
                  key={domain.id}
                  onClick={() => setSelectedDomainId(domain.id)}
                  className="bg-[#111a2e]/40 border border-[rgba(0,212,255,0.12)] hover:border-[#00d4ff]/50 rounded-2xl p-6 shadow-xl group hover:shadow-[0_0_25px_rgba(0,212,255,0.15)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between text-left h-64 cursor-pointer animate-none"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between font-mono text-[9px] tracking-widest uppercase text-[#00d4ff] bg-[#00d4ff]/5 border border-[#00d4ff]/20 px-2.5 py-0.5 rounded-md self-start">
                      DIAGNOSTIC BLOCK
                    </div>
                    <h3 className="font-orbitron text-lg font-bold text-white group-hover:text-[#00d4ff] transition-colors leading-tight">
                      {domain.title}
                    </h3>
                    <p className="text-xs text-gray-400 leading-relaxed font-sans pt-1">
                      {domain.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#00d4ff] font-orbitron font-semibold tracking-wider pt-4 border-t border-gray-800/60 mt-6 w-full">
                    <span>LAUNCH ASSESSOR</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Sub-topic Panel View */
          activeDomain && (
            <div className="space-y-10 animate-fade-in w-full pt-4">
              {/* Sub-topic Hero */}
              <div className="bg-[#111a2e]/35 border border-[rgba(0,212,255,0.12)] rounded-2xl p-6 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-3 font-mono text-[9px] text-[#00d4ff]/50 uppercase tracking-widest bg-[#00d4ff]/5 border-l border-b border-[rgba(0,212,255,0.12)] rounded-bl-xl">
                  Quantitative Aptitude
                </div>
                <div className="space-y-2 max-w-3xl">
                  <h3 className="font-orbitron text-2xl font-bold text-white tracking-wide">
                    {activeDomain.title}
                  </h3>
                  <p className="text-sm text-gray-400 leading-relaxed font-sans">
                    {activeDomain.description}
                  </p>
                </div>
                
                <div className="mt-5 pt-4 border-t border-gray-800 flex justify-between items-center">
                  <button
                    onClick={() => {
                      setSelectedDomainId(null);
                      setDiscoveredDomain(null);
                      setAptitudeQuery("");
                      setSearchError(null);
                    }}
                    className="inline-flex items-center gap-2 text-xs font-orbitron font-semibold tracking-wider text-gray-400 hover:text-[#00d4ff] transition-colors cursor-pointer"
                  >
                    ← BACK TO APTITUDE HUB
                  </button>
                </div>
              </div>

              {/* Formula Vault Expandable Section */}
              <div className="bg-[#111a2e]/45 border border-[#00d4ff]/25 rounded-2xl overflow-hidden shadow-lg">
                <button
                  onClick={() => setIsFormulaOpen(!isFormulaOpen)}
                  className="w-full flex items-center justify-between p-4 bg-[#111a2e]/80 hover:bg-[#111a2e] transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#00d4ff] animate-pulse" />
                    <div>
                      <h4 className="font-orbitron text-xs font-bold tracking-widest text-[#00d4ff] uppercase">
                        FORMULA VAULT & DIAGNOSTIC GUIDE
                      </h4>
                      <p className="text-[9px] text-gray-500 font-mono uppercase tracking-wider">
                        Core mathematical relations, conversions, and tree symbols
                      </p>
                    </div>
                  </div>
                  {isFormulaOpen ? <ChevronDown className="w-5 h-5 text-gray-400" /> : <ChevronRight className="w-5 h-5 text-[#00d4ff]" />}
                </button>

                {isFormulaOpen && (
                  <div className="p-5 border-t border-[rgba(0,212,255,0.12)] bg-[#0b111b]/50 space-y-4">
                    {isLoadingScraping ? (
                      <div className="py-4 flex items-center justify-center gap-2 text-xs text-[#00d4ff] font-mono uppercase animate-pulse">
                        <LoaderIcon /> Aggregating Formula Sheet Matrices...
                      </div>
                    ) : scrapingError ? (
                      <p className="text-red-400 text-xs font-mono">{scrapingError}</p>
                    ) : scrapedFormulas.length === 0 ? (
                      <p className="text-gray-500 text-xs font-mono">No formulas aggregated.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono text-gray-300">
                        {scrapedFormulas.map((formula, fIdx) => (
                          <div key={fIdx} className="p-3 bg-[#111a2e]/25 border border-gray-800 rounded-lg">
                            <span className="text-[#00d4ff] font-bold block mb-1 uppercase">FORMULA SPECIFICATION #{fIdx + 1}</span>
                            {formula}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Instructional Media Grid */}
              <div className="space-y-4">
                <h4 className="font-orbitron text-xs font-bold tracking-widest text-[#00d4ff] uppercase flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#00d4ff]" /> Dedicated Instructional Media
                </h4>

                {isLoadingMedia ? (
                  <div className="py-12 flex flex-col items-center justify-center space-y-4">
                    <LoaderIcon />
                    <p className="font-orbitron text-xs tracking-widest text-[#00d4ff] animate-pulse">
                      RETRIEVING VIDEO LECTURE FLOWS...
                    </p>
                  </div>
                ) : mediaError ? (
                  <div className="border border-red-900/50 bg-red-950/15 rounded-xl p-6 text-center">
                    <p className="text-red-400 text-xs font-mono">{mediaError}</p>
                  </div>
                ) : videos.length === 0 ? (
                  <div className="border border-dashed border-gray-800 rounded-xl py-12 text-center text-gray-500">
                    <p className="text-xs font-mono">No video resources returned.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
                    {videos.slice(0, 4).map((video) => (
                      <div 
                        key={video.id} 
                        className="bg-[#111a2e]/45 border border-[rgba(0,212,255,0.12)] rounded-xl overflow-hidden shadow-lg group hover:border-[#00d4ff]/40 hover:shadow-[0_0_15px_rgba(0,212,255,0.15)] transition-all duration-300"
                      >
                        {/* Video Frame */}
                        <div className="relative aspect-video bg-black/40 border-b border-[rgba(0,212,255,0.1)]">
                          <iframe
                            className="absolute inset-0 w-full h-full"
                            src={video.url}
                            title={video.title}
                            sandbox="allow-scripts allow-same-origin allow-popups"
                            allowFullScreen
                          />
                        </div>
                        <div className="p-4 space-y-2">
                          <h5 className="font-semibold text-sm line-clamp-1 text-white group-hover:text-[#00d4ff] transition-colors leading-tight">
                            {video.title}
                          </h5>
                          <p className="text-[11px] text-gray-500 font-mono">
                            Source: {video.author || "YouTube Lecture"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Diagnostic Aptitude Reasoning challenges */}
              <div className="space-y-6 pt-4">
                <h4 className="font-orbitron text-xs font-bold tracking-widest text-[#00d4ff] uppercase flex items-center gap-2">
                  <HelpCircle className="w-4 h-4" /> Diagnostic Reasoning Challenges
                </h4>

                {isLoadingScraping ? (
                  <div className="py-12 flex flex-col items-center justify-center space-y-4">
                    <LoaderIcon />
                    <p className="font-orbitron text-xs tracking-widest text-[#00d4ff] animate-pulse">
                      PARSING SCRAPED QUESTION SETS...
                    </p>
                  </div>
                ) : scrapingError ? (
                  <div className="border border-red-900/50 bg-red-950/15 rounded-xl p-6 text-center">
                    <p className="text-red-400 text-xs font-mono">{scrapingError}</p>
                  </div>
                ) : scrapedQuestions.length === 0 ? (
                  <div className="border border-dashed border-gray-800 rounded-xl py-12 text-center text-gray-500">
                    <p className="text-xs font-mono">No practice questions found.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 w-full">
                    {scrapedQuestions.map((q, idx) => {
                      const selectedIdx = selectedAnswers[q.id];
                      const hasSelected = selectedIdx !== undefined;
                      const isExplanationRevealed = revealedExplanations[q.id] || false;
                      const isCorrect = selectedIdx === q.correctIndex;

                      return (
                        <div 
                          key={q.id} 
                          className="bg-[#111a2e]/25 border border-[rgba(0,212,255,0.1)] rounded-2xl p-5 sm:p-6 space-y-4"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <h5 className="font-sans text-sm sm:text-base font-semibold text-white leading-relaxed">
                              {idx + 1}. {q.question}
                            </h5>
                            {hasSelected && (
                              <span className={`text-[10px] font-orbitron font-bold uppercase border px-2 py-0.5 rounded shrink-0 ${
                                isCorrect 
                                  ? "border-green-500/30 text-green-400 bg-green-950/10" 
                                  : "border-red-500/30 text-red-400 bg-red-950/10"
                              }`}>
                                {isCorrect ? "PASSED" : "FAILED"}
                              </span>
                            )}
                          </div>

                          {/* Options */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                            {q.options.map((opt, oIdx) => {
                              const isChosen = selectedIdx === oIdx;
                              return (
                                <button
                                  key={oIdx}
                                  onClick={() => handleSelectOption(q.id, oIdx)}
                                  className={`text-left p-3.5 rounded-xl border text-xs sm:text-sm font-sans transition-all duration-300 flex items-center justify-between cursor-pointer ${
                                    isChosen
                                      ? "bg-[#00d4ff]/10 border-[#00d4ff] text-[#00d4ff] shadow-[0_0_12px_rgba(0,212,255,0.15)]"
                                      : "bg-[#111a2e]/30 border-gray-800/80 hover:border-gray-700 text-gray-300 hover:text-white"
                                  }`}
                                >
                                  <span>{opt}</span>
                                  <span className={`w-4 h-4 rounded-full border text-[9px] font-mono flex items-center justify-center shrink-0 ml-3 ${
                                    isChosen ? "border-[#00d4ff] text-[#00d4ff]" : "border-gray-700 text-gray-500"
                                  }`}>
                                    {String.fromCharCode(65 + oIdx)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Explanation Toggle */}
                          <div className="pt-4 border-t border-gray-800/60 flex flex-col space-y-4">
                            <button
                              onClick={() => toggleExplanation(q.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-orbitron font-bold tracking-widest text-gray-400 hover:text-[#00d4ff] transition-colors self-start cursor-pointer"
                            >
                              {isExplanationRevealed ? "[ HIDE EXPLANATION ]" : "[ SHOW STEP-BY-STEP EXPLANATION ]"}
                            </button>

                            {isExplanationRevealed && (
                              <div className="p-4 bg-[#00d4ff]/5 border border-[#00d4ff]/20 text-gray-300 text-xs sm:text-sm rounded-xl leading-relaxed animate-fade-in font-sans">
                                <span className="font-orbitron font-bold text-[#00d4ff] text-xs block mb-1.5 tracking-wider uppercase">
                                  DIAGNOSTIC SOLUTION STEPS:
                                </span>
                                {q.explanation}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )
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

function LoaderIcon() {
  return (
    <svg className="animate-spin h-5 w-5 text-[#00d4ff]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );
}

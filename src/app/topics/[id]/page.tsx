"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { 
  Video, 
  FileText, 
  ChevronRight, 
  ChevronDown, 
  ExternalLink, 
  Cpu, 
  Layers, 
  Globe, 
  Award, 
  BookOpen,
  Loader2,
  ArrowLeft
} from "lucide-react";

// Mock hierarchy data to populate the sidebar tree and provide titles/summaries
interface SidebarTopic {
  id: string;
  title: string;
  summary: string;
  skillLevel: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
}

interface SidebarSubDomain {
  id: string;
  name: string;
  topics: SidebarTopic[];
}

interface SidebarDomain {
  id: string;
  name: string;
  subDomains: SidebarSubDomain[];
}

const HIERARCHY_DATA: SidebarDomain[] = [
  {
    id: "cs",
    name: "Computer Science",
    subDomains: [
      {
        id: "web-dev",
        name: "Web Development",
        topics: [
          { 
            id: "nextjs-15", 
            title: "Next.js 15 App Router", 
            summary: "Master server actions, partial pre-rendering, Turbopack, and dynamic routing in the latest Next.js edition.", 
            skillLevel: "ADVANCED" 
          },
          { 
            id: "react-19", 
            title: "React 19 New Hooks", 
            summary: "Deep dive into React 19 features including useActionState, useFormStatus, Server Actions, and document metadata support.", 
            skillLevel: "INTERMEDIATE" 
          },
          { 
            id: "tailwind-v4", 
            title: "Tailwind CSS v4 Architecture", 
            summary: "Explore the new CSS-first engine, compiler speed improvements, inline @theme styling, and fluid utility configurations.", 
            skillLevel: "BEGINNER" 
          }
        ]
      },
      {
        id: "system-design",
        name: "System Design",
        topics: [
          { 
            id: "load-balancing", 
            title: "Load Balancing Strategies", 
            summary: "Understand Layer 4 vs Layer 7 load balancers, round-robin, least connections algorithms, and global server load balancing.", 
            skillLevel: "INTERMEDIATE" 
          },
          { 
            id: "db-replication", 
            title: "Database Replication Patterns", 
            summary: "Master Master-Slave, Master-Master replication models, write path lag, eventual consistency, and quorum configurations.", 
            skillLevel: "ADVANCED" 
          }
        ]
      }
    ]
  },
  {
    id: "ai",
    name: "Artificial Intelligence",
    subDomains: [
      {
        id: "llms",
        name: "Large Language Models",
        topics: [
          { 
            id: "rag", 
            title: "Retrieval-Augmented Generation", 
            summary: "Build vector search pipelines, configure embeddings, optimize chunking strategies, and connect custom memory stores to LLMs.", 
            skillLevel: "ADVANCED" 
          },
          { 
            id: "prompt-eng", 
            title: "Systemic Prompt Engineering", 
            summary: "Master chain-of-thought, few-shot prompting, prompt injection guards, and structured JSON output formats using schemas.", 
            skillLevel: "BEGINNER" 
          }
        ]
      }
    ]
  }
];

interface Resource {
  id: string;
  topicId: string;
  type: "YOUTUBE" | "PDF" | "DOCUMENTATION";
  title: string;
  url: string;
  thumbnail: string | null;
  author: string | null;
  source: string | null;
  summary: string | null;
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function TopicPage({ params }: PageProps) {
  const router = useRouter();
  const { id: topicId } = use(params);

  // States
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"video" | "study">("video");
  const [expandedDomains, setExpandedDomains] = useState<Record<string, boolean>>({ cs: true, ai: true });
  const [expandedSubdomains, setExpandedSubdomains] = useState<Record<string, boolean>>({ "web-dev": true, llms: true });

  // Quiz states
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<{question: string, options: string[], correctIndex: number}[]>([]);
  const [isQuizLoading, setIsQuizLoading] = useState(false);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<(number | null)[]>([null, null, null, null, null]);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [quizError, setQuizError] = useState<string | null>(null);

  // Look up current topic metadata
  let currentTopic: SidebarTopic | null = null;
  for (const domain of HIERARCHY_DATA) {
    for (const sub of domain.subDomains) {
      const match = sub.topics.find((t) => t.id === topicId);
      if (match) {
        currentTopic = match;
        break;
      }
    }
  }

  // Fallback if the topic ID doesn't exist in our hardcoded hierarchy
  const displayTitle = currentTopic?.title || topicId.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const displaySummary = currentTopic?.summary || "Access high-quality engineering lectures and reference resources curated for this topic.";
  const displaySkill = currentTopic?.skillLevel || "INTERMEDIATE";

  useEffect(() => {
    async function getResources() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch("/api/fetch-resources", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            topicId,
            topicTitle: displayTitle,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to load resources from aggregator API.");
        }

        const data = await response.json();
        setResources(data.resources || []);
      } catch (err: unknown) {
        console.error("[TopicPage] Fetch error:", err);
        setError(err instanceof Error ? err.message : "An unexpected error occurred while loading content.");
      } finally {
        setLoading(false);
      }
    }

    getResources();
  }, [topicId, displayTitle]);

  const toggleDomain = (domainId: string) => {
    setExpandedDomains(prev => ({ ...prev, [domainId]: !prev[domainId] }));
  };

  const toggleSubdomain = (subId: string) => {
    setExpandedSubdomains(prev => ({ ...prev, [subId]: !prev[subId] }));
  };

  const handleStartQuiz = async () => {
    setIsQuizOpen(true);
    if (quizQuestions.length > 0) return; // already loaded

    setIsQuizLoading(true);
    setQuizError(null);
    try {
      const res = await fetch("/api/quiz/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId, topicTitle: displayTitle }),
      });
      if (!res.ok) throw new Error("Failed to generate quiz questions.");
      const data = await res.json();
      setQuizQuestions(data.questions || []);
      setSelectedAnswers(new Array((data.questions || []).length).fill(null));
      setCurrentQuestionIdx(0);
      setQuizSubmitted(false);
      setQuizScore(0);
    } catch (err: any) {
      setQuizError(err.message || "Failed to load quiz.");
    } finally {
      setIsQuizLoading(false);
    }
  };

  const handleResetQuiz = () => {
    setQuizQuestions([]);
    setSelectedAnswers([null, null, null, null, null]);
    setCurrentQuestionIdx(0);
    setQuizSubmitted(false);
    setQuizScore(0);
    setQuizError(null);
    handleStartQuiz();
  };

  const handleSelectOption = (optionIndex: number) => {
    const updated = [...selectedAnswers];
    updated[currentQuestionIdx] = optionIndex;
    setSelectedAnswers(updated);
  };

  const handleNextQuestion = () => {
    if (currentQuestionIdx < quizQuestions.length - 1) {
      setCurrentQuestionIdx(prev => prev + 1);
    } else {
      let score = 0;
      quizQuestions.forEach((q, idx) => {
        if (selectedAnswers[idx] === q.correctIndex) {
          score++;
        }
      });
      setQuizScore(score);
      setQuizSubmitted(true);
    }
  };

  const handlePrevQuestion = () => {
    if (currentQuestionIdx > 0) {
      setCurrentQuestionIdx(prev => prev - 1);
    }
  };

  // Split resources into video (YOUTUBE) and study materials (others)
  const videoResources = resources.filter((r) => r.type === "YOUTUBE");
  
  // Provide some high-quality mock study materials (PDF/DOCUMENTATION) to populate the second tab since network api only returns youtube searches
  const mockStudyMaterials: Resource[] = [
    {
      id: "doc-1",
      topicId,
      type: "DOCUMENTATION",
      title: `${displayTitle} - Standard Reference Guide`,
      url: `https://www.google.com/search?q=${encodeURIComponent(displayTitle + " documentation")}`,
      thumbnail: null,
      author: "Official Dev Community",
      source: "Web Documentation",
      summary: "Comprehensive reference manual, specification sheets, and basic setup guidelines."
    },
    {
      id: "doc-2",
      topicId,
      type: "PDF",
      title: `${displayTitle} - Comprehensive Cheat Sheet`,
      url: "https://arxiv.org/",
      thumbnail: null,
      author: "Research Labs",
      source: "PDF Resource",
      summary: "Curated reference index, syntax cheat sheet, and performance optimization checklist."
    }
  ];

  const studyResources = [
    ...resources.filter((r) => r.type !== "YOUTUBE"),
    ...mockStudyMaterials
  ];

  return (
    <div className="min-h-screen bg-[#0b111b] text-gray-200 selection:bg-[#00d4ff] selection:text-black">
      {/* Dynamic Header */}
      <header className="border-b border-[rgba(0,212,255,0.15)] bg-[#0b111b]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex flex-col gap-2 items-start justify-center py-1">
            <Link href="/" className="flex items-center gap-3 hover:opacity-90 transition-opacity">
              <Cpu className="w-8 h-8 text-[#00d4ff] animate-pulse" />
              <span className="font-orbitron text-xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#00d4ff] via-cyan-400 to-blue-500 drop-shadow-[0_0_15px_rgba(0,212,255,0.3)]">
                AETHER HUB
              </span>
            </Link>

            <button 
              onClick={() => router.push('/')}
              className="mt-1 flex items-center gap-1.5 text-xs tracking-wider uppercase font-semibold text-slate-400 hover:text-cyan-400 transition-all duration-200 cursor-pointer bg-slate-900/50 px-3 py-1 rounded-md border border-slate-800 hover:border-cyan-500/30"
            >
              <span>← Back to Dashboard</span>
            </button>
          </div>
          <div className="flex items-center gap-6 font-orbitron text-xs tracking-wider text-gray-400">
            <span className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-[#00d4ff]" /> LIVE EDGE ENGINE</span>
            <span className="flex items-center gap-1.5"><Award className="w-3.5 h-3.5 text-yellow-400" /> STABLE DB READY</span>
          </div>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Sidebar Navigation Tree */}
        <aside className="lg:col-span-1 bg-[#111a2e]/50 border border-[rgba(0,212,255,0.1)] rounded-xl p-5 shadow-2xl backdrop-blur-sm self-start">
          <h2 className="font-orbitron text-xs font-bold uppercase tracking-widest text-[#00d4ff] mb-4 flex items-center gap-2">
            <Layers className="w-4 h-4" /> KNOWLEDGE MAP
          </h2>
          
          <div className="space-y-4">
            {HIERARCHY_DATA.map((domain) => (
              <div key={domain.id} className="space-y-1">
                {/* Domain Link */}
                <button
                  onClick={() => toggleDomain(domain.id)}
                  className="w-full flex items-center justify-between py-1.5 text-sm font-orbitron font-bold text-gray-300 hover:text-[#00d4ff] transition-colors"
                >
                  <span className="truncate">{domain.name}</span>
                  {expandedDomains[domain.id] ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                </button>

                {expandedDomains[domain.id] && (
                  <div className="pl-3 border-l border-[rgba(0,212,255,0.1)] ml-1 space-y-3 pt-1">
                    {domain.subDomains.map((sub) => (
                      <div key={sub.id} className="space-y-1">
                        {/* Subdomain Link */}
                        <button
                          onClick={() => toggleSubdomain(sub.id)}
                          className="w-full flex items-center justify-between py-1 text-xs font-semibold text-gray-400 hover:text-[#00d4ff] transition-colors"
                        >
                          <span className="truncate">{sub.name}</span>
                          {expandedSubdomains[sub.id] ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                        </button>

                        {expandedSubdomains[sub.id] && (
                          <div className="pl-3 space-y-1 pt-0.5">
                            {sub.topics.map((topic) => {
                              const isActive = topic.id === topicId;
                              return (
                                <button
                                  key={topic.id}
                                  onClick={() => router.push(`/topics/${topic.id}`)}
                                  className={`w-full text-left py-1 px-2 rounded text-xs transition-all ${
                                    isActive 
                                      ? "bg-[rgba(0,212,255,0.1)] text-[#00d4ff] font-semibold border-l-2 border-[#00d4ff] shadow-[0_0_10px_rgba(0,212,255,0.1)]" 
                                      : "text-gray-500 hover:text-gray-300 hover:bg-[#111a2e]/30"
                                  }`}
                                >
                                  {topic.title}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* Main Dashboard Viewport */}
        <main className="lg:col-span-3 space-y-6">
          
          {/* Topic Detail Hero */}
          <div className="bg-[#111a2e]/30 border border-[rgba(0,212,255,0.08)] rounded-2xl p-6 relative overflow-hidden shadow-xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#00d4ff]/5 rounded-full blur-3xl pointer-events-none" />
            
            

            <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
              <h2 className="font-orbitron text-2xl lg:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-gray-100 to-[#00d4ff] drop-shadow-[0_2px_10px_rgba(0,212,255,0.1)]">
                {displayTitle}
              </h2>
              <span className={`px-2.5 py-1 rounded text-[10px] font-orbitron font-bold tracking-widest border uppercase ${
                displaySkill === "ADVANCED" 
                  ? "border-red-500/30 bg-red-500/10 text-red-400" 
                  : displaySkill === "INTERMEDIATE" 
                    ? "border-yellow-500/30 bg-yellow-500/10 text-yellow-400"
                    : "border-[#00d4ff]/30 bg-[#00d4ff]/10 text-[#00d4ff]"
              }`}>
                {displaySkill}
              </span>
            </div>
            
            <p className="text-gray-400 text-sm max-w-3xl leading-relaxed">
              {displaySummary}
            </p>
          </div>

          {/* Interactive Custom Tabs Selector */}
          <div className="border-b border-[rgba(0,212,255,0.15)] flex gap-6">
            <button
              onClick={() => setActiveTab("video")}
              className={`pb-3 font-orbitron text-sm font-bold uppercase tracking-widest relative transition-all ${
                activeTab === "video" 
                  ? "text-[#00d4ff] drop-shadow-[0_0_8px_rgba(0,212,255,0.4)]" 
                  : "text-gray-500 hover:text-gray-300"
              }`}
            >
              Video Lectures
              {activeTab === "video" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#00d4ff] shadow-[0_0_8px_#00d4ff]" />
              )}
            </button>
            <button
              onClick={() => setActiveTab("study")}
              className={`pb-3 font-orbitron text-sm font-bold uppercase tracking-widest relative transition-all ${
                activeTab === "study" 
                  ? "text-[#00d4ff] drop-shadow-[0_0_8px_rgba(0,212,255,0.4)]" 
                  : "text-gray-500 hover:text-gray-300"
              }`}
            >
              Study Materials
              {activeTab === "study" && (
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#00d4ff] shadow-[0_0_8px_#00d4ff]" />
              )}
            </button>
          </div>

          {/* Tab Contents Viewport */}
          <div>
            {loading ? (
              /* Loading and Pulse Skeleton State */
              <div className="space-y-6 py-12 flex flex-col items-center justify-center">
                <Loader2 className="w-8 h-8 text-[#00d4ff] animate-spin" />
                <p className="font-orbitron text-xs tracking-widest text-[#00d4ff] animate-pulse">
                  OPTIMIZING AND COMPILING AGGREGATED FEED...
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl mt-6">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-64 rounded-xl border border-gray-800 bg-gray-900/20 animate-pulse flex flex-col justify-end p-4">
                      <div className="h-4 bg-gray-800 rounded w-3/4 mb-2" />
                      <div className="h-3 bg-gray-800 rounded w-1/2" />
                    </div>
                  ))}
                </div>
              </div>
            ) : error ? (
              /* Error Feedback state */
              <div className="border border-red-500/20 bg-red-500/5 rounded-xl p-6 text-center space-y-2">
                <p className="text-red-400 font-semibold">Error Fetching Pipeline Content</p>
                <p className="text-gray-500 text-xs">{error}</p>
                <button
                  onClick={() => router.refresh()}
                  className="mt-2 px-4 py-1.5 rounded bg-red-950/40 border border-red-900/60 hover:bg-red-900/40 text-red-200 text-xs font-semibold transition-all"
                >
                  Retry Connection
                </button>
              </div>
            ) : activeTab === "video" ? (
              /* Video Lectures Grid View */
              videoResources.length === 0 ? (
                <div className="border border-dashed border-[rgba(0,212,255,0.15)] rounded-xl py-16 text-center text-gray-500">
                  <Video className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No video lectures found for this topic query.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {videoResources.map((video) => (
                    <div 
                      key={video.id} 
                      className="bg-[#111a2e]/45 border border-[rgba(0,212,255,0.12)] rounded-xl overflow-hidden shadow-lg group hover:border-[#00d4ff]/40 hover:shadow-[0_0_15px_rgba(0,212,255,0.15)] transition-all duration-300"
                    >
                      {/* Video Player Frame Container */}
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
                        <h4 className="font-semibold text-sm line-clamp-2 text-white group-hover:text-[#00d4ff] transition-colors leading-tight">
                          {video.title}
                        </h4>
                        <div className="flex items-center justify-between text-[11px] text-gray-500">
                          <span className="truncate max-w-[150px]">{video.author || "Unknown Creator"}</span>
                          <span className="font-mono text-[9px] uppercase border border-gray-800 px-1.5 py-0.5 rounded bg-black/20">
                            {video.source || "YouTube"}
                          </span>
                        </div>
                        {video.summary && (
                          <p className="text-[11px] text-gray-400 line-clamp-2 leading-relaxed pt-1 border-t border-gray-800/60">
                            {video.summary}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              /* Study Materials List View */
              studyResources.length === 0 ? (
                <div className="border border-dashed border-[rgba(0,212,255,0.15)] rounded-xl py-16 text-center text-gray-500">
                  <BookOpen className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">No study references loaded.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {studyResources.map((resource) => (
                    <div 
                      key={resource.id}
                      className="bg-[#111a2e]/45 border border-[rgba(0,212,255,0.12)] hover:border-[#00d4ff]/40 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-md transition-all duration-300"
                    >
                      <div className="flex items-start gap-3.5 max-w-2xl">
                        <div className="p-2.5 rounded-lg bg-[rgba(0,212,255,0.06)] border border-[rgba(0,212,255,0.1)] text-[#00d4ff] shrink-0 mt-0.5">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-semibold text-sm text-white leading-snug">
                            {resource.title}
                          </h4>
                          <p className="text-[11px] text-gray-400 line-clamp-2 leading-normal">
                            {resource.summary || "Official documentation and learning syllabus."}
                          </p>
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 font-mono">
                            <span>Author: {resource.author || "Community Contributors"}</span>
                            <span>•</span>
                            <span className="text-[#00d4ff]/80">{resource.type}</span>
                          </div>
                        </div>
                      </div>

                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 self-end md:self-center px-4 py-2 rounded-lg bg-[rgba(0,212,255,0.08)] hover:bg-[#00d4ff] border border-[#00d4ff]/30 text-xs font-bold text-[#00d4ff] hover:text-black font-orbitron transition-all shrink-0 uppercase tracking-widest shadow-md hover:shadow-[0_0_12px_rgba(0,212,255,0.3)]"
                      >
                        Navigate <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>

          {/* AI Challenger Assessment Game Accordion */}
          <div className="mt-8 bg-[#111a2e]/30 border border-[rgba(0,212,255,0.12)] rounded-2xl overflow-hidden shadow-xl">
            {/* Header / Trigger */}
            <button
              onClick={() => {
                if (isQuizOpen) {
                  setIsQuizOpen(false);
                } else {
                  handleStartQuiz();
                }
              }}
              className="w-full flex items-center justify-between p-5 bg-[#111a2e]/60 hover:bg-[#111a2e] transition-colors border-b border-[rgba(0,212,255,0.08)] cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <Award className={`w-6 h-6 text-[#00d4ff] ${isQuizOpen ? 'animate-bounce' : 'animate-pulse'}`} />
                <div className="text-left">
                  <h3 className="font-orbitron text-sm sm:text-base font-black tracking-widest text-[#00d4ff] drop-shadow-[0_0_10px_rgba(0,212,255,0.3)]">
                    AI CHALLENGER ASSESSMENT GAME
                  </h3>
                  <p className="text-[10px] text-gray-500 font-mono uppercase tracking-wider">
                    Evaluate cognitive comprehension with custom multiple-choice challenges
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:inline-block font-orbitron text-[10px] font-bold text-[#00d4ff]/80 border border-[#00d4ff]/30 px-2 py-0.5 rounded bg-[#00d4ff]/5 tracking-widest uppercase">
                  {isQuizOpen ? "COLLAPSE" : "START ASSESSMENT"}
                </span>
                {isQuizOpen ? <ChevronDown className="w-5 h-5 text-gray-400" /> : <ChevronRight className="w-5 h-5 text-[#00d4ff]" />}
              </div>
            </button>

            {/* Accordion Content */}
            {isQuizOpen && (
              <div className="p-6 bg-[#0b111b]/40 border-t border-[rgba(0,212,255,0.05)]">
                {isQuizLoading ? (
                  <div className="py-12 flex flex-col items-center justify-center space-y-4">
                    <Loader2 className="w-8 h-8 text-[#00d4ff] animate-spin" />
                    <p className="font-orbitron text-xs tracking-widest text-[#00d4ff] animate-pulse uppercase">
                      Compiling Cognitive Challenger Grid...
                    </p>
                  </div>
                ) : quizError ? (
                  <div className="py-6 text-center space-y-3">
                    <p className="text-red-400 font-mono text-xs">Error: {quizError}</p>
                    <button
                      onClick={handleStartQuiz}
                      className="px-4 py-1.5 rounded bg-red-950/40 border border-red-900/60 hover:bg-red-900/40 text-red-200 text-xs font-semibold font-orbitron transition-all tracking-wider uppercase"
                    >
                      Retry Generation
                    </button>
                  </div>
                ) : quizQuestions.length > 0 ? (
                  !quizSubmitted ? (
                    /* Active Quiz Interface */
                    <div className="space-y-6">
                      <div className="flex items-center justify-between border-b border-gray-800 pb-3">
                        <span className="font-orbitron text-[10px] font-black text-gray-500 uppercase tracking-widest">
                          CHALLENGE PROGRESS: {currentQuestionIdx + 1} / {quizQuestions.length}
                        </span>
                        <span className="font-mono text-[10px] text-[#00d4ff]">
                          {Math.round(((currentQuestionIdx) / quizQuestions.length) * 100)}% COMPLETE
                        </span>
                      </div>

                      <div className="space-y-4">
                        <h4 className="font-sans text-sm sm:text-base font-semibold text-white leading-relaxed">
                          {quizQuestions[currentQuestionIdx].question}
                        </h4>

                        <div className="grid grid-cols-1 gap-3.5 pt-2">
                          {quizQuestions[currentQuestionIdx].options.map((option, oIdx) => {
                            const isSelected = selectedAnswers[currentQuestionIdx] === oIdx;
                            return (
                              <button
                                key={oIdx}
                                onClick={() => handleSelectOption(oIdx)}
                                className={`text-left p-4 rounded-xl border font-sans text-xs sm:text-sm transition-all duration-300 flex items-center justify-between cursor-pointer ${
                                  isSelected
                                    ? "bg-[#00d4ff]/10 border-[#00d4ff] text-[#00d4ff] shadow-[0_0_15px_rgba(0,212,255,0.15)]"
                                    : "bg-[#111a2e]/30 border-[rgba(0,212,255,0.1)] hover:border-[#00d4ff]/40 text-gray-300 hover:text-white"
                                }`}
                              >
                                <span>{option}</span>
                                <span className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ml-3 text-[10px] font-mono font-bold ${
                                  isSelected ? "border-[#00d4ff] text-[#00d4ff]" : "border-gray-700 text-gray-500"
                                }`}>
                                  {String.fromCharCode(65 + oIdx)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex justify-between items-center pt-4 border-t border-gray-800">
                        <button
                          disabled={currentQuestionIdx === 0}
                          onClick={handlePrevQuestion}
                          className="px-4 py-2 text-xs font-orbitron font-semibold tracking-wider text-gray-400 hover:text-white disabled:opacity-35 transition-all cursor-pointer"
                        >
                          [PREV]
                        </button>
                        <button
                          disabled={selectedAnswers[currentQuestionIdx] === null}
                          onClick={handleNextQuestion}
                          className="px-5 py-2 bg-[#00d4ff]/10 hover:bg-[#00d4ff]/25 border border-[#00d4ff]/40 text-[#00d4ff] text-xs font-orbitron font-bold tracking-widest uppercase rounded-lg disabled:opacity-40 transition-all cursor-pointer"
                        >
                          {currentQuestionIdx === quizQuestions.length - 1 ? "Submit Assessment" : "Next Question"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Quiz Results Interface */
                    <div className="space-y-6 animate-fade-in">
                      <div className="text-center p-6 border border-[rgba(0,212,255,0.15)] rounded-2xl bg-[#111a2e]/25 shadow-2xl relative overflow-hidden">
                        {quizScore >= 3 && (
                          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,212,255,0.08),transparent_70%)] pointer-events-none" />
                        )}
                        <h4 className="font-orbitron text-xs font-bold tracking-widest text-[#00d4ff] uppercase mb-1">
                          COGNITIVE EVALUATION COMPLETE
                        </h4>
                        <div className="text-4xl sm:text-5xl font-orbitron font-black text-white tracking-widest drop-shadow-[0_0_15px_rgba(0,212,255,0.4)] my-3">
                          {quizScore} / {quizQuestions.length}
                        </div>
                        <p className="text-xs text-gray-400 max-w-sm mx-auto uppercase tracking-wider font-mono">
                          Score: {Math.round((quizScore / quizQuestions.length) * 100)}% • Completion status:{" "}
                          <span className={quizScore >= 3 ? "text-green-400 font-bold" : "text-yellow-400 font-bold"}>
                            {quizScore >= 3 ? "PASSED" : "STABILITY UNDER REVIEW"}
                          </span>
                        </p>
                      </div>

                      {/* Diagnostic Explanations */}
                      <div className="space-y-4">
                        <h5 className="font-orbitron text-xs font-bold text-gray-400 tracking-wider uppercase border-b border-gray-800 pb-2">
                          Detailed Assessment Breakdown
                        </h5>

                        <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-1">
                          {quizQuestions.map((q, idx) => {
                            const isCorrect = selectedAnswers[idx] === q.correctIndex;
                            return (
                              <div key={idx} className="p-4 bg-[#111a2e]/20 border border-gray-800/80 rounded-xl space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                  <h6 className="font-sans text-xs sm:text-sm font-semibold text-white">
                                    {idx + 1}. {q.question}
                                  </h6>
                                  <span className={`text-[10px] font-orbitron font-bold uppercase border px-2 py-0.5 rounded shrink-0 ${
                                    isCorrect 
                                      ? "border-green-500/30 text-green-400 bg-green-950/10" 
                                      : "border-red-500/30 text-red-400 bg-red-950/10"
                                  }`}>
                                    {isCorrect ? "CORRECT" : "INCORRECT"}
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 gap-2 pl-2 border-l-2 border-gray-800">
                                  {q.options.map((opt, oIdx) => {
                                    const isSelected = selectedAnswers[idx] === oIdx;
                                    const isCorrectOpt = q.correctIndex === oIdx;
                                    return (
                                      <div
                                        key={oIdx}
                                        className={`p-2 rounded text-xs transition-all ${
                                          isCorrectOpt
                                            ? "text-green-400 border border-green-500/20 bg-green-950/5"
                                            : isSelected
                                              ? "text-red-400 border border-red-500/20 bg-red-950/5"
                                              : "text-gray-400"
                                        }`}
                                      >
                                        <span className="font-mono font-bold mr-1.5">[{String.fromCharCode(65 + oIdx)}]</span>
                                        <span>{opt}</span>
                                        {isCorrectOpt && <span className="ml-2 font-mono text-[9px] text-green-400/80">(CORRECT ANSWER)</span>}
                                        {isSelected && !isCorrectOpt && <span className="ml-2 font-mono text-[9px] text-red-400/80">(YOUR ANSWER)</span>}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-gray-800 flex justify-center">
                        <button
                          onClick={handleResetQuiz}
                          className="px-6 py-2.5 bg-[#00d4ff]/10 hover:bg-[#00d4ff]/20 border border-[#00d4ff]/30 text-[#00d4ff] hover:text-[#00d4ff] font-orbitron font-bold text-xs tracking-widest uppercase rounded-lg transition-all cursor-pointer shadow-[0_0_12px_rgba(0,212,255,0.1)]"
                        >
                          Retake Assessment Game
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <p className="text-center text-gray-500 text-xs font-mono py-4">No questions compiled.</p>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

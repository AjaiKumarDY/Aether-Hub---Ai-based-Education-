"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useSession, signIn, signOut } from "next-auth/react";
import { Cpu, Terminal, ArrowRight, Globe, Search, ArrowLeft, Video, Send, RefreshCw, Bot, Sparkles, MessageSquare } from "lucide-react";

const INDEX_TOPICS = [
  {
    id: "nextjs-15",
    title: "Next.js 15 App Router",
    category: "Web Development",
    difficulty: "Advanced",
    color: "cyan"
  },
  {
    id: "react-19",
    title: "React 19 Hooks & Server Actions",
    category: "Web Development",
    difficulty: "Intermediate",
    color: "yellow"
  },
  {
    id: "tailwind-v4",
    title: "Tailwind CSS v4 Engine",
    category: "Web Development",
    difficulty: "Beginner",
    color: "green"
  },
  {
    id: "load-balancing",
    title: "Load Balancing Strategies",
    category: "System Design",
    difficulty: "Intermediate",
    color: "yellow"
  },
  {
    id: "db-replication",
    title: "Database Replication Patterns",
    category: "System Design",
    difficulty: "Advanced",
    color: "red"
  },
  {
    id: "rag",
    title: "Retrieval-Augmented Generation (RAG)",
    category: "Artificial Intelligence",
    difficulty: "Advanced",
    color: "red"
  },
  {
    id: "prompt-eng",
    title: "Systemic Prompt Engineering",
    category: "Artificial Intelligence",
    difficulty: "Beginner",
    color: "cyan"
  }
];

interface DiscoveredResource {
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

interface DiscoveredTopic {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  skillLevel: string;
}

export default function Home() {
  const { data: session } = useSession();
  
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [discoveredTopic, setDiscoveredTopic] = useState<DiscoveredTopic | null>(null);
  const [discoveredResources, setDiscoveredResources] = useState<DiscoveredResource[] | null>(null);
  
  // Profile panel visibility and enrolled topics state
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [enrolledTopics, setEnrolledTopics] = useState<DiscoveredTopic[]>([]);

  // Copilot states
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [copilotTab, setCopilotTab] = useState<"chat" | "map">("chat");
  const [chatMessages, setChatMessages] = useState<{ sender: "user" | "copilot", text: string }[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [mermaidMap, setMermaidMap] = useState<string | null>(null);
  const [isMapLoading, setIsMapLoading] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const fetchEnrolledTopics = async () => {
    if (!session) return;
    try {
      const res = await fetch("/api/user/enrolled");
      if (res.ok) {
        const data = await res.json();
        setEnrolledTopics(data.topics || []);
      }
    } catch (err) {
      console.error("Failed to fetch enrolled topics:", err);
    }
  };

  useEffect(() => {
    if (session) {
      fetchEnrolledTopics();
    } else {
      setEnrolledTopics([]);
    }
  }, [session, discoveredTopic]);

  const handleSendChatMessage = async () => {
    if (!chatInput.trim() || isChatLoading) return;
    const userMessage = chatInput.trim();
    setChatInput("");
    setChatMessages((prev) => [...prev, { sender: "user", text: userMessage }]);
    setIsChatLoading(true);
    try {
      const res = await fetch("/api/ai-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to communicate with Copilot.");
      setChatMessages((prev) => [...prev, { sender: "copilot", text: data.reply }]);
    } catch (err: any) {
      setChatMessages((prev) => [...prev, { sender: "copilot", text: `Error: ${err.message || "Something went wrong."}` }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleGenerateMap = async () => {
    setIsMapLoading(true);
    setMapError(null);
    setMermaidMap(null);
    try {
      const res = await fetch("/api/ai-assistant?generateMap=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to compile knowledge map.");
      setMermaidMap(data.map || "");
    } catch (err: any) {
      setMapError(err.message || "Failed to load map.");
    } finally {
      setIsMapLoading(false);
    }
  };

  const parseMermaidNodes = (mermaidStr: string) => {
    if (!mermaidStr) return [];
    const lines = mermaidStr.split(/[;\n]/);
    const connections: { from: string; to: string }[] = [];
    
    lines.forEach((line) => {
      const cleanLine = line.trim();
      if (!cleanLine || cleanLine.startsWith("graph")) return;
      if (cleanLine.includes("-->")) {
        const parts = cleanLine.split("-->").map(p => p.trim());
        if (parts.length >= 2) {
          const cleanPart = (p: string) => {
            const labelMatch = p.match(/(?:[A-Za-z0-9_-]+)?\s*\["?(.*?)"?\]/);
            if (labelMatch && labelMatch[1]) return labelMatch[1];
            const parenMatch = p.match(/(?:[A-Za-z0-9_-]+)?\s*\("?(.*?)"?\)/);
            if (parenMatch && parenMatch[1]) return parenMatch[1];
            return p.replace(/^[A-Za-z0-9_-]+\s*\[?"?|"?\]?$/g, "").trim();
          };
          connections.push({
            from: cleanPart(parts[0]),
            to: cleanPart(parts[1]),
          });
        }
      }
    });
    return connections;
  };

  const handleSearch = async () => {
    if (!query.trim()) return;
    setIsLoading(true);
    setError(null);
    setDiscoveredTopic(null);
    setDiscoveredResources(null);

    try {
      const response = await fetch("/api/search-discovery", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ searchQuery: query }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to discover topic.");
      }

      const data = await response.json();
      setDiscoveredTopic(data.topic);
      setDiscoveredResources(data.resources || []);
    } catch (err: any) {
      console.error("[Search-Discovery UI Error]:", err);
      setError(err.message || "An unexpected network error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadTopic = async (topicTitle: string) => {
    setQuery(topicTitle);
    setIsProfileOpen(false);
    setIsLoading(true);
    setError(null);
    setDiscoveredTopic(null);
    setDiscoveredResources(null);

    try {
      const response = await fetch("/api/search-discovery", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ searchQuery: topicTitle }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to load topic.");
      }

      const data = await response.json();
      setDiscoveredTopic(data.topic);
      setDiscoveredResources(data.resources || []);
    } catch (err: any) {
      console.error("[Load-Topic UI Error]:", err);
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b111b] text-gray-200 selection:bg-[#00d4ff] selection:text-black relative overflow-hidden flex flex-col justify-between">
      {/* Background Matrix/Cyber grid effect */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#111a2e_1px,transparent_1px),linear-gradient(to_bottom,#111a2e_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-30 pointer-events-none" />
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-[#00d4ff]/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-[rgba(0,212,255,0.1)] bg-[#0b111b]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Cpu className="w-8 h-8 text-[#00d4ff] animate-pulse" />
            <span className="font-orbitron text-xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#00d4ff] via-cyan-400 to-blue-500 drop-shadow-[0_0_15px_rgba(0,212,255,0.3)]">
              AETHER HUB
            </span>
          </div>

          <div className="flex items-center gap-6">
            <Link 
              href="/school" 
              className="text-xs font-orbitron font-bold tracking-wider text-gray-400 hover:text-[#00d4ff] transition-all uppercase"
            >
              [K-12 Space]
            </Link>
            <Link 
              href="/aptitude" 
              className="text-xs font-orbitron font-bold tracking-wider text-gray-400 hover:text-[#00d4ff] transition-all uppercase"
            >
              [Aptitude Hub]
            </Link>
            <div className="hidden sm:flex items-center gap-4 text-xs font-orbitron tracking-wider text-gray-400 border-l border-gray-800 pl-4">
              <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5 text-[#00d4ff]" /> V0.1.0-ALPHA</span>
            </div>

            {/* Profile Dropdown / Login Button */}
            {session ? (
              <button
                onClick={() => setIsProfileOpen(true)}
                className="w-9 h-9 rounded-full border border-[#00d4ff]/50 hover:border-[#00d4ff] shadow-[0_0_10px_rgba(0,212,255,0.15)] hover:shadow-[0_0_20px_rgba(0,212,255,0.4)] overflow-hidden transition-all duration-300 flex items-center justify-center cursor-pointer"
              >
                <img
                  src={session.user?.image || "https://www.gravatar.com/avatar?d=mp"}
                  alt={session.user?.name || "Profile Avatar"}
                  className="w-full h-full object-cover"
                />
              </button>
            ) : (
              <button
                onClick={() => signIn("google")}
                className="px-4 py-1.5 border border-[#00d4ff]/30 hover:border-[#00d4ff] text-[#00d4ff] bg-[#00d4ff]/5 hover:bg-[#00d4ff]/10 font-orbitron font-bold text-xs tracking-wider uppercase rounded-lg transition-all duration-300 shadow-[0_0_8px_rgba(0,212,255,0.1)] hover:shadow-[0_0_15px_rgba(0,212,255,0.3)] cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Landing Dashboard */}
      <main className="max-w-6xl mx-auto px-4 py-16 flex-grow flex flex-col justify-center space-y-12 relative z-10 w-full">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#00d4ff]/30 bg-[#00d4ff]/10 text-[#00d4ff] font-orbitron text-[10px] tracking-widest uppercase mb-2 animate-bounce">
            <Terminal className="w-3.5 h-3.5" /> AI-Powered Education Aggregator
          </div>
          <h2 className="font-orbitron text-4xl sm:text-6xl font-black tracking-wider text-white">
            EXPLORE THE <span className="text-[#00d4ff] drop-shadow-[0_0_15px_rgba(0,212,255,0.4)]">AETHER</span>
          </h2>
          <p className="text-gray-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Curate, organize, and study custom roadmaps automatically generated by artificial intelligence. Access filtered YouTube lectures and study references dynamically.
          </p>
        </div>

        {/* Sleek Search Bar */}
        <div className="max-w-2xl mx-auto w-full space-y-4">
          <div className="relative flex items-center bg-[#111a2e]/60 border border-[rgba(0,212,255,0.15)] focus-within:border-[#00d4ff] focus-within:shadow-[0_0_20px_rgba(0,212,255,0.3)] rounded-xl overflow-hidden p-1.5 transition-all duration-300">
            <div className="pl-3.5 pr-2 text-gray-500 flex items-center">
              <Search className="w-5 h-5 text-gray-400 focus-within:text-[#00d4ff]" />
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
              placeholder="Query any engineering or academic topic..."
              className="w-full bg-transparent border-0 outline-none text-white placeholder-gray-500 font-mono text-sm pr-4 py-2"
              disabled={isLoading}
            />
            <button
              onClick={handleSearch}
              disabled={isLoading}
              className="bg-[#00d4ff]/10 hover:bg-[#00d4ff]/20 text-[#00d4ff] border border-[#00d4ff]/30 hover:border-[#00d4ff]/60 px-5 py-2 rounded-lg font-orbitron font-bold text-xs tracking-wider uppercase transition-all duration-300 disabled:opacity-50 shrink-0 cursor-pointer"
            >
              Discover Topic
            </button>
          </div>
          {error && (
            <p className="text-red-500 text-xs font-mono text-center">{error}</p>
          )}
        </div>

        {/* Loading state, Discovered results, or Default Grid */}
        {isLoading ? (
          <div className="space-y-4 w-full">
            <h3 className="font-orbitron text-xs tracking-widest text-[#00d4ff] animate-pulse text-center uppercase">
              Connecting AETHER discovery engine...
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 w-full">
              {[1, 2, 3, 4].map((i) => (
                <div 
                  key={i} 
                  className="bg-[#111a2e]/30 border border-[rgba(0,212,255,0.08)] rounded-xl overflow-hidden shadow-lg animate-pulse"
                >
                  <div className="aspect-video bg-gray-800/40" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 bg-gray-800/50 rounded w-3/4" />
                    <div className="h-3 bg-gray-800/30 rounded w-1/2" />
                    <div className="space-y-1.5 pt-2 border-t border-gray-800/40">
                      <div className="h-2.5 bg-gray-800/20 rounded w-full" />
                      <div className="h-2.5 bg-gray-800/20 rounded w-5/6" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : discoveredTopic && discoveredResources ? (
          <div className="space-y-8 animate-fade-in w-full">
            {/* Discovered Topic Header */}
            <div className="bg-[#111a2e]/35 border border-[rgba(0,212,255,0.12)] rounded-2xl p-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-3 font-mono text-[9px] text-[#00d4ff]/50 uppercase tracking-widest bg-[#00d4ff]/5 border-l border-b border-[rgba(0,212,255,0.12)] rounded-bl-xl">
                On-Demand Discovery
              </div>
              <div className="space-y-2 max-w-3xl">
                {discoveredTopic && (
                  <button
                    onClick={() => {
                      setDiscoveredTopic(null);
                      setDiscoveredResources(null);
                      setQuery("");
                      setError(null);
                    }}
                    className="inline-flex items-center gap-2 text-xs font-orbitron font-bold tracking-wider text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer mb-3 uppercase"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Dashboard
                  </button>
                )}
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-[#00d4ff]/30 text-[#00d4ff] bg-[#00d4ff]/10 font-orbitron text-[9px] tracking-widest uppercase">
                  {discoveredTopic.skillLevel || "INTERMEDIATE"}
                </span>
                <h3 className="font-orbitron text-2xl font-bold text-white tracking-wide">
                  {discoveredTopic.title}
                </h3>
                {discoveredTopic.summary && (
                  <p className="text-sm text-gray-400 leading-relaxed font-sans">
                    {discoveredTopic.summary}
                  </p>
                )}
              </div>
              
              <div className="mt-5 pt-4 border-t border-gray-800 flex justify-between items-center">
                <button
                  onClick={() => {
                    setDiscoveredTopic(null);
                    setDiscoveredResources(null);
                    setQuery("");
                    setError(null);
                  }}
                  className="inline-flex items-center gap-2 text-xs font-orbitron font-semibold tracking-wider text-gray-400 hover:text-[#00d4ff] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  RETURN TO DASHBOARD
                </button>
              </div>
            </div>

            {/* Video Resources Grid */}
            {discoveredResources.length === 0 ? (
              <div className="border border-dashed border-[rgba(0,212,255,0.15)] rounded-xl py-16 text-center text-gray-500">
                <Video className="w-12 h-12 mx-auto mb-3 opacity-30 text-[#00d4ff]" />
                <p className="text-sm font-mono">No video resources found for this query.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 w-full">
                {discoveredResources.map((video) => (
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
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-4 w-full">
            {INDEX_TOPICS.map((topic) => (
              <Link 
                key={topic.id}
                href={`/topics/${topic.id}`}
                className="bg-[#111a2e]/40 border border-[rgba(0,212,255,0.12)] hover:border-[#00d4ff]/50 rounded-xl p-5 shadow-lg group hover:shadow-[0_0_20px_rgba(0,212,255,0.15)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between h-48"
              >
                <div>
                  <div className="flex items-center justify-between mb-3 text-[10px] font-mono tracking-widest uppercase">
                    <span className="text-gray-400">{topic.category}</span>
                    <span className={`px-1.5 py-0.5 rounded border ${
                      topic.difficulty === "Advanced" 
                        ? "border-red-500/30 text-red-400 bg-red-950/20" 
                        : topic.difficulty === "Intermediate"
                          ? "border-yellow-500/30 text-yellow-400 bg-yellow-950/20"
                          : "border-[#00d4ff]/30 text-[#00d4ff] bg-[#00d4ff]/10"
                    }`}>
                      {topic.difficulty}
                    </span>
                  </div>
                  <h3 className="font-orbitron text-base font-bold text-white group-hover:text-[#00d4ff] transition-colors leading-tight">
                    {topic.title}
                  </h3>
                </div>

                <div className="flex items-center justify-between text-xs text-[#00d4ff] font-orbitron font-semibold tracking-wider pt-4 border-t border-gray-800/60 mt-4">
                  <span>CONNECT ENGINE</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {/* Profile Sidebar Panel Overlay */}
      {isProfileOpen && session && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-fade-in">
          {/* Dismiss background */}
          <div className="absolute inset-0" onClick={() => setIsProfileOpen(false)} />
          
          {/* Cyber Drawer Panel */}
          <div className="relative w-full max-w-md h-full bg-[#0b111b] border-l border-[#00d4ff]/20 shadow-[0_0_50px_rgba(0,212,255,0.15)] flex flex-col justify-between p-6 overflow-y-auto">
            <div className="space-y-8">
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-gray-800 pb-4">
                <h3 className="font-orbitron text-base font-bold tracking-widest text-[#00d4ff] flex items-center gap-2">
                  <Terminal className="w-5 h-5" /> COGNITIVE PROFILE
                </h3>
                <button
                  onClick={() => setIsProfileOpen(false)}
                  className="text-gray-400 hover:text-white transition-colors font-mono text-xs cursor-pointer"
                >
                  [CLOSE]
                </button>
              </div>

              {/* User Account Info Details */}
              <div className="flex items-center gap-4 bg-[#111a2e]/50 border border-[rgba(0,212,255,0.1)] rounded-xl p-4">
                <img
                  src={session.user?.image || "https://www.gravatar.com/avatar?d=mp"}
                  alt={session.user?.name || "Avatar"}
                  className="w-12 h-12 rounded-full border border-[#00d4ff] object-cover"
                />
                <div>
                  <h4 className="font-orbitron text-sm font-bold text-white">{session.user?.name}</h4>
                  <p className="text-xs text-gray-400 font-mono">{session.user?.email}</p>
                </div>
              </div>

              {/* My Learning Section */}
              <div className="space-y-4">
                <h4 className="font-orbitron text-xs font-bold tracking-widest text-gray-400 uppercase">
                  MY LEARNING SECTION
                </h4>
                
                {enrolledTopics.length === 0 ? (
                  <div className="border border-dashed border-gray-800 rounded-xl p-6 text-center text-gray-500">
                    <p className="text-xs font-mono">No topics discovered or interacted with yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 max-h-[50vh] overflow-y-auto pr-1">
                    {enrolledTopics.map((topic) => (
                      <button
                        key={topic.id}
                        onClick={() => handleLoadTopic(topic.title)}
                        className="text-left bg-[#111a2e]/30 hover:bg-[#00d4ff]/10 border border-[rgba(0,212,255,0.1)] hover:border-[#00d4ff]/50 rounded-xl p-3.5 transition-all duration-300 group flex items-center justify-between cursor-pointer w-full"
                      >
                        <div className="space-y-1 pr-3 truncate flex-grow">
                          <h5 className="font-orbitron text-xs font-bold text-white group-hover:text-[#00d4ff] transition-colors truncate">
                            {topic.title}
                          </h5>
                          {topic.summary && (
                            <p className="text-[10px] text-gray-400 truncate leading-relaxed">
                              {topic.summary}
                            </p>
                          )}
                        </div>
                        <ArrowRight className="w-4 h-4 text-gray-500 group-hover:text-[#00d4ff] group-hover:translate-x-1 transition-all shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Logout CTA */}
            <div className="border-t border-gray-800 pt-6 mt-6">
              <button
                onClick={() => {
                  setIsProfileOpen(false);
                  signOut();
                }}
                className="w-full py-2.5 bg-red-950/20 border border-red-500/30 hover:border-red-500 hover:bg-red-500/10 text-red-400 font-orbitron font-bold text-xs tracking-widest uppercase rounded-lg transition-all duration-300 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating AI Copilot Toggle Button */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end">
        {isCopilotOpen && (
          /* Slide-out floating chat panel */
          <div className="w-80 sm:w-96 h-[500px] bg-[#0b111b]/95 border border-[#00d4ff]/30 shadow-[0_0_35px_rgba(0,212,255,0.25)] rounded-2xl flex flex-col overflow-hidden mb-4 animate-fade-in backdrop-blur-md">
            {/* Panel Header */}
            <div className="bg-[#111a2e]/80 border-b border-[#00d4ff]/10 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#00d4ff] animate-pulse" />
                <span className="font-orbitron text-xs font-black tracking-widest text-[#00d4ff] drop-shadow-[0_0_8px_rgba(0,212,255,0.4)]">
                  AETHER AI COPILOT
                </span>
              </div>
              <button
                onClick={() => setIsCopilotOpen(false)}
                className="text-gray-400 hover:text-white transition-colors font-mono text-[10px] cursor-pointer"
              >
                [CLOSE]
              </button>
            </div>

            {/* Sub-tabs Selector */}
            <div className="border-b border-gray-800 flex bg-black/10">
              <button
                onClick={() => setCopilotTab("chat")}
                className={`flex-1 py-2.5 font-orbitron text-[10px] font-bold uppercase tracking-wider relative transition-all border-r border-gray-800/60 ${
                  copilotTab === "chat" ? "text-[#00d4ff] bg-[#111a2e]/30" : "text-gray-500 hover:text-gray-300"
                }`}
              >
                Study Copilot
                {copilotTab === "chat" && (
                  <span className="absolute bottom-0 left-0 w-full h-[1.5px] bg-[#00d4ff] shadow-[0_0_6px_#00d4ff]" />
                )}
              </button>
              <button
                onClick={() => {
                  setCopilotTab("map");
                  if (session) handleGenerateMap();
                }}
                className={`flex-1 py-2.5 font-orbitron text-[10px] font-bold uppercase tracking-wider relative transition-all ${
                  copilotTab === "map" ? "text-[#00d4ff] bg-[#111a2e]/30" : "text-gray-500 hover:text-gray-300"
                }`}
              >
                My Knowledge Map
                {copilotTab === "map" && (
                  <span className="absolute bottom-0 left-0 w-full h-[1.5px] bg-[#00d4ff] shadow-[0_0_6px_#00d4ff]" />
                )}
              </button>
            </div>

            {/* Panel Body */}
            <div className="flex-grow p-4 overflow-y-auto flex flex-col justify-between h-full bg-[#0b111b]/40">
              {!session ? (
                /* Session Prompt */
                <div className="flex-grow flex flex-col items-center justify-center text-center space-y-4 py-8">
                  <Bot className="w-12 h-12 text-[#00d4ff]/45 animate-pulse" />
                  <div className="space-y-1">
                    <h4 className="font-orbitron text-xs font-bold text-white uppercase tracking-wider">
                      Authentication Required
                    </h4>
                    <p className="text-[10px] text-gray-500 font-mono max-w-[220px]">
                      Sign in with Google to enable historical data tracking and custom AI study plans.
                    </p>
                  </div>
                  <button
                    onClick={() => signIn("google")}
                    className="px-4 py-2 border border-[#00d4ff]/30 hover:border-[#00d4ff] text-[#00d4ff] bg-[#00d4ff]/10 hover:bg-[#00d4ff]/20 font-orbitron font-bold text-[10px] tracking-wider uppercase rounded-lg transition-all cursor-pointer"
                  >
                    Authenticate
                  </button>
                </div>
              ) : copilotTab === "chat" ? (
                /* Tab A: Study Copilot Chat */
                <div className="flex flex-col h-full justify-between">
                  <div className="flex-grow overflow-y-auto space-y-3 mb-4 pr-1 max-h-[320px]">
                    {chatMessages.length === 0 ? (
                      <div className="text-center py-8 space-y-2">
                        <Bot className="w-8 h-8 mx-auto text-[#00d4ff] animate-pulse" />
                        <p className="text-xs text-gray-300 leading-relaxed font-sans max-w-[240px] mx-auto">
                          Greetings. I am AETHER Copilot. Ask me questions about your curriculum or study path.
                        </p>
                      </div>
                    ) : (
                      chatMessages.map((msg, idx) => (
                        <div
                          key={idx}
                          className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
                        >
                          <span className="text-[8px] font-mono text-gray-500 uppercase tracking-widest mb-0.5">
                            {msg.sender === "user" ? "Candidate" : "Aether Copilot"}
                          </span>
                          <div
                            className={`p-3 rounded-xl text-xs max-w-[85%] leading-relaxed font-sans border ${
                              msg.sender === "user"
                                ? "bg-[#00d4ff]/5 border-[#00d4ff]/20 text-white"
                                : "bg-[#111a2e]/60 border-gray-800 text-gray-300"
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      ))
                    )}
                    {isChatLoading && (
                      <div className="flex items-center gap-1.5 text-gray-500 font-mono text-[9px] uppercase animate-pulse">
                        <RefreshCw className="w-3 h-3 animate-spin text-[#00d4ff]" /> Aether Copilot is thinking...
                      </div>
                    )}
                  </div>

                  {/* Input Form */}
                  <div className="flex items-center border border-gray-800 focus-within:border-[#00d4ff]/50 rounded-xl overflow-hidden p-1 bg-[#111a2e]/30">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSendChatMessage();
                      }}
                      placeholder="Ask the Study Copilot..."
                      className="w-full bg-transparent border-0 outline-none text-xs text-white placeholder-gray-500 px-3 py-1.5 font-sans"
                      disabled={isChatLoading}
                    />
                    <button
                      onClick={handleSendChatMessage}
                      disabled={isChatLoading || !chatInput.trim()}
                      className="p-2 text-[#00d4ff] hover:bg-[#00d4ff]/10 rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                /* Tab B: My Knowledge Map */
                <div className="flex flex-col h-full justify-between">
                  <div className="flex-grow overflow-y-auto space-y-4 mb-4 pr-1 max-h-[360px] w-full">
                    <div className="flex items-center justify-between border-b border-gray-800 pb-2">
                      <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">
                        Dynamic Learning Flow
                      </span>
                      <button
                        onClick={handleGenerateMap}
                        disabled={isMapLoading}
                        className="text-[9px] font-orbitron text-[#00d4ff] hover:text-white transition-colors uppercase disabled:opacity-40 cursor-pointer"
                      >
                        [RECOMPILE MAP]
                      </button>
                    </div>

                    {isMapLoading ? (
                      <div className="py-12 flex flex-col items-center justify-center space-y-3">
                        <RefreshCw className="w-6 h-6 text-[#00d4ff] animate-spin" />
                        <p className="font-orbitron text-[9px] tracking-widest text-[#00d4ff] animate-pulse uppercase">
                          Rendering Node Matrix...
                        </p>
                      </div>
                    ) : mapError ? (
                      <div className="border border-red-900/50 bg-red-950/15 rounded-xl p-4 text-center">
                        <p className="text-red-400 text-[10px] font-mono">{mapError}</p>
                      </div>
                    ) : mermaidMap ? (
                      <div className="space-y-4 w-full">
                        {/* Dynamic node grid rendering */}
                        <div className="space-y-2">
                          <span className="text-[9px] font-orbitron font-bold text-[#00d4ff]/80 block uppercase tracking-wider">
                            CONNECTED RELATIONSHIPS:
                          </span>
                          
                          {parseMermaidNodes(mermaidMap).length === 0 ? (
                            <p className="text-[10px] text-gray-500 font-mono">No active node connections found.</p>
                          ) : (
                            <div className="grid grid-cols-1 gap-2.5 w-full">
                              {parseMermaidNodes(mermaidMap).map((conn, cIdx) => (
                                <div 
                                  key={cIdx} 
                                  className="flex items-center justify-between bg-[#111a2e]/30 border border-gray-800 rounded-lg p-2.5 text-[10px] font-mono w-full"
                                >
                                  <span className="text-white truncate max-w-[120px] font-bold">{conn.from}</span>
                                  <span className="text-[#00d4ff] font-bold mx-2">➜</span>
                                  <span className="text-cyan-300 truncate max-w-[120px] font-bold">{conn.to}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Raw code display */}
                        <div className="space-y-1.5 pt-2 border-t border-gray-800/80">
                          <span className="text-[9px] font-orbitron font-bold text-gray-500 block uppercase tracking-wider">
                            MERMAID.JS SPECIFICATION:
                          </span>
                          <pre className="bg-black/30 border border-gray-800 rounded-lg p-3 text-[9px] font-mono text-gray-400 overflow-x-auto select-all leading-normal whitespace-pre-wrap">
                            {mermaidMap}
                          </pre>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-12 text-gray-500 font-mono text-xs">
                        No map generated. Click Recompile.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Toggle Circle Button */}
        <button
          onClick={() => {
            setIsCopilotOpen(!isCopilotOpen);
            if (!isCopilotOpen && copilotTab === "map" && session) {
              handleGenerateMap();
            }
          }}
          className="w-14 h-14 bg-[#0b111b] border-2 border-[#00d4ff] hover:border-cyan-300 hover:scale-105 shadow-[0_0_15px_rgba(0,212,255,0.3)] hover:shadow-[0_0_25px_rgba(0,212,255,0.6)] rounded-full flex items-center justify-center text-[#00d4ff] hover:text-white transition-all duration-300 relative group cursor-pointer animate-none"
        >
          <div className="absolute inset-0 rounded-full border-2 border-[#00d4ff]/20 animate-ping group-hover:hidden" />
          <MessageSquare className="w-6 h-6 animate-pulse" />
        </button>
      </div>

      {/* Footer */}
      <footer className="border-t border-[rgba(0,212,255,0.06)] bg-black/30 py-6 text-center text-xs text-gray-500 font-mono">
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

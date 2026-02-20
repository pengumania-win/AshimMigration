import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { 
  LayoutDashboard, 
  BarChart3, 
  Bell, 
  Settings, 
  LogOut, 
  Gem,
  ShieldAlert,
  Target,
  ChevronDown,
  Sun,
  Moon,
  Monitor,
  ClipboardList,
  Minimize2,
  Maximize2,
  TrendingUp,
  Rocket,
  Eye,
  Check,
  TicketCheck,
  User,
  Volume2,
  Square,
  Loader2,
  BarChart,
  AlertTriangle,
  ClipboardCheck,
  Briefcase,
  Sparkles,
  Search,
  Bot,
  Send,
  X,
  Plus,
  Pencil,
  Trash2,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useTheme } from "@/lib/theme";
import { useCompact } from "@/lib/compact";
import { useTicker } from "@/lib/ticker";
import { useAuth } from "@/lib/auth";
import { apiRequest, authFetch } from "@/lib/queryClient";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { theme, setTheme, resolved } = useTheme();
  const { compact, compactLevel, setCompactLevel, toggleCompact } = useCompact();
  const { tickerVisible, toggleTicker } = useTicker();
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (user) {
      queryClient.prefetchQuery({
        queryKey: ["/api/ruby/accounts", { groupBy: "parent" }],
        queryFn: async () => {
          const res = await authFetch("/api/ruby/accounts?groupBy=parent");
          if (!res.ok) throw new Error("Failed to prefetch accounts");
          return res.json();
        },
        staleTime: 120_000,
      });
    }
  }, [user]);

  const userInitials = user ? `${(user.firstName || "")[0] || ""}${(user.lastName || "")[0] || ""}`.toUpperCase() : "?";
  const userFullName = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "User";

  const [briefingOpen, setBriefingOpen] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(["forecast", "top_deals", "action_items"]);
  const [customPrompt, setCustomPrompt] = useState("");
  const [briefingState, setBriefingState] = useState<"idle" | "generating" | "done">("idle");
  const [briefingResult, setBriefingResult] = useState<{ sections: { title: string; text: string }[]; fullText: string; audio?: string } | null>(null);
  const [briefingError, setBriefingError] = useState<string | null>(null);
  const [briefingPopoverOpen, setBriefingPopoverOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<"idle" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [aiSearchOpen, setAiSearchOpen] = useState(false);
  const [aiQuery, setAiQuery] = useState("");
  const [aiStreaming, setAiStreaming] = useState(false);
  const [aiResponse, setAiResponse] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<number | null>(null);
  const [showAgentManager, setShowAgentManager] = useState(false);
  const [editingAgent, setEditingAgent] = useState<any | null>(null);
  const [agentForm, setAgentForm] = useState({ name: "", description: "", customPrompt: "", parentTemplateId: "" });
  const aiInputRef = useRef<HTMLInputElement>(null);
  const aiResponseRef = useRef<HTMLDivElement>(null);

  const { data: userAgents = [], refetch: refetchUserAgents } = useQuery<any[]>({
    queryKey: ["/api/user-agents"],
    enabled: !!user,
  });

  const { data: adminTemplates = [] } = useQuery<any[]>({
    queryKey: ["/api/agent-actions/templates"],
    enabled: !!user,
  });

  const createAgentMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/user-agents", data);
      return res.json();
    },
    onSuccess: () => { refetchUserAgents(); setEditingAgent(null); setAgentForm({ name: "", description: "", customPrompt: "", parentTemplateId: "" }); },
  });

  const updateAgentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PATCH", `/api/user-agents/${id}`, data);
      return res.json();
    },
    onSuccess: () => { refetchUserAgents(); setEditingAgent(null); setAgentForm({ name: "", description: "", customPrompt: "", parentTemplateId: "" }); },
  });

  const deleteAgentMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/user-agents/${id}`);
    },
    onSuccess: () => refetchUserAgents(),
  });

  const sendAiQuery = async () => {
    if (!aiQuery.trim() || aiStreaming) return;
    setAiStreaming(true);
    setAiResponse("");
    try {
      const res = await fetch("/api/ai/global-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message: aiQuery, agentId: selectedAgentId }),
      });
      if (!res.ok) throw new Error("Failed");
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No reader");
      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        const lines = text.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const json = JSON.parse(line.slice(6));
              if (json.content) {
                accumulated += json.content;
                setAiResponse(accumulated);
              }
              if (json.done) break;
            } catch {}
          }
        }
      }
    } catch (err) {
      setAiResponse("Sorry, something went wrong. Please try again.");
    }
    setAiStreaming(false);
  };

  useEffect(() => {
    if (aiResponseRef.current) {
      aiResponseRef.current.scrollTop = aiResponseRef.current.scrollHeight;
    }
  }, [aiResponse]);

  const VOICE_TOPICS = [
    { key: "forecast", label: "Forecast Summary", icon: BarChart, description: "Quota attainment and pipeline categories" },
    { key: "top_deals", label: "Top Deals", icon: TrendingUp, description: "Biggest committed and probable deals" },
    { key: "action_items", label: "Action Items", icon: ClipboardCheck, description: "Open actions, past due, priorities" },
    { key: "at_risk", label: "At-Risk Deals", icon: AlertTriangle, description: "High risk deals needing attention" },
  ];

  const toggleTopic = (key: string) => {
    setSelectedTopics(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const generateBriefing = async (mode: "text" | "voice" | "both") => {
    if (selectedTopics.length === 0 && !customPrompt.trim()) return;
    setBriefingState("generating");
    setBriefingResult(null);
    setBriefingError(null);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    setVoiceState("idle");
    try {
      const response = await authFetch("/api/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics: selectedTopics, customPrompt: customPrompt.trim().slice(0, 500), outputMode: mode }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || "Failed to generate briefing");
      }
      const data = await response.json();
      setBriefingResult(data);
      setBriefingState("done");
      if (mode === "text" || mode === "both") {
        setBriefingPopoverOpen(true);
      }
      if ((mode === "voice" || mode === "both") && data.audio) {
        playAudioBase64(data.audio);
      }
    } catch (err: any) {
      console.error("Briefing error:", err);
      const msg = err.message || "Could not generate briefing. Please try again.";
      setBriefingError(msg);
      setBriefingState("idle");
    }
  };

  const playAudioBase64 = (base64: string) => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => { setVoiceState("idle"); URL.revokeObjectURL(url); };
    audio.onerror = () => { setVoiceState("idle"); URL.revokeObjectURL(url); };
    audio.play();
    setVoiceState("playing");
  };

  const stopAudio = () => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; audioRef.current = null; }
    setVoiceState("idle");
  };

  const [viewAsUser, setViewAsUser] = useState<any>(null);
  const [viewAsSearch, setViewAsSearch] = useState("");

  const { data: allUsers = [] } = useQuery<any[]>({
    queryKey: ["/api/admin/users"],
    enabled: user?.role === "admin",
  });

  const viewAsMutation = useMutation({
    mutationFn: async (targetUserId: number | null) => {
      const res = await apiRequest("POST", "/api/admin/view-as", { targetUserId });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.cleared) {
        setViewAsUser(null);
      } else {
        setViewAsUser(data);
      }
      queryClient.invalidateQueries();
    },
  });

  const filteredUsers = allUsers.filter((u: any) => {
    if (!viewAsSearch) return true;
    const search = viewAsSearch.toLowerCase();
    return (
      `${u.firstName} ${u.lastName}`.toLowerCase().includes(search) ||
      u.email.toLowerCase().includes(search)
    );
  });

  const navigation = [
    { name: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard, slug: "dashboard" },
    { name: "Forecast", href: "/app/forecast", icon: BarChart3, slug: "forecast" },
    { name: "Accounts", href: "/app/ruby", icon: Gem, slug: "accounts" },
    { name: "Mgr Workspace", href: "/app/mgr-workspace", icon: Rocket, slug: "mgr-workspace" },
    { name: "AE Workspace", href: "/app/ae-workspace", icon: User, slug: "ae-workspace" },
    { name: "My Actions", href: "/app/my-actions", icon: ClipboardList, slug: "my-actions" },
    { name: "Alerts", href: "/app/alerts", icon: Bell, slug: "alerts" },
  ];

  const allowedNav = user?.allowedNavItems;
  const filteredNavigation = (!allowedNav || allowedNav.length === 0)
    ? navigation
    : navigation.filter(item => allowedNav.includes(item.slug));

  const adminNavigation = [
    { name: "Admin Center", href: "/app/admin", icon: Settings },
    { name: "Risk Rules", href: "/app/admin/risk-rules", icon: ShieldAlert },
    { name: "Quotas", href: "/app/admin/quotas", icon: Target },
  ];

  const isAdminActive = adminNavigation.some(item => location === item.href);

  return (
    <div className="flex flex-col min-h-screen w-full bg-background">
      <header className={`border-b border-border/60 bg-background/80 glass sticky top-0 z-50 shrink-0 ${compactLevel === "ultra" ? "h-9" : compact ? "h-10" : "h-13"}`}>
        <div className={`flex items-center h-full gap-1 ${compactLevel === "ultra" ? "px-2" : compact ? "px-3" : "px-5"}`}>
          <Sheet open={briefingOpen} onOpenChange={(open) => { if (!open && briefingState === "generating") return; setBriefingOpen(open); }}>
            <SheetTrigger asChild>
              <button className="flex items-center gap-2.5 mr-6 shrink-0 group cursor-pointer" data-testid="btn-briefing-menu">
                <div className={`size-8 rounded-lg flex items-center justify-center shadow-sm transition-all ${voiceState === "playing" ? "bg-blue-600 animate-pulse" : briefingState === "generating" ? "bg-blue-500" : "bg-foreground"} text-background`}>
                  {briefingState === "generating" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : voiceState === "playing" ? (
                    <Volume2 className="size-4" />
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                    </svg>
                  )}
                </div>
                <span className="font-extrabold text-[15px] tracking-tight hidden sm:inline" data-testid="text-app-name">RevPulse</span>
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[400px] sm:w-[440px] flex flex-col overflow-hidden">
              <SheetHeader className="shrink-0">
                <SheetTitle className="flex items-center gap-2 text-lg">
                  <Briefcase className="size-5" />
                  Briefing Topics
                </SheetTitle>
                <SheetDescription>
                  Choose what to include, then tap the icons in the header.
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto space-y-5 mt-4 pr-1">
                <div>
                  <p className="text-sm font-semibold mb-3">Topics</p>
                  <div className="space-y-2">
                    {VOICE_TOPICS.map(topic => (
                      <label
                        key={topic.key}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${selectedTopics.includes(topic.key) ? "border-blue-500/50 bg-blue-50/50 dark:bg-blue-950/20" : "border-border hover:bg-accent/50"}`}
                        data-testid={`checkbox-topic-${topic.key}`}
                      >
                        <Checkbox
                          checked={selectedTopics.includes(topic.key)}
                          onCheckedChange={() => toggleTopic(topic.key)}
                          className="mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <topic.icon className="size-4 text-muted-foreground shrink-0" />
                            <span className="text-sm font-medium">{topic.label}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{topic.description}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <Sparkles className="size-4 text-blue-500" />
                    Custom Question
                  </p>
                  <textarea
                    className="w-full rounded-lg border border-border bg-background p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/50 placeholder:text-muted-foreground/60"
                    rows={3}
                    placeholder="e.g., Which deals should I focus on this week?"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    data-testid="input-custom-prompt"
                  />
                </div>

                <div className="rounded-lg bg-accent/40 p-4 space-y-2">
                  <p className="text-xs font-medium text-foreground/70">How to generate</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <ClipboardCheck className="size-3.5 shrink-0" />
                    <span>Tap the document icon for a written executive brief</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Volume2 className="size-3.5 shrink-0" />
                    <span>Tap the speaker icon to hear a voice summary</span>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          <nav className="flex items-center gap-0.5 overflow-x-auto scrollbar-none">
            {filteredNavigation.map((item) => {
              const isActive = location === item.href || location.startsWith(`${item.href}/`);
              return (
                <Link key={item.name} href={item.href}>
                  <button
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-all duration-200 whitespace-nowrap ${
                      isActive
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    }`}
                    data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <item.icon className="size-[15px]" strokeWidth={isActive ? 2.5 : 2} />
                    <span className="hidden md:inline">{item.name}</span>
                  </button>
                </Link>
              );
            })}

          </nav>

          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className={`h-8 w-8 relative ${briefingState === "generating" ? "text-blue-500" : briefingResult ? "text-blue-600" : "text-muted-foreground hover:text-foreground"}`}
              disabled={briefingState === "generating"}
              onClick={() => {
                if (briefingResult) { setBriefingPopoverOpen(true); return; }
                setBriefingOpen(false);
                generateBriefing("text");
              }}
              title="Written executive brief"
              data-testid="btn-header-text-briefing"
            >
              {briefingState === "generating" ? <Loader2 className="size-[15px] animate-spin" /> : <ClipboardCheck className="size-[15px]" />}
              {briefingResult && briefingResult.sections.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 size-2 bg-blue-500 rounded-full" />
              )}
            </Button>

            <Dialog open={briefingPopoverOpen} onOpenChange={setBriefingPopoverOpen}>
              <DialogContent className="max-w-[80vw] w-[80vw] max-h-[85vh] overflow-y-auto rounded-2xl p-0 gap-0" data-testid="briefing-dialog">
                {briefingResult ? (
                  <div className="p-8 sm:p-10">
                    <div className="border-b border-border/30 pb-5 mb-6">
                      <h2 className="text-xl font-bold tracking-tight" style={{ fontFamily: "'Outfit', sans-serif" }}>Executive Brief</h2>
                      <p className="text-[12px] text-muted-foreground mt-1.5 tracking-wide uppercase">
                        {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                    <div className="space-y-6">
                      {briefingResult.sections.map((section, i) => (
                        <div key={i} data-testid={`briefing-section-${i}`}>
                          <h3 className="text-[13px] font-semibold text-foreground/70 uppercase tracking-wider mb-2.5">{section.title}</h3>
                          <p className="text-[14px] text-foreground/90 leading-[1.75] whitespace-pre-wrap">{section.text}</p>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-border/30 mt-6 pt-4 flex items-center justify-between">
                      <p className="text-[11px] text-muted-foreground/50 italic">Prepared by RevPulse AI</p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-[11px] gap-1.5"
                        onClick={() => { setBriefingPopoverOpen(false); setBriefingResult(null); generateBriefing("text"); }}
                        data-testid="btn-regenerate-brief"
                      >
                        <Loader2 className={`size-3 ${briefingState === "generating" ? "animate-spin" : ""}`} />
                        Regenerate
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="p-10 text-center space-y-3">
                    <Loader2 className="size-8 animate-spin text-blue-500 mx-auto" />
                    <p className="text-sm font-medium text-muted-foreground">Preparing your executive brief...</p>
                    <p className="text-xs text-muted-foreground/60">Analyzing your revenue data...</p>
                  </div>
                )}
              </DialogContent>
            </Dialog>

            <Button
              variant="ghost"
              size="icon"
              className={`h-8 w-8 relative ${voiceState === "playing" ? "text-blue-500" : briefingState === "generating" ? "text-blue-500/50" : "text-muted-foreground hover:text-foreground"}`}
              disabled={briefingState === "generating" || (selectedTopics.length === 0 && !customPrompt.trim())}
              onClick={() => {
                if (voiceState === "playing") { stopAudio(); return; }
                setBriefingOpen(false);
                generateBriefing("voice");
              }}
              title={voiceState === "playing" ? "Stop voice briefing" : "Play voice briefing"}
              data-testid="btn-header-voice-briefing"
            >
              {voiceState === "playing" ? <Square className="size-[13px]" /> : <Volume2 className="size-[15px]" />}
            </Button>

            <div className="w-px h-5 bg-border/60 mx-1" />

            <Link href="/app/alerts">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground relative" data-testid="btn-alerts-top">
                <Bell className="size-[15px]" />
                <span className="absolute top-1.5 right-1.5 size-1.5 bg-red-500 rounded-full"></span>
              </Button>
            </Link>

            <div className="w-px h-5 bg-border/60 mx-1" />

            <div className="relative">
              <button
                onClick={() => { setAiSearchOpen(!aiSearchOpen); setTimeout(() => aiInputRef.current?.focus(), 100); }}
                className={`flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium transition-all ${aiSearchOpen ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
                data-testid="btn-ai-agent-search"
              >
                <Bot className="size-[15px]" />
                <span className="hidden lg:inline">AI Agent</span>
              </button>

              {aiSearchOpen && (
                <div className="absolute right-0 top-10 w-[480px] bg-background border border-border rounded-xl shadow-xl z-50 overflow-hidden" data-testid="ai-agent-panel">
                  <div className="p-3 border-b border-border/50">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                        <input
                          ref={aiInputRef}
                          value={aiQuery}
                          onChange={e => setAiQuery(e.target.value)}
                          onKeyDown={e => { if (e.key === "Enter") sendAiQuery(); }}
                          placeholder="Ask RevPulse AI anything..."
                          className="w-full h-9 pl-8 pr-10 rounded-lg bg-muted/50 border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                          data-testid="input-ai-agent-query"
                        />
                        <button
                          onClick={sendAiQuery}
                          disabled={aiStreaming || !aiQuery.trim()}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 disabled:opacity-30 disabled:cursor-not-allowed"
                          data-testid="btn-ai-agent-send"
                        >
                          {aiStreaming ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                        </button>
                      </div>
                      <button
                        onClick={() => setAiSearchOpen(false)}
                        className="p-1.5 rounded-md text-muted-foreground hover:bg-accent"
                        data-testid="btn-ai-agent-close"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 mt-2">
                      <select
                        value={selectedAgentId ?? ""}
                        onChange={e => setSelectedAgentId(e.target.value ? parseInt(e.target.value) : null)}
                        className="h-7 text-[11px] rounded-md bg-muted/50 border border-border/50 px-2 flex-1 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                        data-testid="select-ai-agent"
                      >
                        <option value="">RevPulse AI (Default)</option>
                        {userAgents.filter((a: any) => a.isActive).map((a: any) => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => setShowAgentManager(!showAgentManager)}
                        className="h-7 px-2 rounded-md text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 flex items-center gap-1"
                        data-testid="btn-manage-agents"
                      >
                        <Settings className="size-3" />
                        My Agents
                      </button>
                    </div>
                  </div>

                  {aiResponse && (
                    <div ref={aiResponseRef} className="max-h-[350px] overflow-y-auto p-4 text-sm leading-relaxed whitespace-pre-wrap" data-testid="ai-agent-response">
                      {aiResponse}
                      {aiStreaming && <span className="inline-block w-1.5 h-4 bg-indigo-500 animate-pulse ml-0.5 -mb-0.5 rounded-sm" />}
                    </div>
                  )}

                  {showAgentManager && (
                    <div className="border-t border-border/50">
                      <div className="p-3">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">My Agents</h4>
                          <button
                            onClick={() => {
                              setEditingAgent({ isNew: true });
                              setAgentForm({ name: "", description: "", customPrompt: "", parentTemplateId: "" });
                            }}
                            className="h-6 px-2 rounded text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 flex items-center gap-1"
                            data-testid="btn-new-agent"
                          >
                            <Plus className="size-3" /> New
                          </button>
                        </div>

                        {userAgents.length === 0 && !editingAgent && (
                          <p className="text-xs text-muted-foreground py-2">No custom agents yet. Create one to personalize your AI experience.</p>
                        )}

                        {userAgents.map((agent: any) => (
                          <div key={agent.id} className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-muted/50 group" data-testid={`agent-row-${agent.id}`}>
                            <div className="flex items-center gap-2 min-w-0">
                              <Bot className="size-3.5 text-indigo-500 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-medium truncate">{agent.name}</p>
                                {agent.description && <p className="text-[10px] text-muted-foreground truncate">{agent.description}</p>}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() => {
                                  setEditingAgent(agent);
                                  setAgentForm({
                                    name: agent.name,
                                    description: agent.description || "",
                                    customPrompt: agent.customPrompt || "",
                                    parentTemplateId: agent.parentTemplateId?.toString() || "",
                                  });
                                }}
                                className="p-1 rounded hover:bg-accent"
                                data-testid={`btn-edit-agent-${agent.id}`}
                              >
                                <Pencil className="size-3 text-muted-foreground" />
                              </button>
                              <button
                                onClick={() => deleteAgentMutation.mutate(agent.id)}
                                className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20"
                                data-testid={`btn-delete-agent-${agent.id}`}
                              >
                                <Trash2 className="size-3 text-red-400" />
                              </button>
                            </div>
                          </div>
                        ))}

                        {editingAgent && (
                          <div className="mt-2 p-3 rounded-lg bg-muted/30 border border-border/50 space-y-2" data-testid="agent-edit-form">
                            <input
                              value={agentForm.name}
                              onChange={e => setAgentForm(f => ({ ...f, name: e.target.value }))}
                              placeholder="Agent name..."
                              className="w-full h-8 px-2.5 rounded-md bg-background border border-border/50 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"
                              data-testid="input-agent-name"
                            />
                            <input
                              value={agentForm.description}
                              onChange={e => setAgentForm(f => ({ ...f, description: e.target.value }))}
                              placeholder="Short description..."
                              className="w-full h-8 px-2.5 rounded-md bg-background border border-border/50 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"
                              data-testid="input-agent-description"
                            />
                            <select
                              value={agentForm.parentTemplateId}
                              onChange={e => setAgentForm(f => ({ ...f, parentTemplateId: e.target.value }))}
                              className="w-full h-8 px-2 rounded-md bg-background border border-border/50 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400"
                              data-testid="select-parent-template"
                            >
                              <option value="">No parent template (standalone)</option>
                              {adminTemplates.filter((t: any) => t.isActive).map((t: any) => (
                                <option key={t.id} value={t.id}>{t.name} ({t.category})</option>
                              ))}
                            </select>
                            <textarea
                              value={agentForm.customPrompt}
                              onChange={e => setAgentForm(f => ({ ...f, customPrompt: e.target.value }))}
                              placeholder="Custom instructions for this agent... (e.g., 'Focus on renewal forecasting and churn risk analysis')"
                              rows={3}
                              className="w-full px-2.5 py-2 rounded-md bg-background border border-border/50 text-xs resize-none focus:outline-none focus:ring-1 focus:ring-indigo-400"
                              data-testid="textarea-agent-prompt"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => { setEditingAgent(null); setAgentForm({ name: "", description: "", customPrompt: "", parentTemplateId: "" }); }}
                                className="h-7 px-3 rounded text-xs text-muted-foreground hover:bg-accent"
                                data-testid="btn-cancel-agent"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => {
                                  const data = {
                                    name: agentForm.name,
                                    description: agentForm.description,
                                    customPrompt: agentForm.customPrompt,
                                    parentTemplateId: agentForm.parentTemplateId ? parseInt(agentForm.parentTemplateId) : null,
                                  };
                                  if (editingAgent.isNew) {
                                    createAgentMutation.mutate(data);
                                  } else {
                                    updateAgentMutation.mutate({ id: editingAgent.id, data });
                                  }
                                }}
                                disabled={!agentForm.name.trim()}
                                className="h-7 px-3 rounded text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                                data-testid="btn-save-agent"
                              >
                                {editingAgent.isNew ? "Create" : "Update"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="w-px h-5 bg-border/60 mx-1" />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 gap-2 px-2 hover:bg-accent" data-testid="btn-user-menu">
                  <Avatar className="h-6 w-6 ring-1 ring-border">
                    <AvatarFallback className="text-[10px] font-bold">{userInitials}</AvatarFallback>
                  </Avatar>
                  <span className="hidden lg:inline text-[13px] font-semibold">{userFullName}</span>
                  <ChevronDown className="size-3 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-semibold">{userFullName}</p>
                    <p className="text-xs text-muted-foreground">{user?.email || ""}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="gap-2 cursor-pointer" data-testid="menu-theme">
                    {resolved === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
                    Theme
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-36">
                    <DropdownMenuItem onClick={() => setTheme("light")} className="gap-2 cursor-pointer" data-testid="menu-theme-light">
                      <Sun className="size-4" />
                      Light
                      {theme === "light" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setTheme("dark")} className="gap-2 cursor-pointer" data-testid="menu-theme-dark">
                      <Moon className="size-4" />
                      Dark
                      {theme === "dark" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setTheme("system")} className="gap-2 cursor-pointer" data-testid="menu-theme-system">
                      <Monitor className="size-4" />
                      System
                      {theme === "system" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="gap-2 cursor-pointer" data-testid="menu-density">
                    <Minimize2 className="size-4" />
                    Density
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-40">
                    <DropdownMenuItem onClick={() => setCompactLevel("standard")} className="gap-2 cursor-pointer" data-testid="menu-density-standard">
                      <Maximize2 className="size-4" />
                      Standard
                      {compactLevel === "standard" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setCompactLevel("compact")} className="gap-2 cursor-pointer" data-testid="menu-density-compact">
                      <Minimize2 className="size-4" />
                      Compact
                      {compactLevel === "compact" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setCompactLevel("ultra")} className="gap-2 cursor-pointer" data-testid="menu-density-ultra">
                      <Minimize2 className="size-4" />
                      Ultra Compact
                      {compactLevel === "ultra" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                <DropdownMenuItem onClick={toggleTicker} className="gap-2 cursor-pointer" data-testid="menu-ticker-toggle">
                  <TicketCheck className="size-4" />
                  {tickerVisible ? "Hide Deal Ticker" : "Show Deal Ticker"}
                </DropdownMenuItem>

                {user?.role === "admin" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="gap-2 cursor-pointer" data-testid="menu-view-as">
                        <Eye className="size-4" />
                        {viewAsUser ? `Viewing: ${viewAsUser.persona?.name || `User #${viewAsUser.viewAsUserId}`}` : "View As"}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="w-72 p-0">
                        <div className="p-2 border-b">
                          <Input
                            placeholder="Search users..."
                            value={viewAsSearch}
                            onChange={e => setViewAsSearch(e.target.value)}
                            className="h-8 text-sm"
                            data-testid="input-view-as-search"
                            onClick={e => e.stopPropagation()}
                            onKeyDown={e => e.stopPropagation()}
                          />
                        </div>
                        {viewAsUser && (
                          <div className="p-1 border-b">
                            <DropdownMenuItem onClick={() => viewAsMutation.mutate(null)} className="gap-2 cursor-pointer text-xs" data-testid="btn-reset-view-as">
                              <User className="size-3.5" />
                              Reset to My View
                            </DropdownMenuItem>
                          </div>
                        )}
                        <div className="max-h-[250px] overflow-y-auto p-1">
                          {filteredUsers.map((u: any) => (
                            <DropdownMenuItem
                              key={u.id}
                              onClick={() => viewAsMutation.mutate(u.id)}
                              className="cursor-pointer flex items-center gap-2"
                              data-testid={`btn-view-as-user-${u.id}`}
                            >
                              <div className="flex flex-col">
                                <span className="text-sm font-medium">{u.firstName} {u.lastName}</span>
                                <span className="text-xs text-muted-foreground">{u.email}</span>
                              </div>
                            </DropdownMenuItem>
                          ))}
                        </div>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </>
                )}

                {user?.role === "admin" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="gap-2 cursor-pointer" data-testid="menu-admin">
                        <Settings className="size-4" />
                        Admin
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="w-48">
                        {adminNavigation.map((item) => (
                          <DropdownMenuItem key={item.name} asChild>
                            <Link href={item.href} className="flex items-center gap-2 cursor-pointer">
                              <item.icon className="size-4" />
                              {item.name}
                            </Link>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </>
                )}

                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="cursor-pointer gap-2" data-testid="menu-logout">
                  <LogOut className="size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {viewAsUser && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-1.5 flex items-center justify-between text-xs" data-testid="banner-view-as">
          <span className="flex items-center gap-2">
            <Eye className="h-3.5 w-3.5 text-amber-600" />
            Viewing as: <span className="font-semibold">{viewAsUser.persona?.name || `User #${viewAsUser.viewAsUserId}`}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={() => viewAsMutation.mutate(null)} className="text-xs h-6" data-testid="btn-exit-view-as">
            Exit View As
          </Button>
        </div>
      )}

      <main className="flex-1 overflow-y-auto" style={compactLevel === "ultra" ? { zoom: 0.65 } : compactLevel === "compact" ? { zoom: 0.8 } : undefined}>
        <div className={compactLevel === "ultra"
          ? "p-1 md:p-2 max-w-full mx-auto w-full space-y-1"
          : compactLevel === "compact"
          ? "p-2 md:p-3 max-w-full mx-auto w-full space-y-2"
          : `p-4 md:p-6 mx-auto w-full space-y-4 ${location === "/app/forecast/builder" ? "max-w-full" : "max-w-[1800px]"}`
        }>
          {children}
        </div>
      </main>

      {tickerVisible && <div className="h-[68px] shrink-0" />}
      {tickerVisible && <ClosedDealTicker />}
    </div>
  );
}

function formatDollar(n: number) {
  const abs = Math.abs(n);
  let formatted: string;
  if (abs >= 1_000_000) formatted = `$${(abs / 1_000_000).toFixed(1)}M`;
  else if (abs >= 1_000) formatted = `$${(abs / 1_000).toFixed(0)}K`;
  else formatted = `$${abs.toFixed(0)}`;
  return n < 0 ? `(${formatted})` : formatted;
}

function ClosedDealTicker() {
  const { data } = useQuery<{ deals: any[]; timeframeValue: number; timeframeUnit: string }>({
    queryKey: ["/api/ticker/closed-deals"],
    refetchInterval: 60_000,
  });

  const deals = data?.deals ?? [];
  const tf = data ? `${data.timeframeValue}${data.timeframeUnit === "hours" ? "h" : "d"}` : "";

  if (deals.length === 0) {
    return (
      <div className="fixed bottom-0 left-0 right-0 h-[68px] bg-foreground text-background overflow-hidden z-50 flex items-center justify-center" data-testid="ticker-bar">
        <span className="text-[12px] text-background/60 font-medium">No closed deals in the last {tf || "7d"}</span>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 h-[68px] bg-foreground text-background overflow-hidden z-50 flex items-center" data-testid="ticker-bar">
      <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-foreground to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-foreground to-transparent z-10 pointer-events-none" />

      <div className="shrink-0 flex items-center gap-1.5 px-4 z-20 bg-foreground border-r border-background/20 h-full">
        <TrendingUp className="size-4 text-emerald-400" />
        <span className="text-[12px] font-bold uppercase tracking-wider text-emerald-400">Closed {tf}</span>
      </div>

      <div className="ticker-animate flex whitespace-nowrap">
        {[...Array(2)].map((_, dup) => (
          <span key={dup} className="flex items-center">
            {deals.map((deal, i) => (
              <span key={`${dup}-${i}`} className="inline-flex items-center gap-4 px-6 border-r border-background/10 h-[68px]">
                <span className="flex flex-col leading-tight">
                  <span className="text-[12px] font-bold truncate max-w-[180px]">{deal.accountName}</span>
                  <span className="text-[10px] text-background/60 truncate max-w-[180px]">
                    {[deal.territory, deal.ae].filter(Boolean).join(" · ") || "—"}
                  </span>
                </span>
                <span className="text-[13px] font-extrabold text-emerald-400">{formatDollar(deal.amount)}</span>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

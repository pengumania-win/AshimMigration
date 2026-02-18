import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { 
  LayoutDashboard, 
  BarChart3, 
  Bell, 
  Settings, 
  LogOut, 
  GitCompareArrows,
  Gem,
  ShieldAlert,
  Target,
  ChevronDown,
  Sun,
  Moon,
  Monitor,
  Hammer,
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
  const [voiceState, setVoiceState] = useState<"idle" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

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
        setBriefingOpen(true);
      }
      if ((mode === "voice" || mode === "both") && data.audio) {
        playAudioBase64(data.audio);
      }
    } catch (err: any) {
      console.error("Briefing error:", err);
      setBriefingError(err.message || "Could not generate briefing. Please try again.");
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
    { name: "Bridge", href: "/app/bridge", icon: GitCompareArrows, slug: "bridge" },
    { name: "Builder", href: "/app/builder", icon: Hammer, slug: "builder" },
    { name: "Accounts", href: "/app/ruby", icon: Gem, slug: "accounts" },
    { name: "Sell More", href: "/app/sell-more", icon: Rocket, slug: "sell-more" },
    { name: "My Actions", href: "/app/my-actions", icon: ClipboardList, slug: "my-actions" },
    { name: "AE Workspace", href: "/app/ae-workspace", icon: User, slug: "ae-workspace" },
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
            <SheetContent side="left" className="w-[420px] sm:w-[480px] flex flex-col overflow-hidden">
              <SheetHeader className="shrink-0">
                <SheetTitle className="flex items-center gap-2 text-lg">
                  <Briefcase className="size-5" />
                  Executive Briefing Center
                </SheetTitle>
                <SheetDescription>
                  {briefingResult ? "Your briefing results are below." : "Select topics and optionally ask a custom question, then use the icons in the header to generate."}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto space-y-5 mt-4 pr-1">
                {briefingResult ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">Briefing Results</h3>
                      <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setBriefingResult(null)} data-testid="btn-back-to-config">
                        <ChevronDown className="size-3 rotate-90" />
                        Back to Topics
                      </Button>
                    </div>
                    {voiceState === "playing" && (
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                        <div className="flex items-center gap-2 flex-1">
                          <Volume2 className="size-4 text-blue-600 animate-pulse" />
                          <span className="text-sm font-medium text-blue-700 dark:text-blue-300">Playing briefing...</span>
                        </div>
                        <Button size="sm" variant="ghost" onClick={stopAudio} className="h-7 gap-1.5 text-red-600" data-testid="btn-stop-audio">
                          <Square className="size-3" />
                          Stop
                        </Button>
                      </div>
                    )}
                    {briefingResult.audio && voiceState === "idle" && (
                      <Button variant="outline" size="sm" className="w-full gap-2" onClick={() => playAudioBase64(briefingResult.audio!)} data-testid="btn-replay-audio">
                        <Volume2 className="size-4" />
                        Replay Voice Briefing
                      </Button>
                    )}
                    {briefingResult.sections.map((section, i) => (
                      <div key={i} className="rounded-lg border border-border p-4" data-testid={`briefing-section-${i}`}>
                        <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                          {section.title === "Custom Analysis" ? <Sparkles className="size-4 text-blue-500" /> : <BarChart className="size-4 text-muted-foreground" />}
                          {section.title}
                        </h4>
                        <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{section.text}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="text-sm font-semibold mb-3">Select Briefing Topics</p>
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
                        Ask AI Anything Else
                      </p>
                      <p className="text-xs text-muted-foreground mb-2">
                        Type any custom question and AI will analyze your data to answer it.
                      </p>
                      <textarea
                        className="w-full rounded-lg border border-border bg-background p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/50 placeholder:text-muted-foreground/60"
                        rows={3}
                        placeholder="e.g., Which accounts have the highest growth potential? What deals should I focus on this week?"
                        value={customPrompt}
                        onChange={(e) => setCustomPrompt(e.target.value)}
                        data-testid="input-custom-prompt"
                      />
                    </div>

                    {briefingState === "generating" && (
                      <div className="flex flex-col items-center gap-3 py-6" data-testid="briefing-loading">
                        <Loader2 className="size-8 animate-spin text-blue-500" />
                        <p className="text-sm font-medium text-muted-foreground">Generating your briefing...</p>
                        <p className="text-xs text-muted-foreground">This may take a few seconds</p>
                      </div>
                    )}

                    {briefingError && (
                      <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300" data-testid="briefing-error">
                        {briefingError}
                      </div>
                    )}

                    <div className="rounded-lg border border-dashed border-border/60 p-4 text-center">
                      <p className="text-xs text-muted-foreground">
                        Use the <ClipboardCheck className="size-3 inline mx-0.5" /> and <Volume2 className="size-3 inline mx-0.5" /> icons in the header bar to generate your briefing.
                      </p>
                    </div>
                  </>
                )}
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
              className={`h-8 w-8 relative ${briefingState === "generating" ? "text-blue-500" : "text-muted-foreground hover:text-foreground"}`}
              disabled={briefingState === "generating" || (selectedTopics.length === 0 && !customPrompt.trim())}
              onClick={() => { setBriefingOpen(false); generateBriefing("text"); }}
              title="Generate written briefing"
              data-testid="btn-header-text-briefing"
            >
              {briefingState === "generating" ? <Loader2 className="size-[15px] animate-spin" /> : <ClipboardCheck className="size-[15px]" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={`h-8 w-8 relative ${voiceState === "playing" ? "text-blue-500" : briefingState === "generating" ? "text-blue-500" : "text-muted-foreground hover:text-foreground"}`}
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
          : `p-4 md:p-6 mx-auto w-full space-y-4 ${location === "/app/forecast-builder" ? "max-w-full" : "max-w-[1800px]"}`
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

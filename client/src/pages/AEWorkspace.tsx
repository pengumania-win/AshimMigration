import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  Building2,
  ArrowUpRight,
  Loader2,
  MessageSquare,
  Plus,
  CheckCircle2,
  Clock,
  Send,
  ChevronLeft,
  Mic,
  FileText,
  CalendarDays,
} from "lucide-react";
import { apiRequest, authFetch } from "@/lib/queryClient";

interface Account {
  ultimateParentIdLong: string;
  ultimateParentName: string;
  tier: string;
  totalArr: number;
  pipelineSum: number;
  closed: number;
  commit: number;
  probable: number;
  cwp: number;
  geo: string;
  area: string;
  territory: string;
  ae: string;
  csm: string;
  tam: string;
}

interface QmiSession {
  id: number;
  userName: string;
  territory: string | null;
  area: string | null;
  geo: string | null;
  status: string;
  summary: string | null;
  themes: string[];
  createdAt: string;
  completedAt: string | null;
  messages?: { id: number; role: string; content: string; createdAt: string }[];
}

function formatCompact(val: number): string {
  if (val < 0) return `-${formatCompact(Math.abs(val))}`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return `$${val.toFixed(0)}`;
}

const tierConfig: Record<string, { label: string; className: string }> = {
  ruby: { label: "Ruby", className: "bg-red-100 text-red-700 border-red-200" },
  emerald: { label: "Emerald", className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  topaz: { label: "Topaz", className: "bg-amber-100 text-amber-700 border-amber-200" },
};

function AccountsTab() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery<{ accounts?: Account[]; allAccounts?: Account[] }>({
    queryKey: ["/api/ruby/accounts"],
    queryFn: async () => {
      const res = await authFetch("/api/ruby/accounts");
      if (!res.ok) throw new Error("Failed to load accounts");
      return res.json();
    },
    staleTime: 60_000,
  });

  const accounts: Account[] = (data?.allAccounts || data?.accounts || (Array.isArray(data) ? data : [])) as Account[];
  const filtered = accounts.filter((a) =>
    (a.ultimateParentName || "").toLowerCase().includes(search.toLowerCase())
  );
  const totalArr = accounts.reduce((s, a) => s + (a.totalArr || 0), 0);
  const totalPipeline = accounts.reduce((s, a) => s + (a.pipelineSum || 0), 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="ae-accounts-loading">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-3" data-testid="kpi-cards">
        <Card className="apple-card" data-testid="kpi-total-accounts">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total Accounts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>{accounts.length}</div>
          </CardContent>
        </Card>
        <Card className="apple-card" data-testid="kpi-total-arr">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total ARR</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>{formatCompact(totalArr)}</div>
          </CardContent>
        </Card>
        <Card className="apple-card" data-testid="kpi-total-pipeline">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total Pipeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>{formatCompact(totalPipeline)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="relative" data-testid="search-container">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search accounts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 h-10 rounded-xl border-border/60 bg-background shadow-sm text-[14px]"
          data-testid="input-search-accounts"
        />
      </div>

      <Card className="apple-card overflow-hidden" data-testid="accounts-table-card">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="accounts-table">
            <thead>
              <tr className="border-b border-border/40">
                <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account Name</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Tier</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Total ARR</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</th>
                <th className="text-center px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-muted-foreground text-[14px]" data-testid="text-no-results">
                    <Building2 className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />
                    No accounts found
                  </td>
                </tr>
              ) : (
                filtered.map((account) => {
                  const tier = tierConfig[(account.tier || "").toLowerCase()] || {
                    label: account.tier || "—",
                    className: "bg-gray-100 text-gray-700 border-gray-200",
                  };
                  const hasActivity = (account.closed || 0) > 0 || (account.pipelineSum || 0) > 0;
                  return (
                    <tr
                      key={account.ultimateParentIdLong}
                      className="border-b border-border/20 hover:bg-muted/40 cursor-pointer transition-colors group"
                      onClick={() => navigate(`/app/account?key=${account.ultimateParentIdLong}`)}
                      data-testid={`row-account-${account.ultimateParentIdLong}`}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-muted/60">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <span className="text-[14px] font-medium text-foreground group-hover:text-blue-600 transition-colors" data-testid={`text-account-name-${account.ultimateParentIdLong}`}>
                            {account.ultimateParentName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <Badge variant="outline" className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tier.className}`} data-testid={`badge-tier-${account.ultimateParentIdLong}`}>
                          {tier.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-semibold text-foreground tabular-nums">{formatCompact(account.totalArr || 0)}</span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-medium text-foreground tabular-nums">{formatCompact(account.pipelineSum || 0)}</span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-medium text-foreground tabular-nums">{formatCompact(account.closed || 0)}</span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${hasActivity ? "bg-emerald-500" : "bg-gray-300"}`} />
                          <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-blue-500 transition-colors" />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function VoiceOfFieldTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [generatedSummary, setGeneratedSummary] = useState<{ summary: string; themes: string[] } | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const { data: sessions = [], isLoading: sessionsLoading } = useQuery<QmiSession[]>({
    queryKey: ["/api/qmi/sessions?userId=me"],
    queryFn: async () => {
      const res = await authFetch("/api/qmi/sessions");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: sessionDetail } = useQuery<QmiSession>({
    queryKey: ["/api/qmi/sessions", activeSessionId],
    queryFn: async () => {
      const res = await authFetch(`/api/qmi/sessions/${activeSessionId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!activeSessionId,
  });

  useEffect(() => {
    if (sessionDetail?.messages) {
      setMessages(sessionDetail.messages.map(m => ({ role: m.role, content: m.content })));
    }
    if (sessionDetail?.status === "summarized" && sessionDetail?.summary) {
      setGeneratedSummary({ summary: sessionDetail.summary, themes: (sessionDetail.themes as string[]) || [] });
    }
  }, [sessionDetail]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const startMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/qmi/sessions", {});
      return res.json();
    },
    onSuccess: (session: QmiSession) => {
      setActiveSessionId(session.id);
      setMessages([]);
      setGeneratedSummary(null);
      queryClient.invalidateQueries({ queryKey: ["/api/qmi/sessions?userId=me"] });
    },
    onError: () => toast({ title: "Failed to start interview", variant: "destructive" }),
  });

  const summarizeMutation = useMutation({
    mutationFn: async (sessionId: number) => {
      const res = await apiRequest("POST", `/api/qmi/sessions/${sessionId}/summarize`, {});
      return res.json();
    },
    onSuccess: (session: QmiSession) => {
      setGeneratedSummary({ summary: session.summary || "", themes: (session.themes as string[]) || [] });
      queryClient.invalidateQueries({ queryKey: ["/api/qmi/sessions", activeSessionId] });
      toast({ title: "Summary generated — review it below and submit when ready" });
    },
    onError: () => toast({ title: "Failed to generate summary", variant: "destructive" }),
  });

  const submitMutation = useMutation({
    mutationFn: async (sessionId: number) => {
      const res = await apiRequest("POST", `/api/qmi/sessions/${sessionId}/complete`, {});
      return res.json();
    },
    onSuccess: () => {
      setActiveSessionId(null);
      setMessages([]);
      setGeneratedSummary(null);
      queryClient.invalidateQueries({ queryKey: ["/api/qmi/sessions?userId=me"] });
      toast({ title: "Interview submitted successfully" });
    },
    onError: () => toast({ title: "Failed to submit interview", variant: "destructive" }),
  });

  const sendMessage = async () => {
    if (!chatInput.trim() || streaming || !activeSessionId) return;
    const userMessage = chatInput.trim();
    setChatInput("");
    const newMessages = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);
    setStreaming(true);
    setStreamingContent("");

    try {
      const response = await authFetch("/api/qmi/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: userMessage,
          history: messages,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ error: "Request failed" }));
        throw new Error(errData.error || `Server error (${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value);
        const lines = text.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.content) {
                fullContent += parsed.content;
                setStreamingContent(fullContent);
              }
              if (parsed.done) {
                setMessages([...newMessages, { role: "assistant", content: fullContent }]);
                setStreamingContent("");
              }
              if (parsed.error) throw new Error(parsed.error);
            } catch {}
          }
        }
      }
    } catch (err: any) {
      toast({ title: "Failed to get response", description: err.message, variant: "destructive" });
    } finally {
      setStreaming(false);
    }
  };

  const activeSession = activeSessionId ? sessions.find(s => s.id === activeSessionId) || sessionDetail : null;

  if (activeSessionId && activeSession) {
    const isCompleted = activeSession.status === "completed";
    const isSummarized = !!generatedSummary;
    const isInterviewing = !isCompleted && !isSummarized;
    return (
      <div className="space-y-4" data-testid="qmi-chat-view">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setActiveSessionId(null); setMessages([]); setGeneratedSummary(null); }}
            className="gap-1.5 text-[13px] rounded-full"
            data-testid="button-back-sessions"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </Button>
          <div className="flex-1" />
          {isInterviewing && messages.length >= 2 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => summarizeMutation.mutate(activeSessionId)}
              disabled={summarizeMutation.isPending || streaming}
              className="gap-1.5 text-[13px] rounded-full border-blue-200 text-blue-700 hover:bg-blue-50"
              data-testid="button-summarize-interview"
            >
              {summarizeMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
              {summarizeMutation.isPending ? "Generating Summary..." : "Summarize Interview"}
            </Button>
          )}
        </div>

        {(isSummarized || (isCompleted && activeSession.summary)) && (
          <Card className="apple-card border-2 border-blue-100" data-testid="qmi-summary-card">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-[15px] font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4 text-blue-600" />
                  Interview Summary
                </CardTitle>
                {isCompleted && (
                  <Badge variant="outline" className="text-[11px] rounded-full bg-emerald-50 text-emerald-700 border-emerald-200 gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Submitted
                  </Badge>
                )}
                {isSummarized && !isCompleted && (
                  <Badge variant="outline" className="text-[11px] rounded-full bg-amber-50 text-amber-700 border-amber-200 gap-1">
                    <Clock className="h-3 w-3" />
                    Pending Submission
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-[13px] leading-relaxed text-foreground/80 whitespace-pre-wrap">
                {generatedSummary?.summary || activeSession.summary}
              </p>
              {((generatedSummary?.themes || activeSession.themes) as string[])?.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {((generatedSummary?.themes || activeSession.themes) as string[]).map((theme, i) => (
                    <Badge key={i} variant="outline" className="text-[11px] rounded-full bg-blue-50 text-blue-700 border-blue-200">{theme}</Badge>
                  ))}
                </div>
              )}
              {isSummarized && !isCompleted && (
                <div className="flex items-center gap-3 mt-5 pt-4 border-t border-border/40">
                  <Button
                    onClick={() => submitMutation.mutate(activeSessionId)}
                    disabled={submitMutation.isPending}
                    className="gap-2 rounded-full px-6 h-10 text-[13px] font-medium"
                    style={{ background: "#34c759" }}
                    data-testid="button-submit-interview"
                  >
                    {submitMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Submit Interview
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setGeneratedSummary(null); }}
                    className="gap-1.5 text-[13px] rounded-full"
                    data-testid="button-back-to-chat"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Back to Interview
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card className="apple-card overflow-hidden" data-testid="qmi-chat-card">
          <div className="flex flex-col" style={{ height: isCompleted ? "350px" : isSummarized ? "300px" : "500px" }}>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 && !streaming && (
                <div className="flex flex-col items-center justify-center h-full text-center px-8">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4" style={{ background: "rgba(0,122,255,0.1)" }}>
                    <Mic className="h-6 w-6" style={{ color: "#007aff" }} />
                  </div>
                  <p className="text-[15px] font-semibold text-foreground mb-1">QMI Interview</p>
                  <p className="text-[13px] text-muted-foreground max-w-md">
                    Share your market insights, customer feedback, and competitive intelligence. Your input helps leadership understand what's happening in the field.
                  </p>
                  {isInterviewing && (
                    <p className="text-[12px] text-muted-foreground/60 mt-3">Type a message to begin...</p>
                  )}
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] px-4 py-3 text-[13px] leading-relaxed ${
                      m.role === "user"
                        ? "text-white rounded-[18px] rounded-br-[4px]"
                        : "bg-muted/60 text-foreground rounded-[18px] rounded-bl-[4px]"
                    }`}
                    style={m.role === "user" ? { background: "#007aff" } : {}}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {streaming && streamingContent && (
                <div className="flex justify-start">
                  <div className="max-w-[80%] px-4 py-3 text-[13px] leading-relaxed bg-muted/60 text-foreground rounded-[18px] rounded-bl-[4px]">
                    {streamingContent}
                  </div>
                </div>
              )}
              {streaming && !streamingContent && (
                <div className="flex justify-start">
                  <div className="px-4 py-3 bg-muted/60 rounded-[18px] rounded-bl-[4px]">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            {isInterviewing && (
              <div className="border-t border-border/40 p-3">
                <div className="flex gap-2">
                  <Input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                    placeholder="Share your market observations..."
                    className="flex-1 h-10 rounded-xl border-border/60 text-[14px]"
                    disabled={streaming}
                    data-testid="input-qmi-chat"
                  />
                  <Button
                    onClick={sendMessage}
                    disabled={!chatInput.trim() || streaming}
                    className="h-10 w-10 rounded-xl p-0"
                    style={{ background: "#007aff" }}
                    data-testid="button-send-qmi"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="qmi-sessions-list">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[13px] text-muted-foreground">
            Share market insights and customer feedback through guided interviews
          </p>
        </div>
        <Button
          onClick={() => startMutation.mutate()}
          disabled={startMutation.isPending}
          className="gap-2 rounded-full px-5 h-10 text-[13px] font-medium"
          style={{ background: "#007aff" }}
          data-testid="button-start-interview"
        >
          {startMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Start Interview
        </Button>
      </div>

      {sessionsLoading ? (
        <div className="flex items-center justify-center h-32">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
        </div>
      ) : sessions.length === 0 ? (
        <Card className="apple-card">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: "rgba(0,122,255,0.1)" }}>
              <MessageSquare className="h-7 w-7" style={{ color: "#007aff" }} />
            </div>
            <p className="text-[15px] font-semibold text-foreground mb-1">No interviews yet</p>
            <p className="text-[13px] text-muted-foreground text-center max-w-sm">
              Start a QMI interview to share your market observations, customer feedback, and competitive insights with leadership.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {sessions.filter(s => s.status !== "completed").length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[14px] font-semibold text-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-500" />
                In Progress
              </h3>
              {sessions.filter(s => s.status !== "completed").map((session) => (
                <Card
                  key={session.id}
                  className="apple-card cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setActiveSessionId(session.id)}
                  data-testid={`qmi-session-${session.id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {session.status === "summarized" ? (
                          <Badge variant="outline" className="text-[11px] rounded-full bg-blue-50 text-blue-700 border-blue-200 gap-1">
                            <FileText className="h-3 w-3" />
                            Ready to Submit
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[11px] rounded-full bg-amber-50 text-amber-700 border-amber-200 gap-1">
                            <Clock className="h-3 w-3" />
                            In Progress
                          </Badge>
                        )}
                        <span className="text-[12px] text-muted-foreground">
                          Started {new Date(session.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} at {new Date(session.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                        </span>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground/40" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {sessions.filter(s => s.status === "completed").length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[14px] font-semibold text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-emerald-600" />
                Interview History
                <Badge variant="outline" className="text-[11px] rounded-full ml-1">
                  {sessions.filter(s => s.status === "completed").length}
                </Badge>
              </h3>
              {sessions.filter(s => s.status === "completed").map((session) => (
                <Card
                  key={session.id}
                  className="apple-card cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setActiveSessionId(session.id)}
                  data-testid={`qmi-session-${session.id}`}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className="text-[11px] rounded-full bg-emerald-50 text-emerald-700 border-emerald-200 gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Completed
                          </Badge>
                          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                            <CalendarDays className="h-3 w-3" />
                            {new Date(session.completedAt || session.createdAt).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                            {" at "}
                            {new Date(session.completedAt || session.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                          </div>
                        </div>
                        {session.summary ? (
                          <p className="text-[13px] text-foreground/80 line-clamp-3 mt-1">{session.summary}</p>
                        ) : (
                          <p className="text-[13px] text-muted-foreground italic">No summary available</p>
                        )}
                        {Array.isArray(session.themes) && session.themes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-3">
                            {(session.themes as string[]).slice(0, 5).map((theme, i) => (
                              <Badge key={i} variant="outline" className="text-[10px] rounded-full bg-blue-50/50 text-blue-600 border-blue-100">{theme}</Badge>
                            ))}
                            {session.themes.length > 5 && (
                              <Badge variant="outline" className="text-[10px] rounded-full text-muted-foreground">+{session.themes.length - 5}</Badge>
                            )}
                          </div>
                        )}
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground/40 shrink-0 ml-4 mt-1" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AEWorkspace() {
  const [activeTab, setActiveTab] = useState<"accounts" | "voice">("accounts");

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8" data-testid="ae-workspace-page">
      <div>
        <h1
          className="text-[28px] font-bold tracking-tight text-foreground"
          style={{ letterSpacing: "-0.02em" }}
          data-testid="text-page-title"
        >
          AE Workspace
        </h1>
        <p className="text-[15px] mt-1 text-muted-foreground" data-testid="text-page-subtitle">
          {activeTab === "accounts" ? "Your accounts at a glance" : "Voice of the Field — QMI Interviews"}
        </p>
      </div>

      <div className="inline-flex items-stretch rounded-xl border border-border/60 overflow-hidden shadow-sm bg-muted/30">
        {([
          { key: "accounts" as const, label: "My Accounts", icon: Building2 },
          { key: "voice" as const, label: "Voice of the Field", icon: Mic },
        ]).map((tab, i) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`relative flex items-center gap-2 px-6 py-2.5 text-[15px] font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
              activeTab === tab.key
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
            } ${i > 0 ? "border-l border-border/40" : ""}`}
            style={{ letterSpacing: "-0.01em" }}
            data-testid={`tab-${tab.key}`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
            {activeTab === tab.key && (
              <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full" style={{ background: "#007aff" }} />
            )}
          </button>
        ))}
      </div>

      {activeTab === "accounts" ? <AccountsTab /> : <VoiceOfFieldTab />}
    </div>
  );
}

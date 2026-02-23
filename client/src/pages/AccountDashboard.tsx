import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { EmployeeSearch } from "@/components/EmployeeSearch";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, authFetch } from "@/lib/queryClient";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Globe,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Loader2,
  Save,
  X,
  Plus,
  Pencil,
  Trash2,
  UserCheck,
  Users,
  Briefcase,
  Wrench,
  Megaphone,
  Crown,
  Shield,
  CheckCircle2,
  AlertTriangle,
  Clock,
  PlayCircle,
  CircleDot,
  BarChart3,
  MessageSquare,
  Send,
  Bot,
  User,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Circle,
  ClipboardList,
  Zap,
  Copy,
  FileText,
  Layers,
  Download,
  Scale,
  Mail,
  Target,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";

interface AssignmentEntry {
  id: number;
  accountKey: string;
  accountName: string;
  functionType: string;
  action: string;
  assignedPersonName: string;
  assignedPersonEmail: string | null;
  notes: string | null;
  quarter: string | null;
  status: string;
  updatedAt: string | null;
}

interface AccountDashboardData {
  accountKey: string;
  accountName: string;
  territory: string;
  geo: string;
  area: string;
  totalArr: number;
  pipelineSum: number;
  closedWon: number;
  committed: number;
  probable: number;
  upside: number;
  mathForecast: number;
  opportunities: OpportunityEntry[];
  assignments: FunctionalAssignment[];
  actionPlan: { id: number; csm: string; actionPlan: string; status: string } | null;
}

interface OpportunityEntry {
  id: number;
  opportunityId: string;
  name: string;
  accountName: string;
  iArr: number;
  stage: string;
  forecastCategory: string;
  closeDate: string | null;
  status: string;
  type: string | null;
  dealType: string | null;
}

interface FunctionalAssignment {
  id: number;
  accountKey: string;
  accountName: string;
  functionType: string;
  action: string;
  assignedPersonName: string;
  assignedPersonEmail: string | null;
  notes: string | null;
  quarter: string | null;
}

const FUNCTION_TYPES = [
  { key: "cs", label: "CS", fullLabel: "Customer Success", icon: UserCheck, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200" },
  { key: "tam", label: "TAM", fullLabel: "Technical Account Manager", icon: Users, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200" },
  { key: "product", label: "Product", fullLabel: "Product", icon: Briefcase, color: "text-green-600", bg: "bg-green-50", border: "border-green-200" },
  { key: "services", label: "Services", fullLabel: "Professional Services", icon: Wrench, color: "text-orange-600", bg: "bg-orange-50", border: "border-orange-200" },
  { key: "marketing", label: "Marketing", fullLabel: "Marketing", icon: Megaphone, color: "text-pink-600", bg: "bg-pink-50", border: "border-pink-200" },
  { key: "legal", label: "Legal", fullLabel: "Legal", icon: Scale, color: "text-cyan-600", bg: "bg-cyan-50", border: "border-cyan-200" },
  { key: "pricing", label: "Pricing", fullLabel: "Pricing", icon: DollarSign, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
  { key: "exec1", label: "Exec 1", fullLabel: "Executive Sponsor 1", icon: Crown, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-200" },
  { key: "exec2", label: "Exec 2", fullLabel: "Executive Sponsor 2", icon: Shield, color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200" },
  { key: "salesops", label: "Sales Ops", fullLabel: "Sales Operations", icon: Briefcase, color: "text-teal-600", bg: "bg-teal-50", border: "border-teal-200" },
];

const PRESET_ACTIONS = [
  "No Action",
  "Review",
  "Follow Up",
  "Escalate",
  "Monitor",
  "QBR Required",
  "Renewal Review",
  "Executive Sponsor",
  "Product Demo",
  "Health Check",
  "Custom",
];

const STATUS_OPTIONS = [
  { value: "not_started", label: "Not Started", icon: Clock, color: "bg-gray-100 text-gray-700" },
  { value: "in_progress", label: "In Progress", icon: PlayCircle, color: "bg-blue-100 text-blue-700" },
  { value: "on_track", label: "On Track", icon: CircleDot, color: "bg-emerald-100 text-emerald-700" },
  { value: "at_risk", label: "At Risk", icon: AlertTriangle, color: "bg-amber-100 text-amber-700" },
  { value: "completed", label: "Completed", icon: CheckCircle2, color: "bg-green-100 text-green-700" },
];

function formatCurrency(val: number) {
  if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
  return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  assignments?: { functionType: string; action: string; assignedPersonName: string }[];
}

function AssignmentChat({ accountKey, accountName, assignmentMap, onSaved, embedded }: {
  accountKey: string;
  accountName: string;
  assignmentMap: Record<string, FunctionalAssignment>;
  onSaved: () => void;
  embedded?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(!!embedded);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: `Hi! I can help you fill in functional owners for ${accountName}. Just tell me who should own what — for example:\n\n"Set CS to Follow Up with Jane Doe, jane@company.com. Notes: renewal coming up next month"\n\nI'll populate everything automatically.` }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleSend = useCallback(async () => {
    const msg = input.trim();
    if (!msg || isLoading) return;
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: msg }]);
    setIsLoading(true);

    try {
      const currentAssignments = Object.values(assignmentMap).map(a => ({
        functionType: a.functionType,
        action: a.action,
        assignedPersonName: a.assignedPersonName,
        assignedPersonEmail: a.assignedPersonEmail,
        notes: a.notes,
      }));

      const res = await apiRequest("POST", "/api/account-assignments/chat", {
        message: msg,
        accountKey,
        accountName,
        currentAssignments,
      });

      const data = await res.json();
      setMessages(prev => [...prev, {
        role: "assistant",
        content: data.reply,
        assignments: data.parsed,
      }]);

      if (data.parsed && data.parsed.length > 0) {
        onSaved();
      }
    } catch {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Sorry, something went wrong. Please try again.",
      }]);
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, accountKey, accountName, assignmentMap, onSaved]);

  const fnLabelMap: Record<string, string> = {
    cs: "CS", tam: "TAM", product: "Product", services: "Services",
    marketing: "Marketing", legal: "Legal", pricing: "Pricing", exec1: "Exec 1", exec2: "Exec 2", salesops: "Sales Ops",
  };

  return (
    <div className={embedded ? "" : "mt-4"} data-testid="assignment-chat">
      {!embedded && (
        <button
          className="flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
          onClick={() => setIsOpen(!isOpen)}
          data-testid="btn-toggle-chat"
        >
          <Sparkles className="size-4" />
          AI Assistant
          {isOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>
      )}

      {isOpen && (
        <div className={embedded ? "overflow-hidden" : "mt-2 border border-primary/20 shadow-md overflow-hidden rounded-lg"} data-testid="chat-panel">
          <div
            ref={scrollRef}
            className="h-[160px] overflow-y-auto p-3 space-y-3 bg-muted/20"
            data-testid="chat-messages"
          >
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "assistant" && (
                  <div className="shrink-0 w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center mt-0.5">
                    <Bot className="size-4 text-primary" />
                  </div>
                )}
                <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-card border border-border shadow-sm"
                }`}>
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.assignments && msg.assignments.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-border/50 pt-2">
                      {msg.assignments.map((a, j) => (
                        <div key={j} className="flex items-center gap-1.5 text-xs">
                          <Badge variant="secondary" className="text-[10px] px-1.5">{fnLabelMap[a.functionType] || a.functionType}</Badge>
                          <span className="text-muted-foreground">{a.action}</span>
                          {a.assignedPersonName && <span className="font-medium">→ {a.assignedPersonName}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {msg.role === "user" && (
                  <div className="shrink-0 w-7 h-7 rounded-full bg-primary flex items-center justify-center mt-0.5">
                    <User className="size-4 text-primary-foreground" />
                  </div>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-2">
                <div className="shrink-0 w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                  <Bot className="size-4 text-primary animate-pulse" />
                </div>
                <div className="bg-card border border-border shadow-sm rounded-lg px-3 py-2">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="border-t border-border p-2 flex gap-2 bg-card">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder="e.g. Set CS to Follow Up with Jane Doe..."
              className="text-sm"
              disabled={isLoading}
              data-testid="input-chat-message"
            />
            <Button
              size="sm"
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="shrink-0"
              data-testid="btn-send-chat"
            >
              <Send className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}


function SwatTeamSection({ accountKey, accountName, navigate }: { accountKey: string; accountName: string; navigate: (to: string) => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: swatTeams = [], isLoading: swatLoading } = useQuery<any[]>({
    queryKey: ["/api/swat-teams/account", accountKey],
    queryFn: async () => {
      const res = await authFetch(`/api/swat-teams/account/${encodeURIComponent(accountKey)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!accountKey,
  });

  const launchSwat = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/swat-teams", {
        accountId: accountKey,
        accountName,
        title: `${accountName} SWAT Team`,
        status: "RED",
      });
      return res.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/swat-teams/account", accountKey] });
      toast({ title: "SWAT Team launched" });
      if (result?.id) navigate(`/app/swat/${result.id}`);
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const statusColors: Record<string, string> = { RED: "bg-red-500 text-white", YELLOW: "bg-amber-500 text-white", GREEN: "bg-green-500 text-white" };

  if (swatLoading) return null;

  return (
    <Card data-testid="card-swat-section">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>SWAT Team</CardTitle>
              <CardDescription>Cross-functional war room for this account</CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {swatTeams.length > 0 ? (
          <div className="space-y-2">
            {swatTeams.map((t: any) => (
              <div key={t.id} className="flex items-center justify-between p-3 rounded-lg border" data-testid={`card-swat-team-${t.id}`}>
                <div className="flex items-center gap-3">
                  <Badge className={`text-xs ${statusColors[t.status] || statusColors.GREEN}`}>{t.status || "GREEN"}</Badge>
                  <div>
                    <p className="text-sm font-medium">{t.title}</p>
                    {t.phase && <p className="text-xs text-muted-foreground">{t.phase}</p>}
                  </div>
                </div>
                <Button size="sm" className="gap-1.5" onClick={() => navigate(`/app/swat/${t.id}`)} data-testid={`btn-open-war-room-${t.id}`}>
                  <Zap className="h-3.5 w-3.5" />
                  Open War Room
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-4">
            <p className="text-sm text-muted-foreground mb-3">No active SWAT team for this account</p>
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => launchSwat.mutate()}
              disabled={launchSwat.isPending}
              data-testid="btn-launch-swat"
            >
              {launchSwat.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Shield className="h-3.5 w-3.5" />}
              Launch SWAT Team
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function AccountSalesPlanTab({ accountKey, accountName, accountContext }: { accountKey: string; accountName: string; accountContext?: any }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [planMode, setPlanMode] = useState<"view" | "agent" | "manual">("view");

  const { data: plan, isLoading: planLoading } = useQuery<any>({
    queryKey: ["/api/account-sales-plan", accountKey],
    queryFn: async () => {
      const res = await authFetch(`/api/account-sales-plan/${encodeURIComponent(accountKey)}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!accountKey,
  });

  const { data: salesPlays = [], isLoading: playsLoading } = useQuery<any[]>({
    queryKey: ["/api/sales-plays"],
    queryFn: async () => {
      const res = await authFetch("/api/sales-plays");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: playSelections = [] } = useQuery<any[]>({
    queryKey: ["/api/account-sales-play-selections", accountKey],
    queryFn: async () => {
      const res = await authFetch(`/api/account-sales-play-selections/${encodeURIComponent(accountKey)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!accountKey,
  });

  const [thesisBullets, setThesisBullets] = useState<string[]>([""]);
  const [targetOutcome, setTargetOutcome] = useState("");
  const [valuePlays, setValuePlays] = useState<{ label: string }[]>([{ label: "" }, { label: "" }, { label: "" }]);
  const [thirtyDayObjective, setThirtyDayObjective] = useState("");
  const [risks, setRisks] = useState<{ risk: string; mitigation: string }[]>([{ risk: "", mitigation: "" }]);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (plan && !initialized) {
      setThesisBullets(plan.thesisBullets?.length ? plan.thesisBullets : [""]);
      setTargetOutcome(plan.targetOutcome || "");
      const vp = plan.valuePlays?.length ? plan.valuePlays : [{ label: "" }, { label: "" }, { label: "" }];
      while (vp.length < 3) vp.push({ label: "" });
      setValuePlays(vp.slice(0, 3));
      setThirtyDayObjective(plan.thirtyDayObjective || "");
      setRisks(plan.risks?.length ? plan.risks : [{ risk: "", mitigation: "" }]);
      setInitialized(true);
    } else if (!plan && !planLoading && !initialized) {
      setInitialized(true);
    }
  }, [plan, planLoading, initialized]);

  const saveMutation = useMutation({
    mutationFn: async (overrideData: any = undefined) => {
      const payload = overrideData || {
        accountName,
        thesisBullets: thesisBullets.filter(b => b.trim()),
        targetOutcome,
        valuePlays,
        risks: risks.filter(r => r.risk.trim() || r.mitigation.trim()),
        thirtyDayObjective,
      };
      await apiRequest("PUT", `/api/account-sales-plan/${encodeURIComponent(accountKey)}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/account-sales-plan", accountKey] });
      toast({ title: "Sales plan saved" });
    },
    onError: (e: any) => {
      toast({ title: "Error saving plan", description: e.message, variant: "destructive" });
    },
  });

  const togglePlayMutation = useMutation({
    mutationFn: async (data: { salesPlayId: number; isRelevant?: boolean; likelySuccessful?: boolean; comment?: string }) => {
      await apiRequest("POST", `/api/account-sales-play-selections/${encodeURIComponent(accountKey)}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/account-sales-play-selections", accountKey] });
    },
  });

  const selectedPlayIds = useMemo(() => {
    return new Set(playSelections.filter((s: any) => s.isRelevant).map((s: any) => s.salesPlayId));
  }, [playSelections]);

  const playSelectionMap = useMemo(() => {
    const map: Record<number, any> = {};
    for (const s of playSelections) map[s.salesPlayId] = s;
    return map;
  }, [playSelections]);

  const applyAgentPlan = useCallback((planData: any) => {
    if (planData.thesisBullets?.length) setThesisBullets(planData.thesisBullets);
    if (planData.targetOutcome) setTargetOutcome(planData.targetOutcome);
    if (planData.valuePlays?.length) {
      const vp = planData.valuePlays;
      while (vp.length < 3) vp.push({ label: "" });
      setValuePlays(vp.slice(0, 3));
    }
    if (planData.thirtyDayObjective) setThirtyDayObjective(planData.thirtyDayObjective);
    if (planData.risks?.length) setRisks(planData.risks);

    saveMutation.mutate({
      accountName,
      thesisBullets: planData.thesisBullets || [],
      targetOutcome: planData.targetOutcome || "",
      valuePlays: planData.valuePlays || [],
      risks: planData.risks || [],
      thirtyDayObjective: planData.thirtyDayObjective || "",
    });
    setInitialized(false);
    setPlanMode("view");
  }, [accountKey, accountName, saveMutation]);

  if (planLoading || playsLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const hasPlanData = plan && (
    (plan.thesisBullets?.length > 0 && plan.thesisBullets.some((b: string) => b.trim())) ||
    plan.targetOutcome?.trim() ||
    (plan.valuePlays?.length > 0 && plan.valuePlays.some((v: any) => v.label?.trim())) ||
    plan.thirtyDayObjective?.trim() ||
    (plan.risks?.length > 0 && plan.risks.some((r: any) => r.risk?.trim() || r.mitigation?.trim()))
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {planMode !== "view" && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => setPlanMode("view")}
              data-testid="btn-back-to-view"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <FileText className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold tracking-tight">Account Sales Plan</h2>
        </div>
        {planMode === "view" && (
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => setPlanMode("manual")}
              data-testid="btn-mode-manual"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 gap-1 px-2" data-testid="btn-agent-dropdown">
                  <Bot className="h-4 w-4" />
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setPlanMode("agent")} data-testid="btn-mode-agent">
                  <Bot className="h-4 w-4 mr-2" />
                  Account Planning Agent
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
        {planMode !== "view" && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => setPlanMode("view")}
            data-testid="btn-close-mode"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {planMode === "view" && (
        <>
          {!hasPlanData ? (
            <div className="text-center py-12 text-muted-foreground" data-testid="text-no-plan">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No plan yet — use the pencil to start editing or launch the AI agent.</p>
            </div>
          ) : (
            <div className="space-y-3" data-testid="view-plan-content">
              {plan.thesisBullets?.length > 0 && plan.thesisBullets.some((b: string) => b.trim()) && (
                <div className="pb-3 border-b border-border/40">
                  <p className="text-sm font-semibold mb-1.5">Account Thesis</p>
                  <ul className="space-y-0.5 pl-1">
                    {plan.thesisBullets.filter((b: string) => b.trim()).map((b: string, i: number) => (
                      <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-muted-foreground/40 shrink-0" />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {plan.targetOutcome?.trim() && (
                <div className="pb-3 border-b border-border/40">
                  <p className="text-sm font-semibold mb-1">12-Month Target Outcome</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{plan.targetOutcome}</p>
                </div>
              )}

              {plan.valuePlays?.length > 0 && plan.valuePlays.some((v: any) => v.label?.trim()) && (
                <div className="pb-3 border-b border-border/40">
                  <p className="text-sm font-semibold mb-1.5">Top 3 Value Plays</p>
                  <ol className="space-y-0.5 pl-1">
                    {plan.valuePlays.filter((v: any) => v.label?.trim()).map((v: any, i: number) => (
                      <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                        <span className="text-xs font-bold text-muted-foreground/60 mt-0.5 w-4 shrink-0">{i + 1}.</span>
                        {v.label}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {plan.thirtyDayObjective?.trim() && (
                <div className="pb-3 border-b border-border/40">
                  <p className="text-sm font-semibold mb-1">Next 30-Day Objective</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{plan.thirtyDayObjective}</p>
                </div>
              )}

              {plan.risks?.length > 0 && plan.risks.some((r: any) => r.risk?.trim() || r.mitigation?.trim()) && (
                <div className="pb-3 border-b border-border/40">
                  <p className="text-sm font-semibold mb-1.5">Top 5 Risks & Mitigations</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                    <span className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider">Risk</span>
                    <span className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider">Mitigation</span>
                    {plan.risks.filter((r: any) => r.risk?.trim() || r.mitigation?.trim()).map((r: any, i: number) => (
                      <>
                        <p key={`risk-${i}`} className="text-sm text-muted-foreground">{r.risk || "—"}</p>
                        <p key={`mit-${i}`} className="text-sm text-muted-foreground">{r.mitigation || "—"}</p>
                      </>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-sm font-semibold mb-2">Sales Plays</p>
                {salesPlays.length === 0 ? (
                  <p className="text-sm text-muted-foreground/50 text-center py-2">No sales plays available.</p>
                ) : (
                  <div className="divide-y">
                    {salesPlays.map((play: any) => {
                      const sel = playSelectionMap[play.id];
                      const isSelected = selectedPlayIds.has(play.id);
                      return (
                        <div
                          key={play.id}
                          className="flex items-center gap-3 py-2 first:pt-0 last:pb-0"
                          data-testid={`view-sales-play-${play.id}`}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(checked) => {
                              togglePlayMutation.mutate({ salesPlayId: play.id, isRelevant: !!checked });
                            }}
                            data-testid={`checkbox-view-sales-play-${play.id}`}
                          />
                          <div className="min-w-0 w-[180px] shrink-0">
                            <p className={`text-sm font-medium leading-tight truncate ${!isSelected ? "text-muted-foreground" : ""}`}>{play.name}</p>
                            {play.description && (
                              <p className="text-[11px] text-muted-foreground truncate">{play.description}</p>
                            )}
                          </div>
                          <button
                            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors border ${
                              isSelected && sel?.likelySuccessful
                                ? "bg-green-100 text-green-700 border-green-300 hover:bg-green-200"
                                : isSelected
                                ? "bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                                : "bg-muted/40 text-muted-foreground/40 border-transparent cursor-default"
                            }`}
                            onClick={() => {
                              if (!isSelected) return;
                              togglePlayMutation.mutate({
                                salesPlayId: play.id,
                                isRelevant: true,
                                likelySuccessful: !sel?.likelySuccessful,
                              });
                            }}
                            disabled={!isSelected}
                            data-testid={`btn-view-likely-${play.id}`}
                          >
                            {!isSelected ? "—" : sel?.likelySuccessful ? "Likely" : "Unlikely"}
                          </button>
                          <Input
                            key={`view-comment-${play.id}-${sel?.comment || ""}`}
                            defaultValue={sel?.comment || ""}
                            onBlur={(e) => {
                              if (e.target.value !== (sel?.comment || "")) {
                                togglePlayMutation.mutate({
                                  salesPlayId: play.id,
                                  isRelevant: true,
                                  comment: e.target.value,
                                });
                              }
                            }}
                            placeholder="Notes..."
                            className={`text-xs h-7 flex-1 ${!isSelected ? "opacity-40" : ""}`}
                            disabled={!isSelected}
                            data-testid={`input-view-play-comment-${play.id}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {planMode === "agent" && (
        <RVPAgentChat
          accountKey={accountKey}
          accountName={accountName}
          accountContext={accountContext}
          existingPlan={plan}
          onApplyPlan={applyAgentPlan}
        />
      )}

      {planMode === "manual" && (<>
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => {
            const planJson = {
              thesisBullets,
              targetOutcome,
              valuePlays,
              thirtyDayObjective,
              risks,
            };
            const blob = new Blob([JSON.stringify(planJson, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${accountName.replace(/\s+/g, "_")}_sales_plan.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          className="gap-1.5"
          data-testid="btn-generate-json-summary"
        >
          <Download className="h-4 w-4" />
          Generate JSON Summary
        </Button>
        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="gap-1.5"
          data-testid="btn-save-sales-plan"
        >
          {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Changes
        </Button>
      </div>

      <Card data-testid="card-account-thesis">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Account Thesis</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {thesisBullets.map((bullet, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-medium w-4 shrink-0">•</span>
              <Input
                value={bullet}
                onChange={e => {
                  const next = [...thesisBullets];
                  next[i] = e.target.value;
                  setThesisBullets(next);
                }}
                placeholder="Enter thesis point..."
                className="text-sm"
                data-testid={`input-thesis-bullet-${i}`}
              />
              {thesisBullets.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => setThesisBullets(thesisBullets.filter((_, j) => j !== i))}
                  data-testid={`btn-remove-thesis-bullet-${i}`}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
          <button
            className="text-xs text-primary hover:text-primary/80 font-medium flex items-center gap-1 mt-1"
            onClick={() => setThesisBullets([...thesisBullets, ""])}
            data-testid="btn-add-thesis-bullet"
          >
            <Plus className="h-3 w-3" /> Add bullet
          </button>
        </CardContent>
      </Card>

      <Card data-testid="card-target-outcome">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">12-Month Target Outcome</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={targetOutcome}
            onChange={e => setTargetOutcome(e.target.value)}
            placeholder="Describe the measurable outcome you want to achieve in 12 months..."
            className="text-sm min-h-[80px]"
            data-testid="input-target-outcome"
          />
        </CardContent>
      </Card>

      <Card data-testid="card-value-plays">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Top 3 Value Plays</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {valuePlays.map((vp, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground w-4 shrink-0">{i + 1}.</span>
              <Input
                value={vp.label}
                onChange={e => {
                  const next = [...valuePlays];
                  next[i] = { label: e.target.value };
                  setValuePlays(next);
                }}
                placeholder={`Value play ${i + 1}...`}
                className="text-sm"
                data-testid={`input-value-play-${i}`}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card data-testid="card-thirty-day-objective">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Next 30-Day Objective</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={thirtyDayObjective}
            onChange={e => setThirtyDayObjective(e.target.value)}
            placeholder="What is the primary objective for the next 30 days?"
            className="text-sm min-h-[80px]"
            data-testid="input-thirty-day-objective"
          />
        </CardContent>
      </Card>

      <Card data-testid="card-risks-mitigations">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Top 5 Risks & Mitigations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="grid grid-cols-2 gap-2 mb-1">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Risk</span>
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Mitigation</span>
          </div>
          {risks.map((r, i) => (
            <div key={i} className="grid grid-cols-2 gap-2 items-center">
              <Input
                value={r.risk}
                onChange={e => {
                  const next = [...risks];
                  next[i] = { ...next[i], risk: e.target.value };
                  setRisks(next);
                }}
                placeholder={`Risk ${i + 1}...`}
                className="text-sm"
                data-testid={`input-risk-${i}`}
              />
              <div className="flex items-center gap-1">
                <Input
                  value={r.mitigation}
                  onChange={e => {
                    const next = [...risks];
                    next[i] = { ...next[i], mitigation: e.target.value };
                    setRisks(next);
                  }}
                  placeholder={`Mitigation ${i + 1}...`}
                  className="text-sm"
                  data-testid={`input-mitigation-${i}`}
                />
                {risks.length > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive shrink-0"
                    onClick={() => setRisks(risks.filter((_, j) => j !== i))}
                    data-testid={`btn-remove-risk-${i}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
          {risks.length < 5 && (
            <button
              className="text-xs text-primary hover:text-primary/80 font-medium flex items-center gap-1 mt-1"
              onClick={() => setRisks([...risks, { risk: "", mitigation: "" }])}
              data-testid="btn-add-risk"
            >
              <Plus className="h-3 w-3" /> Add risk
            </button>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-sales-plays">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Sales Plays</CardTitle>
        </CardHeader>
        <CardContent>
          {salesPlays.length === 0 ? (
            <p className="text-sm text-muted-foreground/50 text-center py-4">No sales plays available in the library.</p>
          ) : (
            <div className="divide-y">
              {salesPlays.map((play: any) => {
                const sel = playSelectionMap[play.id];
                const isSelected = selectedPlayIds.has(play.id);
                return (
                  <div
                    key={play.id}
                    className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                    data-testid={`card-sales-play-${play.id}`}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={(checked) => {
                        togglePlayMutation.mutate({ salesPlayId: play.id, isRelevant: !!checked });
                      }}
                      data-testid={`checkbox-sales-play-${play.id}`}
                    />
                    <div className="min-w-0 w-[180px] shrink-0">
                      <p className={`text-sm font-medium leading-tight truncate ${!isSelected ? "text-muted-foreground" : ""}`}>{play.name}</p>
                      {play.description && (
                        <p className="text-[11px] text-muted-foreground truncate">{play.description}</p>
                      )}
                    </div>
                    <button
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors border ${
                        isSelected && sel?.likelySuccessful
                          ? "bg-green-100 text-green-700 border-green-300 hover:bg-green-200"
                          : isSelected
                          ? "bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                          : "bg-muted/40 text-muted-foreground/40 border-transparent cursor-default"
                      }`}
                      onClick={() => {
                        if (!isSelected) return;
                        togglePlayMutation.mutate({
                          salesPlayId: play.id,
                          isRelevant: true,
                          likelySuccessful: !sel?.likelySuccessful,
                        });
                      }}
                      disabled={!isSelected}
                      data-testid={`btn-likely-${play.id}`}
                    >
                      {!isSelected ? "—" : sel?.likelySuccessful ? "Likely" : "Unlikely"}
                    </button>
                    <Input
                      key={`comment-${play.id}-${sel?.comment || ""}`}
                      defaultValue={sel?.comment || ""}
                      onBlur={(e) => {
                        if (e.target.value !== (sel?.comment || "")) {
                          togglePlayMutation.mutate({
                            salesPlayId: play.id,
                            isRelevant: true,
                            comment: e.target.value,
                          });
                        }
                      }}
                      placeholder="Notes..."
                      className={`text-xs h-7 flex-1 ${!isSelected ? "opacity-40" : ""}`}
                      disabled={!isSelected}
                      data-testid={`input-play-comment-${play.id}`}
                    />
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground/50 mt-3">Sourced from Sales Plays library</p>
        </CardContent>
      </Card>
      </>)}
    </div>
  );
}

function RVPAgentChat({ accountKey, accountName, accountContext, existingPlan, onApplyPlan }: {
  accountKey: string;
  accountName: string;
  accountContext?: any;
  existingPlan?: any;
  onApplyPlan: (plan: any) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const extractPlanJson = (content: string): any | null => {
    const jsonMatch = content.match(/```json\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1]);
      } catch { return null; }
    }
    return null;
  };

  const sendMessage = async (userMessage: string) => {
    if (!userMessage.trim() || streaming) return;

    const newMessages: ChatMessage[] = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);
    setInput("");
    setStreaming(true);
    setStreamingContent("");

    try {
      const response = await authFetch("/api/rvp-agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage,
          history: messages,
          accountContext: {
            accountKey,
            accountName,
            totalArr: accountContext?.totalArr,
            pipelineSum: accountContext?.pipelineSum,
            closedWon: accountContext?.closedWon,
            territory: accountContext?.territory,
            existingPlan: existingPlan ? {
              thesisBullets: existingPlan.thesisBullets,
              targetOutcome: existingPlan.targetOutcome,
              valuePlays: existingPlan.valuePlays,
              thirtyDayObjective: existingPlan.thirtyDayObjective,
              risks: existingPlan.risks,
            } : null,
          },
        }),
      });

      if (!response.ok) {
        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const errData = await response.json().catch(() => ({ error: "Request failed" }));
          throw new Error(errData.error || `Server error (${response.status})`);
        }
        throw new Error(`Server error (${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let fullContent = "";
      let hasError = false;
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.error) {
              hasError = true;
              toast({ title: "Error", description: data.error, variant: "destructive" });
              try { reader.cancel(); } catch {}
              break;
            }
            if (data.content) {
              fullContent += data.content;
              setStreamingContent(fullContent);
            }
            if (data.done) {
              if (fullContent && !hasError) {
                setMessages([...newMessages, { role: "assistant", content: fullContent }]);
              }
              setStreamingContent("");
            }
          } catch {}
        }
        if (hasError) break;
      }

      if (fullContent && !hasError) {
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last?.role === "assistant" && last.content === fullContent) return prev;
          return [...newMessages, { role: "assistant", content: fullContent }];
        });
        const planJson = extractPlanJson(fullContent);
        if (planJson) {
          onApplyPlan(planJson);
        }
      }
    } catch (err: any) {
      toast({ title: "Error", description: "Failed to get a response. Please try again.", variant: "destructive" });
    } finally {
      setStreaming(false);
      setStreamingContent("");
    }
  };

  const startConversation = () => {
    setHasStarted(true);
    sendMessage(existingPlan?.thesisBullets?.length
      ? "I have an existing account plan. Help me review and strengthen it."
      : "Let's build an account sales plan for this account. Where should we start?"
    );
  };

  const renderMarkdown = (text: string) => {
    const planJson = extractPlanJson(text);
    const parts = text.split(/```json[\s\S]*?```/);

    return (
      <>
        {parts.map((part, i) => (
          <div key={i}>
            {part.split("\n").map((line, j) => {
              if (line.startsWith("**") && line.endsWith("**")) {
                return <p key={j} className="font-semibold text-foreground mt-2 mb-1">{line.replace(/\*\*/g, "")}</p>;
              }
              if (line.match(/^\d+\.\s\*\*/)) {
                const clean = line.replace(/\*\*/g, "");
                return <p key={j} className="font-medium text-foreground mt-1">{clean}</p>;
              }
              if (line.startsWith("- ") || line.startsWith("• ")) {
                return <p key={j} className="text-sm ml-3 text-muted-foreground">{line}</p>;
              }
              if (line.trim()) {
                return <p key={j} className="text-sm text-foreground/90 leading-relaxed">{line.replace(/\*\*(.*?)\*\*/g, '$1')}</p>;
              }
              return <br key={j} />;
            })}
          </div>
        ))}
        {planJson && (
          <div className="mt-3 p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm font-semibold text-green-700 dark:text-green-400">Plan Ready</span>
              </div>
              <Button
                size="sm"
                className="gap-1.5 bg-green-600 hover:bg-green-700 text-white"
                onClick={() => onApplyPlan(planJson)}
                data-testid="btn-apply-plan"
              >
                <Save className="h-3.5 w-3.5" />
                Apply to Plan
              </Button>
            </div>
            <div className="text-xs text-green-700/80 dark:text-green-400/70 space-y-1">
              {planJson.thesisBullets && <p>{planJson.thesisBullets.length} thesis bullets</p>}
              {planJson.targetOutcome && <p>12-month target set</p>}
              {planJson.valuePlays && <p>{planJson.valuePlays.length} value plays</p>}
              {planJson.thirtyDayObjective && <p>30-day objective set</p>}
              {planJson.risks && <p>{planJson.risks.length} risks identified</p>}
            </div>
          </div>
        )}
      </>
    );
  };

  if (!hasStarted) {
    return (
      <Card className="border-primary/20" data-testid="card-rvp-agent-start">
        <CardContent className="py-12">
          <div className="text-center space-y-4 max-w-md mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
              <Bot className="h-7 w-7 text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight">Account Planning Agent</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Your AI sales coach will guide you through building a strong, strategic account plan — 
                asking the right questions, challenging your thinking, and suggesting improvements.
              </p>
            </div>
            {existingPlan?.thesisBullets?.length > 0 && (
              <div className="bg-muted/50 rounded-lg p-3 text-left">
                <p className="text-xs font-medium text-muted-foreground mb-1">Existing plan detected</p>
                <p className="text-xs text-muted-foreground/70">The coach will review your current plan and help you strengthen it.</p>
              </div>
            )}
            <Button
              onClick={startConversation}
              className="gap-2"
              data-testid="btn-start-rvp-agent"
            >
              <Sparkles className="h-4 w-4" />
              {existingPlan?.thesisBullets?.length ? "Review & Strengthen Plan" : "Start Building Plan"}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/20 overflow-hidden" data-testid="card-rvp-agent-chat">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-primary/5 border-b">
        <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
          <Bot className="h-4 w-4 text-primary" />
        </div>
        <div>
          <p className="text-[13px] font-semibold leading-tight">Account Planning Agent</p>
          <p className="text-[11px] text-muted-foreground leading-tight">Building plan for {accountName}</p>
        </div>
      </div>

      <div className="h-[500px] overflow-y-auto p-4 space-y-4" data-testid="chat-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : ""}`}>
            {msg.role === "assistant" && (
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="h-3.5 w-3.5 text-primary" />
              </div>
            )}
            <div className={`max-w-[85%] rounded-xl px-4 py-3 ${
              msg.role === "user"
                ? "bg-primary text-primary-foreground"
                : "bg-muted/60 border border-border/40"
            }`} data-testid={`chat-msg-${msg.role}-${i}`}>
              {msg.role === "user" ? (
                <p className="text-sm">{msg.content}</p>
              ) : (
                <div className="text-sm">{renderMarkdown(msg.content)}</div>
              )}
            </div>
            {msg.role === "user" && (
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center shrink-0 mt-0.5">
                <User className="h-3.5 w-3.5 text-blue-600" />
              </div>
            )}
          </div>
        ))}

        {streaming && streamingContent && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
              <Bot className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="max-w-[85%] rounded-xl px-4 py-3 bg-muted/60 border border-border/40">
              <div className="text-sm">{renderMarkdown(streamingContent)}</div>
            </div>
          </div>
        )}

        {streaming && !streamingContent && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
              <Bot className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="rounded-xl px-4 py-3 bg-muted/60 border border-border/40">
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-1.5 h-1.5 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-1.5 h-1.5 rounded-full bg-primary/50 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      <div className="border-t p-3 bg-background">
        <div className="flex items-end gap-2">
          <Textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder="Type your response..."
            className="text-sm min-h-[44px] max-h-[120px] resize-none"
            rows={1}
            disabled={streaming}
            data-testid="input-rvp-chat"
          />
          <Button
            onClick={() => sendMessage(input)}
            disabled={streaming || !input.trim()}
            size="sm"
            className="h-[44px] px-4 gap-1.5"
            data-testid="btn-send-rvp-chat"
          >
            {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
        <div className="flex items-center gap-3 mt-2">
          <button
            className="text-xs text-muted-foreground hover:text-primary transition-colors"
            onClick={() => sendMessage("Generate the plan now.")}
            disabled={streaming || messages.length < 4}
            data-testid="btn-finalize-plan"
          >
            <span className="flex items-center gap-1">
              <ClipboardList className="h-3 w-3" />
              Generate Final Plan
            </span>
          </button>
          <button
            className="text-xs text-muted-foreground hover:text-destructive transition-colors"
            onClick={() => { setMessages([]); setHasStarted(false); }}
            disabled={streaming}
            data-testid="btn-reset-chat"
          >
            <span className="flex items-center gap-1">
              <X className="h-3 w-3" />
              Start Over
            </span>
          </button>
        </div>
      </div>
    </Card>
  );
}

export default function AccountDashboard() {
  const [location, navigate] = useLocation();
  const queryClient = useQueryClient();
  const accountKey = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("key") || "";
  }, [location]);

  const { toast } = useToast();

  const { data, isLoading } = useQuery<AccountDashboardData>({
    queryKey: ["/api/account-dashboard", accountKey],
    queryFn: async () => {
      const res = await authFetch(`/api/account-dashboard/${encodeURIComponent(accountKey)}`);
      if (!res.ok) throw new Error("Failed to load account data");
      return res.json();
    },
    enabled: !!accountKey,
  });

  const { data: accountActions, isLoading: actionsLoading } = useQuery<AssignmentEntry[]>({
    queryKey: ["/api/account-assignments/account", accountKey],
    queryFn: async () => {
      const res = await authFetch(`/api/account-assignments/account/${encodeURIComponent(accountKey)}`);
      if (!res.ok) throw new Error("Failed to load actions");
      return res.json();
    },
    enabled: !!accountKey,
  });

  const [dashTab, setDashTab] = useState<"overview" | "sales-plan" | "swat-team">("overview");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [groupedView, setGroupedView] = useState(false);
  const [editForm, setEditForm] = useState({ functionType: "cs", action: "", assignedPersonName: "", assignedPersonEmail: "", assignedPersonWorkerId: "", notes: "" });

  const toggleActionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await apiRequest("PATCH", `/api/account-assignments/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.refetchQueries({ queryKey: ["/api/account-assignments/account", accountKey] });
      queryClient.invalidateQueries({ queryKey: ["/api/account-assignments/my-actions"] });
    },
  });

  const createActionMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/account-assignments", {
        accountKey,
        accountName: data?.accountName || "",
        functionType: editForm.functionType,
        action: editForm.action,
        assignedPersonName: editForm.assignedPersonName,
        assignedPersonEmail: editForm.assignedPersonEmail || null,
        notes: editForm.notes || null,
      });
    },
    onSuccess: () => {
      setAddingNew(false);
      setEditForm({ functionType: "cs", action: "", assignedPersonName: "", assignedPersonEmail: "", assignedPersonWorkerId: "", notes: "" });
      handleAssignmentSaved();
    },
  });

  const updateActionMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("PUT", `/api/account-assignments/${id}`, {
        functionType: editForm.functionType,
        action: editForm.action,
        assignedPersonName: editForm.assignedPersonName,
        assignedPersonEmail: editForm.assignedPersonEmail || null,
        notes: editForm.notes || null,
      });
    },
    onSuccess: () => {
      setEditingId(null);
      handleAssignmentSaved();
    },
  });

  const deleteActionMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/account-assignments/${id}`);
    },
    onSuccess: () => {
      handleAssignmentSaved();
    },
  });

  const startEditAction = (entry: AssignmentEntry) => {
    setEditingId(entry.id);
    setAddingNew(false);
    setEditForm({
      functionType: entry.functionType,
      action: entry.action || "",
      assignedPersonName: entry.assignedPersonName || "",
      assignedPersonEmail: entry.assignedPersonEmail || "",
      assignedPersonWorkerId: "",
      notes: entry.notes || "",
    });
  };

  const startAddAction = () => {
    setAddingNew(true);
    setEditingId(null);
    setEditForm({ functionType: "cs", action: "", assignedPersonName: "", assignedPersonEmail: "", assignedPersonWorkerId: "", notes: "" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setAddingNew(false);
  };

  const handleAssignmentSaved = () => {
    queryClient.refetchQueries({ queryKey: ["/api/account-dashboard", accountKey] });
    queryClient.refetchQueries({ queryKey: ["/api/account-assignments/account", accountKey] });
    queryClient.invalidateQueries({ queryKey: ["/api/account-assignments"] });
    queryClient.invalidateQueries({ queryKey: ["/api/ruby/accounts"] });
  };

  const { data: agentTemplates = [] } = useQuery<any[]>({
    queryKey: ["/api/agent-actions/templates"],
  });

  const { data: myPersona } = useQuery<any>({
    queryKey: ["/api/me/persona"],
    staleTime: 300_000,
  });

  const activeAgentTemplates = useMemo(() => {
    const active = agentTemplates.filter((t: any) => t.isActive);
    const personaId = myPersona?.persona?.id;
    const allowedAgentIds: number[] = myPersona?.persona?.allowedAgentIds || [];
    return active.filter((t: any) => {
      if (allowedAgentIds.length > 0 && !allowedAgentIds.includes(t.id)) return false;
      if (t.allowedPersonaIds && t.allowedPersonaIds.length > 0 && personaId) {
        return t.allowedPersonaIds.includes(personaId);
      }
      if (t.allowedPersonaIds && t.allowedPersonaIds.length > 0 && !personaId) return false;
      return true;
    });
  }, [agentTemplates, myPersona]);

  const { data: userAgentsList = [] } = useQuery<any[]>({
    queryKey: ["/api/user-agents"],
  });

  const [selectedRun, setSelectedRun] = useState<any>(null);
  const [copiedRunId, setCopiedRunId] = useState<number | null>(null);
  const [oppsExpanded, setOppsExpanded] = useState(false);
  const [selectedOnboardingChild, setSelectedOnboardingChild] = useState<string>("parent");

  const accountContext = useMemo(() => ({
    accountName: data?.accountName || "",
    territory: data?.territory || "",
    geo: data?.geo || "",
    area: data?.area || "",
    arr: data?.totalArr ? `$${data.totalArr.toLocaleString()}` : "N/A",
    owners: data?.assignments?.map((a: any) => `${a.assignedPersonName || ""} (${a.functionType})`).filter(Boolean).join(", ") || "",
  }), [data]);

  const agentExecuteMutation = useMutation({
    mutationFn: async (templateId: number) => {
      const res = await apiRequest("POST", "/api/agent-actions/execute", {
        templateId,
        targetType: "account",
        targetKey: accountKey,
        targetName: data?.accountName || "",
        context: accountContext,
      });
      return res.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/account-assignments/account", accountKey] });
      queryClient.invalidateQueries({ queryKey: ["/api/account-dashboard", accountKey] });
      setSelectedRun(result);
      if (result.savedToFunction === "cs") {
        toast({ title: "Agent action completed", description: "Email draft saved to Customer Success card." });
        handleAssignmentSaved();
      } else {
        toast({ title: "Agent action completed", description: "Output logged to actions." });
      }
    },
    onError: (error: any) => {
      toast({ title: "Agent action failed", description: error.message || "Something went wrong", variant: "destructive" });
    },
  });

  const childAgentExecuteMutation = useMutation({
    mutationFn: async (childAgentId: number) => {
      const res = await apiRequest("POST", "/api/agent-actions/execute-child", {
        childAgentId,
        targetType: "account",
        targetKey: accountKey,
        targetName: data?.accountName || "",
        context: accountContext,
      });
      return res.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/account-assignments/account", accountKey] });
      queryClient.invalidateQueries({ queryKey: ["/api/account-dashboard", accountKey] });
      setSelectedRun(result);
      toast({ title: "Agent action completed", description: "Email draft generated from personalized agent." });
      handleAssignmentSaved();
    },
    onError: (error: any) => {
      toast({ title: "Agent action failed", description: error.message || "Something went wrong", variant: "destructive" });
    },
  });

  const handleCopyRun = (text: string, id: number) => {
    navigator.clipboard.writeText(text);
    setCopiedRunId(id);
    setTimeout(() => setCopiedRunId(null), 2000);
  };

  const assignmentMap = useMemo(() => {
    const m: Record<string, FunctionalAssignment> = {};
    (data?.assignments || []).forEach(a => { m[a.functionType] = a; });
    return m;
  }, [data?.assignments]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-20">
        <Building2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
        <p className="text-lg font-medium text-muted-foreground">Account not found</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/app/ruby")}>Back to Accounts</Button>
      </div>
    );
  }

  const statusOpt = STATUS_OPTIONS.find(s => s.value === (data.actionPlan?.status || "not_started")) || STATUS_OPTIONS[0];
  const StatusIcon = statusOpt.icon;

  const renderAddNewRow = () => (
    <TableRow className="bg-primary/5" data-testid="row-new-action">
      <TableCell></TableCell>
      <TableCell>
        <Select value={editForm.functionType} onValueChange={v => setEditForm(f => ({ ...f, functionType: v }))}>
          <SelectTrigger className="h-8 text-xs" data-testid="select-new-function"><SelectValue /></SelectTrigger>
          <SelectContent>
            {FUNCTION_TYPES.map(ft => <SelectItem key={ft.key} value={ft.key}>{ft.fullLabel}</SelectItem>)}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <Select value={editForm.action || "__none__"} onValueChange={v => setEditForm(f => ({ ...f, action: v === "__none__" ? "" : v }))}>
          <SelectTrigger className="h-8 text-xs" data-testid="select-new-action"><SelectValue placeholder="Select..." /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">None</SelectItem>
            {PRESET_ACTIONS.filter(a => a !== "No Action").map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <EmployeeSearch
          value={editForm.assignedPersonName}
          email={editForm.assignedPersonEmail}
          workerId={editForm.assignedPersonWorkerId}
          onChange={(name, em, wid) => setEditForm(f => ({ ...f, assignedPersonName: name, assignedPersonEmail: em, assignedPersonWorkerId: wid }))}
          placeholder="Search..."
          className="w-full"
        />
      </TableCell>
      <TableCell>
        <Input className="h-8 text-xs" placeholder="Notes..." value={editForm.notes} onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} data-testid="input-new-notes" />
      </TableCell>
      <TableCell>
        <Badge variant="outline" className="text-[10px]">Open</Badge>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-green-600" onClick={() => createActionMutation.mutate()} disabled={createActionMutation.isPending} data-testid="btn-save-new-action">
            {createActionMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          </Button>
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground" onClick={cancelEdit} data-testid="btn-cancel-new-action">
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );

  const renderActionRow = (entry: AssignmentEntry) => {
    const isCompleted = entry.status === "completed";
    const isEditing = editingId === entry.id;
    const fnConfig = FUNCTION_TYPES.find(f => f.key === entry.functionType) || FUNCTION_TYPES[0];
    const Icon = fnConfig.icon;

    if (isEditing) {
      return (
        <TableRow key={entry.id} className="bg-primary/5" data-testid={`row-edit-action-${entry.id}`}>
          <TableCell></TableCell>
          <TableCell>
            <Select value={editForm.functionType} onValueChange={v => setEditForm(f => ({ ...f, functionType: v }))}>
              <SelectTrigger className="h-8 text-xs" data-testid={`select-edit-function-${entry.id}`}><SelectValue /></SelectTrigger>
              <SelectContent>
                {FUNCTION_TYPES.map(ft => <SelectItem key={ft.key} value={ft.key}>{ft.fullLabel}</SelectItem>)}
              </SelectContent>
            </Select>
          </TableCell>
          <TableCell>
            <Select value={editForm.action || "__none__"} onValueChange={v => setEditForm(f => ({ ...f, action: v === "__none__" ? "" : v }))}>
              <SelectTrigger className="h-8 text-xs" data-testid={`select-edit-action-${entry.id}`}><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">None</SelectItem>
                {PRESET_ACTIONS.filter(a => a !== "No Action").map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
              </SelectContent>
            </Select>
          </TableCell>
          <TableCell>
            <EmployeeSearch
              value={editForm.assignedPersonName}
              email={editForm.assignedPersonEmail}
              workerId={editForm.assignedPersonWorkerId}
              onChange={(name, em, wid) => setEditForm(f => ({ ...f, assignedPersonName: name, assignedPersonEmail: em, assignedPersonWorkerId: wid }))}
              placeholder="Search..."
              className="w-full"
            />
          </TableCell>
          <TableCell>
            <Input className="h-8 text-xs" value={editForm.notes} onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} data-testid={`input-edit-notes-${entry.id}`} />
          </TableCell>
          <TableCell>
            <Badge variant={isCompleted ? "default" : "outline"} className={`text-[10px] ${isCompleted ? "bg-green-600" : ""}`}>
              {isCompleted ? "Done" : "Open"}
            </Badge>
          </TableCell>
          <TableCell>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-green-600" onClick={() => updateActionMutation.mutate(entry.id)} disabled={updateActionMutation.isPending} data-testid={`btn-save-edit-${entry.id}`}>
                {updateActionMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              </Button>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground" onClick={cancelEdit} data-testid={`btn-cancel-edit-${entry.id}`}>
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </TableCell>
        </TableRow>
      );
    }

    return (
      <TableRow key={entry.id} className={`group ${isCompleted ? "opacity-50" : ""}`} data-testid={`row-account-action-${entry.id}`}>
        <TableCell>
          <Button
            variant="ghost"
            size="sm"
            className={`h-7 w-7 p-0 ${isCompleted ? "text-green-600" : "text-muted-foreground hover:text-green-600"}`}
            onClick={() => toggleActionMutation.mutate({ id: entry.id, status: isCompleted ? "open" : "completed" })}
            data-testid={`btn-toggle-action-${entry.id}`}
          >
            {isCompleted ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
          </Button>
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-1.5">
            <div className={`p-1 rounded ${fnConfig.bg}`}>
              <Icon className={`h-3 w-3 ${fnConfig.color}`} />
            </div>
            <span className="text-xs font-medium">{fnConfig.fullLabel}</span>
          </div>
        </TableCell>
        <TableCell>
          <Badge variant="secondary" className={`text-xs ${isCompleted ? "line-through" : ""}`}>
            {entry.action || "—"}
          </Badge>
        </TableCell>
        <TableCell className="text-sm">{entry.assignedPersonName || "—"}</TableCell>
        <TableCell>
          <p className="text-xs text-muted-foreground line-clamp-2">{entry.notes || "—"}</p>
        </TableCell>
        <TableCell>
          <Badge variant={isCompleted ? "default" : "outline"} className={`text-[10px] ${isCompleted ? "bg-green-600" : ""}`}>
            {isCompleted ? "Done" : "Open"}
          </Badge>
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => startEditAction(entry)} data-testid={`btn-edit-action-${entry.id}`}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteActionMutation.mutate(entry.id)} data-testid={`btn-delete-action-${entry.id}`}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </TableCell>
      </TableRow>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={() => navigate("/app/ruby")} data-testid="btn-back-to-accounts">
          <ArrowLeft className="h-4 w-4" /> Back
        </Button>
      </div>

      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2" data-testid="text-account-dashboard-name">
            <Building2 className="h-7 w-7 text-primary" />
            {data.accountName}
          </h1>
          <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
            {data.geo && <span className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" />{data.geo}</span>}
            {data.area && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{data.area}</span>}
            {data.territory && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{data.territory}</span>}
          </div>
        </div>
        <Badge variant="outline" className={`${statusOpt.color} gap-1 text-sm px-3 py-1`}>
          <StatusIcon className="h-4 w-4" />
          {statusOpt.label}
        </Badge>
      </div>

      <div className="inline-flex items-stretch rounded-xl border border-border/60 overflow-hidden shadow-sm bg-muted/30">
        {([
          { key: "overview" as const, label: "Overview" },
          { key: "sales-plan" as const, label: "Sales Plan" },
          { key: "swat-team" as const, label: "SWAT Team" },
        ]).map((tab, i) => (
          <button
            key={tab.key}
            onClick={() => setDashTab(tab.key)}
            className={`relative px-6 py-2.5 text-[14px] font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
              dashTab === tab.key
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
            } ${i > 0 ? "border-l border-border/40" : ""}`}
            data-testid={`tab-account-${tab.key}`}
          >
            {tab.label}
            {dashTab === tab.key && (
              <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-primary" />
            )}
          </button>
        ))}
      </div>

      {dashTab === "overview" && (<>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-1.5 mb-1">
              <DollarSign className="h-3.5 w-3.5 text-slate-600" />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">ARR</p>
            </div>
            <p className="text-lg font-bold tabular-nums" data-testid="text-kpi-arr">
              {formatCurrency(data.totalArr)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-1.5 mb-1">
              <BarChart3 className="h-3.5 w-3.5 text-indigo-600" />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Pipeline</p>
            </div>
            <p className="text-lg font-bold tabular-nums" data-testid="text-kpi-pipeline">
              {formatCurrency(data.pipelineSum)}
            </p>
            <div className="flex gap-3 mt-1.5">
              <span className="text-[10px] text-blue-600 font-medium" data-testid="text-kpi-pipeline-committed">C: {formatCurrency(data.committed)}</span>
              <span className="text-[10px] text-purple-600 font-medium" data-testid="text-kpi-pipeline-probable">P: {formatCurrency(data.probable)}</span>
              <span className="text-[10px] text-amber-600 font-medium" data-testid="text-kpi-pipeline-upside">U: {formatCurrency(data.upside)}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-1.5 mb-1">
              <Target className="h-3.5 w-3.5 text-emerald-600" />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">12-Mo iARR Target</p>
            </div>
            <p className="text-lg font-bold tabular-nums text-muted-foreground/50" data-testid="text-kpi-12mo-target">—</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-1.5 mb-1">
              <Target className="h-3.5 w-3.5 text-teal-600" />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Next Qtr Target</p>
            </div>
            <p className="text-lg font-bold tabular-nums text-muted-foreground/50" data-testid="text-kpi-next-qtr-target">—</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Math Forecast</p>
            </div>
            <p className="text-lg font-bold tabular-nums" data-testid="text-kpi-math-forecast">
              {formatCurrency(data.mathForecast)}
            </p>
            <p className="text-[10px] text-green-600 font-medium mt-1" data-testid="text-kpi-closed-won">CW: {formatCurrency(data.closedWon)}</p>
          </CardContent>
        </Card>
      </div>

      {(() => {
        const onboardingTemplate = activeAgentTemplates.find((t: any) => t.category === "onboarding");
        if (!onboardingTemplate) return null;
        const childAgents = userAgentsList.filter((a: any) => a.parentTemplateId === onboardingTemplate.id && a.isActive);
        const isExecuting = agentExecuteMutation.isPending || childAgentExecuteMutation.isPending;
        const handleRun = () => {
          if (selectedOnboardingChild === "parent") {
            agentExecuteMutation.mutate(onboardingTemplate.id);
          } else {
            childAgentExecuteMutation.mutate(Number(selectedOnboardingChild));
          }
        };
        return (
          <div className="flex items-center gap-2" data-testid="onboarding-email-compact">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs" disabled={isExecuting} data-testid="btn-onboarding-email-dropdown">
                  {isExecuting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5 text-emerald-600" />}
                  Welcome Email
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onClick={() => { setSelectedOnboardingChild("parent"); handleRun(); }} className="gap-2 cursor-pointer text-xs" data-testid="btn-onboarding-default">
                  <Send className="h-3.5 w-3.5" />
                  {onboardingTemplate.name} (Default)
                </DropdownMenuItem>
                {childAgents.map((child: any) => (
                  <DropdownMenuItem key={child.id} onClick={() => { setSelectedOnboardingChild(String(child.id)); setTimeout(() => childAgentExecuteMutation.mutate(child.id), 0); }} className="gap-2 cursor-pointer text-xs" data-testid={`btn-onboarding-child-${child.id}`}>
                    <Send className="h-3.5 w-3.5" />
                    {child.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card className="border-primary/20" data-testid="assignment-chat-card">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-primary" />
            <div>
              <CardTitle>AI Assistant</CardTitle>
              <CardDescription>Create actions using natural language</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <AssignmentChat
            accountKey={accountKey}
            accountName={data.accountName}
            assignmentMap={assignmentMap}
            onSaved={handleAssignmentSaved}
            embedded
          />
        </CardContent>
      </Card>

      <Card data-testid="account-actions-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              <div>
                <CardTitle>Actions</CardTitle>
                <CardDescription>Open and completed actions for this account</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant={groupedView ? "default" : "outline"} 
                size="sm" 
                className="gap-1.5 h-8" 
                onClick={() => setGroupedView(!groupedView)}
                data-testid="btn-toggle-grouped"
              >
                <Layers className="h-3.5 w-3.5" />
                {groupedView ? "Flat" : "Grouped"}
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5 h-8" onClick={startAddAction} disabled={addingNew} data-testid="btn-add-action">
                <Plus className="h-3.5 w-3.5" />
                Add Action
              </Button>
              {activeAgentTemplates.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5 h-8" disabled={agentExecuteMutation.isPending} data-testid="btn-agent-actions-dropdown">
                      {agentExecuteMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
                      AI Actions
                      <ChevronDown className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {activeAgentTemplates.map((t: any) => (
                      <DropdownMenuItem
                        key={t.id}
                        onClick={() => agentExecuteMutation.mutate(t.id)}
                        className="gap-2 cursor-pointer"
                        data-testid={`btn-run-agent-${t.id}`}
                      >
                        <Zap className="h-3.5 w-3.5 text-primary" />
                        {t.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {actionsLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {accountActions && accountActions.length > 0 && (
                <div className="mb-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {accountActions.filter((a: any) => a.status === "completed").length} of {accountActions.length} completed
                    </span>
                    <span className="font-medium">
                      {Math.round((accountActions.filter((a: any) => a.status === "completed").length / accountActions.length) * 100)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div 
                      className="h-full rounded-full bg-green-500 transition-all duration-500"
                      style={{ width: `${(accountActions.filter((a: any) => a.status === "completed").length / accountActions.length) * 100}%` }}
                    />
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground">
                    {Object.entries(
                      accountActions.reduce((acc: Record<string, number>, a: any) => {
                        acc[a.functionType] = (acc[a.functionType] || 0) + 1;
                        return acc;
                      }, {} as Record<string, number>)
                    ).map(([type, count]) => (
                      <span key={type} className="flex items-center gap-1">
                        <Circle className="h-2 w-2 fill-current" />
                        {type}: {count as number}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {groupedView ? (
                <div className="space-y-4">
                  {addingNew && (
                    <div className="rounded-md border mb-2 overflow-x-auto">
                      <Table>
                        <TableBody>
                          {renderAddNewRow()}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                  {(!accountActions || accountActions.length === 0) && !addingNew ? (
                    <div className="text-center py-6 text-sm text-muted-foreground/50">
                      No actions yet. Click "Add Action" or use the AI Assistant to create one.
                    </div>
                  ) : (
                    ["open", "in_progress", "completed"].map(statusGroup => {
                      const groupActions = accountActions?.filter((a: any) => {
                        if (statusGroup === "open") return a.status !== "completed" && a.status !== "in_progress";
                        return a.status === statusGroup;
                      }) || [];
                      if (groupActions.length === 0) return null;
                      const groupLabel = statusGroup === "open" ? "Open" : statusGroup === "in_progress" ? "In Progress" : "Completed";
                      const groupColor = statusGroup === "completed" ? "text-green-600" : statusGroup === "in_progress" ? "text-blue-600" : "text-muted-foreground";
                      return (
                        <div key={statusGroup}>
                          <div className="flex items-center gap-2 mb-2 px-1">
                            <div className={`h-2 w-2 rounded-full ${statusGroup === "completed" ? "bg-green-500" : statusGroup === "in_progress" ? "bg-blue-500" : "bg-gray-400"}`} />
                            <span className={`text-xs font-semibold uppercase tracking-wider ${groupColor}`}>{groupLabel} ({groupActions.length})</span>
                          </div>
                          <div className="rounded-md border mb-2 overflow-x-auto">
                            <Table>
                              <TableBody>
                                {groupActions.map(entry => renderActionRow(entry))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[40px]"></TableHead>
                        <TableHead className="w-[150px]">Function</TableHead>
                        <TableHead className="w-[130px]">Action</TableHead>
                        <TableHead className="w-[180px]">Assigned To</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead className="w-[90px]">Status</TableHead>
                        <TableHead className="w-[70px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {addingNew && renderAddNewRow()}
                      {(!accountActions || accountActions.length === 0) && !addingNew ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-6 text-sm text-muted-foreground/50">
                            No actions yet. Click "Add Action" or use the AI Assistant to create one.
                          </TableCell>
                        </TableRow>
                      ) : accountActions?.map(entry => renderActionRow(entry))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      </div>

      <Card>
        <CardHeader 
          className="cursor-pointer select-none" 
          onClick={() => setOppsExpanded(!oppsExpanded)}
          data-testid="toggle-opportunities-card"
        >
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Opportunities ({data.opportunities.length})</CardTitle>
              <CardDescription>All deals associated with this account</CardDescription>
            </div>
            {oppsExpanded ? <ChevronUp className="h-5 w-5 text-muted-foreground" /> : <ChevronDown className="h-5 w-5 text-muted-foreground" />}
          </div>
        </CardHeader>
        {oppsExpanded && (
          <CardContent>
            {data.opportunities.length === 0 ? (
              <p className="text-center py-8 text-sm text-muted-foreground/50">No opportunities found</p>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="text-right w-[110px]">iARR</TableHead>
                      <TableHead className="w-[110px]">Stage</TableHead>
                      <TableHead className="w-[110px]">Category</TableHead>
                      <TableHead className="w-[100px]">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.opportunities.map(opp => {
                      const isClosed = (opp.status || "").toLowerCase().includes("closed") || (opp.forecastCategory || "").toLowerCase().includes("closed");
                      return (
                        <TableRow key={opp.id} data-testid={`row-opp-${opp.id}`}>
                          <TableCell>
                            <div>
                              <p className="text-sm font-medium">{opp.name}</p>
                              <p className="text-xs text-muted-foreground">{opp.accountName}</p>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">{formatCurrency(opp.iArr)}</TableCell>
                          <TableCell><Badge variant="outline" className="text-xs">{opp.stage}</Badge></TableCell>
                          <TableCell>
                            <Badge variant={isClosed ? "default" : "secondary"} className="text-xs">{opp.forecastCategory}</Badge>
                          </TableCell>
                          <TableCell>
                            <span className={`text-xs font-medium ${isClosed ? "text-green-600" : "text-blue-600"}`}>{opp.status || "Open"}</span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        )}
      </Card>
      </>)}

      {dashTab === "sales-plan" && <AccountSalesPlanTab accountKey={accountKey} accountName={data.accountName} accountContext={{ totalArr: data.totalArr, pipelineSum: data.pipelineSum, closedWon: data.closedWon, territory: data.territory }} />}

      {dashTab === "swat-team" && <SwatTeamSection accountKey={accountKey} accountName={data.accountName} navigate={navigate} />}

      <Dialog open={!!selectedRun} onOpenChange={() => setSelectedRun(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              {selectedRun?.templateName}
            </DialogTitle>
            <DialogDescription>
              Generated for {selectedRun?.targetName} by {selectedRun?.createdByName} on {selectedRun?.createdAt ? new Date(selectedRun.createdAt).toLocaleString() : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="bg-muted/50 rounded-lg p-4">
              <pre className="whitespace-pre-wrap text-sm font-mono leading-relaxed">{selectedRun?.outputText}</pre>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => { if (selectedRun) handleCopyRun(selectedRun.outputText, selectedRun.id); }}
                data-testid="btn-copy-output"
              >
                {copiedRunId === selectedRun?.id ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                {copiedRunId === selectedRun?.id ? "Copied!" : "Copy to Clipboard"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

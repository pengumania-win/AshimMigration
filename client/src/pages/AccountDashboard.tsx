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
  { key: "exec1", label: "Exec 1", fullLabel: "Executive Sponsor 1", icon: Crown, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-200" },
  { key: "exec2", label: "Exec 2", fullLabel: "Executive Sponsor 2", icon: Shield, color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200" },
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
    marketing: "Marketing", exec1: "Exec 1", exec2: "Exec 2",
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

function AccountSalesPlanTab({ accountKey, accountName }: { accountKey: string; accountName: string }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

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
    mutationFn: async () => {
      await apiRequest("PUT", `/api/account-sales-plan/${encodeURIComponent(accountKey)}`, {
        accountName,
        thesisBullets: thesisBullets.filter(b => b.trim()),
        targetOutcome,
        valuePlays,
        risks: risks.filter(r => r.risk.trim() || r.mitigation.trim()),
        thirtyDayObjective,
      });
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
    mutationFn: async ({ salesPlayId, isRelevant }: { salesPlayId: number; isRelevant: boolean }) => {
      await apiRequest("POST", `/api/account-sales-play-selections/${encodeURIComponent(accountKey)}`, {
        salesPlayId,
        isRelevant,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/account-sales-play-selections", accountKey] });
    },
  });

  const selectedPlayIds = useMemo(() => {
    return new Set(playSelections.filter((s: any) => s.isRelevant).map((s: any) => s.salesPlayId));
  }, [playSelections]);

  if (planLoading || playsLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-bold tracking-tight">Account Sales Plan</h2>
        </div>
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
            <div className="space-y-3">
              {salesPlays.map((play: any) => (
                <label
                  key={play.id}
                  className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/30 transition-colors cursor-pointer"
                  data-testid={`label-sales-play-${play.id}`}
                >
                  <Checkbox
                    checked={selectedPlayIds.has(play.id)}
                    onCheckedChange={(checked) => {
                      togglePlayMutation.mutate({ salesPlayId: play.id, isRelevant: !!checked });
                    }}
                    data-testid={`checkbox-sales-play-${play.id}`}
                  />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium leading-tight">{play.name}</p>
                    {play.description && (
                      <p className="text-xs text-muted-foreground">{play.description}</p>
                    )}
                  </div>
                </label>
              ))}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground/50 mt-3">Sourced from Sales Plays library</p>
        </CardContent>
      </Card>
    </div>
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

  const [selectedRun, setSelectedRun] = useState<any>(null);
  const [copiedRunId, setCopiedRunId] = useState<number | null>(null);
  const [oppsExpanded, setOppsExpanded] = useState(false);

  const agentExecuteMutation = useMutation({
    mutationFn: async (templateId: number) => {
      const res = await apiRequest("POST", "/api/agent-actions/execute", {
        templateId,
        targetType: "account",
        targetKey: accountKey,
        targetName: data?.accountName || "",
        context: {
          accountName: data?.accountName || "",
          territory: data?.territory || "",
          geo: data?.geo || "",
          area: data?.area || "",
          arr: data?.totalArr ? `$${data.totalArr.toLocaleString()}` : "N/A",
          owners: data?.assignments?.map((a: any) => `${a.assignedPersonName || ""} (${a.functionType})`).filter(Boolean).join(", ") || "",
        },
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
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Closed Won", value: data.closedWon, icon: CheckCircle2, color: "text-green-600" },
          { label: "Committed", value: data.committed, icon: TrendingUp, color: "text-blue-600" },
          { label: "Probable", value: data.probable, icon: BarChart3, color: "text-purple-600" },
          { label: "Upside", value: data.upside, icon: TrendingUp, color: "text-amber-600" },
          { label: "Pipeline", value: data.pipelineSum, icon: DollarSign, color: "text-slate-600" },
          { label: "Math Forecast", value: data.mathForecast, icon: TrendingUp, color: "text-primary" },
        ].map(kpi => (
          <Card key={kpi.label}>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-1.5 mb-1">
                <kpi.icon className={`h-3.5 w-3.5 ${kpi.color}`} />
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{kpi.label}</p>
              </div>
              <p className="text-lg font-bold tabular-nums" data-testid={`text-kpi-${kpi.label.toLowerCase().replace(/\s/g, '-')}`}>
                {formatCurrency(kpi.value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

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
                    <div className="rounded-md border mb-2">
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
                          <div className="rounded-md border mb-2">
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
                <div className="rounded-md border">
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
              <div className="rounded-md border">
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

      {dashTab === "sales-plan" && <AccountSalesPlanTab accountKey={accountKey} accountName={data.accountName} />}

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

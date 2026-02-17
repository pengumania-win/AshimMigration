import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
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
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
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
            className="h-[320px] overflow-y-auto p-3 space-y-3 bg-muted/20"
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

function FunctionCard({ fn, assignment, accountKey, accountName, onSaved }: {
  fn: typeof FUNCTION_TYPES[0];
  assignment: FunctionalAssignment | undefined;
  accountKey: string;
  accountName: string;
  onSaved: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [action, setAction] = useState(assignment?.action || "");
  const [personName, setPersonName] = useState(assignment?.assignedPersonName || "");
  const [personEmail, setPersonEmail] = useState(assignment?.assignedPersonEmail || "");
  const [notes, setNotes] = useState(assignment?.notes || "");

  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/account-assignments", {
        accountKey,
        accountName,
        functionType: fn.key,
        action,
        assignedPersonName: personName,
        assignedPersonEmail: personEmail || null,
        notes: notes || null,
      });
    },
    onSuccess: () => {
      onSaved();
      setIsEditing(false);
    },
  });

  const startEdit = () => {
    setAction(assignment?.action || "");
    setPersonName(assignment?.assignedPersonName || "");
    setPersonEmail(assignment?.assignedPersonEmail || "");
    setNotes(assignment?.notes || "");
    setIsEditing(true);
  };

  const Icon = fn.icon;
  const hasData = assignment?.action && assignment.action !== "";

  return (
    <Card className={`transition-all hover:shadow-md ${isEditing ? "ring-2 ring-primary shadow-md" : hasData ? `${fn.border}` : "border-dashed"}`} data-testid={`dashboard-fn-card-${fn.key}`}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-md ${fn.bg}`}>
              <Icon className={`h-4 w-4 ${fn.color}`} />
            </div>
            <div>
              <CardTitle className="text-sm">{fn.fullLabel}</CardTitle>
            </div>
          </div>
          {!isEditing && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={startEdit} data-testid={`btn-edit-fn-${fn.key}`}>
              Edit
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <div className="space-y-3" data-testid={`edit-panel-fn-${fn.key}`}>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Action</label>
              <Select value={action || "__none__"} onValueChange={v => setAction(v === "__none__" ? "" : v)}>
                <SelectTrigger className="h-8 text-sm" data-testid={`select-dashboard-action-${fn.key}`}><SelectValue placeholder="Select action" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No Action</SelectItem>
                  {PRESET_ACTIONS.filter(a => a !== "No Action").map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Owner Name</label>
              <Input className="h-8 text-sm" placeholder="Enter name" value={personName} onChange={e => setPersonName(e.target.value)} data-testid={`input-dashboard-person-${fn.key}`} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Owner Email</label>
              <Input className="h-8 text-sm" placeholder="Enter email" value={personEmail} onChange={e => setPersonEmail(e.target.value)} data-testid={`input-dashboard-email-${fn.key}`} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Notes</label>
              <Textarea className="text-sm min-h-[60px] resize-none" placeholder="Add notes..." value={notes} onChange={e => setNotes(e.target.value)} rows={2} data-testid={`input-dashboard-notes-${fn.key}`} />
            </div>
            <div className="flex gap-2 pt-1">
              <Button size="sm" className="h-7 gap-1 text-xs" onClick={() => mutation.mutate()} disabled={mutation.isPending} data-testid={`btn-save-dashboard-fn-${fn.key}`}>
                {mutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                Save
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setIsEditing(false)} data-testid={`btn-cancel-dashboard-fn-${fn.key}`}>
                Cancel
              </Button>
            </div>
          </div>
        ) : hasData ? (
          <div className="space-y-2 cursor-pointer" onClick={startEdit}>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs" data-testid={`text-dashboard-action-${fn.key}`}>{assignment!.action}</Badge>
            </div>
            {assignment!.assignedPersonName && (
              <div>
                <p className="text-xs text-muted-foreground">Owner</p>
                <p className="text-sm font-medium" data-testid={`text-dashboard-person-${fn.key}`}>{assignment!.assignedPersonName}</p>
                {assignment!.assignedPersonEmail && (
                  <p className="text-xs text-muted-foreground">{assignment!.assignedPersonEmail}</p>
                )}
              </div>
            )}
            {assignment!.notes && (
              <div>
                <p className="text-xs text-muted-foreground">Notes</p>
                {assignment!.notes.length > 200 ? (
                  <details className="mt-1">
                    <summary className="text-xs text-primary cursor-pointer font-medium">View draft ({Math.ceil(assignment!.notes.length / 100)} lines)</summary>
                    <pre className="text-xs text-muted-foreground whitespace-pre-wrap mt-1 max-h-[300px] overflow-y-auto bg-muted/30 rounded p-2" data-testid={`text-dashboard-notes-${fn.key}`}>{assignment!.notes}</pre>
                  </details>
                ) : (
                  <p className="text-sm text-muted-foreground line-clamp-2" data-testid={`text-dashboard-notes-${fn.key}`}>{assignment!.notes}</p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-4 cursor-pointer" onClick={startEdit}>
            <p className="text-xs text-muted-foreground/50 italic">No assignment yet</p>
            <p className="text-[10px] text-muted-foreground/40 mt-1">Click to add</p>
          </div>
        )}
      </CardContent>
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

  const { data, isLoading } = useQuery<AccountDashboardData>({
    queryKey: ["/api/account-dashboard", accountKey],
    queryFn: async () => {
      const res = await fetch(`/api/account-dashboard/${encodeURIComponent(accountKey)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load account data");
      return res.json();
    },
    enabled: !!accountKey,
  });

  const { data: accountActions, isLoading: actionsLoading } = useQuery<AssignmentEntry[]>({
    queryKey: ["/api/account-assignments/account", accountKey],
    queryFn: async () => {
      const res = await fetch(`/api/account-assignments/account/${encodeURIComponent(accountKey)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load actions");
      return res.json();
    },
    enabled: !!accountKey,
  });

  const toggleActionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await apiRequest("PATCH", `/api/account-assignments/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/account-assignments/account", accountKey] });
      queryClient.invalidateQueries({ queryKey: ["/api/account-assignments/my-actions"] });
    },
  });

  const handleAssignmentSaved = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/account-dashboard", accountKey] });
    queryClient.invalidateQueries({ queryKey: ["/api/account-assignments"] });
    queryClient.invalidateQueries({ queryKey: ["/api/account-assignments/account", accountKey] });
    queryClient.invalidateQueries({ queryKey: ["/api/ruby/accounts"] });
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

      <Card data-testid="account-actions-card">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Actions</CardTitle>
              <CardDescription>Open and completed actions for this account</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {actionsLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : !accountActions || accountActions.length === 0 ? (
            <p className="text-center py-6 text-sm text-muted-foreground/50">No actions assigned for this account</p>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40px]"></TableHead>
                    <TableHead>Function</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="w-[90px]">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accountActions.map(entry => {
                    const isCompleted = entry.status === "completed";
                    const fnConfig = FUNCTION_TYPES.find(f => f.key === entry.functionType) || FUNCTION_TYPES[0];
                    const Icon = fnConfig.icon;
                    return (
                      <TableRow key={entry.id} className={isCompleted ? "opacity-50" : ""} data-testid={`row-account-action-${entry.id}`}>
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
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <AgentActionsPanel
        accountKey={accountKey}
        accountName={data.accountName}
        territory={data.territory}
        geo={data.geo}
        area={data.area}
        arr={data.totalArr}
        owners={data.assignments?.map((a: any) => `${a.assignedPersonName || ""} (${a.functionType})`).filter(Boolean).join(", ") || ""}
        onFunctionSaved={handleAssignmentSaved}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-primary/20" data-testid="assignment-chat-card">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="size-5 text-primary" />
                <div>
                  <CardTitle>AI Assistant</CardTitle>
                  <CardDescription>Populate functional owners using natural language</CardDescription>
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

          <Card>
            <CardHeader>
              <CardTitle>Opportunities ({data.opportunities.length})</CardTitle>
              <CardDescription>All deals associated with this account</CardDescription>
            </CardHeader>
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
          </Card>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Functional Owners</h3>
          {FUNCTION_TYPES.map(fn => (
            <FunctionCard
              key={fn.key}
              fn={fn}
              assignment={assignmentMap[fn.key]}
              accountKey={accountKey}
              accountName={data.accountName}
              onSaved={handleAssignmentSaved}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function AgentActionsPanel({
  accountKey, accountName, territory, geo, area, arr, owners, onFunctionSaved,
}: {
  accountKey: string;
  accountName: string;
  territory: string;
  geo: string;
  area: string;
  arr: number;
  owners: string;
  onFunctionSaved?: () => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedRun, setSelectedRun] = useState<any>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const { data: templates = [] } = useQuery<any[]>({
    queryKey: ["/api/agent-actions/templates"],
  });

  const { data: runs = [], isLoading: runsLoading } = useQuery<any[]>({
    queryKey: ["/api/agent-actions/runs", "account", accountKey],
    queryFn: async () => {
      const res = await fetch(`/api/agent-actions/runs?targetType=account&targetKey=${encodeURIComponent(accountKey)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load runs");
      return res.json();
    },
  });

  const executeMutation = useMutation({
    mutationFn: async (templateId: number) => {
      const res = await apiRequest("POST", "/api/agent-actions/execute", {
        templateId,
        targetType: "account",
        targetKey: accountKey,
        targetName: accountName,
        context: {
          accountName,
          territory: territory || "",
          geo: geo || "",
          area: area || "",
          arr: arr ? `$${arr.toLocaleString()}` : "N/A",
          owners: owners || "",
        },
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-actions/runs", "account", accountKey] });
      setSelectedRun(data);
      if (data.savedToFunction === "cs") {
        toast({ title: "Agent action completed", description: "Email draft saved to Customer Success card." });
        onFunctionSaved?.();
      } else {
        toast({ title: "Agent action completed", description: "Output is ready to view." });
      }
    },
    onError: (error: any) => {
      toast({ title: "Agent action failed", description: error.message || "Something went wrong", variant: "destructive" });
    },
  });

  const activeTemplates = templates.filter((t: any) => t.isActive);

  const handleCopy = (text: string, id: number) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatArr = (v: number) => v ? `$${(v / 1000).toFixed(0)}K` : "$0";

  return (
    <>
      <Card data-testid="agent-actions-panel">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              <div>
                <CardTitle className="text-base">AI Agent Actions</CardTitle>
                <CardDescription className="text-xs">Run AI-powered actions for this account</CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {activeTemplates.length === 0 ? (
            <p className="text-center py-4 text-sm text-muted-foreground/50">No agent actions configured. Add them in Admin Settings.</p>
          ) : (
            <div className="flex flex-wrap gap-2 mb-4">
              {activeTemplates.map((t: any) => (
                <Button
                  key={t.id}
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={executeMutation.isPending}
                  onClick={() => executeMutation.mutate(t.id)}
                  data-testid={`btn-run-agent-${t.id}`}
                >
                  {executeMutation.isPending && executeMutation.variables === t.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Bot className="h-3.5 w-3.5" />
                  )}
                  {t.name}
                </Button>
              ))}
            </div>
          )}

          {runsLoading ? (
            <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /></div>
          ) : runs.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Recent Runs</p>
              {runs.slice(0, 5).map((run: any) => (
                <div
                  key={run.id}
                  className="flex items-center justify-between p-2.5 rounded-md bg-muted/40 hover:bg-muted/70 cursor-pointer transition-colors"
                  onClick={() => setSelectedRun(run)}
                  data-testid={`row-agent-run-${run.id}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{run.templateName}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {run.createdByName} &middot; {new Date(run.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 shrink-0"
                    onClick={(e) => { e.stopPropagation(); handleCopy(run.outputText, run.id); }}
                    data-testid={`btn-copy-run-${run.id}`}
                  >
                    {copiedId === run.id ? <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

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
                onClick={() => { if (selectedRun) handleCopy(selectedRun.outputText, selectedRun.id); }}
                data-testid="btn-copy-output"
              >
                {copiedId === selectedRun?.id ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                {copiedId === selectedRun?.id ? "Copied!" : "Copy to Clipboard"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

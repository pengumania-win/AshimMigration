import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { apiRequest, authFetch } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox as CheckboxUI } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Rocket, Search, Check, X, Trash2, Pencil,
  Loader2, Zap, ChevronDown, ChevronUp,
  CheckCircle2, XCircle, Clock, BarChart3,
  MessageSquare, Megaphone, Users, Plus, Trophy, Target,
  UserPlus, User, Sparkles, Brain, AlertCircle,
  Building2, FileText, CalendarDays, DollarSign, TrendingUp,
  AlertTriangle, Eye, ArrowUpDown, ArrowUp, ArrowDown,
} from "lucide-react";
import { generateFiscalQuartersWithDates, formatCurrency, parseCloseDate } from "@shared/constants";

type SellMoreItem = {
  id: number;
  tenantId: number;
  agentRunId: number | null;
  templateId: number | null;
  templateName: string;
  campaignId: number | null;
  assignedToName: string | null;
  assignedToAe: string | null;
  recipientEmails: string | null;
  accountName: string;
  accountId: string;
  accountArr: number | null;
  accountAiPercent: number | null;
  accountAppTestPercent: number | null;
  messageSubject: string;
  messageBody: string;
  status: string;
  reviewedById: number | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  createdById: number;
  createdByName: string;
  createdAt: string;
};

type Campaign = {
  id: number;
  tenantId: number;
  command: string;
  parsedCriteria: string | null;
  status: string;
  itemCount: number;
  approvedCount: number;
  rejectedCount: number;
  assignees: string[] | null;
  gamify: boolean | null;
  createdById: number;
  createdByName: string;
  createdAt: string;
};

const fmtCurrency = (v: number) =>
  `$${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const fmtPct = (v: number | null) => v != null ? `${v.toFixed(2)}%` : "—";

const GAMIFY_METRICS = [
  { value: "actions_completed", label: "Actions Completed (#)" },
  { value: "closed_won_iarr", label: "Closed Won iARR ($)" },
  { value: "pipeline_created", label: "Pipeline Created ($)" },
  { value: "deals_closed", label: "Deals Closed (#)" },
  { value: "meetings_booked", label: "Meetings Booked (#)" },
];

const GAMIFY_BADGES = [
  { emoji: "🏆", name: "Champion" },
  { emoji: "🔥", name: "On Fire" },
  { emoji: "⭐", name: "Star Seller" },
  { emoji: "🚀", name: "Rocket" },
  { emoji: "💎", name: "Diamond" },
  { emoji: "🎯", name: "Sharpshooter" },
  { emoji: "👑", name: "King/Queen" },
  { emoji: "⚡", name: "Lightning" },
];

export default function SellMore() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [mainTab, setMainTab] = useState("actions");
  const [actionTab, setActionTab] = useState("pending_review");
  const [search, setSearch] = useState("");
  const [commandText, setCommandText] = useState("");
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [assigneeSearch, setAssigneeSearch] = useState("");
  const [showAssigneePanel, setShowAssigneePanel] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{ matchingAccounts: any[]; suggestedAssignees: any[]; summary: string; criteria: string } | null>(null);
  const [actionType, setActionType] = useState("sales_play");
  const [gamifyToggle, setGamifyToggle] = useState(false);
  const [expandedCampaigns, setExpandedCampaigns] = useState<Set<number>>(new Set());
  const [gamifyOpen, setGamifyOpen] = useState(false);
  const [statusByPersonView, setStatusByPersonView] = useState(false);
  const [actionTypeFilter, setActionTypeFilter] = useState("all");
  const [gamifyCampaignCommand, setGamifyCampaignCommand] = useState("");
  const [gamifyTitle, setGamifyTitle] = useState("");
  const [gamifyMetric, setGamifyMetric] = useState("actions_completed");
  const [gamifyTarget, setGamifyTarget] = useState("");
  const [gamifyEndDate, setGamifyEndDate] = useState("");
  const [gamifyBadge, setGamifyBadge] = useState("🏆");
  const [playsSearch, setPlaysSearch] = useState("");
  const [playDialogOpen, setPlayDialogOpen] = useState(false);
  const [editingPlay, setEditingPlay] = useState<any | null>(null);
  const [playName, setPlayName] = useState("");
  const [playDescription, setPlayDescription] = useState("");
  const [deletePlayId, setDeletePlayId] = useState<number | null>(null);

  const { data: items = [], isLoading } = useQuery<SellMoreItem[]>({
    queryKey: ["/api/sell-more/items"],
    staleTime: 30_000,
  });

  const { data: campaigns = [], isLoading: campaignsLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/sell-more/campaigns"],
    staleTime: 30_000,
  });

  const { data: accountsData } = useQuery<any>({
    queryKey: ["/api/ruby/accounts", { groupBy: "parent" }],
    staleTime: 60_000,
  });

  const { data: allUsers = [] } = useQuery<{ id: number; firstName: string; lastName: string; email: string }[]>({
    queryKey: ["/api/users/list"],
    staleTime: 60_000,
  });
  const { data: personaGroups = [] } = useQuery<{ personaId: number; personaName: string; users: { id: number; firstName: string; lastName: string; email: string }[] }[]>({
    queryKey: ["/api/users/by-persona"],
    staleTime: 60_000,
  });

  const filteredAssigneeOptions = useMemo(() => {
    const q = assigneeSearch.toLowerCase();
    return allUsers.filter(u => {
      const fullName = `${u.firstName} ${u.lastName}`.toLowerCase();
      if (!q) return true;
      return fullName.includes(q) || u.email.toLowerCase().includes(q);
    }).slice(0, 50);
  }, [allUsers, assigneeSearch]);

  const { data: plays = [], isLoading: playsLoading } = useQuery<any[]>({
    queryKey: ["/api/sales-plays"],
    staleTime: 30_000,
  });

  const createPlayMutation = useMutation({
    mutationFn: async (data: { name: string; description: string }) => {
      const res = await apiRequest("POST", "/api/sales-plays", data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sales-plays"] });
      toast({ title: "Play created" });
      setPlayDialogOpen(false);
      setPlayName("");
      setPlayDescription("");
    },
    onError: (e: any) => toast({ title: "Failed to create play", description: e.message, variant: "destructive" }),
  });

  const updatePlayMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { name: string; description: string } }) => {
      const res = await apiRequest("PUT", `/api/sales-plays/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sales-plays"] });
      toast({ title: "Play updated" });
      setPlayDialogOpen(false);
      setEditingPlay(null);
      setPlayName("");
      setPlayDescription("");
    },
    onError: (e: any) => toast({ title: "Failed to update play", description: e.message, variant: "destructive" }),
  });

  const deletePlayMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/sales-plays/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sales-plays"] });
      toast({ title: "Play deleted" });
      setDeletePlayId(null);
    },
    onError: (e: any) => toast({ title: "Failed to delete play", description: e.message, variant: "destructive" }),
  });

  const searchString = useSearch();
  const [, setLocation] = useLocation();
  const autoGenerateTriggered = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(searchString);
    if (params.get("generate") === "true" && !autoGenerateTriggered.current && accountsData) {
      autoGenerateTriggered.current = true;
      setLocation("/app/mgr-workspace", { replace: true });
      setMainTab("campaigns");
    }
  }, [searchString, accountsData]);

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return apiRequest("PATCH", `/api/sell-more/items/${id}/review`, { status });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sell-more/items"] });
      qc.invalidateQueries({ queryKey: ["/api/sell-more/campaigns"] });
      toast({ title: "Review saved" });
    },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/sell-more/items/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sell-more/items"] });
      qc.invalidateQueries({ queryKey: ["/api/sell-more/campaigns"] });
      toast({ title: "Item deleted" });
    },
  });

  const campaignMutation = useMutation({
    mutationFn: async ({ command, assignees, gamify, actionType }: { command: string; assignees: string[]; gamify: boolean; actionType: string }) => {
      const res = await apiRequest("POST", "/api/sell-more/campaigns", {
        command,
        assignees,
        gamify,
        actionType,
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      qc.invalidateQueries({ queryKey: ["/api/sell-more/items"] });
      qc.invalidateQueries({ queryKey: ["/api/sell-more/campaigns"] });
      const savedCommand = commandText.trim();
      const wasGamified = gamifyToggle;
      setCommandText("");
      setSelectedAssignees([]);
      setAssigneeSearch("");
      setGamifyToggle(false);
      setAiAnalysis(null);
      setShowAssigneePanel(false);
      if (data.items?.length > 0) {
        toast({
          title: "Call to Action created",
          description: `Created ${data.items.length} action items${data.campaign?.assignees?.length ? ` assigned to ${data.campaign.assignees.length} people` : ""}`,
        });
        if (wasGamified) {
          setGamifyCampaignCommand(savedCommand);
          const shortTitle = savedCommand.length > 60 ? savedCommand.slice(0, 60) + "..." : savedCommand;
          setGamifyTitle(shortTitle);
          setGamifyTarget(String(data.items.length));
          const twoWeeks = new Date();
          twoWeeks.setDate(twoWeeks.getDate() + 14);
          setGamifyEndDate(twoWeeks.toISOString().split("T")[0]);
          setGamifyMetric("actions_completed");
          setGamifyBadge("🏆");
          setGamifyOpen(true);
        }
      } else {
        toast({
          title: "Campaign created",
          description: data.message || "No matching accounts found for this command.",
        });
      }
    },
    onError: (e: any) => toast({ title: "Campaign failed", description: e.message, variant: "destructive" }),
  });

  const itemsByCampaign = useMemo(() => {
    const map = new Map<number, SellMoreItem[]>();
    for (const item of items) {
      if (item.campaignId != null) {
        const list = map.get(item.campaignId) || [];
        list.push(item);
        map.set(item.campaignId, list);
      }
    }
    return map;
  }, [items]);

  const toggleCampaignExpand = (id: number) => {
    setExpandedCampaigns(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const pending = useMemo(() => items.filter(i => i.status === "pending_review"), [items]);
  const approved = useMemo(() => items.filter(i => i.status === "approved"), [items]);
  const rejected = useMemo(() => items.filter(i => i.status === "rejected"), [items]);

  const tabItems = useMemo(() => {
    let list = actionTab === "pending_review" ? pending : actionTab === "approved" ? approved : rejected;
    if (actionTypeFilter !== "all") {
      list = list.filter(i => (i as any).actionType === actionTypeFilter);
    }
    if (!search) return list;
    const s = search.toLowerCase();
    return list.filter(i =>
      i.accountName.toLowerCase().includes(s) ||
      i.messageSubject.toLowerCase().includes(s) ||
      (i.assignedToAe || "").toLowerCase().includes(s)
    );
  }, [actionTab, pending, approved, rejected, search, actionTypeFilter]);


  const gamifyMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/challenges", data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/challenges"] });
      toast({ title: "Challenge created!", description: "Your team can now compete on the leaderboard." });
      setGamifyOpen(false);
    },
    onError: (e: any) => toast({ title: "Failed to create challenge", description: e.message, variant: "destructive" }),
  });

  const aiAnalyzeMutation = useMutation({
    mutationFn: async (command: string) => {
      const res = await apiRequest("POST", "/api/sell-more/ai-analyze", { command });
      return res.json();
    },
    onSuccess: (data: any) => {
      setAiAnalysis(data);
      const validEmails = (data.suggestedAssignees || [])
        .filter((a: any) => a.email && a.email.length > 0)
        .map((a: any) => a.email);
      if (validEmails.length > 0) {
        setSelectedAssignees(prev => {
          const existing = new Set(prev);
          const newOnes = validEmails.filter((e: string) => !existing.has(e));
          return [...prev, ...newOnes];
        });
      }
      toast({
        title: "AI Analysis Complete",
        description: data.summary || `Found ${data.matchingAccounts?.length || 0} matching accounts`,
      });
    },
    onError: (e: any) => toast({ title: "AI analysis failed", description: e.message, variant: "destructive" }),
  });

  const handleAiAnalyze = () => {
    if (!commandText.trim()) return;
    setAiAnalysis(null);
    aiAnalyzeMutation.mutate(commandText.trim());
  };

  const handleSubmitCommand = () => {
    if (!commandText.trim()) return;
    campaignMutation.mutate({
      command: commandText.trim(),
      assignees: selectedAssignees,
      gamify: gamifyToggle,
      actionType,
    });
  };

  const handleCreateChallenge = () => {
    if (!gamifyTitle || !gamifyTarget || !gamifyEndDate) return;
    const today = new Date().toISOString().split("T")[0];
    gamifyMutation.mutate({
      title: gamifyTitle,
      description: gamifyCampaignCommand,
      metric: gamifyMetric,
      metricLabel: GAMIFY_METRICS.find(m => m.value === gamifyMetric)?.label || gamifyMetric,
      targetValue: gamifyTarget,
      challengeType: "individual",
      startDate: today,
      endDate: gamifyEndDate,
      badgeEmoji: gamifyBadge,
      badgeName: GAMIFY_BADGES.find(b => b.emoji === gamifyBadge)?.name || "Champion",
    });
  };

  const ACTION_TYPE_LABELS: Record<string, string> = { sales_play: "Sales Play", ops_and_data: "Ops and Data", education: "Education", feedback: "Feedback" };
  const ACTION_TYPE_COLORS: Record<string, string> = {
    sales_play: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
    ops_and_data: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    education: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300",
    feedback: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  };
  const actionTypeBadge = (type: string) => (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${ACTION_TYPE_COLORS[type] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>
      {ACTION_TYPE_LABELS[type] || type}
    </span>
  );

  const statusBadge = (status: string) => {
    const variants: Record<string, string> = {
      pending_review: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
      approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
      rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    };
    const labels: Record<string, string> = { pending_review: "Pending", approved: "Approved", rejected: "Rejected" };
    const icons: Record<string, any> = {
      pending_review: <Clock className="h-3 w-3" />,
      approved: <CheckCircle2 className="h-3 w-3" />,
      rejected: <XCircle className="h-3 w-3" />,
    };
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${variants[status] || ""}`}>
        {icons[status]}
        {labels[status] || status}
      </span>
    );
  };

  return (
    <div className="space-y-6 p-6" data-testid="sell-more-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[Outfit] tracking-tight">Mgr Workspace</h1>
          <p className="text-sm text-muted-foreground mt-1">
            AI-powered calls to action, campaigns, plays, and team challenges.
          </p>
        </div>
      </div>

      <Tabs value={mainTab} onValueChange={setMainTab}>
        <TabsList className="flex-wrap h-auto gap-0.5">
          <TabsTrigger value="campaigns" className="gap-1.5" data-testid="tab-campaigns">
            <Megaphone className="h-3.5 w-3.5" />
            Call to Action
          </TabsTrigger>
          <TabsTrigger value="actions" className="gap-1.5" data-testid="tab-actions">
            <Target className="h-3.5 w-3.5" />
            Actions History
          </TabsTrigger>
          <TabsTrigger value="territory-accounts" className="gap-1.5" data-testid="tab-territory-accounts">
            <Building2 className="h-3.5 w-3.5" />
            Accounts
          </TabsTrigger>
          <TabsTrigger value="territory-deals" className="gap-1.5" data-testid="tab-territory-deals">
            <FileText className="h-3.5 w-3.5" />
            Deals
          </TabsTrigger>
          <TabsTrigger value="territory-forecast" className="gap-1.5" data-testid="tab-territory-forecast">
            <CalendarDays className="h-3.5 w-3.5" />
            Forecast & Calendar
          </TabsTrigger>
          <TabsTrigger value="ae-view" className="gap-1.5" data-testid="tab-ae-view">
            <Eye className="h-3.5 w-3.5" />
            AE View
          </TabsTrigger>
          <TabsTrigger value="rvp-view" className="gap-1.5" data-testid="tab-rvp-view">
            <Users className="h-3.5 w-3.5" />
            RVP View
          </TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="mt-4 space-y-4">
          <Card className="border-indigo-200/60 dark:border-indigo-800/30">
            <CardContent className="pt-5 pb-4 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <MessageSquare className="h-4 w-4 text-indigo-600" />
                <span className="text-sm font-semibold">New Call to Action</span>
              </div>
              <div className="flex gap-3">
                <div className="shrink-0 w-[130px] space-y-2.5 pt-0.5">
                  <div>
                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1 block">Type</label>
                    <select
                      value={actionType}
                      onChange={e => setActionType(e.target.value)}
                      className="h-8 w-full text-[12px] rounded-md border border-input bg-background px-2 pr-5"
                      data-testid="select-action-type"
                    >
                      <option value="sales_play">Sales Play</option>
                      <option value="ops_and_data">Ops and Data</option>
                      <option value="education">Education</option>
                      <option value="feedback">Feedback</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-1.5 cursor-pointer" data-testid="toggle-gamify">
                    <CheckboxUI
                      checked={gamifyToggle}
                      onCheckedChange={(checked) => setGamifyToggle(!!checked)}
                    />
                    <span className="text-[12px] flex items-center gap-1">
                      <Trophy className="h-3 w-3 text-amber-500" />
                      Gamify
                    </span>
                  </label>
                </div>
                <Textarea
                  value={commandText}
                  onChange={e => setCommandText(e.target.value)}
                  placeholder='Example: "Apply price increase for all accounts under $2000 ARR" or "Schedule QBRs for accounts with no AI adoption"'
                  className="min-h-[72px] text-sm flex-1"
                  data-testid="input-campaign-command"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Users className="h-3 w-3" />
                    Send to by Persona {selectedAssignees.length > 0 && <Badge variant="secondary" className="text-[10px] px-1.5 py-0 ml-1">{selectedAssignees.length}</Badge>}
                  </label>
                  {selectedAssignees.length > 0 && (
                    <button className="text-[11px] text-red-500 hover:text-red-700" onClick={() => setSelectedAssignees([])} data-testid="btn-clear-assignees">
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => {
                      const allEmails = allUsers.map(u => u.email);
                      setSelectedAssignees(allEmails);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                      allUsers.length > 0 && selectedAssignees.length === allUsers.length
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                    }`}
                    data-testid="btn-persona-select-all"
                  >
                    Select All
                  </button>
                  {personaGroups.map(pg => {
                    const pgEmails = pg.users.map((u: any) => u.email);
                    const allSelected = pgEmails.length > 0 && pgEmails.every((e: string) => selectedAssignees.includes(e));
                    const someSelected = pgEmails.some((e: string) => selectedAssignees.includes(e));
                    return (
                      <button
                        key={pg.personaId}
                        onClick={() => {
                          if (allSelected) {
                            setSelectedAssignees(prev => prev.filter(e => !pgEmails.includes(e)));
                          } else {
                            setSelectedAssignees(prev => {
                              const existing = new Set(prev);
                              const newOnes = pgEmails.filter((e: string) => !existing.has(e));
                              return [...prev, ...newOnes];
                            });
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          allSelected
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : someSelected
                              ? "bg-indigo-100 text-indigo-700 border-indigo-300 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-700"
                              : "border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                        }`}
                        data-testid={`btn-persona-${pg.personaId}`}
                      >
                        {pg.personaName} ({pg.users.length})
                      </button>
                    );
                  })}
                </div>
                {selectedAssignees.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selectedAssignees.map(email => {
                      const u = allUsers.find(u => u.email === email);
                      const label = u ? `${u.firstName} ${u.lastName}` : email;
                      return (
                        <span key={email} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300" data-testid={`assignee-badge-${email}`}>
                          <User className="h-2.5 w-2.5" />
                          {label}
                          <button onClick={() => setSelectedAssignees(prev => prev.filter(e => e !== email))} className="ml-0.5 hover:text-red-500">
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <UserPlus className="h-3 w-3" />
                    Or Assign Individually
                  </label>
                  <button className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-0.5" onClick={() => setShowAssigneePanel(!showAssigneePanel)} data-testid="btn-toggle-assignee-panel">
                    {showAssigneePanel ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    {showAssigneePanel ? "Hide" : "Select people"}
                  </button>
                </div>
                {showAssigneePanel && (
                  <div className="border rounded-lg p-2 space-y-2 bg-muted/20" data-testid="assignee-panel">
                    <Input
                      value={assigneeSearch}
                      onChange={e => setAssigneeSearch(e.target.value)}
                      placeholder="Filter people by name or email..."
                      className="h-8 text-sm"
                      data-testid="input-assignee-search"
                    />
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] text-muted-foreground">{filteredAssigneeOptions.length} people</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-5 text-[10px] px-2"
                        onClick={() => {
                          const allEmails = filteredAssigneeOptions.map(u => u.email);
                          setSelectedAssignees(prev => {
                            const existing = new Set(prev);
                            const newOnes = allEmails.filter(e => !existing.has(e));
                            return [...prev, ...newOnes];
                          });
                        }}
                        data-testid="btn-select-all"
                      >
                        Select all visible
                      </Button>
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      {filteredAssigneeOptions.map(u => {
                        const isSelected = selectedAssignees.includes(u.email);
                        return (
                          <button
                            key={u.id}
                            className={`w-full text-left px-2 py-1.5 text-sm rounded flex items-center gap-2 transition-colors ${isSelected ? 'bg-indigo-100 dark:bg-indigo-900/30' : 'hover:bg-accent'}`}
                            onClick={() => {
                              setSelectedAssignees(prev =>
                                isSelected ? prev.filter(e => e !== u.email) : [...prev, u.email]
                              );
                            }}
                            data-testid={`assignee-option-${u.id}`}
                          >
                            <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-gray-300 dark:border-gray-600'}`}>
                              {isSelected && <Check className="h-3 w-3" />}
                            </div>
                            <span className="font-medium">{u.firstName} {u.lastName}</span>
                            <span className="text-muted-foreground text-xs truncate ml-auto">{u.email}</span>
                          </button>
                        );
                      })}
                      {filteredAssigneeOptions.length === 0 && (
                        <p className="text-xs text-muted-foreground text-center py-3">No matching people found</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed pt-2.5 space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleAiAnalyze}
                    disabled={!commandText.trim() || aiAnalyzeMutation.isPending}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border border-purple-300/60 text-purple-600 hover:bg-purple-50 dark:border-purple-700/40 dark:text-purple-400 dark:hover:bg-purple-900/20 disabled:opacity-40 transition-colors"
                    data-testid="btn-ai-analyze"
                  >
                    {aiAnalyzeMutation.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Brain className="h-3 w-3" />
                    )}
                    {aiAnalyzeMutation.isPending ? "Analyzing..." : "AI Identify & Assign"}
                  </button>
                  <span className="text-[11px] text-muted-foreground/70">
                    Optional — AI finds matching accounts and suggests owners
                  </span>
                </div>

                {aiAnalysis && (
                  <div className="rounded-lg border border-purple-200 dark:border-purple-800/40 bg-purple-50/50 dark:bg-purple-950/20 p-3 space-y-2" data-testid="ai-analysis-results">
                    <div className="flex items-start gap-2">
                      <Sparkles className="h-4 w-4 text-purple-600 mt-0.5 shrink-0" />
                      <div className="space-y-1 flex-1">
                        <p className="text-sm font-medium text-purple-800 dark:text-purple-200">{aiAnalysis.summary}</p>
                        <p className="text-xs text-purple-600 dark:text-purple-400">{aiAnalysis.criteria}</p>
                      </div>
                      <button onClick={() => setAiAnalysis(null)} className="text-muted-foreground hover:text-foreground">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {aiAnalysis.matchingAccounts?.length > 0 && (
                      <div className="mt-2">
                        <p className="text-xs font-medium text-muted-foreground mb-1">Matching Accounts ({aiAnalysis.matchingAccounts.length})</p>
                        <div className="max-h-32 overflow-y-auto space-y-1">
                          {aiAnalysis.matchingAccounts.map((acc: any, i: number) => (
                            <div key={i} className="flex items-center gap-2 text-xs px-2 py-1 rounded bg-white/60 dark:bg-gray-900/40">
                              <span className="font-medium truncate flex-1">{acc.name}</span>
                              <span className="text-muted-foreground">{acc.ae || "No AE"}</span>
                              {acc.arr != null && <span className="tabular-nums text-muted-foreground">${Number(acc.arr).toLocaleString()}</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {aiAnalysis.suggestedAssignees?.length > 0 && (
                      <div className="mt-2">
                        <p className="text-xs font-medium text-muted-foreground mb-1">Auto-assigned ({aiAnalysis.suggestedAssignees.filter((a: any) => a.email).length} matched to users)</p>
                        <div className="flex flex-wrap gap-1">
                          {aiAnalysis.suggestedAssignees.map((a: any, i: number) => (
                            <span key={i} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${a.email ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'}`}>
                              <User className="h-3 w-3" />
                              {a.name}
                              {!a.email && <AlertCircle className="h-3 w-3" />}
                              <span className="text-[10px] opacity-70">({a.matchedAccounts?.length || 0})</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end pt-1">
                <Button
                  onClick={handleSubmitCommand}
                  disabled={!commandText.trim() || campaignMutation.isPending}
                  className="gap-2 bg-indigo-600 hover:bg-indigo-700"
                  size="sm"
                  data-testid="btn-submit-command"
                >
                  {campaignMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Rocket className="h-3.5 w-3.5" />
                  )}
                  {campaignMutation.isPending ? "Processing..." : "Create & Assign"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Action History</h3>
            {campaignsLoading ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                <Loader2 className="h-5 w-5 animate-spin" /> Loading...
              </div>
            ) : campaigns.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Megaphone className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">No campaigns yet.</p>
                  <p className="text-sm text-muted-foreground/70 mt-1">Type a command above to create your first campaign.</p>
                </CardContent>
              </Card>
            ) : (
              [...campaigns].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(c => {
                const pendingCount = c.itemCount - c.approvedCount - c.rejectedCount;
                const approvalRate = c.itemCount > 0 ? Math.round((c.approvedCount / c.itemCount) * 100) : 0;
                return (
                  <Card key={c.id} className="hover:shadow-sm transition-shadow" data-testid={`campaign-card-${c.id}`}>
                    <CardContent className="py-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <Megaphone className="h-4 w-4 text-indigo-500 shrink-0" />
                            <span className="text-xs text-muted-foreground">
                              {new Date(c.createdAt).toLocaleDateString()} by {c.createdByName}
                            </span>
                            {(c as any).actionType && actionTypeBadge((c as any).actionType)}
                            {c.gamify && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                                <Trophy className="h-3 w-3" /> Gamified
                              </span>
                            )}
                            {c.assignees && c.assignees.length > 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                                <Users className="h-3 w-3" /> {c.assignees.length} assigned
                              </span>
                            )}
                          </div>
                          <p
                            className="text-sm font-medium mb-3 leading-relaxed cursor-pointer hover:text-indigo-600 transition-colors"
                            onClick={() => setLocation(`/app/mgr-workspace/campaign/${c.id}`)}
                            data-testid={`link-campaign-detail-${c.id}`}
                          >{c.command}</p>
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-6 text-xs">
                              <span className="flex items-center gap-1.5">
                                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                                <span className="font-medium">{c.itemCount}</span> items
                              </span>
                              <span className="flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                <span className="font-medium">{c.approvedCount}</span> approved
                              </span>
                              <span className="flex items-center gap-1.5">
                                <XCircle className="h-3.5 w-3.5 text-red-500" />
                                <span className="font-medium">{c.rejectedCount}</span> rejected
                              </span>
                              <span className="flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5 text-amber-500" />
                                <span className="font-medium">{pendingCount}</span> pending
                              </span>
                            </div>
                            {c.itemCount > 0 && (
                              <div className="flex items-center gap-2">
                                <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 rounded-full transition-all"
                                    style={{ width: `${approvalRate}%` }}
                                  />
                                </div>
                                <span className="text-xs font-medium text-muted-foreground">{approvalRate}%</span>
                              </div>
                            )}
                          </div>
                        </div>
                        {c.itemCount > 0 && (
                          <Button variant="ghost" size="sm" onClick={() => toggleCampaignExpand(c.id)} className="h-8 px-2 shrink-0" data-testid={`btn-expand-campaign-${c.id}`}>
                            {expandedCampaigns.has(c.id) ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </Button>
                        )}
                      </div>

                      {expandedCampaigns.has(c.id) && (itemsByCampaign.get(c.id) || []).length > 0 && (
                        <div className="mt-4 border-t pt-3">
                          <div className="rounded-lg border overflow-hidden">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="bg-muted/50 text-xs text-muted-foreground">
                                  <th className="text-left px-3 py-2 font-medium">Account</th>
                                  <th className="text-left px-3 py-2 font-medium">Assigned To</th>
                                  <th className="text-right px-3 py-2 font-medium">ARR</th>
                                  <th className="text-center px-3 py-2 font-medium">Status</th>
                                  <th className="text-center px-3 py-2 font-medium w-20">Actions</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y">
                                {(itemsByCampaign.get(c.id) || []).map(item => (
                                  <tr key={item.id} className="hover:bg-muted/20 transition-colors" data-testid={`campaign-item-${item.id}`}>
                                    <td className="px-3 py-2.5 font-medium truncate max-w-[200px]">{item.accountName}</td>
                                    <td className="px-3 py-2.5 text-muted-foreground">{item.assignedToAe || "Unassigned"}</td>
                                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{item.accountArr != null && item.accountArr > 0 ? fmtCurrency(item.accountArr) : "—"}</td>
                                    <td className="px-3 py-2.5 text-center">{statusBadge(item.status)}</td>
                                    <td className="px-3 py-2 text-center">
                                      <div className="flex items-center justify-center gap-0.5">
                                        {item.status === "pending_review" && (
                                          <>
                                            <Button variant="ghost" size="sm" onClick={() => reviewMutation.mutate({ id: item.id, status: "approved" })} className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" disabled={reviewMutation.isPending} data-testid={`btn-approve-ci-${item.id}`}>
                                              <Check className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button variant="ghost" size="sm" onClick={() => reviewMutation.mutate({ id: item.id, status: "rejected" })} className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50" disabled={reviewMutation.isPending} data-testid={`btn-reject-ci-${item.id}`}>
                                              <X className="h-3.5 w-3.5" />
                                            </Button>
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>

        <TabsContent value="actions" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2">
              <Button
                variant={statusByPersonView ? "outline" : "default"}
                size="sm"
                onClick={() => setStatusByPersonView(false)}
                className="gap-1.5 h-8"
                data-testid="btn-list-view"
              >
                <Target className="h-3.5 w-3.5" />
                List View
              </Button>
              <Button
                variant={statusByPersonView ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusByPersonView(true)}
                className="gap-1.5 h-8"
                data-testid="btn-person-view"
              >
                <Users className="h-3.5 w-3.5" />
                By Person
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={actionTypeFilter}
                onChange={e => setActionTypeFilter(e.target.value)}
                className="h-9 text-sm rounded-md border border-input bg-background px-2 pr-6"
                data-testid="select-type-filter"
              >
                <option value="all">All Types</option>
                <option value="sales_play">Sales Play</option>
                <option value="ops_and_data">Ops and Data</option>
                <option value="education">Education</option>
                <option value="feedback">Feedback</option>
              </select>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  className="h-9 w-[240px] pl-8 text-sm"
                  placeholder="Search account, AE, or subject..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  data-testid="input-search-sellmore"
                />
              </div>
            </div>
          </div>

          {statusByPersonView ? (() => {
            const byPerson = new Map<string, { pending: number; approved: number; rejected: number; total: number; items: SellMoreItem[] }>();
            for (const item of items) {
              const person = item.assignedToAe || item.assignedToName || "Unassigned";
              if (!byPerson.has(person)) byPerson.set(person, { pending: 0, approved: 0, rejected: 0, total: 0, items: [] });
              const entry = byPerson.get(person)!;
              entry.total++;
              entry.items.push(item);
              if (item.status === "pending_review") entry.pending++;
              else if (item.status === "approved") entry.approved++;
              else if (item.status === "rejected") entry.rejected++;
            }
            const filtered = search
              ? Array.from(byPerson.entries()).filter(([name]) => name.toLowerCase().includes(search.toLowerCase()))
              : Array.from(byPerson.entries());
            return filtered.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Users className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">No assignees found.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {filtered.sort((a, b) => b[1].total - a[1].total).map(([person, stats]) => (
                  <Card key={person} className="hover:shadow-sm transition-shadow" data-testid={`person-card-${person}`}>
                    <CardContent className="py-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-full bg-indigo-100 dark:bg-indigo-900/30">
                            <User className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                          </div>
                          <div>
                            <p className="font-medium text-sm">{person}</p>
                            <p className="text-xs text-muted-foreground">{stats.total} actions</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-amber-500" />
                            <span className="font-medium">{stats.pending}</span> pending
                          </span>
                          <span className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            <span className="font-medium">{stats.approved}</span> approved
                          </span>
                          <span className="flex items-center gap-1.5">
                            <XCircle className="h-3.5 w-3.5 text-red-500" />
                            <span className="font-medium">{stats.rejected}</span> rejected
                          </span>
                          {stats.total > 0 && (
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.round((stats.approved / stats.total) * 100)}%` }} />
                              </div>
                              <span className="font-medium text-muted-foreground">{Math.round((stats.approved / stats.total) * 100)}%</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            );
          })() : (
          <Tabs value={actionTab} onValueChange={setActionTab}>
            <div className="flex items-center gap-4">
              <TabsList>
                <TabsTrigger value="pending_review" className="gap-1.5" data-testid="tab-pending">
                  <Clock className="h-3.5 w-3.5" />
                  Pending ({pending.length})
                </TabsTrigger>
                <TabsTrigger value="approved" className="gap-1.5" data-testid="tab-approved">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approved ({approved.length})
                </TabsTrigger>
                <TabsTrigger value="rejected" className="gap-1.5" data-testid="tab-rejected">
                  <XCircle className="h-3.5 w-3.5" />
                  Rejected ({rejected.length})
                </TabsTrigger>
              </TabsList>
            </div>

            {["pending_review", "approved", "rejected"].map(tab => (
              <TabsContent key={tab} value={tab} className="mt-4 space-y-3">
                {isLoading ? (
                  <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" /> Loading...
                  </div>
                ) : tabItems.length === 0 ? (
                  <Card>
                    <CardContent className="py-16 text-center">
                      <div className="flex flex-col items-center gap-3">
                        {tab === "pending_review" ? (
                          <>
                            <Rocket className="h-12 w-12 text-muted-foreground/30" />
                            <p className="text-muted-foreground">No pending actions.</p>
                            <p className="text-sm text-muted-foreground/70">Go to Call to Action to create one.</p>
                          </>
                        ) : (
                          <>
                            <Target className="h-12 w-12 text-muted-foreground/30" />
                            <p className="text-muted-foreground">No {tab === "approved" ? "approved" : "rejected"} actions yet.</p>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="rounded-lg border overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-muted/50 text-xs text-muted-foreground">
                          <th className="text-left px-3 py-2 font-medium">Account</th>
                          <th className="text-left px-3 py-2 font-medium">Action</th>
                          <th className="text-left px-3 py-2 font-medium">Type</th>
                          <th className="text-left px-3 py-2 font-medium">Assigned To</th>
                          <th className="text-right px-3 py-2 font-medium">ARR</th>
                          <th className="text-center px-3 py-2 font-medium">Status</th>
                          <th className="text-center px-3 py-2 font-medium w-24">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {tabItems.map(item => (
                          <tr key={item.id} className="hover:bg-muted/20 transition-colors" data-testid={`sellmore-card-${item.id}`}>
                            <td className="px-3 py-2.5 font-medium truncate max-w-[180px]">{item.accountName}</td>
                            <td className="px-3 py-2.5 text-muted-foreground truncate max-w-[200px]">{item.messageSubject}</td>
                            <td className="px-3 py-2.5">{actionTypeBadge((item as any).actionType || "general")}</td>
                            <td className="px-3 py-2.5 text-muted-foreground">{item.assignedToAe || "Unassigned"}</td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">{item.accountArr != null && item.accountArr > 0 ? fmtCurrency(item.accountArr) : "—"}</td>
                            <td className="px-3 py-2.5 text-center">{statusBadge(item.status)}</td>
                            <td className="px-3 py-2 text-center">
                              <div className="flex items-center justify-center gap-0.5">
                                {item.status === "pending_review" && (
                                  <>
                                    <Button variant="ghost" size="sm" onClick={() => reviewMutation.mutate({ id: item.id, status: "approved" })} className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" disabled={reviewMutation.isPending} data-testid={`btn-approve-${item.id}`}>
                                      <Check className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={() => reviewMutation.mutate({ id: item.id, status: "rejected" })} className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50" disabled={reviewMutation.isPending} data-testid={`btn-reject-${item.id}`}>
                                      <X className="h-3.5 w-3.5" />
                                    </Button>
                                  </>
                                )}
                                <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(item.id)} className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600" data-testid={`btn-delete-${item.id}`}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
          )}
        </TabsContent>


        <TabsContent value="territory-accounts" className="mt-4">
          <TerritoryAccountsTab />
        </TabsContent>

        <TabsContent value="territory-deals" className="mt-4">
          <TerritoryDealsTab />
        </TabsContent>

        <TabsContent value="territory-forecast" className="mt-4">
          <TerritoryForecastTab />
        </TabsContent>

        <TabsContent value="ae-view" className="mt-4">
          <AEViewTab />
        </TabsContent>
        <TabsContent value="rvp-view" className="mt-4">
          <RVPViewTab />
        </TabsContent>
      </Tabs>

      <Dialog open={playDialogOpen} onOpenChange={open => { if (!open) { setPlayDialogOpen(false); setEditingPlay(null); setPlayName(""); setPlayDescription(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-indigo-600" />
              {editingPlay ? "Edit Play" : "New Play"}
            </DialogTitle>
            <DialogDescription>
              {editingPlay ? "Update the details of this sales play." : "Create a new sales play for your team."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Name</label>
              <Input
                value={playName}
                onChange={e => setPlayName(e.target.value)}
                placeholder="e.g. Cross-Sell Premium Tier"
                data-testid="input-play-name"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Description</label>
              <Textarea
                value={playDescription}
                onChange={e => setPlayDescription(e.target.value)}
                placeholder="Describe the objective and approach for this play..."
                className="min-h-[80px]"
                data-testid="input-play-description"
              />
            </div>
          </div>
          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" onClick={() => { setPlayDialogOpen(false); setEditingPlay(null); setPlayName(""); setPlayDescription(""); }} data-testid="btn-cancel-play">
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!playName.trim()) return;
                if (editingPlay) {
                  updatePlayMutation.mutate({ id: editingPlay.id, data: { name: playName.trim(), description: playDescription.trim() } });
                } else {
                  createPlayMutation.mutate({ name: playName.trim(), description: playDescription.trim() });
                }
              }}
              disabled={!playName.trim() || createPlayMutation.isPending || updatePlayMutation.isPending}
              className="gap-1.5 bg-indigo-600 hover:bg-indigo-700"
              data-testid="btn-save-play"
            >
              {(createPlayMutation.isPending || updatePlayMutation.isPending) ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              {editingPlay ? "Update Play" : "Create Play"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deletePlayId !== null} onOpenChange={open => { if (!open) setDeletePlayId(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Play</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this sales play? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" onClick={() => setDeletePlayId(null)} data-testid="btn-cancel-delete-play">
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => { if (deletePlayId !== null) deletePlayMutation.mutate(deletePlayId); }}
              disabled={deletePlayMutation.isPending}
              className="gap-1.5"
              data-testid="btn-confirm-delete-play"
            >
              {deletePlayMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={gamifyOpen} onOpenChange={setGamifyOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              Gamify This Campaign?
            </DialogTitle>
          </DialogHeader>
          <DialogDescription>
            Turn this campaign into a challenge so your team can compete, track progress, and earn badges on the leaderboard.
          </DialogDescription>
          <div className="space-y-4 mt-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Challenge Title</label>
              <Input value={gamifyTitle} onChange={e => setGamifyTitle(e.target.value)} placeholder="e.g. App Testing Outreach Sprint" data-testid="input-gamify-title" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Metric</label>
                <Select value={gamifyMetric} onValueChange={setGamifyMetric}>
                  <SelectTrigger data-testid="select-gamify-metric"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {GAMIFY_METRICS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Target</label>
                <Input type="number" value={gamifyTarget} onChange={e => setGamifyTarget(e.target.value)} placeholder="e.g. 10" data-testid="input-gamify-target" />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">End Date</label>
              <Input type="date" value={gamifyEndDate} onChange={e => setGamifyEndDate(e.target.value)} data-testid="input-gamify-end" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Badge</label>
              <div className="flex gap-1.5 flex-wrap">
                {GAMIFY_BADGES.map((b) => (
                  <button
                    key={b.emoji}
                    onClick={() => setGamifyBadge(b.emoji)}
                    className={`text-xl p-1 rounded-lg border-2 transition-all ${gamifyBadge === b.emoji ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 scale-110' : 'border-transparent hover:border-muted-foreground/30'}`}
                    title={b.name}
                    data-testid={`btn-gamify-badge-${b.name.toLowerCase().replace(/\//g, '-')}`}
                  >
                    {b.emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" onClick={() => setGamifyOpen(false)} data-testid="btn-skip-gamify">Skip</Button>
            <Button
              onClick={handleCreateChallenge}
              disabled={!gamifyTitle || !gamifyTarget || !gamifyEndDate || gamifyMutation.isPending}
              className="gap-1.5 bg-amber-500 hover:bg-amber-600 text-white"
              data-testid="btn-submit-gamify"
            >
              {gamifyMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
              Create Challenge
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}

function DealSummaryTab() {
  const [dealSearch, setDealSearch] = useState("");
  const [selectedDeal, setSelectedDeal] = useState<{ id: number; name: string; accountName: string; amount: number; stage: string; forecastCategory: string; closeDate: string } | null>(null);
  const [showDealDropdown, setShowDealDropdown] = useState(false);
  const [summaryContent, setSummaryContent] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: deals = [], isLoading: dealsLoading } = useQuery<any[]>({
    queryKey: ["/api/deal-inspection/opportunities"],
    staleTime: 60_000,
  });

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setShowDealDropdown(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const filteredDeals = useMemo(() => {
    const q = dealSearch.toLowerCase();
    return deals.filter((d: any) =>
      d.name?.toLowerCase().includes(q) || d.accountName?.toLowerCase().includes(q) || d.opportunityId?.toLowerCase().includes(q)
    ).slice(0, 50);
  }, [deals, dealSearch]);

  const generateSummary = async () => {
    if (!selectedDeal) return;
    setIsGenerating(true);
    setSummaryContent("");

    try {
      const res = await authFetch("/api/deal-summary/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: selectedDeal.id }),
      });

      if (!res.ok) throw new Error("Failed to generate summary");

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream");

      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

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
            if (data.done) break;
            if (data.content) {
              accumulated += data.content;
              setSummaryContent(accumulated);
            }
          } catch {}
        }
      }
    } catch {
      setSummaryContent("Failed to generate summary. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const escapeHtml = (str: string) => str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const safeBold = (text: string) => escapeHtml(text).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

  const renderSummaryContent = (content: string) => {
    const lines = content.split("\n");
    return lines.map((line, i) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={i} className="h-2" />;
      if (trimmed.startsWith("## ")) return <h2 key={i} className="text-[15px] font-bold text-foreground mt-4 mb-1">{trimmed.replace(/^## /, "")}</h2>;
      if (trimmed.startsWith("### ")) return <h3 key={i} className="text-[14px] font-semibold text-foreground mt-3 mb-1">{trimmed.replace(/^### /, "")}</h3>;
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        return <div key={i} className="flex gap-2 text-[13px] text-foreground/90 ml-2 my-0.5"><span className="text-muted-foreground">•</span><span dangerouslySetInnerHTML={{ __html: safeBold(trimmed.replace(/^[-*] /, "")) }} /></div>;
      }
      if (trimmed.startsWith("|")) {
        return <div key={i} className="text-[12px] font-mono text-foreground/80 overflow-x-auto">{trimmed}</div>;
      }
      return <p key={i} className="text-[13px] text-foreground/90 my-0.5" dangerouslySetInnerHTML={{ __html: safeBold(trimmed) }} />;
    });
  };

  return (
    <div className="space-y-4" data-testid="deal-summary-tab">
      <Card className="border-border/40 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-[16px] flex items-center gap-2">
            <Brain className="h-5 w-5 text-indigo-500" />
            AI Deal Summary
          </CardTitle>
          <p className="text-[13px] text-muted-foreground mt-1">
            Generate an AI-powered deal summary with likelihood-of-closure score, key signals, and recommended actions.
          </p>
        </CardHeader>
        <CardContent>
          <div className="relative" ref={dropdownRef}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search deals by name, account, or ID..."
                value={dealSearch}
                onChange={(e) => { setDealSearch(e.target.value); setShowDealDropdown(true); }}
                onFocus={() => setShowDealDropdown(true)}
                className="pl-10 h-11 text-[14px]"
                data-testid="input-deal-summary-search"
              />
              {selectedDeal && !showDealDropdown && (
                <button onClick={() => { setSelectedDeal(null); setDealSearch(""); setSummaryContent(""); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  data-testid="button-clear-deal-summary">
                  Clear
                </button>
              )}
            </div>

            {showDealDropdown && (
              <div className="absolute z-50 w-full mt-1 bg-background border border-border/60 rounded-lg shadow-lg max-h-[320px] overflow-y-auto">
                {dealsLoading ? (
                  <div className="flex items-center justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : filteredDeals.length === 0 ? (
                  <div className="py-4 text-center text-sm text-muted-foreground">No deals found</div>
                ) : (
                  filteredDeals.map((deal: any) => (
                    <button
                      key={deal.id}
                      onClick={() => {
                        setSelectedDeal({ id: deal.id, name: deal.name, accountName: deal.accountName, amount: Number(deal.iArr || 0), stage: deal.stage, forecastCategory: deal.forecastCategory, closeDate: deal.closeDate });
                        setDealSearch(deal.name);
                        setShowDealDropdown(false);
                        setSummaryContent("");
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-muted/50 border-b border-border/20 last:border-0 cursor-pointer transition-colors"
                      data-testid={`summary-deal-option-${deal.id}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-medium text-foreground truncate">{deal.name}</div>
                          <div className="text-[12px] text-muted-foreground truncate">{deal.accountName}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[13px] font-semibold">${Number(deal.iArr || 0).toLocaleString()}</div>
                          <Badge variant="outline" className="text-[10px] px-1.5">{deal.stage}</Badge>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {selectedDeal && (
            <div className="mt-4 space-y-3">
              <div className="p-3 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-800/30">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="text-[14px] font-semibold text-foreground">{selectedDeal.name}</div>
                    <div className="text-[12px] text-muted-foreground">{selectedDeal.accountName}</div>
                  </div>
                  <Badge variant="outline" className="text-[11px] px-2.5 py-1 font-semibold">${selectedDeal.amount.toLocaleString()}</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="text-center p-2 rounded bg-background border border-border/30">
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Stage</div>
                    <div className="text-[13px] font-bold">{selectedDeal.stage}</div>
                  </div>
                  <div className="text-center p-2 rounded bg-background border border-border/30">
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Forecast</div>
                    <div className="text-[13px] font-bold">{selectedDeal.forecastCategory}</div>
                  </div>
                  <div className="text-center p-2 rounded bg-background border border-border/30">
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Close Date</div>
                    <div className="text-[13px] font-bold">{selectedDeal.closeDate || "N/A"}</div>
                  </div>
                </div>
              </div>

              <Button
                onClick={generateSummary}
                disabled={isGenerating}
                className="w-full h-11 text-[14px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
                data-testid="button-generate-summary"
              >
                {isGenerating ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating Summary...</>
                ) : (
                  <><Brain className="h-4 w-4 mr-2" />Generate AI Deal Summary</>
                )}
              </Button>
            </div>
          )}

          {summaryContent && (
            <div className="mt-4 p-4 rounded-lg bg-muted/30 border border-border/40 max-h-[500px] overflow-y-auto" data-testid="deal-summary-output">
              {renderSummaryContent(summaryContent)}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

type AEInfo = { name: string; email: string; oppCount: number; totalIarr: number };
export type TerritoryOpp = {
  id: number; opportunityId: string; name: string; accountName: string;
  accountIdLong: string; ultimateParentIdLong: string; ultimateParentName: string;
  stage: string; forecastCategory: string; type: string; dealType: string;
  iArr: number; closeDate: string; territoryRegion: string;
  parentDealOppId: string | null; isDeal: boolean;
  ownerName?: string; ownerEmail?: string;
};
type TerritoryAccount = {
  accountKey: string; accountName: string; totalIarr: number;
  oppCount: number; openOppCount: number; closedWonIarr: number;
  committed: number; probable: number; upside: number; pipeline: number;
};

const fc = (v: number) => {
  if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `$${(v / 1_000).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
};

const stageBadgeClass = (stage: string) => {
  if (stage.toLowerCase().includes("closed won")) return "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (stage.toLowerCase().includes("closed") || stage.toLowerCase().includes("lost")) return "bg-red-100 text-red-700 border-red-200";
  return "bg-blue-100 text-blue-700 border-blue-200";
};

function TerritoryAccountsTab() {
  const [search, setSearch] = useState("");
  const { data: accounts = [], isLoading } = useQuery<TerritoryAccount[]>({
    queryKey: ["/api/ae/territory-accounts"],
    queryFn: async () => { const res = await authFetch("/api/ae/territory-accounts"); if (!res.ok) return []; return res.json(); },
    staleTime: 60_000,
  });
  const filtered = accounts.filter(a => !search || a.accountName.toLowerCase().includes(search.toLowerCase()));
  const totalClosedWon = accounts.reduce((s, a) => s + a.closedWonIarr, 0);
  const totalPipeline = accounts.reduce((s, a) => s + a.pipeline, 0);
  const totalArr = accounts.reduce((s, a) => s + a.totalIarr, 0);
  if (isLoading) return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>;
  return (
    <div className="space-y-6" data-testid="territory-accounts-tab">
      <div className="grid gap-5 md:grid-cols-4">
        <Card className="apple-card" data-testid="kpi-territory-accounts"><CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Accounts</CardTitle></CardHeader><CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{accounts.length}</div></CardContent></Card>
        <Card className="apple-card"><CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Closed Won</CardTitle></CardHeader><CardContent><div className="text-[32px] font-bold tracking-tight text-emerald-600" style={{ letterSpacing: "-0.02em" }}>{fc(totalClosedWon)}</div></CardContent></Card>
        <Card className="apple-card"><CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Pipeline</CardTitle></CardHeader><CardContent><div className="text-[32px] font-bold tracking-tight text-blue-600" style={{ letterSpacing: "-0.02em" }}>{fc(totalPipeline)}</div></CardContent></Card>
        <Card className="apple-card"><CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total ARR</CardTitle></CardHeader><CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{fc(totalArr)}</div></CardContent></Card>
      </div>
      <div className="flex items-center justify-end"><div className="relative w-[320px]"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search accounts..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-8 text-[13px]" data-testid="input-territory-accounts-search" /></div></div>
      <Card className="apple-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="territory-accounts-table">
            <thead><tr className="border-b border-border/40">
              <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account Name</th>
              <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opps</th>
              <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</th>
              <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Committed</th>
              <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Probable</th>
              <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Upside</th>
              <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</th>
            </tr></thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-16 text-muted-foreground text-[14px]"><Building2 className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />No accounts match</td></tr>
              ) : filtered.sort((a, b) => b.pipeline - a.pipeline).map(a => (
                <tr key={a.accountKey} className="border-b border-border/20 hover:bg-muted/40 transition-colors">
                  <td className="px-6 py-4"><div className="flex items-center gap-3"><div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-50"><Building2 className="h-4 w-4 text-indigo-500" /></div><span className="text-[14px] font-medium text-foreground">{a.accountName}</span></div></td>
                  <td className="px-4 py-4 text-right text-[14px] tabular-nums text-muted-foreground">{a.oppCount}</td>
                  <td className="px-4 py-4 text-right text-[14px] tabular-nums font-medium text-emerald-600">{fc(a.closedWonIarr)}</td>
                  <td className="px-4 py-4 text-right text-[14px] tabular-nums">{fc(a.committed)}</td>
                  <td className="px-4 py-4 text-right text-[14px] tabular-nums">{fc(a.probable)}</td>
                  <td className="px-4 py-4 text-right text-[14px] tabular-nums">{fc(a.upside)}</td>
                  <td className="px-4 py-4 text-right text-[14px] tabular-nums font-medium text-blue-600">{fc(a.pipeline)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function TerritoryDealsTab() {
  const [search, setSearch] = useState("");
  const [dealFilter, setDealFilter] = useState("All");
  const [, setLocation] = useLocation();
  const { data: opps = [], isLoading } = useQuery<TerritoryOpp[]>({
    queryKey: ["/api/ae/territory-opps"],
    queryFn: async () => { const res = await authFetch("/api/ae/territory-opps"); if (!res.ok) return []; return res.json(); },
    staleTime: 60_000,
  });
  const { data: coachAssessments = {} } = useQuery<Record<string, { score: number; summary: string }>>({
    queryKey: ["/api/deal-coach/assessments-summary"],
    queryFn: async () => { const res = await authFetch("/api/deal-coach/assessments-summary"); if (!res.ok) return {}; return res.json(); },
    staleTime: 120_000,
  });
  const topLevel = opps.filter(o => !o.parentDealOppId);
  const filtered = useMemo(() => {
    let list = topLevel;
    if (dealFilter !== "All") {
      list = list.filter(o => {
        if (dealFilter === "Closed Won") return o.stage.toLowerCase().includes("closed won");
        if (dealFilter === "Pipeline") return !o.stage.toLowerCase().includes("closed") && !o.stage.toLowerCase().includes("lost");
        if (dealFilter === "Committed") return o.forecastCategory === "Committed" || o.forecastCategory === "Commit";
        return o.forecastCategory === dealFilter;
      });
    }
    if (search) { const s = search.toLowerCase(); list = list.filter(o => o.name.toLowerCase().includes(s) || (o.accountName || o.ultimateParentName || "").toLowerCase().includes(s) || (o.ownerName || "").toLowerCase().includes(s)); }
    return list.sort((a, b) => b.iArr - a.iArr);
  }, [topLevel, dealFilter, search]);

  if (isLoading) return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>;
  return (
    <div className="space-y-4" data-testid="territory-deals-tab">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="inline-flex items-center rounded-lg border border-border/60 overflow-hidden bg-muted/30">
          {["All", "Closed Won", "Committed", "Probable", "Upside", "Pipeline"].map(cat => (
            <button key={cat} onClick={() => setDealFilter(cat)} className={`px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${dealFilter === cat ? "bg-indigo-600 text-white" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"}`} data-testid={`territory-deal-filter-${cat.toLowerCase().replace(/\s/g, "-")}`}>{cat}</button>
          ))}
        </div>
        <div className="relative flex-1 min-w-[200px] max-w-[320px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Search deals or owners..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-8 text-[13px]" data-testid="input-territory-deals-search" />
        </div>
      </div>
      <Card className="apple-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="territory-deals-table">
            <thead><tr className="border-b border-border/40">
              <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opportunity</th>
              <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account</th>
              <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Owner</th>
              <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">iARR</th>
              <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Stage</th>
              <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Forecast</th>
              <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Close Date</th>
              <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"><span className="flex items-center gap-1">Deal Coach <Brain className="h-3 w-3 text-purple-400" /></span></th>
              <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"><span className="flex items-center gap-1">AI Risk <AlertTriangle className="h-3 w-3 text-amber-400" /></span></th>
            </tr></thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-16 text-muted-foreground text-[14px]"><FileText className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />No deals match</td></tr>
              ) : filtered.map(o => {
                const coach = coachAssessments[o.opportunityId];
                const scoreColor = coach ? (coach.score >= 80 ? "text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20" : coach.score >= 60 ? "text-amber-600 bg-amber-50 dark:bg-amber-900/20" : "text-red-600 bg-red-50 dark:bg-red-900/20") : "";
                return (
                <tr key={o.opportunityId} className="border-b border-border/20 hover:bg-muted/40 transition-colors cursor-pointer" onClick={() => setLocation(`/app/deal/${o.opportunityId}`)} data-testid={`territory-deal-row-${o.opportunityId}`}>
                  <td className="px-6 py-3"><div className="text-[13px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline">{o.name}</div><div className="text-[11px] text-muted-foreground">{o.opportunityId}</div></td>
                  <td className="px-4 py-3"><span className="text-[12px] text-muted-foreground truncate block max-w-[160px]">{o.accountName || o.ultimateParentName}</span></td>
                  <td className="px-4 py-3"><span className="text-[12px] text-muted-foreground">{o.ownerName || "—"}</span></td>
                  <td className="px-4 py-3 text-right text-[13px] tabular-nums font-semibold">{fc(o.iArr)}</td>
                  <td className="px-4 py-3"><Badge variant="outline" className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${stageBadgeClass(o.stage)}`}>{o.stage}</Badge></td>
                  <td className="px-4 py-3"><span className="text-[12px] text-muted-foreground">{o.forecastCategory || "—"}</span></td>
                  <td className="px-4 py-3"><span className="text-[12px] text-muted-foreground tabular-nums">{o.closeDate ? (parseCloseDate(o.closeDate)?.toLocaleDateString() ?? "—") : "—"}</span></td>
                  <td className="px-4 py-3">{coach ? <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${scoreColor}`} title={coach.summary}>{coach.score}/100</span> : <span className="text-[11px] text-muted-foreground/40 italic">Not Assessed</span>}</td>
                  <td className="px-4 py-3"><span className="text-[11px] text-muted-foreground/50 italic">—</span></td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && <div className="px-6 py-3 border-t border-border/30 flex items-center justify-between"><span className="text-[12px] text-muted-foreground">{filtered.length} deal{filtered.length !== 1 ? "s" : ""}</span><span className="text-[13px] font-bold tabular-nums">{fc(filtered.reduce((s, o) => s + o.iArr, 0))}</span></div>}
      </Card>
    </div>
  );
}

type SortField = "name" | "account" | "owner" | "iArr" | "stage" | "forecast" | "closeDate";
type SortDir = "asc" | "desc";

export function ForecastCalendarView({ opps, showOwner = true, testIdPrefix = "forecast", isLoading = false }: { opps: TerritoryOpp[]; showOwner?: boolean; testIdPrefix?: string; isLoading?: boolean }) {
  const [selectedQuarter, setSelectedQuarter] = useState<string | null>(null);
  const [quarterViewMode, setQuarterViewMode] = useState<"fy" | "next4">("fy");
  const [calendarFilter, setCalendarFilter] = useState("All");
  const [calendarSearch, setCalendarSearch] = useState("");
  const [quarterCardOpen, setQuarterCardOpen] = useState(true);
  const [oppsCardOpen, setOppsCardOpen] = useState(true);
  const [sortField, setSortField] = useState<SortField>("iArr");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [callInputs, setCallInputs] = useState<Record<string, string>>({});
  const [callsLoaded, setCallsLoaded] = useState(false);

  const { data: tenantSettings } = useQuery<{ fiscalYearStart?: string }>({
    queryKey: ["/api/tenant/settings"],
    queryFn: async () => { const res = await authFetch("/api/tenant/settings"); if (!res.ok) return {}; return res.json(); },
    staleTime: 300_000,
  });

  const { data: callHistory = [] } = useQuery<Array<{ quarter: string; callAmount: number; submittedAt: string }>>({
    queryKey: ["/api/forecast-builder/call-history"],
    queryFn: async () => { const res = await authFetch("/api/forecast-builder/call-history"); if (!res.ok) return []; return res.json(); },
    staleTime: 60_000,
  });

  const fiscalYearStart = tenantSettings?.fiscalYearStart || "Feb";
  const allQuarters = generateFiscalQuartersWithDates(fiscalYearStart, 8);
  const currentIdx = allQuarters.findIndex(q => q.isCurrent);
  const fyPrefix = currentIdx >= 0 ? allQuarters[currentIdx].value.split("-")[0] : allQuarters[0]?.value.split("-")[0] || "FY";
  const fyQuartersRaw = allQuarters.filter(q => q.value.startsWith(fyPrefix)).slice(0, 4);
  const next4Raw = currentIdx >= 0 ? allQuarters.slice(currentIdx, currentIdx + 4) : fyQuartersRaw;
  const selectedRaw = quarterViewMode === "next4" ? next4Raw : fyQuartersRaw;
  const quarters = selectedRaw.map(q => ({ key: q.value, label: q.value.split("-")[1], fullLabel: q.label, start: new Date(q.start), end: new Date(q.end), isCurrent: q.isCurrent }));
  const fyLabel = fyPrefix.replace("FY", "FY ");
  const activeQKey = selectedQuarter || quarters.find(q => q.isCurrent)?.key || quarters[0]?.key;
  const activeQ = quarters.find(q => q.key === activeQKey) || quarters[0];
  const topLevel = opps.filter(o => !o.parentDealOppId);

  const currentQ = quarters.find(q => q.isCurrent);
  const currentQIdx = quarters.findIndex(q => q.isCurrent);
  const nextQ = currentQIdx >= 0 && currentQIdx < quarters.length - 1 ? quarters[currentQIdx + 1] : null;
  const lockedQuarterKeys = new Set([currentQ?.key, nextQ?.key].filter(Boolean) as string[]);

  useEffect(() => {
    if (callHistory.length > 0 && quarters.length > 0 && !callsLoaded) {
      const latestByQ: Record<string, { amount: number; at: string }> = {};
      for (const h of callHistory) {
        const qMatch = quarters.find(q => q.key === h.quarter);
        if (qMatch && lockedQuarterKeys.has(qMatch.key)) {
          const prev = latestByQ[h.quarter];
          if (!prev || new Date(h.submittedAt) > new Date(prev.at)) {
            latestByQ[h.quarter] = { amount: h.callAmount, at: h.submittedAt };
          }
        }
      }
      const newInputs: Record<string, string> = {};
      for (const [qKey, entry] of Object.entries(latestByQ)) {
        newInputs[qKey] = entry.amount.toLocaleString("en-US");
      }
      if (Object.keys(newInputs).length > 0) {
        setCallInputs(prev => ({ ...newInputs, ...prev }));
      }
      setCallsLoaded(true);
    }
  }, [callHistory, quarters.length, callsLoaded, lockedQuarterKeys.size]);

  const getQuarterStats = (q: typeof quarters[0]) => {
    const qOpps = topLevel.filter(o => { const d = parseCloseDate(o.closeDate); if (!d) return false; return d >= q.start && d <= q.end; });
    const cwb = qOpps.filter(o => o.stage === "Closed Won Booked" || (o.stage.toLowerCase().includes("closed won") && !o.stage.toLowerCase().includes("pending")));
    const cwp = qOpps.filter(o => o.stage === "Closed Won Pending");
    const open = qOpps.filter(o => !o.stage.toLowerCase().includes("closed") && !o.stage.toLowerCase().includes("lost"));
    const committed = open.filter(o => o.forecastCategory === "Committed" || o.forecastCategory === "Commit");
    const probable = open.filter(o => o.forecastCategory === "Probable");
    const cwbTotal = cwb.reduce((s, o) => s + o.iArr, 0);
    const cwpTotal = cwp.reduce((s, o) => s + o.iArr, 0);
    const closedWonTotal = cwbTotal + cwpTotal;
    const committedTotal = committed.reduce((s, o) => s + o.iArr, 0);
    const probableTotal = probable.reduce((s, o) => s + o.iArr, 0);
    const pipeline = qOpps.reduce((s, o) => s + o.iArr, 0);
    const otherPipeline = pipeline - closedWonTotal - committedTotal - probableTotal;
    return { cwbTotal, cwpTotal, closedWonTotal, committedTotal, probableTotal, otherPipeline: Math.max(0, otherPipeline), mathForecast: closedWonTotal + committedTotal + probableTotal, pipeline, dealCount: qOpps.length };
  };

  const activeStats = activeQ ? getQuarterStats(activeQ) : { cwbTotal: 0, cwpTotal: 0, closedWonTotal: 0, committedTotal: 0, probableTotal: 0, otherPipeline: 0, mathForecast: 0, pipeline: 0, dealCount: 0 };

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir(field === "iArr" ? "desc" : "asc"); }
  };
  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 opacity-30" />;
    return sortDir === "asc" ? <ArrowUp className="h-3 w-3 text-indigo-500" /> : <ArrowDown className="h-3 w-3 text-indigo-500" />;
  };

  const getFilteredAndSortedOpps = () => {
    if (!activeQ) return [];
    let qOpps = topLevel.filter(o => { const d = parseCloseDate(o.closeDate); if (!d) return false; return d >= activeQ.start && d <= activeQ.end; });
    if (calendarFilter !== "All") {
      qOpps = qOpps.filter(o => {
        if (calendarFilter === "Closed Won") return o.stage.toLowerCase().includes("closed won");
        if (calendarFilter === "Committed") return o.forecastCategory === "Committed" || o.forecastCategory === "Commit";
        if (calendarFilter === "Pipeline") return !o.stage.toLowerCase().includes("closed") && !o.stage.toLowerCase().includes("lost");
        return o.forecastCategory === calendarFilter;
      });
    }
    if (calendarSearch) {
      const s = calendarSearch.toLowerCase();
      qOpps = qOpps.filter(o => o.name.toLowerCase().includes(s) || (o.accountName || o.ultimateParentName || "").toLowerCase().includes(s) || (o.ownerName || "").toLowerCase().includes(s));
    }
    const mul = sortDir === "asc" ? 1 : -1;
    qOpps.sort((a, b) => {
      switch (sortField) {
        case "name": return mul * a.name.localeCompare(b.name);
        case "account": return mul * (a.accountName || a.ultimateParentName || "").localeCompare(b.accountName || b.ultimateParentName || "");
        case "owner": return mul * (a.ownerName || "").localeCompare(b.ownerName || "");
        case "iArr": return mul * (a.iArr - b.iArr);
        case "stage": return mul * (a.stage || "").localeCompare(b.stage || "");
        case "forecast": return mul * (a.forecastCategory || "").localeCompare(b.forecastCategory || "");
        case "closeDate": { const da = parseCloseDate(a.closeDate)?.getTime() || 0; const db = parseCloseDate(b.closeDate)?.getTime() || 0; return mul * (da - db); }
        default: return 0;
      }
    });
    return qOpps;
  };
  const filteredOpps = getFilteredAndSortedOpps();

  if (isLoading) return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>;

  const quota = activeStats.pipeline * 0.6;
  const barMax = Math.max(activeStats.mathForecast, activeStats.pipeline, quota, 1);

  return (
    <div className="space-y-6" data-testid={`${testIdPrefix}-tab`}>
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-0.5 border border-border/40 text-[12px]">
          <button onClick={() => { setQuarterViewMode("fy"); setSelectedQuarter(null); }} className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${quarterViewMode === "fy" ? "bg-white text-indigo-700 shadow-sm border border-indigo-200" : "text-muted-foreground hover:text-foreground"}`} data-testid={`${testIdPrefix}-toggle-fy`}>{fyLabel}</button>
          <button onClick={() => { setQuarterViewMode("next4"); setSelectedQuarter(null); }} className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${quarterViewMode === "next4" ? "bg-white text-indigo-700 shadow-sm border border-indigo-200" : "text-muted-foreground hover:text-foreground"}`} data-testid={`${testIdPrefix}-toggle-next4`}>Next 4 Quarters</button>
        </div>
        <div className="flex items-center gap-1.5 bg-muted/40 rounded-xl p-1 border border-border/50">
          {quarters.map(q => (
            <button key={q.key} onClick={() => setSelectedQuarter(q.key)} className={`px-4 py-2 text-[13px] font-bold rounded-lg transition-all cursor-pointer ${activeQKey === q.key ? "bg-indigo-600 text-white shadow-md" : "text-muted-foreground hover:text-foreground hover:bg-background/80"}`} data-testid={`${testIdPrefix}-quarter-${q.label}`}>
              {q.label}{q.isCurrent && <span className="ml-1 text-[9px] opacity-80 font-semibold">(Now)</span>}
            </button>
          ))}
        </div>
        <span className="text-[13px] text-muted-foreground">{activeQ && `${activeQ.start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} — ${activeQ.end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}</span>
      </div>

      <Card className="apple-card overflow-hidden border-indigo-100">
        <CardContent className="p-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Math Forecast (Call)</div>
                <div className="text-[36px] font-extrabold tracking-tight text-foreground leading-none tabular-nums" style={{ letterSpacing: "-0.03em" }}>{fc(activeStats.mathForecast)}</div>
                <p className="text-[12px] text-muted-foreground mt-1">Won + Committed + Probable</p>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 mb-1">Closed Won</div>
                  <div className="text-[22px] font-extrabold text-emerald-700 tabular-nums leading-tight">{fc(activeStats.closedWonTotal)}</div>
                </div>
                <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-blue-600 mb-1">Committed</div>
                  <div className="text-[22px] font-extrabold text-blue-700 tabular-nums leading-tight">{fc(activeStats.committedTotal)}</div>
                </div>
                <div className="rounded-xl bg-violet-50 border border-violet-200 p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-violet-600 mb-1">Probable</div>
                  <div className="text-[22px] font-extrabold text-violet-700 tabular-nums leading-tight">{fc(activeStats.probableTotal)}</div>
                </div>
              </div>
            </div>

            <div className="space-y-5 flex flex-col justify-center">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-wide text-muted-foreground">Call (Forecast)</span>
                  <span className="text-[14px] font-extrabold tabular-nums text-indigo-700">{fc(activeStats.mathForecast)}</span>
                </div>
                <div className="w-full h-5 bg-indigo-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-500 rounded-full transition-all duration-700 ease-out" style={{ width: `${barMax > 0 ? Math.min((activeStats.mathForecast / barMax) * 100, 100) : 0}%` }} />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-wide text-muted-foreground">Pipeline</span>
                  <span className="text-[14px] font-extrabold tabular-nums text-blue-700">{fc(activeStats.pipeline)}</span>
                </div>
                <div className="w-full h-5 bg-slate-100 rounded-full overflow-hidden flex">
                  {activeStats.pipeline > 0 && (
                    <>
                      {activeStats.cwbTotal > 0 && <div className="h-full bg-emerald-600 transition-all duration-700 ease-out" style={{ width: `${(activeStats.cwbTotal / barMax) * 100}%` }} title={`CWB: ${fc(activeStats.cwbTotal)}`} />}
                      {activeStats.cwpTotal > 0 && <div className="h-full bg-emerald-400 transition-all duration-700 ease-out" style={{ width: `${(activeStats.cwpTotal / barMax) * 100}%` }} title={`CWP: ${fc(activeStats.cwpTotal)}`} />}
                      {activeStats.committedTotal > 0 && <div className="h-full bg-blue-500 transition-all duration-700 ease-out" style={{ width: `${(activeStats.committedTotal / barMax) * 100}%` }} title={`Committed: ${fc(activeStats.committedTotal)}`} />}
                      {activeStats.probableTotal > 0 && <div className="h-full bg-violet-500 transition-all duration-700 ease-out" style={{ width: `${(activeStats.probableTotal / barMax) * 100}%` }} title={`Probable: ${fc(activeStats.probableTotal)}`} />}
                      {activeStats.otherPipeline > 0 && <div className="h-full bg-slate-400 transition-all duration-700 ease-out" style={{ width: `${(activeStats.otherPipeline / barMax) * 100}%` }} title={`Other: ${fc(activeStats.otherPipeline)}`} />}
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-wide text-muted-foreground">Quota</span>
                  <span className="text-[14px] font-extrabold tabular-nums text-amber-700">{fc(quota)}</span>
                </div>
                <div className="w-full h-5 bg-amber-100 rounded-full overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full transition-all duration-700 ease-out" style={{ width: `${barMax > 0 ? Math.min((quota / barMax) * 100, 100) : 0}%` }} />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1 flex-wrap">
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className="w-3 h-3 rounded-sm bg-emerald-600 inline-block" />CWB</div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className="w-3 h-3 rounded-sm bg-emerald-400 inline-block" />CWP</div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className="w-3 h-3 rounded-sm bg-blue-500 inline-block" />Commit</div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className="w-3 h-3 rounded-sm bg-violet-500 inline-block" />Probable</div>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><span className="w-3 h-3 rounded-sm bg-slate-400 inline-block" />Other</div>
                <div className="ml-auto text-[12px] font-bold text-muted-foreground">{activeStats.dealCount} deals</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="apple-card overflow-hidden">
        <button
          onClick={() => setQuarterCardOpen(v => !v)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors cursor-pointer"
          data-testid={`${testIdPrefix}-toggle-quarter-card`}
        >
          <CardTitle className="text-[15px] font-bold flex items-center gap-2"><BarChart3 className="h-4 w-4 text-indigo-500" />iARR by Quarter</CardTitle>
          {quarterCardOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </button>
        {quarterCardOpen && (
          <div className="px-6 pb-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {quarters.map(q => { const stats = getQuarterStats(q); const isLocked = lockedQuarterKeys.has(q.key); return (
                <div key={q.key} className={`rounded-xl border px-5 py-4 cursor-pointer transition-all ${q.key === activeQKey ? "bg-background border-indigo-200/60 shadow-sm" : "bg-background border-border/30 hover:border-border/50"}`} onClick={() => setSelectedQuarter(q.key)}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[12px] font-bold text-muted-foreground uppercase tracking-wide">{q.label}</span>
                    <div className="flex items-center gap-1">
                      {isLocked && <span className="text-[9px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded-full font-semibold">Submitted</span>}
                      {q.isCurrent && <span className="text-[9px] bg-indigo-600 text-white px-1.5 py-0.5 rounded-full font-semibold">NOW</span>}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground mb-1">Math Forecast</div>
                  <div className="text-[24px] font-extrabold tabular-nums text-foreground leading-none tracking-tight mb-3" style={{ letterSpacing: "-0.02em" }}>{fc(stats.mathForecast)}</div>
                  <div className="text-[11px] font-semibold text-muted-foreground mb-1">My Call</div>
                  <div className="relative" onClick={e => e.stopPropagation()}>
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] text-muted-foreground/60 font-medium">$</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={callInputs[q.key] ?? ""}
                      onChange={e => { if (!isLocked) setCallInputs(prev => ({ ...prev, [q.key]: e.target.value.replace(/[^0-9.,]/g, "") })); }}
                      readOnly={isLocked}
                      placeholder={fc(stats.mathForecast).replace("$", "")}
                      className={`w-full h-9 pl-6 pr-2 text-[16px] font-bold tabular-nums border rounded-lg outline-none transition-all ${isLocked ? "border-border/30 bg-muted/40 text-muted-foreground cursor-default" : "border-border/50 bg-muted/20 focus:bg-white focus:border-indigo-300 focus:ring-1 focus:ring-indigo-200"}`}
                      data-testid={`${testIdPrefix}-call-input-${q.label}`}
                    />
                  </div>
                </div>
              ); })}
            </div>
          </div>
        )}
      </Card>

      <Card className="apple-card overflow-hidden">
        <button
          onClick={() => setOppsCardOpen(v => !v)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors cursor-pointer"
          data-testid={`${testIdPrefix}-toggle-opps-card`}
        >
          <CardTitle className="text-[15px] font-bold flex items-center gap-2"><FileText className="h-4 w-4 text-indigo-500" />Opportunities ({filteredOpps.length})</CardTitle>
          {oppsCardOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </button>
        {oppsCardOpen && (
          <>
            <div className="px-6 py-3 flex items-center gap-3 flex-wrap border-b border-border/20 border-t border-border/10">
              <div className="inline-flex items-center rounded-lg border border-border/60 overflow-hidden bg-muted/30">
                {["All", "Closed Won", "Committed", "Probable", "Upside", "Pipeline"].map(cat => (
                  <button key={cat} onClick={() => setCalendarFilter(cat)} className={`px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${calendarFilter === cat ? "bg-indigo-600 text-white" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"}`} data-testid={`${testIdPrefix}-filter-${cat.toLowerCase().replace(/\s/g, "-")}`}>{cat}</button>
                ))}
              </div>
              <div className="relative flex-1 min-w-[200px] max-w-[320px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input placeholder="Search deals..." value={calendarSearch} onChange={e => setCalendarSearch(e.target.value)} className="pl-9 h-8 rounded-lg border-border/60 bg-background text-[13px]" data-testid={`${testIdPrefix}-search`} />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" data-testid={`${testIdPrefix}-deals-table`}>
                <thead><tr className="border-b border-border/40">
                  <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort("name")}><span className="flex items-center gap-1.5">Opportunity <SortIcon field="name" /></span></th>
                  <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort("account")}><span className="flex items-center gap-1.5">Account <SortIcon field="account" /></span></th>
                  {showOwner && <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort("owner")}><span className="flex items-center gap-1.5">Owner <SortIcon field="owner" /></span></th>}
                  <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort("iArr")}><span className="flex items-center gap-1.5 justify-end">iARR <SortIcon field="iArr" /></span></th>
                  <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort("stage")}><span className="flex items-center gap-1.5">Stage <SortIcon field="stage" /></span></th>
                  <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort("forecast")}><span className="flex items-center gap-1.5">Forecast <SortIcon field="forecast" /></span></th>
                  <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort("closeDate")}><span className="flex items-center gap-1.5">Close Date <SortIcon field="closeDate" /></span></th>
                  <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"><span className="flex items-center gap-1">AI Risk <AlertTriangle className="h-3 w-3 text-amber-400" /></span></th>
                </tr></thead>
                <tbody>
                  {filteredOpps.length === 0 ? (
                    <tr><td colSpan={showOwner ? 8 : 7} className="text-center py-16 text-muted-foreground text-[14px]"><FileText className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />No deals match your filters</td></tr>
                  ) : filteredOpps.map(o => (
                    <tr key={o.opportunityId} className="border-b border-border/20 hover:bg-indigo-50/30 transition-colors">
                      <td className="px-6 py-3"><span className="text-[13px] font-medium text-foreground truncate max-w-[220px] block">{o.name}</span></td>
                      <td className="px-4 py-3"><span className="text-[12px] text-muted-foreground truncate block max-w-[160px]">{o.accountName || o.ultimateParentName}</span></td>
                      {showOwner && <td className="px-4 py-3"><span className="text-[12px] text-muted-foreground">{o.ownerName || "—"}</span></td>}
                      <td className="px-4 py-3 text-right text-[13px] tabular-nums font-semibold">{fc(o.iArr)}</td>
                      <td className="px-4 py-3"><Badge variant="outline" className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${stageBadgeClass(o.stage)}`}>{o.stage}</Badge></td>
                      <td className="px-4 py-3"><span className="text-[12px] text-muted-foreground">{o.forecastCategory}</span></td>
                      <td className="px-4 py-3"><span className="text-[12px] text-muted-foreground tabular-nums">{o.closeDate ? (parseCloseDate(o.closeDate)?.toLocaleDateString() ?? "—") : "—"}</span></td>
                      <td className="px-4 py-3"><span className="text-[11px] text-muted-foreground/50 italic">—</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredOpps.length > 0 && <div className="px-6 py-3 border-t border-border/30 flex items-center justify-between"><span className="text-[12px] text-muted-foreground">{filteredOpps.length} deal{filteredOpps.length !== 1 ? "s" : ""}</span><span className="text-[13px] font-bold tabular-nums">{fc(filteredOpps.reduce((s, o) => s + o.iArr, 0))}</span></div>}
          </>
        )}
      </Card>
    </div>
  );
}

function TerritoryForecastTab() {
  const { data: opps = [], isLoading } = useQuery<TerritoryOpp[]>({
    queryKey: ["/api/ae/territory-opps"],
    queryFn: async () => { const res = await authFetch("/api/ae/territory-opps"); if (!res.ok) return []; return res.json(); },
    staleTime: 60_000,
  });
  return <ForecastCalendarView opps={opps} showOwner={true} testIdPrefix="territory-forecast" isLoading={isLoading} />;
}

type AESummary = {
  name: string; email: string; oppCount: number; accountCount: number;
  totalIarr: number; closedWon: number; pipeline: number;
  committed: number; probable: number; upside: number;
  dealCount: number; mathForecast: number;
};

function AEViewTab() {
  const [selectedAE, setSelectedAE] = useState<string>("");
  const [aeSubTab, setAeSubTab] = useState<"accounts" | "deals" | "forecast">("accounts");
  const [search, setSearch] = useState("");
  const [dealFilter, setDealFilter] = useState("All");
  const [summarySearch, setSummarySearch] = useState("");
  const [sortField, setSortField] = useState<keyof AESummary>("totalIarr");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [teamSummary, setTeamSummary] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const { data: aes = [], isLoading: aesLoading } = useQuery<AEInfo[]>({
    queryKey: ["/api/ae/territory-aes"],
    queryFn: async () => { const res = await authFetch("/api/ae/territory-aes"); if (!res.ok) return []; return res.json(); },
    staleTime: 60_000,
  });

  const { data: aeSummaries = [], isLoading: summariesLoading } = useQuery<AESummary[]>({
    queryKey: ["/api/ae/territory-ae-summary"],
    queryFn: async () => { const res = await authFetch("/api/ae/territory-ae-summary"); if (!res.ok) return []; return res.json(); },
    staleTime: 60_000,
  });

  const { toast } = useToast();
  const generateTeamSummary = async () => {
    if (aeSummaries.length === 0) return;
    setSummaryLoading(true);
    try {
      const res = await authFetch("/api/ae/territory-team-summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aeSummaries }) });
      if (res.ok) { const data = await res.json(); setTeamSummary(data.summary); }
      else { const err = await res.text(); console.error("Team summary error:", err); toast({ title: "Failed to generate summary", description: "Please try again", variant: "destructive" }); }
    } catch (e) { console.error("Team summary error:", e); toast({ title: "Failed to generate summary", variant: "destructive" }); } finally { setSummaryLoading(false); }
  };

  const filteredSummaries = useMemo(() => {
    let list = [...aeSummaries];
    if (summarySearch) { const s = summarySearch.toLowerCase(); list = list.filter(ae => ae.name.toLowerCase().includes(s) || ae.email.toLowerCase().includes(s)); }
    list.sort((a, b) => {
      const aVal = a[sortField] as number, bVal = b[sortField] as number;
      return sortDir === "desc" ? bVal - aVal : aVal - bVal;
    });
    return list;
  }, [aeSummaries, summarySearch, sortField, sortDir]);

  const handleSort = (field: keyof AESummary) => {
    if (sortField === field) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortField(field); setSortDir("desc"); }
  };

  const teamTotals = useMemo(() => {
    return aeSummaries.reduce((t, ae) => ({
      totalIarr: t.totalIarr + ae.totalIarr,
      closedWon: t.closedWon + ae.closedWon,
      pipeline: t.pipeline + ae.pipeline,
      committed: t.committed + ae.committed,
      probable: t.probable + ae.probable,
      upside: t.upside + ae.upside,
      mathForecast: t.mathForecast + ae.mathForecast,
    }), { totalIarr: 0, closedWon: 0, pipeline: 0, committed: 0, probable: 0, upside: 0, mathForecast: 0 });
  }, [aeSummaries]);

  const selectedAEInfo = aes.find(a => (a.email || a.name) === selectedAE);

  const { data: aeOpps = [], isLoading: oppsLoading } = useQuery<TerritoryOpp[]>({
    queryKey: ["/api/ae/view-as", selectedAE],
    queryFn: async () => {
      if (!selectedAEInfo) return [];
      const params = new URLSearchParams();
      if (selectedAEInfo.email) params.set("email", selectedAEInfo.email);
      else params.set("name", selectedAEInfo.name);
      const res = await authFetch(`/api/ae/view-as?${params}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedAE && !!selectedAEInfo,
    staleTime: 30_000,
  });

  const { data: aeAccounts = [], isLoading: accountsLoading } = useQuery<TerritoryAccount[]>({
    queryKey: ["/api/ae/view-as-accounts", selectedAE],
    queryFn: async () => {
      if (!selectedAEInfo) return [];
      const params = new URLSearchParams();
      if (selectedAEInfo.email) params.set("email", selectedAEInfo.email);
      else params.set("name", selectedAEInfo.name);
      const res = await authFetch(`/api/ae/view-as-accounts?${params}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedAE && !!selectedAEInfo,
    staleTime: 30_000,
  });

  const topLevel = aeOpps.filter(o => !o.parentDealOppId);

  const filteredDeals = useMemo(() => {
    let list = topLevel;
    if (dealFilter !== "All") {
      list = list.filter(o => {
        if (dealFilter === "Closed Won") return o.stage.toLowerCase().includes("closed won");
        if (dealFilter === "Pipeline") return !o.stage.toLowerCase().includes("closed") && !o.stage.toLowerCase().includes("lost");
        if (dealFilter === "Committed") return o.forecastCategory === "Committed" || o.forecastCategory === "Commit";
        return o.forecastCategory === dealFilter;
      });
    }
    if (search) { const s = search.toLowerCase(); list = list.filter(o => o.name.toLowerCase().includes(s) || (o.accountName || o.ultimateParentName || "").toLowerCase().includes(s)); }
    return list.sort((a, b) => b.iArr - a.iArr);
  }, [topLevel, dealFilter, search]);

  const filteredAccounts = useMemo(() => {
    if (!search) return aeAccounts;
    const s = search.toLowerCase();
    return aeAccounts.filter(a => a.accountName.toLowerCase().includes(s));
  }, [aeAccounts, search]);

  return (
    <div className="space-y-4" data-testid="ae-view-tab">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Eye className="h-5 w-5 text-indigo-600" />
          <span className="text-[14px] font-semibold">View AE Workspace</span>
        </div>
        <Select value={selectedAE} onValueChange={(v) => { setSelectedAE(v); setAeSubTab("accounts"); setSearch(""); setDealFilter("All"); }}>
          <SelectTrigger className="w-[300px] h-9" data-testid="select-ae-dropdown">
            <SelectValue placeholder={aesLoading ? "Loading AEs..." : "Select an Account Executive"} />
          </SelectTrigger>
          <SelectContent>
            {aes.map(ae => (
              <SelectItem key={ae.email || ae.name} value={ae.email || ae.name} data-testid={`ae-option-${ae.email || ae.name}`}>
                <span className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  {ae.name}
                  <span className="text-muted-foreground text-[11px]">({ae.oppCount} opps · {fc(ae.totalIarr)})</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedAEInfo && (
          <Badge variant="outline" className="text-[12px] bg-indigo-50 text-indigo-700 border-indigo-200">Read-Only View</Badge>
        )}
      </div>

      {!selectedAE && (
        <div className="space-y-5" data-testid="ae-summary-view">
          <div className="grid gap-4 md:grid-cols-5">
            <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">AEs</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{aeSummaries.length}</div></CardContent></Card>
            <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-emerald-600" style={{ letterSpacing: "-0.02em" }}>{fc(teamTotals.closedWon)}</div></CardContent></Card>
            <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-blue-600" style={{ letterSpacing: "-0.02em" }}>{fc(teamTotals.pipeline)}</div></CardContent></Card>
            <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Math Forecast</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-violet-600" style={{ letterSpacing: "-0.02em" }}>{fc(teamTotals.mathForecast)}</div></CardContent></Card>
            <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Total iARR</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{fc(teamTotals.totalIarr)}</div></CardContent></Card>
          </div>

          <Card className="apple-card">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  <Sparkles className="h-4 w-4 text-violet-500" />
                  AI Team Assessment
                </CardTitle>
                <Button variant="outline" size="sm" className="h-8 text-[12px] gap-1.5" onClick={generateTeamSummary} disabled={summaryLoading || aeSummaries.length === 0} data-testid="btn-generate-team-summary">
                  {summaryLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Brain className="h-3.5 w-3.5" />}
                  {summaryLoading ? "Analyzing..." : teamSummary ? "Refresh" : "Generate"}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {teamSummary ? (
                <p className="text-[13px] leading-relaxed text-foreground/90" data-testid="text-team-summary">{teamSummary}</p>
              ) : (
                <p className="text-[13px] text-muted-foreground/60 italic">Click Generate to get an AI-powered executive assessment of your team's pipeline health, top performers, and areas needing attention.</p>
              )}
            </CardContent>
          </Card>

          <Card className="apple-card overflow-hidden">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-[15px]">AE Scorecard</CardTitle>
                <div className="relative w-[240px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input placeholder="Search AEs..." value={summarySearch} onChange={e => setSummarySearch(e.target.value)} className="pl-9 h-8 text-[13px]" data-testid="input-ae-summary-search" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {summariesLoading ? (
                <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-indigo-500" /></div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full" data-testid="ae-scorecard-table">
                    <thead><tr className="border-b border-border/40 bg-muted/20">
                      <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">AE Name</th>
                      {([
                        { key: "accountCount" as const, label: "Accounts" },
                        { key: "oppCount" as const, label: "Opps" },
                        { key: "closedWon" as const, label: "Closed Won" },
                        { key: "committed" as const, label: "Committed" },
                        { key: "probable" as const, label: "Probable" },
                        { key: "upside" as const, label: "Upside" },
                        { key: "pipeline" as const, label: "Pipeline" },
                        { key: "mathForecast" as const, label: "Math Forecast" },
                        { key: "totalIarr" as const, label: "Total iARR" },
                      ]).map(col => (
                        <th key={col.key} className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer hover:text-foreground select-none" onClick={() => handleSort(col.key)} data-testid={`sort-${col.key}`}>
                          <span className="inline-flex items-center gap-1 justify-end">
                            {col.label}
                            {sortField === col.key && (sortDir === "desc" ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
                          </span>
                        </th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {filteredSummaries.length === 0 ? (
                        <tr><td colSpan={10} className="text-center py-16 text-muted-foreground text-[14px]">No AEs found</td></tr>
                      ) : filteredSummaries.map((ae, idx) => (
                        <tr key={ae.email || ae.name} className="border-b border-border/15 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/10 transition-colors cursor-pointer" onClick={() => { setSelectedAE(ae.email || ae.name); setAeSubTab("accounts"); setSearch(""); setDealFilter("All"); }} data-testid={`ae-row-${idx}`}>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/30">
                                <User className="h-4 w-4 text-indigo-600" />
                              </div>
                              <div>
                                <div className="text-[13px] font-semibold">{ae.name}</div>
                                {ae.email && <div className="text-[11px] text-muted-foreground">{ae.email}</div>}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums text-muted-foreground">{ae.accountCount}</td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums text-muted-foreground">{ae.oppCount}</td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-emerald-600">{fc(ae.closedWon)}</td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium">{fc(ae.committed)}</td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium">{fc(ae.probable)}</td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-amber-600">{fc(ae.upside)}</td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-blue-600">{fc(ae.pipeline)}</td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-semibold text-violet-600">{fc(ae.mathForecast)}</td>
                          <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-bold">{fc(ae.totalIarr)}</td>
                        </tr>
                      ))}
                    </tbody>
                    {filteredSummaries.length > 0 && (
                      <tfoot><tr className="bg-muted/30 border-t-2 border-border/40">
                        <td className="px-5 py-3 text-[12px] font-bold uppercase tracking-wide text-muted-foreground">Team Totals</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">—</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">—</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-emerald-600">{fc(teamTotals.closedWon)}</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(teamTotals.committed)}</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(teamTotals.probable)}</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-amber-600">{fc(teamTotals.upside)}</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-blue-600">{fc(teamTotals.pipeline)}</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-violet-600">{fc(teamTotals.mathForecast)}</td>
                        <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(teamTotals.totalIarr)}</td>
                      </tr></tfoot>
                    )}
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {selectedAE && selectedAEInfo && (
        <>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground hover:text-foreground" onClick={() => { setSelectedAE(""); setSearch(""); setDealFilter("All"); }} data-testid="btn-back-to-summary">
                <ChevronDown className="h-4 w-4 rotate-90" />
              </Button>
              <div>
                <h2 className="text-[20px] font-bold tracking-tight">{selectedAEInfo.name}'s Workspace</h2>
                <p className="text-[13px] text-muted-foreground">{selectedAEInfo.email}</p>
              </div>
            </div>
            {(aeSubTab === "accounts" || aeSubTab === "deals") && (
              <div className="relative w-[280px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input placeholder={aeSubTab === "accounts" ? "Search accounts..." : "Search deals..."} value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-8 text-[13px]" data-testid="input-ae-view-search" />
              </div>
            )}
          </div>

          <div className="inline-flex items-stretch rounded-xl border border-border/60 overflow-hidden shadow-sm bg-muted/30">
            {([
              { key: "accounts" as const, label: "Accounts", icon: Building2 },
              { key: "deals" as const, label: "Deals", icon: FileText },
              { key: "forecast" as const, label: "Forecast & Calendar", icon: CalendarDays },
            ]).map((tab, i) => (
              <button key={tab.key} onClick={() => { setAeSubTab(tab.key); setSearch(""); setDealFilter("All"); }} className={`relative flex items-center gap-2 px-5 py-2.5 text-[13px] font-semibold transition-all cursor-pointer ${aeSubTab === tab.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"} ${i > 0 ? "border-l border-border/40" : ""}`} data-testid={`ae-view-tab-${tab.key}`}>
                <tab.icon className="h-4 w-4" />{tab.label}
                {aeSubTab === tab.key && <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-indigo-600" />}
              </button>
            ))}
          </div>

          {(oppsLoading || accountsLoading) ? (
            <div className="flex items-center justify-center h-40"><Loader2 className="h-6 w-6 animate-spin text-indigo-500" /></div>
          ) : aeSubTab === "accounts" ? (
            <div className="space-y-6">
              <div className="grid gap-5 md:grid-cols-4">
                <Card className="apple-card"><CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Accounts</CardTitle></CardHeader><CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{aeAccounts.length}</div></CardContent></Card>
                <Card className="apple-card"><CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Closed Won</CardTitle></CardHeader><CardContent><div className="text-[32px] font-bold tracking-tight text-emerald-600" style={{ letterSpacing: "-0.02em" }}>{fc(aeAccounts.reduce((s, a) => s + a.closedWonIarr, 0))}</div></CardContent></Card>
                <Card className="apple-card"><CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Pipeline</CardTitle></CardHeader><CardContent><div className="text-[32px] font-bold tracking-tight text-blue-600" style={{ letterSpacing: "-0.02em" }}>{fc(aeAccounts.reduce((s, a) => s + (a.pipeline || 0), 0))}</div></CardContent></Card>
                <Card className="apple-card"><CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total ARR</CardTitle></CardHeader><CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{fc(aeAccounts.reduce((s, a) => s + a.totalIarr, 0))}</div></CardContent></Card>
              </div>
              <Card className="apple-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full" data-testid="ae-view-accounts-table">
                    <thead><tr className="border-b border-border/40">
                      <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account Name</th>
                      <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opps</th>
                      <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</th>
                      <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</th>
                      <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Total iARR</th>
                    </tr></thead>
                    <tbody>
                      {filteredAccounts.length === 0 ? (
                        <tr><td colSpan={5} className="text-center py-16 text-muted-foreground text-[14px]">No accounts found</td></tr>
                      ) : filteredAccounts.sort((a, b) => b.totalIarr - a.totalIarr).map(a => (
                        <tr key={a.accountKey} className="border-b border-border/20 hover:bg-muted/40 transition-colors">
                          <td className="px-6 py-4"><div className="flex items-center gap-3"><div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-50"><Building2 className="h-4 w-4 text-indigo-500" /></div><span className="text-[14px] font-medium">{a.accountName}</span></div></td>
                          <td className="px-4 py-4 text-right text-[14px] tabular-nums text-muted-foreground">{a.oppCount}</td>
                          <td className="px-4 py-4 text-right text-[14px] tabular-nums font-medium text-emerald-600">{fc(a.closedWonIarr)}</td>
                          <td className="px-4 py-4 text-right text-[14px] tabular-nums font-medium text-blue-600">{fc(a.pipeline || 0)}</td>
                          <td className="px-4 py-4 text-right text-[14px] tabular-nums font-semibold">{fc(a.totalIarr)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          ) : aeSubTab === "deals" ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="inline-flex items-center rounded-lg border border-border/60 overflow-hidden bg-muted/30">
                  {["All", "Closed Won", "Committed", "Probable", "Upside", "Pipeline"].map(cat => (
                    <button key={cat} onClick={() => setDealFilter(cat)} className={`px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${dealFilter === cat ? "bg-indigo-600 text-white" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"}`} data-testid={`ae-view-filter-${cat.toLowerCase().replace(/\s/g, "-")}`}>{cat}</button>
                  ))}
                </div>
              </div>
              <Card className="apple-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full" data-testid="ae-view-deals-table">
                    <thead><tr className="border-b border-border/40">
                      <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opportunity</th>
                      <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account</th>
                      <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">iARR</th>
                      <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Stage</th>
                      <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Forecast</th>
                      <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Close Date</th>
                      <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase"><span className="flex items-center gap-1">AI Risk <AlertTriangle className="h-3 w-3 text-amber-400" /></span></th>
                    </tr></thead>
                    <tbody>
                      {filteredDeals.length === 0 ? (
                        <tr><td colSpan={7} className="text-center py-12 text-muted-foreground text-[14px]">No deals match your filters</td></tr>
                      ) : filteredDeals.map(o => (
                        <tr key={o.opportunityId} className="border-b border-border/20 hover:bg-muted/30 transition-colors">
                          <td className="px-6 py-3"><div className="text-[13px] font-medium">{o.name}</div><div className="text-[11px] text-muted-foreground">{o.opportunityId}</div></td>
                          <td className="px-4 py-3 text-[13px]">{o.accountName || o.ultimateParentName}</td>
                          <td className="px-4 py-3 text-right text-[13px] font-semibold">{fc(o.iArr)}</td>
                          <td className="px-4 py-3"><Badge variant="outline" className={`text-[11px] ${stageBadgeClass(o.stage)}`}>{o.stage}</Badge></td>
                          <td className="px-4 py-3"><Badge variant="outline" className="text-[11px]">{o.forecastCategory || "—"}</Badge></td>
                          <td className="px-4 py-3 text-[13px] text-muted-foreground">{o.closeDate ? (parseCloseDate(o.closeDate)?.toLocaleDateString() ?? "—") : "—"}</td>
                          <td className="px-4 py-3"><span className="text-[11px] text-muted-foreground/50 italic">—</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredDeals.length > 0 && <div className="px-6 py-3 border-t border-border/30 flex items-center justify-between"><span className="text-[12px] text-muted-foreground">{filteredDeals.length} deal{filteredDeals.length !== 1 ? "s" : ""}</span><span className="text-[13px] font-bold tabular-nums">{fc(filteredDeals.reduce((s, o) => s + o.iArr, 0))}</span></div>}
              </Card>
            </div>
          ) : (
            <ForecastCalendarView opps={aeOpps} showOwner={false} testIdPrefix="ae-forecast" isLoading={oppsLoading} />
          )}
        </>
      )}
    </div>
  );
}

type RVPSummary = {
  userId: number; name: string; email: string;
  territoryGeo: string; territoryArea: string; territoryRegion: string;
  aeCount: number; accountCount: number; oppCount: number;
  closedWon: number; pipeline: number; committed: number;
  probable: number; upside: number; totalIarr: number; mathForecast: number;
};

function RVPViewTab() {
  const [selectedRVP, setSelectedRVP] = useState<RVPSummary | null>(null);
  const [summarySearch, setSummarySearch] = useState("");
  const [sortField, setSortField] = useState<keyof RVPSummary>("totalIarr");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [teamSummary, setTeamSummary] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const { toast } = useToast();

  const { data: rvpSummaries = [], isLoading } = useQuery<RVPSummary[]>({
    queryKey: ["/api/rvp/territory-rvp-summary"],
    queryFn: async () => { const res = await authFetch("/api/rvp/territory-rvp-summary"); if (!res.ok) return []; return res.json(); },
    staleTime: 60_000,
  });

  const { data: drillAeSummaries = [], isLoading: drillLoading } = useQuery<AESummary[]>({
    queryKey: ["/api/ae/territory-ae-summary", selectedRVP?.userId],
    queryFn: async () => {
      if (!selectedRVP) return [];
      const res = await authFetch(`/api/ae/territory-ae-summary?rvpUserId=${selectedRVP.userId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedRVP,
    staleTime: 30_000,
  });

  const generateRvpSummary = async () => {
    if (rvpSummaries.length === 0) return;
    setSummaryLoading(true);
    try {
      const res = await authFetch("/api/rvp/territory-rvp-team-summary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rvpSummaries }) });
      if (res.ok) { const data = await res.json(); setTeamSummary(data.summary); }
      else { toast({ title: "Failed to generate summary", description: "Please try again", variant: "destructive" }); }
    } catch { toast({ title: "Failed to generate summary", variant: "destructive" }); } finally { setSummaryLoading(false); }
  };

  const filteredSummaries = useMemo(() => {
    let list = [...rvpSummaries];
    if (summarySearch) { const s = summarySearch.toLowerCase(); list = list.filter(r => r.name.toLowerCase().includes(s) || r.territoryArea.toLowerCase().includes(s) || r.territoryRegion.toLowerCase().includes(s)); }
    list.sort((a, b) => {
      const aVal = a[sortField] as number, bVal = b[sortField] as number;
      return sortDir === "desc" ? bVal - aVal : aVal - bVal;
    });
    return list;
  }, [rvpSummaries, summarySearch, sortField, sortDir]);

  const handleSort = (field: keyof RVPSummary) => {
    if (sortField === field) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortField(field); setSortDir("desc"); }
  };

  const teamTotals = useMemo(() => {
    return rvpSummaries.reduce((t, r) => ({
      aeCount: t.aeCount + r.aeCount,
      totalIarr: t.totalIarr + r.totalIarr,
      closedWon: t.closedWon + r.closedWon,
      pipeline: t.pipeline + r.pipeline,
      committed: t.committed + r.committed,
      probable: t.probable + r.probable,
      upside: t.upside + r.upside,
      mathForecast: t.mathForecast + r.mathForecast,
    }), { aeCount: 0, totalIarr: 0, closedWon: 0, pipeline: 0, committed: 0, probable: 0, upside: 0, mathForecast: 0 });
  }, [rvpSummaries]);

  const drillTotals = useMemo(() => {
    return drillAeSummaries.reduce((t, ae) => ({
      totalIarr: t.totalIarr + ae.totalIarr,
      closedWon: t.closedWon + ae.closedWon,
      pipeline: t.pipeline + ae.pipeline,
      committed: t.committed + ae.committed,
      probable: t.probable + ae.probable,
      upside: t.upside + ae.upside,
      mathForecast: t.mathForecast + ae.mathForecast,
    }), { totalIarr: 0, closedWon: 0, pipeline: 0, committed: 0, probable: 0, upside: 0, mathForecast: 0 });
  }, [drillAeSummaries]);

  if (selectedRVP) {
    return (
      <div className="space-y-5" data-testid="rvp-drill-view">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground hover:text-foreground" onClick={() => setSelectedRVP(null)} data-testid="btn-back-to-rvp-summary">
            <ChevronDown className="h-4 w-4 rotate-90" />
          </Button>
          <div>
            <h2 className="text-[20px] font-bold tracking-tight">{selectedRVP.name}'s Territory</h2>
            <p className="text-[13px] text-muted-foreground">{selectedRVP.territoryArea || selectedRVP.territoryRegion || selectedRVP.territoryGeo || "—"} · {selectedRVP.email}</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-5">
          <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">AEs</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{drillAeSummaries.length}</div></CardContent></Card>
          <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-emerald-600" style={{ letterSpacing: "-0.02em" }}>{fc(drillTotals.closedWon)}</div></CardContent></Card>
          <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-blue-600" style={{ letterSpacing: "-0.02em" }}>{fc(drillTotals.pipeline)}</div></CardContent></Card>
          <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Math Forecast</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-violet-600" style={{ letterSpacing: "-0.02em" }}>{fc(drillTotals.mathForecast)}</div></CardContent></Card>
          <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Total iARR</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{fc(drillTotals.totalIarr)}</div></CardContent></Card>
        </div>

        <Card className="apple-card overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-[15px]">AE Scorecard — {selectedRVP.name}'s Team</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {drillLoading ? (
              <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-indigo-500" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full" data-testid="rvp-drill-ae-table">
                  <thead><tr className="border-b border-border/40 bg-muted/20">
                    <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">AE Name</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Accounts</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Opps</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Committed</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Probable</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Upside</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Math Forecast</th>
                    <th className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Total iARR</th>
                  </tr></thead>
                  <tbody>
                    {drillAeSummaries.length === 0 ? (
                      <tr><td colSpan={10} className="text-center py-16 text-muted-foreground text-[14px]">No AEs found in this territory</td></tr>
                    ) : drillAeSummaries.sort((a, b) => b.totalIarr - a.totalIarr).map((ae, idx) => (
                      <tr key={ae.email || ae.name} className="border-b border-border/15 hover:bg-muted/30 transition-colors" data-testid={`rvp-drill-ae-row-${idx}`}>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/30">
                              <User className="h-4 w-4 text-indigo-600" />
                            </div>
                            <div>
                              <div className="text-[13px] font-semibold">{ae.name}</div>
                              {ae.email && <div className="text-[11px] text-muted-foreground">{ae.email}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums text-muted-foreground">{ae.accountCount}</td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums text-muted-foreground">{ae.oppCount}</td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-emerald-600">{fc(ae.closedWon)}</td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium">{fc(ae.committed)}</td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium">{fc(ae.probable)}</td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-amber-600">{fc(ae.upside)}</td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-blue-600">{fc(ae.pipeline)}</td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-semibold text-violet-600">{fc(ae.mathForecast)}</td>
                        <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-bold">{fc(ae.totalIarr)}</td>
                      </tr>
                    ))}
                  </tbody>
                  {drillAeSummaries.length > 0 && (
                    <tfoot><tr className="bg-muted/30 border-t-2 border-border/40">
                      <td className="px-5 py-3 text-[12px] font-bold uppercase tracking-wide text-muted-foreground">Team Totals</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">—</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">—</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-emerald-600">{fc(drillTotals.closedWon)}</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(drillTotals.committed)}</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(drillTotals.probable)}</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-amber-600">{fc(drillTotals.upside)}</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-blue-600">{fc(drillTotals.pipeline)}</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-violet-600">{fc(drillTotals.mathForecast)}</td>
                      <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(drillTotals.totalIarr)}</td>
                    </tr></tfoot>
                  )}
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="rvp-view-tab">
      <div className="grid gap-4 md:grid-cols-5">
        <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">RVPs</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{rvpSummaries.length}</div></CardContent></Card>
        <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-emerald-600" style={{ letterSpacing: "-0.02em" }}>{fc(teamTotals.closedWon)}</div></CardContent></Card>
        <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-blue-600" style={{ letterSpacing: "-0.02em" }}>{fc(teamTotals.pipeline)}</div></CardContent></Card>
        <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Math Forecast</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight text-violet-600" style={{ letterSpacing: "-0.02em" }}>{fc(teamTotals.mathForecast)}</div></CardContent></Card>
        <Card className="apple-card"><CardHeader className="pb-1"><CardTitle className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Total iARR</CardTitle></CardHeader><CardContent><div className="text-[28px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{fc(teamTotals.totalIarr)}</div></CardContent></Card>
      </div>

      <Card className="apple-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-[15px]">
              <Sparkles className="h-4 w-4 text-violet-500" />
              AI RVP Team Assessment
            </CardTitle>
            <Button variant="outline" size="sm" className="h-8 text-[12px] gap-1.5" onClick={generateRvpSummary} disabled={summaryLoading || rvpSummaries.length === 0} data-testid="btn-generate-rvp-summary">
              {summaryLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Brain className="h-3.5 w-3.5" />}
              {summaryLoading ? "Analyzing..." : teamSummary ? "Refresh" : "Generate"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {teamSummary ? (
            <p className="text-[13px] leading-relaxed text-foreground/90" data-testid="text-rvp-team-summary">{teamSummary}</p>
          ) : (
            <p className="text-[13px] text-muted-foreground/60 italic">Click Generate to get an AI-powered executive assessment of your RVP team's territory performance and pipeline health.</p>
          )}
        </CardContent>
      </Card>

      <Card className="apple-card overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-[15px]">RVP Scorecard</CardTitle>
            <div className="relative w-[240px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input placeholder="Search RVPs..." value={summarySearch} onChange={e => setSummarySearch(e.target.value)} className="pl-9 h-8 text-[13px]" data-testid="input-rvp-summary-search" />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-indigo-500" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="rvp-scorecard-table">
                <thead><tr className="border-b border-border/40 bg-muted/20">
                  <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">RVP</th>
                  <th className="text-left px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Territory</th>
                  {([
                    { key: "aeCount" as const, label: "AEs" },
                    { key: "oppCount" as const, label: "Opps" },
                    { key: "closedWon" as const, label: "Closed Won" },
                    { key: "committed" as const, label: "Committed" },
                    { key: "probable" as const, label: "Probable" },
                    { key: "upside" as const, label: "Upside" },
                    { key: "pipeline" as const, label: "Pipeline" },
                    { key: "mathForecast" as const, label: "Math Forecast" },
                    { key: "totalIarr" as const, label: "Total iARR" },
                  ]).map(col => (
                    <th key={col.key} className="text-right px-4 py-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase cursor-pointer hover:text-foreground select-none" onClick={() => handleSort(col.key)} data-testid={`rvp-sort-${col.key}`}>
                      <span className="inline-flex items-center gap-1 justify-end">
                        {col.label}
                        {sortField === col.key && (sortDir === "desc" ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
                      </span>
                    </th>
                  ))}
                </tr></thead>
                <tbody>
                  {filteredSummaries.length === 0 ? (
                    <tr><td colSpan={12} className="text-center py-16 text-muted-foreground text-[14px]">No RVPs found</td></tr>
                  ) : filteredSummaries.map((r, idx) => (
                    <tr key={r.userId} className="border-b border-border/15 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/10 transition-colors cursor-pointer" onClick={() => setSelectedRVP(r)} data-testid={`rvp-row-${idx}`}>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-900/30">
                            <User className="h-4 w-4 text-violet-600" />
                          </div>
                          <div>
                            <div className="text-[13px] font-semibold">{r.name}</div>
                            {r.email && <div className="text-[11px] text-muted-foreground">{r.email}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[12px] text-muted-foreground">{r.territoryArea || r.territoryRegion || r.territoryGeo || "—"}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums text-muted-foreground">{r.aeCount}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums text-muted-foreground">{r.oppCount}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-emerald-600">{fc(r.closedWon)}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium">{fc(r.committed)}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium">{fc(r.probable)}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-amber-600">{fc(r.upside)}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-medium text-blue-600">{fc(r.pipeline)}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-semibold text-violet-600">{fc(r.mathForecast)}</td>
                      <td className="px-4 py-3.5 text-right text-[13px] tabular-nums font-bold">{fc(r.totalIarr)}</td>
                    </tr>
                  ))}
                </tbody>
                {filteredSummaries.length > 0 && (
                  <tfoot><tr className="bg-muted/30 border-t-2 border-border/40">
                    <td className="px-5 py-3 text-[12px] font-bold uppercase tracking-wide text-muted-foreground">Totals</td>
                    <td className="px-4 py-3 text-[12px] text-muted-foreground">—</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">{teamTotals.aeCount}</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">—</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-emerald-600">{fc(teamTotals.closedWon)}</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(teamTotals.committed)}</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(teamTotals.probable)}</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-amber-600">{fc(teamTotals.upside)}</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-blue-600">{fc(teamTotals.pipeline)}</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold text-violet-600">{fc(teamTotals.mathForecast)}</td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums font-bold">{fc(teamTotals.totalIarr)}</td>
                  </tr></tfoot>
                )}
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

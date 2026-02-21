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
} from "lucide-react";
import { ChallengesContent } from "./Challenges";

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
  const [gamifyToggle, setGamifyToggle] = useState(false);
  const [expandedCampaigns, setExpandedCampaigns] = useState<Set<number>>(new Set());
  const [gamifyOpen, setGamifyOpen] = useState(false);
  const [statusByPersonView, setStatusByPersonView] = useState(false);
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
    mutationFn: async ({ command, assignees, gamify }: { command: string; assignees: string[]; gamify: boolean }) => {
      const res = await apiRequest("POST", "/api/sell-more/campaigns", {
        command,
        assignees,
        gamify,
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
    const list = actionTab === "pending_review" ? pending : actionTab === "approved" ? approved : rejected;
    if (!search) return list;
    const s = search.toLowerCase();
    return list.filter(i =>
      i.accountName.toLowerCase().includes(s) ||
      i.messageSubject.toLowerCase().includes(s) ||
      (i.assignedToAe || "").toLowerCase().includes(s)
    );
  }, [actionTab, pending, approved, rejected, search]);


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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-amber-200 dark:border-amber-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{pending.length}</p>
                <p className="text-xs text-muted-foreground">Pending Review</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-200 dark:border-emerald-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{approved.length}</p>
                <p className="text-xs text-muted-foreground">Approved</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200 dark:border-red-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30">
                <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{rejected.length}</p>
                <p className="text-xs text-muted-foreground">Rejected</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-indigo-200 dark:border-indigo-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
                <Megaphone className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{campaigns.length}</p>
                <p className="text-xs text-muted-foreground">Campaigns</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={mainTab} onValueChange={setMainTab}>
        <TabsList>
          <TabsTrigger value="campaigns" className="gap-1.5" data-testid="tab-campaigns">
            <Megaphone className="h-3.5 w-3.5" />
            Call to Action
          </TabsTrigger>
          <TabsTrigger value="actions" className="gap-1.5" data-testid="tab-actions">
            <Target className="h-3.5 w-3.5" />
            Actions History and Status ({items.length})
          </TabsTrigger>
          <TabsTrigger value="plays" className="gap-1.5" data-testid="tab-plays">
            <Target className="h-3.5 w-3.5" />
            Sales Plays
          </TabsTrigger>
          <TabsTrigger value="deal-summary" className="gap-1.5" data-testid="tab-deal-summary">
            <Brain className="h-3.5 w-3.5" />
            AI Deal Summary
          </TabsTrigger>
          <TabsTrigger value="challenges" className="gap-1.5" data-testid="tab-challenges">
            <Trophy className="h-3.5 w-3.5" />
            Challenges
          </TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="mt-4 space-y-4">
          <Card className="border-indigo-200 dark:border-indigo-800/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-indigo-600" />
                New Call to Action
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={commandText}
                onChange={e => setCommandText(e.target.value)}
                placeholder='Example: "Apply price increase for all accounts under $2000 ARR" or "Schedule QBRs for accounts with no AI adoption"'
                className="min-h-[80px] text-sm"
                data-testid="input-campaign-command"
              />

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleAiAnalyze}
                  disabled={!commandText.trim() || aiAnalyzeMutation.isPending}
                  className="gap-1.5 border-purple-300 text-purple-700 hover:bg-purple-50 dark:border-purple-700 dark:text-purple-300 dark:hover:bg-purple-900/20"
                  data-testid="btn-ai-analyze"
                >
                  {aiAnalyzeMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Brain className="h-3.5 w-3.5" />
                  )}
                  {aiAnalyzeMutation.isPending ? "Analyzing..." : "AI Identify & Assign"}
                </Button>
                <span className="text-xs text-muted-foreground">
                  AI will analyze your command, find matching accounts, and suggest the right owners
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

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5" />
                    Assign To {selectedAssignees.length > 0 && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{selectedAssignees.length} selected</Badge>}
                  </label>
                  <div className="flex gap-1">
                    {selectedAssignees.length > 0 && (
                      <Button variant="ghost" size="sm" className="h-6 text-xs text-red-500 hover:text-red-700 px-2" onClick={() => setSelectedAssignees([])} data-testid="btn-clear-assignees">
                        Clear all
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={() => setShowAssigneePanel(!showAssigneePanel)} data-testid="btn-toggle-assignee-panel">
                      {showAssigneePanel ? <ChevronUp className="h-3 w-3 mr-1" /> : <ChevronDown className="h-3 w-3 mr-1" />}
                      {showAssigneePanel ? "Hide" : "Select people"}
                    </Button>
                  </div>
                </div>
                {selectedAssignees.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedAssignees.map(email => {
                      const u = allUsers.find(u => u.email === email);
                      const label = u ? `${u.firstName} ${u.lastName}` : email;
                      return (
                        <span key={email} className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300" data-testid={`assignee-badge-${email}`}>
                          <User className="h-3 w-3" />
                          {label}
                          <button onClick={() => setSelectedAssignees(prev => prev.filter(e => e !== email))} className="ml-0.5 hover:text-red-500">
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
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

              <div className="flex items-center gap-3 py-1">
                <label className="flex items-center gap-2 cursor-pointer" data-testid="toggle-gamify">
                  <CheckboxUI
                    checked={gamifyToggle}
                    onCheckedChange={(checked) => setGamifyToggle(!!checked)}
                  />
                  <span className="text-sm flex items-center gap-1.5">
                    <Trophy className="h-3.5 w-3.5 text-amber-500" />
                    Gamify this action
                  </span>
                </label>
                <span className="text-xs text-muted-foreground">Create a challenge for the leaderboard</span>
              </div>

              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  Describe the action you want your team to take. AI will identify qualifying accounts and assign tasks to the right owners.
                </p>
                <Button
                  onClick={handleSubmitCommand}
                  disabled={!commandText.trim() || campaignMutation.isPending}
                  className="gap-2 bg-indigo-600 hover:bg-indigo-700"
                  data-testid="btn-submit-command"
                >
                  {campaignMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Rocket className="h-4 w-4" />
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

        <TabsContent value="plays" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                className="h-9 pl-8 text-sm"
                placeholder="Search plays..."
                value={playsSearch}
                onChange={e => setPlaysSearch(e.target.value)}
                data-testid="input-search-plays"
              />
            </div>
            <Button
              onClick={() => {
                setEditingPlay(null);
                setPlayName("");
                setPlayDescription("");
                setPlayDialogOpen(true);
              }}
              className="gap-1.5 bg-indigo-600 hover:bg-indigo-700"
              data-testid="btn-new-play"
            >
              <Plus className="h-4 w-4" />
              New Play
            </Button>
          </div>

          {playsLoading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading...
            </div>
          ) : plays.filter(p => {
            if (!playsSearch) return true;
            const s = playsSearch.toLowerCase();
            return (p.name || "").toLowerCase().includes(s) || (p.description || "").toLowerCase().includes(s);
          }).length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <Target className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No sales plays found.</p>
                <p className="text-sm text-muted-foreground/70 mt-1">Create your first play to get started.</p>
              </CardContent>
            </Card>
          ) : (
            plays.filter(p => {
              if (!playsSearch) return true;
              const s = playsSearch.toLowerCase();
              return (p.name || "").toLowerCase().includes(s) || (p.description || "").toLowerCase().includes(s);
            }).map(play => (
              <Card key={play.id} className="hover:shadow-sm transition-shadow" data-testid={`play-card-${play.id}`}>
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Target className="h-4 w-4 text-indigo-500 shrink-0" />
                        <span className="font-semibold text-sm" data-testid={`text-play-name-${play.id}`}>{play.name}</span>
                      </div>
                      {play.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2 mb-2" data-testid={`text-play-description-${play.id}`}>
                          {play.description}
                        </p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        {play.createdByName && <span>By {play.createdByName}</span>}
                        {play.createdAt && (
                          <span>{new Date(play.createdAt).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingPlay(play);
                          setPlayName(play.name || "");
                          setPlayDescription(play.description || "");
                          setPlayDialogOpen(true);
                        }}
                        className="h-8 w-8 p-0"
                        data-testid={`btn-edit-play-${play.id}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletePlayId(play.id)}
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-red-600"
                        data-testid={`btn-delete-play-${play.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="deal-summary" className="mt-4">
          <DealSummaryTab />
        </TabsContent>

        <TabsContent value="challenges" className="mt-4">
          <ChallengesContent />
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

import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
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
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
  Trophy, Medal, Crown, Star, Flame, Target,
  Users, Plus, ChevronDown, ChevronUp, Clock,
  Loader2, Zap, TrendingUp, Award, Sparkles,
} from "lucide-react";

type ChallengeParticipant = {
  id: number;
  challengeId: number;
  tenantId: number;
  userId: number;
  userName: string;
  currentValue: number;
  targetValue: number;
  rank: number | null;
  badgeEarned: boolean;
  joinedAt: string;
  lastUpdatedAt: string;
};

type Challenge = {
  id: number;
  tenantId: number;
  title: string;
  description: string;
  metric: string;
  metricLabel: string;
  targetValue: number;
  challengeType: string;
  status: string;
  startDate: string;
  endDate: string;
  badgeEmoji: string;
  badgeName: string;
  createdById: number;
  createdByName: string;
  createdAt: string;
  participantCount: number;
  participants: ChallengeParticipant[];
};

const fmtCurrency = (v: number) =>
  `$${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

const fmtNumber = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: 0 });

const daysLeft = (end: string) => {
  const diff = new Date(end).getTime() - Date.now();
  const d = Math.ceil(diff / (1000 * 60 * 60 * 24));
  return d > 0 ? d : 0;
};

const progressPct = (current: number, target: number) =>
  target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

const BADGE_OPTIONS = [
  { emoji: "🏆", name: "Champion" },
  { emoji: "🔥", name: "On Fire" },
  { emoji: "⭐", name: "Star Seller" },
  { emoji: "🚀", name: "Rocket" },
  { emoji: "💎", name: "Diamond" },
  { emoji: "🎯", name: "Sharpshooter" },
  { emoji: "👑", name: "King/Queen" },
  { emoji: "⚡", name: "Lightning" },
];

const METRIC_OPTIONS = [
  { value: "closed_won_iarr", label: "Closed Won iARR ($)" },
  { value: "pipeline_created", label: "Pipeline Created ($)" },
  { value: "deals_closed", label: "Deals Closed (#)" },
  { value: "meetings_booked", label: "Meetings Booked (#)" },
  { value: "actions_completed", label: "Actions Completed (#)" },
  { value: "custom", label: "Custom Metric" },
];

const RANK_COLORS = [
  "from-amber-400 to-yellow-500",
  "from-gray-300 to-gray-400",
  "from-amber-600 to-amber-700",
];

const RANK_ICONS = [Crown, Medal, Award];

export function ChallengesContent() {
  return <ChallengesInner />;
}

export default function Challenges() {
  return (
    <div className="space-y-6 p-6" data-testid="challenges-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[Outfit] tracking-tight">Challenges & Leaderboards</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Compete, collaborate, and earn badges. Rise up the leaderboard!
          </p>
        </div>
      </div>
      <ChallengesInner />
    </div>
  );
}

function ChallengesInner() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [mainTab, setMainTab] = useState("active");
  const [createOpen, setCreateOpen] = useState(false);
  const [expandedChallenges, setExpandedChallenges] = useState<Set<number>>(new Set());

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newMetric, setNewMetric] = useState("closed_won_iarr");
  const [newMetricLabel, setNewMetricLabel] = useState("Closed Won iARR ($)");
  const [newTarget, setNewTarget] = useState("");
  const [newType, setNewType] = useState("individual");
  const [newStartDate, setNewStartDate] = useState("");
  const [newEndDate, setNewEndDate] = useState("");
  const [newBadgeIdx, setNewBadgeIdx] = useState(0);

  const { data: challenges = [], isLoading } = useQuery<Challenge[]>({
    queryKey: ["/api/challenges"],
    staleTime: 30_000,
  });

  const { data: myParticipations = [] } = useQuery<ChallengeParticipant[]>({
    queryKey: ["/api/challenges/my"],
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/challenges", data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/challenges"] });
      toast({ title: "Challenge created!" });
      setCreateOpen(false);
      resetForm();
    },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const joinMutation = useMutation({
    mutationFn: async (challengeId: number) => {
      const res = await apiRequest("POST", `/api/challenges/${challengeId}/join`);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/challenges"] });
      qc.invalidateQueries({ queryKey: ["/api/challenges/my"] });
      toast({ title: "You joined the challenge!" });
    },
    onError: (e: any) => toast({ title: "Failed to join", description: e.message, variant: "destructive" }),
  });

  const updateProgressMutation = useMutation({
    mutationFn: async ({ participantId, currentValue }: { participantId: number; currentValue: number }) => {
      const res = await apiRequest("PATCH", `/api/challenges/participants/${participantId}/progress`, { currentValue });
      return res.json();
    },
    onSuccess: (data: any) => {
      qc.invalidateQueries({ queryKey: ["/api/challenges"] });
      qc.invalidateQueries({ queryKey: ["/api/challenges/my"] });
      if (data.badgeEarned) {
        toast({ title: "Badge Earned! 🎉", description: "Congratulations! You've reached the target!" });
      } else {
        toast({ title: "Progress updated" });
      }
    },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/challenges/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/challenges"] });
      toast({ title: "Challenge deleted" });
    },
  });

  const activeChallenges = useMemo(() => challenges.filter(c => c.status === "active" && new Date(c.endDate) >= new Date()), [challenges]);
  const completedChallenges = useMemo(() => challenges.filter(c => c.status !== "active" || new Date(c.endDate) < new Date()), [challenges]);

  const myJoinedIds = useMemo(() => new Set(myParticipations.map(p => p.challengeId)), [myParticipations]);

  const badgesEarned = useMemo(() => {
    return myParticipations.filter(p => p.badgeEarned).length;
  }, [myParticipations]);

  const resetForm = () => {
    setNewTitle(""); setNewDesc(""); setNewMetric("closed_won_iarr");
    setNewMetricLabel("Closed Won iARR ($)"); setNewTarget("");
    setNewType("individual"); setNewStartDate(""); setNewEndDate(""); setNewBadgeIdx(0);
  };

  const handleCreate = () => {
    if (!newTitle || !newTarget || !newStartDate || !newEndDate) return;
    createMutation.mutate({
      title: newTitle,
      description: newDesc || newTitle,
      metric: newMetric,
      metricLabel: newMetricLabel,
      targetValue: newTarget,
      challengeType: newType,
      startDate: newStartDate,
      endDate: newEndDate,
      badgeEmoji: BADGE_OPTIONS[newBadgeIdx].emoji,
      badgeName: BADGE_OPTIONS[newBadgeIdx].name,
    });
  };

  const toggleExpand = (id: number) => {
    setExpandedChallenges(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const renderLeaderboard = (challenge: Challenge) => {
    const sorted = [...challenge.participants].sort((a, b) => b.currentValue - a.currentValue);
    return (
      <div className="mt-4 border-t pt-3 space-y-2">
        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Leaderboard</h4>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">No participants yet. Be the first to join!</p>
        ) : (
          sorted.map((p, i) => {
            const pct = progressPct(p.currentValue, p.targetValue);
            const RankIcon = i < 3 ? RANK_ICONS[i] : null;
            return (
              <div key={p.id} className="flex items-center gap-3 py-2" data-testid={`leaderboard-row-${p.id}`}>
                <div className="w-8 h-8 flex items-center justify-center shrink-0">
                  {i < 3 ? (
                    <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${RANK_COLORS[i]} flex items-center justify-center shadow-sm`}>
                      {RankIcon && <RankIcon className="h-4 w-4 text-white" />}
                    </div>
                  ) : (
                    <span className="text-sm font-bold text-muted-foreground">{i + 1}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">{p.userName}</span>
                    {p.badgeEarned && <span className="text-base" title="Badge earned!">{challenge.badgeEmoji}</span>}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${pct >= 100 ? 'bg-emerald-500' : pct >= 60 ? 'bg-indigo-500' : 'bg-amber-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium text-muted-foreground w-10 text-right">{pct}%</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold tabular-nums">
                    {challenge.metric.includes("iarr") || challenge.metric.includes("pipeline") ? fmtCurrency(p.currentValue) : fmtNumber(p.currentValue)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    of {challenge.metric.includes("iarr") || challenge.metric.includes("pipeline") ? fmtCurrency(p.targetValue) : fmtNumber(p.targetValue)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    );
  };

  const renderChallengeCard = (c: Challenge) => {
    const days = daysLeft(c.endDate);
    const isJoined = myJoinedIds.has(c.id);
    const myParticipation = myParticipations.find(p => p.challengeId === c.id);
    const topParticipant = c.participants.length > 0 ? [...c.participants].sort((a, b) => b.currentValue - a.currentValue)[0] : null;
    const isExpanded = expandedChallenges.has(c.id);
    const isEnded = new Date(c.endDate) < new Date();

    return (
      <Card key={c.id} className="hover:shadow-md transition-all" data-testid={`challenge-card-${c.id}`}>
        <CardContent className="py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-3xl">{c.badgeEmoji}</span>
                <div>
                  <h3 className="text-base font-bold">{c.title}</h3>
                  <p className="text-sm text-muted-foreground">{c.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 mt-3 flex-wrap">
                <div className="flex items-center gap-1.5 text-xs">
                  <Target className="h-3.5 w-3.5 text-indigo-500" />
                  <span className="font-medium">{c.metricLabel}</span>
                  <span className="text-muted-foreground">•</span>
                  <span className="font-semibold">
                    {c.metric.includes("iarr") || c.metric.includes("pipeline") ? fmtCurrency(c.targetValue) : fmtNumber(c.targetValue)} target
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <Users className="h-3.5 w-3.5 text-blue-500" />
                  <span className="font-medium">{c.participantCount}</span> participants
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  {isEnded ? (
                    <span className="text-red-500 font-medium">Ended</span>
                  ) : (
                    <span><span className="font-medium">{days}</span> days left</span>
                  )}
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.challengeType === 'team' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                  {c.challengeType === 'team' ? 'Team' : 'Individual'}
                </span>
              </div>

              {topParticipant && !isExpanded && (
                <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                  <Crown className="h-3.5 w-3.5 text-amber-500" />
                  <span>Leader: <span className="font-medium text-foreground">{topParticipant.userName}</span> — {c.metric.includes("iarr") || c.metric.includes("pipeline") ? fmtCurrency(topParticipant.currentValue) : fmtNumber(topParticipant.currentValue)}</span>
                </div>
              )}

              {myParticipation && !isExpanded && (
                <div className="mt-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden max-w-[200px]">
                      <div
                        className={`h-full rounded-full transition-all ${progressPct(myParticipation.currentValue, myParticipation.targetValue) >= 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                        style={{ width: `${progressPct(myParticipation.currentValue, myParticipation.targetValue)}%` }}
                      />
                    </div>
                    <span className="text-xs font-medium">{progressPct(myParticipation.currentValue, myParticipation.targetValue)}%</span>
                    {myParticipation.badgeEarned && <span className="text-base">{c.badgeEmoji}</span>}
                  </div>
                </div>
              )}

              {isExpanded && renderLeaderboard(c)}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isJoined && !isEnded && (
                <Button
                  size="sm"
                  onClick={() => joinMutation.mutate(c.id)}
                  disabled={joinMutation.isPending}
                  className="gap-1.5 bg-indigo-600 hover:bg-indigo-700"
                  data-testid={`btn-join-${c.id}`}
                >
                  {joinMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                  Join
                </Button>
              )}
              {isJoined && myParticipation && !isEnded && (
                <UpdateProgressButton
                  participation={myParticipation}
                  metric={c.metric}
                  onUpdate={(val) => updateProgressMutation.mutate({ participantId: myParticipation.id, currentValue: val })}
                  isPending={updateProgressMutation.isPending}
                />
              )}
              <Button variant="ghost" size="sm" onClick={() => toggleExpand(c.id)} className="h-8 w-8 p-0" data-testid={`btn-expand-challenge-${c.id}`}>
                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end">
        <Button onClick={() => setCreateOpen(true)} className="gap-2 bg-indigo-600 hover:bg-indigo-700" data-testid="btn-create-challenge">
          <Plus className="h-4 w-4" /> New Challenge
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-indigo-200 dark:border-indigo-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
                <Flame className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{activeChallenges.length}</p>
                <p className="text-xs text-muted-foreground">Active Challenges</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-200 dark:border-emerald-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
                <Users className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{myParticipations.length}</p>
                <p className="text-xs text-muted-foreground">My Challenges</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-200 dark:border-amber-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                <Trophy className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{badgesEarned}</p>
                <p className="text-xs text-muted-foreground">Badges Earned</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-purple-200 dark:border-purple-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{completedChallenges.length}</p>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {badgesEarned > 0 && (
        <Card className="bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20 border-amber-200 dark:border-amber-800/40">
          <CardContent className="py-4">
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-600" /> My Badges
            </h3>
            <div className="flex gap-3 flex-wrap">
              {myParticipations.filter(p => p.badgeEarned).map(p => {
                const ch = challenges.find(c => c.id === p.challengeId);
                return ch ? (
                  <div key={p.id} className="flex items-center gap-2 bg-white dark:bg-background rounded-lg px-3 py-2 border shadow-sm" data-testid={`badge-${p.id}`}>
                    <span className="text-2xl">{ch.badgeEmoji}</span>
                    <div>
                      <p className="text-xs font-bold">{ch.badgeName}</p>
                      <p className="text-[10px] text-muted-foreground">{ch.title}</p>
                    </div>
                  </div>
                ) : null;
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={mainTab} onValueChange={setMainTab}>
        <TabsList>
          <TabsTrigger value="active" className="gap-1.5" data-testid="tab-active-challenges">
            <Flame className="h-3.5 w-3.5" />
            Active ({activeChallenges.length})
          </TabsTrigger>
          <TabsTrigger value="completed" className="gap-1.5" data-testid="tab-completed-challenges">
            <Trophy className="h-3.5 w-3.5" />
            Completed ({completedChallenges.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-4 space-y-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading...
            </div>
          ) : activeChallenges.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <Trophy className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No active challenges.</p>
                <p className="text-sm text-muted-foreground/70 mt-1">Create a new challenge to get started!</p>
              </CardContent>
            </Card>
          ) : activeChallenges.map(renderChallengeCard)}
        </TabsContent>

        <TabsContent value="completed" className="mt-4 space-y-3">
          {completedChallenges.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <Star className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">No completed challenges yet.</p>
              </CardContent>
            </Card>
          ) : completedChallenges.map(renderChallengeCard)}
        </TabsContent>
      </Tabs>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-indigo-600" />
              Create New Challenge
            </DialogTitle>
            <DialogDescription>Set up a sales challenge to motivate your team.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Challenge Title</label>
              <Input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Q1 Pipeline Blitz" data-testid="input-challenge-title" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Description</label>
              <Textarea value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Push to close the quarter strong!" className="h-16" data-testid="input-challenge-desc" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Metric</label>
                <Select value={newMetric} onValueChange={v => {
                  setNewMetric(v);
                  const opt = METRIC_OPTIONS.find(o => o.value === v);
                  if (opt) setNewMetricLabel(opt.label);
                }}>
                  <SelectTrigger data-testid="select-metric"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METRIC_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Target Value</label>
                <Input type="number" value={newTarget} onChange={e => setNewTarget(e.target.value)} placeholder="100000" data-testid="input-target" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Start Date</label>
                <Input type="date" value={newStartDate} onChange={e => setNewStartDate(e.target.value)} data-testid="input-start-date" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">End Date</label>
                <Input type="date" value={newEndDate} onChange={e => setNewEndDate(e.target.value)} data-testid="input-end-date" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Type</label>
                <Select value={newType} onValueChange={setNewType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">Individual</SelectItem>
                    <SelectItem value="team">Team</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Badge</label>
                <div className="flex gap-1.5 flex-wrap">
                  {BADGE_OPTIONS.map((b, i) => (
                    <button
                      key={i}
                      onClick={() => setNewBadgeIdx(i)}
                      className={`text-xl p-1 rounded-lg border-2 transition-all ${newBadgeIdx === i ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 scale-110' : 'border-transparent hover:border-muted-foreground/30'}`}
                      title={b.name}
                      data-testid={`badge-option-${i}`}
                    >
                      {b.emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button
              onClick={handleCreate}
              disabled={!newTitle || !newTarget || !newStartDate || !newEndDate || createMutation.isPending}
              className="gap-1.5 bg-indigo-600 hover:bg-indigo-700"
              data-testid="btn-submit-challenge"
            >
              {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Create Challenge
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UpdateProgressButton({ participation, metric, onUpdate, isPending }: {
  participation: ChallengeParticipant;
  metric: string;
  onUpdate: (val: number) => void;
  isPending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(participation.currentValue.toString());

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setValue(participation.currentValue.toString()); setOpen(true); }} className="gap-1.5 text-xs" data-testid={`btn-update-progress-${participation.id}`}>
        <TrendingUp className="h-3.5 w-3.5" /> Update
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Progress</DialogTitle>
            <DialogDescription>Enter your current progress value.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">
                Current Value {metric.includes("iarr") || metric.includes("pipeline") ? "($)" : "(#)"}
              </label>
              <Input type="number" value={value} onChange={e => setValue(e.target.value)} data-testid="input-progress-value" />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all"
                  style={{ width: `${progressPct(parseFloat(value) || 0, participation.targetValue)}%` }}
                />
              </div>
              <span className="text-xs font-medium">{progressPct(parseFloat(value) || 0, participation.targetValue)}%</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              onClick={() => { onUpdate(parseFloat(value) || 0); setOpen(false); }}
              disabled={isPending}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              Save Progress
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

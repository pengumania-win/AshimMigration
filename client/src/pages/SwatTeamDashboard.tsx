import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import UserSelect from "@/components/UserSelect";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  ArrowLeft, Shield, AlertTriangle, Users, CheckCircle2, Clock, Plus,
  Trash2, Pencil, Bot, Send, Loader2, ChevronDown, ChevronUp, Circle,
  Target, Zap, Sparkles, User, Globe,
} from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  RED: "bg-red-500 text-white",
  YELLOW: "bg-amber-500 text-white",
  GREEN: "bg-green-500 text-white",
};

const SENTIMENT_COLORS: Record<string, string> = {
  positive: "bg-green-100 text-green-800",
  cautious: "bg-amber-100 text-amber-800",
  neutral: "bg-slate-100 text-slate-800",
  concerned: "bg-orange-100 text-orange-800",
  escalated: "bg-red-100 text-red-800",
};

const STATUS_CYCLE = ["RED", "YELLOW", "GREEN"];
const SENTIMENT_CYCLE = ["positive", "cautious", "neutral", "concerned", "escalated"];

const SEVERITY_COLORS: Record<string, string> = {
  critical: "bg-red-500 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-yellow-400 text-yellow-900",
  low: "bg-blue-400 text-white",
};

const RISK_STATUS_CYCLE = ["open", "mitigating", "resolved"];

const WS_STATUS_DOTS: Record<string, string> = {
  not_started: "bg-gray-400",
  in_progress: "bg-blue-500",
  blocked: "bg-red-500",
  completed: "bg-green-500",
};

const MEMBER_ROLES = ["FDE", "PS", "Engineering", "Product", "PM", "Sales", "Executive"];

export default function SwatTeamDashboard() {
  const [, params] = useRoute("/app/swat/:teamId");
  const [, navigate] = useLocation();
  const teamId = params?.teamId ? parseInt(params.teamId) : null;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading } = useQuery<any>({
    queryKey: ["/api/swat-teams", teamId],
    queryFn: async () => {
      const res = await fetch(`/api/swat-teams/${teamId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load SWAT team");
      return res.json();
    },
    enabled: !!teamId,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["/api/swat-teams", teamId] });

  const team = data?.team;

  const [briefOpen, setBriefOpen] = useState(true);
  const [editBrief, setEditBrief] = useState("");
  const [editAsk, setEditAsk] = useState("");
  const [editSponsor, setEditSponsor] = useState("");
  const [briefDirty, setBriefDirty] = useState(false);

  useEffect(() => {
    if (team && !briefDirty) {
      setEditBrief(team.executiveBrief || "");
      setEditAsk(team.executiveAsk || "");
      setEditSponsor(team.executiveSponsor || "");
    }
  }, [team?.executiveBrief, team?.executiveAsk, team?.executiveSponsor, briefDirty]);

  const [addingRisk, setAddingRisk] = useState(false);
  const [riskForm, setRiskForm] = useState({ title: "", severity: "high", execOwner: "", mitigationPlan: "" });

  const [addingWs, setAddingWs] = useState(false);
  const [wsForm, setWsForm] = useState({ title: "", ownerName: "", ownerRole: "", targetDate: "" });

  const [addingTaskWs, setAddingTaskWs] = useState<number | null>(null);
  const [taskForm, setTaskForm] = useState({ title: "", assigneeName: "", assigneeRole: "", dueDate: "" });

  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [editTaskTitle, setEditTaskTitle] = useState("");

  const [addingMember, setAddingMember] = useState(false);
  const [memberForm, setMemberForm] = useState({ name: "", role: "FDE", department: "", email: "", isLead: false });

  const [updateText, setUpdateText] = useState("");
  const [expandedUpdates, setExpandedUpdates] = useState<Set<number>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: string; id: number } | null>(null);

  const updateTeam = useMutation({
    mutationFn: async (body: any) => {
      await apiRequest("PATCH", `/api/swat-teams/${teamId}`, body);
    },
    onSuccess: () => { invalidate(); toast({ title: "Team updated" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const createWorkstream = useMutation({
    mutationFn: async (body: any) => { await apiRequest("POST", `/api/swat-teams/${teamId}/workstreams`, body); },
    onSuccess: () => { invalidate(); setAddingWs(false); setWsForm({ title: "", ownerName: "", ownerRole: "", targetDate: "" }); toast({ title: "Workstream created" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateWorkstream = useMutation({
    mutationFn: async ({ id, ...body }: any) => { await apiRequest("PATCH", `/api/swat-workstreams/${id}`, body); },
    onSuccess: () => { invalidate(); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteWorkstream = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/swat-workstreams/${id}`); },
    onSuccess: () => { invalidate(); setDeleteConfirm(null); toast({ title: "Workstream deleted" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const createTask = useMutation({
    mutationFn: async (body: any) => { await apiRequest("POST", `/api/swat-teams/${teamId}/tasks`, body); },
    onSuccess: () => { invalidate(); setAddingTaskWs(null); setTaskForm({ title: "", assigneeName: "", assigneeRole: "", dueDate: "" }); toast({ title: "Task created" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateTask = useMutation({
    mutationFn: async ({ id, ...body }: any) => { await apiRequest("PATCH", `/api/swat-tasks/${id}`, body); },
    onSuccess: () => { invalidate(); setEditingTaskId(null); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteTask = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/swat-tasks/${id}`); },
    onSuccess: () => { invalidate(); setDeleteConfirm(null); toast({ title: "Task deleted" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const createRisk = useMutation({
    mutationFn: async (body: any) => { await apiRequest("POST", `/api/swat-teams/${teamId}/risks`, body); },
    onSuccess: () => { invalidate(); setAddingRisk(false); setRiskForm({ title: "", severity: "high", execOwner: "", mitigationPlan: "" }); toast({ title: "Risk added" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateRisk = useMutation({
    mutationFn: async ({ id, ...body }: any) => { await apiRequest("PATCH", `/api/swat-risks/${id}`, body); },
    onSuccess: () => { invalidate(); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteRisk = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/swat-risks/${id}`); },
    onSuccess: () => { invalidate(); setDeleteConfirm(null); toast({ title: "Risk deleted" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const createMember = useMutation({
    mutationFn: async (body: any) => { await apiRequest("POST", `/api/swat-teams/${teamId}/members`, body); },
    onSuccess: () => { invalidate(); setAddingMember(false); setMemberForm({ name: "", role: "FDE", department: "", email: "", isLead: false }); toast({ title: "Member added" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMember = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/swat-members/${id}`); },
    onSuccess: () => { invalidate(); setDeleteConfirm(null); toast({ title: "Member removed" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const createUpdate = useMutation({
    mutationFn: async (body: any) => { await apiRequest("POST", `/api/swat-teams/${teamId}/updates`, body); },
    onSuccess: () => { invalidate(); setUpdateText(""); toast({ title: "Update posted" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const generateDigest = useMutation({
    mutationFn: async () => { await apiRequest("POST", `/api/swat-teams/${teamId}/generate-digest`); },
    onSuccess: () => { invalidate(); toast({ title: "Daily digest generated" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!team) {
    return (
      <div className="text-center py-20">
        <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground/30" />
        <p className="text-lg font-medium text-muted-foreground">SWAT Team not found</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/app/ruby")} data-testid="btn-back-fallback">Back to Accounts</Button>
      </div>
    );
  }

  const { workstreams = [], tasks = [], risks = [], members = [], updates = [] } = data;

  const cycleStatus = () => {
    const idx = STATUS_CYCLE.indexOf(team.status || "GREEN");
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    updateTeam.mutate({ status: next });
  };

  const cycleSentiment = () => {
    const idx = SENTIMENT_CYCLE.indexOf(team.clientSentiment || "neutral");
    const next = SENTIMENT_CYCLE[(idx + 1) % SENTIMENT_CYCLE.length];
    updateTeam.mutate({ clientSentiment: next });
  };

  const toggleUpdate = (id: number) => {
    setExpandedUpdates(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });
  };

  const getTasksForWorkstream = (wsId: number) => tasks.filter((t: any) => t.workstreamId === wsId);

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-7xl mx-auto" data-testid="swat-team-dashboard">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={() => navigate(-1 as any)} data-testid="btn-back">
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2" data-testid="text-team-title">
              <Shield className="h-5 w-5 text-primary" />
              {team.accountName && <span className="text-muted-foreground">{team.accountName} —</span>}
              {team.title || "SWAT Team"}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge
            className={`cursor-pointer select-none px-3 py-1 text-sm font-bold ${STATUS_COLORS[team.status] || STATUS_COLORS.GREEN}`}
            onClick={cycleStatus}
            data-testid="btn-cycle-status"
          >
            {team.status || "GREEN"}
          </Badge>
          <Badge
            className={`cursor-pointer select-none px-3 py-1 text-xs ${SENTIMENT_COLORS[team.clientSentiment] || SENTIMENT_COLORS.neutral}`}
            onClick={cycleSentiment}
            data-testid="btn-cycle-sentiment"
          >
            {team.clientSentiment || "neutral"}
          </Badge>
          {team.phase && (
            <Badge variant="outline" className="text-xs gap-1">
              <Target className="h-3 w-3" /> {team.phase}
            </Badge>
          )}
          {team.goLiveDate && (
            <Badge variant="outline" className="text-xs gap-1">
              <Clock className="h-3 w-3" /> Go-live: {new Date(team.goLiveDate).toLocaleDateString()}
            </Badge>
          )}
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 h-8"
            onClick={() => generateDigest.mutate()}
            disabled={generateDigest.isPending}
            data-testid="btn-generate-digest"
          >
            {generateDigest.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Generate Daily Digest
          </Button>
        </div>
      </div>

      {/* Executive Brief */}
      <Card data-testid="card-executive-brief">
        <CardHeader className="pb-2 cursor-pointer" onClick={() => setBriefOpen(!briefOpen)}>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe className="h-4 w-4 text-primary" />
              Executive Brief
            </CardTitle>
            {briefOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        </CardHeader>
        {briefOpen && (
          <CardContent className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Brief</label>
              <Textarea
                value={editBrief}
                onChange={e => { setEditBrief(e.target.value); setBriefDirty(true); }}
                rows={3}
                className="mt-1 text-sm"
                data-testid="input-executive-brief"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Executive Ask</label>
              <Textarea
                value={editAsk}
                onChange={e => { setEditAsk(e.target.value); setBriefDirty(true); }}
                rows={2}
                className="mt-1 text-sm"
                data-testid="input-executive-ask"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Executive Sponsor</label>
              <div className="mt-1">
                <UserSelect
                  value={editSponsor}
                  onValueChange={v => { setEditSponsor(v); setBriefDirty(true); }}
                  placeholder="Select sponsor..."
                  className="w-full"
                  data-testid="input-executive-sponsor"
                />
              </div>
            </div>
            <Button
              size="sm"
              disabled={!briefDirty || updateTeam.isPending}
              onClick={() => updateTeam.mutate({ executiveBrief: editBrief, executiveAsk: editAsk, executiveSponsor: editSponsor })}
              data-testid="btn-save-brief"
            >
              {updateTeam.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
              Save
            </Button>
          </CardContent>
        )}
      </Card>

      {/* Risk Register */}
      <Card data-testid="card-risk-register">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              Top Risks ({risks.length})
            </CardTitle>
            <Button variant="outline" size="sm" className="gap-1 h-7" onClick={() => setAddingRisk(true)} data-testid="btn-add-risk">
              <Plus className="h-3 w-3" /> Add Risk
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Risk</TableHead>
                  <TableHead className="w-[100px]">Severity</TableHead>
                  <TableHead className="w-[140px]">Exec Owner</TableHead>
                  <TableHead className="w-[110px]">Status</TableHead>
                  <TableHead className="w-[70px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {addingRisk && (
                  <TableRow className="bg-primary/5" data-testid="row-new-risk">
                    <TableCell>
                      <Input value={riskForm.title} onChange={e => setRiskForm(f => ({ ...f, title: e.target.value }))} placeholder="Risk title..." className="h-8 text-xs" data-testid="input-risk-title" />
                      <Input value={riskForm.mitigationPlan} onChange={e => setRiskForm(f => ({ ...f, mitigationPlan: e.target.value }))} placeholder="Mitigation plan..." className="h-8 text-xs mt-1" data-testid="input-risk-mitigation" />
                    </TableCell>
                    <TableCell>
                      <Select value={riskForm.severity} onValueChange={v => setRiskForm(f => ({ ...f, severity: v }))}>
                        <SelectTrigger className="h-8 text-xs" data-testid="select-risk-severity"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {["critical", "high", "medium", "low"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <UserSelect value={riskForm.execOwner} onValueChange={v => setRiskForm(f => ({ ...f, execOwner: v }))} placeholder="Owner..." className="h-8 text-xs w-full" data-testid="input-risk-owner" />
                    </TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">open</Badge></TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-green-600" onClick={() => createRisk.mutate(riskForm)} disabled={!riskForm.title || createRisk.isPending} data-testid="btn-save-risk">
                          {createRisk.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setAddingRisk(false)} data-testid="btn-cancel-risk">
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
                {risks.length === 0 && !addingRisk && (
                  <TableRow><TableCell colSpan={5} className="text-center py-4 text-sm text-muted-foreground/50">No risks logged</TableCell></TableRow>
                )}
                {risks.map((risk: any) => (
                  <TableRow key={risk.id} className="group" data-testid={`row-risk-${risk.id}`}>
                    <TableCell>
                      <p className="text-sm font-medium">{risk.title}</p>
                      {risk.mitigationPlan && <p className="text-xs text-muted-foreground mt-0.5">{risk.mitigationPlan}</p>}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={`cursor-pointer text-[10px] ${SEVERITY_COLORS[risk.severity] || SEVERITY_COLORS.medium}`}
                        onClick={() => {
                          const sevs = ["critical", "high", "medium", "low"];
                          const next = sevs[(sevs.indexOf(risk.severity) + 1) % sevs.length];
                          updateRisk.mutate({ id: risk.id, severity: next });
                        }}
                        data-testid={`btn-toggle-severity-${risk.id}`}
                      >
                        {risk.severity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">{risk.execOwner || "—"}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="cursor-pointer text-[10px]"
                        onClick={() => {
                          const next = RISK_STATUS_CYCLE[(RISK_STATUS_CYCLE.indexOf(risk.status) + 1) % RISK_STATUS_CYCLE.length];
                          updateRisk.mutate({ id: risk.id, status: next });
                        }}
                        data-testid={`btn-toggle-risk-status-${risk.id}`}
                      >
                        {risk.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {deleteConfirm?.type === "risk" && deleteConfirm.id === risk.id ? (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => deleteRisk.mutate(risk.id)} data-testid={`btn-confirm-delete-risk-${risk.id}`}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setDeleteConfirm(null)} data-testid={`btn-cancel-delete-risk-${risk.id}`}>
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive opacity-0 group-hover:opacity-100" onClick={() => setDeleteConfirm({ type: "risk", id: risk.id })} data-testid={`btn-delete-risk-${risk.id}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Workstreams + Tasks */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" /> Workstreams & Tasks
          </h2>
          <Button variant="outline" size="sm" className="gap-1 h-7" onClick={() => setAddingWs(true)} data-testid="btn-add-workstream">
            <Plus className="h-3 w-3" /> Add Workstream
          </Button>
        </div>

        {addingWs && (
          <Card className="border-primary/30 bg-primary/5" data-testid="card-new-workstream">
            <CardContent className="pt-4 space-y-2">
              <Input value={wsForm.title} onChange={e => setWsForm(f => ({ ...f, title: e.target.value }))} placeholder="Workstream title..." className="text-sm" data-testid="input-ws-title" />
              <div className="flex gap-2">
                <UserSelect value={wsForm.ownerName} onValueChange={v => setWsForm(f => ({ ...f, ownerName: v }))} placeholder="Owner name..." className="text-sm flex-1" data-testid="input-ws-owner" />
                <Input value={wsForm.ownerRole} onChange={e => setWsForm(f => ({ ...f, ownerRole: e.target.value }))} placeholder="Role..." className="text-sm w-32" data-testid="input-ws-role" />
                <Input type="date" value={wsForm.targetDate} onChange={e => setWsForm(f => ({ ...f, targetDate: e.target.value }))} className="text-sm w-40" data-testid="input-ws-target-date" />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => createWorkstream.mutate(wsForm)} disabled={!wsForm.title || createWorkstream.isPending} data-testid="btn-save-workstream">
                  {createWorkstream.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null} Save
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAddingWs(false)} data-testid="btn-cancel-workstream">Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {workstreams.length === 0 && !addingWs && (
          <Card><CardContent className="py-8 text-center text-sm text-muted-foreground/50">No workstreams yet. Click "Add Workstream" to get started.</CardContent></Card>
        )}

        {workstreams.map((ws: any) => {
          const wsTasks = getTasksForWorkstream(ws.id);
          return (
            <Card key={ws.id} data-testid={`card-workstream-${ws.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`h-3 w-3 rounded-full ${WS_STATUS_DOTS[ws.status] || WS_STATUS_DOTS.not_started}`} />
                    <CardTitle className="text-sm">{ws.title}</CardTitle>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {ws.ownerName && <span>{ws.ownerName}{ws.ownerRole ? ` (${ws.ownerRole})` : ""}</span>}
                    {ws.targetDate && <Badge variant="outline" className="text-[10px]"><Clock className="h-3 w-3 mr-1" />{new Date(ws.targetDate).toLocaleDateString()}</Badge>}
                    {deleteConfirm?.type === "ws" && deleteConfirm.id === ws.id ? (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" onClick={() => deleteWorkstream.mutate(ws.id)} data-testid={`btn-confirm-delete-ws-${ws.id}`}>
                          <CheckCircle2 className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setDeleteConfirm(null)} data-testid={`btn-cancel-delete-ws-${ws.id}`}>
                          <ArrowLeft className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive" onClick={() => setDeleteConfirm({ type: "ws", id: ws.id })} data-testid={`btn-delete-ws-${ws.id}`}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="rounded-md border">
                  <Table>
                    <TableBody>
                      {wsTasks.map((task: any) => (
                        <TableRow key={task.id} className={`group ${task.status === "completed" ? "opacity-50" : ""}`} data-testid={`row-task-${task.id}`}>
                          <TableCell className="w-[40px]">
                            {task.status === "blocked" ? (
                              <AlertTriangle className="h-4 w-4 text-red-500" />
                            ) : (
                              <Checkbox
                                checked={task.status === "completed"}
                                onCheckedChange={(checked) => updateTask.mutate({ id: task.id, status: checked ? "completed" : "not_started" })}
                                data-testid={`checkbox-task-${task.id}`}
                              />
                            )}
                          </TableCell>
                          <TableCell>
                            {editingTaskId === task.id ? (
                              <div className="flex gap-1">
                                <Input
                                  value={editTaskTitle}
                                  onChange={e => setEditTaskTitle(e.target.value)}
                                  className="h-7 text-xs"
                                  onKeyDown={e => { if (e.key === "Enter") { updateTask.mutate({ id: task.id, title: editTaskTitle }); } if (e.key === "Escape") setEditingTaskId(null); }}
                                  autoFocus
                                  data-testid={`input-edit-task-${task.id}`}
                                />
                                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => updateTask.mutate({ id: task.id, title: editTaskTitle })} data-testid={`btn-save-task-${task.id}`}>
                                  <CheckCircle2 className="h-3 w-3" />
                                </Button>
                              </div>
                            ) : (
                              <span
                                className={`text-sm cursor-pointer hover:text-primary ${task.status === "completed" ? "line-through" : ""}`}
                                onClick={() => { setEditingTaskId(task.id); setEditTaskTitle(task.title); }}
                                data-testid={`text-task-title-${task.id}`}
                              >
                                {task.title}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground w-[140px]">
                            {task.assigneeName || "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground w-[100px]">
                            {task.status === "completed" ? (
                              <span className="flex items-center gap-1 text-green-600"><CheckCircle2 className="h-3 w-3" /> completed</span>
                            ) : task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "—"}
                          </TableCell>
                          <TableCell className="w-[40px]">
                            {deleteConfirm?.type === "task" && deleteConfirm.id === task.id ? (
                              <div className="flex gap-1">
                                <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" onClick={() => deleteTask.mutate(task.id)} data-testid={`btn-confirm-delete-task-${task.id}`}>
                                  <CheckCircle2 className="h-3 w-3" />
                                </Button>
                                <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setDeleteConfirm(null)}>
                                  <ArrowLeft className="h-3 w-3" />
                                </Button>
                              </div>
                            ) : (
                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive opacity-0 group-hover:opacity-100" onClick={() => setDeleteConfirm({ type: "task", id: task.id })} data-testid={`btn-delete-task-${task.id}`}>
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                      {addingTaskWs === ws.id && (
                        <TableRow className="bg-primary/5" data-testid={`row-new-task-${ws.id}`}>
                          <TableCell></TableCell>
                          <TableCell>
                            <Input value={taskForm.title} onChange={e => setTaskForm(f => ({ ...f, title: e.target.value }))} placeholder="Task title..." className="h-7 text-xs" data-testid="input-task-title" />
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <UserSelect value={taskForm.assigneeName} onValueChange={v => setTaskForm(f => ({ ...f, assigneeName: v }))} placeholder="Assignee..." className="h-7 text-xs w-full" data-testid="input-task-assignee" />
                            </div>
                          </TableCell>
                          <TableCell>
                            <Input type="date" value={taskForm.dueDate} onChange={e => setTaskForm(f => ({ ...f, dueDate: e.target.value }))} className="h-7 text-xs" data-testid="input-task-due-date" />
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-green-600" onClick={() => createTask.mutate({ ...taskForm, workstreamId: ws.id })} disabled={!taskForm.title || createTask.isPending} data-testid="btn-save-task">
                                {createTask.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                              </Button>
                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setAddingTaskWs(null)} data-testid="btn-cancel-task">
                                <ArrowLeft className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
                <Button variant="ghost" size="sm" className="gap-1 mt-2 text-xs h-7" onClick={() => { setAddingTaskWs(ws.id); setTaskForm({ title: "", assigneeName: "", assigneeRole: "", dueDate: "" }); }} data-testid={`btn-add-task-${ws.id}`}>
                  <Plus className="h-3 w-3" /> Add Task
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Team Roster */}
      <Card data-testid="card-team-roster">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" />
              Team Roster ({members.length})
            </CardTitle>
            <Button variant="outline" size="sm" className="gap-1 h-7" onClick={() => setAddingMember(true)} data-testid="btn-add-member">
              <Plus className="h-3 w-3" /> Add Member
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {addingMember && (
            <div className="mb-4 p-3 border rounded-lg bg-primary/5 space-y-2" data-testid="form-add-member">
              <div className="flex gap-2">
                <UserSelect value={memberForm.name} onValueChange={v => setMemberForm(f => ({ ...f, name: v }))} placeholder="Select member..." className="text-sm flex-1" data-testid="input-member-name" />
                <Select value={memberForm.role} onValueChange={v => setMemberForm(f => ({ ...f, role: v }))}>
                  <SelectTrigger className="w-36 text-xs" data-testid="select-member-role"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MEMBER_ROLES.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input value={memberForm.department} onChange={e => setMemberForm(f => ({ ...f, department: e.target.value }))} placeholder="Department..." className="text-sm w-36" data-testid="input-member-department" />
              </div>
              <div className="flex gap-2 items-center">
                <Input value={memberForm.email} onChange={e => setMemberForm(f => ({ ...f, email: e.target.value }))} placeholder="Email..." className="text-sm" data-testid="input-member-email" />
                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <Checkbox checked={memberForm.isLead} onCheckedChange={(v) => setMemberForm(f => ({ ...f, isLead: !!v }))} data-testid="checkbox-member-lead" />
                  Lead
                </label>
                <Button size="sm" onClick={() => createMember.mutate(memberForm)} disabled={!memberForm.name || createMember.isPending} data-testid="btn-save-member">
                  {createMember.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null} Add
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAddingMember(false)} data-testid="btn-cancel-member">Cancel</Button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {members.map((m: any) => (
              <div key={m.id} className="group relative flex items-center gap-3 p-3 rounded-lg border bg-card hover:shadow-sm transition-shadow" data-testid={`card-member-${m.id}`}>
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                  {(m.name || "?").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium truncate">{m.name}</p>
                    {m.isLead && <Badge className="text-[9px] px-1 py-0 bg-amber-500 text-white">Lead</Badge>}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Badge variant="secondary" className="text-[10px]">{m.role}</Badge>
                    {m.department && <span className="text-[10px] text-muted-foreground truncate">{m.department}</span>}
                  </div>
                </div>
                {deleteConfirm?.type === "member" && deleteConfirm.id === m.id ? (
                  <div className="absolute top-1 right-1 flex gap-0.5">
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" onClick={() => deleteMember.mutate(m.id)} data-testid={`btn-confirm-delete-member-${m.id}`}>
                      <CheckCircle2 className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => setDeleteConfirm(null)}>
                      <ArrowLeft className="h-3 w-3" />
                    </Button>
                  </div>
                ) : (
                  <Button variant="ghost" size="sm" className="absolute top-1 right-1 h-6 w-6 p-0 text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive" onClick={() => setDeleteConfirm({ type: "member", id: m.id })} data-testid={`btn-delete-member-${m.id}`}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                )}
              </div>
            ))}
            {members.length === 0 && !addingMember && (
              <p className="col-span-full text-center py-4 text-sm text-muted-foreground/50">No team members yet</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Status Updates / Daily Digest History */}
      <Card data-testid="card-updates">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Status Updates & Digest History
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Textarea
              value={updateText}
              onChange={e => setUpdateText(e.target.value)}
              placeholder="Write a manual status update..."
              rows={2}
              className="text-sm"
              data-testid="input-update-text"
            />
            <div className="flex flex-col gap-1">
              <Button
                size="sm"
                onClick={() => createUpdate.mutate({ summary: updateText })}
                disabled={!updateText.trim() || createUpdate.isPending}
                className="gap-1"
                data-testid="btn-post-update"
              >
                {createUpdate.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Post
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => generateDigest.mutate()}
                disabled={generateDigest.isPending}
                className="gap-1 text-xs"
                data-testid="btn-generate-digest-bottom"
              >
                {generateDigest.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bot className="h-3 w-3" />}
                AI Digest
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {updates.length === 0 && (
              <p className="text-center py-4 text-sm text-muted-foreground/50">No updates yet</p>
            )}
            {[...updates].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((upd: any) => (
              <div key={upd.id} className="border rounded-lg p-3" data-testid={`card-update-${upd.id}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{new Date(upd.createdAt).toLocaleDateString()}</span>
                    {upd.authorName && <span className="font-medium">{upd.authorName}</span>}
                    {upd.isAiGenerated && <Badge className="text-[9px] px-1 py-0 bg-purple-500 text-white gap-0.5"><Bot className="h-2.5 w-2.5" /> AI</Badge>}
                    {upd.statusAtTime && <Badge className={`text-[9px] px-1 py-0 ${STATUS_COLORS[upd.statusAtTime] || ""}`}>{upd.statusAtTime}</Badge>}
                    {upd.sentimentAtTime && <Badge variant="outline" className="text-[9px]">{upd.sentimentAtTime}</Badge>}
                  </div>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => toggleUpdate(upd.id)} data-testid={`btn-toggle-update-${upd.id}`}>
                    {expandedUpdates.has(upd.id) ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </Button>
                </div>
                {expandedUpdates.has(upd.id) && (
                  <p className="mt-2 text-sm whitespace-pre-wrap" data-testid={`text-update-summary-${upd.id}`}>{upd.summary}</p>
                )}
                {!expandedUpdates.has(upd.id) && upd.summary && (
                  <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{upd.summary}</p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

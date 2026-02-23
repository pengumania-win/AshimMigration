import React, { useState } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  Calendar, 
  User, 
  Building2, 
  DollarSign, 
  AlertTriangle, 
  History, 
  CheckSquare, 
  MessageSquare, 
  ArrowLeft,
  MoreHorizontal,
  Tag,
  GraduationCap,
  Swords,
  ChevronDown,
  ChevronUp,
  Loader2,
  Bot,
} from "lucide-react";
import { format } from "date-fns";
import { Link } from "wouter";
import { authFetch } from "@/lib/queryClient";

const mockChecklist = [
  { id: 1, text: "Confirm budget holder", completed: true },
  { id: 2, text: "Send technical requirements", completed: true },
  { id: 3, text: "Schedule legal review", completed: false },
  { id: 4, text: "Finalize pricing proposal", completed: false },
];

export default function DealDetail() {
  const [match, params] = useRoute("/app/deal/:id");
  const dealId = params?.id;

  const queryClient = useQueryClient();

  const { data: deal, isLoading } = useQuery<any>({ queryKey: [`/api/opportunities/${dealId}`], enabled: !!dealId });
  const { data: activities = [] } = useQuery<any[]>({ queryKey: [`/api/opportunities/${dealId}/activities`], enabled: !!dealId });
  const { data: notes = [] } = useQuery<any[]>({ queryKey: [`/api/opportunities/${dealId}/notes`], enabled: !!dealId });
  const { data: history = [] } = useQuery<any[]>({ queryKey: [`/api/opportunities/${dealId}/history`], enabled: !!dealId });
  const { data: coachingSessions = [], isLoading: coachingLoading } = useQuery<any[]>({
    queryKey: [`/api/deal-coaching/sessions`, dealId],
    queryFn: async () => {
      const res = await authFetch(`/api/deal-coaching/sessions?opportunityId=${dealId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!dealId,
    staleTime: 30_000,
  });

  const [note, setNote] = useState("");
  const [checklist, setChecklist] = useState(mockChecklist);
  const [expandedSession, setExpandedSession] = useState<number | null>(null);
  const [sessionMessages, setSessionMessages] = useState<Record<number, any[]>>({});
  const [loadingSession, setLoadingSession] = useState<number | null>(null);

  const toggleSession = async (sessionId: number) => {
    if (expandedSession === sessionId) {
      setExpandedSession(null);
      return;
    }
    setExpandedSession(sessionId);
    if (!sessionMessages[sessionId]) {
      setLoadingSession(sessionId);
      try {
        const res = await authFetch(`/api/deal-coaching/sessions/${sessionId}`);
        if (res.ok) {
          const data = await res.json();
          setSessionMessages(prev => ({ ...prev, [sessionId]: data.messages || [] }));
        }
      } catch {} finally {
        setLoadingSession(null);
      }
    }
  };

  const saveNoteMutation = useMutation({
    mutationFn: (content: string) => apiRequest("POST", `/api/opportunities/${dealId}/notes`, { content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/opportunities/${dealId}/notes`] });
      setNote("");
    },
  });

  const formatCurrency = (val: number) => {
    if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
    return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  };

  const toggleChecklist = (id: number) => {
    setChecklist(checklist.map(item => 
      item.id === id ? { ...item, completed: !item.completed } : item
    ));
  };

  if (isLoading || !deal) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading deal...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link href="/app/pipeline">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <Building2 className="h-3 w-3" />
            {deal.accountName}
            <span className="text-xs">({deal.accountIdLong})</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight" data-testid="text-deal-name">{deal.name}</h1>
          <span className="text-xs font-mono text-muted-foreground" data-testid="text-deal-oppid">{deal.opportunityId}</span>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline" data-testid="button-log-activity">Log Activity</Button>
           <Button data-testid="button-edit-deal">Edit Deal</Button>
           <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">iARR</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-bold" data-testid="text-deal-iarr">{formatCurrency(deal.iArr)}</div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2 space-y-0">
             <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Stage</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
             <Badge 
               variant={deal.stage?.startsWith("Closed Won") ? "default" : deal.stage === "Closed Lost" || deal.stage === "Closed Merged" ? "destructive" : "outline"}
               className={deal.stage?.startsWith("Closed Won") ? "bg-emerald-100 text-emerald-800" : ""}
               data-testid="badge-deal-status"
             >
               {deal.stage}
             </Badge>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2 space-y-0">
             <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Forecast Category</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
             <Badge 
               variant="outline"
               className={
                 deal.forecastCategory === "Commit" ? "bg-blue-50 text-blue-700 border-blue-200" :
                 deal.forecastCategory === "Best Case" ? "bg-amber-50 text-amber-700 border-amber-200" :
                 "bg-slate-50 text-slate-600 border-slate-200"
               }
               data-testid="badge-deal-tag"
             >
               {deal.forecastCategory}
             </Badge>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2 space-y-0">
             <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Close Date</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
             <div className="text-xl font-bold" data-testid="text-deal-close-date">
               {deal.closeDate ? format(new Date(deal.closeDate), "MMM d") : "—"}
             </div>
          </CardContent>
        </Card>
        <Card className="shadow-sm border-l-4 border-l-primary">
          <CardHeader className="p-4 pb-2 space-y-0">
             <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Risk Score</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 flex items-center gap-2">
             <div className={`text-xl font-bold ${deal.riskScore > 60 ? "text-destructive" : ""}`} data-testid="text-deal-risk">{deal.riskScore}</div>
             {deal.riskScore > 60 && <AlertTriangle className="h-4 w-4 text-destructive" />}
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          
          {deal.riskScore > 30 && (
            <Card className="border-destructive/20 bg-destructive/5 shadow-sm">
              <CardHeader>
                <CardTitle className="text-destructive flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5" />
                  Risk Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                 <div className="space-y-3">
                   {deal.riskFactors && deal.riskFactors.length > 0 ? deal.riskFactors.map((factor: string, i: number) => (
                     <div key={i} className="flex items-start gap-2 text-sm">
                       <div className="mt-1 size-1.5 rounded-full bg-destructive shrink-0" />
                       <span>{factor}</span>
                     </div>
                   )) : (
                     <div className="text-sm text-muted-foreground">AI detected potential stalling pattern based on activity gap.</div>
                   )}
                 </div>
              </CardContent>
            </Card>
          )}

          {coachingSessions.length > 0 && (
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-violet-500" />
                  AI Agent Sessions
                  <Badge variant="secondary" className="text-[10px] ml-1">{coachingSessions.length}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {coachingSessions.map((s: any) => {
                  const isCompetitive = s.agentType === "competitive_analysis";
                  const isExpanded = expandedSession === s.id;
                  const msgs = sessionMessages[s.id] || [];
                  return (
                    <div key={s.id} className="border rounded-lg overflow-hidden" data-testid={`coaching-session-${s.id}`}>
                      <button
                        onClick={() => toggleSession(s.id)}
                        className="w-full text-left px-4 py-3 flex items-center justify-between hover:bg-muted/30 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isCompetitive ? (
                            <Swords className="h-4 w-4 text-orange-500 shrink-0" />
                          ) : (
                            <GraduationCap className="h-4 w-4 text-violet-500 shrink-0" />
                          )}
                          <Badge variant="outline" className={`text-[10px] px-1.5 shrink-0 ${
                            isCompetitive
                              ? "bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400"
                              : "bg-violet-50 text-violet-600 border-violet-200 dark:bg-violet-950/30 dark:text-violet-400"
                          }`}>
                            {isCompetitive ? "Competitive Analysis" : "Deal Coach"}
                          </Badge>
                          <Badge variant="outline" className={`text-[10px] px-1.5 shrink-0 ${
                            s.status === "completed"
                              ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                              : "bg-amber-50 text-amber-600 border-amber-200"
                          }`}>
                            {s.status === "completed" ? "Completed" : "In Progress"}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">
                            {format(new Date(s.createdAt), "MMM d, yyyy")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {s.likelihoodScore != null && (
                            <Badge variant="outline" className={`text-[10px] font-bold ${
                              s.likelihoodScore >= 80 ? "text-emerald-600 border-emerald-300" :
                              s.likelihoodScore >= 60 ? "text-amber-600 border-amber-300" :
                              "text-red-600 border-red-300"
                            }`}>
                              Score: {s.likelihoodScore}
                            </Badge>
                          )}
                          {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="border-t px-4 py-3 bg-muted/10 space-y-3 max-h-[500px] overflow-y-auto">
                          {loadingSession === s.id ? (
                            <div className="flex items-center justify-center py-6 gap-2 text-muted-foreground">
                              <Loader2 className="h-4 w-4 animate-spin" /> Loading session...
                            </div>
                          ) : msgs.length === 0 ? (
                            <p className="text-sm text-muted-foreground text-center py-4">No messages in this session.</p>
                          ) : (
                            msgs.map((m: any, i: number) => (
                              <div key={i} className={`flex gap-2 ${m.role === "user" ? "justify-end" : ""}`}>
                                {m.role === "assistant" && (
                                  <div className={`shrink-0 h-6 w-6 rounded-full flex items-center justify-center ${isCompetitive ? "bg-orange-100 dark:bg-orange-900/30" : "bg-violet-100 dark:bg-violet-900/30"}`}>
                                    {isCompetitive ? <Swords className="h-3 w-3 text-orange-600" /> : <GraduationCap className="h-3 w-3 text-violet-600" />}
                                  </div>
                                )}
                                <div className={`rounded-lg px-3 py-2 max-w-[85%] text-[13px] leading-relaxed ${
                                  m.role === "user"
                                    ? "bg-indigo-600 text-white"
                                    : "bg-muted/50 border border-border/30"
                                }`}>
                                  <div className="whitespace-pre-wrap">{m.content}</div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-muted-foreground" />
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative border-l border-border ml-2 pl-6 space-y-6">
                {activities.map((activity: any) => (
                   <div key={activity.id} className="relative">
                      <div className="absolute -left-[29px] top-1 size-3 rounded-full border-2 border-background bg-muted-foreground" />
                      <div className="flex items-center justify-between">
                         <h4 className="font-semibold text-sm">{activity.subject}</h4>
                         <span className="text-xs text-muted-foreground">{format(new Date(activity.activityDate), "MMM d")}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 capitalize">{activity.type} &bull; {activity.userName}</p>
                   </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm">
             <CardHeader>
               <CardTitle>Deal Changes</CardTitle>
             </CardHeader>
             <CardContent>
               <div className="space-y-4">
                 {history.map((change: any) => (
                   <div key={change.id} className="flex items-center justify-between text-sm py-2 border-b border-border/50 last:border-0">
                      <div className="grid gap-1">
                        <span className="font-medium text-foreground">{change.field} Changed</span>
                        <div className="flex items-center gap-2 text-muted-foreground text-xs">
                          <span className="line-through">{change.oldValue}</span>
                          <span>&rarr;</span>
                          <span className="text-foreground font-medium">{change.newValue}</span>
                        </div>
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <div>{format(new Date(change.changedAt), "MMM d")}</div>
                        <div>{change.changedBy}</div>
                      </div>
                   </div>
                 ))}
               </div>
             </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
           <Card className="shadow-sm">
             <CardHeader>
               <CardTitle className="flex items-center gap-2">
                 <CheckSquare className="h-5 w-5 text-primary" />
                 Next Steps
               </CardTitle>
             </CardHeader>
             <CardContent className="space-y-4">
               {checklist.map((item) => (
                 <div key={item.id} className="flex items-start gap-2">
                   <Checkbox 
                      id={`step-${item.id}`} 
                      checked={item.completed} 
                      onCheckedChange={() => toggleChecklist(item.id)}
                   />
                   <label 
                      htmlFor={`step-${item.id}`} 
                      className={`text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ${item.completed ? 'line-through text-muted-foreground' : ''}`}
                   >
                     {item.text}
                   </label>
                 </div>
               ))}
               <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground">
                 + Add Step
               </Button>
             </CardContent>
           </Card>

           <Card className="shadow-sm h-fit">
             <CardHeader>
               <CardTitle className="flex items-center gap-2">
                 <MessageSquare className="h-5 w-5 text-muted-foreground" />
                 Notes
               </CardTitle>
             </CardHeader>
             <CardContent className="space-y-4">
               <Textarea 
                 placeholder="Add a note..." 
                 value={note}
                 onChange={(e) => setNote(e.target.value)}
                 className="resize-none"
                 data-testid="input-deal-note"
               />
               <Button 
                 className="w-full" 
                 size="sm" 
                 disabled={!note || saveNoteMutation.isPending}
                 onClick={() => saveNoteMutation.mutate(note)}
                 data-testid="button-save-note"
               >
                 Save Note
               </Button>
               
               <div className="pt-4 space-y-4">
                 {notes.map((n: any) => (
                   <div key={n.id} className="bg-muted/30 p-3 rounded-lg text-sm space-y-2">
                      <p>{n.content}</p>
                      <div className="text-xs text-muted-foreground">{n.authorName} &bull; {format(new Date(n.createdAt), "MMM d, yyyy")}</div>
                   </div>
                 ))}
               </div>
             </CardContent>
           </Card>

           <Card className="shadow-sm">
             <CardHeader className="pb-2">
               <CardTitle className="text-sm uppercase text-muted-foreground">Territory</CardTitle>
             </CardHeader>
             <CardContent>
                <div className="space-y-1">
                  <div className="font-medium text-sm">{deal.territoryRegion || "Unassigned"}</div>
                  <div className="text-xs text-muted-foreground">{deal.territoryArea || ""}</div>
                  <div className="text-xs text-muted-foreground">{deal.territoryUltimateGeo || ""}</div>
                </div>
             </CardContent>
           </Card>
        </div>
      </div>
    </div>
  );
}

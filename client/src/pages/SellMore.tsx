import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
  Rocket, Search, Check, X, Trash2, Eye, Clipboard, Copy,
  Loader2, Zap, Bot, Mail, ChevronDown, ChevronUp, RefreshCw,
  CheckCircle2, XCircle, Clock, BarChart3,
} from "lucide-react";

type SellMoreItem = {
  id: number;
  tenantId: number;
  agentRunId: number | null;
  templateId: number | null;
  templateName: string;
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

const formatCurrency = (v: number) =>
  `$${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

const formatPercent = (v: number | null) =>
  v != null ? `${v.toFixed(2)}%` : "—";

export default function SellMore() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("pending_review");
  const [search, setSearch] = useState("");
  const [previewItem, setPreviewItem] = useState<SellMoreItem | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());
  const [copied, setCopied] = useState<number | null>(null);

  const { data: items = [], isLoading } = useQuery<SellMoreItem[]>({
    queryKey: ["/api/sell-more/items"],
    staleTime: 30_000,
  });

  const { data: agentTemplates = [] } = useQuery<any[]>({
    queryKey: ["/api/agent-actions/templates"],
    staleTime: 300_000,
  });

  const { data: accountsData } = useQuery<any>({
    queryKey: ["/api/ruby/accounts", { groupBy: "parent" }],
    staleTime: 60_000,
  });

  const sellMoreTemplate = useMemo(() =>
    agentTemplates.find((t: any) => t.category === "sell_more" && t.agentType === "territory" && t.isActive),
    [agentTemplates]
  );

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status, reviewNotes }: { id: number; status: string; reviewNotes?: string }) =>
      apiRequest("PATCH", `/api/sell-more/items/${id}/review`, { status, reviewNotes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sell-more/items"] });
      toast({ title: "Review saved" });
      setPreviewItem(null);
      setReviewNotes("");
    },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/sell-more/items/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sell-more/items"] });
      toast({ title: "Item deleted" });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const allAccounts = accountsData?.allAccounts || [];
      const accountsWithProducts = allAccounts.filter((a: any) => a.products != null);
      const res = await apiRequest("POST", "/api/sell-more/generate", {
        templateId: sellMoreTemplate?.id || null,
        accounts: accountsWithProducts.map((a: any) => ({
          id: a.ultimateParentIdLong,
          name: a.ultimateParentName,
          totalArr: a.totalArr,
          pipelineSum: a.pipelineSum,
          products: a.products,
          csm: a.csm,
          ae: a.ae,
          geo: a.geo,
          area: a.area,
        })),
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/sell-more/items"] });
      toast({
        title: "Messages generated",
        description: data.message || `Created ${data.items?.length || 0} items`,
      });
    },
    onError: (e: any) => toast({ title: "Generation failed", description: e.message, variant: "destructive" }),
  });

  const searchString = useSearch();
  const [, setLocation] = useLocation();
  const autoGenerateTriggered = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(searchString);
    if (params.get("generate") === "true" && !autoGenerateTriggered.current && accountsData && !generateMutation.isPending) {
      autoGenerateTriggered.current = true;
      setLocation("/app/sell-more", { replace: true });
      generateMutation.mutate();
    }
  }, [searchString, accountsData, generateMutation.isPending]);

  const pending = useMemo(() => items.filter(i => i.status === "pending_review"), [items]);
  const approved = useMemo(() => items.filter(i => i.status === "approved"), [items]);
  const rejected = useMemo(() => items.filter(i => i.status === "rejected"), [items]);

  const tabItems = useMemo(() => {
    const list = activeTab === "pending_review" ? pending : activeTab === "approved" ? approved : rejected;
    if (!search) return list;
    const s = search.toLowerCase();
    return list.filter(i =>
      i.accountName.toLowerCase().includes(s) ||
      i.messageSubject.toLowerCase().includes(s)
    );
  }, [activeTab, pending, approved, rejected, search]);

  const toggleExpand = (id: number) => {
    setExpandedCards(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleCopy = (item: SellMoreItem) => {
    navigator.clipboard.writeText(`Subject: ${item.messageSubject}\n\n${item.messageBody}`);
    setCopied(item.id);
    setTimeout(() => setCopied(null), 2000);
  };

  const statusIcon = (status: string) => {
    if (status === "approved") return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
    if (status === "rejected") return <XCircle className="h-4 w-4 text-red-500" />;
    return <Clock className="h-4 w-4 text-amber-500" />;
  };

  const statusBadge = (status: string) => {
    const variants: Record<string, string> = {
      pending_review: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
      approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
      rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    };
    const labels: Record<string, string> = { pending_review: "Pending Review", approved: "Approved", rejected: "Rejected" };
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${variants[status] || ""}`}>
        {statusIcon(status)}
        {labels[status] || status}
      </span>
    );
  };

  return (
    <div className="space-y-6 p-6" data-testid="sell-more-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-[Outfit] tracking-tight">Sell More</h1>
          <p className="text-sm text-muted-foreground mt-1">
            AI-generated marketing messages for product expansion. Review, approve, and send.
          </p>
        </div>
        <Button
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending || !accountsData}
          className="gap-2 bg-indigo-600 hover:bg-indigo-700"
          data-testid="btn-generate-messages"
        >
          {generateMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Zap className="h-4 w-4" />
          )}
          {generateMutation.isPending ? "Generating..." : "Generate Messages"}
        </Button>
      </div>

      <div className="grid grid-cols-4 gap-4">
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
                <BarChart3 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums">{items.length}</p>
                <p className="text-xs text-muted-foreground">Total Messages</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex items-center justify-between gap-4">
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
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              className="h-9 w-[240px] pl-8 text-sm"
              placeholder="Search account or subject..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              data-testid="input-search-sellmore"
            />
          </div>
        </div>

        {["pending_review", "approved", "rejected"].map(tab => (
          <TabsContent key={tab} value={tab} className="mt-4 space-y-3">
            {isLoading ? (
              <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading...
              </div>
            ) : tabItems.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    {tab === "pending_review" ? (
                      <>
                        <Rocket className="h-12 w-12 text-muted-foreground/30" />
                        <p className="text-muted-foreground">No pending messages.</p>
                        <p className="text-sm text-muted-foreground/70">Click "Generate Messages" to create outreach for accounts with low AI & App Testing adoption.</p>
                      </>
                    ) : (
                      <>
                        <Mail className="h-12 w-12 text-muted-foreground/30" />
                        <p className="text-muted-foreground">No {tab === "approved" ? "approved" : "rejected"} messages yet.</p>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ) : (
              tabItems.map(item => (
                <Card key={item.id} className="hover:shadow-sm transition-shadow" data-testid={`sellmore-card-${item.id}`}>
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Mail className="h-4 w-4 text-indigo-500 shrink-0" />
                          <span className="font-semibold text-sm truncate">{item.accountName}</span>
                          {statusBadge(item.status)}
                        </div>
                        <p className="text-sm font-medium text-foreground/80 mb-1">
                          {item.messageSubject}
                        </p>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          {item.accountArr != null && (
                            <span>ARR: {formatCurrency(item.accountArr)}</span>
                          )}
                          <span>AI: {formatPercent(item.accountAiPercent)}</span>
                          <span>App Test: {formatPercent(item.accountAppTestPercent)}</span>
                          <span>By {item.createdByName}</span>
                          {item.reviewedByName && (
                            <span>Reviewed by {item.reviewedByName}</span>
                          )}
                        </div>

                        {expandedCards.has(item.id) && (
                          <div className="mt-3 bg-muted/50 rounded-lg p-4 border">
                            <pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans">{item.messageBody}</pre>
                            {item.reviewNotes && (
                              <div className="mt-3 pt-3 border-t border-border">
                                <p className="text-xs font-medium text-muted-foreground mb-1">Review Notes:</p>
                                <p className="text-sm">{item.reviewNotes}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost" size="sm"
                          onClick={() => toggleExpand(item.id)}
                          className="h-8 w-8 p-0"
                          data-testid={`btn-expand-${item.id}`}
                        >
                          {expandedCards.has(item.id) ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost" size="sm"
                          onClick={() => handleCopy(item)}
                          className="h-8 w-8 p-0"
                          data-testid={`btn-copy-${item.id}`}
                        >
                          {copied === item.id ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost" size="sm"
                          onClick={() => { setPreviewItem(item); setReviewNotes(item.reviewNotes || ""); }}
                          className="h-8 w-8 p-0"
                          data-testid={`btn-preview-${item.id}`}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {item.status === "pending_review" && (
                          <>
                            <Button
                              variant="ghost" size="sm"
                              onClick={() => reviewMutation.mutate({ id: item.id, status: "approved" })}
                              className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                              disabled={reviewMutation.isPending}
                              data-testid={`btn-approve-${item.id}`}
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost" size="sm"
                              onClick={() => reviewMutation.mutate({ id: item.id, status: "rejected" })}
                              className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                              disabled={reviewMutation.isPending}
                              data-testid={`btn-reject-${item.id}`}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        <Button
                          variant="ghost" size="sm"
                          onClick={() => deleteMutation.mutate(item.id)}
                          className="h-8 w-8 p-0 text-muted-foreground hover:text-red-600"
                          data-testid={`btn-delete-${item.id}`}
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
        ))}
      </Tabs>

      <Dialog open={!!previewItem} onOpenChange={open => { if (!open) setPreviewItem(null); }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {previewItem && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-indigo-600" />
                  {previewItem.accountName}
                </DialogTitle>
                <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                  {statusBadge(previewItem.status)}
                  {previewItem.accountArr != null && <span>ARR: {formatCurrency(previewItem.accountArr)}</span>}
                  <span>AI: {formatPercent(previewItem.accountAiPercent)}</span>
                  <span>App Test: {formatPercent(previewItem.accountAppTestPercent)}</span>
                </div>
              </DialogHeader>

              <div className="space-y-4 mt-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">Subject</p>
                  <p className="font-medium">{previewItem.messageSubject}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">Message</p>
                  <div className="bg-muted/50 rounded-lg p-4 border">
                    <pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans">{previewItem.messageBody}</pre>
                  </div>
                </div>

                {previewItem.status === "pending_review" && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">Review Notes (optional)</p>
                    <Textarea
                      value={reviewNotes}
                      onChange={e => setReviewNotes(e.target.value)}
                      placeholder="Add notes about your decision..."
                      className="h-20"
                      data-testid="textarea-review-notes"
                    />
                  </div>
                )}

                {previewItem.reviewNotes && previewItem.status !== "pending_review" && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wider">Review Notes</p>
                    <p className="text-sm bg-muted/50 rounded-lg p-3">{previewItem.reviewNotes}</p>
                  </div>
                )}
              </div>

              <DialogFooter className="gap-2 mt-4">
                <Button variant="outline" onClick={() => handleCopy(previewItem)} className="gap-1.5" data-testid="btn-copy-preview">
                  {copied === previewItem.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied === previewItem.id ? "Copied" : "Copy"}
                </Button>
                {previewItem.status === "pending_review" && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => reviewMutation.mutate({ id: previewItem.id, status: "rejected", reviewNotes })}
                      disabled={reviewMutation.isPending}
                      className="gap-1.5 border-red-200 text-red-600 hover:bg-red-50"
                      data-testid="btn-reject-preview"
                    >
                      <X className="h-4 w-4" />
                      Reject
                    </Button>
                    <Button
                      onClick={() => reviewMutation.mutate({ id: previewItem.id, status: "approved", reviewNotes })}
                      disabled={reviewMutation.isPending}
                      className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                      data-testid="btn-approve-preview"
                    >
                      {reviewMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      Approve
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

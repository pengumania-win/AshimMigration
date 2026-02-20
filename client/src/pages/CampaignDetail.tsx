import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Card, CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
  ArrowLeft, Search, Check, X, Trash2, Eye, Copy,
  Loader2, Mail, ChevronDown, ChevronUp,
  CheckCircle2, XCircle, Clock, Megaphone, Users,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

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

type CampaignDetail = {
  id: number;
  tenantId: number;
  command: string;
  parsedCriteria: string | null;
  status: string;
  itemCount: number;
  approvedCount: number;
  rejectedCount: number;
  createdById: number;
  createdByName: string;
  createdAt: string;
  items: SellMoreItem[];
};

const fmtCurrency = (v: number) =>
  `$${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const fmtPct = (v: number | null) => v != null ? `${v.toFixed(2)}%` : "—";

export default function CampaignDetailPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [statusTab, setStatusTab] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());
  const [copied, setCopied] = useState<number | null>(null);
  const [previewItem, setPreviewItem] = useState<SellMoreItem | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [recipientInput, setRecipientInput] = useState("");

  const { data: campaign, isLoading } = useQuery<CampaignDetail>({
    queryKey: [`/api/sell-more/campaigns/${campaignId}`],
    staleTime: 30_000,
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status, reviewNotes, recipientEmails }: { id: number; status: string; reviewNotes?: string; recipientEmails?: string }) => {
      return apiRequest("PATCH", `/api/sell-more/items/${id}/review`, { status, reviewNotes, recipientEmails });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/sell-more/campaigns/${campaignId}`] });
      qc.invalidateQueries({ queryKey: ["/api/sell-more/items"] });
      qc.invalidateQueries({ queryKey: ["/api/sell-more/campaigns"] });
      toast({ title: "Review saved" });
      setPreviewItem(null);
      setReviewNotes("");
      setRecipientInput("");
    },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => apiRequest("DELETE", `/api/sell-more/items/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/sell-more/campaigns/${campaignId}`] });
      qc.invalidateQueries({ queryKey: ["/api/sell-more/items"] });
      qc.invalidateQueries({ queryKey: ["/api/sell-more/campaigns"] });
      toast({ title: "Item deleted" });
    },
  });

  const items = campaign?.items || [];
  const pending = useMemo(() => items.filter(i => i.status === "pending_review"), [items]);
  const approved = useMemo(() => items.filter(i => i.status === "approved"), [items]);
  const rejected = useMemo(() => items.filter(i => i.status === "rejected"), [items]);
  const pendingCount = pending.length;
  const approvalRate = items.length > 0 ? Math.round((approved.length / items.length) * 100) : 0;

  const filteredItems = useMemo(() => {
    let list = statusTab === "all" ? items : statusTab === "pending" ? pending : statusTab === "approved" ? approved : rejected;
    if (!search) return list;
    const s = search.toLowerCase();
    return list.filter(i =>
      i.accountName.toLowerCase().includes(s) ||
      i.messageSubject.toLowerCase().includes(s) ||
      (i.assignedToAe || "").toLowerCase().includes(s)
    );
  }, [statusTab, items, pending, approved, rejected, search]);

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
      <span data-testid={`status-badge-${status}`} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${variants[status] || ""}`}>
        {icons[status]}
        {labels[status] || status}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2" data-testid="campaign-detail-loading">
        <Loader2 className="h-6 w-6 animate-spin" /> Loading campaign...
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="p-6 space-y-4" data-testid="campaign-detail-not-found">
        <Button variant="ghost" onClick={() => setLocation("/app/mgr-workspace")} className="gap-2" data-testid="btn-back-not-found">
          <ArrowLeft className="h-4 w-4" /> Back to Mgr Workspace
        </Button>
        <Card>
          <CardContent className="py-16 text-center">
            <Megaphone className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">Campaign not found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6" data-testid="campaign-detail-page">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => setLocation("/app/mgr-workspace")} className="gap-1.5 text-muted-foreground hover:text-foreground" data-testid="btn-back">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
      </div>

      <div>
        <div className="flex items-center gap-2 mb-2">
          <Megaphone className="h-5 w-5 text-indigo-500" />
          <span className="text-xs text-muted-foreground">
            {new Date(campaign.createdAt).toLocaleDateString()} by {campaign.createdByName}
          </span>
        </div>
        <h1 className="text-xl font-bold font-[Outfit] tracking-tight leading-relaxed" data-testid="text-campaign-command">
          {campaign.command}
        </h1>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card className="border-indigo-200 dark:border-indigo-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
                <Users className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums" data-testid="text-total-items">{items.length}</p>
                <p className="text-xs text-muted-foreground">Total Items</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-200 dark:border-amber-800/40">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-2xl font-bold tabular-nums" data-testid="text-pending-count">{pendingCount}</p>
                <p className="text-xs text-muted-foreground">Pending</p>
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
                <p className="text-2xl font-bold tabular-nums" data-testid="text-approved-count">{approved.length}</p>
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
                <p className="text-2xl font-bold tabular-nums" data-testid="text-rejected-count">{rejected.length}</p>
                <p className="text-xs text-muted-foreground">Rejected</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {items.length > 0 && (
        <Card className="border-muted">
          <CardContent className="py-3">
            <div className="flex items-center gap-4">
              <span className="text-xs font-medium text-muted-foreground shrink-0">Approval Rate</span>
              <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden flex">
                {approved.length > 0 && (
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${(approved.length / items.length) * 100}%` }}
                    data-testid="bar-approved"
                  />
                )}
                {pendingCount > 0 && (
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${(pendingCount / items.length) * 100}%` }}
                    data-testid="bar-pending"
                  />
                )}
                {rejected.length > 0 && (
                  <div
                    className="h-full bg-red-400 transition-all"
                    style={{ width: `${(rejected.length / items.length) * 100}%` }}
                    data-testid="bar-rejected"
                  />
                )}
              </div>
              <span className="text-sm font-bold text-emerald-600 tabular-nums shrink-0" data-testid="text-approval-rate">{approvalRate}%</span>
            </div>
            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> {approved.length} Approved</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> {pendingCount} Pending</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" /> {rejected.length} Rejected</span>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={statusTab} onValueChange={setStatusTab}>
        <div className="flex items-center justify-between gap-4">
          <TabsList>
            <TabsTrigger value="all" className="gap-1.5" data-testid="tab-all">
              <Users className="h-3.5 w-3.5" />
              All ({items.length})
            </TabsTrigger>
            <TabsTrigger value="pending" className="gap-1.5" data-testid="tab-pending">
              <Clock className="h-3.5 w-3.5" />
              Pending ({pendingCount})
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
              placeholder="Search account, AE, or subject..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              data-testid="input-search-campaign"
            />
          </div>
        </div>

        {["all", "pending", "approved", "rejected"].map(tab => (
          <TabsContent key={tab} value={tab} className="mt-4 space-y-3">
            {filteredItems.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center">
                  <Mail className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">
                    {tab === "all" ? "No items in this campaign." :
                     tab === "pending" ? "No pending items." :
                     tab === "approved" ? "No approved items." : "No rejected items."}
                  </p>
                </CardContent>
              </Card>
            ) : (
              filteredItems.map(item => (
                <Card key={item.id} className="hover:shadow-sm transition-shadow" data-testid={`campaign-item-card-${item.id}`}>
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Mail className="h-4 w-4 text-indigo-500 shrink-0" />
                          <span className="font-semibold text-sm truncate" data-testid={`text-account-${item.id}`}>{item.accountName}</span>
                          {statusBadge(item.status)}
                          {item.assignedToAe && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" data-testid={`text-ae-${item.id}`}>
                              AE: {item.assignedToAe}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-foreground/80 mb-1" data-testid={`text-subject-${item.id}`}>{item.messageSubject}</p>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          {item.accountArr != null && <span>ARR: {fmtCurrency(item.accountArr)}</span>}
                          <span>AI: {fmtPct(item.accountAiPercent)}</span>
                          <span>App Test: {fmtPct(item.accountAppTestPercent)}</span>
                          {item.recipientEmails && <span className="text-indigo-600" data-testid={`text-recipients-${item.id}`}>To: {item.recipientEmails}</span>}
                        </div>

                        {expandedCards.has(item.id) && (
                          <div className="mt-3 space-y-3">
                            <div className="bg-muted/50 rounded-lg p-4 border">
                              <pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans" data-testid={`text-body-${item.id}`}>{item.messageBody}</pre>
                            </div>
                            {item.status === "pending_review" && (
                              <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">Recipient Email(s)</label>
                                <Input
                                  placeholder="name@customer.com, name2@customer.com"
                                  className="h-8 text-sm"
                                  defaultValue={item.recipientEmails || ""}
                                  onChange={e => {
                                    item.recipientEmails = e.target.value;
                                  }}
                                  data-testid={`input-email-${item.id}`}
                                />
                              </div>
                            )}
                            {item.reviewNotes && (
                              <div className="pt-2 border-t border-border">
                                <p className="text-xs font-medium text-muted-foreground mb-1">Review Notes:</p>
                                <p className="text-sm">{item.reviewNotes}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button variant="ghost" size="sm" onClick={() => toggleExpand(item.id)} className="h-8 w-8 p-0" data-testid={`btn-expand-${item.id}`}>
                          {expandedCards.has(item.id) ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleCopy(item)} className="h-8 w-8 p-0" data-testid={`btn-copy-${item.id}`}>
                          {copied === item.id ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => { setPreviewItem(item); setReviewNotes(item.reviewNotes || ""); setRecipientInput(item.recipientEmails || ""); }} className="h-8 w-8 p-0" data-testid={`btn-preview-${item.id}`}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        {item.status === "pending_review" && (
                          <>
                            <Button variant="ghost" size="sm" onClick={() => reviewMutation.mutate({ id: item.id, status: "approved", recipientEmails: item.recipientEmails || undefined })} className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" disabled={reviewMutation.isPending} data-testid={`btn-approve-${item.id}`}>
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => reviewMutation.mutate({ id: item.id, status: "rejected" })} className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50" disabled={reviewMutation.isPending} data-testid={`btn-reject-${item.id}`}>
                              <X className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => deleteMutation.mutate(item.id)} className="h-8 w-8 p-0 text-muted-foreground hover:text-red-600" data-testid={`btn-delete-${item.id}`}>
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

      <Dialog open={!!previewItem} onOpenChange={open => { if (!open) { setPreviewItem(null); setReviewNotes(""); setRecipientInput(""); } }}>
        {previewItem && (
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-indigo-500" />
                {previewItem.accountName}
                {statusBadge(previewItem.status)}
              </DialogTitle>
              <DialogDescription>
                {previewItem.assignedToAe && `AE: ${previewItem.assignedToAe} · `}
                Created by {previewItem.createdByName}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">Subject</p>
                <p className="text-sm font-medium" data-testid="preview-subject">{previewItem.messageSubject}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">Message Body</p>
                <div className="bg-muted/50 rounded-lg p-4 border">
                  <pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans" data-testid="preview-body">{previewItem.messageBody}</pre>
                </div>
              </div>
              {previewItem.status === "pending_review" && (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Recipient Email(s)</label>
                    <Input
                      value={recipientInput}
                      onChange={e => setRecipientInput(e.target.value)}
                      placeholder="name@customer.com"
                      className="h-9 text-sm"
                      data-testid="preview-input-email"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Review Notes (optional)</label>
                    <Textarea
                      value={reviewNotes}
                      onChange={e => setReviewNotes(e.target.value)}
                      placeholder="Add any notes..."
                      className="min-h-[60px] text-sm"
                      data-testid="preview-input-notes"
                    />
                  </div>
                </>
              )}
            </div>
            {previewItem.status === "pending_review" && (
              <DialogFooter className="gap-2">
                <Button
                  variant="outline"
                  onClick={() => reviewMutation.mutate({ id: previewItem.id, status: "rejected", reviewNotes: reviewNotes || undefined })}
                  disabled={reviewMutation.isPending}
                  className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50"
                  data-testid="preview-btn-reject"
                >
                  <XCircle className="h-4 w-4" /> Reject
                </Button>
                <Button
                  onClick={() => reviewMutation.mutate({ id: previewItem.id, status: "approved", reviewNotes: reviewNotes || undefined, recipientEmails: recipientInput || undefined })}
                  disabled={reviewMutation.isPending}
                  className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                  data-testid="preview-btn-approve"
                >
                  {reviewMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Approve
                </Button>
              </DialogFooter>
            )}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
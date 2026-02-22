import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  Building2,
  ArrowUpRight,
  Loader2,
  MessageSquare,
  Plus,
  CheckCircle2,
  Clock,
  Send,
  ChevronLeft,
  Mic,
  FileText,
  CalendarDays,
  ShieldCheck,
  AlertTriangle,
  Target,
  ChevronDown,
  GraduationCap,
  User,
  Bot,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { apiRequest, authFetch } from "@/lib/queryClient";

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeBold(text: string, boldClass?: string): string {
  const escaped = escapeHtml(text);
  if (boldClass) return escaped.replace(/\*\*(.*?)\*\*/g, `<strong class='${boldClass}'>$1</strong>`);
  return escaped.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
}

interface Account {
  ultimateParentIdLong: string;
  ultimateParentName: string;
  tier: string;
  totalArr: number;
  pipelineSum: number;
  closed: number;
  commit: number;
  probable: number;
  cwp: number;
  geo: string;
  area: string;
  territory: string;
  ae: string;
  csm: string;
  tam: string;
}

interface QmiSession {
  id: number;
  userName: string;
  territory: string | null;
  area: string | null;
  geo: string | null;
  status: string;
  summary: string | null;
  themes: string[];
  createdAt: string;
  completedAt: string | null;
  messages?: { id: number; role: string; content: string; createdAt: string }[];
}

function formatCompact(val: number): string {
  if (val < 0) return `-${formatCompact(Math.abs(val))}`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return `$${val.toFixed(0)}`;
}

const tierConfig: Record<string, { label: string; className: string }> = {
  ruby: { label: "Ruby", className: "bg-red-100 text-red-700 border-red-200" },
  emerald: { label: "Emerald", className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  topaz: { label: "Topaz", className: "bg-amber-100 text-amber-700 border-amber-200" },
};

function AccountsTab() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery<{ accounts?: Account[]; allAccounts?: Account[] }>({
    queryKey: ["/api/ruby/accounts"],
    queryFn: async () => {
      const res = await authFetch("/api/ruby/accounts");
      if (!res.ok) throw new Error("Failed to load accounts");
      return res.json();
    },
    staleTime: 60_000,
  });

  const accounts: Account[] = (data?.allAccounts || data?.accounts || (Array.isArray(data) ? data : [])) as Account[];
  const filtered = accounts.filter((a) =>
    (a.ultimateParentName || "").toLowerCase().includes(search.toLowerCase())
  );
  const totalArr = accounts.reduce((s, a) => s + (a.totalArr || 0), 0);
  const totalPipeline = accounts.reduce((s, a) => s + (a.pipelineSum || 0), 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="ae-accounts-loading">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-3" data-testid="kpi-cards">
        <Card className="apple-card" data-testid="kpi-total-accounts">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total Accounts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>{accounts.length}</div>
          </CardContent>
        </Card>
        <Card className="apple-card" data-testid="kpi-total-arr">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total ARR</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>{formatCompact(totalArr)}</div>
          </CardContent>
        </Card>
        <Card className="apple-card" data-testid="kpi-total-pipeline">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total Pipeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>{formatCompact(totalPipeline)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="relative" data-testid="search-container">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search accounts..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 h-10 rounded-xl border-border/60 bg-background shadow-sm text-[14px]"
          data-testid="input-search-accounts"
        />
      </div>

      <Card className="apple-card overflow-hidden" data-testid="accounts-table-card">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="accounts-table">
            <thead>
              <tr className="border-b border-border/40">
                <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account Name</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Tier</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Total ARR</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</th>
                <th className="text-center px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-muted-foreground text-[14px]" data-testid="text-no-results">
                    <Building2 className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />
                    No accounts found
                  </td>
                </tr>
              ) : (
                filtered.map((account) => {
                  const tier = tierConfig[(account.tier || "").toLowerCase()] || {
                    label: account.tier || "—",
                    className: "bg-gray-100 text-gray-700 border-gray-200",
                  };
                  const hasActivity = (account.closed || 0) > 0 || (account.pipelineSum || 0) > 0;
                  return (
                    <tr
                      key={account.ultimateParentIdLong}
                      className="border-b border-border/20 hover:bg-muted/40 cursor-pointer transition-colors group"
                      onClick={() => navigate(`/app/account?key=${account.ultimateParentIdLong}`)}
                      data-testid={`row-account-${account.ultimateParentIdLong}`}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-muted/60">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <span className="text-[14px] font-medium text-foreground group-hover:text-blue-600 transition-colors" data-testid={`text-account-name-${account.ultimateParentIdLong}`}>
                            {account.ultimateParentName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <Badge variant="outline" className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tier.className}`} data-testid={`badge-tier-${account.ultimateParentIdLong}`}>
                          {tier.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-semibold text-foreground tabular-nums">{formatCompact(account.totalArr || 0)}</span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-medium text-foreground tabular-nums">{formatCompact(account.pipelineSum || 0)}</span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-medium text-foreground tabular-nums">{formatCompact(account.closed || 0)}</span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${hasActivity ? "bg-emerald-500" : "bg-gray-300"}`} />
                          <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-blue-500 transition-colors" />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

interface MyOpp {
  opportunityId: string;
  name: string;
  accountName: string;
  accountIdLong: string;
  ultimateParentIdLong: string;
  ultimateParentName: string;
  stage: string;
  forecastCategory: string;
  type: string;
  dealType: string;
  iArr: number;
  closeDate: string;
  territoryUltimateGeo: string;
  territoryArea: string;
  territoryRegion: string;
}

interface MyAccount {
  accountKey: string;
  accountName: string;
  totalArr: number;
  pipeline: number;
  closedWon: number;
  committed: number;
  probable: number;
  upside: number;
  oppCount: number;
  opps: string[];
}

function MyOwnedAccountsTab() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");

  const { data: accounts = [], isLoading } = useQuery<MyAccount[]>({
    queryKey: ["/api/ae/my-accounts"],
    queryFn: async () => {
      const res = await authFetch("/api/ae/my-accounts");
      if (!res.ok) throw new Error("Failed to load accounts");
      return res.json();
    },
    staleTime: 60_000,
  });

  const filtered = accounts.filter(a => a.accountName.toLowerCase().includes(search.toLowerCase()));
  const totalArr = accounts.reduce((s, a) => s + a.totalArr, 0);
  const totalPipeline = accounts.reduce((s, a) => s + a.pipeline, 0);
  const totalClosedWon = accounts.reduce((s, a) => s + a.closedWon, 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="ae-owned-accounts-loading">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <Card className="apple-card">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Building2 className="h-12 w-12 text-muted-foreground/30 mb-4" />
          <h3 className="text-[16px] font-semibold text-foreground mb-2">No Owned Accounts Found</h3>
          <p className="text-[14px] text-muted-foreground max-w-md">
            Your account ownership data hasn't been loaded yet. Ask your admin to re-upload opportunity data with the "Opportunity Owner" column populated.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-4" data-testid="owned-kpi-cards">
        <Card className="apple-card" data-testid="kpi-owned-accounts">
          <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">My Accounts</CardTitle></CardHeader>
          <CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{accounts.length}</div></CardContent>
        </Card>
        <Card className="apple-card" data-testid="kpi-owned-arr">
          <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Closed Won</CardTitle></CardHeader>
          <CardContent><div className="text-[32px] font-bold tracking-tight text-emerald-600" style={{ letterSpacing: "-0.02em" }}>{formatCompact(totalClosedWon)}</div></CardContent>
        </Card>
        <Card className="apple-card" data-testid="kpi-owned-pipeline">
          <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Pipeline</CardTitle></CardHeader>
          <CardContent><div className="text-[32px] font-bold tracking-tight text-blue-600" style={{ letterSpacing: "-0.02em" }}>{formatCompact(totalPipeline)}</div></CardContent>
        </Card>
        <Card className="apple-card" data-testid="kpi-owned-total-arr">
          <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total ARR</CardTitle></CardHeader>
          <CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{formatCompact(totalArr)}</div></CardContent>
        </Card>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search my accounts..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 h-10 rounded-xl border-border/60 bg-background shadow-sm text-[14px]" data-testid="input-search-owned-accounts" />
      </div>

      <Card className="apple-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="owned-accounts-table">
            <thead>
              <tr className="border-b border-border/40">
                <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account Name</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opps</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Committed</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Probable</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Upside</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-16 text-muted-foreground text-[14px]"><Building2 className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />No accounts match</td></tr>
              ) : (
                filtered.sort((a, b) => b.pipeline - a.pipeline).map(acct => (
                  <tr key={acct.accountKey} className="border-b border-border/20 hover:bg-muted/40 cursor-pointer transition-colors group" onClick={() => navigate(`/app/account?key=${acct.accountKey}`)} data-testid={`row-owned-account-${acct.accountKey}`}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-50"><Building2 className="h-4 w-4 text-indigo-500" /></div>
                        <span className="text-[14px] font-medium text-foreground group-hover:text-blue-600 transition-colors">{acct.accountName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right text-[14px] tabular-nums text-muted-foreground">{acct.oppCount}</td>
                    <td className="px-4 py-4 text-right text-[14px] tabular-nums font-medium text-emerald-600">{formatCompact(acct.closedWon)}</td>
                    <td className="px-4 py-4 text-right text-[14px] tabular-nums">{formatCompact(acct.committed)}</td>
                    <td className="px-4 py-4 text-right text-[14px] tabular-nums">{formatCompact(acct.probable)}</td>
                    <td className="px-4 py-4 text-right text-[14px] tabular-nums">{formatCompact(acct.upside)}</td>
                    <td className="px-4 py-4 text-right text-[14px] tabular-nums font-medium text-blue-600">{formatCompact(acct.pipeline)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function MyOpportunitiesTab() {
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showCreateDeal, setShowCreateDeal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<{ stage: string; forecastCategory: string; type: string; account: string; closeDateFrom: string; closeDateTo: string }>({ stage: "", forecastCategory: "", type: "", account: "", closeDateFrom: "", closeDateTo: "" });
  const [dealForm, setDealForm] = useState({ name: "", iArr: "", closeDate: "", stage: "Pipeline", forecastCategory: "Pipeline", type: "New Business" });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: opps = [], isLoading } = useQuery<MyOpp[]>({
    queryKey: ["/api/ae/my-opportunities"],
    queryFn: async () => {
      const res = await authFetch("/api/ae/my-opportunities");
      if (!res.ok) throw new Error("Failed to load opportunities");
      return res.json();
    },
    staleTime: 60_000,
  });

  const createDealMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await apiRequest("POST", "/api/ae/create-deal", payload);
      if (!res.ok) throw new Error("Failed to create deal");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Deal Created", description: "New deal has been created successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/ae/my-opportunities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ae/my-accounts"] });
      setShowCreateDeal(false);
      setSelectedIds(new Set());
      setDealForm({ name: "", iArr: "", closeDate: "", stage: "Pipeline", forecastCategory: "Pipeline", type: "New Business" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create deal", variant: "destructive" });
    },
  });

  const uniqueStages = Array.from(new Set(opps.map(o => o.stage).filter(Boolean))).sort();
  const uniqueForecasts = Array.from(new Set(opps.map(o => o.forecastCategory).filter(Boolean))).sort();
  const uniqueTypes = Array.from(new Set(opps.map(o => o.type).filter(Boolean))).sort();
  const uniqueAccounts = Array.from(new Set(opps.map(o => o.accountName || o.ultimateParentName).filter(Boolean))).sort();
  const activeFilterCount = [filters.stage, filters.forecastCategory, filters.type, filters.account, filters.closeDateFrom, filters.closeDateTo].filter(Boolean).length;

  const filtered = opps.filter(o => {
    if (search && !o.name.toLowerCase().includes(search.toLowerCase()) && !(o.accountName || "").toLowerCase().includes(search.toLowerCase())) return false;
    if (filters.stage && o.stage !== filters.stage) return false;
    if (filters.forecastCategory && o.forecastCategory !== filters.forecastCategory) return false;
    if (filters.type && o.type !== filters.type) return false;
    if (filters.account) {
      const oppAcct = (o.accountName || o.ultimateParentName || "").trim().toLowerCase();
      if (oppAcct !== filters.account.trim().toLowerCase()) return false;
    }
    if (filters.closeDateFrom) {
      if (!o.closeDate) return false;
      const cd = new Date(o.closeDate).getTime();
      const from = new Date(filters.closeDateFrom).getTime();
      if (isNaN(cd) || cd < from) return false;
    }
    if (filters.closeDateTo) {
      if (!o.closeDate) return false;
      const cd = new Date(o.closeDate).getTime();
      const to = new Date(filters.closeDateTo).getTime();
      if (isNaN(cd) || cd > to) return false;
    }
    return true;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map(o => o.opportunityId)));
    }
  };

  const selectedOpps = opps.filter(o => selectedIds.has(o.opportunityId));
  const selectedAccounts = Array.from(new Set(selectedOpps.map(o => o.ultimateParentName || o.accountName)));
  const selectedTotal = selectedOpps.reduce((s, o) => s + o.iArr, 0);

  const handleCreateDeal = () => {
    const firstSelected = selectedOpps[0];
    createDealMutation.mutate({
      name: dealForm.name,
      accountName: selectedAccounts.join(" + "),
      accountIdLong: firstSelected?.accountIdLong,
      ultimateParentIdLong: firstSelected?.ultimateParentIdLong,
      ultimateParentName: selectedAccounts.join(" + "),
      iArr: dealForm.iArr || selectedTotal,
      closeDate: dealForm.closeDate,
      stage: dealForm.stage,
      forecastCategory: dealForm.forecastCategory,
      type: dealForm.type,
      linkedOpportunityIds: Array.from(selectedIds),
      territoryUltimateGeo: firstSelected?.territoryUltimateGeo,
      territoryArea: firstSelected?.territoryArea,
      territoryRegion: firstSelected?.territoryRegion,
    });
  };

  const stageBadge = (stage: string) => {
    if (stage === "Closed Won Booked" || stage === "Closed Won Pending") return "bg-emerald-100 text-emerald-700 border-emerald-200";
    if (stage.toLowerCase().includes("closed") || stage.toLowerCase().includes("lost")) return "bg-red-100 text-red-700 border-red-200";
    return "bg-blue-100 text-blue-700 border-blue-200";
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="ae-opps-loading">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (opps.length === 0) {
    return (
      <Card className="apple-card">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <FileText className="h-12 w-12 text-muted-foreground/30 mb-4" />
          <h3 className="text-[16px] font-semibold text-foreground mb-2">No Opportunities Found</h3>
          <p className="text-[14px] text-muted-foreground max-w-md">
            Your opportunity ownership data hasn't been loaded yet. Ask your admin to re-upload opportunity data with the "Opportunity Owner" column populated.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-3" data-testid="opps-kpi-cards">
        <Card className="apple-card">
          <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">My Opportunities</CardTitle></CardHeader>
          <CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{opps.length}</div></CardContent>
        </Card>
        <Card className="apple-card">
          <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total Value</CardTitle></CardHeader>
          <CardContent><div className="text-[32px] font-bold tracking-tight text-blue-600" style={{ letterSpacing: "-0.02em" }}>{formatCompact(opps.reduce((s, o) => s + o.iArr, 0))}</div></CardContent>
        </Card>
        <Card className="apple-card">
          <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Unique Accounts</CardTitle></CardHeader>
          <CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{new Set(opps.map(o => o.ultimateParentIdLong || o.accountIdLong)).size}</div></CardContent>
        </Card>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search opportunities or accounts..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 h-10 rounded-xl border-border/60 bg-background shadow-sm text-[14px]" data-testid="input-search-opps" />
          </div>
          <Button variant="outline" onClick={() => setShowFilters(f => !f)} className={`h-10 px-4 rounded-xl gap-2 text-[13px] font-semibold ${showFilters || activeFilterCount > 0 ? "border-indigo-300 bg-indigo-50 text-indigo-700" : ""}`} data-testid="button-toggle-filters">
            <SlidersHorizontal className="h-4 w-4" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </Button>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setFilters({ stage: "", forecastCategory: "", type: "", account: "", closeDateFrom: "", closeDateTo: "" })} className="h-10 px-3 rounded-xl text-[13px] text-muted-foreground hover:text-foreground gap-1" data-testid="button-clear-filters">
              <X className="h-3.5 w-3.5" /> Clear
            </Button>
          )}
          {selectedIds.size > 0 && (
            <Button onClick={() => setShowCreateDeal(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white h-10 px-5 rounded-xl gap-2" data-testid="button-create-deal">
              <Plus className="h-4 w-4" /> Create Deal ({selectedIds.size} selected)
            </Button>
          )}
        </div>

        {showFilters && (
          <Card className="apple-card border-border/40">
            <CardContent className="pt-4 pb-4">
              <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Stage</label>
                  <select value={filters.stage} onChange={(e) => setFilters(f => ({ ...f, stage: e.target.value }))} className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-[13px]" data-testid="filter-stage">
                    <option value="">All Stages</option>
                    {uniqueStages.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Forecast</label>
                  <select value={filters.forecastCategory} onChange={(e) => setFilters(f => ({ ...f, forecastCategory: e.target.value }))} className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-[13px]" data-testid="filter-forecast">
                    <option value="">All Categories</option>
                    {uniqueForecasts.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Type</label>
                  <select value={filters.type} onChange={(e) => setFilters(f => ({ ...f, type: e.target.value }))} className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-[13px]" data-testid="filter-type">
                    <option value="">All Types</option>
                    {uniqueTypes.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Account</label>
                  <select value={filters.account} onChange={(e) => setFilters(f => ({ ...f, account: e.target.value }))} className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-[13px]" data-testid="filter-account">
                    <option value="">All Accounts</option>
                    {uniqueAccounts.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Close From</label>
                  <Input type="date" value={filters.closeDateFrom} onChange={(e) => setFilters(f => ({ ...f, closeDateFrom: e.target.value }))} className="h-9 text-[13px] rounded-lg" data-testid="filter-close-from" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Close To</label>
                  <Input type="date" value={filters.closeDateTo} onChange={(e) => setFilters(f => ({ ...f, closeDateTo: e.target.value }))} className="h-9 text-[13px] rounded-lg" data-testid="filter-close-to" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {activeFilterCount > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[12px] text-muted-foreground font-medium">Active:</span>
            {filters.stage && <Badge variant="secondary" className="text-[11px] rounded-full px-2.5 py-0.5 gap-1 cursor-pointer hover:bg-destructive/10" onClick={() => setFilters(f => ({ ...f, stage: "" }))} data-testid="badge-filter-stage">{filters.stage} <X className="h-3 w-3" /></Badge>}
            {filters.forecastCategory && <Badge variant="secondary" className="text-[11px] rounded-full px-2.5 py-0.5 gap-1 cursor-pointer hover:bg-destructive/10" onClick={() => setFilters(f => ({ ...f, forecastCategory: "" }))} data-testid="badge-filter-forecast">{filters.forecastCategory} <X className="h-3 w-3" /></Badge>}
            {filters.type && <Badge variant="secondary" className="text-[11px] rounded-full px-2.5 py-0.5 gap-1 cursor-pointer hover:bg-destructive/10" onClick={() => setFilters(f => ({ ...f, type: "" }))} data-testid="badge-filter-type">{filters.type} <X className="h-3 w-3" /></Badge>}
            {filters.account && <Badge variant="secondary" className="text-[11px] rounded-full px-2.5 py-0.5 gap-1 cursor-pointer hover:bg-destructive/10" onClick={() => setFilters(f => ({ ...f, account: "" }))} data-testid="badge-filter-account">{filters.account} <X className="h-3 w-3" /></Badge>}
            {filters.closeDateFrom && <Badge variant="secondary" className="text-[11px] rounded-full px-2.5 py-0.5 gap-1 cursor-pointer hover:bg-destructive/10" onClick={() => setFilters(f => ({ ...f, closeDateFrom: "" }))} data-testid="badge-filter-from">From: {filters.closeDateFrom} <X className="h-3 w-3" /></Badge>}
            {filters.closeDateTo && <Badge variant="secondary" className="text-[11px] rounded-full px-2.5 py-0.5 gap-1 cursor-pointer hover:bg-destructive/10" onClick={() => setFilters(f => ({ ...f, closeDateTo: "" }))} data-testid="badge-filter-to">To: {filters.closeDateTo} <X className="h-3 w-3" /></Badge>}
            <span className="text-[12px] text-muted-foreground ml-2">{filtered.length} of {opps.length} shown</span>
          </div>
        )}
        {activeFilterCount === 0 && search && (
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-muted-foreground">{filtered.length} of {opps.length} shown</span>
          </div>
        )}
      </div>

      {showCreateDeal && (
        <Card className="apple-card border-indigo-200 bg-indigo-50/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-[16px] font-bold flex items-center gap-2"><Target className="h-5 w-5 text-indigo-600" /> Create New Deal</CardTitle>
            <p className="text-[13px] text-muted-foreground mt-1">Grouping {selectedIds.size} opportunities across {selectedAccounts.length} account(s): {selectedAccounts.slice(0, 3).join(", ")}{selectedAccounts.length > 3 ? ` +${selectedAccounts.length - 3} more` : ""}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Deal Name *</label>
                <Input value={dealForm.name} onChange={(e) => setDealForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Enterprise Bundle - Acme Corp" className="h-10 text-[14px]" data-testid="input-deal-name" />
              </div>
              <div>
                <label className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Amount (iARR)</label>
                <Input type="number" value={dealForm.iArr} onChange={(e) => setDealForm(p => ({ ...p, iArr: e.target.value }))} placeholder={`${formatCompact(selectedTotal)} (auto from selected)`} className="h-10 text-[14px]" data-testid="input-deal-amount" />
              </div>
              <div>
                <label className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Close Date</label>
                <Input type="date" value={dealForm.closeDate} onChange={(e) => setDealForm(p => ({ ...p, closeDate: e.target.value }))} className="h-10 text-[14px]" data-testid="input-deal-close-date" />
              </div>
              <div>
                <label className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Stage</label>
                <select value={dealForm.stage} onChange={(e) => setDealForm(p => ({ ...p, stage: e.target.value }))} className="h-10 w-full rounded-md border border-border bg-background px-3 text-[14px]" data-testid="select-deal-stage">
                  <option value="Pipeline">Pipeline</option>
                  <option value="Discovery">Discovery</option>
                  <option value="Qualification">Qualification</option>
                  <option value="Proposal">Proposal</option>
                  <option value="Negotiation">Negotiation</option>
                </select>
              </div>
              <div>
                <label className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Forecast Category</label>
                <select value={dealForm.forecastCategory} onChange={(e) => setDealForm(p => ({ ...p, forecastCategory: e.target.value }))} className="h-10 w-full rounded-md border border-border bg-background px-3 text-[14px]" data-testid="select-deal-forecast">
                  <option value="Pipeline">Pipeline</option>
                  <option value="Upside">Upside</option>
                  <option value="Probable">Probable</option>
                  <option value="Commit">Commit</option>
                </select>
              </div>
              <div>
                <label className="text-[12px] font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">Type</label>
                <select value={dealForm.type} onChange={(e) => setDealForm(p => ({ ...p, type: e.target.value }))} className="h-10 w-full rounded-md border border-border bg-background px-3 text-[14px]" data-testid="select-deal-type">
                  <option value="New Business">New Business</option>
                  <option value="Expansion">Expansion</option>
                  <option value="Renewal">Renewal</option>
                  <option value="Upsell">Upsell</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button onClick={handleCreateDeal} disabled={!dealForm.name.trim() || createDealMutation.isPending} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 rounded-xl gap-2" data-testid="button-submit-deal">
                {createDealMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Create Deal
              </Button>
              <Button variant="outline" onClick={() => setShowCreateDeal(false)} className="rounded-xl" data-testid="button-cancel-deal">Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="apple-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="opps-table">
            <thead>
              <tr className="border-b border-border/40">
                <th className="text-left px-3 py-3 w-10">
                  <input type="checkbox" checked={selectedIds.size === filtered.length && filtered.length > 0} onChange={toggleAll} className="rounded border-border" data-testid="checkbox-select-all" />
                </th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opportunity</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">iARR</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Stage</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Forecast</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Close Date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-16 text-muted-foreground text-[14px]"><FileText className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />No opportunities match</td></tr>
              ) : (
                filtered.sort((a, b) => b.iArr - a.iArr).map(opp => (
                  <tr key={opp.opportunityId} className={`border-b border-border/20 hover:bg-muted/40 transition-colors ${selectedIds.has(opp.opportunityId) ? "bg-indigo-50/50" : ""}`} data-testid={`row-opp-${opp.opportunityId}`}>
                    <td className="px-3 py-3">
                      <input type="checkbox" checked={selectedIds.has(opp.opportunityId)} onChange={() => toggleSelect(opp.opportunityId)} className="rounded border-border" data-testid={`checkbox-opp-${opp.opportunityId}`} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[14px] font-medium text-foreground">{opp.name}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[13px] text-muted-foreground">{opp.accountName || opp.ultimateParentName}</span>
                    </td>
                    <td className="px-4 py-3 text-right text-[14px] tabular-nums font-medium">{formatCompact(opp.iArr)}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${stageBadge(opp.stage)}`}>{opp.stage}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[13px] text-muted-foreground">{opp.forecastCategory}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-[13px] text-muted-foreground tabular-nums">{opp.closeDate ? new Date(opp.closeDate).toLocaleDateString() : "—"}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function VoiceOfFieldTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [generatedSummary, setGeneratedSummary] = useState<{ summary: string; themes: string[] } | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const { data: sessions = [], isLoading: sessionsLoading } = useQuery<QmiSession[]>({
    queryKey: ["/api/qmi/sessions?userId=me"],
    queryFn: async () => {
      const res = await authFetch("/api/qmi/sessions");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: sessionDetail } = useQuery<QmiSession>({
    queryKey: ["/api/qmi/sessions", activeSessionId],
    queryFn: async () => {
      const res = await authFetch(`/api/qmi/sessions/${activeSessionId}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!activeSessionId,
  });

  useEffect(() => {
    if (sessionDetail?.messages) {
      setMessages(sessionDetail.messages.map(m => ({ role: m.role, content: m.content })));
    }
    if (sessionDetail?.status === "summarized" && sessionDetail?.summary) {
      setGeneratedSummary({ summary: sessionDetail.summary, themes: (sessionDetail.themes as string[]) || [] });
    }
  }, [sessionDetail]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const startMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/qmi/sessions", {});
      return res.json();
    },
    onSuccess: (session: QmiSession) => {
      setActiveSessionId(session.id);
      setMessages([]);
      setGeneratedSummary(null);
      queryClient.invalidateQueries({ queryKey: ["/api/qmi/sessions?userId=me"] });
    },
    onError: () => toast({ title: "Failed to start interview", variant: "destructive" }),
  });

  const summarizeMutation = useMutation({
    mutationFn: async (sessionId: number) => {
      const res = await apiRequest("POST", `/api/qmi/sessions/${sessionId}/summarize`, {});
      return res.json();
    },
    onSuccess: (session: QmiSession) => {
      setGeneratedSummary({ summary: session.summary || "", themes: (session.themes as string[]) || [] });
      queryClient.invalidateQueries({ queryKey: ["/api/qmi/sessions", activeSessionId] });
      toast({ title: "Summary generated — review it below and submit when ready" });
    },
    onError: () => toast({ title: "Failed to generate summary", variant: "destructive" }),
  });

  const submitMutation = useMutation({
    mutationFn: async (sessionId: number) => {
      const res = await apiRequest("POST", `/api/qmi/sessions/${sessionId}/complete`, {});
      return res.json();
    },
    onSuccess: () => {
      setActiveSessionId(null);
      setMessages([]);
      setGeneratedSummary(null);
      queryClient.invalidateQueries({ queryKey: ["/api/qmi/sessions?userId=me"] });
      toast({ title: "Interview submitted successfully" });
    },
    onError: () => toast({ title: "Failed to submit interview", variant: "destructive" }),
  });

  const sendMessage = async () => {
    if (!chatInput.trim() || streaming || !activeSessionId) return;
    const userMessage = chatInput.trim();
    setChatInput("");
    const newMessages = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);
    setStreaming(true);
    setStreamingContent("");

    try {
      const response = await authFetch("/api/qmi/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId,
          message: userMessage,
          history: messages,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ error: "Request failed" }));
        throw new Error(errData.error || `Server error (${response.status})`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value);
        const lines = text.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.content) {
                fullContent += parsed.content;
                setStreamingContent(fullContent);
              }
              if (parsed.done) {
                setMessages([...newMessages, { role: "assistant", content: fullContent }]);
                setStreamingContent("");
              }
              if (parsed.error) throw new Error(parsed.error);
            } catch {}
          }
        }
      }
    } catch (err: any) {
      toast({ title: "Failed to get response", description: err.message, variant: "destructive" });
    } finally {
      setStreaming(false);
    }
  };

  const activeSession = activeSessionId ? sessions.find(s => s.id === activeSessionId) || sessionDetail : null;

  if (activeSessionId && activeSession) {
    const isCompleted = activeSession.status === "completed";
    const isSummarized = !!generatedSummary;
    const isInterviewing = !isCompleted && !isSummarized;
    return (
      <div className="space-y-4" data-testid="qmi-chat-view">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setActiveSessionId(null); setMessages([]); setGeneratedSummary(null); }}
            className="gap-1.5 text-[13px] rounded-full"
            data-testid="button-back-sessions"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </Button>
          <div className="flex-1" />
          {isInterviewing && messages.length >= 2 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => summarizeMutation.mutate(activeSessionId)}
              disabled={summarizeMutation.isPending || streaming}
              className="gap-1.5 text-[13px] rounded-full border-blue-200 text-blue-700 hover:bg-blue-50"
              data-testid="button-summarize-interview"
            >
              {summarizeMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
              {summarizeMutation.isPending ? "Generating Summary..." : "Summarize Interview"}
            </Button>
          )}
        </div>

        {(isSummarized || (isCompleted && activeSession.summary)) && (
          <Card className="apple-card border-2 border-blue-100" data-testid="qmi-summary-card">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-[15px] font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4 text-blue-600" />
                  Interview Summary
                </CardTitle>
                {isCompleted && (
                  <Badge variant="outline" className="text-[11px] rounded-full bg-emerald-50 text-emerald-700 border-emerald-200 gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Submitted
                  </Badge>
                )}
                {isSummarized && !isCompleted && (
                  <Badge variant="outline" className="text-[11px] rounded-full bg-amber-50 text-amber-700 border-amber-200 gap-1">
                    <Clock className="h-3 w-3" />
                    Pending Submission
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-[13px] leading-relaxed text-foreground/80 whitespace-pre-wrap">
                {generatedSummary?.summary || activeSession.summary}
              </p>
              {((generatedSummary?.themes || activeSession.themes) as string[])?.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {((generatedSummary?.themes || activeSession.themes) as string[]).map((theme, i) => (
                    <Badge key={i} variant="outline" className="text-[11px] rounded-full bg-blue-50 text-blue-700 border-blue-200">{theme}</Badge>
                  ))}
                </div>
              )}
              {isSummarized && !isCompleted && (
                <div className="flex items-center gap-3 mt-5 pt-4 border-t border-border/40">
                  <Button
                    onClick={() => submitMutation.mutate(activeSessionId)}
                    disabled={submitMutation.isPending}
                    className="gap-2 rounded-full px-6 h-10 text-[13px] font-medium"
                    style={{ background: "#34c759" }}
                    data-testid="button-submit-interview"
                  >
                    {submitMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Submit Interview
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setGeneratedSummary(null); }}
                    className="gap-1.5 text-[13px] rounded-full"
                    data-testid="button-back-to-chat"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Back to Interview
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card className="apple-card overflow-hidden" data-testid="qmi-chat-card">
          <div className="flex flex-col" style={{ height: isCompleted ? "350px" : isSummarized ? "300px" : "500px" }}>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 && !streaming && (
                <div className="flex flex-col items-center justify-center h-full text-center px-8">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4" style={{ background: "rgba(0,122,255,0.1)" }}>
                    <Mic className="h-6 w-6" style={{ color: "#007aff" }} />
                  </div>
                  <p className="text-[15px] font-semibold text-foreground mb-1">QMI Interview</p>
                  <p className="text-[13px] text-muted-foreground max-w-md">
                    Share your market insights, customer feedback, and competitive intelligence. Your input helps leadership understand what's happening in the field.
                  </p>
                  {isInterviewing && (
                    <p className="text-[12px] text-muted-foreground/60 mt-3">Type a message to begin...</p>
                  )}
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] px-4 py-3 text-[13px] leading-relaxed ${
                      m.role === "user"
                        ? "text-white rounded-[18px] rounded-br-[4px]"
                        : "bg-muted/60 text-foreground rounded-[18px] rounded-bl-[4px]"
                    }`}
                    style={m.role === "user" ? { background: "#007aff" } : {}}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {streaming && streamingContent && (
                <div className="flex justify-start">
                  <div className="max-w-[80%] px-4 py-3 text-[13px] leading-relaxed bg-muted/60 text-foreground rounded-[18px] rounded-bl-[4px]">
                    {streamingContent}
                  </div>
                </div>
              )}
              {streaming && !streamingContent && (
                <div className="flex justify-start">
                  <div className="px-4 py-3 bg-muted/60 rounded-[18px] rounded-bl-[4px]">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            {isInterviewing && (
              <div className="border-t border-border/40 p-3">
                <div className="flex gap-2">
                  <Input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                    placeholder="Share your market observations..."
                    className="flex-1 h-10 rounded-xl border-border/60 text-[14px]"
                    disabled={streaming}
                    data-testid="input-qmi-chat"
                  />
                  <Button
                    onClick={sendMessage}
                    disabled={!chatInput.trim() || streaming}
                    className="h-10 w-10 rounded-xl p-0"
                    style={{ background: "#007aff" }}
                    data-testid="button-send-qmi"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="qmi-sessions-list">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[13px] text-muted-foreground">
            Share market insights and customer feedback through guided interviews
          </p>
        </div>
        <Button
          onClick={() => startMutation.mutate()}
          disabled={startMutation.isPending}
          className="gap-2 rounded-full px-5 h-10 text-[13px] font-medium"
          style={{ background: "#007aff" }}
          data-testid="button-start-interview"
        >
          {startMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Start Interview
        </Button>
      </div>

      {sessionsLoading ? (
        <div className="flex items-center justify-center h-32">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
        </div>
      ) : sessions.length === 0 ? (
        <Card className="apple-card">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: "rgba(0,122,255,0.1)" }}>
              <MessageSquare className="h-7 w-7" style={{ color: "#007aff" }} />
            </div>
            <p className="text-[15px] font-semibold text-foreground mb-1">No interviews yet</p>
            <p className="text-[13px] text-muted-foreground text-center max-w-sm">
              Start a QMI interview to share your market observations, customer feedback, and competitive insights with leadership.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {sessions.filter(s => s.status !== "completed").length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[14px] font-semibold text-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-500" />
                In Progress
              </h3>
              {sessions.filter(s => s.status !== "completed").map((session) => (
                <Card
                  key={session.id}
                  className="apple-card cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setActiveSessionId(session.id)}
                  data-testid={`qmi-session-${session.id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {session.status === "summarized" ? (
                          <Badge variant="outline" className="text-[11px] rounded-full bg-blue-50 text-blue-700 border-blue-200 gap-1">
                            <FileText className="h-3 w-3" />
                            Ready to Submit
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[11px] rounded-full bg-amber-50 text-amber-700 border-amber-200 gap-1">
                            <Clock className="h-3 w-3" />
                            In Progress
                          </Badge>
                        )}
                        <span className="text-[12px] text-muted-foreground">
                          Started {new Date(session.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} at {new Date(session.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                        </span>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground/40" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {sessions.filter(s => s.status === "completed").length > 0 && (
            <div className="space-y-3">
              <h3 className="text-[14px] font-semibold text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-emerald-600" />
                Interview History
                <Badge variant="outline" className="text-[11px] rounded-full ml-1">
                  {sessions.filter(s => s.status === "completed").length}
                </Badge>
              </h3>
              {sessions.filter(s => s.status === "completed").map((session) => (
                <Card
                  key={session.id}
                  className="apple-card cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setActiveSessionId(session.id)}
                  data-testid={`qmi-session-${session.id}`}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className="text-[11px] rounded-full bg-emerald-50 text-emerald-700 border-emerald-200 gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Completed
                          </Badge>
                          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                            <CalendarDays className="h-3 w-3" />
                            {new Date(session.completedAt || session.createdAt).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                            {" at "}
                            {new Date(session.completedAt || session.createdAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                          </div>
                        </div>
                        {session.summary ? (
                          <p className="text-[13px] text-foreground/80 line-clamp-3 mt-1">{session.summary}</p>
                        ) : (
                          <p className="text-[13px] text-muted-foreground italic">No summary available</p>
                        )}
                        {Array.isArray(session.themes) && session.themes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-3">
                            {(session.themes as string[]).slice(0, 5).map((theme, i) => (
                              <Badge key={i} variant="outline" className="text-[10px] rounded-full bg-blue-50/50 text-blue-600 border-blue-100">{theme}</Badge>
                            ))}
                            {session.themes.length > 5 && (
                              <Badge variant="outline" className="text-[10px] rounded-full text-muted-foreground">+{session.themes.length - 5}</Badge>
                            )}
                          </div>
                        )}
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground/40 shrink-0 ml-4 mt-1" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface InspectionDeal {
  id: number;
  opportunityId: string;
  name: string;
  accountName: string;
  iArr: number;
  stage: string;
  forecastCategory: string;
  closeDate: string;
  type: string;
  ownerName: string;
}

function DealInspectorTab() {
  const [search, setSearch] = useState("");
  const [selectedDeal, setSelectedDeal] = useState<InspectionDeal | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectionResult, setInspectionResult] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: deals, isLoading } = useQuery<InspectionDeal[]>({
    queryKey: ["/api/deal-inspection/opportunities"],
    queryFn: async () => {
      const res = await authFetch("/api/deal-inspection/opportunities");
      if (!res.ok) throw new Error("Failed to load deals");
      return res.json();
    },
    staleTime: 60_000,
  });

  const filteredDeals = (deals || []).filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.accountName.toLowerCase().includes(search.toLowerCase()) ||
    d.opportunityId.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const runInspection = useCallback(async () => {
    if (!selectedDeal) return;
    setIsInspecting(true);
    setInspectionResult("");

    try {
      const res = await authFetch("/api/deal-inspection/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: selectedDeal.id }),
      });

      if (!res.ok) throw new Error("Inspection failed");

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream");

      const decoder = new TextDecoder();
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
            if (data.done) break;
            if (data.content) {
              setInspectionResult(prev => prev + data.content);
            }
          } catch {}
        }
      }
    } catch (err: any) {
      setInspectionResult("Error: Failed to run inspection. Please try again.");
    } finally {
      setIsInspecting(false);
    }
  }, [selectedDeal]);

  useEffect(() => {
    if (resultRef.current && inspectionResult) {
      resultRef.current.scrollTop = resultRef.current.scrollHeight;
    }
  }, [inspectionResult]);

  const dealAmount = selectedDeal?.iArr || 0;
  const tierLabel = dealAmount >= 500000 ? "> $500K (Full + Exec)" : dealAmount >= 100000 ? "$100K–$500K (Full)" : "< $100K (Lightweight)";
  const tierColor = dealAmount >= 500000 ? "text-red-600 bg-red-50 border-red-200" : dealAmount >= 100000 ? "text-amber-600 bg-amber-50 border-amber-200" : "text-emerald-600 bg-emerald-50 border-emerald-200";

  function renderMarkdown(text: string) {
    const lines = text.split("\n");
    const elements: React.ReactElement[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.startsWith("### ")) {
        elements.push(<h3 key={i} className="text-[16px] font-bold text-foreground mt-5 mb-2 flex items-center gap-2">{line.replace(/^###\s*/, "").replace(/\*\*/g, "")}</h3>);
      } else if (line.startsWith("## ")) {
        elements.push(<h2 key={i} className="text-[18px] font-bold text-foreground mt-6 mb-2 border-b border-border/40 pb-1">{line.replace(/^##\s*/, "").replace(/\*\*/g, "")}</h2>);
      } else if (line.startsWith("# ")) {
        elements.push(<h1 key={i} className="text-[20px] font-bold text-foreground mt-4 mb-3">{line.replace(/^#\s*/, "").replace(/\*\*/g, "")}</h1>);
      } else if (line.startsWith("|") && line.endsWith("|")) {
        const cells = line.split("|").filter(c => c.trim());
        const isSeparator = cells.every(c => /^[\s-:]+$/.test(c));
        if (!isSeparator) {
          const isHeader = i + 1 < lines.length && lines[i + 1]?.includes("---");
          elements.push(
            <div key={i} className={`grid gap-1 text-[13px] py-1.5 px-2 rounded ${isHeader ? "font-semibold bg-muted/50 border-b border-border/40" : "border-b border-border/20"}`}
              style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
              {cells.map((c, j) => <span key={j} className="truncate" dangerouslySetInnerHTML={{ __html: safeBold(c.trim()) }} />)}
            </div>
          );
        }
      } else if (line.match(/^[-*]\s/)) {
        elements.push(<div key={i} className="text-[14px] text-foreground/90 pl-4 py-0.5 flex gap-2"><span className="text-muted-foreground/60">•</span><span dangerouslySetInnerHTML={{ __html: safeBold(line.replace(/^[-*]\s*/, "")) }} /></div>);
      } else if (line.match(/^[☐☑]\s/)) {
        const checked = line.startsWith("☑");
        elements.push(<div key={i} className={`text-[14px] pl-4 py-0.5 flex gap-2 ${checked ? "text-emerald-600" : "text-amber-600"}`}><span>{checked ? "☑" : "☐"}</span><span dangerouslySetInnerHTML={{ __html: safeBold(line.replace(/^[☐☑]\s*/, "")) }} /></div>);
      } else if (line.trim()) {
        elements.push(<p key={i} className="text-[14px] text-foreground/80 leading-relaxed" dangerouslySetInnerHTML={{ __html: safeBold(line, "text-foreground") }} />);
      }
    }
    return elements;
  }

  return (
    <div className="space-y-4" data-testid="deal-inspector-tab">
      <Card className="border-border/40 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-[16px] flex items-center gap-2">
            <Target className="h-5 w-5 text-indigo-500" />
            Select a Deal for Sales Ops Inspection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative" ref={dropdownRef}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search deals by name, account, or ID..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setShowDropdown(true); }}
                onFocus={() => setShowDropdown(true)}
                className="pl-10 h-11 text-[14px]"
                data-testid="input-deal-search"
              />
              {selectedDeal && !showDropdown && (
                <button onClick={() => { setSelectedDeal(null); setSearch(""); setInspectionResult(""); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground cursor-pointer">
                  Clear
                </button>
              )}
            </div>

            {showDropdown && (
              <div className="absolute z-50 w-full mt-1 bg-background border border-border/60 rounded-lg shadow-lg max-h-[320px] overflow-y-auto">
                {isLoading ? (
                  <div className="flex items-center justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : filteredDeals.length === 0 ? (
                  <div className="py-4 text-center text-sm text-muted-foreground">No deals found</div>
                ) : (
                  filteredDeals.slice(0, 50).map(deal => (
                    <button
                      key={deal.id}
                      onClick={() => { setSelectedDeal(deal); setSearch(deal.name); setShowDropdown(false); setInspectionResult(""); }}
                      className="w-full text-left px-4 py-3 hover:bg-muted/50 border-b border-border/20 last:border-0 cursor-pointer transition-colors"
                      data-testid={`deal-option-${deal.id}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-medium text-foreground truncate">{deal.name}</div>
                          <div className="text-[12px] text-muted-foreground truncate">{deal.accountName}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant="outline" className="text-[11px] font-medium">{deal.stage}</Badge>
                          <span className="text-[13px] font-semibold text-foreground">${(deal.iArr || 0).toLocaleString()}</span>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {selectedDeal && (
            <div className="mt-4 p-4 rounded-xl bg-muted/30 border border-border/40 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[16px] font-semibold text-foreground">{selectedDeal.name}</div>
                  <div className="text-[13px] text-muted-foreground">{selectedDeal.accountName} | {selectedDeal.ownerName}</div>
                </div>
                <Badge className={`text-[11px] px-2.5 py-1 font-semibold border ${tierColor}`}>{tierLabel}</Badge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="text-center p-2.5 rounded-lg bg-background border border-border/30">
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wide">Amount</div>
                  <div className="text-[15px] font-bold text-foreground">${dealAmount.toLocaleString()}</div>
                </div>
                <div className="text-center p-2.5 rounded-lg bg-background border border-border/30">
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wide">Stage</div>
                  <div className="text-[15px] font-bold text-foreground">{selectedDeal.stage}</div>
                </div>
                <div className="text-center p-2.5 rounded-lg bg-background border border-border/30">
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wide">Forecast</div>
                  <div className="text-[15px] font-bold text-foreground">{selectedDeal.forecastCategory}</div>
                </div>
                <div className="text-center p-2.5 rounded-lg bg-background border border-border/30">
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wide">Close Date</div>
                  <div className="text-[15px] font-bold text-foreground">{selectedDeal.closeDate || "N/A"}</div>
                </div>
              </div>
              <Button
                onClick={runInspection}
                disabled={isInspecting}
                className="w-full h-11 text-[14px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
                data-testid="button-run-inspection"
              >
                {isInspecting ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Running Inspection...</>
                ) : (
                  <><ShieldCheck className="h-4 w-4 mr-2" /> Run Sales Ops Inspection</>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {(inspectionResult || isInspecting) && (
        <Card className="border-border/40 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-[16px] flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-500" />
              Sales Ops Report — {selectedDeal?.name}
              {isInspecting && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground ml-2" />}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div ref={resultRef} className="max-h-[70vh] overflow-y-auto pr-2 space-y-0.5">
              {renderMarkdown(inspectionResult)}
              {isInspecting && !inspectionResult && (
                <div className="flex items-center gap-3 py-6 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span className="text-[14px]">Analyzing deal data and generating inspection report...</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

interface CoachingMessage {
  role: "user" | "assistant";
  content: string;
}

interface CoachingSessionSummary {
  id: number;
  opportunityName: string;
  accountName: string;
  dealAmount: number;
  status: string;
  likelihoodScore: number | null;
  coachingTheme: string | null;
  createdAt: string;
  completedAt: string | null;
}

function DealCoachingTab() {
  const [search, setSearch] = useState("");
  const [selectedDeal, setSelectedDeal] = useState<InspectionDeal | null>(null);
  const [messages, setMessages] = useState<CoachingMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [viewingPastSession, setViewingPastSession] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: deals, isLoading } = useQuery<InspectionDeal[]>({
    queryKey: ["/api/deal-inspection/opportunities"],
    queryFn: async () => {
      const res = await authFetch("/api/deal-inspection/opportunities");
      if (!res.ok) throw new Error("Failed to load deals");
      return res.json();
    },
    staleTime: 60_000,
  });

  const { data: pastSessions } = useQuery<CoachingSessionSummary[]>({
    queryKey: ["/api/deal-coaching/sessions", selectedDeal?.id],
    queryFn: async () => {
      const url = selectedDeal ? `/api/deal-coaching/sessions?opportunityId=${selectedDeal.id}` : "/api/deal-coaching/sessions";
      const res = await authFetch(url);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedDeal,
    staleTime: 30_000,
  });

  const filteredDeals = (deals || []).filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.accountName.toLowerCase().includes(search.toLowerCase()) ||
    d.opportunityId.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  const streamResponse = useCallback(async (chatHistory: CoachingMessage[], sessId?: number | null) => {
    if (!selectedDeal) return;
    setIsStreaming(true);

    try {
      const res = await authFetch("/api/deal-coaching/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunityId: selectedDeal.id,
          messages: chatHistory,
          sessionId: sessId || activeSessionId,
        }),
      });

      if (!res.ok) throw new Error("Coaching failed");

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream");

      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      setMessages(prev => [...prev, { role: "assistant", content: "" }]);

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
            if (data.sessionId && !activeSessionId) {
              setActiveSessionId(data.sessionId);
            }
            if (data.done) break;
            if (data.content) {
              accumulated += data.content;
              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { role: "assistant", content: accumulated };
                return updated;
              });
            }
          } catch {}
        }
      }
      queryClient.invalidateQueries({ queryKey: ["/api/deal-coaching/sessions"] });
    } catch (err: any) {
      setMessages(prev => [...prev, { role: "assistant", content: "I encountered an error. Please try again." }]);
    } finally {
      setIsStreaming(false);
    }
  }, [selectedDeal, activeSessionId, queryClient]);

  const startSession = useCallback(async () => {
    if (!selectedDeal) return;
    setSessionStarted(true);
    setViewingPastSession(false);
    setMessages([]);
    setActiveSessionId(null);
    await streamResponse([], null);
  }, [selectedDeal, streamResponse]);

  const loadPastSession = useCallback(async (sessId: number) => {
    try {
      const res = await authFetch(`/api/deal-coaching/sessions/${sessId}`);
      if (!res.ok) return;
      const data = await res.json();
      const msgs: CoachingMessage[] = (data.messages || []).map((m: any) => ({ role: m.role, content: m.content }));
      setMessages(msgs);
      setActiveSessionId(sessId);
      setSessionStarted(true);
      setViewingPastSession(data.status === "completed");
    } catch {}
  }, []);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput("");

    const newMessages: CoachingMessage[] = [...messages, { role: "user", content: text }];
    setMessages(newMessages);
    await streamResponse(newMessages, activeSessionId);
  }, [input, isStreaming, messages, streamResponse, activeSessionId]);

  const resetSession = useCallback(() => {
    setMessages([]);
    setSessionStarted(false);
    setActiveSessionId(null);
    setViewingPastSession(false);
    setInput("");
  }, []);

  function renderChatMarkdown(text: string) {
    const lines = text.split("\n");
    const elements: React.ReactElement[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.startsWith("### ")) {
        elements.push(<h3 key={i} className="text-[15px] font-bold text-foreground mt-4 mb-1.5">{line.replace(/^###\s*/, "").replace(/\*\*/g, "")}</h3>);
      } else if (line.startsWith("## ")) {
        elements.push(<h2 key={i} className="text-[17px] font-bold text-foreground mt-5 mb-2 border-b border-border/40 pb-1">{line.replace(/^##\s*/, "").replace(/\*\*/g, "")}</h2>);
      } else if (line.startsWith("# ")) {
        elements.push(<h1 key={i} className="text-[19px] font-bold text-foreground mt-4 mb-2">{line.replace(/^#\s*/, "").replace(/\*\*/g, "")}</h1>);
      } else if (line.startsWith("|") && line.endsWith("|")) {
        const cells = line.split("|").filter(c => c.trim());
        const isSeparator = cells.every(c => /^[\s-:]+$/.test(c));
        if (!isSeparator) {
          const isHeader = i + 1 < lines.length && lines[i + 1]?.includes("---");
          elements.push(
            <div key={i} className={`grid gap-1 text-[12px] py-1.5 px-2 rounded ${isHeader ? "font-semibold bg-muted/50 border-b border-border/40" : "border-b border-border/20"}`}
              style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
              {cells.map((c, j) => <span key={j} className="truncate" dangerouslySetInnerHTML={{ __html: safeBold(c.trim()) }} />)}
            </div>
          );
        }
      } else if (line.match(/^[-*]\s/)) {
        elements.push(<div key={i} className="text-[13px] text-foreground/90 pl-3 py-0.5 flex gap-2"><span className="text-muted-foreground/60">•</span><span dangerouslySetInnerHTML={{ __html: safeBold(line.replace(/^[-*]\s*/, "")) }} /></div>);
      } else if (line.match(/^\d+\.\s/)) {
        elements.push(<div key={i} className="text-[13px] text-foreground/90 pl-3 py-0.5" dangerouslySetInnerHTML={{ __html: safeBold(line) }} />);
      } else if (line.trim() === "---") {
        elements.push(<hr key={i} className="my-3 border-border/40" />);
      } else if (line.trim()) {
        elements.push(<p key={i} className="text-[13px] text-foreground/80 leading-relaxed" dangerouslySetInnerHTML={{ __html: safeBold(line, "text-foreground") }} />);
      }
    }
    return elements;
  }

  const dealAmount = selectedDeal?.iArr || 0;

  return (
    <div className="space-y-4" data-testid="deal-coaching-tab">
      {!sessionStarted ? (
        <Card className="border-border/40 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-[16px] flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-violet-500" />
              Deal Coaching Agent
            </CardTitle>
            <p className="text-[13px] text-muted-foreground mt-1">
              Run a structured deal review conversation that captures reality, diagnoses strengths/risks, and coaches you on next steps.
            </p>
          </CardHeader>
          <CardContent>
            <div className="relative" ref={dropdownRef}>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search deals by name, account, or ID..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setShowDropdown(true); }}
                  onFocus={() => setShowDropdown(true)}
                  className="pl-10 h-11 text-[14px]"
                  data-testid="input-coaching-deal-search"
                />
                {selectedDeal && !showDropdown && (
                  <button onClick={() => { setSelectedDeal(null); setSearch(""); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground cursor-pointer">
                    Clear
                  </button>
                )}
              </div>

              {showDropdown && (
                <div className="absolute z-50 w-full mt-1 bg-background border border-border/60 rounded-lg shadow-lg max-h-[320px] overflow-y-auto">
                  {isLoading ? (
                    <div className="flex items-center justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                  ) : filteredDeals.length === 0 ? (
                    <div className="py-4 text-center text-sm text-muted-foreground">No deals found</div>
                  ) : (
                    filteredDeals.slice(0, 50).map(deal => (
                      <button
                        key={deal.id}
                        onClick={() => { setSelectedDeal(deal); setSearch(deal.name); setShowDropdown(false); }}
                        className="w-full text-left px-4 py-3 hover:bg-muted/50 border-b border-border/20 last:border-0 cursor-pointer transition-colors"
                        data-testid={`coaching-deal-option-${deal.id}`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="text-[14px] font-medium text-foreground truncate">{deal.name}</div>
                            <div className="text-[12px] text-muted-foreground truncate">{deal.accountName}</div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge variant="outline" className="text-[11px] font-medium">{deal.stage}</Badge>
                            <span className="text-[13px] font-semibold text-foreground">${(deal.iArr || 0).toLocaleString()}</span>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {selectedDeal && (
              <div className="mt-4 p-4 rounded-xl bg-muted/30 border border-border/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[16px] font-semibold text-foreground">{selectedDeal.name}</div>
                    <div className="text-[13px] text-muted-foreground">{selectedDeal.accountName} | {selectedDeal.ownerName}</div>
                  </div>
                  <Badge variant="outline" className="text-[11px] px-2.5 py-1 font-semibold">
                    ${dealAmount.toLocaleString()}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="text-center p-2.5 rounded-lg bg-background border border-border/30">
                    <div className="text-[11px] text-muted-foreground uppercase tracking-wide">Stage</div>
                    <div className="text-[14px] font-bold text-foreground">{selectedDeal.stage}</div>
                  </div>
                  <div className="text-center p-2.5 rounded-lg bg-background border border-border/30">
                    <div className="text-[11px] text-muted-foreground uppercase tracking-wide">Forecast</div>
                    <div className="text-[14px] font-bold text-foreground">{selectedDeal.forecastCategory}</div>
                  </div>
                  <div className="text-center p-2.5 rounded-lg bg-background border border-border/30">
                    <div className="text-[11px] text-muted-foreground uppercase tracking-wide">Close Date</div>
                    <div className="text-[14px] font-bold text-foreground">{selectedDeal.closeDate || "N/A"}</div>
                  </div>
                  <div className="text-center p-2.5 rounded-lg bg-background border border-border/30">
                    <div className="text-[11px] text-muted-foreground uppercase tracking-wide">Type</div>
                    <div className="text-[14px] font-bold text-foreground">{selectedDeal.type || "N/A"}</div>
                  </div>
                </div>
                <Button
                  onClick={startSession}
                  disabled={isStreaming}
                  className="w-full h-11 text-[14px] font-semibold bg-violet-600 hover:bg-violet-700 text-white"
                  data-testid="button-start-coaching"
                >
                  <GraduationCap className="h-4 w-4 mr-2" />
                  Start New Coaching Session
                </Button>

                {pastSessions && pastSessions.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <div className="text-[13px] font-semibold text-muted-foreground">Past Sessions</div>
                    {pastSessions.map(s => (
                      <button
                        key={s.id}
                        onClick={() => loadPastSession(s.id)}
                        className="w-full text-left p-3 rounded-lg bg-background border border-border/30 hover:border-violet-300 transition-colors cursor-pointer"
                        data-testid={`coaching-session-${s.id}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={`text-[10px] px-1.5 ${s.status === "completed" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "bg-amber-50 text-amber-600 border-amber-200"}`}>
                              {s.status === "completed" ? "Completed" : "In Progress"}
                            </Badge>
                            <span className="text-[12px] text-muted-foreground">{new Date(s.createdAt).toLocaleDateString()}</span>
                          </div>
                          {s.likelihoodScore != null && (
                            <Badge variant="outline" className="text-[10px] px-1.5">
                              Likelihood: {s.likelihoodScore}%
                            </Badge>
                          )}
                        </div>
                        {s.coachingTheme && (
                          <div className="text-[11px] text-muted-foreground mt-1 truncate">Theme: {s.coachingTheme}</div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/40 shadow-sm">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-[16px] flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-violet-500" />
                Deal Coaching — {selectedDeal?.name}
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[11px]">${dealAmount.toLocaleString()}</Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetSession}
                  className="text-xs text-muted-foreground hover:text-foreground"
                  data-testid="button-reset-coaching"
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                  New Session
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div ref={chatRef} className="max-h-[60vh] overflow-y-auto px-6 py-4 space-y-4" data-testid="coaching-chat-area">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  {msg.role === "assistant" && (
                    <div className="flex-shrink-0 w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center mt-0.5">
                      <Bot className="h-4 w-4 text-violet-600" />
                    </div>
                  )}
                  <div className={`max-w-[80%] rounded-xl px-4 py-3 ${
                    msg.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "bg-muted/50 border border-border/40"
                  }`}>
                    {msg.role === "user" ? (
                      <p className="text-[13px] leading-relaxed">{msg.content}</p>
                    ) : (
                      <div className="space-y-0.5">{renderChatMarkdown(msg.content)}</div>
                    )}
                  </div>
                  {msg.role === "user" && (
                    <div className="flex-shrink-0 w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center mt-0.5">
                      <User className="h-4 w-4 text-indigo-600" />
                    </div>
                  )}
                </div>
              ))}
              {isStreaming && messages.length > 0 && messages[messages.length - 1].content === "" && (
                <div className="flex gap-3">
                  <div className="flex-shrink-0 w-7 h-7 rounded-full bg-violet-100 flex items-center justify-center">
                    <Bot className="h-4 w-4 text-violet-600" />
                  </div>
                  <div className="bg-muted/50 border border-border/40 rounded-xl px-4 py-3">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-[13px]">Thinking...</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-border/40 px-4 py-3">
              {viewingPastSession ? (
                <div className="text-center py-2">
                  <p className="text-[12px] text-muted-foreground mb-2">This session is completed. You can review the conversation and scorecard above.</p>
                  <Button variant="outline" size="sm" onClick={startSession} className="text-[12px]" data-testid="button-new-session-from-past">
                    Start New Session
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <Input
                      ref={inputRef}
                      placeholder={isStreaming ? "Waiting for response..." : "Type your response..."}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                      disabled={isStreaming}
                      className="flex-1 h-10 text-[14px]"
                      data-testid="input-coaching-message"
                    />
                    <Button
                      onClick={sendMessage}
                      disabled={isStreaming || !input.trim()}
                      size="sm"
                      className="h-10 px-4 bg-violet-600 hover:bg-violet-700 text-white"
                      data-testid="button-send-coaching"
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => { setInput("Generate scorecard"); }}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-muted/50 border border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                      data-testid="button-quick-scorecard"
                    >
                      Generate Scorecard
                    </button>
                    <button
                      onClick={() => { setInput("Wrap up and summarize"); }}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-muted/50 border border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                      data-testid="button-quick-wrapup"
                    >
                      Wrap Up
                    </button>
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function AEWorkspace() {
  const [activeTab, setActiveTab] = useState<"accounts" | "my-opps" | "my-owned" | "voice" | "inspector" | "coaching">("my-owned");

  const subtitles: Record<string, string> = {
    "my-owned": "Accounts you own — your book of business",
    "my-opps": "Your opportunities — select and group to create deals",
    accounts: "Your territory accounts at a glance",
    inspector: "AI-powered sales ops inspection & MEDDPICC analysis",
    coaching: "Structured deal review & coaching conversations",
    voice: "Voice of the Field — QMI Interviews",
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8" data-testid="ae-workspace-page">
      <div>
        <h1
          className="text-[28px] font-bold tracking-tight text-foreground"
          style={{ letterSpacing: "-0.02em" }}
          data-testid="text-page-title"
        >
          AE Workspace
        </h1>
        <p className="text-[15px] mt-1 text-muted-foreground" data-testid="text-page-subtitle">
          {subtitles[activeTab]}
        </p>
      </div>

      <div className="inline-flex items-stretch rounded-xl border border-border/60 overflow-hidden shadow-sm bg-muted/30 flex-wrap">
        {([
          { key: "my-owned" as const, label: "My Accounts", icon: User },
          { key: "my-opps" as const, label: "My Opportunities", icon: FileText },
          { key: "accounts" as const, label: "Territory Accounts", icon: Building2 },
          { key: "inspector" as const, label: "Sales Ops Inspector", icon: ShieldCheck },
          { key: "coaching" as const, label: "Deal Coaching", icon: GraduationCap },
          { key: "voice" as const, label: "Voice of the Field", icon: Mic },
        ]).map((tab, i) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`relative flex items-center gap-2 px-5 py-2.5 text-[14px] font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
              activeTab === tab.key
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
            } ${i > 0 ? "border-l border-border/40" : ""}`}
            style={{ letterSpacing: "-0.01em" }}
            data-testid={`tab-${tab.key}`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
            {activeTab === tab.key && (
              <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full" style={{ background: "#007aff" }} />
            )}
          </button>
        ))}
      </div>

      {activeTab === "my-owned" ? <MyOwnedAccountsTab /> : activeTab === "my-opps" ? <MyOpportunitiesTab /> : activeTab === "accounts" ? <AccountsTab /> : activeTab === "inspector" ? <DealInspectorTab /> : activeTab === "coaching" ? <DealCoachingTab /> : <VoiceOfFieldTab />}
    </div>
  );
}

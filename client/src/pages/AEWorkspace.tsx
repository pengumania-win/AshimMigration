import React, { useState, useRef, useEffect, useCallback } from "react";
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
  AlertTriangle,
  Target,
  ChevronDown,
  GraduationCap,
  User,
  Bot,
  RotateCcw,
  SlidersHorizontal,
  X,
  ChevronRight,
  ChevronUp,
  Unlink,
  Layers,
  BarChart3,
  DollarSign,
  TrendingUp,
  Edit3,
  Save,
  Swords,
  Shield,
} from "lucide-react";
import { apiRequest, authFetch } from "@/lib/queryClient";
import { generateFiscalQuartersWithDates } from "@shared/constants";

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function safeBold(text: string, boldClass?: string): string {
  const escaped = escapeHtml(text);
  if (boldClass) return escaped.replace(/\*\*(.*?)\*\*/g, `<strong class='${boldClass}'>$1</strong>`);
  return escaped.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
}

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

function renderParagraphText(text: string): string {
  let cleaned = text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/---/g, "")
    .replace(/\n{3,}/g, "\n\n");
  return safeBold(cleaned.trim(), "text-foreground font-semibold");
}

function truncatePlainText(text: string, maxLen: number): string {
  const plain = text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/---/g, "")
    .replace(/\*\*/g, "")
    .replace(/\n+/g, " ")
    .trim();
  if (plain.length <= maxLen) return plain;
  return plain.slice(0, maxLen).replace(/\s+\S*$/, "") + "...";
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
  id: number;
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
  parentDealOppId: string | null;
  isDeal: boolean;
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
  actionCount: number;
  opps: string[];
}

function MyOwnedAccountsTab({ search }: { search: string }) {
  const [, navigate] = useLocation();
  const [portfolioSummary, setPortfolioSummary] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryGenerated, setSummaryGenerated] = useState(false);
  const [summaryCollapsed, setSummaryCollapsed] = useState(true);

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
  const generateSummary = useCallback(async () => {
    if (accounts.length === 0) return;
    setSummaryLoading(true);
    try {
      const context = accounts.map(a =>
        `${a.accountName}: ARR ${formatCompact(a.totalArr)}, Pipeline ${formatCompact(a.pipeline)}, Closed Won ${formatCompact(a.closedWon)}, Committed ${formatCompact(a.committed)}, Probable ${formatCompact(a.probable)}, Upside ${formatCompact(a.upside)}, ${a.oppCount} opps, ${a.actionCount || 0} actions`
      ).join("\n");
      const res = await authFetch("/api/ai/portfolio-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context, totalAccounts: accounts.length, totalArr, totalPipeline, totalClosedWon }),
      });
      if (!res.ok) throw new Error("Failed");
      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream");
      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        const lines = text.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) { full += data.content; setPortfolioSummary(full); }
            } catch {}
          }
        }
      }
      setSummaryGenerated(true);
    } catch {
      setPortfolioSummary("Unable to generate portfolio summary at this time.");
    } finally {
      setSummaryLoading(false);
    }
  }, [accounts, totalArr, totalPipeline, totalClosedWon]);

  useEffect(() => {
    if (accounts.length > 0 && !summaryGenerated && !summaryLoading) {
      generateSummary();
    }
  }, [accounts.length]);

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
      <Card className="apple-card border-indigo-100" data-testid="portfolio-summary-card">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <button onClick={() => portfolioSummary && setSummaryCollapsed(c => !c)} className="flex items-center gap-2 cursor-pointer">
              <CardTitle className="text-[15px] font-bold flex items-center gap-2">
                <Target className="h-4.5 w-4.5 text-indigo-600" />
                Portfolio Summary
              </CardTitle>
              {portfolioSummary && (
                summaryCollapsed ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronUp className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
            <Button variant="ghost" size="sm" onClick={generateSummary} disabled={summaryLoading} className="text-[11px] text-muted-foreground hover:text-foreground h-7 px-2" data-testid="button-refresh-summary">
              {summaryLoading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <RotateCcw className="h-3 w-3 mr-1" />}
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {summaryLoading && !portfolioSummary ? (
            <div className="flex items-center gap-2 text-muted-foreground py-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-[13px]">Analyzing your portfolio...</span>
            </div>
          ) : portfolioSummary ? (
            <div className="text-[13px] leading-relaxed text-foreground/85">
              {summaryCollapsed ? (
                <div className="cursor-pointer" onClick={() => setSummaryCollapsed(false)} data-testid="portfolio-summary-collapsed">
                  <p className="text-[13px] text-foreground/85">{truncatePlainText(portfolioSummary, 180)}</p>
                  <span className="text-indigo-600 text-[12px] font-medium mt-1 inline-block">Show more</span>
                </div>
              ) : (
                <div data-testid="portfolio-summary-expanded">
                  {portfolioSummary.split("\n\n").filter(p => p.trim()).map((para, i) => (
                    <p key={i} className="mb-2" dangerouslySetInnerHTML={{ __html: renderParagraphText(para) }} />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground">Loading portfolio analysis...</p>
          )}
        </CardContent>
      </Card>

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

      <Card className="apple-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" data-testid="owned-accounts-table">
            <thead>
              <tr className="border-b border-border/40">
                <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account Name</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opps</th>
                <th className="text-center px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Actions</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Closed Won</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Committed</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Probable</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Upside</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Pipeline</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-16 text-muted-foreground text-[14px]"><Building2 className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />No accounts match</td></tr>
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
                    <td className="px-4 py-4 text-center">
                      {(acct.actionCount || 0) > 0 ? (
                        <Badge variant="outline" className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border-amber-200">{acct.actionCount}</Badge>
                      ) : (
                        <span className="text-[13px] text-muted-foreground/40">0</span>
                      )}
                    </td>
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
  const [selectionMode, setSelectionMode] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showCreateDeal, setShowCreateDeal] = useState(false);
  const [showCoaching, setShowCoaching] = useState(false);
  const [coachingMessages, setCoachingMessages] = useState<CoachingMessage[]>([]);
  const [coachingInput, setCoachingInput] = useState("");
  const [coachingStreaming, setCoachingStreaming] = useState(false);
  const [coachingSessionId, setCoachingSessionId] = useState<number | null>(null);
  const [coachingStarted, setCoachingStarted] = useState(false);
  const coachingChatRef = useRef<HTMLDivElement>(null);
  const coachingInputRef = useRef<HTMLInputElement>(null);
  const [filters, setFilters] = useState<{ stage: string; forecastCategory: string; type: string; account: string; closeDateFrom: string; closeDateTo: string }>({ stage: "", forecastCategory: "", type: "", account: "", closeDateFrom: "", closeDateTo: "" });
  const [dealForm, setDealForm] = useState({ name: "", iArr: "", closeDate: "", stage: "Pipeline", forecastCategory: "Pipeline", type: "New Business" });
  const [activitySummary, setActivitySummary] = useState<string | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const activityFiredRef = useRef(false);
  const [activityCollapsed, setActivityCollapsed] = useState(true);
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

  const [expandedDeals, setExpandedDeals] = useState<Set<string>>(new Set());
  const [inspectingOpp, setInspectingOpp] = useState<MyOpp | null>(null);

  const removeFromDealMutation = useMutation({
    mutationFn: async (opportunityId: string) => {
      const res = await apiRequest("POST", "/api/ae/remove-from-deal", { opportunityId });
      if (!res.ok) throw new Error("Failed to remove from deal");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Removed", description: "Opportunity removed from deal." });
      queryClient.invalidateQueries({ queryKey: ["/api/ae/my-opportunities"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ae/my-accounts"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove from deal", variant: "destructive" });
    },
  });

  const toggleDealExpand = (dealOppId: string) => {
    setExpandedDeals(prev => {
      const next = new Set(prev);
      if (next.has(dealOppId)) next.delete(dealOppId); else next.add(dealOppId);
      return next;
    });
  };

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

  const topLevelFiltered = filtered.filter(o => !o.parentDealOppId);

  const toggleAll = () => {
    if (selectedIds.size === topLevelFiltered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(topLevelFiltered.map(o => o.opportunityId)));
    }
  };

  const selectedOpps = opps.filter(o => selectedIds.has(o.opportunityId));
  const linkableSelected = selectedOpps.filter(o => !o.parentDealOppId && !o.isDeal);
  const selectedAccounts = Array.from(new Set(linkableSelected.map(o => o.ultimateParentName || o.accountName)));
  const selectedTotal = selectedOpps.reduce((s, o) => s + o.iArr, 0);

  const handleCreateDeal = () => {
    const firstSelected = linkableSelected[0];
    if (!firstSelected) return;
    createDealMutation.mutate({
      name: dealForm.name,
      accountName: selectedAccounts.join(" + "),
      accountIdLong: firstSelected?.accountIdLong,
      ultimateParentIdLong: firstSelected?.ultimateParentIdLong,
      ultimateParentName: selectedAccounts.join(" + "),
      iArr: dealForm.iArr || linkableSelected.reduce((s, o) => s + o.iArr, 0),
      closeDate: dealForm.closeDate,
      stage: dealForm.stage,
      forecastCategory: dealForm.forecastCategory,
      type: dealForm.type,
      linkedOpportunityIds: linkableSelected.map(o => o.opportunityId),
      territoryUltimateGeo: firstSelected?.territoryUltimateGeo,
      territoryArea: firstSelected?.territoryArea,
      territoryRegion: firstSelected?.territoryRegion,
    });
  };

  useEffect(() => {
    if (coachingChatRef.current) {
      coachingChatRef.current.scrollTop = coachingChatRef.current.scrollHeight;
    }
  }, [coachingMessages]);

  const coachingStreamResponse = useCallback(async (chatHistory: CoachingMessage[], sessId?: number | null) => {
    if (selectedOpps.length === 0) return;
    const primaryOpp = selectedOpps[0];
    setCoachingStreaming(true);

    try {
      const res = await authFetch("/api/deal-coaching/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunityId: primaryOpp.id,
          messages: chatHistory,
          sessionId: sessId || coachingSessionId,
        }),
      });

      if (!res.ok) throw new Error("Coaching failed");

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream");

      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      setCoachingMessages(prev => [...prev, { role: "assistant", content: "" }]);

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
            if (data.sessionId && !coachingSessionId) {
              setCoachingSessionId(data.sessionId);
            }
            if (data.done) break;
            if (data.content) {
              accumulated += data.content;
              setCoachingMessages(prev => {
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
      setCoachingMessages(prev => [...prev, { role: "assistant", content: "I encountered an error. Please try again." }]);
    } finally {
      setCoachingStreaming(false);
    }
  }, [selectedOpps, coachingSessionId, queryClient]);

  const startCoachingSession = useCallback(async () => {
    if (selectedOpps.length === 0) return;
    setCoachingStarted(true);
    setCoachingMessages([]);
    setCoachingSessionId(null);
    await coachingStreamResponse([], null);
  }, [selectedOpps, coachingStreamResponse]);

  const sendCoachingMessage = useCallback(async () => {
    const text = coachingInput.trim();
    if (!text || coachingStreaming) return;
    setCoachingInput("");

    const newMessages: CoachingMessage[] = [...coachingMessages, { role: "user", content: text }];
    setCoachingMessages(newMessages);
    await coachingStreamResponse(newMessages, coachingSessionId);
  }, [coachingInput, coachingStreaming, coachingMessages, coachingStreamResponse, coachingSessionId]);

  const resetCoaching = useCallback(() => {
    setCoachingMessages([]);
    setCoachingStarted(false);
    setCoachingSessionId(null);
    setCoachingInput("");
  }, []);

  const generateActivitySummary = useCallback(async () => {
    if (opps.length === 0) return;
    setActivityLoading(true);
    try {
      const context = opps.filter(o => !o.parentDealOppId).map(o =>
        `${o.name} | Account: ${o.accountName || o.ultimateParentName} | iARR: ${formatCompact(o.iArr)} | Stage: ${o.stage} | Forecast: ${o.forecastCategory} | Close: ${o.closeDate ? new Date(o.closeDate).toLocaleDateString() : "N/A"} | Type: ${o.type}`
      ).join("\n");
      const res = await authFetch("/api/ai/deal-activity-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context }),
      });
      if (!res.ok) throw new Error("Failed");
      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream");
      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        const lines = text.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) { full += data.content; setActivitySummary(full); }
            } catch {}
          }
        }
      }
      activityFiredRef.current = true;
    } catch {
      setActivitySummary("Unable to generate activity summary at this time.");
    } finally {
      setActivityLoading(false);
    }
  }, [opps]);

  useEffect(() => {
    if (opps.length > 0 && !activityFiredRef.current && !activityLoading) {
      generateActivitySummary();
    }
  }, [opps.length]);

  const panelMode = showCreateDeal ? "create" : showCoaching ? "coach" : null;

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
        {(() => {
          const topLevel = opps.filter(o => !o.parentDealOppId);
          const totalValue = topLevel.reduce((s, o) => s + o.iArr, 0);
          const deals = opps.filter(o => o.isDeal);
          return (
            <>
              <Card className="apple-card">
                <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">My Opportunities</CardTitle></CardHeader>
                <CardContent>
                  <div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{topLevel.length}</div>
                  {deals.length > 0 && <p className="text-[12px] text-muted-foreground mt-1">{deals.length} deal{deals.length > 1 ? "s" : ""} grouping {opps.filter(o => o.parentDealOppId).length} opps</p>}
                </CardContent>
              </Card>
              <Card className="apple-card">
                <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Total Value</CardTitle></CardHeader>
                <CardContent><div className="text-[32px] font-bold tracking-tight text-blue-600" style={{ letterSpacing: "-0.02em" }}>{formatCompact(totalValue)}</div></CardContent>
              </Card>
              <Card className="apple-card">
                <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">Unique Accounts</CardTitle></CardHeader>
                <CardContent><div className="text-[32px] font-bold tracking-tight" style={{ letterSpacing: "-0.02em" }}>{new Set(topLevel.map(o => o.ultimateParentIdLong || o.accountIdLong)).size}</div></CardContent>
              </Card>
            </>
          );
        })()}
      </div>

      <Card className="apple-card border-violet-100" data-testid="activity-summary-card">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <button onClick={() => activitySummary && setActivityCollapsed(c => !c)} className="flex items-center gap-2 cursor-pointer">
              <CardTitle className="text-[15px] font-bold flex items-center gap-2">
                <Bot className="h-4.5 w-4.5 text-violet-600" />
                Manager's Perspective
              </CardTitle>
              {activitySummary && (
                activityCollapsed ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronUp className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
            <Button variant="ghost" size="sm" onClick={generateActivitySummary} disabled={activityLoading} className="text-[11px] text-muted-foreground hover:text-foreground h-7 px-2" data-testid="button-refresh-activity-summary">
              {activityLoading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <RotateCcw className="h-3 w-3 mr-1" />}
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {activityLoading && !activitySummary ? (
            <div className="flex items-center gap-2 text-muted-foreground py-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-[13px]">Analyzing deal activity...</span>
            </div>
          ) : activitySummary ? (
            <div className="text-[13px] leading-relaxed text-foreground/85">
              {activityCollapsed ? (
                <div className="cursor-pointer" onClick={() => setActivityCollapsed(false)} data-testid="activity-summary-collapsed">
                  <p className="text-[13px] text-foreground/85">{truncatePlainText(activitySummary, 180)}</p>
                  <span className="text-violet-600 text-[12px] font-medium mt-1 inline-block">Show more</span>
                </div>
              ) : (
                <div data-testid="activity-summary-expanded">
                  {activitySummary.split("\n\n").filter(p => p.trim()).map((para, i) => (
                    <p key={i} className="mb-2" dangerouslySetInnerHTML={{ __html: renderParagraphText(para) }} />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground">Loading activity analysis...</p>
          )}
        </CardContent>
      </Card>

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
          <Button variant="outline" onClick={() => { setSelectionMode(m => { if (m) setSelectedIds(new Set()); return !m; }); }} className={`h-10 px-4 rounded-xl gap-2 text-[13px] font-semibold ${selectionMode ? "border-violet-300 bg-violet-50 text-violet-700" : ""}`} data-testid="button-toggle-select">
            <CheckCircle2 className="h-4 w-4" /> {selectionMode ? "Done Selecting" : "Select"}
          </Button>
          <Button onClick={() => { const next = !showCoaching; setShowCoaching(next); setShowCreateDeal(false); if (next) { setSelectionMode(true); } else { resetCoaching(); } }} className={`h-10 px-5 rounded-xl gap-2 ${showCoaching ? "bg-violet-700 text-white" : "bg-violet-600 hover:bg-violet-700 text-white"}`} data-testid="button-coach-deal">
            <GraduationCap className="h-4 w-4" /> Coach Deal
          </Button>
          <Button onClick={() => { const next = !showCreateDeal; setShowCreateDeal(next); setShowCoaching(false); resetCoaching(); if (next) { setSelectionMode(true); } }} className={`h-10 px-5 rounded-xl gap-2 ${showCreateDeal ? "bg-indigo-700 text-white" : "bg-indigo-600 hover:bg-indigo-700 text-white"}`} data-testid="button-create-deal">
            <Plus className="h-4 w-4" /> Create Deal
          </Button>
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

      {selectionMode && selectedIds.size > 0 && (
        <div className="flex items-center gap-3 px-1">
          <span className="text-[13px] text-muted-foreground font-medium">{selectedIds.size} selected — ${selectedTotal.toLocaleString()}</span>
        </div>
      )}

      <div className={`${panelMode === "coach" && coachingStarted ? "relative" : "flex gap-4"}`}>
        <div className={`${panelMode === "coach" && coachingStarted ? "opacity-30 pointer-events-none" : panelMode ? "flex-1 min-w-0" : "w-full"} transition-all duration-300`}>
          <Card className="apple-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="opps-table">
                <thead>
                  <tr className="border-b border-border/40">
                    {selectionMode && (
                      <th className="w-10 px-4 py-3">
                        <input type="checkbox" checked={filtered.filter(o => !o.parentDealOppId).length > 0 && selectedIds.size === filtered.filter(o => !o.parentDealOppId).length} onChange={toggleAll} className="rounded border-border" data-testid="checkbox-select-all" />
                      </th>
                    )}
                    <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opportunity</th>
                    <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account</th>
                    <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">iARR</th>
                    <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Stage</th>
                    <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Forecast</th>
                    <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Close Date</th>
                    <th className="w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const parentIds = new Set(filtered.filter(o => o.isDeal).map(o => o.opportunityId));
                    const childrenMap = new Map<string, MyOpp[]>();
                    const orphans: MyOpp[] = [];
                    filtered.filter(o => o.parentDealOppId).forEach(o => {
                      if (parentIds.has(o.parentDealOppId!)) {
                        const children = childrenMap.get(o.parentDealOppId!) || [];
                        children.push(o);
                        childrenMap.set(o.parentDealOppId!, children);
                      } else {
                        orphans.push(o);
                      }
                    });
                    const topLevel = [...filtered.filter(o => !o.parentDealOppId), ...orphans].sort((a, b) => b.iArr - a.iArr);

                    if (topLevel.length === 0) {
                      return <tr><td colSpan={selectionMode ? 8 : 7} className="text-center py-16 text-muted-foreground text-[14px]"><FileText className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />No opportunities match</td></tr>;
                    }

                    return topLevel.map(opp => {
                      const children = childrenMap.get(opp.opportunityId) || [];
                      const isExpanded = expandedDeals.has(opp.opportunityId);
                      const isDealRow = opp.isDeal && children.length > 0;

                      return (
                        <React.Fragment key={opp.opportunityId}>
                          <tr className={`border-b border-border/20 hover:bg-indigo-50/30 transition-colors cursor-pointer ${selectionMode && selectedIds.has(opp.opportunityId) ? "bg-indigo-50/50" : ""}`} data-testid={`row-opp-${opp.opportunityId}`} onClick={(e) => { if ((e.target as HTMLElement).closest('input, button')) return; setInspectingOpp(opp); }}>
                            {selectionMode && (
                              <td className="w-10 px-4 py-3">
                                <input type="checkbox" checked={selectedIds.has(opp.opportunityId)} onChange={() => toggleSelect(opp.opportunityId)} className="rounded border-border" data-testid={`checkbox-opp-${opp.opportunityId}`} />
                              </td>
                            )}
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {isDealRow && (
                                  <button onClick={(e) => { e.stopPropagation(); toggleDealExpand(opp.opportunityId); }} className="p-0.5 rounded hover:bg-indigo-100 transition-colors cursor-pointer" data-testid={`toggle-deal-${opp.opportunityId}`}>
                                    <ChevronRight className={`h-4 w-4 text-indigo-400 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                                  </button>
                                )}
                                {isDealRow && <Layers className="h-4 w-4 text-indigo-500 shrink-0" />}
                                <div>
                                  <span className={`text-[14px] font-medium ${isDealRow ? "text-indigo-700 font-semibold" : "text-foreground"}`}>{opp.name}</span>
                                  {isDealRow && <span className="text-[11px] text-indigo-400 ml-2">({children.length} opps)</span>}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-[13px] text-muted-foreground">{opp.accountName || opp.ultimateParentName}</span>
                            </td>
                            <td className="px-4 py-3 text-right text-[14px] tabular-nums font-medium">{formatCompact(opp.iArr)}</td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${stageBadge(opp.stage)}`}>{isDealRow ? "Deal" : opp.stage}</Badge>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-[13px] text-muted-foreground">{opp.forecastCategory}</span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-[13px] text-muted-foreground tabular-nums">{opp.closeDate ? new Date(opp.closeDate).toLocaleDateString() : "—"}</span>
                            </td>
                            <td className="w-10 px-2">
                              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-indigo-500 transition-colors" />
                            </td>
                          </tr>
                          {isDealRow && isExpanded && children.sort((a, b) => b.iArr - a.iArr).map(child => (
                            <tr key={child.opportunityId} className="border-b border-border/10 hover:bg-indigo-50/20 transition-colors cursor-pointer" data-testid={`row-child-${child.opportunityId}`} onClick={(e) => { if ((e.target as HTMLElement).closest('input, button')) return; setInspectingOpp(child); }}>
                              {selectionMode && (
                                <td className="w-10 px-4 py-2.5">
                                  <input type="checkbox" checked={selectedIds.has(child.opportunityId)} onChange={() => toggleSelect(child.opportunityId)} className="rounded border-border" data-testid={`checkbox-opp-${child.opportunityId}`} />
                                </td>
                              )}
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-2 ml-7">
                                  <div className="w-px h-4 bg-indigo-200 shrink-0" />
                                  <span className="text-[13px] text-foreground">{child.name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                <span className="text-[12px] text-muted-foreground">{child.accountName || child.ultimateParentName}</span>
                              </td>
                              <td className="px-4 py-2.5 text-right text-[13px] tabular-nums">{formatCompact(child.iArr)}</td>
                              <td className="px-4 py-2.5">
                                <Badge variant="outline" className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${stageBadge(child.stage)}`}>{child.stage}</Badge>
                              </td>
                              <td className="px-4 py-2.5">
                                <span className="text-[12px] text-muted-foreground">{child.forecastCategory}</span>
                              </td>
                              <td className="px-4 py-2.5">
                                <span className="text-[12px] text-muted-foreground tabular-nums">{child.closeDate ? new Date(child.closeDate).toLocaleDateString() : "—"}</span>
                              </td>
                              <td className="w-10 px-2 py-2.5">
                                <button
                                  onClick={(e) => { e.stopPropagation(); removeFromDealMutation.mutate(child.opportunityId); }}
                                  disabled={removeFromDealMutation.isPending}
                                  className="p-1 rounded hover:bg-red-100 text-muted-foreground hover:text-red-600 transition-colors cursor-pointer"
                                  title="Remove from deal"
                                  data-testid={`remove-from-deal-${child.opportunityId}`}
                                >
                                  <Unlink className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {panelMode && (
          <div className={`${panelMode === "coach" && coachingStarted ? "w-full mt-4" : "w-[420px] shrink-0"} animate-in slide-in-from-right-4 duration-300 transition-all`} data-testid="side-panel">
            <Card className={`apple-card ${panelMode === "coach" && coachingStarted ? "sticky top-0" : "sticky top-4"} ${panelMode === "coach" ? "border-violet-200" : "border-indigo-200"}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-[15px] font-bold flex items-center gap-2">
                    {panelMode === "coach" ? (
                      <><GraduationCap className="h-4.5 w-4.5 text-violet-600" /> Coach Deal</>
                    ) : (
                      <><Target className="h-4.5 w-4.5 text-indigo-600" /> Create Deal</>
                    )}
                  </CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => { setShowCreateDeal(false); setShowCoaching(false); resetCoaching(); }} className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground" data-testid="button-close-panel">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {selectedIds.size === 0 && (
                  <p className="text-[12px] text-amber-600 mt-1">{selectionMode ? "Select opportunities from the table to get started" : "Turn on Select mode to choose opportunities"}</p>
                )}
              </CardHeader>

              {panelMode === "coach" && coachingStarted ? (
                <CardContent className="p-0">
                  <div className="px-4 pb-2 flex items-center justify-between">
                    <span className="text-[12px] text-muted-foreground">{selectedOpps.length} opp(s) — ${selectedTotal.toLocaleString()}</span>
                    <Button variant="ghost" size="sm" onClick={() => { setCoachingStarted(false); setCoachingMessages([]); setCoachingSessionId(null); setCoachingInput(""); }} className="text-[11px] text-muted-foreground hover:text-foreground h-7 px-2" data-testid="button-restart-inline-coaching">
                      <RotateCcw className="h-3 w-3 mr-1" /> New
                    </Button>
                  </div>
                  <div ref={coachingChatRef} className="max-h-[75vh] overflow-y-auto px-4 space-y-3 pb-3" data-testid="inline-coaching-chat">
                    {coachingMessages.map((msg, idx) => (
                      <div key={idx} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                        {msg.role === "assistant" && (
                          <div className="flex-shrink-0 w-6 h-6 rounded-full bg-violet-100 flex items-center justify-center mt-0.5">
                            <Bot className="h-3.5 w-3.5 text-violet-600" />
                          </div>
                        )}
                        <div className={`max-w-[85%] rounded-xl px-3 py-2 ${
                          msg.role === "user"
                            ? "bg-indigo-600 text-white"
                            : "bg-muted/50 border border-border/40"
                        }`}>
                          {msg.role === "user" ? (
                            <p className="text-[12px] leading-relaxed">{msg.content}</p>
                          ) : (
                            <div className="space-y-0.5 text-[12px]">{renderChatMarkdown(msg.content)}</div>
                          )}
                        </div>
                        {msg.role === "user" && (
                          <div className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center mt-0.5">
                            <User className="h-3.5 w-3.5 text-indigo-600" />
                          </div>
                        )}
                      </div>
                    ))}
                    {coachingStreaming && coachingMessages.length > 0 && coachingMessages[coachingMessages.length - 1].content === "" && (
                      <div className="flex gap-2">
                        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-violet-100 flex items-center justify-center">
                          <Bot className="h-3.5 w-3.5 text-violet-600" />
                        </div>
                        <div className="bg-muted/50 border border-border/40 rounded-xl px-3 py-2">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span className="text-[12px]">Thinking...</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-border/40 px-4 py-3 space-y-2">
                    <div className="flex gap-2">
                      <Input
                        ref={coachingInputRef}
                        placeholder={coachingStreaming ? "Waiting..." : "Type your response..."}
                        value={coachingInput}
                        onChange={(e) => setCoachingInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendCoachingMessage(); } }}
                        disabled={coachingStreaming}
                        className="flex-1 h-9 text-[13px]"
                        data-testid="input-inline-coaching-message"
                      />
                      <Button onClick={sendCoachingMessage} disabled={coachingStreaming || !coachingInput.trim()} size="sm" className="h-9 px-3 bg-violet-600 hover:bg-violet-700 text-white" data-testid="button-send-inline-coaching">
                        <Send className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => setCoachingInput("Generate scorecard")} className="text-[10px] px-2 py-0.5 rounded-md bg-muted/50 border border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer" data-testid="button-inline-quick-scorecard">Scorecard</button>
                      <button onClick={() => setCoachingInput("Wrap up and summarize")} className="text-[10px] px-2 py-0.5 rounded-md bg-muted/50 border border-border/40 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer" data-testid="button-inline-quick-wrapup">Wrap Up</button>
                    </div>
                  </div>
                </CardContent>
              ) : (
                <CardContent className="space-y-3 pt-2">
                  {selectedIds.size > 0 && (
                    <div className="space-y-3">
                      <div className="space-y-1 max-h-[20vh] overflow-y-auto">
                        {selectedOpps.map(opp => (
                          <div key={opp.opportunityId} className="flex items-center justify-between py-1.5 px-2 rounded-lg bg-muted/30 text-[12px]">
                            <span className="font-medium text-foreground truncate flex-1 mr-2">{opp.name}</span>
                            <span className="text-muted-foreground shrink-0">${opp.iArr.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[13px] px-1 border-t border-border/30 pt-2">
                        <span className="text-muted-foreground">Total Value</span>
                        <span className="font-bold text-foreground">${selectedTotal.toLocaleString()}</span>
                      </div>

                      {panelMode === "create" && (
                        <div className="space-y-2">
                          <div>
                            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">Deal Name *</label>
                            <Input value={dealForm.name} onChange={(e) => setDealForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Enterprise Bundle" className="h-9 text-[13px]" data-testid="input-deal-name" />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">Amount</label>
                              <Input type="number" value={dealForm.iArr} onChange={(e) => setDealForm(p => ({ ...p, iArr: e.target.value }))} placeholder={formatCompact(selectedTotal)} className="h-9 text-[13px]" data-testid="input-deal-amount" />
                            </div>
                            <div>
                              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">Close Date</label>
                              <Input type="date" value={dealForm.closeDate} onChange={(e) => setDealForm(p => ({ ...p, closeDate: e.target.value }))} className="h-9 text-[13px]" data-testid="input-deal-close-date" />
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">Stage</label>
                              <select value={dealForm.stage} onChange={(e) => setDealForm(p => ({ ...p, stage: e.target.value }))} className="h-9 w-full rounded-md border border-border bg-background px-2 text-[12px]" data-testid="select-deal-stage">
                                <option value="Pipeline">Pipeline</option>
                                <option value="Discovery">Discovery</option>
                                <option value="Qualification">Qualification</option>
                                <option value="Proposal">Proposal</option>
                                <option value="Negotiation">Negotiation</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">Forecast</label>
                              <select value={dealForm.forecastCategory} onChange={(e) => setDealForm(p => ({ ...p, forecastCategory: e.target.value }))} className="h-9 w-full rounded-md border border-border bg-background px-2 text-[12px]" data-testid="select-deal-forecast">
                                <option value="Pipeline">Pipeline</option>
                                <option value="Upside">Upside</option>
                                <option value="Probable">Probable</option>
                                <option value="Commit">Commit</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">Type</label>
                              <select value={dealForm.type} onChange={(e) => setDealForm(p => ({ ...p, type: e.target.value }))} className="h-9 w-full rounded-md border border-border bg-background px-2 text-[12px]" data-testid="select-deal-type">
                                <option value="New Business">New Business</option>
                                <option value="Expansion">Expansion</option>
                                <option value="Renewal">Renewal</option>
                                <option value="Upsell">Upsell</option>
                              </select>
                            </div>
                          </div>
                          {linkableSelected.length === 0 && <p className="text-[11px] text-amber-600">Select regular opportunities (not deals or grouped items) to create a deal.</p>}
                          <Button onClick={handleCreateDeal} disabled={!dealForm.name.trim() || createDealMutation.isPending || linkableSelected.length === 0} className="w-full h-10 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl gap-2 text-[13px] font-semibold" data-testid="button-submit-deal">
                            {createDealMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                            Create Deal
                          </Button>
                        </div>
                      )}

                      {panelMode === "coach" && (
                        <Button
                          onClick={startCoachingSession}
                          disabled={coachingStreaming}
                          className="w-full h-10 text-[13px] font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-xl"
                          data-testid="button-start-inline-coaching"
                        >
                          <GraduationCap className="h-4 w-4 mr-2" />
                          Start Coaching Session
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          </div>
        )}
      </div>

      {inspectingOpp && (
        <DealInspectionPanel opp={inspectingOpp} onClose={() => setInspectingOpp(null)} />
      )}
    </div>
  );
}

function DealInspectionPanel({ opp, onClose }: { opp: MyOpp; onClose: () => void }) {
  const { data: dealDetail } = useQuery<any>({
    queryKey: [`/api/opportunities/${opp.opportunityId}`],
    queryFn: async () => {
      const res = await authFetch(`/api/opportunities/${opp.opportunityId}`);
      if (!res.ok) return null;
      return res.json();
    },
  });

  const { data: activities = [] } = useQuery<any[]>({
    queryKey: [`/api/opportunities/${opp.opportunityId}/activities`],
    queryFn: async () => {
      const res = await authFetch(`/api/opportunities/${opp.opportunityId}/activities`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: notes = [] } = useQuery<any[]>({
    queryKey: [`/api/opportunities/${opp.opportunityId}/notes`],
    queryFn: async () => {
      const res = await authFetch(`/api/opportunities/${opp.opportunityId}/notes`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: history = [] } = useQuery<any[]>({
    queryKey: [`/api/opportunities/${opp.opportunityId}/history`],
    queryFn: async () => {
      const res = await authFetch(`/api/opportunities/${opp.opportunityId}/history`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const [activeSection, setActiveSection] = useState<"overview" | "activity" | "notes" | "history">("overview");
  const deal = dealDetail || opp;

  const stageBadge = (stage: string) => {
    if (stage === "Closed Won Booked" || stage === "Closed Won Pending") return "bg-emerald-100 text-emerald-700 border-emerald-200";
    if (stage.toLowerCase().includes("closed") || stage.toLowerCase().includes("lost")) return "bg-red-100 text-red-700 border-red-200";
    return "bg-blue-100 text-blue-700 border-blue-200";
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-end justify-center" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid="deal-inspection-overlay">
      <p className="absolute top-6 left-1/2 -translate-x-1/2 text-white/60 text-[12px] font-medium pointer-events-none">Click outside to close</p>
      <div className="w-full max-w-5xl bg-background rounded-t-2xl shadow-2xl border border-border/60 animate-in slide-in-from-bottom-8 duration-300 delay-75 h-[80vh] flex flex-col" data-testid="deal-inspection-panel">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h2 className="text-[18px] font-bold text-foreground">{deal.name}</h2>
                <Badge variant="outline" className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${stageBadge(deal.stage)}`}>{deal.stage}</Badge>
              </div>
              <div className="flex items-center gap-3 mt-0.5">
                <span className="text-[13px] text-muted-foreground flex items-center gap-1"><Building2 className="h-3 w-3" />{deal.accountName || deal.ultimateParentName}</span>
                <span className="text-[12px] font-mono text-muted-foreground/60">{deal.opportunityId}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right mr-2">
              <div className="text-[22px] font-bold text-foreground tabular-nums">{formatCompact(deal.iArr || 0)}</div>
              <div className="text-[11px] text-muted-foreground">iARR</div>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" data-testid="button-close-inspection">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex border-b border-border/30 px-6 shrink-0">
          {(["overview", "activity", "notes", "history"] as const).map(tab => (
            <button key={tab} onClick={() => setActiveSection(tab)} className={`px-4 py-2.5 text-[13px] font-semibold capitalize border-b-2 transition-colors cursor-pointer ${activeSection === tab ? "border-indigo-600 text-indigo-700" : "border-transparent text-muted-foreground hover:text-foreground"}`} data-testid={`tab-inspect-${tab}`}>
              {tab}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
          {activeSection === "overview" && (
            <div className="grid gap-5 md:grid-cols-2">
              <Card className="apple-card">
                <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold text-muted-foreground">Deal Details</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    ["Stage", deal.stage],
                    ["Forecast Category", deal.forecastCategory || deal.forecastCategoryName || "—"],
                    ["Close Date", deal.closeDate ? new Date(deal.closeDate).toLocaleDateString() : "—"],
                    ["Type", deal.type || "—"],
                    ["Owner", deal.opportunityOwnerName || deal.ownerName || "—"],
                    ["Account", deal.accountName || deal.ultimateParentName || "—"],
                  ].map(([label, value]) => (
                    <div key={label as string} className="flex items-center justify-between">
                      <span className="text-[12px] text-muted-foreground">{label}</span>
                      <span className="text-[13px] font-medium text-foreground">{value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
              <Card className="apple-card">
                <CardHeader className="pb-2"><CardTitle className="text-[13px] font-semibold text-muted-foreground">Financial Summary</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    ["iARR", formatCompact(deal.iArr || 0)],
                    ["Net New ARR", deal.netNewArr ? formatCompact(deal.netNewArr) : "—"],
                    ["Prior Year ARR", deal.priorYearArr ? formatCompact(deal.priorYearArr) : "—"],
                    ["Services Budget", deal.servicesBudget ? formatCompact(deal.servicesBudget) : "—"],
                  ].map(([label, value]) => (
                    <div key={label as string} className="flex items-center justify-between">
                      <span className="text-[12px] text-muted-foreground">{label}</span>
                      <span className="text-[13px] font-bold text-foreground tabular-nums">{value}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}

          {activeSection === "activity" && (
            <div className="space-y-3">
              {activities.length === 0 ? (
                <p className="text-center text-muted-foreground text-[13px] py-8">No activities logged yet</p>
              ) : (
                activities.map((act: any, idx: number) => (
                  <div key={idx} className="flex gap-3 items-start py-2 border-b border-border/20 last:border-0">
                    <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                      <Clock className="h-4 w-4 text-indigo-600" />
                    </div>
                    <div>
                      <p className="text-[13px] font-medium text-foreground">{act.type || act.activityType || "Activity"}</p>
                      <p className="text-[12px] text-muted-foreground mt-0.5">{act.description || act.notes || ""}</p>
                      <p className="text-[11px] text-muted-foreground/60 mt-1">{act.createdAt ? new Date(act.createdAt).toLocaleDateString() : ""}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeSection === "notes" && (
            <div className="space-y-3">
              {notes.length === 0 ? (
                <p className="text-center text-muted-foreground text-[13px] py-8">No notes yet</p>
              ) : (
                notes.map((note: any, idx: number) => (
                  <div key={idx} className="py-2 border-b border-border/20 last:border-0">
                    <p className="text-[13px] text-foreground">{note.content}</p>
                    <p className="text-[11px] text-muted-foreground/60 mt-1">{note.createdAt ? new Date(note.createdAt).toLocaleDateString() : ""}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeSection === "history" && (
            <div className="space-y-3">
              {history.length === 0 ? (
                <p className="text-center text-muted-foreground text-[13px] py-8">No change history available</p>
              ) : (
                history.map((h: any, idx: number) => (
                  <div key={idx} className="flex gap-3 items-start py-2 border-b border-border/20 last:border-0">
                    <div className="w-2 h-2 rounded-full bg-indigo-300 mt-2 shrink-0" />
                    <div>
                      <p className="text-[13px] text-foreground"><span className="font-medium">{h.field || h.fieldName || "Field"}</span> changed from <span className="text-muted-foreground">{h.oldValue || "—"}</span> to <span className="font-medium">{h.newValue || "—"}</span></p>
                      <p className="text-[11px] text-muted-foreground/60 mt-0.5">{h.changedAt || h.createdAt ? new Date(h.changedAt || h.createdAt).toLocaleDateString() : ""}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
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

interface CoachingMessage {
  role: "user" | "assistant";
  content: string;
}

interface CoachingSessionSummary {
  id: number;
  opportunityName: string;
  accountName: string;
  dealAmount: number;
  agentType?: string;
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
  const [agentType, setAgentType] = useState<"deal_coach" | "competitive_analysis">("deal_coach");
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
          agentType,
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
  }, [selectedDeal, activeSessionId, queryClient, agentType]);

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

  const dealAmount = selectedDeal?.iArr || 0;

  return (
    <div className="space-y-4" data-testid="deal-coaching-tab">
      {!sessionStarted ? (
        <Card className="border-border/40 shadow-sm">
          <CardContent className="pt-5">
            <div className="grid grid-cols-2 gap-3 mb-4">
              <button
                onClick={() => setAgentType("deal_coach")}
                className={`relative flex flex-col items-start gap-1.5 p-4 rounded-xl border-2 transition-all cursor-pointer text-left ${
                  agentType === "deal_coach"
                    ? "border-violet-500 bg-violet-50/50 dark:bg-violet-950/20 shadow-sm"
                    : "border-border/40 hover:border-border hover:bg-muted/30"
                }`}
                data-testid="btn-agent-deal-coach"
              >
                {agentType === "deal_coach" && <div className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-violet-500" />}
                <div className="flex items-center gap-2">
                  <GraduationCap className={`h-5 w-5 ${agentType === "deal_coach" ? "text-violet-600" : "text-muted-foreground"}`} />
                  <span className={`text-[14px] font-semibold ${agentType === "deal_coach" ? "text-violet-700 dark:text-violet-300" : "text-foreground"}`}>Deal Coach</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Structured deal review — validates fundamentals, diagnoses risks, and produces a coaching scorecard.
                </p>
              </button>
              <button
                onClick={() => setAgentType("competitive_analysis")}
                className={`relative flex flex-col items-start gap-1.5 p-4 rounded-xl border-2 transition-all cursor-pointer text-left ${
                  agentType === "competitive_analysis"
                    ? "border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-sm"
                    : "border-border/40 hover:border-border hover:bg-muted/30"
                }`}
                data-testid="btn-agent-competitive"
              >
                {agentType === "competitive_analysis" && <div className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-orange-500" />}
                <div className="flex items-center gap-2">
                  <Swords className={`h-5 w-5 ${agentType === "competitive_analysis" ? "text-orange-600" : "text-muted-foreground"}`} />
                  <span className={`text-[14px] font-semibold ${agentType === "competitive_analysis" ? "text-orange-700 dark:text-orange-300" : "text-foreground"}`}>Competitive Analysis</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Maps incumbent landscape, identifies displacement opportunities, and builds competitive proof plans.
                </p>
              </button>
            </div>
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
                  className={`w-full h-11 text-[14px] font-semibold text-white ${
                    agentType === "competitive_analysis"
                      ? "bg-orange-600 hover:bg-orange-700"
                      : "bg-violet-600 hover:bg-violet-700"
                  }`}
                  data-testid="button-start-coaching"
                >
                  {agentType === "competitive_analysis" ? (
                    <Swords className="h-4 w-4 mr-2" />
                  ) : (
                    <GraduationCap className="h-4 w-4 mr-2" />
                  )}
                  {agentType === "competitive_analysis" ? "Start Competitive Analysis" : "Start Deal Coaching Session"}
                </Button>

                {pastSessions && pastSessions.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <div className="text-[13px] font-semibold text-muted-foreground">Past Sessions</div>
                    {pastSessions.map(s => (
                      <button
                        key={s.id}
                        onClick={() => loadPastSession(s.id)}
                        className={`w-full text-left p-3 rounded-lg bg-background border border-border/30 transition-colors cursor-pointer ${
                          s.agentType === "competitive_analysis" ? "hover:border-orange-300" : "hover:border-violet-300"
                        }`}
                        data-testid={`coaching-session-${s.id}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={`text-[10px] px-1.5 ${
                              s.agentType === "competitive_analysis"
                                ? "bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400 dark:border-orange-800"
                                : "bg-violet-50 text-violet-600 border-violet-200 dark:bg-violet-950/30 dark:text-violet-400 dark:border-violet-800"
                            }`}>
                              {s.agentType === "competitive_analysis" ? "Competitive" : "Deal Coach"}
                            </Badge>
                            <Badge variant="outline" className={`text-[10px] px-1.5 ${s.status === "completed" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "bg-amber-50 text-amber-600 border-amber-200"}`}>
                              {s.status === "completed" ? "Completed" : "In Progress"}
                            </Badge>
                            <span className="text-[12px] text-muted-foreground">{new Date(s.createdAt).toLocaleDateString()}</span>
                          </div>
                          {s.likelihoodScore != null && (
                            <Badge variant="outline" className="text-[10px] px-1.5">
                              Score: {s.likelihoodScore}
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
                {agentType === "competitive_analysis" ? (
                  <Swords className="h-5 w-5 text-orange-500" />
                ) : (
                  <GraduationCap className="h-5 w-5 text-violet-500" />
                )}
                {agentType === "competitive_analysis" ? "Competitive Analysis" : "Deal Coaching"} — {selectedDeal?.name}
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

function ForecastCalendarTab() {
  const [inspectingOpp, setInspectingOpp] = useState<MyOpp | null>(null);
  const [selectedQuarter, setSelectedQuarter] = useState<string | null>(null);
  const [quarterCalls, setQuarterCalls] = useState<Record<string, number>>({});
  const [editingQuarter, setEditingQuarter] = useState<string | null>(null);
  const [quarterViewMode, setQuarterViewMode] = useState<"fy" | "next4">("fy");
  const [editCallValue, setEditCallValue] = useState("");
  const [calendarFilter, setCalendarFilter] = useState("All");
  const [calendarSearch, setCalendarSearch] = useState("");
  const { toast } = useToast();

  const { data: opps = [], isLoading } = useQuery<MyOpp[]>({
    queryKey: ["/api/ae/my-opportunities"],
    queryFn: async () => {
      const res = await authFetch("/api/ae/my-opportunities");
      if (!res.ok) throw new Error("Failed to load opportunities");
      return res.json();
    },
    staleTime: 60_000,
  });

  const { data: tenantSettings } = useQuery<{ fiscalYearStart?: string }>({
    queryKey: ["/api/tenant/settings"],
    queryFn: async () => {
      const res = await authFetch("/api/tenant/settings");
      if (!res.ok) return {};
      return res.json();
    },
    staleTime: 300_000,
  });

  const fiscalYearStart = tenantSettings?.fiscalYearStart || "Feb";
  const allQuarters = generateFiscalQuartersWithDates(fiscalYearStart, 8);
  const currentIdx = allQuarters.findIndex(q => q.isCurrent);
  const fyPrefix = currentIdx >= 0 ? allQuarters[currentIdx].value.split("-")[0] : allQuarters[0]?.value.split("-")[0] || "FY";

  const fyQuartersRaw = allQuarters.filter(q => q.value.startsWith(fyPrefix)).slice(0, 4);
  const next4Raw = currentIdx >= 0 ? allQuarters.slice(currentIdx, currentIdx + 4) : fyQuartersRaw;
  const selectedRaw = quarterViewMode === "next4" ? next4Raw : fyQuartersRaw;

  const quarters = selectedRaw.map(q => ({
    key: q.value,
    label: q.value.split("-")[1],
    fullLabel: q.label,
    start: new Date(q.start),
    end: new Date(q.end),
    isCurrent: q.isCurrent,
  }));

  const fyLabel = fyPrefix.replace("FY", "FY ");

  const activeQKey = selectedQuarter || quarters.find(q => q.isCurrent)?.key || quarters[0]?.key;
  const activeQ = quarters.find(q => q.key === activeQKey) || quarters[0];

  const topLevel = opps.filter(o => !o.parentDealOppId);

  const getQuarterStats = (q: typeof quarters[0]) => {
    const qOpps = topLevel.filter(o => {
      if (!o.closeDate) return false;
      const d = new Date(o.closeDate);
      return d >= q.start && d <= q.end;
    });
    const closedWon = qOpps.filter(o => o.stage.toLowerCase().includes("closed won"));
    const open = qOpps.filter(o => !o.stage.toLowerCase().includes("closed") && !o.stage.toLowerCase().includes("lost"));
    const committed = open.filter(o => o.forecastCategory === "Committed" || o.forecastCategory === "Commit");
    const probable = open.filter(o => o.forecastCategory === "Probable");
    const closedWonTotal = closedWon.reduce((s, o) => s + o.iArr, 0);
    const committedTotal = committed.reduce((s, o) => s + o.iArr, 0);
    const probableTotal = probable.reduce((s, o) => s + o.iArr, 0);
    const pipeline = qOpps.reduce((s, o) => s + o.iArr, 0);
    const mathForecast = closedWonTotal + committedTotal + probableTotal;
    return { closedWonTotal, committedTotal, probableTotal, mathForecast, pipeline, dealCount: qOpps.length };
  };

  const activeStats = activeQ ? getQuarterStats(activeQ) : { closedWonTotal: 0, committedTotal: 0, probableTotal: 0, mathForecast: 0, pipeline: 0, dealCount: 0 };
  const myCall = quarterCalls[activeQKey] ?? activeStats.mathForecast;
  const variance = myCall - activeStats.mathForecast;
  const dealCoverage = activeStats.mathForecast > 0 ? activeStats.pipeline / activeStats.mathForecast : 0;

  const handleSaveQuarterCall = () => {
    const val = parseFloat(editCallValue);
    if (!isNaN(val) && editingQuarter) {
      setQuarterCalls(prev => ({ ...prev, [editingQuarter]: val }));
      toast({ title: `${editingQuarter} call saved` });
    }
    setEditingQuarter(null);
  };

  const filterCategories = ["All", "Closed Won", "Committed", "Probable", "Upside", "Pipeline"];

  const getFilteredOpps = () => {
    if (!activeQ) return [];
    let qOpps = topLevel.filter(o => {
      if (!o.closeDate) return false;
      const d = new Date(o.closeDate);
      return d >= activeQ.start && d <= activeQ.end;
    });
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
      qOpps = qOpps.filter(o => o.name.toLowerCase().includes(s) || (o.accountName || o.ultimateParentName || "").toLowerCase().includes(s));
    }
    return qOpps.sort((a, b) => b.iArr - a.iArr);
  };

  const filteredOpps = getFilteredOpps();

  const stageBadge = (stage: string) => {
    if (stage === "Closed Won Booked" || stage === "Closed Won Pending") return "bg-emerald-100 text-emerald-700 border-emerald-200";
    if (stage.toLowerCase().includes("closed") || stage.toLowerCase().includes("lost")) return "bg-red-100 text-red-700 border-red-200";
    return "bg-blue-100 text-blue-700 border-blue-200";
  };

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>;
  }

  return (
    <div className="space-y-6" data-testid="forecast-calendar-tab">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-0.5 border border-border/40 text-[12px]">
          <button
            onClick={() => { setQuarterViewMode("fy"); setSelectedQuarter(null); }}
            className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
              quarterViewMode === "fy"
                ? "bg-white text-indigo-700 shadow-sm border border-indigo-200"
                : "text-muted-foreground hover:text-foreground"
            }`}
            data-testid="toggle-fy-view"
          >
            {fyLabel}
          </button>
          <button
            onClick={() => { setQuarterViewMode("next4"); setSelectedQuarter(null); }}
            className={`px-3 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
              quarterViewMode === "next4"
                ? "bg-white text-indigo-700 shadow-sm border border-indigo-200"
                : "text-muted-foreground hover:text-foreground"
            }`}
            data-testid="toggle-next4-view"
          >
            Next 4 Quarters
          </button>
        </div>

        <div className="flex items-center gap-1.5 bg-muted/40 rounded-xl p-1 border border-border/50">
          {quarters.map((q) => (
            <button
              key={q.key}
              onClick={() => setSelectedQuarter(q.key)}
              className={`px-4 py-2 text-[13px] font-bold rounded-lg transition-all cursor-pointer ${
                activeQKey === q.key
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/80"
              }`}
              data-testid={`tab-quarter-${q.label}`}
            >
              {q.label}
              {q.isCurrent && <span className="ml-1 text-[9px] opacity-80 font-semibold">(Now)</span>}
            </button>
          ))}
        </div>
        <span className="text-[13px] text-muted-foreground">
          {activeQ && `${activeQ.start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} — ${activeQ.end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`}
        </span>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card className="apple-card border-indigo-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold text-muted-foreground flex items-center gap-2"><BarChart3 className="h-4 w-4 text-indigo-500" />Math Forecast</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[26px] font-bold text-foreground tabular-nums" style={{ letterSpacing: "-0.02em" }}>{formatCompact(activeStats.mathForecast)}</div>
            <p className="text-[11px] text-muted-foreground mt-1">Won + Committed + Probable</p>
          </CardContent>
        </Card>

        <Card className={`apple-card ${editingQuarter === activeQKey ? "border-indigo-400 ring-1 ring-indigo-200" : "border-violet-200"}`}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-[13px] font-semibold text-muted-foreground flex items-center gap-2"><DollarSign className="h-4 w-4 text-violet-500" />My Call</CardTitle>
              {editingQuarter !== activeQKey && (
                <Button variant="ghost" size="sm" onClick={() => { setEditingQuarter(activeQKey); setEditCallValue(myCall.toString()); }} className="h-7 px-2 text-muted-foreground hover:text-foreground" data-testid="button-edit-call">
                  <Edit3 className="h-3 w-3" />
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {editingQuarter === activeQKey ? (
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input type="number" value={editCallValue} onChange={(e) => setEditCallValue(e.target.value)} className="pl-8 h-9 text-[15px] font-bold" autoFocus onKeyDown={(e) => { if (e.key === "Enter") handleSaveQuarterCall(); if (e.key === "Escape") setEditingQuarter(null); }} data-testid="input-my-call" />
                </div>
                <Button onClick={handleSaveQuarterCall} size="sm" className="h-9 px-3 bg-violet-600 hover:bg-violet-700 text-white" data-testid="button-save-call">
                  <Save className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <div className="text-[26px] font-bold text-violet-700 tabular-nums" style={{ letterSpacing: "-0.02em" }}>{formatCompact(myCall)}</div>
                <p className="text-[11px] text-muted-foreground mt-1">{quarterCalls[activeQKey] != null ? "Your submitted call" : "Defaults to math forecast"}</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card className={`apple-card ${variance > 0 ? "border-emerald-200" : variance < 0 ? "border-red-200" : "border-border"}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold text-muted-foreground flex items-center gap-2"><TrendingUp className="h-4 w-4 text-foreground/60" />Variance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-[26px] font-bold tabular-nums ${variance > 0 ? "text-emerald-600" : variance < 0 ? "text-red-600" : "text-foreground"}`} style={{ letterSpacing: "-0.02em" }}>
              {variance >= 0 ? "+" : ""}{formatCompact(variance)}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">My Call vs Math Forecast</p>
          </CardContent>
        </Card>

        <Card className={`apple-card ${dealCoverage >= 3 ? "border-emerald-200" : dealCoverage >= 2 ? "border-amber-200" : "border-red-200"}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold text-muted-foreground flex items-center gap-2"><Target className="h-4 w-4 text-amber-500" />Deal Coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-[26px] font-bold tabular-nums ${dealCoverage >= 3 ? "text-emerald-600" : dealCoverage >= 2 ? "text-amber-600" : "text-red-600"}`} style={{ letterSpacing: "-0.02em" }}>
              {dealCoverage.toFixed(1)}x
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">Pipeline / Forecast ({activeStats.dealCount} deals)</p>
          </CardContent>
        </Card>
      </div>

      <Card className="apple-card overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-[15px] font-bold">iARR Calls by Quarter</CardTitle>
        </CardHeader>

        <div className="px-6 pb-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {quarters.map(q => {
              const stats = getQuarterStats(q);
              const qCall = quarterCalls[q.key] ?? stats.mathForecast;
              const isEditing = editingQuarter === q.key && q.key !== activeQKey;
              return (
                <div key={q.key} className={`rounded-lg border px-3 py-2.5 ${q.key === activeQKey ? "bg-indigo-50/50 border-indigo-200" : "bg-muted/20 border-border/40"}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">{q.label}</span>
                    {q.isCurrent && <span className="text-[9px] bg-indigo-600 text-white px-1 py-0.5 rounded font-semibold">NOW</span>}
                  </div>
                  <div className="text-[11px] text-muted-foreground">Math: <span className="font-semibold text-foreground">{formatCompact(stats.mathForecast)}</span></div>
                  <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                    Call:
                    {isEditing ? (
                      <div className="flex items-center gap-1">
                        <Input type="number" value={editCallValue} onChange={(e) => setEditCallValue(e.target.value)} className="h-5 w-20 text-[11px] px-1" autoFocus onKeyDown={(e) => { if (e.key === "Enter") handleSaveQuarterCall(); if (e.key === "Escape") setEditingQuarter(null); }} />
                        <button onClick={handleSaveQuarterCall} className="text-violet-600 hover:text-violet-700 cursor-pointer"><Save className="h-3 w-3" /></button>
                      </div>
                    ) : (
                      <>
                        <span className="font-semibold text-violet-700">{formatCompact(qCall)}</span>
                        {q.key !== activeQKey && (
                          <button onClick={() => { setEditingQuarter(q.key); setEditCallValue(qCall.toString()); }} className="text-muted-foreground hover:text-foreground cursor-pointer"><Edit3 className="h-2.5 w-2.5" /></button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="rounded-lg border bg-muted/10 border-border/40 px-3 py-2.5">
              <div className="text-[11px] font-semibold text-muted-foreground uppercase mb-1">{quarterViewMode === "fy" ? "Full Year" : "Total"}</div>
              <div className="text-[11px] text-muted-foreground">Math: <span className="font-semibold text-foreground">{formatCompact(quarters.reduce((s, q) => s + getQuarterStats(q).mathForecast, 0))}</span></div>
              <div className="text-[11px] text-muted-foreground">Call: <span className="font-semibold text-violet-700">{formatCompact(quarters.reduce((s, q) => s + (quarterCalls[q.key] ?? getQuarterStats(q).mathForecast), 0))}</span></div>
            </div>
          </div>
        </div>

        <div className="px-6 pb-3 flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center rounded-lg border border-border/60 overflow-hidden bg-muted/30">
            {filterCategories.map(cat => (
              <button
                key={cat}
                onClick={() => setCalendarFilter(cat)}
                className={`px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${calendarFilter === cat ? "bg-indigo-600 text-white" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"}`}
                data-testid={`filter-forecast-${cat.toLowerCase().replace(/\s/g, "-")}`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[200px] max-w-[320px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input placeholder="Search deals..." value={calendarSearch} onChange={(e) => setCalendarSearch(e.target.value)} className="pl-9 h-8 rounded-lg border-border/60 bg-background text-[13px]" data-testid="input-forecast-search" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full" data-testid="forecast-deals-table">
            <thead>
              <tr className="border-b border-border/40 border-t border-border/20">
                <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Opportunity</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Account</th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">iARR</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Stage</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Forecast</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">Close Date</th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
                  <span className="flex items-center gap-1">AI Risk <AlertTriangle className="h-3 w-3 text-amber-400" /></span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredOpps.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-16 text-muted-foreground text-[14px]"><FileText className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />No deals match your filters</td></tr>
              ) : filteredOpps.map(o => (
                <tr key={o.opportunityId} className="border-b border-border/20 hover:bg-indigo-50/30 transition-colors cursor-pointer" onClick={() => setInspectingOpp(o)} data-testid={`forecast-row-${o.opportunityId}`}>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-2">
                      {o.isDeal && <Layers className="h-3.5 w-3.5 text-indigo-500 shrink-0" />}
                      <span className="text-[13px] font-medium text-foreground truncate max-w-[220px]">{o.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-[12px] text-muted-foreground truncate block max-w-[160px]">{o.accountName || o.ultimateParentName}</span>
                  </td>
                  <td className="px-4 py-3 text-right text-[13px] tabular-nums font-semibold">{formatCompact(o.iArr)}</td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${stageBadge(o.stage)}`}>{o.isDeal ? "Deal" : o.stage}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-[12px] text-muted-foreground">{o.forecastCategory}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-[12px] text-muted-foreground tabular-nums">{o.closeDate ? new Date(o.closeDate).toLocaleDateString() : "—"}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-[11px] text-muted-foreground/50 italic">Coming soon</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredOpps.length > 0 && (
          <div className="px-6 py-3 border-t border-border/30 flex items-center justify-between">
            <span className="text-[12px] text-muted-foreground">{filteredOpps.length} deal{filteredOpps.length !== 1 ? "s" : ""}</span>
            <span className="text-[13px] font-bold tabular-nums">{formatCompact(filteredOpps.reduce((s, o) => s + o.iArr, 0))}</span>
          </div>
        )}
      </Card>

      {inspectingOpp && (
        <DealInspectionPanel opp={inspectingOpp} onClose={() => setInspectingOpp(null)} />
      )}
    </div>
  );
}

export default function AEWorkspace() {
  const [activeTab, setActiveTab] = useState<"my-opps" | "my-owned" | "voice" | "forecast-calendar">("my-owned");
  const [search, setSearch] = useState("");

  const subtitles: Record<string, string> = {
    "my-owned": "Accounts you own — your book of business",
    "my-opps": "Your deals — select, coach, and create deal groups",
    "forecast-calendar": "Your forecast and fiscal calendar view",
    voice: "Voice of the Field — QMI Interviews",
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8" data-testid="ae-workspace-page">
      <div className="flex items-center justify-between gap-4">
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
        {(activeTab === "my-owned" || activeTab === "my-opps") && (
          <div className="relative w-[320px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={activeTab === "my-owned" ? "Search accounts..." : "Search deals..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 rounded-xl border-border/60 bg-background shadow-sm text-[14px]"
              data-testid="input-search-workspace"
            />
          </div>
        )}
      </div>

      <div className="inline-flex items-stretch rounded-xl border border-border/60 overflow-hidden shadow-sm bg-muted/30 flex-wrap">
        {([
          { key: "my-owned" as const, label: "My Accounts", icon: Building2 },
          { key: "my-opps" as const, label: "My Deals", icon: FileText },
          { key: "forecast-calendar" as const, label: "Forecast & Calendar", icon: CalendarDays },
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

      {activeTab === "my-owned" ? <MyOwnedAccountsTab search={search} /> : activeTab === "my-opps" ? <MyOpportunitiesTab /> : activeTab === "forecast-calendar" ? <ForecastCalendarTab /> : <VoiceOfFieldTab />}
    </div>
  );
}

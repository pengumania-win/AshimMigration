import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Building2, ArrowUpRight, Loader2 } from "lucide-react";

const authFetch = (url: string) => fetch(url, { credentials: "include" });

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

export default function AEWorkspace() {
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
      <div className="flex items-center justify-center h-64" data-testid="ae-workspace-loading">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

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
          Your accounts at a glance
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3" data-testid="kpi-cards">
        <Card className="apple-card" data-testid="kpi-total-accounts">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">
              Total Accounts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>
              {accounts.length}
            </div>
          </CardContent>
        </Card>

        <Card className="apple-card" data-testid="kpi-total-arr">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">
              Total ARR
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>
              {formatCompact(totalArr)}
            </div>
          </CardContent>
        </Card>

        <Card className="apple-card" data-testid="kpi-total-pipeline">
          <CardHeader className="pb-2">
            <CardTitle className="text-[13px] font-semibold tracking-wide text-muted-foreground">
              Total Pipeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>
              {formatCompact(totalPipeline)}
            </div>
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
                <th className="text-left px-6 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Account Name
                </th>
                <th className="text-left px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Tier
                </th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Total ARR
                </th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Pipeline
                </th>
                <th className="text-right px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Closed Won
                </th>
                <th className="text-center px-4 py-3 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Status
                </th>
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
                          <div>
                            <span
                              className="text-[14px] font-medium text-foreground group-hover:text-blue-600 transition-colors"
                              data-testid={`text-account-name-${account.ultimateParentIdLong}`}
                            >
                              {account.ultimateParentName}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tier.className}`}
                          data-testid={`badge-tier-${account.ultimateParentIdLong}`}
                        >
                          {tier.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-semibold text-foreground tabular-nums" data-testid={`text-arr-${account.ultimateParentIdLong}`}>
                          {formatCompact(account.totalArr || 0)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-medium text-foreground tabular-nums" data-testid={`text-pipeline-${account.ultimateParentIdLong}`}>
                          {formatCompact(account.pipelineSum || 0)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className="text-[14px] font-medium text-foreground tabular-nums" data-testid={`text-closed-won-${account.ultimateParentIdLong}`}>
                          {formatCompact(account.closed || 0)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div
                            className={`w-2 h-2 rounded-full ${hasActivity ? "bg-emerald-500" : "bg-gray-300"}`}
                            data-testid={`status-indicator-${account.ultimateParentIdLong}`}
                          />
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
import React, { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Flag,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  ArrowRight,
  Settings2,
  ChevronDown,
  ChevronRight,
  Timer,
  Percent,
  DollarSign,
  Loader2,
  CircleDot,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const MONTH_ABBR_TO_NUM: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function generateFiscalQuarters(fiscalYearStart: string, count: number = 8): { value: string; label: string; isCurrent: boolean }[] {
  const fyStartMonth = MONTH_ABBR_TO_NUM[fiscalYearStart.toLowerCase()] ?? 0;
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const currentFY = currentMonth >= fyStartMonth
    ? (fyStartMonth === 0 ? currentYear : currentYear + 1)
    : (fyStartMonth === 0 ? currentYear : currentYear);
  const monthsSinceFYStart = currentMonth >= fyStartMonth
    ? currentMonth - fyStartMonth
    : 12 - fyStartMonth + currentMonth;
  const currentQ = Math.floor(monthsSinceFYStart / 3) + 1;
  const quarters: { value: string; label: string; isCurrent: boolean }[] = [];
  const startOffset = -2;
  for (let i = startOffset; i < startOffset + count; i++) {
    const qIndex = currentQ - 1 + i;
    let qNum = ((qIndex % 4) + 4) % 4 + 1;
    let fyYear = currentFY + Math.floor(qIndex / 4);
    const qStartMonth = fyStartMonth + (qNum - 1) * 3;
    const m1 = qStartMonth % 12;
    const m3 = (qStartMonth + 2) % 12;
    const value = `Q${qNum}-FY${fyYear}`;
    const label = `Q${qNum} FY${fyYear} (${MONTH_NAMES[m1]}-${MONTH_NAMES[m3]})`;
    const isCurrent = i === 0;
    quarters.push({ value, label, isCurrent });
  }
  return quarters;
}

const fmt = (n: number) => {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
};

const fmtFull = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

interface AccountRow {
  accountKey: string;
  name: string;
  geo: string;
  area: string;
  region: string;
  closed: number;
  commit: number;
  probable: number;
  pipeline: number;
  totalForecast: number;
  oppCount: number;
  handicapAmount: number;
  isFlagged: boolean;
  flagNote: string;
  flaggedByName: string;
}

interface FlowBucket {
  label: string;
  dealCount: number;
  totalAmount: number;
  closedAmount: number;
  conversionRate: number;
  convertedToGo: number;
}

interface CategorySummary {
  accounts: AccountRow[];
  totalClosed: number;
  totalToGo: number;
  handicapTotal: number;
  adjustedToGo: number;
  total: number;
  openPipeline?: number;
  conversionRate?: number;
  convertedToGo?: number;
  toGoPerDayNeeded?: number;
  runRatePerDay?: number;
  buckets?: FlowBucket[];
}

interface BuilderData {
  settings: {
    dealThreshold: number;
    dscThreshold: number;
    flowConversionRate: number;
  };
  quarterTiming: {
    daysInQuarter: number;
    daysElapsed: number;
    daysRemaining: number;
    pctElapsed: number;
    pctRemaining: number;
  };
  filters: {
    geos: string[];
    areas: string[];
    regions: string[];
  };
  largeDeals: CategorySummary;
  flow: CategorySummary;
  largeDsc: CategorySummary;
}

type SortField = "name" | "region" | "closed" | "toGo" | "handicap" | "adjToGo" | "total";
type SortDir = "asc" | "desc";

function useSortableAccounts(accounts: AccountRow[], defaultField: SortField = "total", defaultDir: SortDir = "desc") {
  const [sortField, setSortField] = useState<SortField>(defaultField);
  const [sortDir, setSortDir] = useState<SortDir>(defaultDir);

  const toggleSort = useCallback((field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  }, [sortField]);

  const sorted = useMemo(() => {
    const arr = [...accounts];
    const getValue = (a: AccountRow): number | string => {
      switch (sortField) {
        case "name": return a.name.toLowerCase();
        case "region": return a.region.toLowerCase();
        case "closed": return a.closed;
        case "toGo": return a.commit + a.probable;
        case "handicap": return a.handicapAmount;
        case "adjToGo": return (a.commit + a.probable) + a.handicapAmount;
        case "total": return a.closed + (a.commit + a.probable) + a.handicapAmount;
        default: return 0;
      }
    };
    arr.sort((a, b) => {
      const va = getValue(a);
      const vb = getValue(b);
      if (typeof va === "string" && typeof vb === "string") {
        return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortDir === "asc" ? (va as number) - (vb as number) : (vb as number) - (va as number);
    });
    return arr;
  }, [accounts, sortField, sortDir]);

  return { sorted, sortField, sortDir, toggleSort };
}

function SortHeader({ label, field, currentField, currentDir, onToggle, align = "right" }: {
  label: string; field: SortField; currentField: SortField; currentDir: SortDir; onToggle: (f: SortField) => void; align?: "left" | "right" | "center";
}) {
  const active = currentField === field;
  return (
    <th
      className={`py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider cursor-pointer hover:text-foreground transition-colors select-none ${align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left"}`}
      onClick={() => onToggle(field)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {active ? (currentDir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : <ArrowUpDown className="size-3 opacity-30" />}
      </span>
    </th>
  );
}

export default function ForecastBuilder() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tenant } = useQuery<any>({ queryKey: ["/api/tenant"] });
  const fiscalYearStart = tenant?.fiscalYearStart || "jan";
  const quarters = useMemo(() => generateFiscalQuarters(fiscalYearStart), [fiscalYearStart]);
  const currentQ = quarters.find(q => q.isCurrent);
  const [selectedQuarter, setSelectedQuarter] = useState<string>(currentQ?.value || quarters[0]?.value || "");

  const [localDealThreshold, setLocalDealThreshold] = useState<number>(100000);
  const [localDscThreshold, setLocalDscThreshold] = useState<number>(100000);
  const [localConversionRate, setLocalConversionRate] = useState<number>(50);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    largeDeals: true, flow: true, largeDsc: true,
  });
  const [expandedClosed, setExpandedClosed] = useState<Record<string, boolean>>({});

  const [geoFilter, setGeoFilter] = useState<string[]>([]);
  const [areaFilter, setAreaFilter] = useState<string[]>([]);
  const [regionFilter, setRegionFilter] = useState<string[]>([]);

  const [editingHandicap, setEditingHandicap] = useState<{ key: string; category: string } | null>(null);
  const [handicapValue, setHandicapValue] = useState("");

  const filterParams = useMemo(() => {
    const parts: string[] = [];
    if (selectedQuarter) parts.push(`quarter=${selectedQuarter}`);
    if (geoFilter.length) parts.push(`geo=${geoFilter.join(",")}`);
    if (areaFilter.length) parts.push(`area=${areaFilter.join(",")}`);
    if (regionFilter.length) parts.push(`region=${regionFilter.join(",")}`);
    return parts.join("&");
  }, [selectedQuarter, geoFilter, areaFilter, regionFilter]);

  const { data: builderData, isLoading } = useQuery<BuilderData>({
    queryKey: [`/api/forecast-builder/data?${filterParams}`],
    enabled: !!selectedQuarter,
  });

  React.useEffect(() => {
    if (builderData?.settings) {
      setLocalDealThreshold(builderData.settings.dealThreshold);
      setLocalDscThreshold(builderData.settings.dscThreshold);
      setLocalConversionRate(builderData.settings.flowConversionRate);
    }
  }, [builderData?.settings]);

  const settingsMutation = useMutation({
    mutationFn: (body: any) => apiRequest("POST", "/api/forecast-builder/settings", body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/forecast-builder/data?${filterParams}`] });
      setSettingsOpen(false);
      toast({ title: "Settings saved" });
    },
  });

  const adjustmentMutation = useMutation({
    mutationFn: (body: any) => apiRequest("POST", "/api/forecast-builder/adjustment", body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/forecast-builder/data?${filterParams}`] });
      setEditingHandicap(null);
      toast({ title: "Adjustment saved" });
    },
  });

  const saveSettings = () => {
    settingsMutation.mutate({
      quarter: selectedQuarter,
      dealThreshold: localDealThreshold,
      dscThreshold: localDscThreshold,
      flowConversionRate: localConversionRate,
    });
  };

  const saveInlineHandicap = (account: AccountRow, category: string) => {
    const val = parseFloat(handicapValue) || 0;
    adjustmentMutation.mutate({
      quarter: selectedQuarter,
      category,
      accountKey: account.accountKey,
      accountName: account.name,
      handicapAmount: val,
      isFlagged: account.isFlagged || val !== 0,
      flagNote: account.flagNote || undefined,
    });
  };

  const toggleCategory = (key: string) => {
    setExpandedCategories(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleClosed = (key: string) => {
    setExpandedClosed(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const timing = builderData?.quarterTiming;

  const ldTotal = builderData?.largeDeals?.total ?? 0;
  const flowTotal = (builderData?.flow?.totalClosed ?? 0) + (builderData?.flow?.convertedToGo ?? builderData?.flow?.adjustedToGo ?? 0);
  const dscTotal = builderData?.largeDsc?.total ?? 0;
  const grandTotal = ldTotal + flowTotal + dscTotal;

  const hasActiveFilters = geoFilter.length > 0 || areaFilter.length > 0 || regionFilter.length > 0;

  const clearFilters = () => {
    setGeoFilter([]);
    setAreaFilter([]);
    setRegionFilter([]);
  };

  const renderFilterSelect = (label: string, options: string[], selected: string[], onChange: (v: string[]) => void) => (
    <div className="relative">
      <Select
        value={selected.length === 1 ? selected[0] : selected.length > 1 ? "__multi__" : "__all__"}
        onValueChange={(v) => {
          if (v === "__all__") onChange([]);
          else if (v === "__multi__") return;
          else onChange([v]);
        }}
      >
        <SelectTrigger className="h-8 text-xs w-36" data-testid={`filter-${label.toLowerCase()}`}>
          <SelectValue placeholder={`All ${label}`}>
            {selected.length === 0 ? `All ${label}` : selected.length === 1 ? selected[0] : `${selected.length} ${label}`}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__all__">All {label}</SelectItem>
          {options.map(o => (
            <SelectItem key={o} value={o}>{o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const AccountTable = ({ accounts, category, isDsc = false }: { accounts: AccountRow[]; category: string; isDsc?: boolean }) => {
    const { sorted, sortField, sortDir, toggleSort } = useSortableAccounts(accounts, "total", isDsc ? "asc" : "desc");
    const closedAccounts = sorted.filter(a => a.closed !== 0);
    const openAccounts = sorted.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0);
    const closedKey = `${category}_closed`;
    const isClosedExpanded = expandedClosed[closedKey] ?? false;
    const totalClosedAmount = closedAccounts.reduce((s, a) => s + a.closed, 0);
    const hasFlaggedBelow = accounts.some(a => a.isFlagged);

    if (accounts.length === 0) {
      return <div className="text-sm text-muted-foreground py-4 text-center">No accounts in this category</div>;
    }

    const renderRow = (acct: AccountRow, showClosed: boolean) => {
      const toGo = acct.commit + acct.probable;
      const adjToGo = toGo + acct.handicapAmount;
      const total = acct.closed + adjToGo;
      const isEditing = editingHandicap?.key === acct.accountKey && editingHandicap?.category === category;

      return (
        <tr
          key={acct.accountKey}
          className={`border-b border-border/30 hover:bg-accent/30 transition-colors ${acct.isFlagged ? "bg-amber-500/5" : ""}`}
          data-testid={`row-account-${acct.accountKey}`}
        >
          <td className="py-2 px-3">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm">{acct.name}</span>
              {acct.isFlagged && (
                <Tooltip>
                  <TooltipTrigger>
                    <Flag className="size-3.5 text-amber-500 fill-amber-500" />
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <div className="text-xs space-y-1">
                      <div className="font-semibold">Risk flagged by {acct.flaggedByName}</div>
                      {acct.flagNote && <div>{acct.flagNote}</div>}
                      <div>Handicap: {fmtFull(acct.handicapAmount)}</div>
                    </div>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </td>
          <td className="py-2 px-3 text-muted-foreground text-sm">{acct.region}</td>
          <td className="py-2 px-3 text-right tabular-nums text-sm font-medium">{showClosed ? fmtFull(acct.closed) : "—"}</td>
          <td className="py-2 px-3 text-right tabular-nums text-sm font-medium">{fmtFull(toGo)}</td>
          <td className="py-2 px-3 text-right tabular-nums text-sm">
            {isEditing ? (
              <div className="flex items-center gap-1 justify-end">
                <Input
                  type="number"
                  className="h-7 w-24 text-xs text-right"
                  value={handicapValue}
                  onChange={e => setHandicapValue(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") saveInlineHandicap(acct, category);
                    if (e.key === "Escape") setEditingHandicap(null);
                  }}
                  autoFocus
                  data-testid={`input-handicap-${acct.accountKey}`}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => saveInlineHandicap(acct, category)}
                  data-testid={`btn-save-handicap-${acct.accountKey}`}
                >
                  ✓
                </Button>
              </div>
            ) : (
              <span
                className={`cursor-pointer hover:underline ${acct.handicapAmount < 0 ? "text-red-500" : acct.handicapAmount > 0 ? "text-green-600" : "text-muted-foreground"}`}
                onClick={() => {
                  setEditingHandicap({ key: acct.accountKey, category });
                  setHandicapValue(acct.handicapAmount !== 0 ? String(acct.handicapAmount) : "");
                }}
                data-testid={`handicap-${acct.accountKey}`}
              >
                {acct.handicapAmount !== 0 ? fmtFull(acct.handicapAmount) : "—"}
              </span>
            )}
          </td>
          <td className="py-2 px-3 text-right tabular-nums text-sm font-semibold">{fmtFull(adjToGo)}</td>
          <td className={`py-2 px-3 text-right tabular-nums text-sm font-bold ${isDsc ? "text-red-500" : ""}`}>{fmtFull(total)}</td>
        </tr>
      );
    };

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-testid={`table-${category}`}>
          <thead>
            <tr className="border-b border-border/50">
              <SortHeader label="Account" field="name" currentField={sortField} currentDir={sortDir} onToggle={toggleSort} align="left" />
              <SortHeader label="Region" field="region" currentField={sortField} currentDir={sortDir} onToggle={toggleSort} align="left" />
              <SortHeader label="Closed" field="closed" currentField={sortField} currentDir={sortDir} onToggle={toggleSort} />
              <SortHeader label="To Go" field="toGo" currentField={sortField} currentDir={sortDir} onToggle={toggleSort} />
              <SortHeader label="Handicap" field="handicap" currentField={sortField} currentDir={sortDir} onToggle={toggleSort} />
              <SortHeader label="Adj. To Go" field="adjToGo" currentField={sortField} currentDir={sortDir} onToggle={toggleSort} />
              <SortHeader label="Total" field="total" currentField={sortField} currentDir={sortDir} onToggle={toggleSort} />
            </tr>
          </thead>
          <tbody>
            {hasFlaggedBelow && (
              <tr className="bg-amber-500/5 border-b border-amber-500/10">
                <td colSpan={7} className="py-1.5 px-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="size-3.5 text-amber-500" />
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      {accounts.filter(a => a.isFlagged).length} account(s) flagged with risk adjustments
                    </span>
                  </div>
                </td>
              </tr>
            )}
            <tr
              className="border-b border-border/50 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => toggleClosed(closedKey)}
              data-testid={`row-closed-${category}`}
            >
              <td className="py-2 px-3" colSpan={2}>
                <div className="flex items-center gap-2">
                  {isClosedExpanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                  <span className="font-semibold text-sm">Closed Won</span>
                  <Badge variant="secondary" className="text-xs tabular-nums">{closedAccounts.length}</Badge>
                </div>
              </td>
              <td className="py-2 px-3 text-right tabular-nums text-sm font-bold">{fmtFull(totalClosedAmount)}</td>
              <td className="py-2 px-3" colSpan={4}></td>
            </tr>
            {isClosedExpanded && closedAccounts.map(acct => renderRow(acct, true))}
            {openAccounts.map(acct => renderRow(acct, false))}
          </tbody>
        </table>
      </div>
    );
  };

  const FlowSection = ({ flow }: { flow: CategorySummary }) => {
    const buckets = flow.buckets ?? [];
    const closedKey = "flow_closed";
    const isClosedExpanded = expandedClosed[closedKey] ?? false;
    const closedAccounts = flow.accounts.filter(a => a.closed !== 0);

    return (
      <div className="overflow-x-auto">
        <div className="px-5 py-3 border-b border-border/40 bg-accent/20">
          <div className="grid grid-cols-4 gap-6">
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <DollarSign className="size-3" /> Open Pipeline
              </div>
              <div className="text-lg font-extrabold tabular-nums">{fmt(flow.openPipeline ?? 0)}</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Percent className="size-3" /> Conversion Rate
              </div>
              <div className="text-lg font-extrabold tabular-nums">{flow.conversionRate ?? 0}%</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">Converted To Go</div>
              <div className="text-lg font-extrabold tabular-nums">{fmt(flow.convertedToGo ?? 0)}</div>
            </div>
            {timing && (
              <div className="space-y-1">
                <div className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Timer className="size-3" /> Run Rate
                </div>
                <div className="text-sm">
                  <span className="font-bold">{fmt(flow.runRatePerDay ?? 0)}</span>
                  <span className="text-muted-foreground">/day</span>
                  <span className="mx-1 text-muted-foreground">vs</span>
                  <span className="font-bold">{fmt(flow.toGoPerDayNeeded ?? 0)}</span>
                  <span className="text-muted-foreground">/day needed</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <table className="w-full text-sm" data-testid="table-flow">
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Bucket</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider"># Deals</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Open Amount</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Conv. Rate</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Converted To Go</th>
            </tr>
          </thead>
          <tbody>
            <tr
              className="border-b border-border/50 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => toggleClosed(closedKey)}
              data-testid="row-flow-closed"
            >
              <td className="py-2 px-3">
                <div className="flex items-center gap-2">
                  {isClosedExpanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                  <span className="font-semibold">Closed Won</span>
                  <Badge variant="secondary" className="text-xs tabular-nums">{closedAccounts.length}</Badge>
                </div>
              </td>
              <td className="py-2 px-3 text-right tabular-nums font-bold">{closedAccounts.length}</td>
              <td className="py-2 px-3 text-right tabular-nums font-bold">{fmtFull(flow.totalClosed)}</td>
              <td className="py-2 px-3 text-right tabular-nums font-bold">—</td>
              <td className="py-2 px-3 text-right tabular-nums font-bold">—</td>
            </tr>
            {isClosedExpanded && closedAccounts.map(acct => (
              <tr key={acct.accountKey} className="border-b border-border/30 hover:bg-accent/30 text-sm" data-testid={`row-flow-closed-${acct.accountKey}`}>
                <td className="py-1.5 px-3 pl-8 font-medium">{acct.name}</td>
                <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                <td className="py-1.5 px-3 text-right tabular-nums">{fmtFull(acct.closed)}</td>
                <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
              </tr>
            ))}
            {buckets.map((b, i) => (
              <tr key={i} className="border-b border-border/30 hover:bg-accent/30" data-testid={`row-flow-bucket-${i}`}>
                <td className="py-2 px-3 font-medium">{b.label}</td>
                <td className="py-2 px-3 text-right tabular-nums font-semibold">{b.dealCount}</td>
                <td className="py-2 px-3 text-right tabular-nums font-semibold">{fmtFull(b.totalAmount)}</td>
                <td className="py-2 px-3 text-right tabular-nums">
                  <Badge variant="secondary" className="text-xs tabular-nums">{b.conversionRate}%</Badge>
                </td>
                <td className="py-2 px-3 text-right tabular-nums font-semibold">{fmtFull(b.convertedToGo)}</td>
              </tr>
            ))}
            <tr className="bg-muted/20 font-bold border-t border-border/50">
              <td className="py-2 px-3">Total Open</td>
              <td className="py-2 px-3 text-right tabular-nums">{buckets.reduce((s, b) => s + b.dealCount, 0)}</td>
              <td className="py-2 px-3 text-right tabular-nums">{fmtFull(flow.openPipeline ?? 0)}</td>
              <td className="py-2 px-3 text-right tabular-nums">
                <Badge variant="secondary" className="text-xs">{flow.conversionRate ?? 0}%</Badge>
              </td>
              <td className="py-2 px-3 text-right tabular-nums">{fmtFull(flow.convertedToGo ?? 0)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-5" data-testid="page-forecast-builder">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight" data-testid="text-builder-title">Forecast Builder</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Build your intelligent forecast with methodology and adjustments</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={selectedQuarter} onValueChange={setSelectedQuarter}>
            <SelectTrigger className="w-56 h-9" data-testid="select-quarter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {quarters.map(q => (
                <SelectItem key={q.value} value={q.value}>
                  {q.label} {q.isCurrent && "(Current)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setSettingsOpen(true)} data-testid="btn-builder-settings">
            <Settings2 className="size-3.5" />
            Thresholds
          </Button>
        </div>
      </div>

      {builderData?.filters && (
        <div className="flex items-center gap-2 flex-wrap" data-testid="builder-filters">
          <Filter className="size-3.5 text-muted-foreground" />
          {renderFilterSelect("Geo", builderData.filters.geos, geoFilter, setGeoFilter)}
          {renderFilterSelect("Area", builderData.filters.areas, areaFilter, setAreaFilter)}
          {renderFilterSelect("Region", builderData.filters.regions, regionFilter, setRegionFilter)}
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" className="h-8 text-xs gap-1" onClick={clearFilters} data-testid="btn-clear-filters">
              <X className="size-3" /> Clear
            </Button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : builderData ? (
        <>
          {timing && (
            <Card className="border-border/60" data-testid="card-quarter-timing">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <Timer className="size-4 text-muted-foreground" />
                    <span className="text-sm font-semibold">Quarter Progress</span>
                  </div>
                  <div className="flex-1">
                    <Progress value={timing.pctElapsed * 100} className="h-2" />
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="tabular-nums">
                      <span className="font-bold">{timing.daysElapsed}</span>
                      <span className="text-muted-foreground"> elapsed</span>
                    </span>
                    <span className="text-border">|</span>
                    <span className="tabular-nums">
                      <span className="font-bold">{timing.daysRemaining}</span>
                      <span className="text-muted-foreground"> remaining</span>
                    </span>
                    <span className="text-border">|</span>
                    <Badge variant="secondary" className="tabular-nums font-bold">
                      {Math.round(timing.pctElapsed * 100)}%
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-5">
            <Card className="border-border/60 overflow-hidden" data-testid="card-large-deals">
              <div
                className="flex items-center justify-between px-5 py-3.5 cursor-pointer hover:bg-accent/30 transition-colors border-b border-border/40"
                onClick={() => toggleCategory("largeDeals")}
              >
                <div className="flex items-center gap-3">
                  {expandedCategories.largeDeals ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  <div className="flex items-center gap-2">
                    <TrendingUp className="size-4 text-green-600" />
                    <span className="font-bold text-[15px]">Large Deals</span>
                  </div>
                  <Badge variant="secondary" className="text-xs tabular-nums">
                    {builderData.largeDeals.accounts.length} accounts
                  </Badge>
                  <span className="text-xs text-muted-foreground">≥ {fmt(localDealThreshold)}</span>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Closed</div>
                    <div className="font-bold tabular-nums">{fmt(builderData.largeDeals.totalClosed)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Adj. To Go</div>
                    <div className="font-bold tabular-nums">{fmt(builderData.largeDeals.adjustedToGo)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Total</div>
                    <div className="font-extrabold tabular-nums text-base">{fmt(builderData.largeDeals.total)}</div>
                  </div>
                </div>
              </div>
              {expandedCategories.largeDeals && (
                <CardContent className="p-0">
                  <AccountTable accounts={builderData.largeDeals.accounts} category="large_deals" />
                </CardContent>
              )}
            </Card>

            <Card className="border-border/60 overflow-hidden" data-testid="card-flow">
              <div
                className="flex items-center justify-between px-5 py-3.5 cursor-pointer hover:bg-accent/30 transition-colors border-b border-border/40"
                onClick={() => toggleCategory("flow")}
              >
                <div className="flex items-center gap-3">
                  {expandedCategories.flow ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  <div className="flex items-center gap-2">
                    <CircleDot className="size-4 text-blue-500" />
                    <span className="font-bold text-[15px]">Flow Business</span>
                  </div>
                  <Badge variant="secondary" className="text-xs tabular-nums">
                    {builderData.flow.accounts.length} accounts
                  </Badge>
                  <span className="text-xs text-muted-foreground">Conv: {localConversionRate}%</span>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Closed</div>
                    <div className="font-bold tabular-nums">{fmt(builderData.flow.totalClosed)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Conv. To Go</div>
                    <div className="font-bold tabular-nums">{fmt(builderData.flow.convertedToGo ?? 0)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Total</div>
                    <div className="font-extrabold tabular-nums text-base">
                      {fmt(builderData.flow.totalClosed + (builderData.flow.convertedToGo ?? 0))}
                    </div>
                  </div>
                </div>
              </div>
              {expandedCategories.flow && (
                <CardContent className="p-0">
                  <FlowSection flow={builderData.flow} />
                </CardContent>
              )}
            </Card>

            <Card className="border-border/60 overflow-hidden" data-testid="card-large-dsc">
              <div
                className="flex items-center justify-between px-5 py-3.5 cursor-pointer hover:bg-accent/30 transition-colors border-b border-border/40"
                onClick={() => toggleCategory("largeDsc")}
              >
                <div className="flex items-center gap-3">
                  {expandedCategories.largeDsc ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  <div className="flex items-center gap-2">
                    <TrendingDown className="size-4 text-red-500" />
                    <span className="font-bold text-[15px]">Large DSC (Churn)</span>
                  </div>
                  <Badge variant="secondary" className="text-xs tabular-nums">
                    {builderData.largeDsc.accounts.length} accounts
                  </Badge>
                  <span className="text-xs text-muted-foreground">≥ {fmt(localDscThreshold)}</span>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Closed</div>
                    <div className="font-bold tabular-nums text-red-500">{fmt(builderData.largeDsc.totalClosed)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Adj. To Go</div>
                    <div className="font-bold tabular-nums text-red-500">{fmt(builderData.largeDsc.adjustedToGo)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Total</div>
                    <div className="font-extrabold tabular-nums text-base text-red-500">{fmt(builderData.largeDsc.total)}</div>
                  </div>
                </div>
              </div>
              {expandedCategories.largeDsc && (
                <CardContent className="p-0">
                  <AccountTable accounts={builderData.largeDsc.accounts} category="large_dsc" isDsc />
                </CardContent>
              )}
            </Card>
          </div>

          <div className="flex items-center gap-3 px-5 py-4 rounded-lg border-2 border-foreground/10 bg-foreground/[0.03]" data-testid="grand-total-row">
            <span className="text-base font-extrabold min-w-[160px]">Grand Total</span>
            <div className="flex-1 grid grid-cols-3 gap-4 text-right">
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Large Deals</div>
                <div className="text-lg font-extrabold tabular-nums">{fmt(ldTotal)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Flow</div>
                <div className="text-lg font-extrabold tabular-nums">{fmt(flowTotal)}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Large DSC</div>
                <div className="text-lg font-extrabold tabular-nums text-red-500">{fmt(dscTotal)}</div>
              </div>
            </div>
            <div className="text-right pl-6 border-l border-border">
              <div className="text-xs text-muted-foreground uppercase tracking-wider">Total</div>
              <div className="text-2xl font-black tabular-nums">{fmt(grandTotal)}</div>
            </div>
          </div>
        </>
      ) : null}

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-md" data-testid="dialog-builder-settings">
          <DialogHeader>
            <DialogTitle>Builder Thresholds</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <label className="text-sm font-semibold">Large Deal Threshold</label>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-16">$</span>
                <Input
                  type="number"
                  value={localDealThreshold}
                  onChange={e => setLocalDealThreshold(parseFloat(e.target.value) || 0)}
                  data-testid="input-deal-threshold"
                />
              </div>
              <p className="text-xs text-muted-foreground">Accounts with total forecast at or above this are "Large Deals"</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">Large DSC Threshold</label>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-16">$</span>
                <Input
                  type="number"
                  value={localDscThreshold}
                  onChange={e => setLocalDscThreshold(parseFloat(e.target.value) || 0)}
                  data-testid="input-dsc-threshold"
                />
              </div>
              <p className="text-xs text-muted-foreground">Accounts with negative total forecast at or above this magnitude are "Large DSC"</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">Flow Conversion Rate: {localConversionRate}%</label>
              <Slider
                value={[localConversionRate]}
                onValueChange={v => setLocalConversionRate(v[0])}
                min={0}
                max={100}
                step={1}
                data-testid="slider-conversion-rate"
              />
              <p className="text-xs text-muted-foreground">Percentage of open flow pipeline expected to convert to "To Go"</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>Cancel</Button>
            <Button onClick={saveSettings} disabled={settingsMutation.isPending} data-testid="btn-save-settings">
              {settingsMutation.isPending ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

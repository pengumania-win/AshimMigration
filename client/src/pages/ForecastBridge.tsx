import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ArrowRight,
  Plus,
  Minus,
  Camera,
  TrendingUp,
  TrendingDown,
  Loader2,
  GitCompareArrows,
  Info,
  Trash2,
  ChevronDown,
  ChevronRight,
  Building2,
  FileText,
  Filter,
  X,
  Calendar,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { MultiSelectFilter, FilterCustomizer } from "@/components/ForecastFilters";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_ABBR_TO_NUM: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function getCurrentQuarterValue(fiscalYearStart: string = "jan") {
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
  return `Q${currentQ}-FY${currentFY}`;
}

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

const BRIDGE_STORAGE_KEY = "revpulse_bridge_visible_filters";
const DEFAULT_BRIDGE_FILTERS = ["forecastCategory", "stage", "territoryUltimateGeo", "type"];

function loadBridgeVisibleFilters(): string[] {
  try {
    const saved = localStorage.getItem(BRIDGE_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return DEFAULT_BRIDGE_FILTERS;
}

function saveBridgeVisibleFilters(filters: string[]) {
  localStorage.setItem(BRIDGE_STORAGE_KEY, JSON.stringify(filters));
}

const formatCurrency = (val: number) => {
  if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
  return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
};

const formatCompact = (val: number) => {
  const abs = Math.abs(val);
  let formatted: string;
  if (abs >= 1000000) formatted = `$${(abs / 1000000).toFixed(1)}M`;
  else if (abs >= 1000) formatted = `$${(abs / 1000).toFixed(0)}K`;
  else formatted = `$${abs.toFixed(0)}`;
  return val < 0 ? `(${formatted})` : formatted;
};

const formatCompactSigned = (val: number) => (val >= 0 ? "+" : "") + formatCompact(val);

interface BridgeItem { label: string; value: number; type: "start" | "delta" | "end"; }
interface ChangeItem {
  type: "dropped" | "new" | "decreased" | "increased";
  id: string;
  opportunityId?: string;
  name: string;
  accountName: string;
  fromValue: number;
  toValue: number;
  fromStage?: string | null;
  toStage?: string | null;
  fromForecastCategory?: string | null;
  toForecastCategory?: string | null;
  detail?: string;
  impact: number;
}

const CATEGORY_META: Record<string, { label: string; color: string; textColor: string; bgColor: string; borderColor: string; dotColor: string; icon: typeof Minus }> = {
  dropped: { label: "Dropped", color: "#dc2626", textColor: "text-red-600", bgColor: "bg-red-50 dark:bg-red-950/30", borderColor: "border-red-200 dark:border-red-800", dotColor: "bg-red-500", icon: Minus },
  decreased: { label: "Decreased", color: "#ea580c", textColor: "text-orange-600", bgColor: "bg-orange-50 dark:bg-orange-950/30", borderColor: "border-orange-200 dark:border-orange-800", dotColor: "bg-orange-500", icon: TrendingDown },
  increased: { label: "Increased", color: "#059669", textColor: "text-emerald-600", bgColor: "bg-emerald-50 dark:bg-emerald-950/30", borderColor: "border-emerald-200 dark:border-emerald-800", dotColor: "bg-emerald-500", icon: TrendingUp },
  new: { label: "New", color: "#2563eb", textColor: "text-blue-600", bgColor: "bg-blue-50 dark:bg-blue-950/30", borderColor: "border-blue-200 dark:border-blue-800", dotColor: "bg-blue-500", icon: Plus },
};

const WATERFALL_ORDER: Array<"dropped" | "decreased" | "increased" | "new"> = ["dropped", "decreased", "increased", "new"];

function WaterfallChart({ bridge }: { bridge: BridgeItem[] }) {
  const svgWidth = 520;
  const svgHeight = 300;
  const marginTop = 36;
  const marginBottom = 50;
  const marginLeft = 64;
  const marginRight = 16;
  const chartW = svgWidth - marginLeft - marginRight;
  const chartH = svgHeight - marginTop - marginBottom;

  const bars = useMemo(() => {
    let running = 0;
    return bridge.map((item) => {
      if (item.type === "start") {
        running = item.value;
        return { ...item, top: item.value, bottom: 0, isTotal: true, delta: 0, connectorFrom: 0 };
      }
      if (item.type === "end") {
        return { ...item, top: item.value, bottom: 0, isTotal: true, delta: 0, connectorFrom: running };
      }
      const prev = running;
      running += item.value;
      return { ...item, top: Math.max(prev, running), bottom: Math.min(prev, running), isTotal: false, delta: item.value, connectorFrom: prev };
    });
  }, [bridge]);

  const allVals = bars.flatMap(b => [b.top, b.bottom]);
  const dataMin = Math.min(...allVals);
  const dataMax = Math.max(...allVals);
  const range = dataMax - dataMin || 1;
  const pad = range * 0.18;
  const yMin = dataMin - pad;
  const yMax = dataMax + pad;
  const yScale = (v: number) => marginTop + chartH - ((v - yMin) / (yMax - yMin)) * chartH;

  const barCount = bars.length;
  const barGroupW = chartW / barCount;
  const barW = Math.min(barGroupW * 0.55, 60);
  const barGap = (barGroupW - barW) / 2;

  const yTicks = useMemo(() => {
    const n = 4;
    const step = (yMax - yMin) / n;
    return Array.from({ length: n + 1 }, (_, i) => yMin + step * i);
  }, [yMin, yMax]);

  const gradMap: Record<string, string> = { "Dropped Deals": "url(#dropG)", "Dropped": "url(#dropG)", "Decreased": "url(#decG)", "Increased": "url(#incG)", "New Deals": "url(#newG)", "New": "url(#newG)" };
  const colorMap: Record<string, string> = { "Dropped Deals": "#dc2626", "Dropped": "#dc2626", "Decreased": "#ea580c", "Increased": "#059669", "New Deals": "#2563eb", "New": "#2563eb" };

  return (
    <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto" style={{ minHeight: 240 }}>
      <defs>
        <linearGradient id="totG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#a5b4fc" /><stop offset="100%" stopColor="#6366f1" /></linearGradient>
        <linearGradient id="dropG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fca5a5" /><stop offset="100%" stopColor="#dc2626" /></linearGradient>
        <linearGradient id="decG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fdba74" /><stop offset="100%" stopColor="#ea580c" /></linearGradient>
        <linearGradient id="incG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6ee7b7" /><stop offset="100%" stopColor="#059669" /></linearGradient>
        <linearGradient id="newG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#93c5fd" /><stop offset="100%" stopColor="#2563eb" /></linearGradient>
        <filter id="bSh"><feDropShadow dx="0" dy="1.5" stdDeviation="2.5" floodColor="#000" floodOpacity="0.06" /></filter>
      </defs>
      {yTicks.map((t, i) => (
        <g key={i}>
          <line x1={marginLeft} y1={yScale(t)} x2={svgWidth - marginRight} y2={yScale(t)} stroke="#e5e7eb" strokeWidth={0.75} strokeDasharray={i === 0 ? "0" : "3 2"} />
          <text x={marginLeft - 6} y={yScale(t) + 3.5} textAnchor="end" fontSize={9} fill="#9ca3af" fontFamily="Inter,system-ui,sans-serif">{formatCompact(t)}</text>
        </g>
      ))}
      {bars.map((bar, i) => {
        const x = marginLeft + i * barGroupW + barGap;
        const yTop = yScale(bar.top);
        const yBot = yScale(bar.bottom);
        const h = Math.max(yBot - yTop, 2);
        const fill = bar.isTotal ? "url(#totG)" : (gradMap[bar.label] || "#94a3b8");
        const connY = yScale(bar.connectorFrom);
        const prevX = i > 0 ? marginLeft + (i - 1) * barGroupW + barGap + barW : 0;
        const clampY = (y: number) => Math.max(marginTop + 2, Math.min(marginTop + chartH - 2, y));
        const labelY = clampY(bar.isTotal ? yTop - 8 : (bar.delta >= 0 ? yTop - 8 : yBot + 13));
        const labelColor = bar.isTotal ? "#6366f1" : (colorMap[bar.label] || "#64748b");
        return (
          <g key={i}>
            {i > 0 && <line x1={prevX} y1={connY} x2={x + barW} y2={connY} stroke="#cbd5e1" strokeWidth={0.75} strokeDasharray="2.5 2" />}
            <rect x={x} y={yTop} width={barW} height={h} rx={3} fill={fill} filter="url(#bSh)" />
            <text x={x + barW / 2} y={labelY} textAnchor="middle" fontSize={10} fontWeight={700} fontFamily="Inter,system-ui,sans-serif" fill={labelColor}>
              {bar.isTotal ? formatCompact(bar.value) : formatCompactSigned(bar.delta)}
            </text>
            <text x={x + barW / 2} y={svgHeight - marginBottom + 14} textAnchor="middle" fontSize={9} fill="#6b7280" fontFamily="Inter,system-ui,sans-serif">
              {bar.label.length > 10 ? bar.label.split(" ").map((w: string, wi: number) => (
                <tspan key={wi} x={x + barW / 2} dy={wi === 0 ? 0 : 11}>{w}</tspan>
              )) : bar.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function KeyChangeBullets({ categorizedChanges, viewMode }: { categorizedChanges: Record<string, ChangeItem[]>; viewMode: string }) {
  const entityLabel = viewMode === "accounts" ? "accounts" : "deals";
  return (
    <div className="space-y-4 py-2">
      {WATERFALL_ORDER.map(type => {
        const deals = categorizedChanges[type] || [];
        if (deals.length === 0) return null;
        const meta = CATEGORY_META[type];
        const totalImpact = deals.reduce((s, d) => s + d.impact, 0);
        const topDeals = deals.slice(0, 3);
        return (
          <div key={type} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${meta.dotColor}`} />
              <span className={`text-sm font-semibold ${meta.textColor}`}>
                {meta.label}: {totalImpact >= 0 ? "+" : ""}{formatCompact(totalImpact)}
              </span>
              <span className="text-xs text-muted-foreground">({deals.length} {entityLabel})</span>
            </div>
            <div className="ml-4 space-y-0.5">
              {topDeals.map((d, i) => (
                <p key={i} className="text-xs text-muted-foreground leading-relaxed">
                  <span className="font-medium text-foreground">{d.name}</span>
                  {d.accountName !== d.name && <span> — {d.accountName}</span>}
                  : <span className={d.impact >= 0 ? "text-emerald-600" : "text-red-600"}>
                    {d.impact >= 0 ? "+" : ""}{formatCompact(d.impact)}
                  </span>
                </p>
              ))}
              {deals.length > 3 && (
                <p className="text-xs text-muted-foreground italic">+{deals.length - 3} more</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CategorySection({ type, deals, fromName, toName, viewMode }: { type: string; deals: ChangeItem[]; fromName: string; toName: string; viewMode: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const config = CATEGORY_META[type];
  if (!config || deals.length === 0) return null;
  const totalImpact = deals.reduce((s, d) => s + d.impact, 0);
  const Icon = config.icon;
  const isAccountView = viewMode === "accounts";

  return (
    <div className={`rounded-lg border ${config.borderColor} overflow-hidden`} data-testid={`section-${type}`}>
      <button
        className={`w-full flex items-center justify-between px-4 py-3 ${config.bgColor} hover:opacity-90 transition-opacity`}
        onClick={() => setIsOpen(!isOpen)}
        data-testid={`button-toggle-${type}`}
      >
        <div className="flex items-center gap-3">
          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <Icon className={`h-5 w-5 ${config.textColor}`} />
          <span className="font-semibold text-sm">{config.label} {isAccountView ? "Accounts" : "Deals"}</span>
          <Badge variant="outline" className="text-xs ml-1">{deals.length}</Badge>
        </div>
        <span className={`font-bold text-sm tabular-nums ${config.textColor}`}>
          {totalImpact >= 0 ? "+" : ""}{formatCurrency(totalImpact)}
        </span>
      </button>
      {isOpen && (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead>{isAccountView ? "Account" : "Deal"}</TableHead>
              {!isAccountView && <TableHead>Account</TableHead>}
              <TableHead className="text-right">{fromName}</TableHead>
              <TableHead className="text-center w-[40px]"></TableHead>
              <TableHead className="text-right">{toName}</TableHead>
              <TableHead className="text-right">Impact</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {deals.map((deal, i) => (
              <TableRow key={`${deal.id}-${i}`} data-testid={`row-${type}-${deal.id}`}>
                <TableCell>
                  <div>
                    <p className="font-medium text-sm">{deal.name}</p>
                    {deal.opportunityId && !isAccountView && <p className="text-xs text-muted-foreground">{deal.opportunityId}</p>}
                    {deal.detail && <p className="text-xs text-muted-foreground">{deal.detail}</p>}
                  </div>
                </TableCell>
                {!isAccountView && <TableCell className="text-sm">{deal.accountName}</TableCell>}
                <TableCell className="text-right">
                  <div>
                    <p className="text-sm font-medium">{deal.fromValue ? formatCurrency(deal.fromValue) : "—"}</p>
                    {deal.fromForecastCategory && <p className="text-xs text-muted-foreground">{deal.fromForecastCategory}</p>}
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <ArrowRight className="h-4 w-4 text-muted-foreground mx-auto" />
                </TableCell>
                <TableCell className="text-right">
                  <div>
                    <p className="text-sm font-medium">{deal.toValue ? formatCurrency(deal.toValue) : "—"}</p>
                    {deal.toForecastCategory && <p className="text-xs text-muted-foreground">{deal.toForecastCategory}</p>}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <span className={`font-semibold text-sm ${deal.impact > 0 ? "text-emerald-600" : deal.impact < 0 ? "text-red-600" : "text-muted-foreground"}`}>
                    {deal.impact > 0 ? "+" : ""}{formatCurrency(deal.impact)}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

export default function ForecastBridge() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const queryClient = useQueryClient();
  const [fromId, setFromId] = useState<string>("");
  const [toId, setToId] = useState<string>("");
  const [snapshotName, setSnapshotName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"opportunities" | "accounts">("opportunities");

  const [visibleFilters, setVisibleFilters] = useState<string[]>(loadBridgeVisibleFilters);
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({});
  const [selectedQuarter, setSelectedQuarter] = useState<string>("");
  const [quarterSetFromTenant, setQuarterSetFromTenant] = useState(false);

  const { data: tenant } = useQuery<any>({ queryKey: ["/api/tenant"] });
  const fiscalYearStart = tenant?.fiscalYearStart || "jan";
  const quarters = useMemo(() => generateFiscalQuarters(fiscalYearStart), [fiscalYearStart]);
  const currentBridgeQ = quarters.find(q => q.isCurrent);

  useEffect(() => {
    if (tenant && currentBridgeQ && !quarterSetFromTenant) {
      setSelectedQuarter(currentBridgeQ.value);
      setQuarterSetFromTenant(true);
    }
  }, [tenant, currentBridgeQ, quarterSetFromTenant]);

  const { data: snapshots, isLoading: snapshotsLoading } = useQuery({
    queryKey: ["/api/forecast/snapshots"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/forecast/snapshots");
      return res.json();
    },
  });

  useEffect(() => {
    if (snapshots && snapshots.length >= 2 && !fromId && !toId) {
      const sorted = [...snapshots].sort((a: any, b: any) => new Date(b.snapshotDate).getTime() - new Date(a.snapshotDate).getTime());
      setFromId(String(sorted[1].id));
      setToId(String(sorted[0].id));
    }
  }, [snapshots, fromId, toId]);

  useEffect(() => {
    setActiveFilters({});
    setSelectedQuarter("");
  }, [fromId, toId]);

  const snapshotsReady = !!fromId && !!toId && fromId !== toId;

  const { data: filterOptionsData } = useQuery<{ columns: { key: string; label: string }[]; options: Record<string, string[]>; quarters: string[]; scopeLevel?: string }>({
    queryKey: ["/api/forecast/bridge/filter-options", fromId, toId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/forecast/bridge/filter-options?from=${fromId}&to=${toId}`);
      return res.json();
    },
    enabled: snapshotsReady,
  });

  const bridgeScopeLevel = filterOptionsData?.scopeLevel || "global";
  const allFilterColumns = useMemo(() => {
    const cols = filterOptionsData?.columns || [];
    const hiddenByScope: Record<string, string[]> = {
      area: ["territoryUltimateGeo"],
      region: ["territoryUltimateGeo", "territoryArea"],
      territory: ["territoryUltimateGeo", "territoryArea", "territoryRegion"],
    };
    const hidden = hiddenByScope[bridgeScopeLevel] || [];
    return cols.filter(c => !hidden.includes(c.key));
  }, [filterOptionsData, bridgeScopeLevel]);
  const filterOptions = filterOptionsData?.options || {};
  const snapshotQuarters = filterOptionsData?.quarters || [];

  const handleToggleVisibleFilter = useCallback((key: string) => {
    setVisibleFilters(prev => {
      const next = prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key];
      saveBridgeVisibleFilters(next);
      return next;
    });
  }, []);

  const handleFilterChange = useCallback((key: string, values: string[]) => {
    setActiveFilters(prev => {
      const next = { ...prev };
      if (values.length === 0) {
        delete next[key];
      } else {
        next[key] = values;
      }
      return next;
    });
  }, []);

  const handleClearAllFilters = useCallback(() => {
    setActiveFilters({});
    setSelectedQuarter("");
  }, []);

  const activeFilterCount = Object.values(activeFilters).reduce((sum, v) => sum + v.length, 0) + (selectedQuarter ? 1 : 0);

  const bridgeQueryParams = useMemo(() => {
    const params = new URLSearchParams();
    params.set("from", fromId);
    params.set("to", toId);
    params.set("view", viewMode);
    for (const [key, values] of Object.entries(activeFilters)) {
      if (values.length > 0) {
        params.set(`filter_${key}`, values.join(","));
      }
    }
    if (selectedQuarter) params.set("quarter", selectedQuarter);
    return params.toString();
  }, [fromId, toId, viewMode, activeFilters, selectedQuarter]);

  const { data: bridgeData, isLoading: bridgeLoading, refetch: refetchBridge } = useQuery({
    queryKey: ["/api/forecast/bridge", bridgeQueryParams],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/forecast/bridge?${bridgeQueryParams}`);
      return res.json();
    },
    enabled: snapshotsReady,
  });

  const createSnapshotMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/forecast/snapshots", { snapshotName: name });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forecast/snapshots"] });
      setDialogOpen(false);
      setSnapshotName("");
    },
  });

  const deleteSnapshotMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/forecast/snapshots/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forecast/snapshots"] });
      if (fromId && deleteSnapshotMutation.variables === parseInt(fromId)) setFromId("");
      if (toId && deleteSnapshotMutation.variables === parseInt(toId)) setToId("");
    },
  });

  const categorizedChanges = useMemo(() => {
    if (!bridgeData?.changes) return { dropped: [], decreased: [], increased: [], new: [] };
    const grouped: Record<string, ChangeItem[]> = { dropped: [], decreased: [], increased: [], new: [] };
    for (const c of bridgeData.changes) {
      if (grouped[c.type]) grouped[c.type].push(c);
    }
    return grouped;
  }, [bridgeData]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight" data-testid="text-bridge-title">Forecast Bridge</h1>
          <p className="text-muted-foreground text-sm mt-1">Compare forecast periods and trace what changed</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-lg border bg-muted/50 p-0.5" data-testid="toggle-view-mode">
            <button
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === "opportunities" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setViewMode("opportunities")}
              data-testid="button-view-opportunities"
            >
              <FileText className="h-3.5 w-3.5" />
              Opportunities
            </button>
            <button
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${viewMode === "accounts" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setViewMode("accounts")}
              data-testid="button-view-accounts"
            >
              <Building2 className="h-3.5 w-3.5" />
              Accounts
            </button>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-take-snapshot">
                <Camera className="h-4 w-4 mr-2" />
                Take Snapshot
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Take Forecast Snapshot</DialogTitle>
                <DialogDescription>Capture the current state of all opportunities for later comparison.</DialogDescription>
              </DialogHeader>
              <div className="space-y-2 py-4">
                <Label>Snapshot Name</Label>
                <Input data-testid="input-snapshot-name" placeholder="e.g., Week 6 Forecast" value={snapshotName} onChange={(e) => setSnapshotName(e.target.value)} />
              </div>
              <DialogFooter>
                <Button data-testid="button-save-snapshot" onClick={() => createSnapshotMutation.mutate(snapshotName)} disabled={!snapshotName.trim() || createSnapshotMutation.isPending}>
                  {createSnapshotMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Save Snapshot
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <GitCompareArrows className="h-5 w-5 text-primary" />
            Compare Periods
          </CardTitle>
        </CardHeader>
        <CardContent>
          {snapshotsLoading ? (
            <div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : !snapshots?.length ? (
            <div className="text-center py-8 text-muted-foreground">
              <Camera className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No snapshots yet</p>
              <p className="text-sm mt-1">Take your first snapshot to start tracking changes.</p>
            </div>
          ) : (
            <div className="flex items-end gap-4">
              <div className="space-y-1.5 flex-1">
                <Label className="text-xs">From</Label>
                <Select value={fromId} onValueChange={setFromId}>
                  <SelectTrigger data-testid="select-from-snapshot"><SelectValue placeholder="Starting snapshot..." /></SelectTrigger>
                  <SelectContent>
                    {snapshots.map((s: any) => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.snapshotName} — {new Date(s.snapshotDate).toLocaleDateString()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground mb-2 shrink-0" />
              <div className="space-y-1.5 flex-1">
                <Label className="text-xs">To</Label>
                <Select value={toId} onValueChange={setToId}>
                  <SelectTrigger data-testid="select-to-snapshot"><SelectValue placeholder="Ending snapshot..." /></SelectTrigger>
                  <SelectContent>
                    {snapshots.map((s: any) => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.snapshotName} — {new Date(s.snapshotDate).toLocaleDateString()}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button data-testid="button-compare" onClick={() => refetchBridge()} disabled={!fromId || !toId || fromId === toId || bridgeLoading} className="shrink-0">
                {bridgeLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <GitCompareArrows className="h-4 w-4 mr-2" />}
                Compare
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {snapshotsReady && filterOptionsData && (
        <div className="flex items-center gap-2 flex-wrap" data-testid="bridge-filter-bar">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mr-1">
            <Filter className="h-3.5 w-3.5" />
            <span className="font-medium">Filters</span>
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px] rounded-full">{activeFilterCount}</Badge>
            )}
          </div>

          <Select value={selectedQuarter} onValueChange={(v) => setSelectedQuarter(v === "__all__" ? "" : v)}>
            <SelectTrigger className="h-8 w-[200px] text-xs" data-testid="select-bridge-quarter">
              <Calendar className="h-3 w-3 mr-1 shrink-0" />
              <SelectValue placeholder="All Quarters" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All Quarters</SelectItem>
              {(snapshotQuarters.length > 0 ? snapshotQuarters : quarters.map(q => q.value)).map((q: string) => (
                <SelectItem key={q} value={q}>{q}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {visibleFilters.map(key => {
            const col = allFilterColumns.find((c: any) => c.key === key);
            if (!col) return null;
            return (
              <MultiSelectFilter
                key={key}
                label={col.label}
                filterKey={key}
                options={filterOptions[key] || []}
                selected={activeFilters[key] || []}
                onChange={handleFilterChange}
              />
            );
          })}

          <FilterCustomizer
            allColumns={allFilterColumns}
            visibleFilters={visibleFilters}
            onToggle={handleToggleVisibleFilter}
          />

          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-muted-foreground hover:text-foreground"
              onClick={handleClearAllFilters}
              data-testid="button-clear-all-bridge-filters"
            >
              <X className="h-3 w-3 mr-1" />
              Clear all
            </Button>
          )}
        </div>
      )}

      {bridgeLoading && (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {bridgeData && !bridgeLoading && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{bridgeData.from.name}</p>
                <p className="text-2xl font-bold mt-1" data-testid="text-from-total">{formatCurrency(bridgeData.from.total)}</p>
                <p className="text-xs text-muted-foreground">{new Date(bridgeData.from.date).toLocaleDateString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Net Change</p>
                <p className={`text-2xl font-bold mt-1 ${bridgeData.summary.netChange >= 0 ? "text-emerald-600" : "text-red-600"}`} data-testid="text-net-change">
                  {bridgeData.summary.netChange >= 0 ? "+" : ""}{formatCurrency(bridgeData.summary.netChange)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {bridgeData.from.total > 0 ? `${((bridgeData.summary.netChange / bridgeData.from.total) * 100).toFixed(1)}% change` : "N/A"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{bridgeData.to.name}</p>
                <p className="text-2xl font-bold mt-1" data-testid="text-to-total">{formatCurrency(bridgeData.to.total)}</p>
                <p className="text-xs text-muted-foreground">{new Date(bridgeData.to.date).toLocaleDateString()}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-0">
              <CardTitle className="text-lg">Forecast Waterfall</CardTitle>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="grid grid-cols-[1fr_280px] gap-6 items-start">
                <WaterfallChart bridge={bridgeData.bridge} />
                <div className="border-l pl-5">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Key Changes</p>
                  <KeyChangeBullets categorizedChanges={categorizedChanges} viewMode={viewMode} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{viewMode === "accounts" ? "Account" : "Deal"}-Level Breakdown</CardTitle>
              <CardDescription>Click each category to see the individual {viewMode === "accounts" ? "accounts" : "deals"} driving the forecast change</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {WATERFALL_ORDER.map(type => (
                <CategorySection key={type} type={type} deals={categorizedChanges[type] || []} fromName={bridgeData.from.name} toName={bridgeData.to.name} viewMode={viewMode} />
              ))}
              {bridgeData.changes.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No forecast-impacting changes found between these two snapshots</p>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {snapshots?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Manage Snapshots</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Deals</TableHead>
                  {isAdmin && <TableHead className="w-[80px]"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {snapshots.map((s: any) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium" data-testid={`text-snapshot-name-${s.id}`}>{s.snapshotName}</TableCell>
                    <TableCell data-testid={`text-snapshot-date-${s.id}`}>{new Date(s.snapshotDate).toLocaleString()}</TableCell>
                    <TableCell>{s.oppCount}</TableCell>
                    {isAdmin && (
                      <TableCell>
                        <Button variant="ghost" size="icon" data-testid={`button-delete-snapshot-${s.id}`} onClick={() => { if (confirm(`Delete snapshot "${s.snapshotName}"?`)) deleteSnapshotMutation.mutate(s.id); }} disabled={deleteSnapshotMutation.isPending} className="text-destructive hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

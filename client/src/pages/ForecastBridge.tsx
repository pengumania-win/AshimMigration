import React, { useState, useMemo } from "react";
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
} from "lucide-react";
import { useAuth } from "@/lib/auth";

const formatCurrency = (val: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(val);
};

const formatCompact = (val: number) => {
  if (Math.abs(val) >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
  if (Math.abs(val) >= 1000) return `$${(val / 1000).toFixed(0)}K`;
  return `$${val.toFixed(0)}`;
};

const formatCompactSigned = (val: number) => {
  const prefix = val >= 0 ? "+" : "";
  return prefix + formatCompact(val);
};

interface BridgeItem {
  label: string;
  value: number;
  type: "start" | "delta" | "end";
}

interface ChangeItem {
  type: "dropped" | "new" | "decreased" | "increased";
  opportunityId: string;
  name: string;
  accountName: string;
  fromValue: number;
  toValue: number;
  fromStage: string | null;
  toStage: string | null;
  fromForecastCategory: string | null;
  toForecastCategory: string | null;
  impact: number;
}

const CATEGORY_CONFIG: Record<string, { label: string; color: string; bgColor: string; borderColor: string; hexColor: string; icon: typeof Minus; badgeVariant: "default" | "destructive" | "outline" | "secondary" }> = {
  dropped: { label: "Dropped Deals", color: "text-red-600", bgColor: "bg-red-50 dark:bg-red-950/30", borderColor: "border-red-200 dark:border-red-800", hexColor: "#dc2626", icon: Minus, badgeVariant: "destructive" },
  decreased: { label: "Decreased", color: "text-orange-600", bgColor: "bg-orange-50 dark:bg-orange-950/30", borderColor: "border-orange-200 dark:border-orange-800", hexColor: "#ea580c", icon: TrendingDown, badgeVariant: "secondary" },
  increased: { label: "Increased", color: "text-emerald-600", bgColor: "bg-emerald-50 dark:bg-emerald-950/30", borderColor: "border-emerald-200 dark:border-emerald-800", hexColor: "#059669", icon: TrendingUp, badgeVariant: "default" },
  new: { label: "New Deals", color: "text-blue-600", bgColor: "bg-blue-50 dark:bg-blue-950/30", borderColor: "border-blue-200 dark:border-blue-800", hexColor: "#2563eb", icon: Plus, badgeVariant: "default" },
};

const WATERFALL_ORDER: Array<"dropped" | "decreased" | "increased" | "new"> = ["dropped", "decreased", "increased", "new"];

function WaterfallChart({ bridge }: { bridge: BridgeItem[] }) {
  const svgWidth = 700;
  const svgHeight = 340;
  const marginTop = 40;
  const marginBottom = 60;
  const marginLeft = 70;
  const marginRight = 30;
  const chartW = svgWidth - marginLeft - marginRight;
  const chartH = svgHeight - marginTop - marginBottom;

  const bars = useMemo(() => {
    let running = 0;
    return bridge.map((item, idx) => {
      if (item.type === "start") {
        running = item.value;
        return { ...item, top: item.value, bottom: 0, isTotal: true, delta: 0, connectorFrom: 0 };
      }
      if (item.type === "end") {
        return { ...item, top: item.value, bottom: 0, isTotal: true, delta: 0, connectorFrom: running };
      }
      const prevRunning = running;
      running += item.value;
      const top = Math.max(prevRunning, running);
      const bottom = Math.min(prevRunning, running);
      return { ...item, top, bottom, isTotal: false, delta: item.value, connectorFrom: prevRunning };
    });
  }, [bridge]);

  const allValues = bars.flatMap(b => [b.top, b.bottom]);
  const dataMin = Math.min(...allValues);
  const dataMax = Math.max(...allValues);
  const range = dataMax - dataMin || 1;
  const padding = range * 0.15;
  const yMin = dataMin - padding;
  const yMax = dataMax + padding;

  const yScale = (v: number) => marginTop + chartH - ((v - yMin) / (yMax - yMin)) * chartH;

  const barCount = bars.length;
  const barGroupWidth = chartW / barCount;
  const barWidth = Math.min(barGroupWidth * 0.6, 70);
  const barGap = (barGroupWidth - barWidth) / 2;

  const barColorMap: Record<string, string> = {
    "Dropped Deals": "#dc2626",
    "Decreased": "#ea580c",
    "Increased": "#059669",
    "New Deals": "#2563eb",
  };
  const totalColor = "#6366f1";

  const yTicks = useMemo(() => {
    const tickCount = 5;
    const step = (yMax - yMin) / tickCount;
    const ticks = [];
    for (let i = 0; i <= tickCount; i++) {
      ticks.push(yMin + step * i);
    }
    return ticks;
  }, [yMin, yMax]);

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto" style={{ minHeight: 300, maxHeight: 400 }}>
        <defs>
          <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#818cf8" stopOpacity={0.9} />
            <stop offset="100%" stopColor="#6366f1" stopOpacity={1} />
          </linearGradient>
          <linearGradient id="dropGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f87171" stopOpacity={0.85} />
            <stop offset="100%" stopColor="#dc2626" stopOpacity={1} />
          </linearGradient>
          <linearGradient id="decGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb923c" stopOpacity={0.85} />
            <stop offset="100%" stopColor="#ea580c" stopOpacity={1} />
          </linearGradient>
          <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity={0.85} />
            <stop offset="100%" stopColor="#059669" stopOpacity={1} />
          </linearGradient>
          <linearGradient id="newGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity={0.85} />
            <stop offset="100%" stopColor="#2563eb" stopOpacity={1} />
          </linearGradient>
          <filter id="barShadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.08" />
          </filter>
        </defs>

        {yTicks.map((t, i) => (
          <g key={i}>
            <line x1={marginLeft} y1={yScale(t)} x2={svgWidth - marginRight} y2={yScale(t)} stroke="#e5e7eb" strokeWidth={1} strokeDasharray={i === 0 ? "0" : "4 3"} />
            <text x={marginLeft - 8} y={yScale(t) + 4} textAnchor="end" fontSize={10} fill="#9ca3af" fontFamily="Inter, system-ui, sans-serif">
              {formatCompact(t)}
            </text>
          </g>
        ))}

        {bars.map((bar, i) => {
          const x = marginLeft + i * barGroupWidth + barGap;
          const yTop = yScale(bar.top);
          const yBot = yScale(bar.bottom);
          const h = Math.max(yBot - yTop, 2);

          const gradMap: Record<string, string> = {
            "Dropped Deals": "url(#dropGrad)",
            "Decreased": "url(#decGrad)",
            "Increased": "url(#incGrad)",
            "New Deals": "url(#newGrad)",
          };
          const fill = bar.isTotal ? "url(#totalGrad)" : (gradMap[bar.label] || "#94a3b8");

          const connectorY = yScale(bar.connectorFrom);
          const prevBar = i > 0 ? bars[i - 1] : null;
          const prevX = prevBar ? marginLeft + (i - 1) * barGroupWidth + barGap + barWidth : 0;
          const showConnector = i > 0 && prevBar;

          const labelMinY = marginTop + 4;
          const labelMaxY = marginTop + chartH - 4;
          let rawLabelY: number;
          if (bar.isTotal) {
            rawLabelY = yTop - 10;
          } else {
            rawLabelY = bar.delta >= 0 ? yTop - 10 : yBot + 15;
          }
          const labelY = Math.max(labelMinY, Math.min(labelMaxY, rawLabelY));

          return (
            <g key={i}>
              {showConnector && (
                <line
                  x1={prevX}
                  y1={connectorY}
                  x2={x + barWidth}
                  y2={connectorY}
                  stroke="#d1d5db"
                  strokeWidth={1}
                  strokeDasharray="3 2"
                />
              )}

              <rect
                x={x}
                y={yTop}
                width={barWidth}
                height={h}
                rx={4}
                fill={fill}
                filter="url(#barShadow)"
              />

              <text
                x={x + barWidth / 2}
                y={labelY}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                fontFamily="Inter, system-ui, sans-serif"
                fill={bar.isTotal ? "#6366f1" : (barColorMap[bar.label] || "#64748b")}
              >
                {bar.isTotal ? formatCompact(bar.value) : formatCompactSigned(bar.delta)}
              </text>

              <text
                x={x + barWidth / 2}
                y={svgHeight - marginBottom + 16}
                textAnchor="middle"
                fontSize={10}
                fill="#6b7280"
                fontFamily="Inter, system-ui, sans-serif"
              >
                {bar.label.length > 12 ? bar.label.split(" ").map((w: string, wi: number) => (
                  <tspan key={wi} x={x + barWidth / 2} dy={wi === 0 ? 0 : 12}>{w}</tspan>
                )) : bar.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function CategorySection({ type, deals, fromName, toName }: { type: string; deals: ChangeItem[]; fromName: string; toName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const config = CATEGORY_CONFIG[type];
  if (!config || deals.length === 0) return null;

  const totalImpact = deals.reduce((s, d) => s + d.impact, 0);
  const Icon = config.icon;

  return (
    <div className={`rounded-lg border ${config.borderColor} overflow-hidden`} data-testid={`section-${type}`}>
      <button
        className={`w-full flex items-center justify-between px-4 py-3 ${config.bgColor} hover:opacity-90 transition-opacity`}
        onClick={() => setIsOpen(!isOpen)}
        data-testid={`button-toggle-${type}`}
      >
        <div className="flex items-center gap-3">
          {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          <Icon className={`h-5 w-5 ${config.color}`} />
          <span className="font-semibold text-sm">{config.label}</span>
          <Badge variant="outline" className="text-xs ml-1">{deals.length} deal{deals.length !== 1 ? "s" : ""}</Badge>
        </div>
        <span className={`font-bold text-sm tabular-nums ${config.color}`}>
          {totalImpact >= 0 ? "+" : ""}{formatCurrency(totalImpact)}
        </span>
      </button>
      {isOpen && (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead>Deal</TableHead>
              <TableHead>Account</TableHead>
              <TableHead className="text-right">{fromName}</TableHead>
              <TableHead className="text-center w-[40px]"></TableHead>
              <TableHead className="text-right">{toName}</TableHead>
              <TableHead className="text-right">Impact</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {deals.map((deal, i) => (
              <TableRow key={`${deal.opportunityId}-${i}`} data-testid={`row-${type}-${deal.opportunityId}`}>
                <TableCell>
                  <div>
                    <p className="font-medium text-sm">{deal.name}</p>
                    <p className="text-xs text-muted-foreground">{deal.opportunityId}</p>
                  </div>
                </TableCell>
                <TableCell className="text-sm">{deal.accountName}</TableCell>
                <TableCell className="text-right">
                  <div>
                    <p className="text-sm font-medium">{deal.fromValue ? formatCurrency(deal.fromValue) : "—"}</p>
                    {deal.fromForecastCategory && (
                      <p className="text-xs text-muted-foreground">{deal.fromForecastCategory} / {deal.fromStage}</p>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <ArrowRight className="h-4 w-4 text-muted-foreground mx-auto" />
                </TableCell>
                <TableCell className="text-right">
                  <div>
                    <p className="text-sm font-medium">{deal.toValue ? formatCurrency(deal.toValue) : "—"}</p>
                    {deal.toForecastCategory && (
                      <p className="text-xs text-muted-foreground">{deal.toForecastCategory} / {deal.toStage}</p>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <span className={`font-semibold text-sm ${deal.impact > 0 ? "text-green-600" : deal.impact < 0 ? "text-red-600" : "text-muted-foreground"}`}>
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

  const { data: snapshots, isLoading: snapshotsLoading } = useQuery({
    queryKey: ["/api/forecast/snapshots"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/forecast/snapshots");
      return res.json();
    },
  });

  const { data: bridgeData, isLoading: bridgeLoading, refetch: refetchBridge } = useQuery({
    queryKey: ["/api/forecast/bridge", fromId, toId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/forecast/bridge?from=${fromId}&to=${toId}`);
      return res.json();
    },
    enabled: !!fromId && !!toId && fromId !== toId,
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

  const activeCategories = useMemo(() => {
    return WATERFALL_ORDER.filter(type => (categorizedChanges[type] || []).length > 0);
  }, [categorizedChanges]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight" data-testid="text-bridge-title">Forecast Bridge</h1>
          <p className="text-muted-foreground text-sm mt-1">Compare any two forecast periods and trace deal-level changes</p>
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
              <DialogDescription>Capture the current state of all opportunities. You can compare this snapshot against others later.</DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-4">
              <Label>Snapshot Name</Label>
              <Input data-testid="input-snapshot-name" placeholder="e.g., Week 6 Forecast, End of Month" value={snapshotName} onChange={(e) => setSnapshotName(e.target.value)} />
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <GitCompareArrows className="h-5 w-5 text-primary" />
            Select Periods to Compare
          </CardTitle>
          <CardDescription>Choose two snapshots to see what changed between them</CardDescription>
        </CardHeader>
        <CardContent>
          {snapshotsLoading ? (
            <div className="flex items-center justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : !snapshots?.length ? (
            <div className="text-center py-8 text-muted-foreground">
              <Camera className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No snapshots yet</p>
              <p className="text-sm mt-1">Take your first forecast snapshot to start tracking changes over time.</p>
            </div>
          ) : (
            <div className="flex items-end gap-4">
              <div className="space-y-2 flex-1">
                <Label>From (Earlier Period)</Label>
                <Select value={fromId} onValueChange={setFromId}>
                  <SelectTrigger data-testid="select-from-snapshot"><SelectValue placeholder="Select starting snapshot..." /></SelectTrigger>
                  <SelectContent>
                    {snapshots.map((s: any) => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.snapshotName} ({new Date(s.snapshotDate).toLocaleString()}) - {s.oppCount} deals</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground mb-2.5 shrink-0" />
              <div className="space-y-2 flex-1">
                <Label>To (Later Period)</Label>
                <Select value={toId} onValueChange={setToId}>
                  <SelectTrigger data-testid="select-to-snapshot"><SelectValue placeholder="Select ending snapshot..." /></SelectTrigger>
                  <SelectContent>
                    {snapshots.map((s: any) => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.snapshotName} ({new Date(s.snapshotDate).toLocaleString()}) - {s.oppCount} deals</SelectItem>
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

          {activeCategories.length > 0 && (
            <div className={`grid gap-3`} style={{ gridTemplateColumns: `repeat(${activeCategories.length}, minmax(0, 1fr))` }}>
              {activeCategories.map(type => {
                const deals = categorizedChanges[type] || [];
                const config = CATEGORY_CONFIG[type];
                const totalImpact = deals.reduce((s: number, d: ChangeItem) => s + d.impact, 0);
                const Icon = config.icon;
                return (
                  <Card key={type} className={`${config.borderColor} border`}>
                    <CardContent className="pt-3 pb-3">
                      <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-md ${config.bgColor}`}><Icon className={`h-4 w-4 ${config.color}`} /></div>
                        <div>
                          <p className="text-xs text-muted-foreground font-medium">{config.label}</p>
                          <p className={`text-lg font-bold ${config.color}`} data-testid={`text-${type}-impact`}>
                            {totalImpact >= 0 ? "+" : ""}{formatCurrency(totalImpact)}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{deals.length} deal{deals.length !== 1 ? "s" : ""}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Forecast Waterfall</CardTitle>
              <CardDescription>
                {bridgeData.from.name} → {bridgeData.to.name}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <WaterfallChart bridge={bridgeData.bridge} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Deal-Level Breakdown</CardTitle>
              <CardDescription>Click each category to see the individual deals driving the forecast change</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {WATERFALL_ORDER.map(type => (
                <CategorySection key={type} type={type} deals={categorizedChanges[type] || []} fromName={bridgeData.from.name} toName={bridgeData.to.name} />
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
            <CardDescription>View and delete existing forecast snapshots</CardDescription>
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

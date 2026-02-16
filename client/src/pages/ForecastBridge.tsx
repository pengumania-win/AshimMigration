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
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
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
  return formatCurrency(val);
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

const CATEGORY_CONFIG: Record<string, { label: string; color: string; bgColor: string; borderColor: string; icon: typeof Minus; badgeVariant: "default" | "destructive" | "outline" | "secondary" }> = {
  dropped: { label: "Dropped Deals", color: "text-red-600", bgColor: "bg-red-50", borderColor: "border-red-200", icon: Minus, badgeVariant: "destructive" },
  decreased: { label: "Decreased Deals", color: "text-orange-600", bgColor: "bg-orange-50", borderColor: "border-orange-200", icon: TrendingDown, badgeVariant: "secondary" },
  increased: { label: "Increased Deals", color: "text-green-600", bgColor: "bg-green-50", borderColor: "border-green-200", icon: TrendingUp, badgeVariant: "default" },
  new: { label: "New Deals", color: "text-blue-600", bgColor: "bg-blue-50", borderColor: "border-blue-200", icon: Plus, badgeVariant: "default" },
};

const WATERFALL_ORDER: Array<"dropped" | "decreased" | "increased" | "new"> = ["dropped", "decreased", "increased", "new"];

function WaterfallChart({ bridge }: { bridge: BridgeItem[] }) {
  let runningTotal = 0;
  const chartData = bridge.map((item) => {
    if (item.type === "start") {
      runningTotal = item.value;
      return { name: item.label, value: item.value, base: 0, fill: "hsl(var(--primary))", isTotal: true };
    }
    if (item.type === "end") {
      return { name: item.label, value: item.value, base: 0, fill: "hsl(var(--primary))", isTotal: true };
    }
    const base = item.value >= 0 ? runningTotal : runningTotal + item.value;
    runningTotal += item.value;
    return {
      name: item.label,
      value: Math.abs(item.value),
      base,
      fill: item.value > 0 ? "hsl(142, 71%, 45%)" : item.value < 0 ? "hsl(0, 84%, 60%)" : "hsl(var(--muted))",
      isTotal: false,
    };
  });

  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={chartData} margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} angle={-15} textAnchor="end" height={60} />
        <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => formatCompact(v)} />
        <Tooltip
          contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }}
          formatter={(value: number, name: string, props: any) => {
            const item = props.payload;
            if (item.isTotal) return [formatCurrency(item.value), "Total"];
            return [formatCurrency(item.value), "Change"];
          }}
        />
        <Bar dataKey="base" stackId="waterfall" fill="transparent" radius={0} />
        <Bar dataKey="value" stackId="waterfall" radius={[4, 4, 0, 0]}>
          {chartData.map((entry, index) => (
            <Cell key={index} fill={entry.fill} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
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
                <p className={`text-2xl font-bold mt-1 ${bridgeData.summary.netChange >= 0 ? "text-green-600" : "text-red-600"}`} data-testid="text-net-change">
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

          <div className="grid grid-cols-4 gap-3">
            {WATERFALL_ORDER.map(type => {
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

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Forecast Waterfall</CardTitle>
              <CardDescription>
                {bridgeData.from.name} → {bridgeData.to.name}: Dropped, Decreased, Increased, New Deals
              </CardDescription>
            </CardHeader>
            <CardContent>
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
                  <p>No changes found between these two snapshots</p>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

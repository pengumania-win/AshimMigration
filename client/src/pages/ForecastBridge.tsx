import React, { useState } from "react";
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
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Minus,
  RefreshCw,
  Camera,
  TrendingUp,
  TrendingDown,
  Equal,
  Loader2,
  GitCompareArrows,
  Info,
  Trash2,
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
  ReferenceLine,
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
  type: string;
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
  fieldChanges?: string[];
}

function WaterfallChart({ bridge }: { bridge: BridgeItem[] }) {
  let runningTotal = 0;
  const chartData = bridge.map((item, index) => {
    if (item.type === "start") {
      runningTotal = item.value;
      return {
        name: item.label,
        value: item.value,
        base: 0,
        fill: "hsl(var(--primary))",
        isTotal: true,
      };
    }
    if (item.type === "end") {
      return {
        name: item.label,
        value: item.value,
        base: 0,
        fill: "hsl(var(--primary))",
        isTotal: true,
      };
    }
    const base = item.value >= 0 ? runningTotal : runningTotal + item.value;
    runningTotal += item.value;
    return {
      name: item.label,
      value: Math.abs(item.value),
      base,
      fill:
        item.value > 0
          ? "hsl(var(--chart-2))"
          : item.value < 0
          ? "hsl(var(--destructive))"
          : "hsl(var(--muted))",
      isTotal: false,
    };
  });

  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={chartData} margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
          angle={-20}
          textAnchor="end"
          height={60}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
          tickFormatter={(v) => formatCompact(v)}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "hsl(var(--card))",
            borderColor: "hsl(var(--border))",
            borderRadius: "8px",
          }}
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

function ChangeTypeIcon({ type }: { type: string }) {
  switch (type) {
    case "new_deal":
      return <Plus className="h-4 w-4 text-green-600" />;
    case "removed_deal":
      return <Minus className="h-4 w-4 text-red-600" />;
    case "closed_won":
      return <TrendingUp className="h-4 w-4 text-blue-600" />;
    case "category_change":
      return <RefreshCw className="h-4 w-4 text-amber-600" />;
    case "amount_change":
      return <TrendingDown className="h-4 w-4 text-purple-600" />;
    default:
      return <Equal className="h-4 w-4 text-gray-500" />;
  }
}

function ChangeTypeBadge({ type }: { type: string }) {
  const labels: Record<string, string> = {
    new_deal: "New Deal",
    removed_deal: "Removed",
    closed_won: "Closed Won",
    category_change: "Category Change",
    amount_change: "Amount Change",
    reopened: "Reopened",
    modified: "Modified",
  };
  const variants: Record<string, "default" | "destructive" | "outline" | "secondary"> = {
    new_deal: "default",
    removed_deal: "destructive",
    closed_won: "default",
    category_change: "secondary",
    amount_change: "secondary",
    reopened: "outline",
    modified: "outline",
  };
  return (
    <Badge variant={variants[type] || "outline"} className="text-xs">
      {labels[type] || type}
    </Badge>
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
  const [filterType, setFilterType] = useState<string>("all");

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

  const filteredChanges = bridgeData?.changes?.filter((c: ChangeItem) => {
    if (filterType === "all") return true;
    return c.type === filterType;
  }) || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-['Outfit']" data-testid="text-bridge-title">
            Forecast Bridge
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Compare any two forecast periods and trace changes at the deal level
          </p>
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
              <DialogDescription>
                Capture the current state of all opportunities. You can compare this snapshot against others later.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-4">
              <Label>Snapshot Name</Label>
              <Input
                data-testid="input-snapshot-name"
                placeholder="e.g., Week 6 Forecast, End of Month"
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                data-testid="button-save-snapshot"
                onClick={() => createSnapshotMutation.mutate(snapshotName)}
                disabled={!snapshotName.trim() || createSnapshotMutation.isPending}
              >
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
          <CardDescription>
            Choose two snapshots to see what changed between them
          </CardDescription>
        </CardHeader>
        <CardContent>
          {snapshotsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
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
                  <SelectTrigger data-testid="select-from-snapshot">
                    <SelectValue placeholder="Select starting snapshot..." />
                  </SelectTrigger>
                  <SelectContent>
                    {snapshots.map((s: any) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.snapshotName} ({new Date(s.snapshotDate).toLocaleString()}) - {s.oppCount} deals
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground mb-2.5 shrink-0" />
              <div className="space-y-2 flex-1">
                <Label>To (Later Period)</Label>
                <Select value={toId} onValueChange={setToId}>
                  <SelectTrigger data-testid="select-to-snapshot">
                    <SelectValue placeholder="Select ending snapshot..." />
                  </SelectTrigger>
                  <SelectContent>
                    {snapshots.map((s: any) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.snapshotName} ({new Date(s.snapshotDate).toLocaleString()}) - {s.oppCount} deals
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                data-testid="button-compare"
                onClick={() => refetchBridge()}
                disabled={!fromId || !toId || fromId === toId || bridgeLoading}
                className="shrink-0"
              >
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
                      <Button
                        variant="ghost"
                        size="icon"
                        data-testid={`button-delete-snapshot-${s.id}`}
                        onClick={() => {
                          if (confirm(`Delete snapshot "${s.snapshotName}"?`)) {
                            deleteSnapshotMutation.mutate(s.id);
                          }
                        }}
                        disabled={deleteSnapshotMutation.isPending}
                        className="text-destructive hover:text-destructive"
                      >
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
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}

      {bridgeData && !bridgeLoading && (
        <>
          <div className="grid grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{bridgeData.from.name}</p>
                <p className="text-2xl font-bold mt-1" data-testid="text-from-total">{formatCurrency(bridgeData.from.total)}</p>
                <p className="text-xs text-muted-foreground">{new Date(bridgeData.from.date).toLocaleDateString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{bridgeData.to.name}</p>
                <p className="text-2xl font-bold mt-1" data-testid="text-to-total">{formatCurrency(bridgeData.to.total)}</p>
                <p className="text-xs text-muted-foreground">{new Date(bridgeData.to.date).toLocaleDateString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Net Change</p>
                <p className={`text-2xl font-bold mt-1 ${bridgeData.summary.netChange >= 0 ? "text-green-600" : "text-red-600"}`} data-testid="text-net-change">
                  {bridgeData.summary.netChange >= 0 ? "+" : ""}{formatCurrency(bridgeData.summary.netChange)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {bridgeData.from.total > 0
                    ? `${((bridgeData.summary.netChange / bridgeData.from.total) * 100).toFixed(1)}% change`
                    : "N/A"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Deals Changed</p>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="text-2xl font-bold" data-testid="text-deals-changed">
                    {bridgeData.summary.newDeals + bridgeData.summary.removedDeals + bridgeData.summary.modifiedDeals}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  +{bridgeData.summary.newDeals} new, -{bridgeData.summary.removedDeals} removed, ~{bridgeData.summary.modifiedDeals} modified
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Forecast Waterfall Bridge</CardTitle>
              <CardDescription>
                Visual breakdown of what moved the forecast from {bridgeData.from.name} to {bridgeData.to.name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WaterfallChart bridge={bridgeData.bridge} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Deal-Level Changes</CardTitle>
                  <CardDescription>
                    Every opportunity that changed between the two periods, sorted by impact
                  </CardDescription>
                </div>
                <Select value={filterType} onValueChange={setFilterType}>
                  <SelectTrigger className="w-[180px]" data-testid="select-change-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Changes</SelectItem>
                    <SelectItem value="new_deal">New Deals</SelectItem>
                    <SelectItem value="removed_deal">Removed Deals</SelectItem>
                    <SelectItem value="closed_won">Closed Won</SelectItem>
                    <SelectItem value="category_change">Category Changes</SelectItem>
                    <SelectItem value="amount_change">Amount Changes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {filteredChanges.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No changes found for this filter</p>
                </div>
              ) : (
                <div className="rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="w-[130px]">Change Type</TableHead>
                        <TableHead>Deal</TableHead>
                        <TableHead>Account</TableHead>
                        <TableHead className="text-right">From</TableHead>
                        <TableHead className="text-center w-[40px]"></TableHead>
                        <TableHead className="text-right">To</TableHead>
                        <TableHead className="text-right">Forecast Impact</TableHead>
                        <TableHead>Details</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredChanges.map((change: ChangeItem, i: number) => (
                        <TableRow key={`${change.opportunityId}-${i}`} data-testid={`row-change-${change.opportunityId}`}>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <ChangeTypeIcon type={change.type} />
                              <ChangeTypeBadge type={change.type} />
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium text-sm">{change.name}</p>
                              <p className="text-xs text-muted-foreground">{change.opportunityId}</p>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">{change.accountName}</TableCell>
                          <TableCell className="text-right">
                            <div>
                              <p className="text-sm font-medium">{change.fromValue ? formatCurrency(change.fromValue) : "—"}</p>
                              {change.fromForecastCategory && (
                                <p className="text-xs text-muted-foreground capitalize">{change.fromForecastCategory} / {change.fromStage}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <ArrowRight className="h-4 w-4 text-muted-foreground mx-auto" />
                          </TableCell>
                          <TableCell className="text-right">
                            <div>
                              <p className="text-sm font-medium">{change.toValue ? formatCurrency(change.toValue) : "—"}</p>
                              {change.toForecastCategory && (
                                <p className="text-xs text-muted-foreground capitalize">{change.toForecastCategory} / {change.toStage}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <span
                              className={`font-semibold text-sm ${
                                change.impact > 0 ? "text-green-600" : change.impact < 0 ? "text-red-600" : "text-muted-foreground"
                              }`}
                            >
                              {change.impact > 0 ? "+" : ""}
                              {formatCurrency(change.impact)}
                            </span>
                          </TableCell>
                          <TableCell>
                            {change.fieldChanges?.length ? (
                              <div className="flex flex-wrap gap-1">
                                {change.fieldChanges.map((f) => (
                                  <Badge key={f} variant="outline" className="text-[10px] px-1.5 py-0">
                                    {f}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

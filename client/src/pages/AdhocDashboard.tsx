import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/queryClient";
import GridLayout from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import {
  Plus, Trash2, Settings2, Save, X, GripVertical,
  BarChart3, TrendingUp, PieChart as PieChartIcon,
  Table2, Hash, AreaChart as AreaChartIcon,
  ChevronDown, FolderPlus, Pencil, Check, MoreVertical,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  isClosedWon, isOpen, isClosed, parseCloseDate, formatCurrency,
  generateFiscalQuarters, getFiscalQuarterRange,
} from "@shared/constants";


type DataSourceType = "opportunities" | "quotas" | "actions" | "alerts";
type ChartType = "bar" | "stacked_bar" | "line" | "area" | "pie" | "kpi_card" | "table";
type AggType = "sum" | "count" | "avg" | "min" | "max";

interface WidgetConfig {
  id: string;
  title: string;
  dataSource: DataSourceType;
  chartType: ChartType;
  groupBy: string;
  metric: string;
  aggregation: AggType;
  filters: Record<string, string>;
  colorScheme?: string;
}

interface LayoutItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const CHART_TYPES: { value: ChartType; label: string; icon: any }[] = [
  { value: "bar", label: "Bar Chart", icon: BarChart3 },
  { value: "stacked_bar", label: "Stacked Bar", icon: BarChart3 },
  { value: "line", label: "Line Chart", icon: TrendingUp },
  { value: "area", label: "Area Chart", icon: AreaChartIcon },
  { value: "pie", label: "Pie / Donut", icon: PieChartIcon },
  { value: "kpi_card", label: "KPI Card", icon: Hash },
  { value: "table", label: "Table", icon: Table2 },
];

const DATA_SOURCES: { value: DataSourceType; label: string }[] = [
  { value: "opportunities", label: "Opportunities / Pipeline" },
  { value: "quotas", label: "Quotas" },
  { value: "actions", label: "Actions" },
  { value: "alerts", label: "Alerts" },
];

const FIELD_OPTIONS: Record<DataSourceType, { groupBy: { value: string; label: string }[]; metrics: { value: string; label: string }[] }> = {
  opportunities: {
    groupBy: [
      { value: "forecastCategory", label: "Forecast Category" },
      { value: "stage", label: "Stage" },
      { value: "territoryUltimateGeo", label: "Geo" },
      { value: "territoryArea", label: "Area" },
      { value: "territoryRegion", label: "Region" },
      { value: "type", label: "Opportunity Type" },
      { value: "dealType", label: "Deal Type" },
      { value: "status", label: "Status (Open/Closed)" },
      { value: "ownerName", label: "Owner" },
      { value: "ultimateParentName", label: "Customer" },
      { value: "quarter", label: "Close Quarter" },
    ],
    metrics: [
      { value: "segmentReportingQuarterIarrConverted", label: "iARR" },
      { value: "totalAmount", label: "Total Amount" },
      { value: "forecastAmount", label: "Forecast Amount" },
      { value: "billedArr", label: "Billed ARR" },
      { value: "count", label: "Deal Count" },
    ],
  },
  quotas: {
    groupBy: [
      { value: "territory", label: "Territory" },
      { value: "geo", label: "Geo" },
      { value: "area", label: "Area" },
      { value: "region", label: "Region" },
      { value: "quarter", label: "Quarter" },
    ],
    metrics: [
      { value: "amount", label: "Quota Amount" },
      { value: "count", label: "Count" },
    ],
  },
  actions: {
    groupBy: [
      { value: "status", label: "Status" },
      { value: "priority", label: "Priority" },
      { value: "assignedTo", label: "Assigned To" },
      { value: "accountKey", label: "Account" },
    ],
    metrics: [
      { value: "count", label: "Action Count" },
    ],
  },
  alerts: {
    groupBy: [
      { value: "type", label: "Type" },
      { value: "severity", label: "Severity" },
      { value: "isRead", label: "Read Status" },
    ],
    metrics: [
      { value: "count", label: "Alert Count" },
    ],
  },
};

const COLORS = [
  "#6366f1", "#8b5cf6", "#a855f7", "#d946ef",
  "#ec4899", "#f43f5e", "#ef4444", "#f97316",
  "#eab308", "#84cc16", "#22c55e", "#14b8a6",
  "#06b6d4", "#0ea5e9", "#3b82f6", "#2563eb",
];

function getQuarterFromDate(dateStr: string | null): string {
  if (!dateStr) return "Unknown";
  const d = parseCloseDate(dateStr);
  if (!d) return "Unknown";
  const m = d.getMonth();
  const y = d.getFullYear();
  const fq = m >= 0 && m <= 2 ? 4 : m >= 3 && m <= 5 ? 1 : m >= 6 && m <= 8 ? 2 : 3;
  const fy = fq === 4 ? y : y + 1;
  return `Q${fq} FY${fy}`;
}

function aggregateData(
  data: any[],
  groupBy: string,
  metric: string,
  aggregation: AggType,
  dataSource: DataSourceType
): { name: string; value: number }[] {
  const groups = new Map<string, number[]>();

  for (const item of data) {
    let groupVal: string;
    if (groupBy === "quarter" && dataSource === "opportunities") {
      groupVal = getQuarterFromDate(item.closeDate);
    } else if (groupBy === "status" && dataSource === "opportunities") {
      groupVal = isOpen(item.stage) ? "Open" : "Closed";
    } else if (groupBy === "isRead" && dataSource === "alerts") {
      groupVal = item.isRead ? "Read" : "Unread";
    } else {
      groupVal = String(item[groupBy] ?? "Unknown");
    }

    if (!groups.has(groupVal)) groups.set(groupVal, []);
    const metricVal = metric === "count" ? 1 : parseFloat(item[metric]) || 0;
    groups.get(groupVal)!.push(metricVal);
  }

  const result: { name: string; value: number }[] = [];
  groups.forEach((values, name) => {
    let value: number;
    switch (aggregation) {
      case "sum": value = values.reduce((a: number, b: number) => a + b, 0); break;
      case "count": value = values.length; break;
      case "avg": value = values.reduce((a: number, b: number) => a + b, 0) / values.length; break;
      case "min": value = Math.min(...values); break;
      case "max": value = Math.max(...values); break;
      default: value = values.reduce((a: number, b: number) => a + b, 0);
    }
    result.push({ name, value });
  });

  return result.sort((a, b) => b.value - a.value);
}

function computeKpiValue(
  data: any[],
  metric: string,
  aggregation: AggType
): number {
  if (data.length === 0) return 0;
  const values = data.map(item => metric === "count" ? 1 : parseFloat(item[metric]) || 0);
  switch (aggregation) {
    case "sum": return values.reduce((a, b) => a + b, 0);
    case "count": return values.length;
    case "avg": return values.reduce((a, b) => a + b, 0) / values.length;
    case "min": return Math.min(...values);
    case "max": return Math.max(...values);
    default: return values.reduce((a, b) => a + b, 0);
  }
}

function applyFilters(data: any[], dataSource: DataSourceType, filters: Record<string, string>): any[] {
  let filtered = [...data];
  if (dataSource === "opportunities") {
    if (filters.pipelineOnly === "true") filtered = filtered.filter(o => isOpen(o.stage));
    if (filters.closedOnly === "true") filtered = filtered.filter(o => isClosedWon(o.stage));
    if (filters.quarter) {
      const range = getFiscalQuarterRange(filters.quarter, "02-01");
      if (range) {
        filtered = filtered.filter(o => {
          const d = parseCloseDate(o.closeDate);
          return d && d >= range.start && d <= range.end;
        });
      }
    }
    if (filters.forecastCategory) {
      filtered = filtered.filter(o => o.forecastCategory === filters.forecastCategory);
    }
    if (filters.geo) {
      filtered = filtered.filter(o => o.territoryUltimateGeo === filters.geo);
    }
  }
  if (dataSource === "actions" && filters.status) {
    filtered = filtered.filter(a => a.status === filters.status);
  }
  if (dataSource === "alerts" && filters.severity) {
    filtered = filtered.filter(a => a.severity === filters.severity);
  }
  return filtered;
}

function isCurrencyMetric(metric: string): boolean {
  return ["segmentReportingQuarterIarrConverted", "totalAmount", "forecastAmount", "billedArr", "amount"].includes(metric);
}

function formatValue(value: number, metric: string): string {
  if (isCurrencyMetric(metric)) return formatCurrency(value);
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

function WidgetChart({ config, data }: { config: WidgetConfig; data: any }) {
  const sourceData = data?.[config.dataSource] || [];
  const filtered = useMemo(
    () => applyFilters(sourceData, config.dataSource, config.filters),
    [sourceData, config.dataSource, config.filters]
  );

  const chartData = useMemo(
    () => aggregateData(filtered, config.groupBy, config.metric, config.aggregation, config.dataSource),
    [filtered, config.groupBy, config.metric, config.aggregation, config.dataSource]
  );

  const kpiValue = useMemo(
    () => computeKpiValue(filtered, config.metric, config.aggregation),
    [filtered, config.metric, config.aggregation]
  );

  if (config.chartType === "kpi_card") {
    return (
      <div className="flex flex-col items-center justify-center h-full px-4" data-testid={`widget-kpi-${config.id}`}>
        <p className="text-4xl font-bold tabular-nums text-foreground">{formatValue(kpiValue, config.metric)}</p>
        <p className="text-sm text-muted-foreground mt-2">
          {FIELD_OPTIONS[config.dataSource]?.metrics.find(m => m.value === config.metric)?.label || config.metric}
        </p>
        <p className="text-xs text-muted-foreground/60 mt-1">{filtered.length} records</p>
      </div>
    );
  }

  if (config.chartType === "table") {
    return (
      <div className="overflow-auto h-full px-2" data-testid={`widget-table-${config.id}`}>
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card">
            <tr className="border-b">
              <th className="text-left py-2 px-2 font-medium text-muted-foreground">
                {FIELD_OPTIONS[config.dataSource]?.groupBy.find(g => g.value === config.groupBy)?.label || config.groupBy}
              </th>
              <th className="text-right py-2 px-2 font-medium text-muted-foreground">
                {FIELD_OPTIONS[config.dataSource]?.metrics.find(m => m.value === config.metric)?.label || config.metric}
              </th>
            </tr>
          </thead>
          <tbody>
            {chartData.map((row, i) => (
              <tr key={i} className="border-b border-border/40 hover:bg-muted/30">
                <td className="py-1.5 px-2 truncate max-w-[180px]">{row.name}</td>
                <td className="py-1.5 px-2 text-right tabular-nums font-medium">{formatValue(row.value, config.metric)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        No data available
      </div>
    );
  }

  const tooltipFormatter = (value: number) => formatValue(value, config.metric);

  if (config.chartType === "pie") {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            cx="50%" cy="50%"
            innerRadius="40%"
            outerRadius="75%"
            dataKey="value"
            nameKey="name"
            paddingAngle={2}
          >
            {chartData.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={tooltipFormatter} />
          <Legend wrapperStyle={{ fontSize: "11px" }} />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (config.chartType === "line") {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-30} textAnchor="end" height={60} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => isCurrencyMetric(config.metric) ? `$${(v / 1000).toFixed(0)}k` : v.toLocaleString()} />
          <Tooltip formatter={tooltipFormatter} />
          <Line type="monotone" dataKey="value" stroke={COLORS[0]} strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    );
  }

  if (config.chartType === "area") {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-30} textAnchor="end" height={60} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => isCurrencyMetric(config.metric) ? `$${(v / 1000).toFixed(0)}k` : v.toLocaleString()} />
          <Tooltip formatter={tooltipFormatter} />
          <Area type="monotone" dataKey="value" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.2} />
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-30} textAnchor="end" height={60} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => isCurrencyMetric(config.metric) ? `$${(v / 1000).toFixed(0)}k` : v.toLocaleString()} />
        <Tooltip formatter={tooltipFormatter} />
        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
          {chartData.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function WidgetConfigPanel({
  config,
  onUpdate,
  onClose,
  availableFilters,
}: {
  config: WidgetConfig;
  onUpdate: (config: WidgetConfig) => void;
  onClose: () => void;
  availableFilters: { quarters: string[]; geos: string[]; forecastCategories: string[] };
}) {
  const [local, setLocal] = useState<WidgetConfig>({ ...config });
  const fields = FIELD_OPTIONS[local.dataSource];

  useEffect(() => {
    const fields = FIELD_OPTIONS[local.dataSource];
    if (fields && !fields.groupBy.some(g => g.value === local.groupBy)) {
      setLocal(prev => ({ ...prev, groupBy: fields.groupBy[0]?.value || "" }));
    }
    if (fields && !fields.metrics.some(m => m.value === local.metric)) {
      setLocal(prev => ({ ...prev, metric: fields.metrics[0]?.value || "" }));
    }
  }, [local.dataSource]);

  return (
    <div className="space-y-4 p-4" data-testid="widget-config-panel">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Configure Widget</h3>
        <Button variant="ghost" size="icon" onClick={onClose} data-testid="btn-close-config">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-3">
        <div>
          <Label className="text-xs">Title</Label>
          <Input
            value={local.title}
            onChange={e => setLocal(prev => ({ ...prev, title: e.target.value }))}
            className="h-8 text-sm"
            data-testid="input-widget-title"
          />
        </div>

        <div>
          <Label className="text-xs">Data Source</Label>
          <Select value={local.dataSource} onValueChange={(v: DataSourceType) => setLocal(prev => ({ ...prev, dataSource: v, filters: {} }))}>
            <SelectTrigger className="h-8 text-sm" data-testid="select-data-source">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DATA_SOURCES.map(ds => (
                <SelectItem key={ds.value} value={ds.value}>{ds.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs">Chart Type</Label>
          <Select value={local.chartType} onValueChange={(v: ChartType) => setLocal(prev => ({ ...prev, chartType: v }))}>
            <SelectTrigger className="h-8 text-sm" data-testid="select-chart-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CHART_TYPES.map(ct => (
                <SelectItem key={ct.value} value={ct.value}>
                  <span className="flex items-center gap-2">
                    <ct.icon className="h-3.5 w-3.5" />
                    {ct.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {local.chartType !== "kpi_card" && (
          <div>
            <Label className="text-xs">Group By</Label>
            <Select value={local.groupBy} onValueChange={v => setLocal(prev => ({ ...prev, groupBy: v }))}>
              <SelectTrigger className="h-8 text-sm" data-testid="select-group-by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {fields?.groupBy.map(g => (
                  <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div>
          <Label className="text-xs">Metric</Label>
          <Select value={local.metric} onValueChange={v => setLocal(prev => ({ ...prev, metric: v }))}>
            <SelectTrigger className="h-8 text-sm" data-testid="select-metric">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {fields?.metrics.map(m => (
                <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs">Aggregation</Label>
          <Select value={local.aggregation} onValueChange={(v: AggType) => setLocal(prev => ({ ...prev, aggregation: v }))}>
            <SelectTrigger className="h-8 text-sm" data-testid="select-aggregation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sum">Sum</SelectItem>
              <SelectItem value="count">Count</SelectItem>
              <SelectItem value="avg">Average</SelectItem>
              <SelectItem value="min">Min</SelectItem>
              <SelectItem value="max">Max</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Separator />

        <div>
          <Label className="text-xs font-semibold">Filters</Label>
          {local.dataSource === "opportunities" && (
            <div className="space-y-2 mt-2">
              <div>
                <Label className="text-xs text-muted-foreground">Pipeline Filter</Label>
                <Select
                  value={local.filters.pipelineOnly === "true" ? "open" : local.filters.closedOnly === "true" ? "closed" : "all"}
                  onValueChange={v => {
                    const filters = { ...local.filters };
                    delete filters.pipelineOnly;
                    delete filters.closedOnly;
                    if (v === "open") filters.pipelineOnly = "true";
                    if (v === "closed") filters.closedOnly = "true";
                    setLocal(prev => ({ ...prev, filters }));
                  }}
                >
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Opportunities</SelectItem>
                    <SelectItem value="open">Open Pipeline Only</SelectItem>
                    <SelectItem value="closed">Closed Won Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Quarter</Label>
                <Select value={local.filters.quarter || "all"} onValueChange={v => setLocal(prev => ({ ...prev, filters: { ...prev.filters, quarter: v === "all" ? "" : v } }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Quarters</SelectItem>
                    {availableFilters.quarters.map(q => (
                      <SelectItem key={q} value={q}>{q}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Forecast Category</Label>
                <Select value={local.filters.forecastCategory || "all"} onValueChange={v => setLocal(prev => ({ ...prev, filters: { ...prev.filters, forecastCategory: v === "all" ? "" : v } }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {availableFilters.forecastCategories.map(fc => (
                      <SelectItem key={fc} value={fc}>{fc}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Geo</Label>
                <Select value={local.filters.geo || "all"} onValueChange={v => setLocal(prev => ({ ...prev, filters: { ...prev.filters, geo: v === "all" ? "" : v } }))}>
                  <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Geos</SelectItem>
                    {availableFilters.geos.map(g => (
                      <SelectItem key={g} value={g}>{g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        <Button className="w-full" size="sm" onClick={() => { onUpdate(local); onClose(); }} data-testid="btn-apply-config">
          <Check className="h-4 w-4 mr-2" />
          Apply
        </Button>
      </div>
    </div>
  );
}

export default function AdhocDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [widgets, setWidgets] = useState<WidgetConfig[]>([]);
  const [layout, setLayout] = useState<LayoutItem[]>([]);
  const [editingWidget, setEditingWidget] = useState<string | null>(null);
  const [activeDashboardId, setActiveDashboardId] = useState<number | null>(null);
  const [dashboardName, setDashboardName] = useState("My Dashboard");
  const [editingName, setEditingName] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(1200);

  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width - 32);
      }
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const { data: dataSources, isLoading: dataLoading } = useQuery({
    queryKey: ["/api/adhoc-dashboards/data-sources"],
    queryFn: async () => {
      const res = await authFetch("/api/adhoc-dashboards/data-sources");
      if (!res.ok) throw new Error("Failed to load data");
      return res.json();
    },
    staleTime: 120_000,
  });

  const { data: savedDashboards } = useQuery({
    queryKey: ["/api/adhoc-dashboards"],
    queryFn: async () => {
      const res = await authFetch("/api/adhoc-dashboards");
      if (!res.ok) throw new Error("Failed to load dashboards");
      return res.json();
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: { id?: number; name: string; widgets: WidgetConfig[]; layout: LayoutItem[] }) => {
      const url = data.id ? `/api/adhoc-dashboards/${data.id}` : "/api/adhoc-dashboards";
      const method = data.id ? "PATCH" : "POST";
      const res = await authFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.name, widgets: data.widgets, layout: data.layout }),
      });
      if (!res.ok) throw new Error("Failed to save");
      return res.json();
    },
    onSuccess: (result) => {
      setActiveDashboardId(result.id);
      setHasUnsavedChanges(false);
      queryClient.invalidateQueries({ queryKey: ["/api/adhoc-dashboards"] });
      toast({ title: "Dashboard saved" });
    },
    onError: () => {
      toast({ title: "Failed to save dashboard", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await authFetch(`/api/adhoc-dashboards/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/adhoc-dashboards"] });
      toast({ title: "Dashboard deleted" });
    },
  });

  const availableFilters = useMemo(() => {
    if (!dataSources?.opportunities) return { quarters: [], geos: [], forecastCategories: [] };
    const opps = dataSources.opportunities;
    const quarters = generateFiscalQuarters("02-01").map((q: any) => q.value);
    const geoSet = new Set<string>();
    const fcSet = new Set<string>();
    opps.forEach((o: any) => { if (o.territoryUltimateGeo) geoSet.add(o.territoryUltimateGeo); });
    opps.forEach((o: any) => { if (o.forecastCategory) fcSet.add(o.forecastCategory); });
    const geos: string[] = [];
    const forecastCategories: string[] = [];
    geoSet.forEach((g: string) => geos.push(g));
    fcSet.forEach((f: string) => forecastCategories.push(f));
    return { quarters, geos: geos.sort(), forecastCategories: forecastCategories.sort() };
  }, [dataSources]);

  const addWidget = useCallback(() => {
    const id = `w_${Date.now()}`;
    const newWidget: WidgetConfig = {
      id,
      title: "New Widget",
      dataSource: "opportunities",
      chartType: "bar",
      groupBy: "forecastCategory",
      metric: "segmentReportingQuarterIarrConverted",
      aggregation: "sum",
      filters: {},
    };

    const maxY = layout.reduce((max, l) => Math.max(max, l.y + l.h), 0);
    const newLayoutItem: LayoutItem = {
      i: id,
      x: 0,
      y: maxY,
      w: 6,
      h: 4,
    };

    setWidgets(prev => [...prev, newWidget]);
    setLayout(prev => [...prev, newLayoutItem]);
    setEditingWidget(id);
    setHasUnsavedChanges(true);
  }, [layout]);

  const removeWidget = useCallback((id: string) => {
    setWidgets(prev => prev.filter(w => w.id !== id));
    setLayout(prev => prev.filter(l => l.i !== id));
    if (editingWidget === id) setEditingWidget(null);
    setHasUnsavedChanges(true);
  }, [editingWidget]);

  const updateWidget = useCallback((config: WidgetConfig) => {
    setWidgets(prev => prev.map(w => w.id === config.id ? config : w));
    setHasUnsavedChanges(true);
  }, []);

  const onLayoutChange = useCallback((newLayout: any[]) => {
    const mapped = newLayout.map(l => ({ i: l.i, x: l.x, y: l.y, w: l.w, h: l.h }));
    setLayout(mapped);
    setHasUnsavedChanges(true);
  }, []);

  const loadDashboard = useCallback((dashboard: any) => {
    setActiveDashboardId(dashboard.id);
    setDashboardName(dashboard.name);
    setWidgets(dashboard.widgets || []);
    setLayout(dashboard.layout || []);
    setEditingWidget(null);
    setHasUnsavedChanges(false);
  }, []);

  const newDashboard = useCallback(() => {
    setActiveDashboardId(null);
    setDashboardName("My Dashboard");
    setWidgets([]);
    setLayout([]);
    setEditingWidget(null);
    setHasUnsavedChanges(false);
  }, []);

  const handleSave = useCallback(() => {
    saveMutation.mutate({
      id: activeDashboardId ?? undefined,
      name: dashboardName,
      widgets,
      layout,
    });
  }, [activeDashboardId, dashboardName, widgets, layout, saveMutation]);

  const editingConfig = editingWidget ? widgets.find(w => w.id === editingWidget) : null;

  return (
    <div className="flex h-[calc(100vh-3.5rem)] overflow-hidden" data-testid="adhoc-dashboard-page">
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border/60 bg-background shrink-0">
          <div className="flex items-center gap-3">
            {editingName ? (
              <div className="flex items-center gap-2">
                <Input
                  value={dashboardName}
                  onChange={e => setDashboardName(e.target.value)}
                  className="h-8 w-64 text-sm font-semibold"
                  autoFocus
                  onBlur={() => { setEditingName(false); setHasUnsavedChanges(true); }}
                  onKeyDown={e => { if (e.key === "Enter") { setEditingName(false); setHasUnsavedChanges(true); } }}
                  data-testid="input-dashboard-name"
                />
              </div>
            ) : (
              <button
                className="flex items-center gap-2 hover:text-primary transition-colors"
                onClick={() => setEditingName(true)}
                data-testid="btn-edit-name"
              >
                <h1 className="text-lg font-semibold font-heading">{dashboardName}</h1>
                <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            )}
            {hasUnsavedChanges && (
              <Badge variant="outline" className="text-xs text-amber-600 border-amber-300">Unsaved</Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" data-testid="btn-load-dashboard">
                  <FolderPlus className="h-4 w-4 mr-2" />
                  Dashboards
                  <ChevronDown className="h-3.5 w-3.5 ml-1" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuItem onClick={newDashboard} data-testid="btn-new-dashboard">
                  <Plus className="h-4 w-4 mr-2" />
                  New Dashboard
                </DropdownMenuItem>
                {savedDashboards?.length > 0 && <DropdownMenuSeparator />}
                {savedDashboards?.map((d: any) => (
                  <DropdownMenuItem key={d.id} className="flex items-center justify-between group" data-testid={`btn-load-${d.id}`}>
                    <span className="truncate flex-1" onClick={() => loadDashboard(d)}>{d.name}</span>
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(d.id); if (activeDashboardId === d.id) newDashboard(); }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-destructive"
                      data-testid={`btn-delete-${d.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="outline" size="sm" onClick={addWidget} data-testid="btn-add-widget">
              <Plus className="h-4 w-4 mr-2" />
              Add Widget
            </Button>

            <Button
              size="sm"
              onClick={handleSave}
              disabled={saveMutation.isPending}
              data-testid="btn-save-dashboard"
            >
              <Save className="h-4 w-4 mr-2" />
              {saveMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-muted/30 p-4" ref={containerRef}>
          {dataLoading ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              Loading data sources...
            </div>
          ) : widgets.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-4">
              <BarChart3 className="h-16 w-16 opacity-20" />
              <div className="text-center">
                <p className="text-lg font-medium">No widgets yet</p>
                <p className="text-sm mt-1">Click "Add Widget" to start building your dashboard</p>
              </div>
              <Button variant="outline" onClick={addWidget} data-testid="btn-add-first-widget">
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Widget
              </Button>
            </div>
          ) : (
            <GridLayout
              className="layout"
              layout={layout}
              cols={12}
              rowHeight={80}
              width={containerWidth}
              onLayoutChange={onLayoutChange}
              draggableHandle=".widget-drag-handle"
              isResizable
              isDraggable
              compactType="vertical"
              margin={[12, 12] as [number, number]}
            >
              {widgets.map(widget => (
                <div key={widget.id} data-testid={`widget-${widget.id}`}>
                  <Card className="h-full flex flex-col shadow-sm border-border/60 overflow-hidden group">
                    <CardHeader className="py-2 px-3 flex-row items-center justify-between space-y-0 shrink-0 border-b border-border/40">
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="h-4 w-4 text-muted-foreground/50 cursor-grab widget-drag-handle shrink-0" />
                        <CardTitle className="text-sm font-medium truncate">{widget.title}</CardTitle>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => setEditingWidget(editingWidget === widget.id ? null : widget.id)}
                          data-testid={`btn-config-${widget.id}`}
                        >
                          <Settings2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive"
                          onClick={() => removeWidget(widget.id)}
                          data-testid={`btn-remove-${widget.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 p-2 min-h-0">
                      <WidgetChart config={widget} data={dataSources} />
                    </CardContent>
                  </Card>
                </div>
              ))}
            </GridLayout>
          )}
        </div>
      </div>

      {editingConfig && (
        <div className="w-80 border-l border-border/60 bg-card shrink-0 overflow-y-auto overflow-x-visible relative z-50">
          <WidgetConfigPanel
            config={editingConfig}
            onUpdate={updateWidget}
            onClose={() => setEditingWidget(null)}
            availableFilters={availableFilters}
          />
        </div>
      )}
    </div>
  );
}

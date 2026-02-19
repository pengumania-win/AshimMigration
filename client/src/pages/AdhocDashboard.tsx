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
  ChevronDown, FolderPlus, Pencil, Check,
  DollarSign, ArrowUpRight, ArrowDownRight, LayoutGrid,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  isClosedWon, isOpen, parseCloseDate, formatCurrency,
  generateFiscalQuarters, getFiscalQuarterRange,
} from "@shared/constants";

type DataSourceType = "opportunities" | "quotas" | "actions" | "alerts";
type ChartType = "bar" | "stacked_bar" | "line" | "area" | "pie" | "kpi_card" | "dashboard_card" | "table";
type AggType = "sum" | "count" | "avg" | "min" | "max";
type QuarterMode = "per_quarter" | "combined";

interface WidgetFilters {
  pipelineOnly?: string;
  closedOnly?: string;
  quarters?: string[];
  forecastCategories?: string[];
  geos?: string[];
  quarterMode?: QuarterMode;
  status?: string;
  severity?: string;
  [key: string]: string | string[] | undefined;
}

interface WidgetConfig {
  id: string;
  title: string;
  dataSource: DataSourceType;
  chartType: ChartType;
  groupBy: string;
  metric: string;
  aggregation: AggType;
  filters: WidgetFilters;
  cardColor?: string;
  cardIcon?: string;
}

interface LayoutItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const CHART_TYPES: { value: ChartType; label: string; icon: any }[] = [
  { value: "dashboard_card", label: "Dashboard Card", icon: LayoutGrid },
  { value: "kpi_card", label: "KPI Card", icon: Hash },
  { value: "bar", label: "Bar Chart", icon: BarChart3 },
  { value: "stacked_bar", label: "Stacked Bar", icon: BarChart3 },
  { value: "line", label: "Line Chart", icon: TrendingUp },
  { value: "area", label: "Area Chart", icon: AreaChartIcon },
  { value: "pie", label: "Pie / Donut", icon: PieChartIcon },
  { value: "table", label: "Table", icon: Table2 },
];

const DATA_SOURCES: { value: DataSourceType; label: string }[] = [
  { value: "opportunities", label: "Opportunities / Pipeline" },
  { value: "quotas", label: "Quotas" },
  { value: "actions", label: "Actions" },
  { value: "alerts", label: "Alerts" },
];

const CARD_COLORS: { value: string; label: string; iconBg: string; iconColor: string; accentColor: string }[] = [
  { value: "blue", label: "Blue", iconBg: "rgba(0,122,255,0.1)", iconColor: "#007aff", accentColor: "#007aff" },
  { value: "green", label: "Green", iconBg: "rgba(52,199,89,0.1)", iconColor: "#34c759", accentColor: "#34c759" },
  { value: "orange", label: "Orange", iconBg: "rgba(255,159,10,0.1)", iconColor: "#ff9f0a", accentColor: "#ff9f0a" },
  { value: "red", label: "Red", iconBg: "rgba(255,59,48,0.1)", iconColor: "#ff3b30", accentColor: "#ff3b30" },
  { value: "purple", label: "Purple", iconBg: "rgba(175,82,222,0.1)", iconColor: "#af52de", accentColor: "#af52de" },
  { value: "teal", label: "Teal", iconBg: "rgba(90,200,250,0.1)", iconColor: "#5ac8fa", accentColor: "#5ac8fa" },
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
  const values = data.map((item: any) => metric === "count" ? 1 : parseFloat(item[metric]) || 0);
  switch (aggregation) {
    case "sum": return values.reduce((a: number, b: number) => a + b, 0);
    case "count": return values.length;
    case "avg": return values.reduce((a: number, b: number) => a + b, 0) / values.length;
    case "min": return Math.min(...values);
    case "max": return Math.max(...values);
    default: return values.reduce((a: number, b: number) => a + b, 0);
  }
}

function applyFilters(data: any[], dataSource: DataSourceType, filters: WidgetFilters): any[] {
  let filtered = [...data];
  if (dataSource === "opportunities") {
    if (filters.pipelineOnly === "true") filtered = filtered.filter((o: any) => isOpen(o.stage));
    if (filters.closedOnly === "true") filtered = filtered.filter((o: any) => isClosedWon(o.stage));
    if (filters.quarters && filters.quarters.length > 0) {
      const ranges = filters.quarters.map((q: string) => ({ q, range: getFiscalQuarterRange(q, "02-01") })).filter((r: any) => r.range);
      if (ranges.length > 0) {
        filtered = filtered.filter((o: any) => {
          const d = parseCloseDate(o.closeDate);
          if (!d) return false;
          return ranges.some((r: any) => d >= r.range!.start && d <= r.range!.end);
        });
      }
    }
    if (filters.forecastCategories && filters.forecastCategories.length > 0) {
      filtered = filtered.filter((o: any) => filters.forecastCategories!.includes(o.forecastCategory));
    }
    if (filters.geos && filters.geos.length > 0) {
      filtered = filtered.filter((o: any) => filters.geos!.includes(o.territoryUltimateGeo));
    }
  }
  if (dataSource === "actions" && filters.status) {
    filtered = filtered.filter((a: any) => a.status === filters.status);
  }
  if (dataSource === "alerts" && filters.severity) {
    filtered = filtered.filter((a: any) => a.severity === filters.severity);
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

function formatCompactCurrency(val: number): string {
  if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
  return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function MultiSelectCheckbox({ label, options, selected, onChange }: {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  const [open, setOpen] = useState(false);

  const toggleItem = (item: string) => {
    if (selected.includes(item)) {
      onChange(selected.filter(s => s !== item));
    } else {
      onChange([...selected, item]);
    }
  };

  const displayText = selected.length === 0
    ? `All ${label}`
    : selected.length === 1
      ? selected[0]
      : `${selected.length} selected`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="h-8 w-full justify-between text-sm font-normal"
          data-testid={`multiselect-${label.toLowerCase().replace(/\s/g, "-")}`}
        >
          <span className="truncate">{displayText}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0 z-[9999]" align="start">
        <div className="p-2 border-b">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-xs h-7"
            onClick={() => onChange([])}
          >
            Clear all
          </Button>
        </div>
        <div className="max-h-48 overflow-y-auto p-1">
          {options.map(opt => (
            <label
              key={opt}
              className="flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-muted/50 rounded cursor-pointer"
            >
              <Checkbox
                checked={selected.includes(opt)}
                onCheckedChange={() => toggleItem(opt)}
                className="h-3.5 w-3.5"
              />
              <span className="truncate">{opt}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function WidgetChart({ config, data }: { config: WidgetConfig; data: any }) {
  const sourceData = data?.[config.dataSource] || [];
  const filtered = useMemo(
    () => applyFilters(sourceData, config.dataSource, config.filters),
    [sourceData, config.dataSource, JSON.stringify(config.filters)]
  );

  const quarterMode = config.filters.quarterMode || "combined";
  const hasMultiQuarters = (config.filters.quarters?.length || 0) > 1;

  const chartData = useMemo(() => {
    if (hasMultiQuarters && quarterMode === "per_quarter" && (config.chartType === "line" || config.chartType === "area" || config.chartType === "bar")) {
      const perQuarter: { name: string; value: number }[] = [];
      const quarters = config.filters.quarters || [];
      for (const q of quarters) {
        const range = getFiscalQuarterRange(q, "02-01");
        if (!range) continue;
        const qData = sourceData.filter((o: any) => {
          if (config.filters.pipelineOnly === "true" && !isOpen(o.stage)) return false;
          if (config.filters.closedOnly === "true" && !isClosedWon(o.stage)) return false;
          if (config.filters.forecastCategories && config.filters.forecastCategories.length > 0 && !config.filters.forecastCategories.includes(o.forecastCategory)) return false;
          if (config.filters.geos && config.filters.geos.length > 0 && !config.filters.geos.includes(o.territoryUltimateGeo)) return false;
          const d = parseCloseDate(o.closeDate);
          return d && d >= range.start && d <= range.end;
        });
        const val = computeKpiValue(qData, config.metric, config.aggregation);
        perQuarter.push({ name: q, value: val });
      }
      return perQuarter;
    }
    return aggregateData(filtered, config.groupBy, config.metric, config.aggregation, config.dataSource);
  }, [filtered, config.groupBy, config.metric, config.aggregation, config.dataSource, quarterMode, hasMultiQuarters, JSON.stringify(config.filters.quarters), sourceData]);

  const kpiValue = useMemo(
    () => computeKpiValue(filtered, config.metric, config.aggregation),
    [filtered, config.metric, config.aggregation]
  );

  if (config.chartType === "dashboard_card") {
    const colorDef = CARD_COLORS.find(c => c.value === (config.cardColor || "blue")) || CARD_COLORS[0];
    const metricLabel = FIELD_OPTIONS[config.dataSource]?.metrics.find(m => m.value === config.metric)?.label || config.metric;
    return (
      <div className="h-full apple-card" data-testid={`widget-dashboard-card-${config.id}`}>
        <div className="p-5 h-full flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[13px] font-semibold tracking-wide text-muted-foreground">{config.title}</span>
            <div
              className="flex items-center justify-center"
              style={{ width: 36, height: 36, borderRadius: 12, background: colorDef.iconBg }}
            >
              <DollarSign className="h-[18px] w-[18px]" style={{ color: colorDef.iconColor }} />
            </div>
          </div>
          <div>
            <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>
              {isCurrencyMetric(config.metric) ? formatCompactCurrency(kpiValue) : kpiValue.toLocaleString()}
            </div>
            <div className="text-[13px] mt-2 font-medium text-muted-foreground">
              {metricLabel}
            </div>
            <div className="mt-1 text-[12px] font-medium text-muted-foreground/60">
              {filtered.length} records
              {config.filters.quarters && config.filters.quarters.length > 0 && (
                <span> | {config.filters.quarters.join(", ")}</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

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
            {chartData.map((row: any, i: number) => (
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
            {chartData.map((_: any, i: number) => (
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
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => isCurrencyMetric(config.metric) ? `$${(v / 1000).toFixed(0)}k` : v.toLocaleString()} />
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
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => isCurrencyMetric(config.metric) ? `$${(v / 1000).toFixed(0)}k` : v.toLocaleString()} />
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
        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => isCurrencyMetric(config.metric) ? `$${(v / 1000).toFixed(0)}k` : v.toLocaleString()} />
        <Tooltip formatter={tooltipFormatter} />
        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
          {chartData.map((_: any, i: number) => (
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
  const [local, setLocal] = useState<WidgetConfig>({ ...config, filters: { ...config.filters } });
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

  const selectedQuarters = local.filters.quarters || [];
  const selectedForecastCategories = local.filters.forecastCategories || [];
  const selectedGeos = local.filters.geos || [];
  const hasMultiQuarters = selectedQuarters.length > 1;
  const showQuarterMode = hasMultiQuarters && (local.chartType === "line" || local.chartType === "area" || local.chartType === "bar");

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

        {local.chartType === "dashboard_card" && (
          <div>
            <Label className="text-xs">Card Color</Label>
            <Select value={local.cardColor || "blue"} onValueChange={v => setLocal(prev => ({ ...prev, cardColor: v }))}>
              <SelectTrigger className="h-8 text-sm" data-testid="select-card-color">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CARD_COLORS.map(cc => (
                  <SelectItem key={cc.value} value={cc.value}>
                    <span className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ background: cc.iconColor }} />
                      {cc.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {local.chartType !== "kpi_card" && local.chartType !== "dashboard_card" && (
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
                <Label className="text-xs text-muted-foreground">Quarters (multi-select)</Label>
                <MultiSelectCheckbox
                  label="Quarters"
                  options={availableFilters.quarters}
                  selected={selectedQuarters}
                  onChange={sel => setLocal(prev => ({ ...prev, filters: { ...prev.filters, quarters: sel } }))}
                />
              </div>
              {showQuarterMode && (
                <div>
                  <Label className="text-xs text-muted-foreground">Quarter Display Mode</Label>
                  <Select
                    value={local.filters.quarterMode || "combined"}
                    onValueChange={(v: QuarterMode) => setLocal(prev => ({ ...prev, filters: { ...prev.filters, quarterMode: v } }))}
                  >
                    <SelectTrigger className="h-8 text-sm" data-testid="select-quarter-mode"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="per_quarter">Per Quarter (trend line)</SelectItem>
                      <SelectItem value="combined">Combined (sum across quarters)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground/60 mt-1">
                    {(local.filters.quarterMode || "combined") === "per_quarter"
                      ? "Shows each quarter as a separate data point"
                      : "Merges all selected quarters into one dataset"}
                  </p>
                </div>
              )}
              <div>
                <Label className="text-xs text-muted-foreground">Forecast Category (multi-select)</Label>
                <MultiSelectCheckbox
                  label="Categories"
                  options={availableFilters.forecastCategories}
                  selected={selectedForecastCategories}
                  onChange={sel => setLocal(prev => ({ ...prev, filters: { ...prev.filters, forecastCategories: sel } }))}
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Geo (multi-select)</Label>
                <MultiSelectCheckbox
                  label="Geos"
                  options={availableFilters.geos}
                  selected={selectedGeos}
                  onChange={sel => setLocal(prev => ({ ...prev, filters: { ...prev.filters, geos: sel } }))}
                />
              </div>
            </div>
          )}
          {local.dataSource === "actions" && (
            <div className="mt-2">
              <Label className="text-xs text-muted-foreground">Status</Label>
              <Select value={local.filters.status || "all"} onValueChange={v => setLocal(prev => ({ ...prev, filters: { ...prev.filters, status: v === "all" ? undefined : v } }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          {local.dataSource === "alerts" && (
            <div className="mt-2">
              <Label className="text-xs text-muted-foreground">Severity</Label>
              <Select value={local.filters.severity || "all"} onValueChange={v => setLocal(prev => ({ ...prev, filters: { ...prev.filters, severity: v === "all" ? undefined : v } }))}>
                <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severities</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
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
    if (!dataSources?.opportunities) return { quarters: [] as string[], geos: [] as string[], forecastCategories: [] as string[] };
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

  const onLayoutChange = useCallback((newLayout: readonly any[]) => {
    const mapped = newLayout.map((l: any) => ({ i: l.i, x: l.x, y: l.y, w: l.w, h: l.h }));
    setLayout(mapped);
    setHasUnsavedChanges(true);
  }, []);

  const normalizeWidgetFilters = (widget: any): WidgetConfig => {
    const f = widget.filters || {};
    const normalized: WidgetFilters = { ...f };
    if (typeof f.quarter === "string" && f.quarter) {
      normalized.quarters = [f.quarter];
      delete (normalized as any).quarter;
    }
    if (typeof f.forecastCategory === "string" && f.forecastCategory) {
      normalized.forecastCategories = [f.forecastCategory];
      delete (normalized as any).forecastCategory;
    }
    if (typeof f.geo === "string" && f.geo) {
      normalized.geos = [f.geo];
      delete (normalized as any).geo;
    }
    if (!normalized.quarters) normalized.quarters = [];
    if (!normalized.forecastCategories) normalized.forecastCategories = [];
    if (!normalized.geos) normalized.geos = [];
    return { ...widget, filters: normalized };
  };

  const loadDashboard = useCallback((dashboard: any) => {
    setActiveDashboardId(dashboard.id);
    setDashboardName(dashboard.name);
    setWidgets((dashboard.widgets || []).map(normalizeWidgetFilters));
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
    <div className="flex h-[calc(100vh-10rem)] overflow-hidden" data-testid="adhoc-dashboard-page">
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
                  <Card className={`h-full flex flex-col shadow-sm border-border/60 overflow-hidden group ${widget.chartType === "dashboard_card" ? "border-0 shadow-md" : ""}`}>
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

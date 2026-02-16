import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { 
  ChevronRight, 
  ChevronDown, 
  Users, 
  Download,
  Save,
  RotateCcw,
  Loader2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  FileText,
  Calendar,
  Filter,
  Settings2,
  X,
  Search,
  Check,
  ChevronsDownUp,
  Building2,
  LayoutList,
  Globe,
  DollarSign,
  TrendingDown,
  TrendingUp,
  Coins,
} from "lucide-react";

const formatWithCommas = (n: number) => n.toLocaleString("en-US");

const CommaInput = ({ value, onChange, className, ...rest }: { value: number; onChange: (v: number) => void; className?: string; "data-testid"?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) => {
  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setRaw(String(value));
  }, [value, editing]);

  return (
    <Input
      ref={inputRef}
      type="text"
      value={editing ? raw : formatWithCommas(value)}
      className={`[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${className ?? ""}`}
      onFocus={() => { setEditing(true); setRaw(String(value)); }}
      onChange={(e) => setRaw(e.target.value.replace(/[^0-9.-]/g, ""))}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          const parsed = Number(raw) || 0;
          onChange(parsed);
          setEditing(false);
          inputRef.current?.blur();
        }
      }}
      onBlur={() => { const parsed = Number(raw) || 0; onChange(parsed); setEditing(false); }}
      {...rest}
    />
  );
};

const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('en-US', { 
    style: 'currency', 
    currency: 'USD',
    maximumFractionDigits: 0 
  }).format(val);
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_ABBR_TO_NUM: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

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
    const m2 = (qStartMonth + 1) % 12;
    const m3 = (qStartMonth + 2) % 12;

    const value = `Q${qNum}-FY${fyYear}`;
    const label = `Q${qNum} FY${fyYear} (${MONTH_NAMES[m1]}-${MONTH_NAMES[m3]})`;
    const isCurrent = i === 0;
    quarters.push({ value, label, isCurrent });
  }
  return quarters;
}

const STORAGE_KEY_VISIBLE_FILTERS = "revpulse_forecast_visible_filters";
const DEFAULT_VISIBLE_FILTERS = ["forecastCategory", "stage", "type", "territoryUltimateGeo"];

function loadVisibleFilters(): string[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_VISIBLE_FILTERS);
    if (saved) return JSON.parse(saved);
  } catch {}
  return DEFAULT_VISIBLE_FILTERS;
}

function saveVisibleFilters(filters: string[]) {
  localStorage.setItem(STORAGE_KEY_VISIBLE_FILTERS, JSON.stringify(filters));
}

interface MultiSelectFilterProps {
  label: string;
  filterKey: string;
  options: string[];
  selected: string[];
  onChange: (key: string, values: string[]) => void;
}

const MultiSelectFilter = ({ label, filterKey, options, selected, onChange }: MultiSelectFilterProps) => {
  const [search, setSearch] = useState("");
  const filtered = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));
  const hasSelection = selected.length > 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={hasSelection ? "default" : "outline"}
          size="sm"
          className={`h-8 gap-1.5 text-xs ${hasSelection ? "bg-primary/10 text-primary border-primary/30 hover:bg-primary/20" : ""}`}
          data-testid={`filter-trigger-${filterKey}`}
        >
          <Filter className="h-3 w-3" />
          {label}
          {hasSelection && (
            <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px] rounded-full">
              {selected.length}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0" align="start">
        <div className="p-2 border-b">
          <div className="flex items-center gap-2 px-2 py-1 rounded-md bg-muted/50">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              className="flex-1 text-sm bg-transparent border-none outline-none placeholder:text-muted-foreground"
              placeholder={`Search ${label.toLowerCase()}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              data-testid={`filter-search-${filterKey}`}
            />
          </div>
        </div>
        <div className="max-h-[240px] overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-sm text-muted-foreground">No matches</div>
          ) : (
            filtered.map(option => {
              const isSelected = selected.includes(option);
              return (
                <button
                  key={option}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded-sm hover:bg-muted/80 text-left ${isSelected ? "bg-primary/5" : ""}`}
                  onClick={() => {
                    const next = isSelected
                      ? selected.filter(s => s !== option)
                      : [...selected, option];
                    onChange(filterKey, next);
                  }}
                  data-testid={`filter-option-${filterKey}-${option}`}
                >
                  <div className={`h-4 w-4 rounded-sm border flex items-center justify-center ${isSelected ? "bg-primary border-primary" : "border-muted-foreground/30"}`}>
                    {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
                  </div>
                  <span className="truncate">{option}</span>
                </button>
              );
            })
          )}
        </div>
        {hasSelection && (
          <div className="p-2 border-t">
            <Button
              variant="ghost"
              size="sm"
              className="w-full h-7 text-xs"
              onClick={() => onChange(filterKey, [])}
              data-testid={`filter-clear-${filterKey}`}
            >
              Clear selection
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

interface FilterCustomizerProps {
  allColumns: { key: string; label: string }[];
  visibleFilters: string[];
  onToggle: (key: string) => void;
}

const FilterCustomizer = ({ allColumns, visibleFilters, onToggle }: FilterCustomizerProps) => {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" data-testid="button-customize-filters">
          <Settings2 className="h-3 w-3" />
          Customize
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="end">
        <div className="p-3 border-b">
          <h4 className="text-sm font-medium">Visible Filters</h4>
          <p className="text-xs text-muted-foreground mt-0.5">Choose which filters appear on the forecast page</p>
        </div>
        <div className="max-h-[320px] overflow-y-auto p-2">
          {allColumns.map(col => {
            const isVisible = visibleFilters.includes(col.key);
            return (
              <button
                key={col.key}
                className="w-full flex items-center gap-2.5 px-2 py-2 text-sm rounded-sm hover:bg-muted/80 text-left"
                onClick={() => onToggle(col.key)}
                data-testid={`customize-filter-${col.key}`}
              >
                <div className={`h-4 w-4 rounded-sm border flex items-center justify-center ${isVisible ? "bg-primary border-primary" : "border-muted-foreground/30"}`}>
                  {isVisible && <Check className="h-3 w-3 text-primary-foreground" />}
                </div>
                <span>{col.label}</span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};

type SortField = "name" | "ownerName" | "quota" | "closedWonBooked" | "cwp" | "committed" | "probable" | "upside" | "discovery" | "totalPipeline" | "mathForecast" | "variance";
type SortDir = "asc" | "desc";

function buildTree(items: any[]): any[] {
  const map: Record<string, any> = {};
  items.forEach(item => { map[item.territoryId] = { ...item, children: [] }; });
  const roots: any[] = [];
  items.forEach(item => {
    if (item.parentTerritoryId && map[item.parentTerritoryId]) {
      map[item.parentTerritoryId].children.push(map[item.territoryId]);
    } else {
      roots.push(map[item.territoryId]);
    }
  });
  return roots;
}

function sortItems(items: any[], field: SortField, dir: SortDir, manualForecasts: Record<string, number>): any[] {
  return [...items].sort((a, b) => {
    let aVal: any, bVal: any;
    if (field === "variance") {
      const aManual = manualForecasts[a.territoryId ?? a.opportunityId] ?? a.mathForecast ?? a.amount ?? 0;
      const aMath = a.mathForecast ?? a.amount ?? 0;
      aVal = aManual - aMath;
      const bManual = manualForecasts[b.territoryId ?? b.opportunityId] ?? b.mathForecast ?? b.amount ?? 0;
      const bMath = b.mathForecast ?? b.amount ?? 0;
      bVal = bManual - bMath;
    } else if (field === "name" || field === "ownerName") {
      aVal = (a[field] || "").toLowerCase();
      bVal = (b[field] || "").toLowerCase();
    } else {
      aVal = a[field] ?? 0;
      bVal = b[field] ?? 0;
    }
    if (aVal < bVal) return dir === "asc" ? -1 : 1;
    if (aVal > bVal) return dir === "asc" ? 1 : -1;
    return 0;
  });
}

const forecastCategoryColors: Record<string, string> = {
  "Closed": "bg-emerald-100 text-emerald-800",
  "Commit": "bg-blue-100 text-blue-800",
  "Best Case": "bg-violet-100 text-violet-800",
  "Probable": "bg-violet-100 text-violet-800",
  "Pipeline": "bg-amber-100 text-amber-800",
  "Upside": "bg-amber-100 text-amber-800",
  "Discovery": "bg-cyan-100 text-cyan-800",
  "Omitted": "bg-gray-100 text-gray-600",
};

interface OpportunityRowsProps {
  territoryId: string;
  level: number;
  sortField: SortField;
  sortDir: SortDir;
  selectedQuarter?: string;
  filterParams?: string;
}

const OpportunityRows = ({ territoryId, level, sortField, sortDir, selectedQuarter, filterParams }: OpportunityRowsProps) => {
  const params = new URLSearchParams();
  if (selectedQuarter) params.set("quarter", selectedQuarter);
  if (filterParams) {
    const fp = new URLSearchParams(filterParams);
    fp.forEach((v, k) => params.set(k, v));
  }
  const qs = params.toString();
  const queryUrl = `/api/forecast/territories/${territoryId}/opportunities${qs ? `?${qs}` : ""}`;
  const { data: opportunities = [], isLoading } = useQuery<any[]>({
    queryKey: [queryUrl],
  });

  const isClosedStage = (o: any) => (o.stage && o.stage.toLowerCase().includes("closed")) || o.forecastCategory === "Closed";
  const isClosedWonStage = (o: any) => o.stage === "Closed Won Booked" || o.stage === "Closed Won Pending";

  const getOppSortVal = useCallback((o: any, field: SortField): any => {
    switch (field) {
      case "name": return (o.name || "").toLowerCase();
      case "ownerName": return (o.ownerName || "").toLowerCase();
      case "quota": return o.forecastCategory || "";
      case "closedWonBooked": return (o.stage === "Closed Won Booked" || (!isClosedWonStage(o) && o.forecastCategory === "Closed")) ? o.amount : 0;
      case "cwp": return o.stage === "Closed Won Pending" ? o.amount : 0;
      case "committed": return !isClosedStage(o) && o.forecastCategory === "Commit" ? o.amount : 0;
      case "probable": return !isClosedStage(o) && (o.forecastCategory === "Best Case" || o.forecastCategory === "Probable") ? o.amount : 0;
      case "upside": return !isClosedStage(o) && (o.forecastCategory === "Upside" || o.forecastCategory === "Pipeline") ? o.amount : 0;
      case "discovery": return !isClosedStage(o) && o.forecastCategory === "Discovery" ? o.amount : 0;
      case "totalPipeline": {
        if (isClosedStage(o)) return 0;
        const cat = o.forecastCategory;
        return (cat === "Commit" || cat === "Best Case" || cat === "Probable" || cat === "Upside" || cat === "Pipeline" || cat === "Discovery") ? o.amount : 0;
      }
      case "mathForecast": {
        if (isClosedStage(o)) return o.amount;
        const cat = o.forecastCategory;
        return (cat === "Commit" || cat === "Best Case" || cat === "Probable") ? o.amount : 0;
      }
      case "variance": return o.amount ?? 0;
      default: return o.amount ?? 0;
    }
  }, []);

  const sorted = useMemo(() => {
    return [...opportunities].sort((a, b) => {
      const aVal = getOppSortVal(a, sortField);
      const bVal = getOppSortVal(b, sortField);
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [opportunities, sortField, sortDir, getOppSortVal]);

  if (isLoading) {
    return (
      <TableRow>
        <TableCell colSpan={12}>
          <div style={{ paddingLeft: `${(level + 1) * 1.5}rem` }} className="flex items-center gap-2 py-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">Loading opportunities...</span>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  if (sorted.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={12}>
          <div style={{ paddingLeft: `${(level + 1) * 1.5}rem` }} className="py-2 text-sm text-muted-foreground italic">
            No opportunities in this territory
          </div>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <>
      {sorted.map((opp) => {
        const cwbAmt = (opp.stage === "Closed Won Booked" || (!isClosedWonStage(opp) && opp.forecastCategory === "Closed")) ? opp.amount : 0;
        const cwpAmt = opp.stage === "Closed Won Pending" ? opp.amount : 0;
        const closedWon = cwbAmt + cwpAmt;
        const commit = !isClosedStage(opp) && opp.forecastCategory === "Commit" ? opp.amount : 0;
        const probable = !isClosedStage(opp) && (opp.forecastCategory === "Best Case" || opp.forecastCategory === "Probable") ? opp.amount : 0;
        const upsideAmt = !isClosedStage(opp) && (opp.forecastCategory === "Upside" || opp.forecastCategory === "Pipeline") ? opp.amount : 0;
        const discoveryAmt = !isClosedStage(opp) && opp.forecastCategory === "Discovery" ? opp.amount : 0;
        const totalPipeline = commit + probable + upsideAmt + discoveryAmt;
        const mathForecast = closedWon + commit + probable;

        return (
          <TableRow 
            key={opp.id} 
            className="bg-accent/30 hover:bg-accent/50 text-sm"
            data-testid={`row-opp-${opp.id}`}
          >
            <TableCell>
              <div style={{ paddingLeft: `${(level + 1) * 1.5}rem` }} className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                <a 
                  href={`/app/deal/${opp.id}`}
                  className="text-primary hover:underline truncate max-w-[180px]"
                  data-testid={`link-opp-${opp.id}`}
                >
                  {opp.name}
                </a>
              </div>
            </TableCell>
            <TableCell className="text-right text-xs text-muted-foreground">
              <Badge variant="outline" className={`text-[10px] ${forecastCategoryColors[opp.forecastCategory] || "bg-gray-100 text-gray-600"}`}>
                {opp.forecastCategory || "N/A"}
              </Badge>
            </TableCell>
            <TableCell className="text-right text-xs text-muted-foreground">-</TableCell>
            <TableCell className="text-right font-medium text-primary">
              {formatCurrency(mathForecast)}
            </TableCell>
            <TableCell className="text-right font-medium text-emerald-600">
              {cwbAmt !== 0 ? formatCurrency(cwbAmt) : "-"}
            </TableCell>
            <TableCell className="text-right font-medium text-emerald-500">
              {cwpAmt !== 0 ? formatCurrency(cwpAmt) : "-"}
            </TableCell>
            <TableCell className="text-right">
              {commit !== 0 ? formatCurrency(commit) : "-"}
            </TableCell>
            <TableCell className="text-right">
              {probable !== 0 ? formatCurrency(probable) : "-"}
            </TableCell>
            <TableCell className="text-right">
              {upsideAmt !== 0 ? formatCurrency(upsideAmt) : "-"}
            </TableCell>
            <TableCell className="text-right">
              {discoveryAmt !== 0 ? formatCurrency(discoveryAmt) : "-"}
            </TableCell>
            <TableCell className="text-right font-medium">
              {totalPipeline !== 0 ? formatCurrency(totalPipeline) : "-"}
            </TableCell>
            <TableCell className="text-right text-xs text-muted-foreground">-</TableCell>
          </TableRow>
        );
      })}
    </>
  );
};

const AccountOpportunityRows = ({ accountId, level, sortField, sortDir, selectedQuarter, filterParams }: { accountId: string; level: number; sortField: SortField; sortDir: SortDir; selectedQuarter?: string; filterParams?: string }) => {
  const params = new URLSearchParams();
  if (selectedQuarter) params.set("quarter", selectedQuarter);
  if (filterParams) {
    const fp = new URLSearchParams(filterParams);
    fp.forEach((v, k) => params.set(k, v));
  }
  const qs = params.toString();
  const queryUrl = `/api/forecast/account-view/${encodeURIComponent(accountId)}/opportunities${qs ? `?${qs}` : ""}`;
  const { data: opportunities = [], isLoading } = useQuery<any[]>({
    queryKey: [queryUrl],
  });

  const isClosedStage2 = (o: any) => (o.stage && o.stage.toLowerCase().includes("closed")) || o.forecastCategory === "Closed";
  const isClosedWonStage2 = (o: any) => o.stage === "Closed Won Booked" || o.stage === "Closed Won Pending";

  const getOppSortVal = useCallback((o: any, field: SortField): any => {
    switch (field) {
      case "name": return (o.name || "").toLowerCase();
      case "ownerName": return (o.ownerName || "").toLowerCase();
      case "quota": return o.forecastCategory || "";
      case "closedWonBooked": return (o.stage === "Closed Won Booked" || (!isClosedWonStage2(o) && o.forecastCategory === "Closed")) ? o.amount : 0;
      case "cwp": return o.stage === "Closed Won Pending" ? o.amount : 0;
      case "committed": return !isClosedStage2(o) && o.forecastCategory === "Commit" ? o.amount : 0;
      case "probable": return !isClosedStage2(o) && (o.forecastCategory === "Best Case" || o.forecastCategory === "Probable") ? o.amount : 0;
      case "upside": return !isClosedStage2(o) && (o.forecastCategory === "Upside" || o.forecastCategory === "Pipeline") ? o.amount : 0;
      case "discovery": return !isClosedStage2(o) && o.forecastCategory === "Discovery" ? o.amount : 0;
      case "totalPipeline": {
        if (isClosedStage2(o)) return 0;
        const cat = o.forecastCategory;
        return (cat === "Commit" || cat === "Best Case" || cat === "Probable" || cat === "Upside" || cat === "Pipeline" || cat === "Discovery") ? o.amount : 0;
      }
      case "mathForecast": {
        if (isClosedStage2(o)) return o.amount;
        const cat = o.forecastCategory;
        return (cat === "Commit" || cat === "Best Case" || cat === "Probable") ? o.amount : 0;
      }
      case "variance": return o.amount ?? 0;
      default: return o.amount ?? 0;
    }
  }, []);

  const sorted = useMemo(() => {
    return [...opportunities].sort((a, b) => {
      const aVal = getOppSortVal(a, sortField);
      const bVal = getOppSortVal(b, sortField);
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [opportunities, sortField, sortDir, getOppSortVal]);

  if (isLoading) {
    return (
      <TableRow>
        <TableCell colSpan={12}>
          <div style={{ paddingLeft: `${(level + 1) * 1.5}rem` }} className="flex items-center gap-2 py-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">Loading opportunities...</span>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  if (sorted.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={12}>
          <div style={{ paddingLeft: `${(level + 1) * 1.5}rem` }} className="py-2 text-sm text-muted-foreground italic">
            No opportunities for this account
          </div>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <>
      {sorted.map((opp) => {
        const cwbAmt = (opp.stage === "Closed Won Booked" || (!isClosedWonStage2(opp) && opp.forecastCategory === "Closed")) ? opp.amount : 0;
        const cwpAmt = opp.stage === "Closed Won Pending" ? opp.amount : 0;
        const closedWon = cwbAmt + cwpAmt;
        const commit = !isClosedStage2(opp) && opp.forecastCategory === "Commit" ? opp.amount : 0;
        const probable = !isClosedStage2(opp) && (opp.forecastCategory === "Best Case" || opp.forecastCategory === "Probable") ? opp.amount : 0;
        const upsideAmt = !isClosedStage2(opp) && (opp.forecastCategory === "Upside" || opp.forecastCategory === "Pipeline") ? opp.amount : 0;
        const discoveryAmt = !isClosedStage2(opp) && opp.forecastCategory === "Discovery" ? opp.amount : 0;
        const totalPipeline = commit + probable + upsideAmt + discoveryAmt;
        const mathForecast = closedWon + commit + probable;

        return (
          <TableRow 
            key={opp.id} 
            className="bg-accent/30 hover:bg-accent/50 text-sm"
            data-testid={`row-opp-${opp.id}`}
          >
            <TableCell>
              <div style={{ paddingLeft: `${(level + 1) * 1.5}rem` }} className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                <a 
                  href={`/app/deal/${opp.id}`}
                  className="text-primary hover:underline truncate max-w-[180px]"
                  data-testid={`link-opp-${opp.id}`}
                >
                  {opp.name}
                </a>
              </div>
            </TableCell>
            <TableCell className="text-right text-xs text-muted-foreground">
              <Badge variant="outline" className={`text-[10px] ${forecastCategoryColors[opp.forecastCategory] || "bg-gray-100 text-gray-600"}`}>
                {opp.forecastCategory || "N/A"}
              </Badge>
            </TableCell>
            <TableCell className="text-right text-xs text-muted-foreground">-</TableCell>
            <TableCell className="text-right font-medium text-primary">
              {formatCurrency(mathForecast)}
            </TableCell>
            <TableCell className="text-right font-medium text-emerald-600">
              {cwbAmt !== 0 ? formatCurrency(cwbAmt) : "-"}
            </TableCell>
            <TableCell className="text-right font-medium text-emerald-500">
              {cwpAmt !== 0 ? formatCurrency(cwpAmt) : "-"}
            </TableCell>
            <TableCell className="text-right">
              {commit !== 0 ? formatCurrency(commit) : "-"}
            </TableCell>
            <TableCell className="text-right">
              {probable !== 0 ? formatCurrency(probable) : "-"}
            </TableCell>
            <TableCell className="text-right">
              {upsideAmt !== 0 ? formatCurrency(upsideAmt) : "-"}
            </TableCell>
            <TableCell className="text-right">
              {discoveryAmt !== 0 ? formatCurrency(discoveryAmt) : "-"}
            </TableCell>
            <TableCell className="text-right font-medium">
              {totalPipeline !== 0 ? formatCurrency(totalPipeline) : "-"}
            </TableCell>
            <TableCell className="text-right text-xs text-muted-foreground">-</TableCell>
          </TableRow>
        );
      })}
    </>
  );
};

const formatCallValue = (val: number) => {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(val));
};

function collectChildCalls(item: any, manualForecasts: Record<string, number>): number {
  if (!item.children || item.children.length === 0) {
    return manualForecasts[item.territoryId] ?? item.mathForecast;
  }
  return item.children.reduce((sum: number, child: any) => sum + collectChildCalls(child, manualForecasts), 0);
}

interface ForecastRowProps {
  item: any;
  level?: number;
  manualForecasts: Record<string, number>;
  onManualForecastChange: (id: string, value: number) => void;
  onBlurSave: (id: string) => void;
  sortField: SortField;
  sortDir: SortDir;
  selectedQuarter?: string;
  filterParams?: string;
  collapseKey: number;
  viewMode?: "opportunity" | "account";
}

const ForecastRow = ({ item, level = 0, manualForecasts, onManualForecastChange, onBlurSave, sortField, sortDir, selectedQuarter, filterParams, collapseKey, viewMode = "opportunity" }: ForecastRowProps) => {
  const [isOpen, setIsOpen] = useState(level < 1);
  const [showOpps, setShowOpps] = useState(false);
  const [isEditingCall, setIsEditingCall] = useState(false);
  const [editCallValue, setEditCallValue] = useState("");
  const hasChildren = item.children && item.children.length > 0;
  const isLeaf = !hasChildren;
  const paddingLeft = `${level * 1.5}rem`;

  useEffect(() => {
    setIsOpen(false);
    setShowOpps(false);
  }, [collapseKey]);

  const manualValue = manualForecasts[item.territoryId] ?? item.mathForecast;
  const variance = manualValue - item.mathForecast;

  const childCallTotal = useMemo(() => {
    if (!hasChildren) return 0;
    return item.children.reduce((sum: number, child: any) => sum + collectChildCalls(child, manualForecasts), 0);
  }, [item.children, hasChildren, manualForecasts]);

  const sortedChildren = useMemo(() => {
    if (!hasChildren) return [];
    return sortItems(item.children, sortField, sortDir, manualForecasts);
  }, [item.children, hasChildren, sortField, sortDir, manualForecasts]);

  const handleStartEdit = () => {
    setIsEditingCall(true);
    setEditCallValue(String(Math.round(manualValue)));
  };

  const handleFinishEdit = () => {
    const val = parseFloat(editCallValue.replace(/[^0-9.-]+/g, ""));
    if (!isNaN(val)) {
      onManualForecastChange(item.territoryId, val);
      onBlurSave(item.territoryId);
    }
    setIsEditingCall(false);
  };

  return (
    <>
      <TableRow 
        className={`group cursor-pointer ${level === 0 ? "bg-muted/10 font-semibold border-t-2 border-border" : ""}`}
        data-testid={`row-territory-${item.territoryId}`}
        onClick={() => {
          if (hasChildren) setIsOpen(!isOpen);
          else setShowOpps(!showOpps);
        }}
      >
        <TableCell className="w-[220px]">
          <div style={{ paddingLeft }} className="flex items-center gap-2">
            {hasChildren ? (
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6 p-0" 
                onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
                data-testid={`button-expand-${item.territoryId}`}
              >
                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </Button>
            ) : (
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6 p-0" 
                onClick={(e) => { e.stopPropagation(); setShowOpps(!showOpps); }}
                data-testid={`button-drilldown-${item.territoryId}`}
              >
                {showOpps ? <ChevronDown className="h-4 w-4 text-primary" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              </Button>
            )}
            <div className="flex items-center gap-2">
              {isLeaf && viewMode === "account" && item.accountIdLong ? (
                <Building2 className="h-4 w-4 text-primary/70" />
              ) : isLeaf ? (
                <div className="size-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                  {item.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                </div>
              ) : viewMode === "account" && level === 0 ? (
                <Globe className="h-4 w-4 text-muted-foreground" />
              ) : (
                <Users className="h-4 w-4 text-muted-foreground" />
              )}
              <span className={level === 0 ? "text-base" : "text-sm"}>{item.name}</span>
              {viewMode === "account" && item.accountIdLong && item.oppCount != null && (
                <span className="inline-flex items-center rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground" data-testid={`text-opp-count-${item.territoryId}`}>
                  {item.oppCount} opp{item.oppCount !== 1 ? "s" : ""}
                </span>
              )}
            </div>
          </div>
        </TableCell>

        <TableCell className="text-right font-medium" data-testid={`text-quota-${item.territoryId}`}>
          {formatCurrency(item.quota)}
        </TableCell>

        <TableCell className="text-right p-2" onClick={(e) => e.stopPropagation()}>
          {isEditingCall ? (
            <Input 
              className="h-8 w-32 ml-auto text-right font-medium"
              data-testid={`input-forecast-${item.territoryId}`}
              value={editCallValue}
              onChange={(e) => setEditCallValue(e.target.value)}
              onBlur={handleFinishEdit}
              onKeyDown={(e) => { if (e.key === "Enter") handleFinishEdit(); }}
              autoFocus
            />
          ) : (
            <div
              className="h-8 w-32 ml-auto text-right font-medium flex items-center justify-end px-3 rounded-md border border-transparent hover:border-border cursor-text tabular-nums"
              data-testid={`input-forecast-${item.territoryId}`}
              onClick={handleStartEdit}
            >
              {formatCallValue(manualValue)}
            </div>
          )}
        </TableCell>

        <TableCell className="text-right font-bold text-primary" data-testid={`text-forecast-${item.territoryId}`}>
          {formatCurrency(item.mathForecast)}
        </TableCell>

        <TableCell className="text-right font-medium text-emerald-600" data-testid={`text-closedwonbooked-${item.territoryId}`}>
          {formatCurrency(item.closedWonBooked ?? 0)}
        </TableCell>

        <TableCell className="text-right font-medium text-emerald-500" data-testid={`text-cwp-${item.territoryId}`}>
          {formatCurrency(item.cwp ?? 0)}
        </TableCell>

        <TableCell className="text-right" data-testid={`text-committed-${item.territoryId}`}>
          {formatCurrency(item.committed)}
        </TableCell>

        <TableCell className="text-right" data-testid={`text-probable-${item.territoryId}`}>
          {formatCurrency(item.probable)}
        </TableCell>

        <TableCell className="text-right" data-testid={`text-upside-${item.territoryId}`}>
          {formatCurrency(item.upside)}
        </TableCell>

        <TableCell className="text-right" data-testid={`text-discovery-${item.territoryId}`}>
          {formatCurrency(item.discovery ?? 0)}
        </TableCell>

        <TableCell className="text-right font-semibold" data-testid={`text-pipeline-${item.territoryId}`}>
          {formatCurrency(item.totalPipeline)}
        </TableCell>

        <TableCell className={`text-right font-medium ${variance >= 0 ? "text-emerald-600" : "text-destructive"}`} data-testid={`text-variance-${item.territoryId}`}>
          {variance > 0 ? "+" : ""}{formatCurrency(variance)}
        </TableCell>
      </TableRow>
      
      {hasChildren && isOpen && sortedChildren.map((child: any) => (
        <ForecastRow 
          key={child.territoryId} 
          item={child} 
          level={level + 1} 
          manualForecasts={manualForecasts}
          onManualForecastChange={onManualForecastChange}
          onBlurSave={onBlurSave}
          sortField={sortField}
          sortDir={sortDir}
          selectedQuarter={selectedQuarter}
          filterParams={filterParams}
          collapseKey={collapseKey}
          viewMode={viewMode}
        />
      ))}

      {hasChildren && isOpen && (
        <TableRow className="bg-muted/30 border-t border-dashed border-border">
          <TableCell className="w-[220px]">
            <div style={{ paddingLeft: `${(level + 1) * 1.5}rem` }} className="flex items-center gap-2 text-xs text-muted-foreground italic">
              <span>Roll-up of calls below</span>
            </div>
          </TableCell>
          <TableCell></TableCell>
          <TableCell className="text-right p-2">
            <div className="h-8 w-32 ml-auto text-right font-medium flex items-center justify-end px-3 text-xs text-muted-foreground tabular-nums">
              {formatCallValue(childCallTotal)}
            </div>
          </TableCell>
          <TableCell colSpan={9}></TableCell>
        </TableRow>
      )}

      {isLeaf && showOpps && viewMode === "account" && item.accountIdLong ? (
        <AccountOpportunityRows
          accountId={item.accountIdLong}
          level={level}
          sortField={sortField}
          sortDir={sortDir}
          selectedQuarter={selectedQuarter}
          filterParams={filterParams}
        />
      ) : isLeaf && showOpps && (
        <OpportunityRows 
          territoryId={item.territoryId} 
          level={level} 
          sortField={sortField}
          sortDir={sortDir}
          selectedQuarter={selectedQuarter}
          filterParams={filterParams}
        />
      )}
    </>
  );
};

interface SortableHeaderProps {
  field: SortField;
  label: string;
  currentSort: SortField;
  currentDir: SortDir;
  onSort: (field: SortField) => void;
  className?: string;
}

const SortableHeader = ({ field, label, currentSort, currentDir, onSort, className = "" }: SortableHeaderProps) => {
  const isActive = currentSort === field;
  return (
    <TableHead 
      className={`text-right cursor-pointer select-none hover:bg-muted/80 transition-colors ${className}`}
      onClick={() => onSort(field)}
      data-testid={`sort-${field}`}
    >
      <div className={`flex items-center gap-1 ${field === "name" ? "justify-start" : "justify-end"}`}>
        <span>{label}</span>
        {isActive ? (
          currentDir === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/50" />
        )}
      </div>
    </TableHead>
  );
};

interface FinanceCategoryRowProps {
  node: any;
  level?: number;
  collapseKey: number;
  compact?: boolean;
  onCellClick?: (node: any, column: string) => void;
  selectedNodeId?: string;
}

const FinanceCategoryRow = ({ node, level = 0, collapseKey, compact = false, onCellClick, selectedNodeId }: FinanceCategoryRowProps) => {
  const [expanded, setExpanded] = useState(false);
  const isAccount = !!node.accountIdLong;
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = selectedNodeId === node.territoryId;

  useEffect(() => {
    setExpanded(false);
  }, [collapseKey]);

  const handleExpandClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setExpanded(!expanded);
  };

  const handleNameClick = () => {
    if (hasChildren) setExpanded(!expanded);
  };

  const clickableCell = (value: number, column: string, extraClass: string = "") => (
    <TableCell
      className={`text-right ${compact ? "text-[11px] py-1" : "text-sm"} ${extraClass}`}
      onClick={() => onCellClick?.(node, column)}
    >
      <span className="cursor-pointer hover:underline hover:text-primary transition-colors tabular-nums">
        {formatCurrency(value)}
      </span>
    </TableCell>
  );

  return (
    <>
      <TableRow
        className={`hover:bg-muted/30 ${level === 0 ? "font-semibold bg-muted/20" : ""} ${isSelected ? "bg-primary/10 hover:bg-primary/15" : ""}`}
      >
        <TableCell style={{ paddingLeft: `${6 + level * 14}px` }} className={compact ? "py-1 cursor-pointer max-w-[180px]" : "cursor-pointer"} onClick={handleNameClick}>
          <div className="flex items-center gap-1">
            {hasChildren && (
              <Button
                variant="ghost"
                size="sm"
                className="h-4 w-4 p-0 shrink-0"
                onClick={handleExpandClick}
              >
                {expanded ? <ChevronDown className="h-2.5 w-2.5 text-primary" /> : <ChevronRight className="h-2.5 w-2.5 text-muted-foreground" />}
              </Button>
            )}
            {!hasChildren && <div className="w-4 shrink-0" />}
            {isAccount ? (
              <Building2 className="h-3 w-3 text-primary/70 shrink-0" />
            ) : level === 0 ? (
              <Globe className="h-3 w-3 text-muted-foreground shrink-0" />
            ) : (
              <Users className="h-3 w-3 text-muted-foreground shrink-0" />
            )}
            <span className={`truncate ${compact ? "text-[11px]" : "text-sm"} ${level === 0 ? "font-semibold" : ""}`}>{node.name}</span>
            {isAccount && node.oppCount != null && (
              <span className="inline-flex items-center rounded-full bg-muted px-1 py-0 text-[9px] font-medium text-muted-foreground shrink-0">
                {node.oppCount}
              </span>
            )}
          </div>
        </TableCell>
        {clickableCell(node.closed ?? 0, "closed")}
        {clickableCell(node.commit ?? 0, "commit")}
        {clickableCell(node.probable ?? 0, "probable")}
        {clickableCell(node.totalForecast ?? 0, "total", `font-semibold ${(node.totalForecast ?? 0) >= 0 ? "text-emerald-600" : "text-rose-600"}`)}
        <TableCell className={`text-right ${compact ? "text-[11px] py-1" : "text-sm"} text-muted-foreground tabular-nums`}>
          —
        </TableCell>
        <TableCell className={`text-right ${compact ? "text-[11px] py-1" : "text-sm"} text-muted-foreground tabular-nums`}>
          —
        </TableCell>
      </TableRow>
      {expanded && hasChildren && node.children.map((child: any) => (
        <FinanceCategoryRow key={child.territoryId} node={child} level={level + 1} collapseKey={collapseKey} compact={compact} onCellClick={onCellClick} selectedNodeId={selectedNodeId} />
      ))}
    </>
  );
};

const FinanceAccountOpportunities = ({ accountName, quarter, filterQueryString }: { accountName: string; quarter: string; filterQueryString: string }) => {
  const params = new URLSearchParams();
  if (quarter) params.set("quarter", quarter);
  if (filterQueryString) {
    const fp = new URLSearchParams(filterQueryString);
    fp.forEach((v, k) => params.set(k, v));
  }
  const qs = params.toString();
  const queryUrl = `/api/forecast/account-view/${encodeURIComponent(accountName)}/opportunities${qs ? `?${qs}` : ""}`;
  const { data: opportunities = [], isLoading } = useQuery<any[]>({ queryKey: [queryUrl] });

  if (isLoading) {
    return (
      <TableRow>
        <TableCell colSpan={6} className="py-2 px-2">
          <div className="flex items-center gap-2 pl-6 text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span className="text-xs">Loading opportunities...</span>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  if (opportunities.length === 0) {
    return (
      <TableRow>
        <TableCell colSpan={6} className="py-1.5 px-2 pl-8 text-xs text-muted-foreground italic">
          No opportunities
        </TableCell>
      </TableRow>
    );
  }

  return (
    <>
      {opportunities.map((opp: any) => (
        <TableRow key={opp.id} className="bg-accent/20 hover:bg-accent/40">
          <TableCell className="py-1 px-2" colSpan={2}>
            <div className="flex items-center gap-1.5 pl-6">
              <FileText className="h-3 w-3 text-muted-foreground shrink-0" />
              <a href={`/app/deal/${opp.id}`} className="text-[10px] text-primary hover:underline truncate max-w-[160px]" data-testid={`link-finance-opp-${opp.id}`}>
                {opp.name}
              </a>
            </div>
          </TableCell>
          <TableCell className="py-1 px-2 text-[10px] text-right tabular-nums">{formatCurrency(opp.amount ?? 0)}</TableCell>
          <TableCell className="py-1 px-2">
            <Badge variant="outline" className="text-[8px] px-1 py-0">{opp.forecastCategory || "—"}</Badge>
          </TableCell>
          <TableCell className="py-1 px-2 text-[10px] text-muted-foreground truncate">{opp.stage || "—"}</TableCell>
          <TableCell className="py-1 px-2 text-[10px] text-muted-foreground text-right tabular-nums">
            {opp.closeDate ? new Date(opp.closeDate).toLocaleDateString() : "—"}
          </TableCell>
        </TableRow>
      ))}
    </>
  );
};

const FINANCE_CATEGORIES = [
  { key: "large_deals", label: "Large Deals", icon: TrendingUp, color: "text-emerald-600", bgColor: "bg-emerald-50", borderColor: "border-emerald-200" },
  { key: "flow_deals", label: "Flow Deals", icon: Coins, color: "text-blue-600", bgColor: "bg-blue-50", borderColor: "border-blue-200" },
  { key: "large_dsc", label: "Large DSC", icon: TrendingDown, color: "text-rose-600", bgColor: "bg-rose-50", borderColor: "border-rose-200" },
  { key: "small_dsc", label: "Small DSC", icon: DollarSign, color: "text-amber-600", bgColor: "bg-amber-50", borderColor: "border-amber-200" },
];

function collectFinanceAccounts(node: any, path: { geo: string; area: string; region: string } = { geo: "", area: "", region: "" }): any[] {
  const isGeo = node.territoryId?.includes("-geo-");
  const isArea = node.territoryId?.includes("-area-");
  const isRegion = node.territoryId?.includes("-region-");
  const isAccount = !!node.accountIdLong;

  const currentPath = { ...path };
  if (isGeo) currentPath.geo = node.name;
  else if (isArea) currentPath.area = node.name;
  else if (isRegion) currentPath.region = node.name;

  if (isAccount) {
    return [{
      ...node,
      geo: node.geo || currentPath.geo,
      area: node.area || currentPath.area,
      region: node.region || currentPath.region,
    }];
  }

  if (node.children && node.children.length > 0) {
    return node.children.flatMap((child: any) => collectFinanceAccounts(child, currentPath));
  }

  return [];
}

function buildFinanceTree(nodes: any[]): any[] {
  const map = new Map<string, any>();
  const roots: any[] = [];

  for (const n of nodes) {
    map.set(n.territoryId, { ...n, children: [] });
  }

  for (const n of nodes) {
    const node = map.get(n.territoryId)!;
    if (n.parentTerritoryId && map.has(n.parentTerritoryId)) {
      map.get(n.parentTerritoryId)!.children.push(node);
    } else if (!n.parentTerritoryId) {
      roots.push(node);
    }
  }

  return roots;
}

export default function Forecast() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<"opportunity" | "account_sales" | "account_finance">("opportunity");
  const [dealThreshold, setDealThreshold] = useState(100000);
  const [dscThreshold, setDscThreshold] = useState(100000);
  const [financeGroupBy, setFinanceGroupBy] = useState<"parent" | "account">("parent");
  const [selectedFinanceNode, setSelectedFinanceNode] = useState<{ categoryKey: string; node: any; column: string } | null>(null);
  const [expandedFinanceAccounts, setExpandedFinanceAccounts] = useState<Record<string, boolean>>({});

  const { data: tenant } = useQuery<any>({
    queryKey: ["/api/tenant"],
  });

  const { data: filterOptionsData } = useQuery<{ columns: { key: string; label: string }[]; options: Record<string, string[]> }>({
    queryKey: ["/api/forecast/filter-options"],
  });

  const allFilterColumns = filterOptionsData?.columns || [];
  const filterOptions = filterOptionsData?.options || {};

  const [visibleFilters, setVisibleFilters] = useState<string[]>(loadVisibleFilters);
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({});

  const handleToggleVisibleFilter = useCallback((key: string) => {
    setVisibleFilters(prev => {
      const next = prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key];
      saveVisibleFilters(next);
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
  }, []);

  const activeFilterCount = Object.values(activeFilters).reduce((sum, v) => sum + v.length, 0);

  const filterQueryString = useMemo(() => {
    const params = new URLSearchParams();
    for (const [key, values] of Object.entries(activeFilters)) {
      if (values.length > 0) {
        params.set(`filter_${key}`, values.join(","));
      }
    }
    return params.toString();
  }, [activeFilters]);

  const fiscalYearStart = tenant?.fiscalYearStart || "jan";

  const quarters = useMemo(() => generateFiscalQuarters(fiscalYearStart), [fiscalYearStart]);
  const defaultQuarter = useMemo(() => quarters.find(q => q.isCurrent)?.value || quarters[0]?.value || "", [quarters]);

  const [selectedQuarter, setSelectedQuarter] = useState<string>("");
  const [collapseKey, setCollapseKey] = useState(0);

  useEffect(() => {
    if (defaultQuarter && !selectedQuarter) {
      setSelectedQuarter(defaultQuarter);
    }
  }, [defaultQuarter, selectedQuarter]);

  const activeQuarter = selectedQuarter || defaultQuarter;

  const territoriesUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (activeQuarter) params.set("quarter", activeQuarter);
    if (filterQueryString) {
      const fp = new URLSearchParams(filterQueryString);
      fp.forEach((v, k) => params.set(k, v));
    }
    const qs = params.toString();
    return `/api/forecast/territories${qs ? `?${qs}` : ""}`;
  }, [activeQuarter, filterQueryString]);

  const accountViewUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (activeQuarter) params.set("quarter", activeQuarter);
    if (filterQueryString) {
      const fp = new URLSearchParams(filterQueryString);
      fp.forEach((v, k) => params.set(k, v));
    }
    const qs = params.toString();
    return `/api/forecast/account-view${qs ? `?${qs}` : ""}`;
  }, [activeQuarter, filterQueryString]);

  const { data: flatTerritories = [], isLoading: territoriesLoading } = useQuery<any[]>({
    queryKey: [territoriesUrl],
    enabled: !!activeQuarter && viewMode === "opportunity",
    staleTime: 30000,
  });

  const { data: flatAccountView = [], isLoading: accountViewLoading } = useQuery<any[]>({
    queryKey: [accountViewUrl],
    enabled: !!activeQuarter && viewMode === "account_sales",
  });

  const financeModelUrl = useMemo(() => {
    if (!activeQuarter) return "";
    const params = new URLSearchParams();
    params.set("quarter", activeQuarter);
    params.set("dealThreshold", dealThreshold.toString());
    params.set("dscThreshold", dscThreshold.toString());
    params.set("groupBy", financeGroupBy);
    if (filterQueryString) {
      const fp = new URLSearchParams(filterQueryString);
      fp.forEach((v, k) => params.set(k, v));
    }
    return `/api/forecast/finance-model-view?${params.toString()}`;
  }, [activeQuarter, filterQueryString, dealThreshold, dscThreshold, financeGroupBy]);

  const { data: financeModelData, isLoading: financeModelLoading } = useQuery<Record<string, { totalForecast: number; accountCount: number; nodes: any[] }>>({
    queryKey: [financeModelUrl],
    enabled: !!activeQuarter && viewMode === "account_finance",
  });

  const { data: forecastEntriesData = [], isLoading: entriesLoading } = useQuery<any[]>({
    queryKey: [`/api/forecast/entries?quarter=${encodeURIComponent(activeQuarter)}`],
    enabled: !!activeQuarter,
  });

  const [sortField, setSortField] = useState<SortField>("closedWonBooked");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const handleSort = useCallback((field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  }, [sortField]);

  const activeData = viewMode === "account_sales" ? flatAccountView : flatTerritories;
  const forecastTree = useMemo(() => buildTree(activeData), [activeData]);

  const serverForecasts: Record<string, number> = {};
  forecastEntriesData.forEach((e: any) => {
    serverForecasts[e.territoryId] = e.manualForecast;
  });

  const [manualForecasts, setManualForecasts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (forecastEntriesData.length > 0) {
      const forecasts: Record<string, number> = {};
      forecastEntriesData.forEach((e: any) => {
        forecasts[e.territoryId] = e.manualForecast;
      });
      setManualForecasts(forecasts);
    }
  }, [forecastEntriesData]);

  const saveForecast = useMutation({
    mutationFn: (data: { territoryId: string; manualForecast: number }) =>
      apiRequest("POST", "/api/forecast/entries", { ...data, quarter: activeQuarter }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [`/api/forecast/entries?quarter=${encodeURIComponent(activeQuarter)}`] }),
  });

  const handleManualForecastChange = (id: string, value: number) => {
    setManualForecasts(prev => ({ ...prev, [id]: value }));
  };

  const handleBlurSave = useCallback((territoryId: string) => {
    const value = manualForecasts[territoryId];
    if (value !== undefined && value !== serverForecasts[territoryId]) {
      saveForecast.mutate({ territoryId, manualForecast: value });
    }
  }, [manualForecasts, serverForecasts, saveForecast]);

  const handleSubmitAll = () => {
    Object.entries(manualForecasts).forEach(([territoryId, manualForecast]) => {
      if (manualForecast !== serverForecasts[territoryId]) {
        saveForecast.mutate({ territoryId, manualForecast });
      }
    });
  };

  const handleReset = () => {
    const forecasts: Record<string, number> = {};
    forecastEntriesData.forEach((e: any) => {
      forecasts[e.territoryId] = e.manualForecast;
    });
    setManualForecasts(forecasts);
  };

  const sortedRoots = useMemo(() => {
    return sortItems(forecastTree, sortField, sortDir, manualForecasts);
  }, [forecastTree, sortField, sortDir, manualForecasts]);

  const isLoading = (viewMode === "opportunity" ? territoriesLoading : viewMode === "account_finance" ? financeModelLoading : accountViewLoading) || entriesLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-forecast">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight" data-testid="text-forecast-title">Forecast Rollup</h1>
            <p className="text-muted-foreground">
              {viewMode === "opportunity" 
                ? "Territory view with pipeline breakdown" 
                : viewMode === "account_finance"
                ? "Finance model — Large Deals, Flow, Large DSC, Small DSC"
                : "Account view — Geo \u2192 Area \u2192 Region \u2192 Account drill-down"}
            </p>
          </div>
          <div className="flex items-center rounded-lg border bg-muted/50 p-0.5" data-testid="toggle-view-mode">
            <Button
              variant={viewMode === "opportunity" ? "default" : "ghost"}
              size="sm"
              className="h-7 gap-1.5 text-xs rounded-md"
              onClick={() => { setViewMode("opportunity"); setCollapseKey(k => k + 1); setSelectedFinanceNode(null); }}
              data-testid="button-opportunity-view"
            >
              <LayoutList className="h-3.5 w-3.5" />
              Opportunity
            </Button>
            <Button
              variant={viewMode === "account_sales" ? "default" : "ghost"}
              size="sm"
              className="h-7 gap-1.5 text-xs rounded-md"
              onClick={() => { setViewMode("account_sales"); setCollapseKey(k => k + 1); setSelectedFinanceNode(null); }}
              data-testid="button-account-view"
            >
              <Building2 className="h-3.5 w-3.5" />
              Account Sales
            </Button>
            <Button
              variant={viewMode === "account_finance" ? "default" : "ghost"}
              size="sm"
              className="h-7 gap-1.5 text-xs rounded-md"
              onClick={() => { setViewMode("account_finance"); setCollapseKey(k => k + 1); setSelectedFinanceNode(null); }}
              data-testid="button-finance-view"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Finance Model
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <Select value={activeQuarter} onValueChange={setSelectedQuarter} data-testid="select-quarter">
              <SelectTrigger className="w-[220px] h-9" data-testid="select-quarter-trigger">
                <SelectValue placeholder="Select quarter" />
              </SelectTrigger>
              <SelectContent>
                {quarters.map(q => (
                  <SelectItem key={q.value} value={q.value} data-testid={`select-quarter-${q.value}`}>
                    <span className="flex items-center gap-2">
                      {q.label}
                      {q.isCurrent && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Current</Badge>}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setCollapseKey(k => k + 1)} data-testid="button-collapse-all">
            <ChevronsDownUp className="mr-2 h-4 w-4" />
            Collapse All
          </Button>
          <Button variant="outline" onClick={handleReset} data-testid="button-reset">
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset
          </Button>
          <Button variant="outline" data-testid="button-export">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={handleSubmitAll} disabled={saveForecast.isPending} data-testid="button-submit-forecast">
            {saveForecast.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Submit Forecast
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap" data-testid="filter-bar">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mr-1">
          <Filter className="h-3.5 w-3.5" />
          <span className="font-medium">Filters</span>
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="h-4 px-1.5 text-[10px] rounded-full">{activeFilterCount}</Badge>
          )}
        </div>
        {visibleFilters.map(key => {
          const col = allFilterColumns.find(c => c.key === key);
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
            data-testid="button-clear-all-filters"
          >
            <X className="h-3 w-3 mr-1" />
            Clear all
          </Button>
        )}
      </div>

      {viewMode === "account_finance" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-4 p-3 rounded-lg border bg-muted/30">
            <div className="flex items-center gap-1 border rounded-md p-0.5 bg-background">
              <Button
                variant={financeGroupBy === "parent" ? "default" : "ghost"}
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => { setFinanceGroupBy("parent"); setSelectedFinanceNode(null); }}
                data-testid="btn-finance-group-parent"
              >
                Parent Account
              </Button>
              <Button
                variant={financeGroupBy === "account" ? "default" : "ghost"}
                size="sm"
                className="h-7 text-xs px-2.5"
                onClick={() => { setFinanceGroupBy("account"); setSelectedFinanceNode(null); }}
                data-testid="btn-finance-group-account"
              >
                Account
              </Button>
            </div>
            <div className="h-5 w-px bg-border" />
            <span className="text-sm font-medium text-muted-foreground">Thresholds:</span>
            <div className="flex items-center gap-2">
              <label className="text-xs text-muted-foreground">Deals</label>
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground">$</span>
                <CommaInput
                  value={dealThreshold}
                  onChange={setDealThreshold}
                  className="w-28 h-8 text-sm"
                  data-testid="input-deal-threshold"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-muted-foreground">DSC</label>
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground">$</span>
                <CommaInput
                  value={dscThreshold}
                  onChange={setDscThreshold}
                  className="w-28 h-8 text-sm"
                  data-testid="input-dsc-threshold"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="flex-[2] min-w-0 space-y-3">
              {FINANCE_CATEGORIES.map(cat => {
                const catData = financeModelData?.[cat.key];
                const tree = catData ? buildFinanceTree(catData.nodes) : [];
                const Icon = cat.icon;
                const isSelected = selectedFinanceNode?.categoryKey === cat.key;
                return (
                  <div key={cat.key} className={`rounded-lg border ${isSelected ? "ring-2 ring-primary " : ""}${cat.borderColor} overflow-hidden`} data-testid={`finance-category-${cat.key}`}>
                    <div className={`flex items-center justify-between px-4 py-2.5 ${cat.bgColor}`}>
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 ${cat.color}`} />
                        <span className="font-semibold text-sm">{cat.label}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="secondary" className="text-xs">
                          {catData?.accountCount ?? 0}
                        </Badge>
                        <span className={`font-bold text-sm ${cat.color}`}>
                          {formatCurrency(catData?.totalForecast ?? 0)}
                        </span>
                      </div>
                    </div>
                    <div className="max-h-[220px] overflow-y-auto">
                      {tree.length === 0 ? (
                        <div className="text-center py-4 text-xs text-muted-foreground">
                          No accounts
                        </div>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/30 text-[10px]">
                              <TableHead className="text-left py-1 px-0.5">Name</TableHead>
                              <TableHead className="text-right w-[55px] py-1 px-0.5">Closed</TableHead>
                              <TableHead className="text-right w-[55px] py-1 px-0.5">Commit</TableHead>
                              <TableHead className="text-right w-[55px] py-1 px-0.5">Probable</TableHead>
                              <TableHead className="text-right w-[60px] py-1 px-0.5 font-semibold">Total</TableHead>
                              <TableHead className="text-right w-[55px] py-1 px-0.5">Lin %</TableHead>
                              <TableHead className="text-right w-[60px] py-1 px-0.5">Fin Fcst</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {tree.map((node: any) => (
                              <FinanceCategoryRow
                                key={node.territoryId}
                                node={node}
                                collapseKey={collapseKey}
                                compact
                                onCellClick={(n: any, col: string) => setSelectedFinanceNode({ categoryKey: cat.key, node: n, column: col })}
                                selectedNodeId={selectedFinanceNode?.node?.territoryId}
                              />
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex-[3] min-w-0">
              {selectedFinanceNode ? (() => {
                const colLabel: Record<string, string> = { closed: "Closed", commit: "Commit", probable: "Probable", total: "Total Forecast" };
                const clickedCol = selectedFinanceNode.column;
                const node = selectedFinanceNode.node;
                const catMeta = FINANCE_CATEGORIES.find(c => c.key === selectedFinanceNode.categoryKey);
                const allAccounts = collectFinanceAccounts(node);
                const accountList = allAccounts.filter((a: any) => {
                  const val = clickedCol === "total" ? (a.totalForecast ?? 0) : (a[clickedCol] ?? 0);
                  return val !== 0;
                });
                const colTotal = accountList.reduce((s: number, a: any) => {
                  if (clickedCol === "total") return s + (a.totalForecast ?? 0);
                  return s + (a[clickedCol] ?? 0);
                }, 0);
                return (
                  <div className="rounded-lg border overflow-hidden sticky top-0">
                    <div className="flex items-center justify-between px-4 py-2.5 bg-muted/40 border-b">
                      <div className="flex items-center gap-2 min-w-0">
                        <Building2 className="h-4 w-4 text-primary shrink-0" />
                        <span className="font-semibold text-sm truncate">{node.name}</span>
                        <Badge variant="outline" className="text-[10px] shrink-0">
                          {colLabel[clickedCol] ?? clickedCol}: {formatCurrency(colTotal)}
                        </Badge>
                        {catMeta && (
                          <Badge variant="secondary" className={`text-[10px] shrink-0 ${catMeta.color}`}>
                            {catMeta.label}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">{accountList.length} account{accountList.length !== 1 ? "s" : ""}</span>
                      </div>
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0" onClick={() => setSelectedFinanceNode(null)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="max-h-[calc(100vh-280px)] overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/30 text-[11px]">
                            <TableHead className="text-left py-1.5 px-2">Account</TableHead>
                            <TableHead className="text-left py-1.5 px-2 w-[80px]">Geo</TableHead>
                            <TableHead className="text-left py-1.5 px-2 w-[80px]">Area</TableHead>
                            <TableHead className="text-left py-1.5 px-2 w-[90px]">Region</TableHead>
                            <TableHead className="text-left py-1.5 px-2 w-[70px]">Category</TableHead>
                            <TableHead className="text-right py-1.5 px-2 w-[90px] font-semibold">{colLabel[clickedCol] ?? "Amount"}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {accountList.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={6} className="text-center py-6 text-sm text-muted-foreground">
                                No accounts found
                              </TableCell>
                            </TableRow>
                          ) : (
                            accountList.map((acct: any, idx: number) => {
                              const amt = clickedCol === "total" ? (acct.totalForecast ?? 0) : (acct[clickedCol] ?? 0);
                              const parts: string[] = [];
                              if ((acct.closed ?? 0) !== 0) parts.push("Closed");
                              if ((acct.commit ?? 0) !== 0) parts.push("Commit");
                              if ((acct.probable ?? 0) !== 0) parts.push("Best Case");
                              const fcTag = parts.length > 0 ? parts.join(", ") : "—";
                              const acctKey = acct.name || acct.territoryId || String(idx);
                              const isExpanded = expandedFinanceAccounts[acctKey] ?? false;
                              return (
                                <React.Fragment key={acct.territoryId || idx}>
                                  <TableRow
                                    className="hover:bg-muted/30 cursor-pointer"
                                    onClick={() => setExpandedFinanceAccounts(prev => ({ ...prev, [acctKey]: !prev[acctKey] }))}
                                    data-testid={`row-finance-acct-${idx}`}
                                  >
                                    <TableCell className="py-1.5 px-2">
                                      <div className="flex items-center gap-1.5">
                                        {isExpanded ? (
                                          <ChevronDown className="h-3 w-3 text-primary shrink-0" />
                                        ) : (
                                          <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                                        )}
                                        <Building2 className="h-3 w-3 text-primary/60 shrink-0" />
                                        <span className="text-xs truncate">{acct.name}</span>
                                        {acct.oppCount != null && (
                                          <span className="text-[9px] text-muted-foreground shrink-0">({acct.oppCount})</span>
                                        )}
                                      </div>
                                    </TableCell>
                                    <TableCell className="py-1.5 px-2 text-xs text-muted-foreground truncate">{acct.geo || "—"}</TableCell>
                                    <TableCell className="py-1.5 px-2 text-xs text-muted-foreground truncate">{acct.area || "—"}</TableCell>
                                    <TableCell className="py-1.5 px-2 text-xs text-muted-foreground truncate">{acct.region || "—"}</TableCell>
                                    <TableCell className="py-1.5 px-2">
                                      <Badge variant="outline" className="text-[9px] px-1 py-0">{fcTag}</Badge>
                                    </TableCell>
                                    <TableCell className={`py-1.5 px-2 text-right text-xs font-medium tabular-nums ${amt >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                      {formatCurrency(amt)}
                                    </TableCell>
                                  </TableRow>
                                  {isExpanded && (
                                    <FinanceAccountOpportunities
                                      accountName={acct.name}
                                      quarter={activeQuarter}
                                      filterQueryString={filterQueryString}
                                    />
                                  )}
                                </React.Fragment>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                );
              })() : (
                <div className="rounded-lg border border-dashed flex items-center justify-center h-[400px] text-muted-foreground">
                  <div className="text-center">
                    <Building2 className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm font-medium">Click a number to see details</p>
                    <p className="text-xs mt-1">Click any value in the left panels to view its breakdown</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-border bg-card shadow-sm overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50 text-xs uppercase tracking-wider">
                <SortableHeader field="name" label="Territory" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[220px] text-left" />
                <SortableHeader field="quota" label="Quota" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <TableHead className="text-right text-primary w-[140px]">My Call</TableHead>
                <SortableHeader field="mathForecast" label="Math Forecast" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="font-bold text-primary" />
                <SortableHeader field="closedWonBooked" label="Closed Won" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="text-emerald-700" />
                <SortableHeader field="cwp" label="CWP" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="text-emerald-600" />
                <SortableHeader field="committed" label="Commit" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader field="probable" label="Probable" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader field="upside" label="Upside" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader field="discovery" label="Discovery" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader field="totalPipeline" label="Total Open Pipeline" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="font-semibold" />
                <SortableHeader field="variance" label="Variance" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedRoots.map((item) => (
                <ForecastRow 
                  key={item.territoryId} 
                  item={item} 
                  manualForecasts={manualForecasts}
                  onManualForecastChange={handleManualForecastChange}
                  onBlurSave={handleBlurSave}
                  sortField={sortField}
                  sortDir={sortDir}
                  selectedQuarter={activeQuarter}
                  filterParams={filterQueryString}
                  collapseKey={collapseKey}
                  viewMode={viewMode === "account_sales" ? "account" : "opportunity"}
                />
              ))}
              {sortedRoots.length > 0 && (() => {
                const totals = sortedRoots.reduce((acc, item) => ({
                  quota: acc.quota + (item.quota ?? 0),
                  closedWonBooked: acc.closedWonBooked + (item.closedWonBooked ?? 0),
                  cwp: acc.cwp + (item.cwp ?? 0),
                  committed: acc.committed + (item.committed ?? 0),
                  probable: acc.probable + (item.probable ?? 0),
                  upside: acc.upside + (item.upside ?? 0),
                  discovery: acc.discovery + (item.discovery ?? 0),
                  totalPipeline: acc.totalPipeline + (item.totalPipeline ?? 0),
                  mathForecast: acc.mathForecast + (item.mathForecast ?? 0),
                }), { quota: 0, closedWonBooked: 0, cwp: 0, committed: 0, probable: 0, upside: 0, discovery: 0, totalPipeline: 0, mathForecast: 0 });
                const totalMyCall = sortedRoots.reduce((sum, item) => sum + collectChildCalls(item, manualForecasts), 0);
                const totalVariance = totalMyCall - totals.mathForecast;
                return (
                  <TableRow className="bg-muted/60 border-t-2 border-border font-bold text-sm" data-testid="row-grand-total">
                    <TableCell className="w-[220px]">
                      <div className="flex items-center gap-2 pl-2">
                        <DollarSign className="h-4 w-4 text-primary" />
                        <span className="text-base">Grand Total</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.quota)}</TableCell>
                    <TableCell className="text-right">{formatCallValue(totalMyCall)}</TableCell>
                    <TableCell className="text-right text-primary">{formatCurrency(totals.mathForecast)}</TableCell>
                    <TableCell className="text-right text-emerald-600">{formatCurrency(totals.closedWonBooked)}</TableCell>
                    <TableCell className="text-right text-emerald-500">{formatCurrency(totals.cwp)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.committed)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.probable)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.upside)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.discovery)}</TableCell>
                    <TableCell className="text-right font-semibold">{formatCurrency(totals.totalPipeline)}</TableCell>
                    <TableCell className={`text-right ${totalVariance >= 0 ? "text-emerald-600" : "text-destructive"}`}>
                      {totalVariance > 0 ? "+" : ""}{formatCurrency(totalVariance)}
                    </TableCell>
                  </TableRow>
                );
              })()}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { formatCurrency, getCurrentQuarterValue, generateFiscalQuarters, MONTH_ABBR_TO_NUM } from "@shared/constants";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { 
  ChevronRight, 
  ChevronDown, 
  Users, 
  Download,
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
  ExternalLink,
} from "lucide-react";
import { useLocation } from "wouter";
import { NearTabsSlot, MidSlot, ActionsSlot } from "./ForecastModule";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";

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

function MathForecastTooltip({ closedWon, committed, probable, total, children }: {
  closedWon: number;
  committed: number;
  probable: number;
  total: number;
  children: React.ReactNode;
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-help border-b border-dashed border-primary/40">{children}</span>
        </TooltipTrigger>
        <TooltipContent side="top" className="bg-slate-900 text-white px-4 py-3 text-xs font-mono max-w-[260px]">
          <div className="space-y-1">
            <div className="flex justify-between gap-6">
              <span className="text-emerald-400">Closed Won</span>
              <span>{formatCurrency(closedWon)}</span>
            </div>
            <div className="flex justify-between gap-6">
              <span className="text-blue-400">Committed</span>
              <span>{formatCurrency(committed)}</span>
            </div>
            <div className="flex justify-between gap-6">
              <span className="text-amber-400">Probable</span>
              <span>{formatCurrency(probable)}</span>
            </div>
            <div className="border-t border-slate-600 my-1" />
            <div className="flex justify-between gap-6 font-bold">
              <span className="text-primary-foreground">Math Forecast</span>
              <span>{formatCurrency(total)}</span>
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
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

import { MultiSelectFilter, FilterCustomizer } from "@/components/ForecastFilters";

type SortField = "name" | "ownerName" | "quota" | "closedWonBooked" | "cwp" | "committed" | "probable" | "upside" | "discovery" | "totalPipeline" | "mathForecast" | "pipeCoverage";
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
    if (field === "pipeCoverage") {
      const aCall = manualForecasts[a.territoryId ?? a.opportunityId] ?? a.mathForecast ?? a.amount ?? 0;
      const aDenom = aCall - (a.closedWonBooked ?? 0) - (a.cwp ?? 0);
      aVal = aDenom > 0 ? (a.totalPipeline ?? 0) / aDenom : 0;
      const bCall = manualForecasts[b.territoryId ?? b.opportunityId] ?? b.mathForecast ?? b.amount ?? 0;
      const bDenom = bCall - (b.closedWonBooked ?? 0) - (b.cwp ?? 0);
      bVal = bDenom > 0 ? (b.totalPipeline ?? 0) / bDenom : 0;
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
  if (selectedQuarter && selectedQuarter !== "ALL") params.set("quarter", selectedQuarter);
  if (filterParams) {
    const fp = new URLSearchParams(filterParams);
    fp.forEach((v, k) => params.set(k, v));
  }
  const qs = params.toString();
  const queryUrl = `/api/forecast/territories/${territoryId}/opportunities${qs ? `?${qs}` : ""}`;
  const { data: opportunities = [], isLoading } = useQuery<any[]>({
    queryKey: [queryUrl],
  });

  const getOppSortVal = useCallback((o: any, field: SortField): any => {
    const cat = o.forecastCategory;
    switch (field) {
      case "name": return (o.name || "").toLowerCase();
      case "ownerName": return (o.ownerName || "").toLowerCase();
      case "quota": return cat || "";
      case "closedWonBooked": return (cat === "Closed" && o.stage !== "Closed Won Pending") || (o.stage === "Closed Won Booked" && !cat) ? o.amount : 0;
      case "cwp": return cat === "Closed" && o.stage === "Closed Won Pending" ? o.amount : 0;
      case "committed": return cat === "Commit" ? o.amount : 0;
      case "probable": return (cat === "Best Case" || cat === "Probable") ? o.amount : 0;
      case "upside": return (cat === "Upside" || cat === "Pipeline") ? o.amount : 0;
      case "discovery": return cat === "Discovery" ? o.amount : 0;
      case "totalPipeline": return (cat === "Commit" || cat === "Best Case" || cat === "Probable" || cat === "Upside" || cat === "Pipeline" || cat === "Discovery") ? o.amount : 0;
      case "mathForecast": return (cat === "Closed" || cat === "Commit" || cat === "Best Case" || cat === "Probable" || (!cat && (o.stage === "Closed Won Booked" || o.stage === "Closed Won Pending"))) ? o.amount : 0;
      case "pipeCoverage": return o.amount ?? 0;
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
        const cat = opp.forecastCategory;
        const cwbAmt = (cat === "Closed" && opp.stage !== "Closed Won Pending") || (opp.stage === "Closed Won Booked" && !cat) ? opp.amount : 0;
        const cwpAmt = cat === "Closed" && opp.stage === "Closed Won Pending" ? opp.amount : 0;
        const closedWon = cwbAmt + cwpAmt;
        const commit = cat === "Commit" ? opp.amount : 0;
        const probable = (cat === "Best Case" || cat === "Probable") ? opp.amount : 0;
        const upsideAmt = (cat === "Upside" || cat === "Pipeline") ? opp.amount : 0;
        const discoveryAmt = cat === "Discovery" ? opp.amount : 0;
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
              <MathForecastTooltip closedWon={closedWon} committed={commit} probable={probable} total={mathForecast}>
                {formatCurrency(mathForecast)}
              </MathForecastTooltip>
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
  if (selectedQuarter && selectedQuarter !== "ALL") params.set("quarter", selectedQuarter);
  if (filterParams) {
    const fp = new URLSearchParams(filterParams);
    fp.forEach((v, k) => params.set(k, v));
  }
  const qs = params.toString();
  const queryUrl = `/api/forecast/account-view/${encodeURIComponent(accountId)}/opportunities${qs ? `?${qs}` : ""}`;
  const { data: opportunities = [], isLoading } = useQuery<any[]>({
    queryKey: [queryUrl],
  });

  const getOppSortVal2 = useCallback((o: any, field: SortField): any => {
    const cat = o.forecastCategory;
    switch (field) {
      case "name": return (o.name || "").toLowerCase();
      case "ownerName": return (o.ownerName || "").toLowerCase();
      case "quota": return cat || "";
      case "closedWonBooked": return (cat === "Closed" && o.stage !== "Closed Won Pending") || (o.stage === "Closed Won Booked" && !cat) ? o.amount : 0;
      case "cwp": return cat === "Closed" && o.stage === "Closed Won Pending" ? o.amount : 0;
      case "committed": return cat === "Commit" ? o.amount : 0;
      case "probable": return (cat === "Best Case" || cat === "Probable") ? o.amount : 0;
      case "upside": return (cat === "Upside" || cat === "Pipeline") ? o.amount : 0;
      case "discovery": return cat === "Discovery" ? o.amount : 0;
      case "totalPipeline": return (cat === "Commit" || cat === "Best Case" || cat === "Probable" || cat === "Upside" || cat === "Pipeline" || cat === "Discovery") ? o.amount : 0;
      case "mathForecast": return (cat === "Closed" || cat === "Commit" || cat === "Best Case" || cat === "Probable" || (!cat && (o.stage === "Closed Won Booked" || o.stage === "Closed Won Pending"))) ? o.amount : 0;
      case "pipeCoverage": return o.amount ?? 0;
      default: return o.amount ?? 0;
    }
  }, []);

  const sorted = useMemo(() => {
    return [...opportunities].sort((a, b) => {
      const aVal = getOppSortVal2(a, sortField);
      const bVal = getOppSortVal2(b, sortField);
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [opportunities, sortField, sortDir, getOppSortVal2]);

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
        const cat = opp.forecastCategory;
        const cwbAmt = (cat === "Closed" && opp.stage !== "Closed Won Pending") || (opp.stage === "Closed Won Booked" && !cat) ? opp.amount : 0;
        const cwpAmt = cat === "Closed" && opp.stage === "Closed Won Pending" ? opp.amount : 0;
        const closedWon = cwbAmt + cwpAmt;
        const commit = cat === "Commit" ? opp.amount : 0;
        const probable = (cat === "Best Case" || cat === "Probable") ? opp.amount : 0;
        const upsideAmt = (cat === "Upside" || cat === "Pipeline") ? opp.amount : 0;
        const discoveryAmt = cat === "Discovery" ? opp.amount : 0;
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
              <MathForecastTooltip closedWon={closedWon} committed={commit} probable={probable} total={mathForecast}>
                {formatCurrency(mathForecast)}
              </MathForecastTooltip>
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
  const [, setLocation] = useLocation();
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
  const displayCallValue = viewMode === "account" ? item.mathForecast : manualValue;
  const pipeCoverageDenom = displayCallValue - (item.closedWonBooked ?? 0) - (item.cwp ?? 0);
  const pipeCoverage = pipeCoverageDenom > 0 ? (item.totalPipeline ?? 0) / pipeCoverageDenom : null;

  const childCallTotal = useMemo(() => {
    if (!hasChildren) return 0;
    return item.children.reduce((sum: number, child: any) => sum + collectChildCalls(child, manualForecasts), 0);
  }, [item.children, hasChildren, manualForecasts]);

  const directChildrenCallTotal = useMemo(() => {
    if (!hasChildren) return 0;
    return item.children.reduce((sum: number, child: any) => {
      return sum + (manualForecasts[child.territoryId] ?? child.mathForecast);
    }, 0);
  }, [item.children, hasChildren, manualForecasts]);

  const sortedChildren = useMemo(() => {
    if (!hasChildren) return [];
    return sortItems(item.children, sortField, sortDir, manualForecasts);
  }, [item.children, hasChildren, sortField, sortDir, manualForecasts]);

  const handleStartEdit = () => {};
  const handleFinishEdit = () => {};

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
              {(item.territoryId || "").startsWith("owner-") || (item.territoryId || "").startsWith("acctview-owner-") ? (
                <div className="size-6 rounded-full bg-indigo-100 flex items-center justify-center text-[10px] font-bold text-indigo-700">
                  {item.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                </div>
              ) : isLeaf && viewMode === "account" && item.accountIdLong ? (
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
              {item.ownerName && !(item.territoryId || "").startsWith("owner-") && !(item.territoryId || "").startsWith("acctview-owner-") && (
                <span className="text-xs text-muted-foreground font-normal ml-1">({item.ownerName})</span>
              )}
              {hasChildren && viewMode !== "account" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    const tid = item.territoryId || "";
                    const params = new URLSearchParams();
                    if (tid.startsWith("geo-")) {
                      params.set("geo", item.name);
                    } else if (tid.startsWith("area-")) {
                      params.set("area", item.name);
                    } else if (tid.startsWith("region-")) {
                      params.set("region", item.name);
                    }
                    const qs = params.toString();
                    setLocation(`/app/forecast/builder${qs ? `?${qs}` : ""}`);
                  }}
                  title="Open Forecast Builder"
                  data-testid={`button-builder-${item.territoryId}`}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              )}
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

        <TableCell className="text-right p-2">
          <div className="flex flex-col items-end">
            <div
              className="h-8 w-32 ml-auto text-right font-medium flex items-center justify-end px-3 tabular-nums"
              data-testid={`text-mycall-${item.territoryId}`}
            >
              {formatCallValue(displayCallValue)}
            </div>
            {hasChildren && viewMode !== "account" && (
              <div className="text-[10px] text-muted-foreground tabular-nums pr-3 mt-0.5" data-testid={`text-child-calls-${item.territoryId}`}>
                {formatCallValue(directChildrenCallTotal)}
              </div>
            )}
          </div>
        </TableCell>

        <TableCell className="text-right font-medium" data-testid={`text-attainment-${item.territoryId}`}>
          {(() => {
            const q = item.quota ?? 0;
            const pct = q === 0 ? 1000 : (displayCallValue / q) * 100;
            return `${Math.round(pct)}%`;
          })()}
        </TableCell>

        <TableCell className="text-right font-bold text-primary" data-testid={`text-forecast-${item.territoryId}`}>
          <MathForecastTooltip closedWon={(item.closedWonBooked ?? 0) + (item.cwp ?? 0)} committed={item.committed} probable={item.probable} total={item.mathForecast}>
            {formatCurrency(item.mathForecast)}
          </MathForecastTooltip>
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

        <TableCell className="text-right font-medium" data-testid={`text-pipe-coverage-${item.territoryId}`}>
          {pipeCoverage !== null ? `${pipeCoverage.toFixed(1)}x` : "—"}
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

      {hasChildren && isOpen && viewMode !== "account" && (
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
          <TableCell colSpan={10}></TableCell>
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
        {clickableCell(node.closedWonBooked ?? 0, "closedWonBooked")}
        {clickableCell(node.cwp ?? 0, "cwp")}
        {clickableCell(node.closed ?? 0, "closed")}
        {clickableCell(node.commit ?? 0, "commit")}
        {clickableCell(node.probable ?? 0, "probable")}
        {clickableCell(node.totalForecast ?? 0, "total", `font-semibold ${(node.totalForecast ?? 0) >= 0 ? "text-emerald-600" : "text-rose-600"}`)}
      </TableRow>
      {expanded && hasChildren && node.children.map((child: any) => (
        <FinanceCategoryRow key={child.territoryId} node={child} level={level + 1} collapseKey={collapseKey} compact={compact} onCellClick={onCellClick} selectedNodeId={selectedNodeId} />
      ))}
    </>
  );
};

const FinanceAccountOpportunities = ({ accountName, quarter, filterQueryString }: { accountName: string; quarter: string; filterQueryString: string }) => {
  const params = new URLSearchParams();
  if (quarter && quarter !== "ALL") params.set("quarter", quarter);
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
  { key: "large_deals", label: "Large Deals", icon: TrendingUp, color: "text-emerald-600 dark:text-emerald-400", bgColor: "bg-emerald-50 dark:bg-emerald-950/60", borderColor: "border-emerald-200 dark:border-emerald-800" },
  { key: "flow_deals", label: "Flow Deals", icon: Coins, color: "text-blue-600 dark:text-blue-400", bgColor: "bg-blue-50 dark:bg-blue-950/60", borderColor: "border-blue-200 dark:border-blue-800" },
  { key: "large_dsc", label: "Large DSC", icon: TrendingDown, color: "text-rose-600 dark:text-rose-400", bgColor: "bg-rose-50 dark:bg-rose-950/60", borderColor: "border-rose-200 dark:border-rose-800" },
  { key: "small_dsc", label: "Small DSC", icon: DollarSign, color: "text-amber-600 dark:text-amber-400", bgColor: "bg-amber-50 dark:bg-amber-950/60", borderColor: "border-amber-200 dark:border-amber-800" },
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

  const { data: filterOptionsData } = useQuery<{ columns: { key: string; label: string }[]; options: Record<string, string[]>; scopeLevel?: string }>({
    queryKey: ["/api/forecast/filter-options"],
  });

  const scopeLevel = filterOptionsData?.scopeLevel || "global";

  const allFilterColumns = useMemo(() => {
    const cols = filterOptionsData?.columns || [];
    const hiddenByScope: Record<string, string[]> = {
      area: ["territoryUltimateGeo"],
      region: ["territoryUltimateGeo", "territoryArea"],
      territory: ["territoryUltimateGeo", "territoryArea", "territoryRegion"],
    };
    const hidden = hiddenByScope[scopeLevel] || [];
    return cols.filter(c => !hidden.includes(c.key));
  }, [filterOptionsData, scopeLevel]);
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
  const [quarterSetFromTenant, setQuarterSetFromTenant] = useState(false);
  const [collapseKey, setCollapseKey] = useState(0);

  useEffect(() => {
    if (tenant && defaultQuarter && !quarterSetFromTenant) {
      setSelectedQuarter(defaultQuarter);
      setQuarterSetFromTenant(true);
    }
  }, [tenant, defaultQuarter, quarterSetFromTenant]);

  const activeQuarter = selectedQuarter || defaultQuarter;
  const isAllPeriods = activeQuarter === "ALL";

  const territoriesUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (activeQuarter && !isAllPeriods) params.set("quarter", activeQuarter);
    if (filterQueryString) {
      const fp = new URLSearchParams(filterQueryString);
      fp.forEach((v, k) => params.set(k, v));
    }
    const qs = params.toString();
    return `/api/forecast/territories${qs ? `?${qs}` : ""}`;
  }, [activeQuarter, isAllPeriods, filterQueryString]);

  const accountViewUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (activeQuarter && !isAllPeriods) params.set("quarter", activeQuarter);
    if (filterQueryString) {
      const fp = new URLSearchParams(filterQueryString);
      fp.forEach((v, k) => params.set(k, v));
    }
    const qs = params.toString();
    return `/api/forecast/account-view${qs ? `?${qs}` : ""}`;
  }, [activeQuarter, isAllPeriods, filterQueryString]);

  const { data: territoriesResponse, isLoading: territoriesLoading } = useQuery<any>({
    queryKey: [territoriesUrl],
    enabled: !!activeQuarter && viewMode === "opportunity",
    staleTime: 30000,
  });
  const flatTerritories: any[] = Array.isArray(territoriesResponse) ? territoriesResponse : (territoriesResponse?.territories || []);

  const { data: flatAccountView = [], isLoading: accountViewLoading } = useQuery<any[]>({
    queryKey: [accountViewUrl],
    enabled: !!activeQuarter && viewMode === "account_sales",
  });

  const financeModelUrl = useMemo(() => {
    if (!activeQuarter) return "";
    const params = new URLSearchParams();
    if (!isAllPeriods) params.set("quarter", activeQuarter);
    params.set("dealThreshold", dealThreshold.toString());
    params.set("dscThreshold", dscThreshold.toString());
    params.set("groupBy", financeGroupBy);
    if (filterQueryString) {
      const fp = new URLSearchParams(filterQueryString);
      fp.forEach((v, k) => params.set(k, v));
    }
    return `/api/forecast/finance-model-view?${params.toString()}`;
  }, [activeQuarter, isAllPeriods, filterQueryString, dealThreshold, dscThreshold, financeGroupBy]);

  const { data: financeModelData, isLoading: financeModelLoading } = useQuery<Record<string, { totalForecast: number; accountCount: number; nodes: any[] }>>({
    queryKey: [financeModelUrl],
    enabled: !!activeQuarter && viewMode === "account_finance",
  });

  const forecastEntriesUrl = isAllPeriods
    ? `/api/forecast/entries`
    : `/api/forecast/entries?quarter=${encodeURIComponent(activeQuarter)}`;
  const { data: forecastEntriesData = [], isLoading: entriesLoading } = useQuery<any[]>({
    queryKey: [forecastEntriesUrl],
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
    <div className="space-y-4">
      <NearTabsSlot>
        <div className="inline-flex items-stretch rounded-lg border border-border/60 overflow-hidden shadow-sm bg-muted/30" data-testid="toggle-view-mode">
          <button
            className={`flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
              viewMode === "opportunity" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
            }`}
            onClick={() => { setViewMode("opportunity"); setCollapseKey(k => k + 1); setSelectedFinanceNode(null); }}
            data-testid="button-opportunity-view"
          >
            <LayoutList className="h-3.5 w-3.5" />
            Opportunity
          </button>
          <button
            className={`flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold tracking-tight transition-all duration-200 cursor-pointer border-l border-border/40 ${
              viewMode === "account_sales" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
            }`}
            onClick={() => { setViewMode("account_sales"); setCollapseKey(k => k + 1); setSelectedFinanceNode(null); }}
            data-testid="button-account-view"
          >
            <Building2 className="h-3.5 w-3.5" />
            Account Sales
          </button>
          <button
            className={`flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold tracking-tight transition-all duration-200 cursor-pointer border-l border-border/40 ${
              viewMode === "account_finance" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
            }`}
            onClick={() => { setViewMode("account_finance"); setCollapseKey(k => k + 1); setSelectedFinanceNode(null); }}
            data-testid="button-finance-view"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Finance Model
          </button>
        </div>
      </NearTabsSlot>
      <ActionsSlot>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" data-testid="button-actions-menu">
              <MoreHorizontal className="h-3.5 w-3.5" />
              Actions
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setCollapseKey(k => k + 1)} data-testid="button-collapse-all">
              <ChevronsDownUp className="h-3.5 w-3.5 mr-2" />
              Collapse All
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem data-testid="button-export">
              <Download className="h-3.5 w-3.5 mr-2" />
              Export
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ActionsSlot>
      <MidSlot>
        <Select value={activeQuarter} onValueChange={setSelectedQuarter} data-testid="select-quarter">
          <SelectTrigger className="w-[200px] h-8 text-xs" data-testid="select-quarter-trigger">
            <Calendar className="h-3 w-3 mr-1 shrink-0" />
            <SelectValue placeholder="Select quarter" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL" data-testid="select-quarter-all">All Time Periods</SelectItem>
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
      </MidSlot>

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
                              <TableHead className="text-right w-[55px] py-1 px-0.5">CWB</TableHead>
                              <TableHead className="text-right w-[55px] py-1 px-0.5">CWP</TableHead>
                              <TableHead className="text-right w-[55px] py-1 px-0.5">Closed</TableHead>
                              <TableHead className="text-right w-[55px] py-1 px-0.5">Commit</TableHead>
                              <TableHead className="text-right w-[55px] py-1 px-0.5">Probable</TableHead>
                              <TableHead className="text-right w-[60px] py-1 px-0.5 font-semibold">Total</TableHead>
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
                const colLabel: Record<string, string> = { closedWonBooked: "CWB", cwp: "CWP", closed: "Closed", commit: "Commit", probable: "Probable", total: "Total Forecast" };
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
                              if ((acct.closedWonBooked ?? 0) !== 0) parts.push("CWB");
                              if ((acct.cwp ?? 0) !== 0) parts.push("CWP");
                              if ((acct.commit ?? 0) !== 0) parts.push("Commit");
                              if ((acct.probable ?? 0) !== 0) parts.push("Probable");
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
                <TableHead className="text-right text-primary w-[140px]" title="Submitted from Forecast Builder">My Call</TableHead>
                <TableHead className="text-right w-[100px]" title="My Call / Quota">Attainment</TableHead>
                <SortableHeader field="mathForecast" label="Math Forecast" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="font-bold text-primary" />
                <SortableHeader field="closedWonBooked" label="Closed Won" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="text-emerald-700" />
                <SortableHeader field="cwp" label="CWP" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="text-emerald-600" />
                <SortableHeader field="committed" label="Commit" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader field="probable" label="Probable" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader field="upside" label="Upside" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader field="discovery" label="Discovery" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
                <SortableHeader field="totalPipeline" label="Total Open Pipeline" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="font-semibold" />
                <SortableHeader field="pipeCoverage" label="Pipe Coverage" currentSort={sortField} currentDir={sortDir} onSort={handleSort} />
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
                const totalMyCall = viewMode === "account_sales"
                  ? totals.mathForecast
                  : sortedRoots.reduce((sum, item) => sum + collectChildCalls(item, manualForecasts), 0);
                const totalPipeCovDenom = totalMyCall - totals.closedWonBooked - totals.cwp;
                const totalPipeCoverage = totalPipeCovDenom > 0 ? totals.totalPipeline / totalPipeCovDenom : null;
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
                    <TableCell className="text-right font-medium">
                      {(() => {
                        const q = totals.quota;
                        const pct = q === 0 ? 1000 : (totalMyCall / q) * 100;
                        return `${Math.round(pct)}%`;
                      })()}
                    </TableCell>
                    <TableCell className="text-right text-primary">
                      <MathForecastTooltip closedWon={totals.closedWonBooked + totals.cwp} committed={totals.committed} probable={totals.probable} total={totals.mathForecast}>
                        {formatCurrency(totals.mathForecast)}
                      </MathForecastTooltip>
                    </TableCell>
                    <TableCell className="text-right text-emerald-600">{formatCurrency(totals.closedWonBooked)}</TableCell>
                    <TableCell className="text-right text-emerald-500">{formatCurrency(totals.cwp)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.committed)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.probable)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.upside)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(totals.discovery)}</TableCell>
                    <TableCell className="text-right font-semibold">{formatCurrency(totals.totalPipeline)}</TableCell>
                    <TableCell className="text-right font-medium">
                      {totalPipeCoverage !== null ? `${totalPipeCoverage.toFixed(1)}x` : "—"}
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

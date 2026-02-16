import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Gem,
  Save,
  Loader2,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  Clock,
  PlayCircle,
  CircleDot,
  Calendar,
  Copy,
  Check,
  Diamond,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Filter,
  Settings2,
  Search,
  X,
  TrendingUp,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface AccountEntry {
  ultimateParentName: string;
  ultimateParentIdLong: string;
  totalArr: number;
  pipelineSum: number;
  territory: string;
  geo: string;
  area: string;
  csm: string;
  actionPlanId: number | null;
  actionPlan: string;
  status: string;
  tier: "ruby" | "emerald" | "topaz" | "large_deals";
  closed?: number;
  commit?: number;
  probable?: number;
  totalForecast?: number;
}

const STATUS_OPTIONS = [
  { value: "not_started", label: "Not Started", icon: Clock, color: "bg-gray-100 text-gray-700 border-gray-200" },
  { value: "in_progress", label: "In Progress", icon: PlayCircle, color: "bg-blue-100 text-blue-700 border-blue-200" },
  { value: "on_track", label: "On Track", icon: CircleDot, color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  { value: "at_risk", label: "At Risk", icon: AlertTriangle, color: "bg-amber-100 text-amber-700 border-amber-200" },
  { value: "completed", label: "Completed", icon: CheckCircle2, color: "bg-green-100 text-green-700 border-green-200" },
];

function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(val);
}

type RubySortField = "ultimateParentName" | "totalArr" | "pipelineSum" | "territory" | "csm" | "status";
type RubySortDir = "asc" | "desc";

const RUBY_FILTER_COLUMNS = [
  { key: "geo", label: "Geo" },
  { key: "area", label: "Area" },
  { key: "territory", label: "Territory" },
  { key: "status", label: "Status" },
  { key: "csm", label: "CSM" },
  { key: "tier", label: "Tier" },
];

const RUBY_STORAGE_KEY_FILTERS = "revpulse_ruby_visible_filters";
const RUBY_DEFAULT_FILTERS = ["territory", "status"];

function loadRubyVisibleFilters(): string[] {
  try {
    const saved = localStorage.getItem(RUBY_STORAGE_KEY_FILTERS);
    if (saved) return JSON.parse(saved);
  } catch {}
  return RUBY_DEFAULT_FILTERS;
}

function saveRubyVisibleFilters(filters: string[]) {
  localStorage.setItem(RUBY_STORAGE_KEY_FILTERS, JSON.stringify(filters));
}

const RubyMultiSelectFilter = ({ label, filterKey, options, selected, onChange }: { label: string; filterKey: string; options: string[]; selected: string[]; onChange: (key: string, values: string[]) => void }) => {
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
          data-testid={`ruby-filter-trigger-${filterKey}`}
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
              data-testid={`ruby-filter-search-${filterKey}`}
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
                  data-testid={`ruby-filter-option-${filterKey}-${option}`}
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
              data-testid={`ruby-filter-clear-${filterKey}`}
            >
              Clear selection
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

const RubyFilterCustomizer = ({ visibleFilters, onToggle }: { visibleFilters: string[]; onToggle: (key: string) => void }) => {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" data-testid="ruby-button-customize-filters">
          <Settings2 className="h-3 w-3" />
          Customize
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="end">
        <div className="p-3 border-b">
          <h4 className="text-sm font-medium">Visible Filters</h4>
          <p className="text-xs text-muted-foreground mt-0.5">Choose which filters to show</p>
        </div>
        <div className="max-h-[320px] overflow-y-auto p-2">
          {RUBY_FILTER_COLUMNS.map(col => {
            const isVisible = visibleFilters.includes(col.key);
            return (
              <button
                key={col.key}
                className="w-full flex items-center gap-2.5 px-2 py-2 text-sm rounded-sm hover:bg-muted/80 text-left"
                onClick={() => onToggle(col.key)}
                data-testid={`ruby-customize-filter-${col.key}`}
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

const RubySortableHeader = ({ field, label, currentSort, currentDir, onSort, className = "" }: { field: RubySortField; label: string; currentSort: RubySortField; currentDir: RubySortDir; onSort: (f: RubySortField) => void; className?: string }) => {
  const isActive = currentSort === field;
  return (
    <TableHead
      className={`cursor-pointer select-none hover:bg-muted/80 transition-colors ${className}`}
      onClick={() => onSort(field)}
      data-testid={`ruby-sort-${field}`}
    >
      <div className={`flex items-center gap-1 ${field === "ultimateParentName" || field === "territory" || field === "csm" || field === "status" ? "justify-start" : "justify-end"}`}>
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

const MONTH_ABBR_TO_NUM: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function generateFiscalQuarters(fiscalYearStart: string, count: number = 8): { value: string; label: string; isCurrent: boolean; start: string; end: string }[] {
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

  const quarters: { value: string; label: string; isCurrent: boolean; start: string; end: string }[] = [];
  const startOffset = -2;
  for (let i = startOffset; i < startOffset + count; i++) {
    const qIndex = currentQ - 1 + i;
    let qNum = ((qIndex % 4) + 4) % 4 + 1;
    const fyOffset = Math.floor(qIndex / 4);
    const fy = currentFY + fyOffset;
    const qStartMonth = fyStartMonth + (qNum - 1) * 3;
    const startYear = qStartMonth >= 12 ? fy : (fyStartMonth === 0 ? fy : fy - 1);
    const actualStartMonth = qStartMonth % 12;
    const startDate = new Date(startYear, actualStartMonth, 1);
    const endDate = new Date(startYear, actualStartMonth + 3, 0);
    const isCurrent = i === 0;
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    quarters.push({
      value: `FY${fy}-Q${qNum}`,
      label: `FY${fy} Q${qNum} (${monthNames[actualStartMonth]} - ${monthNames[endDate.getMonth()]})`,
      isCurrent,
      start: startDate.toISOString().split("T")[0],
      end: endDate.toISOString().split("T")[0],
    });
  }
  return quarters;
}

function CopyableAccountName({ name, accountId }: { name: string; accountId: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(accountId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-default" data-testid={`text-account-name-${accountId}`}>{name}</span>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
          <span className="text-xs font-mono">{accountId}</span>
          <button
            onClick={handleCopy}
            className="p-0.5 rounded hover:bg-muted/50 transition-colors"
            data-testid={`button-copy-account-${accountId}`}
          >
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
          </button>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export default function RubyAccounts() {
  const queryClient = useQueryClient();
  const [editingRow, setEditingRow] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Record<string, { csm: string; actionPlan: string; status: string }>>({});
  const [savingRow, setSavingRow] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"ruby" | "emerald" | "topaz" | "large_deals">("ruby");
  const [groupBy, setGroupBy] = useState<"parent" | "account">("parent");
  const [selectedQuarter, setSelectedQuarter] = useState<string>("all");
  const [sortField, setSortField] = useState<RubySortField>("totalArr");
  const [sortDir, setSortDir] = useState<RubySortDir>("desc");
  const [visibleFilters, setVisibleFilters] = useState<string[]>(loadRubyVisibleFilters);
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({});

  const { data: tenant } = useQuery<any>({
    queryKey: ["/api/tenant"],
  });

  const fiscalYearStart = tenant?.fiscalYearStart || "jan";
  const quarters = useMemo(() => generateFiscalQuarters(fiscalYearStart), [fiscalYearStart]);

  const activeQuarter = selectedQuarter || "all";
  const selectedQ = activeQuarter !== "all" ? quarters.find(q => q.value === activeQuarter) : null;

  const queryKey = selectedQ
    ? ["/api/ruby/accounts", { quarterStart: selectedQ.start, quarterEnd: selectedQ.end, groupBy }]
    : ["/api/ruby/accounts", { groupBy }];

  const { data, isLoading } = useQuery<{ threshold: number; topazThreshold: number; dealThreshold: number; accounts: AccountEntry[]; emeraldAccounts: AccountEntry[]; topazAccounts: AccountEntry[]; largeDealsAccounts: AccountEntry[] }>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("groupBy", groupBy);
      if (selectedQ) {
        params.set("quarterStart", selectedQ.start);
        params.set("quarterEnd", selectedQ.end);
      }
      const res = await fetch(`/api/ruby/accounts?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load accounts");
      return res.json();
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (params: { account: AccountEntry; csm: string; actionPlan: string; status: string }) => {
      await apiRequest("POST", "/api/ruby/action-plans", {
        ultimateParentName: params.account.ultimateParentName,
        ultimateParentIdLong: params.account.ultimateParentIdLong,
        csmName: params.csm,
        actionPlan: params.actionPlan,
        status: params.status,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ruby/accounts"] });
    },
  });

  const handleEdit = (account: AccountEntry) => {
    setEditingRow(account.ultimateParentIdLong);
    setEditValues(prev => ({
      ...prev,
      [account.ultimateParentIdLong]: {
        csm: account.csm,
        actionPlan: account.actionPlan,
        status: account.status,
      },
    }));
  };

  const handleSave = async (account: AccountEntry) => {
    const vals = editValues[account.ultimateParentIdLong];
    if (!vals) return;
    setSavingRow(account.ultimateParentIdLong);
    try {
      await saveMutation.mutateAsync({
        account,
        csm: vals.csm,
        actionPlan: vals.actionPlan,
        status: vals.status,
      });
      setEditingRow(null);
    } finally {
      setSavingRow(null);
    }
  };

  const handleCancel = () => {
    setEditingRow(null);
  };

  const rubyAccounts = data?.accounts ?? [];
  const emeraldAccounts = data?.emeraldAccounts ?? [];
  const topazAccounts = data?.topazAccounts ?? [];
  const largeDealsAccounts = data?.largeDealsAccounts ?? [];
  const threshold = data?.threshold ?? 100000;
  const topazThreshold = data?.topazThreshold ?? 100000;
  const dealThreshold = data?.dealThreshold ?? 100000;

  const allAccounts = useMemo(() => [...rubyAccounts, ...emeraldAccounts, ...topazAccounts, ...largeDealsAccounts], [rubyAccounts, emeraldAccounts, topazAccounts, largeDealsAccounts]);

  const filterOptionValues = useMemo(() => {
    const opts: Record<string, string[]> = {};
    const tabAccounts = activeTab === "ruby" ? rubyAccounts : activeTab === "emerald" ? emeraldAccounts : activeTab === "large_deals" ? largeDealsAccounts : topazAccounts;
    const geos = new Set<string>();
    const areas = new Set<string>();
    const territories = new Set<string>();
    const statuses = new Set<string>();
    const csms = new Set<string>();
    const tiers = new Set<string>();
    tabAccounts.forEach(a => {
      if (a.geo) geos.add(a.geo);
      if (a.area) areas.add(a.area);
      if (a.territory) territories.add(a.territory);
      if (a.status) statuses.add(STATUS_OPTIONS.find(s => s.value === a.status)?.label || a.status);
      if (a.csm) csms.add(a.csm);
      tiers.add(a.tier);
    });
    opts.geo = Array.from(geos).sort();
    opts.area = Array.from(areas).sort();
    opts.territory = Array.from(territories).sort();
    opts.status = Array.from(statuses).sort();
    opts.csm = Array.from(csms).sort();
    opts.tier = Array.from(tiers).sort();
    return opts;
  }, [activeTab, rubyAccounts, emeraldAccounts, topazAccounts, largeDealsAccounts]);

  const handleSort = (field: RubySortField) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const handleFilterChange = (key: string, values: string[]) => {
    setActiveFilters(prev => {
      const next = { ...prev };
      if (values.length === 0) {
        delete next[key];
      } else {
        next[key] = values;
      }
      return next;
    });
  };

  const handleToggleVisibleFilter = (key: string) => {
    setVisibleFilters(prev => {
      const next = prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key];
      saveRubyVisibleFilters(next);
      return next;
    });
  };

  const activeFilterCount = Object.values(activeFilters).reduce((sum, v) => sum + v.length, 0);

  const displayAccounts = useMemo(() => {
    let accounts = activeTab === "ruby" ? rubyAccounts : activeTab === "emerald" ? emeraldAccounts : activeTab === "large_deals" ? largeDealsAccounts : topazAccounts;

    if (activeFilters.geo?.length) {
      accounts = accounts.filter(a => activeFilters.geo.includes(a.geo));
    }
    if (activeFilters.area?.length) {
      accounts = accounts.filter(a => activeFilters.area.includes(a.area));
    }
    if (activeFilters.territory?.length) {
      accounts = accounts.filter(a => activeFilters.territory.includes(a.territory));
    }
    if (activeFilters.status?.length) {
      accounts = accounts.filter(a => {
        const statusLabel = STATUS_OPTIONS.find(s => s.value === a.status)?.label || a.status;
        return activeFilters.status.includes(statusLabel);
      });
    }
    if (activeFilters.csm?.length) {
      accounts = accounts.filter(a => activeFilters.csm.includes(a.csm));
    }
    if (activeFilters.tier?.length) {
      accounts = accounts.filter(a => activeFilters.tier.includes(a.tier));
    }

    return [...accounts].sort((a, b) => {
      let aVal: any, bVal: any;
      if (sortField === "status") {
        aVal = (STATUS_OPTIONS.find(s => s.value === a.status)?.label || a.status).toLowerCase();
        bVal = (STATUS_OPTIONS.find(s => s.value === b.status)?.label || b.status).toLowerCase();
      } else if (sortField === "ultimateParentName" || sortField === "territory" || sortField === "csm") {
        aVal = (a[sortField] || "").toLowerCase();
        bVal = (b[sortField] || "").toLowerCase();
      } else {
        aVal = a[sortField] ?? 0;
        bVal = b[sortField] ?? 0;
      }
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [activeTab, rubyAccounts, emeraldAccounts, topazAccounts, largeDealsAccounts, activeFilters, sortField, sortDir]);

  const applyFiltersToList = useCallback((accounts: AccountEntry[]) => {
    let filtered = accounts;
    if (activeFilters.geo?.length) filtered = filtered.filter(a => activeFilters.geo.includes(a.geo));
    if (activeFilters.area?.length) filtered = filtered.filter(a => activeFilters.area.includes(a.area));
    if (activeFilters.territory?.length) filtered = filtered.filter(a => activeFilters.territory.includes(a.territory));
    if (activeFilters.status?.length) filtered = filtered.filter(a => {
      const statusLabel = STATUS_OPTIONS.find(s => s.value === a.status)?.label || a.status;
      return activeFilters.status.includes(statusLabel);
    });
    if (activeFilters.csm?.length) filtered = filtered.filter(a => activeFilters.csm.includes(a.csm));
    if (activeFilters.tier?.length) filtered = filtered.filter(a => activeFilters.tier.includes(a.tier));
    return filtered;
  }, [activeFilters]);

  const filteredRuby = useMemo(() => applyFiltersToList(rubyAccounts), [rubyAccounts, applyFiltersToList]);
  const filteredEmerald = useMemo(() => applyFiltersToList(emeraldAccounts), [emeraldAccounts, applyFiltersToList]);
  const filteredTopaz = useMemo(() => applyFiltersToList(topazAccounts), [topazAccounts, applyFiltersToList]);
  const filteredLargeDeals = useMemo(() => applyFiltersToList(largeDealsAccounts), [largeDealsAccounts, applyFiltersToList]);

  const totalRubyArr = filteredRuby.reduce((s, a) => s + a.totalArr, 0);
  const totalRubyIarr = filteredRuby.reduce((s, a) => s + a.pipelineSum, 0);
  const totalEmeraldArr = filteredEmerald.reduce((s, a) => s + a.totalArr, 0);
  const totalEmeraldIarr = filteredEmerald.reduce((s, a) => s + a.pipelineSum, 0);
  const totalTopazArr = filteredTopaz.reduce((s, a) => s + a.totalArr, 0);
  const totalTopazIarr = filteredTopaz.reduce((s, a) => s + a.pipelineSum, 0);
  const totalLargeDealsArr = filteredLargeDeals.reduce((s, a) => s + a.totalArr, 0);
  const totalLargeDealsIarr = filteredLargeDeals.reduce((s, a) => s + a.pipelineSum, 0);

  const getStatusBadge = (status: string) => {
    const opt = STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
    const Icon = opt.icon;
    return (
      <Badge variant="outline" className={`${opt.color} gap-1`}>
        <Icon className="h-3 w-3" />
        {opt.label}
      </Badge>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground flex items-center gap-2" data-testid="text-ruby-title">
            <Gem className="h-8 w-8 text-rose-500" />
            Ruby, Emerald & Topaz Accounts
          </h1>
          <p className="text-muted-foreground">
            Ruby: negative pipeline &middot; Emerald: positive pipeline &middot; Topaz: stagnant pipeline (&lt;3% of $ARR)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 border rounded-md p-0.5 bg-background">
            <Button
              variant={groupBy === "parent" ? "default" : "ghost"}
              size="sm"
              className="h-7 text-xs px-2.5"
              onClick={() => setGroupBy("parent")}
              data-testid="btn-ruby-group-parent"
            >
              Parent Account
            </Button>
            <Button
              variant={groupBy === "account" ? "default" : "ghost"}
              size="sm"
              className="h-7 text-xs px-2.5"
              onClick={() => setGroupBy("account")}
              data-testid="btn-ruby-group-account"
            >
              Account
            </Button>
          </div>
          <div className="h-5 w-px bg-border" />
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <Select value={activeQuarter} onValueChange={setSelectedQuarter} data-testid="select-ruby-quarter">
            <SelectTrigger className="w-[220px] h-9" data-testid="select-ruby-quarter-trigger">
              <SelectValue placeholder="Select quarter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Quarters</SelectItem>
              {quarters.map(q => (
                <SelectItem key={q.value} value={q.value}>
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${activeTab === "ruby" ? "ring-2 ring-rose-500 shadow-md" : "hover:border-rose-300"}`}
          onClick={() => setActiveTab("ruby")}
          data-testid="button-tab-ruby"
        >
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-rose-100">
                <Gem className="h-5 w-5 text-rose-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-rose-700">Ruby</p>
                <p className="text-xs text-muted-foreground">Negative pipeline</p>
              </div>
              <Badge variant="secondary" className="ml-auto text-sm font-bold" data-testid="text-ruby-count">{filteredRuby.length}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-muted/50 rounded-md px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$ARR</p>
                <p className="text-sm font-bold tabular-nums" data-testid="text-ruby-arr">{formatCurrency(totalRubyArr)}</p>
              </div>
              <div className="bg-muted/50 rounded-md px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$iARR</p>
                <p className="text-sm font-bold tabular-nums" data-testid="text-ruby-iarr">{formatCurrency(totalRubyIarr)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${activeTab === "emerald" ? "ring-2 ring-emerald-500 shadow-md" : "hover:border-emerald-300"}`}
          onClick={() => setActiveTab("emerald")}
          data-testid="button-tab-emerald"
        >
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-emerald-100">
                <Diamond className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-700">Emerald</p>
                <p className="text-xs text-muted-foreground">Positive pipeline</p>
              </div>
              <Badge variant="secondary" className="ml-auto text-sm font-bold" data-testid="text-emerald-count">{filteredEmerald.length}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-muted/50 rounded-md px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$ARR</p>
                <p className="text-sm font-bold tabular-nums" data-testid="text-emerald-arr">{formatCurrency(totalEmeraldArr)}</p>
              </div>
              <div className="bg-muted/50 rounded-md px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$iARR</p>
                <p className="text-sm font-bold tabular-nums" data-testid="text-emerald-iarr">{formatCurrency(totalEmeraldIarr)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${activeTab === "topaz" ? "ring-2 ring-amber-500 shadow-md" : "hover:border-amber-300"}`}
          onClick={() => setActiveTab("topaz")}
          data-testid="button-tab-topaz"
        >
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-amber-100">
                <CircleDot className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-amber-700">Topaz</p>
                <p className="text-xs text-muted-foreground">Stagnant (&lt;3%)</p>
              </div>
              <Badge variant="secondary" className="ml-auto text-sm font-bold" data-testid="text-topaz-count">{filteredTopaz.length}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-muted/50 rounded-md px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$ARR</p>
                <p className="text-sm font-bold tabular-nums" data-testid="text-topaz-arr">{formatCurrency(totalTopazArr)}</p>
              </div>
              <div className="bg-muted/50 rounded-md px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$iARR</p>
                <p className="text-sm font-bold tabular-nums" data-testid="text-topaz-iarr">{formatCurrency(totalTopazIarr)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${activeTab === "large_deals" ? "ring-2 ring-indigo-500 shadow-md" : "hover:border-indigo-300"}`}
          onClick={() => setActiveTab("large_deals")}
          data-testid="button-tab-large-deals"
        >
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-indigo-100">
                <TrendingUp className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-indigo-700">Large Deals</p>
                <p className="text-xs text-muted-foreground">Forecast &ge; {formatCurrency(dealThreshold)}</p>
              </div>
              <Badge variant="secondary" className="ml-auto text-sm font-bold" data-testid="text-large-deals-count">{filteredLargeDeals.length}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-muted/50 rounded-md px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$ARR</p>
                <p className="text-sm font-bold tabular-nums" data-testid="text-large-deals-arr">{formatCurrency(totalLargeDealsArr)}</p>
              </div>
              <div className="bg-muted/50 rounded-md px-3 py-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$iARR</p>
                <p className="text-sm font-bold tabular-nums" data-testid="text-large-deals-iarr">{formatCurrency(totalLargeDealsIarr)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{activeTab === "ruby" ? "Ruby" : activeTab === "emerald" ? "Emerald" : activeTab === "large_deals" ? "Large Deals" : "Topaz"} Account Action Plans</CardTitle>
              <CardDescription>Click any row to edit the CSM, action plan, or status inline</CardDescription>
            </div>
            {activeFilterCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1 text-xs text-muted-foreground"
                onClick={() => setActiveFilters({})}
                data-testid="ruby-button-clear-all-filters"
              >
                <X className="h-3 w-3" />
                Clear {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-2">
            {visibleFilters.map(fKey => {
              const col = RUBY_FILTER_COLUMNS.find(c => c.key === fKey);
              if (!col) return null;
              return (
                <RubyMultiSelectFilter
                  key={fKey}
                  label={col.label}
                  filterKey={fKey}
                  options={filterOptionValues[fKey] || []}
                  selected={activeFilters[fKey] || []}
                  onChange={handleFilterChange}
                />
              );
            })}
            <RubyFilterCustomizer
              visibleFilters={visibleFilters}
              onToggle={handleToggleVisibleFilter}
            />
            {displayAccounts.length !== (activeTab === "ruby" ? rubyAccounts.length : activeTab === "emerald" ? emeraldAccounts.length : activeTab === "large_deals" ? largeDealsAccounts.length : topazAccounts.length) && (
              <span className="text-xs text-muted-foreground ml-2">
                Showing {displayAccounts.length} of {activeTab === "ruby" ? rubyAccounts.length : activeTab === "emerald" ? emeraldAccounts.length : activeTab === "large_deals" ? largeDealsAccounts.length : topazAccounts.length}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : displayAccounts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Gem className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">No {activeTab === "ruby" ? "Ruby" : activeTab === "emerald" ? "Emerald" : activeTab === "large_deals" ? "Large Deals" : "Topaz"} Accounts</p>
              <p className="text-sm">
                {activeFilterCount > 0
                  ? "No accounts match the current filters. Try adjusting or clearing your filters."
                  : activeTab === "ruby"
                  ? `No accounts with $ARR >= ${formatCurrency(threshold)} and negative pipeline found.`
                  : activeTab === "emerald"
                  ? `No accounts with $ARR >= ${formatCurrency(threshold)} and positive pipeline found.`
                  : activeTab === "large_deals"
                  ? `No accounts with total forecast >= ${formatCurrency(dealThreshold)} found.`
                  : `No accounts with $ARR >= ${formatCurrency(topazThreshold)} and pipeline < 3% of $ARR found.`}
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <RubySortableHeader field="ultimateParentName" label="Account Name" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[180px]" />
                    <RubySortableHeader field="totalArr" label={activeTab === "large_deals" ? "Total Forecast" : "$ARR"} currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[120px] text-right" />
                    <RubySortableHeader field="pipelineSum" label="Pipeline" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[120px] text-right" />
                    <RubySortableHeader field="territory" label="Territory" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[140px]" />
                    <RubySortableHeader field="csm" label="CSM" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[140px]" />
                    <TableHead>Action Plan</TableHead>
                    <RubySortableHeader field="status" label="Status" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[140px]" />
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayAccounts.map((account) => {
                    const isEditing = editingRow === account.ultimateParentIdLong;
                    const vals = editValues[account.ultimateParentIdLong];
                    const isSaving = savingRow === account.ultimateParentIdLong;

                    return (
                      <TableRow
                        key={account.ultimateParentIdLong}
                        data-testid={`row-${activeTab}-${account.ultimateParentIdLong}`}
                        className={`${isEditing ? "bg-muted/40" : "cursor-pointer hover:bg-muted/20"}`}
                        onClick={() => !isEditing && handleEdit(account)}
                      >
                        <TableCell className="font-medium">
                          <CopyableAccountName
                            name={account.ultimateParentName}
                            accountId={account.ultimateParentIdLong}
                          />
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums" data-testid={`text-arr-${account.ultimateParentIdLong}`}>
                          {formatCurrency(account.totalArr)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground" data-testid={`text-pipeline-${account.ultimateParentIdLong}`}>
                          {formatCurrency(account.pipelineSum)}
                        </TableCell>
                        <TableCell className="text-sm" data-testid={`text-territory-${account.ultimateParentIdLong}`}>
                          {account.territory}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              data-testid={`input-csm-${account.ultimateParentIdLong}`}
                              value={vals?.csm ?? ""}
                              onChange={(e) =>
                                setEditValues(prev => ({
                                  ...prev,
                                  [account.ultimateParentIdLong]: { ...prev[account.ultimateParentIdLong], csm: e.target.value },
                                }))
                              }
                              className="h-8 text-sm"
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            <span className="text-sm" data-testid={`text-csm-${account.ultimateParentIdLong}`}>{account.csm || "—"}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Textarea
                              data-testid={`input-action-plan-${account.ultimateParentIdLong}`}
                              value={vals?.actionPlan ?? ""}
                              onChange={(e) =>
                                setEditValues(prev => ({
                                  ...prev,
                                  [account.ultimateParentIdLong]: { ...prev[account.ultimateParentIdLong], actionPlan: e.target.value },
                                }))
                              }
                              className="min-h-[60px] text-sm resize-none"
                              rows={2}
                              placeholder="Enter action plan..."
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            <span className="text-sm text-muted-foreground line-clamp-2" data-testid={`text-action-plan-${account.ultimateParentIdLong}`}>
                              {account.actionPlan || "No action plan yet — click to add"}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Select
                              value={vals?.status ?? "not_started"}
                              onValueChange={(val) =>
                                setEditValues(prev => ({
                                  ...prev,
                                  [account.ultimateParentIdLong]: { ...prev[account.ultimateParentIdLong], status: val },
                                }))
                              }
                            >
                              <SelectTrigger
                                className="h-8 text-xs"
                                data-testid={`select-status-${account.ultimateParentIdLong}`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {STATUS_OPTIONS.map(opt => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    <span className="flex items-center gap-1.5">
                                      <opt.icon className="h-3 w-3" />
                                      {opt.label}
                                    </span>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <span data-testid={`text-status-${account.ultimateParentIdLong}`}>{getStatusBadge(account.status)}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing && (
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="default"
                                className="h-7 px-2"
                                data-testid={`button-save-${account.ultimateParentIdLong}`}
                                disabled={isSaving}
                                onClick={(e) => { e.stopPropagation(); handleSave(account); }}
                              >
                                {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs"
                                data-testid={`button-cancel-${account.ultimateParentIdLong}`}
                                onClick={(e) => { e.stopPropagation(); handleCancel(); }}
                              >
                                Cancel
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import { useMemo, useState, useCallback, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { MultiSelectFilter, FilterCustomizer } from "@/components/ForecastFilters";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Loader2,
  ClipboardList,
  UserCheck,
  Users,
  Briefcase,
  Wrench,
  Megaphone,
  Crown,
  Shield,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Search,
  ExternalLink,
  Building2,
  Hammer,
  CheckCircle2,
  Circle,
  Clock,
  User,
  MessageSquare,
  X,
  Scale,
  DollarSign,
  AlertTriangle,
  CalendarClock,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface AssignmentEntry {
  id: number;
  accountKey: string;
  accountName: string;
  functionType: string;
  action: string;
  assignedPersonName: string;
  assignedPersonEmail: string | null;
  notes: string | null;
  quarter: string | null;
  status: string;
  needByDate: string | null;
  priority: string | null;
}

interface DealActionEntry {
  id: number;
  accountKey: string;
  accountName: string;
  title: string;
  assignedTo: string;
  status: string;
  dueDate: string | null;
  needByDate: string | null;
  priority: string | null;
  createdById: number;
  createdByName: string;
  createdAt: string;
  completedAt: string | null;
}

interface DealCommentEntry {
  id: number;
  accountKey: string;
  accountName: string;
  content: string;
  authorId: number;
  authorName: string;
  createdAt: string;
}

type DealActivityItem =
  | { type: "action"; data: DealActionEntry }
  | { type: "comment"; data: DealCommentEntry };

interface NlpResult {
  summary: string;
  themes: { name: string; description: string; accountCount: number }[];
  priorities: { area: string; urgency: string; description: string }[];
  gaps: { description: string; affectedAccounts: string[] }[];
}

const FUNCTION_TYPES = [
  { key: "cs", label: "CS", icon: UserCheck, color: "text-blue-600", bg: "bg-blue-50" },
  { key: "tam", label: "TAM", icon: Users, color: "text-purple-600", bg: "bg-purple-50" },
  { key: "product", label: "Product", icon: Briefcase, color: "text-green-600", bg: "bg-green-50" },
  { key: "services", label: "Services", icon: Wrench, color: "text-orange-600", bg: "bg-orange-50" },
  { key: "marketing", label: "Marketing", icon: Megaphone, color: "text-pink-600", bg: "bg-pink-50" },
  { key: "legal", label: "Legal", icon: Scale, color: "text-cyan-600", bg: "bg-cyan-50" },
  { key: "pricing", label: "Pricing", icon: DollarSign, color: "text-amber-600", bg: "bg-amber-50" },
  { key: "exec1", label: "Exec 1", icon: Crown, color: "text-indigo-600", bg: "bg-indigo-50" },
  { key: "exec2", label: "Exec 2", icon: Shield, color: "text-slate-600", bg: "bg-slate-50" },
  { key: "salesops", label: "Sales Ops", icon: Briefcase, color: "text-teal-600", bg: "bg-teal-50" },
];

const MYACTIONS_FILTER_COLUMNS = [
  { key: "functionType", label: "Function" },
  { key: "status", label: "Status" },
  { key: "accountName", label: "Account" },
  { key: "assignedPersonName", label: "Assigned To" },
];

const MYACTIONS_STORAGE_KEY = "revpulse_myactions_visible_filters";
const MYACTIONS_DEFAULT_FILTERS = ["functionType", "status"];

function loadMyActionsVisibleFilters(): string[] {
  try {
    const saved = localStorage.getItem(MYACTIONS_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return MYACTIONS_DEFAULT_FILTERS;
}

function saveMyActionsVisibleFilters(filters: string[]) {
  localStorage.setItem(MYACTIONS_STORAGE_KEY, JSON.stringify(filters));
}

type SourceFilter = "all" | "account" | "deal";

export default function MyActions() {
  const [, navigate] = useLocation();
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [filterFunction, setFilterFunction] = useState<string>("all");
  const [filterPerson, setFilterPerson] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [nlpResult, setNlpResult] = useState<NlpResult | null>(null);
  const [nlpLoading, setNlpLoading] = useState(false);
  const [expandedThemes, setExpandedThemes] = useState(false);
  const [multiFilters, setMultiFilters] = useState<Record<string, string[]>>({});
  const [visibleFilters, setVisibleFilters] = useState<string[]>(loadMyActionsVisibleFilters);
  const queryClient = useQueryClient();

  const { data: assignments, isLoading: accountLoading } = useQuery<AssignmentEntry[]>({
    queryKey: ["/api/account-assignments/my-actions"],
  });

  const { data: dealData, isLoading: dealLoading } = useQuery<{ actions: DealActionEntry[]; comments: DealCommentEntry[] }>({
    queryKey: ["/api/deal-workspace/all"],
  });

  const isLoading = accountLoading || dealLoading;

  const toggleDealActionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await apiRequest("PATCH", `/api/deal-workspace/actions/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deal-workspace/all"] });
    },
  });

  const toggleAccountActionMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await apiRequest("PATCH", `/api/account-assignments/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/account-assignments/my-actions"] });
    },
  });

  const accountActions = useMemo(() => {
    return (assignments || []).filter(a => a.action && a.action !== "" && a.action !== "No Action");
  }, [assignments]);

  const dealActions = dealData?.actions || [];
  const dealComments = dealData?.comments || [];

  const uniquePersons = useMemo(() => {
    const persons = new Map<string, string>();
    if (sourceFilter !== "deal") {
      accountActions.forEach(a => {
        if (a.assignedPersonName) persons.set(a.assignedPersonName.toLowerCase(), a.assignedPersonName);
      });
    }
    if (sourceFilter !== "account") {
      dealActions.forEach(a => {
        if (a.assignedTo) persons.set(a.assignedTo.toLowerCase(), a.assignedTo);
      });
      dealComments.forEach(c => {
        if (c.authorName) persons.set(c.authorName.toLowerCase(), c.authorName);
      });
    }
    return Array.from(persons.values()).sort();
  }, [accountActions, dealActions, dealComments, sourceFilter]);

  const filteredAccountActions = useMemo(() => {
    if (sourceFilter === "deal") return [];
    let result = accountActions;
    if (filterFunction !== "all") {
      result = result.filter(a => a.functionType === filterFunction);
    }
    if (filterPerson !== "all") {
      result = result.filter(a => a.assignedPersonName?.toLowerCase() === filterPerson.toLowerCase());
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(a =>
        a.accountName?.toLowerCase().includes(q) ||
        a.assignedPersonName?.toLowerCase().includes(q) ||
        a.action?.toLowerCase().includes(q) ||
        a.notes?.toLowerCase().includes(q)
      );
    }
    if (multiFilters.functionType?.length) {
      result = result.filter(a => multiFilters.functionType.includes(a.functionType));
    }
    if (multiFilters.status?.length) {
      result = result.filter(a => multiFilters.status.includes(a.status));
    }
    if (multiFilters.accountName?.length) {
      result = result.filter(a => multiFilters.accountName.includes(a.accountName));
    }
    if (multiFilters.assignedPersonName?.length) {
      result = result.filter(a => multiFilters.assignedPersonName.includes(a.assignedPersonName));
    }
    return result;
  }, [accountActions, filterFunction, filterPerson, searchQuery, sourceFilter, multiFilters]);

  const filteredDealActivity = useMemo<DealActivityItem[]>(() => {
    if (sourceFilter === "account") return [];
    let actions: DealActivityItem[] = dealActions
      .filter(a => {
        if (filterPerson !== "all" && a.assignedTo?.toLowerCase() !== filterPerson.toLowerCase() && a.createdByName?.toLowerCase() !== filterPerson.toLowerCase()) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return a.accountKey?.toLowerCase().includes(q) || a.assignedTo?.toLowerCase().includes(q) || a.title?.toLowerCase().includes(q) || a.createdByName?.toLowerCase().includes(q);
        }
        return true;
      })
      .map(a => ({ type: "action" as const, data: a }));

    let comments: DealActivityItem[] = dealComments
      .filter(c => {
        if (filterPerson !== "all" && c.authorName?.toLowerCase() !== filterPerson.toLowerCase()) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return c.accountKey?.toLowerCase().includes(q) || c.authorName?.toLowerCase().includes(q) || c.content?.toLowerCase().includes(q);
        }
        return true;
      })
      .map(c => ({ type: "comment" as const, data: c }));

    let combined = [...actions, ...comments];
    combined.sort((a, b) => {
      const dateA = new Date(a.data.createdAt).getTime();
      const dateB = new Date(b.data.createdAt).getTime();
      return dateB - dateA;
    });
    if (multiFilters.status?.length) {
      combined = combined.filter(item => {
        if (item.type === "action") return multiFilters.status.includes(item.data.status);
        return true;
      });
    }
    if (multiFilters.accountName?.length) {
      combined = combined.filter(item => multiFilters.accountName.includes(item.data.accountName));
    }
    if (multiFilters.assignedPersonName?.length) {
      combined = combined.filter(item => {
        if (item.type === "action") return multiFilters.assignedPersonName.includes(item.data.assignedTo);
        return multiFilters.assignedPersonName.includes(item.data.authorName);
      });
    }
    return combined;
  }, [dealActions, dealComments, filterPerson, searchQuery, sourceFilter, multiFilters]);

  const functionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    accountActions.forEach(a => {
      counts[a.functionType] = (counts[a.functionType] || 0) + 1;
    });
    return counts;
  }, [accountActions]);

  const totalAccountActions = accountActions.length;
  const totalDealActivity = dealActions.length + dealComments.length;

  const filterOptionValues = useMemo(() => {
    const sets: Record<string, Set<string>> = {
      functionType: new Set(),
      status: new Set(),
      accountName: new Set(),
      assignedPersonName: new Set(),
    };
    accountActions.forEach(a => {
      if (a.functionType) sets.functionType.add(a.functionType);
      if (a.status) sets.status.add(a.status);
      if (a.accountName) sets.accountName.add(a.accountName);
      if (a.assignedPersonName) sets.assignedPersonName.add(a.assignedPersonName);
    });
    dealActions.forEach(a => {
      if (a.status) sets.status.add(a.status);
      if (a.accountName) sets.accountName.add(a.accountName);
      if (a.assignedTo) sets.assignedPersonName.add(a.assignedTo);
    });
    dealComments.forEach(c => {
      if (c.accountName) sets.accountName.add(c.accountName);
      if (c.authorName) sets.assignedPersonName.add(c.authorName);
    });
    const opts: Record<string, string[]> = {};
    Object.keys(sets).forEach(k => { opts[k] = Array.from(sets[k]).sort(); });
    return opts;
  }, [accountActions, dealActions, dealComments]);

  const scopedFilterColumns = useMemo(() => {
    return MYACTIONS_FILTER_COLUMNS;
  }, []);

  useEffect(() => {
    const allowedKeys = scopedFilterColumns.map(c => c.key);
    setVisibleFilters(prev => {
      const reconciled = prev.filter(k => allowedKeys.includes(k));
      if (reconciled.length === prev.length) return prev;
      return reconciled.length > 0 ? reconciled : allowedKeys.slice(0, 2);
    });
  }, [scopedFilterColumns]);

  const handleMultiFilterChange = useCallback((key: string, values: string[]) => {
    setMultiFilters(prev => ({ ...prev, [key]: values }));
  }, []);

  const handleToggleVisibleFilter = useCallback((key: string) => {
    setVisibleFilters(prev => {
      const next = prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key];
      saveMyActionsVisibleFilters(next);
      return next;
    });
  }, []);

  const clearAllMultiFilters = useCallback(() => {
    setMultiFilters({});
  }, []);

  const hasActiveMultiFilters = Object.values(multiFilters).some(v => v.length > 0);

  const runNlpSummary = async () => {
    setNlpLoading(true);
    try {
      const res = await apiRequest("POST", "/api/account-assignments/summarize", {
        functionType: filterFunction === "all" ? null : filterFunction,
      });
      const data = await res.json();
      setNlpResult(data);
      setExpandedThemes(true);
    } catch (err) {
      console.error("NLP error:", err);
    } finally {
      setNlpLoading(false);
    }
  };

  const getFnConfig = (key: string) => FUNCTION_TYPES.find(f => f.key === key) || FUNCTION_TYPES[0];

  const fmtDate = (d: string | null) => {
    if (!d) return null;
    try { return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" }); } catch { return d; }
  };

  const isPastDue = (needByDate: string | null | undefined, status: string) => {
    if (!needByDate || status === "completed") return false;
    try {
      const d = new Date(needByDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return d < today;
    } catch { return false; }
  };

  const priorityBadge = (priority: string | null | undefined) => {
    if (!priority) return null;
    const colors: Record<string, string> = {
      P1: "bg-red-100 text-red-700 border-red-200",
      P2: "bg-orange-100 text-orange-700 border-orange-200",
      P3: "bg-blue-100 text-blue-700 border-blue-200",
      P4: "bg-slate-100 text-slate-600 border-slate-200",
    };
    const labels: Record<string, string> = {
      P1: "P1 Critical",
      P2: "P2 High",
      P3: "P3 Medium",
      P4: "P4 Low",
    };
    return (
      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${colors[priority] || colors.P3}`} data-testid={`badge-priority-${priority}`}>
        {labels[priority] || priority}
      </span>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2" data-testid="text-my-actions-title">
            <ClipboardList className="h-7 w-7 text-primary" />
            My Actions
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            All actions, notes, and assignments across accounts and deals
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="bg-muted rounded-lg p-0.5 flex" data-testid="toggle-source-filter">
            {([
              { key: "all" as SourceFilter, label: "All", count: totalAccountActions + totalDealActivity },
              { key: "account" as SourceFilter, label: "Account", icon: Building2, count: totalAccountActions },
              { key: "deal" as SourceFilter, label: "Deal", icon: Hammer, count: totalDealActivity },
            ]).map(s => (
              <button
                key={s.key}
                className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors ${sourceFilter === s.key ? "bg-background shadow-sm" : "hover:text-foreground text-muted-foreground"}`}
                onClick={() => { setSourceFilter(s.key); setFilterFunction("all"); setFilterPerson("all"); }}
                data-testid={`btn-source-${s.key}`}
              >
                {s.icon && <s.icon className="size-3" />}
                {s.label}
                <Badge variant="secondary" className="h-4 px-1 text-[10px] tabular-nums">{s.count}</Badge>
              </button>
            ))}
          </div>
          <div className="w-px h-6 bg-border/60" />
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="h-9 w-[180px] pl-8 text-sm"
              data-testid="input-search-actions"
            />
          </div>
          {sourceFilter !== "deal" && (
            <Select value={filterFunction} onValueChange={setFilterFunction}>
              <SelectTrigger className="w-[160px] h-9" data-testid="select-function-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Functions ({totalAccountActions})</SelectItem>
                {FUNCTION_TYPES.map(fn => (
                  <SelectItem key={fn.key} value={fn.key}>
                    <span className="flex items-center gap-2">
                      <fn.icon className={`h-3.5 w-3.5 ${fn.color}`} />
                      {fn.label}
                      {functionCounts[fn.key] ? ` (${functionCounts[fn.key]})` : ""}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={filterPerson} onValueChange={setFilterPerson}>
            <SelectTrigger className="w-[170px] h-9" data-testid="select-person-filter">
              <SelectValue placeholder="Filter by person" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All People</SelectItem>
              {uniquePersons.map(p => (
                <SelectItem key={p} value={p.toLowerCase()}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {sourceFilter !== "deal" && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={runNlpSummary}
              disabled={nlpLoading || filteredAccountActions.length === 0}
              data-testid="btn-nlp-summarize"
            >
              {nlpLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              AI Summary
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" data-testid="myactions-multi-filters">
        {visibleFilters.map(fk => {
          const col = scopedFilterColumns.find(c => c.key === fk);
          if (!col) return null;
          return (
            <MultiSelectFilter
              key={fk}
              label={col.label}
              filterKey={fk}
              options={filterOptionValues[fk] || []}
              selected={multiFilters[fk] || []}
              onChange={handleMultiFilterChange}
            />
          );
        })}
        <FilterCustomizer
          allColumns={scopedFilterColumns}
          visibleFilters={visibleFilters}
          onToggle={handleToggleVisibleFilter}
        />
        {hasActiveMultiFilters && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive"
            onClick={clearAllMultiFilters}
            data-testid="button-clear-all-myactions-filters"
          >
            <X className="h-3 w-3" />
            Clear All
          </Button>
        )}
      </div>

      {sourceFilter !== "deal" && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {FUNCTION_TYPES.map(fn => {
            const count = functionCounts[fn.key] || 0;
            const Icon = fn.icon;
            const isActive = filterFunction === fn.key;
            return (
              <Card
                key={fn.key}
                className={`cursor-pointer transition-all hover:shadow-sm ${isActive ? "ring-2 ring-primary shadow-sm" : "hover:border-primary/30"}`}
                onClick={() => setFilterFunction(isActive ? "all" : fn.key)}
                data-testid={`card-fn-${fn.key}`}
              >
                <CardContent className="pt-3 pb-3 px-3">
                  <div className="flex items-center gap-2">
                    <div className={`p-1.5 rounded-md ${fn.bg}`}>
                      <Icon className={`h-3.5 w-3.5 ${fn.color}`} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold">{fn.label}</p>
                      <p className="text-lg font-bold tabular-nums">{count}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {nlpResult && sourceFilter !== "deal" && (
        <Card className="border-primary/20 bg-primary/[0.02]" data-testid="card-nlp-result">
          <CardHeader className="pb-3 cursor-pointer" onClick={() => setExpandedThemes(!expandedThemes)}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">AI Analysis</CardTitle>
              </div>
              {expandedThemes ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </div>
            <CardDescription className="text-sm">{nlpResult.summary}</CardDescription>
          </CardHeader>
          {expandedThemes && (
            <CardContent className="pt-0 space-y-4">
              {nlpResult.themes?.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Key Themes</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {nlpResult.themes.map((t, i) => (
                      <div key={i} className="border rounded-md p-2.5 bg-background">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium">{t.name}</span>
                          <Badge variant="secondary" className="text-[10px]">{t.accountCount} accounts</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{t.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {nlpResult.priorities?.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Priorities</h4>
                  <div className="space-y-1.5">
                    {nlpResult.priorities.map((p, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm">
                        <Badge variant={p.urgency === "high" ? "destructive" : p.urgency === "medium" ? "default" : "secondary"} className="text-[10px] mt-0.5">
                          {p.urgency}
                        </Badge>
                        <div>
                          <span className="font-medium">{p.area}</span>
                          <span className="text-muted-foreground ml-1">— {p.description}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {nlpResult.gaps?.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Gaps Identified</h4>
                  <div className="space-y-1.5">
                    {nlpResult.gaps.map((g, i) => (
                      <div key={i} className="text-sm border-l-2 border-amber-400 pl-2">
                        <p>{g.description}</p>
                        {g.affectedAccounts?.length > 0 && (
                          <p className="text-xs text-muted-foreground mt-0.5">Affects: {g.affectedAccounts.join(", ")}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          )}
        </Card>
      )}

      {sourceFilter !== "deal" && (
        <Card data-testid="card-account-actions">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="size-4 text-muted-foreground" />
              <CardTitle className="text-base">Account Actions</CardTitle>
              <Badge variant="secondary" className="tabular-nums">{filteredAccountActions.length}</Badge>
            </div>
            <CardDescription>
              Functional owner assignments and actions from account management
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredAccountActions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Building2 className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium">No account actions found</p>
                <p className="text-xs">Assign functional owners via Account Management to see them here.</p>
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">Status</TableHead>
                      <TableHead className="w-[70px]">Priority</TableHead>
                      <TableHead className="w-[200px]">Account</TableHead>
                      <TableHead className="w-[100px]">Function</TableHead>
                      <TableHead className="w-[140px]">Action</TableHead>
                      <TableHead className="w-[160px]">Assigned To</TableHead>
                      <TableHead className="w-[110px]">Need By</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead className="w-[50px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAccountActions.map((entry) => {
                      const fnConfig = getFnConfig(entry.functionType);
                      const Icon = fnConfig.icon;
                      const isCompleted = entry.status === "completed";
                      const pastDue = isPastDue(entry.needByDate, entry.status);
                      return (
                        <TableRow key={entry.id} className={`${isCompleted ? "opacity-60" : ""} ${pastDue ? "bg-red-50/50 dark:bg-red-950/10" : ""}`} data-testid={`row-account-action-${entry.id}`}>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`h-6 w-6 p-0 ${isCompleted ? "text-green-600" : "text-muted-foreground hover:text-green-600"}`}
                              onClick={() => toggleAccountActionMutation.mutate({ id: entry.id, status: isCompleted ? "open" : "completed" })}
                              data-testid={`btn-toggle-account-action-${entry.id}`}
                            >
                              {isCompleted ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
                            </Button>
                          </TableCell>
                          <TableCell>
                            {priorityBadge(entry.priority)}
                          </TableCell>
                          <TableCell className="font-medium">
                            <button
                              className="text-left hover:text-primary hover:underline transition-colors cursor-pointer"
                              onClick={() => navigate(`/app/account?key=${encodeURIComponent(entry.accountKey)}`)}
                              data-testid={`link-account-${entry.id}`}
                            >
                              {entry.accountName}
                            </button>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <div className={`p-1 rounded ${fnConfig.bg}`}>
                                <Icon className={`h-3 w-3 ${fnConfig.color}`} />
                              </div>
                              <span className="text-xs font-medium">{fnConfig.label}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className={isCompleted ? "line-through" : ""}>{entry.action}</Badge>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="text-sm font-medium">{entry.assignedPersonName || "—"}</p>
                              {entry.assignedPersonEmail && (
                                <p className="text-xs text-muted-foreground">{entry.assignedPersonEmail}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {entry.needByDate ? (
                              <div className="flex items-center gap-1">
                                {pastDue && <AlertTriangle className="size-3 text-red-500" />}
                                <span className={`text-xs font-medium ${pastDue ? "text-red-600" : "text-muted-foreground"}`}>
                                  {fmtDate(entry.needByDate)}
                                </span>
                                {pastDue && <Badge variant="destructive" className="text-[9px] px-1 py-0 h-4">PAST DUE</Badge>}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-[300px] truncate">
                            {entry.notes || "—"}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0"
                              onClick={() => navigate(`/app/account?key=${encodeURIComponent(entry.accountKey)}`)}
                              data-testid={`btn-goto-account-${entry.id}`}
                            >
                              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                            </Button>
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
      )}

      {sourceFilter !== "account" && (
        <Card data-testid="card-deal-activity">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Hammer className="size-4 text-muted-foreground" />
              <CardTitle className="text-base">Deal Activity</CardTitle>
              <Badge variant="secondary" className="tabular-nums">{filteredDealActivity.length}</Badge>
            </div>
            <CardDescription>
              Actions and notes from Forecast Builder workspace
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredDealActivity.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Hammer className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium">No deal activity found</p>
                <p className="text-xs">Create actions or add comments from the Forecast Builder workspace to see them here.</p>
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">Status</TableHead>
                      <TableHead className="w-[70px]">Priority</TableHead>
                      <TableHead className="w-[200px]">Account</TableHead>
                      <TableHead className="w-[80px]">Type</TableHead>
                      <TableHead className="w-[140px]">Action</TableHead>
                      <TableHead className="w-[160px]">Assigned To</TableHead>
                      <TableHead className="w-[110px]">Need By</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="w-[50px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDealActivity.map((item) => {
                      if (item.type === "action") {
                        const action = item.data;
                        const isCompleted = action.status === "completed";
                        const pastDue = isPastDue(action.needByDate, action.status);
                        return (
                          <TableRow key={`action-${action.id}`} className={`${isCompleted ? "opacity-60" : ""} ${pastDue ? "bg-red-50/50 dark:bg-red-950/10" : ""}`} data-testid={`row-deal-action-${action.id}`}>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className={`h-6 w-6 p-0 ${isCompleted ? "text-green-600" : "text-muted-foreground hover:text-green-600"}`}
                                onClick={() => toggleDealActionMutation.mutate({ id: action.id, status: isCompleted ? "open" : "completed" })}
                                data-testid={`btn-toggle-deal-action-${action.id}`}
                              >
                                {isCompleted ? <CheckCircle2 className="size-4" /> : <Circle className="size-4" />}
                              </Button>
                            </TableCell>
                            <TableCell>
                              {priorityBadge(action.priority)}
                            </TableCell>
                            <TableCell className="font-medium">
                              <button
                                className="text-left hover:text-primary hover:underline transition-colors cursor-pointer"
                                onClick={() => navigate(`/app/account?key=${encodeURIComponent(action.accountKey)}`)}
                                data-testid={`link-deal-account-${action.id}`}
                              >
                                {action.accountName}
                              </button>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px] gap-1 font-medium">
                                <Hammer className="size-2.5" />
                                Action
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className={isCompleted ? "line-through" : ""}>{action.title}</Badge>
                              {action.dueDate && (
                                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mt-0.5"><Clock className="size-2.5" />Due: {fmtDate(action.dueDate)}</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <div>
                                <p className="text-sm font-medium">{action.assignedTo || "—"}</p>
                                <p className="text-xs text-muted-foreground">by {action.createdByName}</p>
                              </div>
                            </TableCell>
                            <TableCell>
                              {action.needByDate ? (
                                <div className="flex items-center gap-1">
                                  {pastDue && <AlertTriangle className="size-3 text-red-500" />}
                                  <span className={`text-xs font-medium ${pastDue ? "text-red-600" : "text-muted-foreground"}`}>
                                    {fmtDate(action.needByDate)}
                                  </span>
                                  {pastDue && <Badge variant="destructive" className="text-[9px] px-1 py-0 h-4">PAST DUE</Badge>}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground max-w-[300px] truncate">
                              {fmtDate(action.createdAt) || "—"}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0"
                                onClick={() => navigate(`/app/account?key=${encodeURIComponent(action.accountKey)}`)}
                                data-testid={`btn-goto-deal-account-${action.id}`}
                              >
                                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      } else {
                        const comment = item.data;
                        return (
                          <TableRow key={`comment-${comment.id}`} data-testid={`row-deal-comment-${comment.id}`}>
                            <TableCell>
                              <MessageSquare className="size-4 text-blue-500 ml-1" />
                            </TableCell>
                            <TableCell></TableCell>
                            <TableCell className="font-medium">
                              <button
                                className="text-left hover:text-primary hover:underline transition-colors cursor-pointer"
                                onClick={() => navigate(`/app/account?key=${encodeURIComponent(comment.accountKey)}`)}
                                data-testid={`link-comment-account-${comment.id}`}
                              >
                                {comment.accountName}
                              </button>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px] gap-1 font-medium text-blue-600 border-blue-200">
                                <MessageSquare className="size-2.5" />
                                Note
                              </Badge>
                            </TableCell>
                            <TableCell colSpan={2}>
                              <p className="text-sm text-muted-foreground line-clamp-2">{comment.content}</p>
                            </TableCell>
                            <TableCell></TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              <span className="inline-flex items-center gap-1"><User className="size-3 text-primary" />{comment.authorName} · {fmtDate(comment.createdAt)}</span>
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0"
                                onClick={() => navigate(`/app/account?key=${encodeURIComponent(comment.accountKey)}`)}
                                data-testid={`btn-goto-deal-comment-${comment.id}`}
                              >
                                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      }
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

import { useState, useMemo, useCallback, useEffect, Fragment } from "react";
import { useLocation } from "wouter";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Gem,
  Save,
  Loader2,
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
  ChevronDown,
  ChevronRight,
  Users,
  UserCheck,
  Briefcase,
  Megaphone,
  Shield,
  Wrench,
  Crown,
  Bot,
  Zap,
  Clipboard,
  ArrowRight,
  Scale,
  DollarSign,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { apiRequest, authFetch } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ProductBreakdown {
  rpaUnattended: number;
  rpaUser: number;
  ai: number;
  applicationTesting: number;
  support: number;
  other: number;
}

interface AccountEntry {
  ultimateParentName: string;
  ultimateParentIdLong: string;
  totalArr: number;
  pipelineSum: number;
  territory: string;
  geo: string;
  area: string;
  csm: string;
  ae?: string;
  tam?: string;
  execSponsor?: string;
  actionPlanId: number | null;
  actionPlan: string;
  status: string;
  tier: "ruby" | "emerald" | "topaz" | "large_deals";
  closed?: number;
  cwp?: number;
  commit?: number;
  probable?: number;
  totalForecast?: number;
  stages?: string[];
  forecastCategories?: string[];
  products?: ProductBreakdown | null;
}

interface FunctionalAssignment {
  id: number;
  accountKey: string;
  accountName: string;
  functionType: string;
  action: string;
  assignedPersonName: string;
  assignedPersonEmail: string | null;
  notes: string | null;
  quarter: string | null;
}

const FUNCTION_TYPES = [
  { key: "cs", label: "CS", icon: UserCheck, color: "text-blue-600 bg-blue-50" },
  { key: "tam", label: "TAM", icon: Users, color: "text-purple-600 bg-purple-50" },
  { key: "product", label: "Product", icon: Briefcase, color: "text-green-600 bg-green-50" },
  { key: "services", label: "Services", icon: Wrench, color: "text-orange-600 bg-orange-50" },
  { key: "marketing", label: "Marketing", icon: Megaphone, color: "text-pink-600 bg-pink-50" },
  { key: "legal", label: "Legal", icon: Scale, color: "text-cyan-600 bg-cyan-50" },
  { key: "pricing", label: "Pricing", icon: DollarSign, color: "text-amber-600 bg-amber-50" },
  { key: "exec1", label: "Exec 1", icon: Crown, color: "text-indigo-600 bg-indigo-50" },
  { key: "exec2", label: "Exec 2", icon: Shield, color: "text-slate-600 bg-slate-50" },
];

const PRESET_ACTIONS = [
  "No Action",
  "Review",
  "Follow Up",
  "Escalate",
  "Monitor",
  "QBR Required",
  "Renewal Review",
  "Executive Sponsor",
  "Product Demo",
  "Health Check",
  "Custom",
];

const STATUS_OPTIONS = [
  { value: "not_started", label: "Not Started", icon: Clock, color: "bg-gray-100 text-gray-700 border-gray-200" },
  { value: "in_progress", label: "In Progress", icon: PlayCircle, color: "bg-blue-100 text-blue-700 border-blue-200" },
  { value: "on_track", label: "On Track", icon: CircleDot, color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  { value: "at_risk", label: "At Risk", icon: AlertTriangle, color: "bg-amber-100 text-amber-700 border-amber-200" },
  { value: "completed", label: "Completed", icon: CheckCircle2, color: "bg-green-100 text-green-700 border-green-200" },
];

function formatCurrency(val: number) {
  if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
  return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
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
  { key: "stage", label: "Stage" },
  { key: "forecastCategory", label: "Forecast Category" },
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
  return `FY${currentFY}-Q${currentQ}`;
}

function generateFiscalQuarters(fiscalYearStart: string, count: number = 8) {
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
    const fy = currentFY + Math.floor(qIndex / 4);
    const qStartMonth = fyStartMonth + (qNum - 1) * 3;
    const startYear = qStartMonth >= 12 ? fy : (fyStartMonth === 0 ? fy : fy - 1);
    const actualStartMonth = qStartMonth % 12;
    const startDate = new Date(startYear, actualStartMonth, 1);
    const endDate = new Date(startYear, actualStartMonth + 3, 0);
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    quarters.push({
      value: `FY${fy}-Q${qNum}`,
      label: `FY${fy} Q${qNum} (${monthNames[actualStartMonth]} - ${monthNames[endDate.getMonth()]})`,
      isCurrent: i === 0,
      start: startDate.toISOString().split("T")[0],
      end: endDate.toISOString().split("T")[0],
    });
  }
  return quarters;
}

const RubyMultiSelectFilter = ({ label, filterKey, options, selected, onChange }: { label: string; filterKey: string; options: string[]; selected: string[]; onChange: (key: string, values: string[]) => void }) => {
  const [search, setSearch] = useState("");
  const filtered = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));
  const hasSelection = selected.length > 0;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant={hasSelection ? "default" : "outline"} size="sm" className={`h-8 gap-1.5 text-xs ${hasSelection ? "bg-primary/10 text-primary border-primary/30 hover:bg-primary/20" : ""}`} data-testid={`ruby-filter-trigger-${filterKey}`}>
          <Filter className="h-3 w-3" />
          {label}
          {hasSelection && <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px] rounded-full">{selected.length}</Badge>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0" align="start">
        <div className="p-2 border-b">
          <div className="flex items-center gap-2 px-2 py-1 rounded-md bg-muted/50">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input className="flex-1 text-sm bg-transparent border-none outline-none placeholder:text-muted-foreground" placeholder={`Search...`} value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="max-h-[240px] overflow-y-auto p-1">
          {filtered.map(option => {
            const isSelected = selected.includes(option);
            return (
              <button key={option} className={`w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded-sm hover:bg-muted/80 text-left ${isSelected ? "bg-primary/5" : ""}`} onClick={() => onChange(filterKey, isSelected ? selected.filter(s => s !== option) : [...selected, option])}>
                <div className={`h-4 w-4 rounded-sm border flex items-center justify-center ${isSelected ? "bg-primary border-primary" : "border-muted-foreground/30"}`}>
                  {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
                </div>
                <span className="truncate">{option}</span>
              </button>
            );
          })}
        </div>
        {hasSelection && (
          <div className="p-2 border-t">
            <Button variant="ghost" size="sm" className="w-full h-7 text-xs" onClick={() => onChange(filterKey, [])}>Clear</Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

const RubyFilterCustomizer = ({ visibleFilters, onToggle, columns }: { visibleFilters: string[]; onToggle: (key: string) => void; columns: { key: string; label: string }[] }) => (
  <Popover>
    <PopoverTrigger asChild>
      <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" data-testid="ruby-button-customize-filters">
        <Settings2 className="h-3 w-3" /> Customize
      </Button>
    </PopoverTrigger>
    <PopoverContent className="w-[260px] p-0" align="end">
      <div className="p-3 border-b"><h4 className="text-sm font-medium">Visible Filters</h4></div>
      <div className="p-2">
        {columns.map(col => {
          const isVisible = visibleFilters.includes(col.key);
          return (
            <button key={col.key} className="w-full flex items-center gap-2.5 px-2 py-2 text-sm rounded-sm hover:bg-muted/80 text-left" onClick={() => onToggle(col.key)}>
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

const RubySortableHeader = ({ field, label, currentSort, currentDir, onSort, className = "" }: { field: RubySortField; label: string; currentSort: RubySortField; currentDir: RubySortDir; onSort: (f: RubySortField) => void; className?: string }) => {
  const isActive = currentSort === field;
  return (
    <TableHead className={`cursor-pointer select-none hover:bg-muted/80 transition-colors ${className}`} onClick={() => onSort(field)}>
      <div className={`flex items-center gap-1 ${field === "ultimateParentName" || field === "territory" || field === "csm" || field === "status" ? "justify-start" : "justify-end"}`}>
        <span>{label}</span>
        {isActive ? (currentDir === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />) : <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/50" />}
      </div>
    </TableHead>
  );
};

function CopyableAccountName({ name, accountId }: { name: string; accountId: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try { await navigator.clipboard.writeText(accountId); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  };
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-default" data-testid={`text-account-name-${accountId}`}>{name}</span>
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2">
          <span className="text-xs font-mono">{accountId}</span>
          <button onClick={handleCopy} className="p-0.5 rounded hover:bg-muted/50 transition-colors">
            {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
          </button>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function FunctionalAssignmentRow({ account, assignments, onSave, isSaving }: {
  account: AccountEntry;
  assignments: FunctionalAssignment[];
  onSave: (fn: string, action: string, personName: string, personEmail: string, notes: string) => void;
  isSaving: boolean;
}) {
  const [editingFn, setEditingFn] = useState<string | null>(null);
  const [editAction, setEditAction] = useState("");
  const [editPerson, setEditPerson] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const assignmentMap = useMemo(() => {
    const m: Record<string, FunctionalAssignment> = {};
    assignments.forEach(a => { m[a.functionType] = a; });
    return m;
  }, [assignments]);

  const startEdit = (fnKey: string) => {
    const existing = assignmentMap[fnKey];
    setEditingFn(fnKey);
    setEditAction(existing?.action || "");
    setEditPerson(existing?.assignedPersonName || "");
    setEditEmail(existing?.assignedPersonEmail || "");
    setEditNotes(existing?.notes || "");
  };

  const handleSave = () => {
    if (!editingFn) return;
    onSave(editingFn, editAction, editPerson, editEmail, editNotes);
    setEditingFn(null);
  };

  return (
    <TableRow className="bg-muted/10 hover:bg-muted/10" data-testid={`row-fn-assignments-${account.ultimateParentIdLong}`}>
      <TableCell colSpan={8} className="p-0">
        <div className="px-4 py-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-2">
            {FUNCTION_TYPES.map(fn => {
              const existing = assignmentMap[fn.key];
              const isEditing = editingFn === fn.key;
              const Icon = fn.icon;

              if (isEditing) {
                return (
                  <div key={fn.key} className="border rounded-lg p-2.5 bg-background shadow-sm space-y-2" data-testid={`edit-fn-${fn.key}-${account.ultimateParentIdLong}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Icon className={`h-3.5 w-3.5 ${fn.color.split(" ")[0]}`} />
                        <span className="text-xs font-semibold">{fn.label}</span>
                      </div>
                      <div className="flex gap-1">
                        <Button size="sm" variant="default" className="h-5 px-1.5 text-[10px]" onClick={handleSave} disabled={isSaving} data-testid={`btn-save-fn-${fn.key}-${account.ultimateParentIdLong}`}>
                          {isSaving ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : "Save"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-5 px-1 text-[10px]" onClick={() => setEditingFn(null)} data-testid={`btn-cancel-fn-${fn.key}-${account.ultimateParentIdLong}`}>
                          <X className="h-2.5 w-2.5" />
                        </Button>
                      </div>
                    </div>
                    <Select value={editAction || "__none__"} onValueChange={v => setEditAction(v === "__none__" ? "" : v)}>
                      <SelectTrigger className="h-6 text-[10px]" data-testid={`select-fn-action-${fn.key}-${account.ultimateParentIdLong}`}><SelectValue placeholder="Action" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">No Action</SelectItem>
                        {PRESET_ACTIONS.filter(a => a !== "No Action").map(a => <SelectItem key={a} value={a}>{a}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Input className="h-6 text-[10px]" placeholder="Person name" value={editPerson} onChange={e => setEditPerson(e.target.value)} data-testid={`input-fn-person-${fn.key}-${account.ultimateParentIdLong}`} />
                    <Input className="h-6 text-[10px]" placeholder="Email" value={editEmail} onChange={e => setEditEmail(e.target.value)} data-testid={`input-fn-email-${fn.key}-${account.ultimateParentIdLong}`} />
                    <Input className="h-6 text-[10px]" placeholder="Notes" value={editNotes} onChange={e => setEditNotes(e.target.value)} data-testid={`input-fn-notes-${fn.key}-${account.ultimateParentIdLong}`} />
                  </div>
                );
              }

              return (
                <div
                  key={fn.key}
                  className={`border rounded-lg p-2 cursor-pointer hover:shadow-sm hover:border-primary/30 transition-all ${existing?.action ? "border-primary/20 bg-background" : "border-dashed border-muted-foreground/20 bg-muted/5"}`}
                  onClick={() => startEdit(fn.key)}
                  data-testid={`fn-cell-${fn.key}-${account.ultimateParentIdLong}`}
                >
                  <div className="flex items-center gap-1 mb-1">
                    <div className={`p-0.5 rounded ${fn.color.split(" ")[1]}`}>
                      <Icon className={`h-2.5 w-2.5 ${fn.color.split(" ")[0]}`} />
                    </div>
                    <span className="text-[10px] font-semibold text-muted-foreground">{fn.label}</span>
                  </div>
                  {existing?.action && existing.action !== "" ? (
                    <div className="space-y-0.5">
                      <Badge variant="secondary" className="text-[9px] h-4 px-1" data-testid={`text-fn-action-${fn.key}-${account.ultimateParentIdLong}`}>{existing.action}</Badge>
                      {existing.assignedPersonName && (
                        <p className="text-[10px] text-foreground font-medium truncate" data-testid={`text-fn-person-${fn.key}-${account.ultimateParentIdLong}`}>{existing.assignedPersonName}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[10px] text-muted-foreground/50 italic">Click to add</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </TableCell>
    </TableRow>
  );
}

export default function RubyAccounts() {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [editingRow, setEditingRow] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Record<string, { csm: string; actionPlan: string; status: string }>>({});
  const [savingRow, setSavingRow] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"ruby" | "emerald" | "topaz" | "large_deals" | "all">("all");
  const [accountSearch, setAccountSearch] = useState("");
  const [groupBy, setGroupBy] = useState<"parent" | "account">("parent");
  const [selectedQuarter, setSelectedQuarter] = useState<string>("all");
  const [quarterSetFromTenant, setQuarterSetFromTenant] = useState(false);
  const [sortField, setSortField] = useState<RubySortField>("totalArr");
  const [sortDir, setSortDir] = useState<RubySortDir>("desc");
  const [visibleFilters, setVisibleFilters] = useState<string[]>(loadRubyVisibleFilters);
  const [activeFilters, setActiveFilters] = useState<Record<string, string[]>>({});
  const [expandedAccounts, setExpandedAccounts] = useState<Set<string>>(new Set());
  const [agentOutputDialogOpen, setAgentOutputDialogOpen] = useState(false);
  const [agentOutput, setAgentOutput] = useState<{ title: string; output: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const { data: tenant } = useQuery<any>({ queryKey: ["/api/tenant"] });
  const fiscalYearStart = tenant?.fiscalYearStart || "jan";
  const quarters = useMemo(() => generateFiscalQuarters(fiscalYearStart), [fiscalYearStart]);
  const currentRubyQ = quarters.find(q => q.isCurrent);

  useEffect(() => {
    if (tenant && currentRubyQ && !quarterSetFromTenant) {
      setSelectedQuarter(currentRubyQ.value);
      setQuarterSetFromTenant(true);
    }
  }, [tenant, currentRubyQ, quarterSetFromTenant]);

  const activeQuarter = selectedQuarter || "all";
  const selectedQ = activeQuarter !== "all" ? quarters.find(q => q.value === activeQuarter) : null;

  const queryKey = selectedQ
    ? ["/api/ruby/accounts", { quarterStart: selectedQ.start, quarterEnd: selectedQ.end, groupBy }]
    : ["/api/ruby/accounts", { groupBy }];

  const { data, isLoading, isFetching } = useQuery<{ threshold: number; topazThreshold: number; dealThreshold: number; accounts: AccountEntry[]; emeraldAccounts: AccountEntry[]; topazAccounts: AccountEntry[]; largeDealsAccounts: AccountEntry[]; allAccounts: AccountEntry[]; scopeLevel?: string }>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("groupBy", groupBy);
      if (selectedQ) {
        params.set("quarterStart", selectedQ.start);
        params.set("quarterEnd", selectedQ.end);
      }
      const res = await authFetch(`/api/ruby/accounts?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load accounts");
      return res.json();
    },
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  const { data: allAssignments } = useQuery<FunctionalAssignment[]>({
    queryKey: ["/api/account-assignments"],
    staleTime: 120_000,
  });

  const { data: swatTeams = [] } = useQuery<any[]>({
    queryKey: ["/api/swat-teams"],
    staleTime: 120_000,
  });

  const assignmentsByAccount = useMemo(() => {
    const map: Record<string, FunctionalAssignment[]> = {};
    (allAssignments || []).forEach(a => {
      if (!map[a.accountKey]) map[a.accountKey] = [];
      map[a.accountKey].push(a);
    });
    return map;
  }, [allAssignments]);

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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/ruby/accounts"] }),
  });

  const assignmentMutation = useMutation({
    mutationFn: async (body: any) => apiRequest("POST", "/api/account-assignments", body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/account-assignments"] }),
  });

  const { data: agentTemplates = [] } = useQuery<any[]>({
    queryKey: ["/api/agent-actions/templates"],
    staleTime: 300_000,
  });

  const { data: myPersona } = useQuery<any>({
    queryKey: ["/api/me/persona"],
    staleTime: 300_000,
  });

  const territoryAgents = useMemo(() => {
    const active = agentTemplates.filter((t: any) => t.agentType === "territory" && t.isActive);
    const personaId = myPersona?.persona?.id;
    const allowedAgentIds: number[] = myPersona?.persona?.allowedAgentIds || [];
    return active.filter((t: any) => {
      if (allowedAgentIds.length > 0 && !allowedAgentIds.includes(t.id)) return false;
      if (t.allowedPersonaIds && t.allowedPersonaIds.length > 0 && personaId) {
        return t.allowedPersonaIds.includes(personaId);
      }
      if (t.allowedPersonaIds && t.allowedPersonaIds.length > 0 && !personaId) return false;
      return true;
    });
  }, [agentTemplates, myPersona]);

  const territoryAgentMutation = useMutation({
    mutationFn: async ({ templateId, accounts }: { templateId: number; accounts: any[] }) => {
      const res = await apiRequest("POST", "/api/agent-actions/execute-territory", {
        templateId,
        accounts: accounts.map(a => ({
          id: a.ultimateParentIdLong,
          name: a.ultimateParentName,
          totalArr: a.totalArr,
          pipelineSum: a.pipelineSum,
          tier: a.tier,
          products: a.products,
          csm: a.csm,
          ae: a.ae,
          geo: a.geo,
          area: a.area,
        })),
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      setAgentOutput({ title: data.templateName || "Agent Output", output: data.outputText });
      setAgentOutputDialogOpen(true);
      toast({ title: "Agent completed", description: `Analyzed ${data.targetName}` });
    },
    onError: (e: any) => {
      toast({ title: "Agent failed", description: e.message, variant: "destructive" });
    },
  });

  const handleRunTerritoryAgent = (agent: any) => {
    if (agent.category === "sell_more") {
      navigate("/app/sell-more?generate=true");
      return;
    }
    if (displayAccounts.length === 0) {
      toast({ title: "No accounts", description: "No accounts are currently displayed to analyze.", variant: "destructive" });
      return;
    }
    territoryAgentMutation.mutate({ templateId: agent.id, accounts: displayAccounts.slice(0, 50) });
  };

  const handleCopyAgentOutput = () => {
    if (agentOutput?.output) {
      navigator.clipboard.writeText(agentOutput.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleEdit = (account: AccountEntry) => {
    setEditingRow(account.ultimateParentIdLong);
    setEditValues(prev => ({
      ...prev,
      [account.ultimateParentIdLong]: { csm: account.csm, actionPlan: account.actionPlan, status: account.status },
    }));
  };

  const handleSave = async (account: AccountEntry) => {
    const vals = editValues[account.ultimateParentIdLong];
    if (!vals) return;
    setSavingRow(account.ultimateParentIdLong);
    try {
      await saveMutation.mutateAsync({ account, csm: vals.csm, actionPlan: vals.actionPlan, status: vals.status });
      setEditingRow(null);
    } finally {
      setSavingRow(null);
    }
  };

  const handleSaveAssignment = (account: AccountEntry, functionType: string, action: string, personName: string, personEmail: string, notes: string) => {
    assignmentMutation.mutate({
      accountKey: account.ultimateParentIdLong,
      accountName: account.ultimateParentName,
      functionType,
      action,
      assignedPersonName: personName,
      assignedPersonEmail: personEmail || null,
      notes: notes || null,
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedAccounts(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const rubyAccounts = data?.accounts ?? [];
  const emeraldAccounts = data?.emeraldAccounts ?? [];
  const topazAccounts = data?.topazAccounts ?? [];
  const largeDealsAccounts = data?.largeDealsAccounts ?? [];
  const threshold = data?.threshold ?? 100000;
  const topazThreshold = data?.topazThreshold ?? 100000;
  const dealThreshold = data?.dealThreshold ?? 100000;

  const allAccounts = data?.allAccounts ?? [];

  const accountScopeLevel = data?.scopeLevel || "global";
  const scopedFilterColumns = useMemo(() => {
    const hiddenByScope: Record<string, string[]> = {
      area: ["geo"],
      region: ["geo", "area"],
      territory: ["geo", "area", "territory"],
    };
    const hidden = hiddenByScope[accountScopeLevel] || [];
    return RUBY_FILTER_COLUMNS.filter(c => !hidden.includes(c.key));
  }, [accountScopeLevel]);

  useEffect(() => {
    const allowedKeys = scopedFilterColumns.map(c => c.key);
    setVisibleFilters(prev => {
      const reconciled = prev.filter(k => allowedKeys.includes(k));
      if (reconciled.length === prev.length) return prev;
      return reconciled.length > 0 ? reconciled : allowedKeys.slice(0, 4);
    });
  }, [scopedFilterColumns]);

  const filterOptionValues = useMemo(() => {
    const tabAccounts = activeTab === "ruby" ? rubyAccounts : activeTab === "emerald" ? emeraldAccounts : activeTab === "large_deals" ? largeDealsAccounts : activeTab === "all" ? allAccounts : topazAccounts;
    const opts: Record<string, string[]> = {};
    const sets: Record<string, Set<string>> = { geo: new Set(), area: new Set(), territory: new Set(), status: new Set(), csm: new Set(), tier: new Set(), stage: new Set(), forecastCategory: new Set() };
    tabAccounts.forEach(a => {
      if (a.geo) sets.geo.add(a.geo);
      if (a.area) sets.area.add(a.area);
      if (a.territory) sets.territory.add(a.territory);
      if (a.status) sets.status.add(STATUS_OPTIONS.find(s => s.value === a.status)?.label || a.status);
      if (a.csm) sets.csm.add(a.csm);
      sets.tier.add(a.tier);
      if (a.stages) a.stages.forEach(s => sets.stage.add(s));
      if (a.forecastCategories) a.forecastCategories.forEach(fc => sets.forecastCategory.add(fc));
    });
    Object.keys(sets).forEach(k => { opts[k] = Array.from(sets[k]).sort(); });
    return opts;
  }, [activeTab, rubyAccounts, emeraldAccounts, topazAccounts, largeDealsAccounts, allAccounts]);

  const handleSort = (field: RubySortField) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("desc"); }
  };

  const handleFilterChange = (key: string, values: string[]) => {
    setActiveFilters(prev => {
      const next = { ...prev };
      if (values.length === 0) delete next[key];
      else next[key] = values;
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
    if (activeFilters.stage?.length) filtered = filtered.filter(a => (a.stages || []).some(s => activeFilters.stage.includes(s)));
    if (activeFilters.forecastCategory?.length) filtered = filtered.filter(a => (a.forecastCategories || []).some(fc => activeFilters.forecastCategory.includes(fc)));
    return filtered;
  }, [activeFilters]);

  const filteredRuby = useMemo(() => applyFiltersToList(rubyAccounts), [rubyAccounts, applyFiltersToList]);
  const filteredEmerald = useMemo(() => applyFiltersToList(emeraldAccounts), [emeraldAccounts, applyFiltersToList]);
  const filteredTopaz = useMemo(() => applyFiltersToList(topazAccounts), [topazAccounts, applyFiltersToList]);
  const filteredLargeDeals = useMemo(() => applyFiltersToList(largeDealsAccounts), [largeDealsAccounts, applyFiltersToList]);
  const filteredAll = useMemo(() => applyFiltersToList(allAccounts), [allAccounts, applyFiltersToList]);

  const displayAccounts = useMemo(() => {
    let accounts = activeTab === "ruby" ? filteredRuby : activeTab === "emerald" ? filteredEmerald : activeTab === "large_deals" ? filteredLargeDeals : activeTab === "all" ? filteredAll : filteredTopaz;
    if (accountSearch.trim()) {
      const q = accountSearch.trim().toLowerCase();
      accounts = accounts.filter(a => a.ultimateParentName.toLowerCase().includes(q));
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
  }, [activeTab, filteredRuby, filteredEmerald, filteredTopaz, filteredLargeDeals, filteredAll, sortField, sortDir, accountSearch]);

  const PAGE_SIZE = 50;
  const [currentPage, setCurrentPage] = useState(0);

  useEffect(() => {
    setCurrentPage(0);
  }, [activeTab, activeFilters, accountSearch, sortField, sortDir]);

  const paginatedAccounts = useMemo(() => {
    const start = currentPage * PAGE_SIZE;
    return displayAccounts.slice(start, start + PAGE_SIZE);
  }, [displayAccounts, currentPage]);

  const totalPages = Math.ceil(displayAccounts.length / PAGE_SIZE);

  const totalArr = useMemo(() => displayAccounts.reduce((s, a) => s + a.totalArr, 0), [displayAccounts]);
  const totalIarr = useMemo(() => displayAccounts.reduce((s, a) => s + a.pipelineSum, 0), [displayAccounts]);

  const tierSummaries = useMemo(() => ({
    rubyArr: filteredRuby.reduce((s, a) => s + a.totalArr, 0),
    rubyPipeline: filteredRuby.reduce((s, a) => s + a.pipelineSum, 0),
    emeraldArr: filteredEmerald.reduce((s, a) => s + a.totalArr, 0),
    emeraldPipeline: filteredEmerald.reduce((s, a) => s + a.pipelineSum, 0),
    topazArr: filteredTopaz.reduce((s, a) => s + a.totalArr, 0),
    topazPipeline: filteredTopaz.reduce((s, a) => s + a.pipelineSum, 0),
    largeDealsArr: filteredLargeDeals.reduce((s, a) => s + a.totalArr, 0),
    largeDealsPipeline: filteredLargeDeals.reduce((s, a) => s + a.pipelineSum, 0),
    allArr: filteredAll.reduce((s, a) => s + a.totalArr, 0),
    allPipeline: filteredAll.reduce((s, a) => s + a.pipelineSum, 0),
  }), [filteredRuby, filteredEmerald, filteredTopaz, filteredLargeDeals, filteredAll]);

  const getStatusBadge = useCallback((status: string) => {
    const opt = STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
    const Icon = opt.icon;
    return <Badge variant="outline" className={`${opt.color} gap-1`}><Icon className="h-3 w-3" />{opt.label}</Badge>;
  }, []);

  const tabConfig = [
    { key: "large_deals" as const, label: "Large Deals", desc: `Forecast >= ${formatCurrency(dealThreshold)}`, count: filteredLargeDeals.length },
    { key: "ruby" as const, label: "Ruby", desc: "Negative pipeline", count: filteredRuby.length },
    { key: "emerald" as const, label: "Emerald", desc: "Positive pipeline", count: filteredEmerald.length },
    { key: "topaz" as const, label: "Topaz", desc: "Stagnant (<3%)", count: filteredTopaz.length },
    { key: "all" as const, label: "All Accounts", desc: "All account tiers", count: filteredAll.length },
  ];

  const activeTabLabel = tabConfig.find(t => t.key === activeTab)?.label || "Ruby";
  const rawTotal = activeTab === "ruby" ? rubyAccounts.length : activeTab === "emerald" ? emeraldAccounts.length : activeTab === "large_deals" ? largeDealsAccounts.length : activeTab === "all" ? allAccounts.length : topazAccounts.length;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2" data-testid="text-ruby-title">
            <Gem className="h-8 w-8 text-rose-500" />
            Account Management
          </h1>
          <p className="text-muted-foreground">
            Ruby: negative pipeline &middot; Emerald: positive pipeline &middot; Topaz: stagnant (&lt;3% of $ARR)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 border rounded-md p-0.5 bg-background">
            <Button variant={groupBy === "parent" ? "default" : "ghost"} size="sm" className="h-7 text-xs px-2.5" onClick={() => setGroupBy("parent")} data-testid="btn-ruby-group-parent">Parent Account</Button>
            <Button variant={groupBy === "account" ? "default" : "ghost"} size="sm" className="h-7 text-xs px-2.5" onClick={() => setGroupBy("account")} data-testid="btn-ruby-group-account">Account</Button>
          </div>
          <div className="h-5 w-px bg-border" />
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <Select value={activeQuarter} onValueChange={setSelectedQuarter}>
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

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {(() => {
          const viewOptions = [
            { value: "all" as const, label: "All Accounts", count: filteredAll.length, icon: Users, iconBg: "bg-slate-100", iconColor: "text-slate-600", labelColor: "text-slate-700", ringColor: "ring-slate-500" },
            { value: "large_deals" as const, label: "Large Deals", count: filteredLargeDeals.length, icon: TrendingUp, iconBg: "bg-indigo-100", iconColor: "text-indigo-600", labelColor: "text-indigo-700", ringColor: "ring-indigo-500" },
          ];
          const currentView = viewOptions.find(v => v.value === activeTab) || viewOptions[0];
          const isActive = activeTab === "all" || activeTab === "large_deals";
          const viewArr = activeTab === "large_deals" ? tierSummaries.largeDealsArr : tierSummaries.allArr;
          const viewPipeline = activeTab === "large_deals" ? tierSummaries.largeDealsPipeline : tierSummaries.allPipeline;
          const ViewIcon = currentView.icon;
          return (
            <Card className={`transition-all ${isActive ? `ring-2 ${currentView.ringColor} shadow-md` : "border-dashed cursor-pointer hover:shadow-md hover:border-muted-foreground/30"}`} data-testid="button-tab-dynamic">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className={`p-2 rounded-lg ${currentView.iconBg}`}><ViewIcon className={`h-5 w-5 ${currentView.iconColor}`} /></div>
                  <div className="flex-1">
                    <Select value={activeTab === "large_deals" || activeTab === "all" ? activeTab : "all"} onValueChange={v => setActiveTab(v as any)}>
                      <SelectTrigger className="border-0 p-0 h-auto shadow-none font-semibold text-sm" data-testid="select-dynamic-view">
                        <p className={`text-sm font-semibold ${currentView.labelColor}`}>{currentView.label}</p>
                      </SelectTrigger>
                      <SelectContent>
                        {viewOptions.map(opt => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label} ({opt.count})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">{activeTab === "large_deals" ? `Forecast >= ${formatCurrency(dealThreshold)}` : "All account tiers"}</p>
                  </div>
                  <Badge variant="secondary" className="text-sm font-bold">{currentView.count}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-muted/50 rounded-md px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{activeTab === "large_deals" ? "Forecast" : "$ARR"}</p>
                    <p className="text-sm font-bold tabular-nums">{formatCurrency(viewArr)}</p>
                  </div>
                  <div className="bg-muted/50 rounded-md px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Pipeline</p>
                    <p className="text-sm font-bold tabular-nums">{formatCurrency(viewPipeline)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })()}
        {[
          { key: "ruby" as const, label: "Ruby", desc: "Negative pipeline", icon: Gem, ringColor: "ring-rose-500", iconBg: "bg-rose-100", iconColor: "text-rose-600", labelColor: "text-rose-700", count: filteredRuby.length, arr: tierSummaries.rubyArr, iarr: tierSummaries.rubyPipeline },
          { key: "emerald" as const, label: "Emerald", desc: "Positive pipeline", icon: Diamond, ringColor: "ring-emerald-500", iconBg: "bg-emerald-100", iconColor: "text-emerald-600", labelColor: "text-emerald-700", count: filteredEmerald.length, arr: tierSummaries.emeraldArr, iarr: tierSummaries.emeraldPipeline },
          { key: "topaz" as const, label: "Topaz", desc: "Stagnant (<3%)", icon: CircleDot, ringColor: "ring-amber-500", iconBg: "bg-amber-100", iconColor: "text-amber-600", labelColor: "text-amber-700", count: filteredTopaz.length, arr: tierSummaries.topazArr, iarr: tierSummaries.topazPipeline },
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <Card key={tab.key} className={`cursor-pointer transition-all hover:shadow-md ${activeTab === tab.key ? `ring-2 ${tab.ringColor} shadow-md` : "hover:border-muted-foreground/30"}`} onClick={() => setActiveTab(tab.key)} data-testid={`button-tab-${tab.key}`}>
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className={`p-2 rounded-lg ${tab.iconBg}`}><Icon className={`h-5 w-5 ${tab.iconColor}`} /></div>
                  <div>
                    <p className={`text-sm font-semibold ${tab.labelColor}`}>{tab.label}</p>
                    <p className="text-xs text-muted-foreground">{tab.desc}</p>
                  </div>
                  <Badge variant="secondary" className="ml-auto text-sm font-bold">{tab.count}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-muted/50 rounded-md px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">$ARR</p>
                    <p className="text-sm font-bold tabular-nums">{formatCurrency(tab.arr)}</p>
                  </div>
                  <div className="bg-muted/50 rounded-md px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Pipeline</p>
                    <p className="text-sm font-bold tabular-nums">{formatCurrency(tab.iarr)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {territoryAgents.length > 0 && (
        <Card className="border-indigo-200 dark:border-indigo-800/50 bg-gradient-to-r from-indigo-50/50 to-slate-50/50 dark:from-indigo-950/20 dark:to-slate-950/20">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/40">
                  <Bot className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">Territory Agent Library</p>
                  <p className="text-xs text-muted-foreground">Run AI agents across {displayAccounts.length} visible accounts</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {territoryAgentMutation.isPending && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Analyzing accounts...</span>
                  </div>
                )}
                {territoryAgents.map((agent: any) => (
                  <Button
                    key={agent.id}
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 border-indigo-200 dark:border-indigo-700 hover:bg-indigo-100 dark:hover:bg-indigo-900/40"
                    onClick={() => handleRunTerritoryAgent(agent)}
                    disabled={territoryAgentMutation.isPending || displayAccounts.length === 0}
                    data-testid={`btn-run-territory-agent-${agent.id}`}
                  >
                    <Zap className="h-3.5 w-3.5 text-indigo-600" />
                    {agent.name}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={agentOutputDialogOpen} onOpenChange={setAgentOutputDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-indigo-600" />
              {agentOutput?.title || "Agent Output"}
            </DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Button
              variant="ghost"
              size="sm"
              className="absolute top-2 right-2 h-8 gap-1.5"
              onClick={handleCopyAgentOutput}
              data-testid="btn-copy-agent-output"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <div className="bg-muted/50 rounded-lg p-4 mt-2">
              <pre className="whitespace-pre-wrap text-sm font-mono leading-relaxed">{agentOutput?.output}</pre>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  className="h-9 w-[280px] pl-8 text-sm"
                  placeholder="Search account name..."
                  value={accountSearch}
                  onChange={e => setAccountSearch(e.target.value)}
                  data-testid="input-account-search"
                />
                {accountSearch && (
                  <button className="absolute right-2 top-1/2 -translate-y-1/2" onClick={() => setAccountSearch("")} data-testid="button-clear-account-search">
                    <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeFilterCount > 0 && (
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-muted-foreground" onClick={() => setActiveFilters({})} data-testid="ruby-button-clear-all-filters">
                  <X className="h-3 w-3" /> Clear {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""}
                </Button>
              )}
            </div>
          </div>
          <CardDescription className="flex items-center gap-2">
            {activeTabLabel} accounts &middot; Click a row to view details. Expand rows to assign functional owners.
            {isFetching && data && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
          </CardDescription>
          <div className="flex items-center gap-2 flex-wrap mt-2">
            {visibleFilters.map(fKey => {
              const col = scopedFilterColumns.find(c => c.key === fKey);
              if (!col) return null;
              return <RubyMultiSelectFilter key={fKey} label={col.label} filterKey={fKey} options={filterOptionValues[fKey] || []} selected={activeFilters[fKey] || []} onChange={handleFilterChange} />;
            })}
            <RubyFilterCustomizer visibleFilters={visibleFilters} onToggle={handleToggleVisibleFilter} columns={scopedFilterColumns} />
            {displayAccounts.length !== rawTotal && (
              <span className="text-xs text-muted-foreground ml-2">Showing {displayAccounts.length} of {rawTotal}</span>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading && !data ? (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[30px]"></TableHead>
                    <TableHead className="w-[180px]">Account Name</TableHead>
                    <TableHead className="w-[100px] text-right">$ARR</TableHead>
                    <TableHead className="w-[100px] text-right">Pipeline</TableHead>
                    <TableHead className="w-[80px]"></TableHead>
                    <TableHead className="w-[75px]"></TableHead>
                    <TableHead className="w-[55px]"></TableHead>
                    <TableHead className="w-[75px]"></TableHead>
                    <TableHead className="w-[70px]"></TableHead>
                    <TableHead className="w-[60px]"></TableHead>
                    <TableHead className="w-[90px]">CSM</TableHead>
                    <TableHead className="w-[100px]">Status</TableHead>
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><div className="h-4 w-4 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell><div className="h-4 w-32 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell className="text-right"><div className="h-4 w-16 rounded bg-muted animate-pulse ml-auto" /></TableCell>
                      <TableCell className="text-right"><div className="h-4 w-16 rounded bg-muted animate-pulse ml-auto" /></TableCell>
                      <TableCell><div className="h-4 w-12 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell><div className="h-4 w-12 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell><div className="h-4 w-10 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell><div className="h-4 w-12 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell><div className="h-4 w-12 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell><div className="h-4 w-10 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell><div className="h-4 w-16 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell><div className="h-4 w-20 rounded bg-muted animate-pulse" /></TableCell>
                      <TableCell></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : displayAccounts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Gem className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">No {activeTabLabel} Accounts</p>
              <p className="text-sm">
                {accountSearch.trim()
                  ? `No accounts matching "${accountSearch}" found.`
                  : activeFilterCount > 0
                  ? "No accounts match the current filters."
                  : activeTab === "ruby" ? `No accounts with $ARR >= ${formatCurrency(threshold)} and negative pipeline found.`
                  : activeTab === "emerald" ? `No accounts with $ARR >= ${formatCurrency(threshold)} and positive pipeline found.`
                  : activeTab === "large_deals" ? `No accounts with total forecast >= ${formatCurrency(dealThreshold)} found.`
                  : activeTab === "all" ? "No accounts found."
                  : `No accounts with $ARR >= ${formatCurrency(topazThreshold)} and pipeline < 3% of $ARR found.`}
              </p>
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[30px]"></TableHead>
                    <RubySortableHeader field="ultimateParentName" label="Account Name" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[180px]" />
                    <RubySortableHeader field="totalArr" label={activeTab === "large_deals" ? "Total Forecast" : "$ARR"} currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[100px] text-right" />
                    <RubySortableHeader field="pipelineSum" label="Pipeline" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[100px] text-right" />
                    <TableHead className="w-[80px] text-right text-xs">RPA Unatt.</TableHead>
                    <TableHead className="w-[75px] text-right text-xs">RPA User</TableHead>
                    <TableHead className="w-[55px] text-right text-xs">AI</TableHead>
                    <TableHead className="w-[75px] text-right text-xs">App Test</TableHead>
                    <TableHead className="w-[70px] text-right text-xs">Support</TableHead>
                    <TableHead className="w-[60px] text-right text-xs">Other</TableHead>
                    <RubySortableHeader field="csm" label="CSM" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[90px]" />
                    <RubySortableHeader field="status" label="Status" currentSort={sortField} currentDir={sortDir} onSort={handleSort} className="w-[100px]" />
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedAccounts.map((account) => {
                    const isEditing = editingRow === account.ultimateParentIdLong;
                    const isExpanded = expandedAccounts.has(account.ultimateParentIdLong);
                    const vals = editValues[account.ultimateParentIdLong];
                    const isSaving = savingRow === account.ultimateParentIdLong;
                    const acctAssignments = assignmentsByAccount[account.ultimateParentIdLong] || [];
                    const hasAssignments = acctAssignments.some(a => a.action && a.action !== "");

                    return (
                      <Fragment key={account.ultimateParentIdLong}>
                        <TableRow
                          data-testid={`row-${activeTab}-${account.ultimateParentIdLong}`}
                          className={`${isEditing ? "bg-muted/40" : "cursor-pointer hover:bg-muted/20"}`}
                        >
                          <TableCell className="pr-0">
                            <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={(e) => { e.stopPropagation(); toggleExpand(account.ultimateParentIdLong); }} data-testid={`btn-expand-${account.ultimateParentIdLong}`}>
                              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            </Button>
                          </TableCell>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-1.5">
                              <button
                                className="text-left font-medium text-primary hover:underline"
                                onClick={(e) => { e.stopPropagation(); navigate(`/app/account?key=${encodeURIComponent(account.ultimateParentIdLong)}`); }}
                                data-testid={`link-account-${account.ultimateParentIdLong}`}
                              >
                                {account.ultimateParentName}
                              </button>
                              {hasAssignments && (
                                <Badge variant="secondary" className="text-[9px] h-4 px-1 gap-0.5"><Users className="h-2.5 w-2.5" />{acctAssignments.filter(a => a.action).length}</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums" onClick={() => !isEditing && handleEdit(account)}>{formatCurrency(account.totalArr)}</TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground" onClick={() => !isEditing && handleEdit(account)}>{formatCurrency(account.pipelineSum)}</TableCell>
                          <TableCell className="text-right tabular-nums text-xs text-muted-foreground" onClick={() => !isEditing && handleEdit(account)}>{account.products != null ? formatCurrency(account.products.rpaUnattended ?? 0) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums text-xs text-muted-foreground" onClick={() => !isEditing && handleEdit(account)}>{account.products != null ? formatCurrency(account.products.rpaUser ?? 0) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums text-xs text-muted-foreground" onClick={() => !isEditing && handleEdit(account)}>{account.products != null ? formatCurrency(account.products.ai ?? 0) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums text-xs text-muted-foreground" onClick={() => !isEditing && handleEdit(account)}>{account.products != null ? formatCurrency(account.products.applicationTesting ?? 0) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums text-xs text-muted-foreground" onClick={() => !isEditing && handleEdit(account)}>{account.products != null ? formatCurrency(account.products.support ?? 0) : "—"}</TableCell>
                          <TableCell className="text-right tabular-nums text-xs text-muted-foreground" onClick={() => !isEditing && handleEdit(account)}>{account.products != null ? formatCurrency(account.products.other ?? 0) : "—"}</TableCell>
                          <TableCell onClick={() => !isEditing && handleEdit(account)}>
                            {isEditing ? (
                              <Input value={vals?.csm ?? ""} onChange={e => setEditValues(prev => ({ ...prev, [account.ultimateParentIdLong]: { ...prev[account.ultimateParentIdLong], csm: e.target.value } }))} className="h-8 text-sm" onClick={e => e.stopPropagation()} />
                            ) : (
                              <span className="text-sm">{account.csm || "—"}</span>
                            )}
                          </TableCell>
                          <TableCell onClick={() => !isEditing && handleEdit(account)}>
                            {isEditing ? (
                              <Select value={vals?.status ?? "not_started"} onValueChange={val => setEditValues(prev => ({ ...prev, [account.ultimateParentIdLong]: { ...prev[account.ultimateParentIdLong], status: val } }))}>
                                <SelectTrigger className="h-8 text-xs" onClick={e => e.stopPropagation()}><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {STATUS_OPTIONS.map(opt => <SelectItem key={opt.value} value={opt.value}><span className="flex items-center gap-1.5"><opt.icon className="h-3 w-3" />{opt.label}</span></SelectItem>)}
                                </SelectContent>
                              </Select>
                            ) : (
                              getStatusBadge(account.status)
                            )}
                          </TableCell>
                          <TableCell>
                            {isEditing && (
                              <div className="flex gap-1">
                                <Button size="sm" variant="default" className="h-7 px-2" disabled={isSaving} onClick={e => { e.stopPropagation(); handleSave(account); }}>
                                  {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                                </Button>
                                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={e => { e.stopPropagation(); setEditingRow(null); }}>Cancel</Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                        {isExpanded && (
                          <FunctionalAssignmentRow
                            key={`fn-${account.ultimateParentIdLong}`}
                            account={account}
                            assignments={acctAssignments}
                            onSave={(fn, action, personName, personEmail, notes) => handleSaveAssignment(account, fn, action, personName, personEmail, notes)}
                            isSaving={assignmentMutation.isPending}
                          />
                        )}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 px-1">
              <span className="text-xs text-muted-foreground">
                Showing {currentPage * PAGE_SIZE + 1}–{Math.min((currentPage + 1) * PAGE_SIZE, displayAccounts.length)} of {displayAccounts.length} accounts
              </span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={currentPage === 0} onClick={() => setCurrentPage(0)} data-testid="btn-page-first">First</Button>
                <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={currentPage === 0} onClick={() => setCurrentPage(p => p - 1)} data-testid="btn-page-prev">Prev</Button>
                <span className="text-xs font-medium px-2">Page {currentPage + 1} of {totalPages}</span>
                <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={currentPage >= totalPages - 1} onClick={() => setCurrentPage(p => p + 1)} data-testid="btn-page-next">Next</Button>
                <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={currentPage >= totalPages - 1} onClick={() => setCurrentPage(totalPages - 1)} data-testid="btn-page-last">Last</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {swatTeams.filter((t: any) => t.isActive).length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  Active SWAT Teams
                </CardTitle>
                <CardDescription>Cross-functional war rooms for high-priority accounts</CardDescription>
              </div>
              <Badge variant="outline">{swatTeams.filter((t: any) => t.isActive).length} Active</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              {swatTeams.filter((t: any) => t.isActive).map((team: any) => {
                const statusColors: Record<string, string> = {
                  RED: "bg-red-500",
                  YELLOW: "bg-amber-500",
                  GREEN: "bg-green-500",
                };
                return (
                  <div 
                    key={team.id} 
                    className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/app/swat/${team.id}`)}
                    data-testid={`card-swat-overview-${team.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-3 w-3 rounded-full ${statusColors[team.status] || "bg-gray-400"}`} />
                      <div>
                        <p className="font-semibold text-sm">{team.accountName}</p>
                        <p className="text-xs text-muted-foreground">{team.title}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{team.phase}</span>
                      <Badge variant="outline" className="text-xs capitalize">{team.clientSentiment}</Badge>
                      <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
                        Open <ArrowRight className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

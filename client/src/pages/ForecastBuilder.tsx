import React, { useState, useMemo, useEffect } from "react";
import { EmployeeSearch } from "@/components/EmployeeSearch";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Flag,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  Settings2,
  ChevronDown,
  ChevronRight,
  Timer,
  Loader2,
  CircleDot,
  Filter,
  X,
  ChevronsDownUp,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  DollarSign,
  Calendar,
  Send,
  CheckCircle2,
  FileText,
  MessageSquare,
  ListChecks,
  User,
  Plus,
  Check,
  Clock,
  ExternalLink,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { NearTabsSlot, ActionsSlot } from "./ForecastModule";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";

const MONTH_ABBR_TO_NUM: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
  return `Q${currentQ}-FY${currentFY}`;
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
  const quarters: { value: string; label: string; isCurrent: boolean }[] = [];
  const startOffset = -2;
  for (let i = startOffset; i < startOffset + count; i++) {
    const qIndex = currentQ - 1 + i;
    let qNum = ((qIndex % 4) + 4) % 4 + 1;
    let fyYear = currentFY + Math.floor(qIndex / 4);
    const qStartMonth = fyStartMonth + (qNum - 1) * 3;
    const m1 = qStartMonth % 12;
    const m3 = (qStartMonth + 2) % 12;
    quarters.push({
      value: `Q${qNum}-FY${fyYear}`,
      label: `Q${qNum} FY${fyYear} (${MONTH_NAMES[m1]}-${MONTH_NAMES[m3]})`,
      isCurrent: i === 0,
    });
  }
  return quarters;
}

const fmtComma = (n: number) =>
  Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const fmtDollar = (n: number) => n < 0 ? `($${fmtComma(n)})` : `$${fmtComma(n)}`;

const fmtShort = (n: number) => {
  const abs = Math.abs(n);
  let formatted: string;
  if (abs >= 1_000_000) formatted = `$${(abs / 1_000_000).toFixed(1)}M`;
  else if (abs >= 1_000) formatted = `$${(abs / 1_000).toFixed(0)}K`;
  else formatted = `$${abs.toFixed(0)}`;
  return n < 0 ? `(${formatted})` : formatted;
};

interface OppDetail {
  opportunityId: string;
  name: string;
  stage: string;
  forecastCategory: string;
  iArr: number;
  closeDate: string | null;
  ownerName: string | null;
  riskScore: number;
  nextStep: string | null;
  type: string | null;
  dealType: string | null;
  probability: number | null;
}

interface AccountRow {
  accountKey: string;
  name: string;
  geo: string;
  area: string;
  region: string;
  closedWonBooked: number;
  cwp: number;
  closed: number;
  commit: number;
  probable: number;
  pipeline: number;
  totalForecast: number;
  oppCount: number;
  handicapAmount: number;
  isFlagged: boolean;
  flagNote: string;
  flaggedByName: string;
  flowConversionOverride?: number | null;
  flowPipelineOverride?: number | null;
  flowForecast?: number;
  opportunities?: OppDetail[];
}

interface DealComment {
  id: number;
  accountKey: string;
  content: string;
  authorId: number;
  authorName: string;
  createdAt: string;
}

interface DealActionItem {
  id: number;
  accountKey: string;
  title: string;
  assignedTo: string;
  status: string;
  dueDate: string | null;
  createdByName: string;
  createdAt: string;
  completedAt: string | null;
}

interface FlowSubgroup {
  label: string;
  threshold: number;
  accountCount: number;
  accounts: AccountRow[];
  pipeline: number;
  convertedToGo: number;
  closedAmount: number;
  dealCount: number;
}

interface CategorySummary {
  accounts: AccountRow[];
  totalCWB: number;
  totalCWP: number;
  totalClosed: number;
  totalToGo: number;
  handicapTotal: number;
  adjustedToGo: number;
  total: number;
  openPipeline?: number;
  conversionRate?: number;
  convertedToGo?: number;
  toGoPerDayNeeded?: number;
  runRatePerDay?: number;
  subgroups?: { below50: FlowSubgroup; above50: FlowSubgroup };
}

interface BuilderData {
  settings: { dealThreshold: number; dscThreshold: number; flowConversionRate: number };
  quarterTiming: { daysInQuarter: number; daysElapsed: number; daysRemaining: number; pctElapsed: number; pctRemaining: number };
  scopeLevel?: string;
  filters: { geos: string[]; areas: string[]; regions: string[] };
  largeDeals: CategorySummary;
  flow: CategorySummary;
  largeDsc: CategorySummary;
  smallDsc: CategorySummary;
}


export default function ForecastBuilder() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tenant } = useQuery<any>({ queryKey: ["/api/tenant"] });
  const fiscalYearStart = tenant?.fiscalYearStart || "jan";
  const quarters = useMemo(() => generateFiscalQuarters(fiscalYearStart), [fiscalYearStart]);
  const [selectedQuarter, setSelectedQuarter] = useState<string>("");
  const [quarterSetFromTenant, setQuarterSetFromTenant] = useState(false);
  const currentQ = quarters.find(q => q.isCurrent);

  useEffect(() => {
    if (tenant && currentQ && !quarterSetFromTenant) {
      setSelectedQuarter(currentQ.value);
      setQuarterSetFromTenant(true);
    }
  }, [tenant, currentQ, quarterSetFromTenant]);

  const [localDealThreshold, setLocalDealThreshold] = useState(100000);
  const [localDscThreshold, setLocalDscThreshold] = useState(100000);
  const [localConversionRate, setLocalConversionRate] = useState(50);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [viewMode, setViewMode] = useState<"deal_type" | "to_go">("to_go");

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    ld: false, flow: false, dsc: false, sdsc: false,
    ld_closed: false, ld_togo: false,
    flow_closed: false, flow_togo: false,
    flow_below50: false, flow_above50: false,
    dsc_closed: false, dsc_togo: false,
    sdsc_closed: false, sdsc_togo: false,
    togo_closed: false, togo_ld: false, togo_flow: false, togo_dsc: false, togo_sdsc: false,
  });

  const [geoFilter, setGeoFilter] = useState<string[]>(() => {
    const p = new URLSearchParams(window.location.search);
    return p.get("geo") ? [p.get("geo")!] : [];
  });
  const [areaFilter, setAreaFilter] = useState<string[]>(() => {
    const p = new URLSearchParams(window.location.search);
    return p.get("area") ? [p.get("area")!] : [];
  });
  const [regionFilter, setRegionFilter] = useState<string[]>(() => {
    const p = new URLSearchParams(window.location.search);
    return p.get("region") ? [p.get("region")!] : [];
  });

  const [builderSort, setBuilderSort] = useState<{ cat: string; field: string; dir: 'asc' | 'desc' } | null>(null);

  const [editingHandicap, setEditingHandicap] = useState<{ key: string; cat: string } | null>(null);
  const [handicapValue, setHandicapValue] = useState("");
  const [editingConvRate, setEditingConvRate] = useState(false);
  const [convRateInput, setConvRateInput] = useState("");
  const [editingFlowOverride, setEditingFlowOverride] = useState<{ key: string; mode: "conv" | "pipe" } | null>(null);
  const [flowOverrideValue, setFlowOverrideValue] = useState("");
  const [flowHandicapPct, setFlowHandicapPct] = useState(0);
  const [editingFlowHandicap, setEditingFlowHandicap] = useState(false);
  const [flowHandicapInput, setFlowHandicapInput] = useState("");
  const [flowBelow50ConvRate, setFlowBelow50ConvRate] = useState<number | null>(null);
  const [flowAbove50ConvRate, setFlowAbove50ConvRate] = useState<number | null>(null);
  const [editingFlowBelow50Conv, setEditingFlowBelow50Conv] = useState(false);
  const [editingFlowAbove50Conv, setEditingFlowAbove50Conv] = useState(false);
  const [flowSubConvInput, setFlowSubConvInput] = useState("");

  const filterParams = useMemo(() => {
    const p: string[] = [];
    if (selectedQuarter) p.push(`quarter=${selectedQuarter}`);
    if (geoFilter.length) p.push(`geo=${geoFilter.join(",")}`);
    if (areaFilter.length) p.push(`area=${areaFilter.join(",")}`);
    if (regionFilter.length) p.push(`region=${regionFilter.join(",")}`);
    return p.join("&");
  }, [selectedQuarter, geoFilter, areaFilter, regionFilter]);

  const { data: builderData, isLoading } = useQuery<BuilderData>({
    queryKey: [`/api/forecast-builder/data?${filterParams}`],
    enabled: !!selectedQuarter,
  });

  const { data: historicalCurve } = useQuery<Array<{ dayOfQuarter: number; cumulativePct: number; avgDailyPct: number; quarterCount: number }>>({
    queryKey: ["/api/historical-close/curve"],
  });

  const historicalPct = useMemo(() => {
    if (!historicalCurve || historicalCurve.length === 0 || !builderData?.quarterTiming) return null;
    const day = builderData.quarterTiming.daysElapsed;
    if (day <= 0) return 0;
    const entry = historicalCurve.find(c => c.dayOfQuarter === day);
    if (entry) return Math.round(entry.cumulativePct * 1000) / 10;
    const closest = historicalCurve.reduce((best, c) => {
      if (Math.abs(c.dayOfQuarter - day) < Math.abs(best.dayOfQuarter - day)) return c;
      return best;
    }, historicalCurve[0]);
    return closest ? Math.round(closest.cumulativePct * 1000) / 10 : null;
  }, [historicalCurve, builderData?.quarterTiming]);

  React.useEffect(() => {
    if (builderData?.settings) {
      setLocalDealThreshold(builderData.settings.dealThreshold);
      setLocalDscThreshold(builderData.settings.dscThreshold);
      setLocalConversionRate(builderData.settings.flowConversionRate);
    }
  }, [builderData?.settings]);

  const settingsMutation = useMutation({
    mutationFn: (body: any) => apiRequest("POST", "/api/forecast-builder/settings", body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/forecast-builder/data?${filterParams}`] });
      setSettingsOpen(false);
      toast({ title: "Settings saved" });
    },
  });

  const adjustmentMutation = useMutation({
    mutationFn: (body: any) => apiRequest("POST", "/api/forecast-builder/adjustment", body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/forecast-builder/data?${filterParams}`] });
      setEditingHandicap(null);
      setEditingFlowOverride(null);
      toast({ title: "Adjustment saved" });
    },
  });

  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<AccountRow | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<"details" | "notes">("details");
  const [newComment, setNewComment] = useState("");
  const [newActionTitle, setNewActionTitle] = useState("");
  const [newActionAssignee, setNewActionAssignee] = useState("");
  const [newActionAssigneeEmail, setNewActionAssigneeEmail] = useState("");
  const [newActionAssigneeWorkerId, setNewActionAssigneeWorkerId] = useState("");
  const [newActionDueDate, setNewActionDueDate] = useState("");

  const { data: wsComments = [], refetch: refetchComments } = useQuery<DealComment[]>({
    queryKey: [`/api/deal-workspace/comments/${selectedAccount?.accountKey}`],
    enabled: !!selectedAccount,
  });

  const { data: wsActions = [], refetch: refetchActions } = useQuery<DealActionItem[]>({
    queryKey: [`/api/deal-workspace/actions/${selectedAccount?.accountKey}`],
    enabled: !!selectedAccount,
  });

  const addCommentMutation = useMutation({
    mutationFn: (body: { content: string }) =>
      apiRequest("POST", `/api/deal-workspace/comments/${selectedAccount?.accountKey}`, body),
    onSuccess: () => { refetchComments(); setNewComment(""); },
  });

  const addActionMutation = useMutation({
    mutationFn: (body: { title: string; assignedTo: string; assignedToEmail?: string; assignedToWorkerId?: string; dueDate?: string }) =>
      apiRequest("POST", `/api/deal-workspace/actions/${selectedAccount?.accountKey}`, body),
    onSuccess: () => { refetchActions(); setNewActionTitle(""); setNewActionAssignee(""); setNewActionAssigneeEmail(""); setNewActionAssigneeWorkerId(""); setNewActionDueDate(""); },
  });

  const updateActionMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      apiRequest("PATCH", `/api/deal-workspace/actions/${id}`, { status }),
    onSuccess: () => refetchActions(),
  });

  const submitEstimateMutation = useMutation({
    mutationFn: (body: any) =>
      apiRequest("POST", "/api/forecast-builder/submit-estimate", body),
    onSuccess: () => {
      setSubmitSuccess(true);
      setTimeout(() => setSubmitSuccess(false), 3000);
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === "string" && (key.startsWith("/api/forecast/entries") || key.startsWith("/api/forecast/territories"));
      }});
      toast({ title: "Estimate submitted", description: "Your forecast call has been updated on the Forecast tab." });
    },
    onError: () => {
      toast({ title: "Failed to submit estimate", variant: "destructive" });
    },
  });

  const handleSubmitEstimate = () => {
    if (!selectedQuarter || !builderData) return;

    const topDeals: string[] = [];
    let totalCommit = 0;
    let totalProbable = 0;
    let totalUpside = 0;

    const allCategories = [builderData.largeDeals, builderData.largeDsc, builderData.smallDsc];
    for (const cat of allCategories) {
      if (cat?.accounts) {
        for (const acct of cat.accounts) {
          totalCommit += acct.commit || 0;
          totalProbable += acct.probable || 0;
          totalUpside += (acct as any).upside || 0;
          if (acct.commit + acct.probable > 0) {
            topDeals.push(`${acct.name}: $${Math.round(acct.commit + acct.probable).toLocaleString()}`);
          }
        }
      }
    }

    submitEstimateMutation.mutate({
      quarter: selectedQuarter,
      grandTotal,
      geoFilter,
      areaFilter,
      regionFilter,
      closedWon: Math.round(grandClosed),
      committed: Math.round(totalCommit),
      probable: Math.round(totalProbable),
      upside: Math.round(totalUpside),
      keyDeals: topDeals.slice(0, 15).join("\n"),
      assumptions: `Large Deals: $${Math.round(ldTotal).toLocaleString()}, Flow: $${Math.round(flowTot).toLocaleString()}, Large DSC: $${Math.round(dscTotal).toLocaleString()}, Small DSC: $${Math.round(sdscTotal).toLocaleString()}`,
    });
  };

  const getSubmitLabel = () => {
    if (regionFilter.length > 0) return `Submit as My Call for ${regionFilter.length === 1 ? regionFilter[0] : `${regionFilter.length} Regions`}`;
    if (areaFilter.length > 0) return `Submit as My Call for ${areaFilter.length === 1 ? areaFilter[0] : `${areaFilter.length} Areas`}`;
    if (geoFilter.length > 0) return `Submit as My Call for ${geoFilter.length === 1 ? geoFilter[0] : `${geoFilter.length} Geos`}`;
    return "Submit as My Call (All)";
  };

  const saveSettings = () => {
    settingsMutation.mutate({
      quarter: selectedQuarter,
      dealThreshold: localDealThreshold,
      dscThreshold: localDscThreshold,
      flowConversionRate: localConversionRate,
    });
  };

  const saveConvRate = () => {
    const val = parseFloat(convRateInput);
    if (isNaN(val) || val < 0 || val > 100) return;
    setLocalConversionRate(val);
    settingsMutation.mutate({
      quarter: selectedQuarter,
      dealThreshold: localDealThreshold,
      dscThreshold: localDscThreshold,
      flowConversionRate: val,
    });
    setEditingConvRate(false);
  };

  const saveHandicap = (acct: AccountRow, cat: string) => {
    const val = parseFloat(handicapValue) || 0;
    adjustmentMutation.mutate({
      quarter: selectedQuarter,
      category: cat,
      accountKey: acct.accountKey,
      accountName: acct.name,
      handicapAmount: val,
      isFlagged: acct.isFlagged || val !== 0,
      flagNote: acct.flagNote || undefined,
    });
  };

  const saveFlowOverride = (acct: AccountRow) => {
    if (!editingFlowOverride) return;
    const val = parseFloat(flowOverrideValue);
    if (isNaN(val)) { setEditingFlowOverride(null); return; }
    const isConv = editingFlowOverride.mode === "conv";
    adjustmentMutation.mutate({
      quarter: selectedQuarter,
      category: "flow",
      accountKey: acct.accountKey,
      accountName: acct.name,
      handicapAmount: acct.handicapAmount || 0,
      isFlagged: acct.isFlagged,
      flagNote: acct.flagNote || undefined,
      flowConversionOverride: isConv ? val : (acct.flowConversionOverride ?? null),
      flowPipelineOverride: !isConv ? val : (acct.flowPipelineOverride ?? null),
    });
    setEditingFlowOverride(null);
  };

  const clearFlowOverride = (acct: AccountRow) => {
    adjustmentMutation.mutate({
      quarter: selectedQuarter,
      category: "flow",
      accountKey: acct.accountKey,
      accountName: acct.name,
      handicapAmount: acct.handicapAmount || 0,
      isFlagged: acct.isFlagged,
      flagNote: acct.flagNote || undefined,
      flowConversionOverride: null,
      flowPipelineOverride: null,
    });
  };

  const toggle = (key: string) => setExpanded(prev => ({ ...prev, [key]: !prev[key] }));

  const collapseAll = () => {
    setExpanded({
      ld: false, flow: false, dsc: false, sdsc: false,
      ld_closed: false, ld_togo: false,
      flow_closed: false, flow_togo: false,
      dsc_closed: false, dsc_togo: false,
      sdsc_closed: false, sdsc_togo: false,
      togo_closed: false, togo_ld: false, togo_flow: false, togo_dsc: false, togo_sdsc: false,
    });
  };

  const handleBuilderSort = (cat: string, field: string) => {
    setBuilderSort(prev => {
      if (prev && prev.cat === cat && prev.field === field) {
        if (prev.dir === 'asc') return { cat, field, dir: 'desc' };
        return null;
      }
      return { cat, field, dir: 'asc' };
    });
  };

  const sortAccounts = <T extends AccountRow>(accounts: T[], cat: string, isFlow?: boolean): T[] => {
    if (!builderSort || builderSort.cat !== cat) return accounts;
    const { field, dir } = builderSort;
    const sorted = [...accounts].sort((a, b) => {
      let va: number | string = 0;
      let vb: number | string = 0;
      switch (field) {
        case 'name': va = a.name.toLowerCase(); vb = b.name.toLowerCase(); break;
        case 'cwb': va = a.closedWonBooked; vb = b.closedWonBooked; break;
        case 'cwp': va = a.cwp; vb = b.cwp; break;
        case 'closed': va = a.closed; vb = b.closed; break;
        case 'toGo': va = a.commit + a.probable; vb = b.commit + b.probable; break;
        case 'pipeline': va = a.pipeline; vb = b.pipeline; break;
        case 'handicap': va = a.handicapAmount; vb = b.handicapAmount; break;
        case 'total':
          if (isFlow) {
            const effRateA = a.flowConversionOverride != null ? a.flowConversionOverride : localConversionRate;
            const effPipeA = a.flowPipelineOverride != null ? a.flowPipelineOverride : a.pipeline;
            const fcA = a.flowForecast ?? (effPipeA * (effRateA / 100));
            va = a.closed + fcA;
            const effRateB = b.flowConversionOverride != null ? b.flowConversionOverride : localConversionRate;
            const effPipeB = b.flowPipelineOverride != null ? b.flowPipelineOverride : b.pipeline;
            const fcB = b.flowForecast ?? (effPipeB * (effRateB / 100));
            vb = b.closed + fcB;
          } else {
            va = a.closed + a.commit + a.probable + a.handicapAmount;
            vb = b.closed + b.commit + b.probable + b.handicapAmount;
          }
          break;
        case 'override':
          va = a.flowConversionOverride ?? a.flowPipelineOverride ?? 0;
          vb = b.flowConversionOverride ?? b.flowPipelineOverride ?? 0;
          break;
      }
      if (typeof va === 'string' && typeof vb === 'string') {
        return dir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return dir === 'asc' ? (va as number) - (vb as number) : (vb as number) - (va as number);
    });
    return sorted;
  };

  const SortableBuilderHeader = ({ cat, field, label, align = "right" }: { cat: string; field: string; label: string; align?: "left" | "right" }) => {
    const isActive = builderSort?.cat === cat && builderSort?.field === field;
    const icon = isActive
      ? builderSort!.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />
      : <ArrowUpDown className="size-3 opacity-0 group-hover:opacity-50" />;
    return (
      <th
        className={`${align === "right" ? "text-right" : "text-left"} py-2.5 px-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground cursor-pointer select-none group hover:text-foreground transition-colors`}
        onClick={() => handleBuilderSort(cat, field)}
        data-testid={`sort-${cat}-${field}`}
      >
        <span className={`inline-flex items-center gap-1 ${align === "right" ? "justify-end" : "justify-start"}`}>
          {label}
          {icon}
        </span>
      </th>
    );
  };

  const timing = builderData?.quarterTiming;
  const hasActiveFilters = geoFilter.length > 0 || areaFilter.length > 0 || regionFilter.length > 0;

  const ldCWB = builderData?.largeDeals?.totalCWB ?? 0;
  const ldCWP = builderData?.largeDeals?.totalCWP ?? 0;
  const ldClosed = builderData?.largeDeals?.totalClosed ?? 0;
  const ldToGo = builderData?.largeDeals?.adjustedToGo ?? 0;
  const ldTotal = ldClosed + ldToGo;
  const flowCWB = builderData?.flow?.totalCWB ?? 0;
  const flowCWP = builderData?.flow?.totalCWP ?? 0;
  const flowClosed = builderData?.flow?.totalClosed ?? 0;
  const flowBelow50Pipeline = builderData?.flow?.subgroups?.below50?.pipeline ?? 0;
  const flowAbove50Pipeline = builderData?.flow?.subgroups?.above50?.pipeline ?? 0;
  const effectiveBelow50Rate = flowBelow50ConvRate ?? localConversionRate;
  const effectiveAbove50Rate = flowAbove50ConvRate ?? localConversionRate;
  const flowBelow50Adj = flowBelow50Pipeline * (effectiveBelow50Rate / 100);
  const flowAbove50Adj = flowAbove50Pipeline * (effectiveAbove50Rate / 100);
  const flowToGo = flowBelow50Adj + flowAbove50Adj;
  const flowTot = flowClosed + flowToGo;
  const dscCWB = builderData?.largeDsc?.totalCWB ?? 0;
  const dscCWP = builderData?.largeDsc?.totalCWP ?? 0;
  const dscClosed = builderData?.largeDsc?.totalClosed ?? 0;
  const dscToGo = builderData?.largeDsc?.adjustedToGo ?? 0;
  const dscTotal = dscClosed + dscToGo;
  const sdscCWB = builderData?.smallDsc?.totalCWB ?? 0;
  const sdscCWP = builderData?.smallDsc?.totalCWP ?? 0;
  const sdscClosed = builderData?.smallDsc?.totalClosed ?? 0;
  const sdscToGo = builderData?.smallDsc?.adjustedToGo ?? 0;
  const sdscTotal = sdscClosed + sdscToGo;
  const grandCWB = ldCWB + flowCWB + dscCWB + sdscCWB;
  const grandCWP = ldCWP + flowCWP + dscCWP + sdscCWP;
  const grandClosed = ldClosed + flowClosed + dscClosed + sdscClosed;
  const grandToGo = ldToGo + flowToGo + dscToGo + sdscToGo;
  const grandTotal = grandClosed + grandToGo;

  const renderFilterSelect = (label: string, options: string[], selected: string[], onChange: (v: string[]) => void) => (
    <Select
      value={selected.length === 1 ? selected[0] : selected.length > 1 ? "__multi__" : "__all__"}
      onValueChange={(v) => {
        if (v === "__all__") onChange([]);
        else if (v !== "__multi__") onChange([v]);
      }}
    >
      <SelectTrigger className="h-8 text-xs w-36" data-testid={`filter-${label.toLowerCase()}`}>
        <SelectValue>
          {selected.length === 0 ? `All ${label}` : selected.length === 1 ? selected[0] : `${selected.length} ${label}`}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__all__">All {label}</SelectItem>
        {options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );

  const SortableHeaderCell = ({ cat, field, label, align = "right" }: { cat: string; field: string; label: string; align?: "left" | "right" }) => (
    <td className={`py-1 px-3 text-${align} ${align === "left" ? "pl-12" : ""}`}>
      <span
        className={`text-[10px] uppercase tracking-wider text-muted-foreground cursor-pointer hover:text-foreground inline-flex items-center gap-1 ${align === "right" ? "justify-end" : ""} select-none group`}
        onClick={() => handleBuilderSort(cat, field)}
        data-testid={`sort-${cat}-${field}`}
      >
        {label}
        {builderSort?.cat === cat && builderSort.field === field
          ? builderSort.dir === 'asc' ? <ArrowUp className="size-2.5" /> : <ArrowDown className="size-2.5" />
          : <ArrowUpDown className="size-2.5 opacity-0 group-hover:opacity-50" />}
      </span>
    </td>
  );

  const AccountSortHeaders = ({ cat }: { cat: string }) => (
    <tr className="border-b border-border/20 bg-muted/10">
      <SortableHeaderCell cat={cat} field="name" label="Account" align="left" />
      <SortableHeaderCell cat={cat} field="cwb" label="CWB" />
      <SortableHeaderCell cat={cat} field="cwp" label="CWP" />
      <SortableHeaderCell cat={cat} field="toGo" label="To Go" />
      <SortableHeaderCell cat={cat} field="handicap" label="Handicap" />
      <SortableHeaderCell cat={cat} field="total" label="Total" />
    </tr>
  );

  const FlowSortHeaders = () => (
    <tr className="border-b border-border/20 bg-muted/10">
      <SortableHeaderCell cat="flow" field="name" label="Account" align="left" />
      <SortableHeaderCell cat="flow" field="cwb" label="CWB" />
      <SortableHeaderCell cat="flow" field="cwp" label="CWP" />
      <SortableHeaderCell cat="flow" field="pipeline" label="Pipeline" />
      <SortableHeaderCell cat="flow" field="override" label="Override" />
      <SortableHeaderCell cat="flow" field="total" label="Total" />
    </tr>
  );

  const AccountRows = ({ accounts, cat, showHandicap = true, hideClosed = false, hideToGo = false }: { accounts: AccountRow[]; cat: string; showHandicap?: boolean; hideClosed?: boolean; hideToGo?: boolean }) => (
    <>
      {sortAccounts(accounts, cat).map(acct => {
        const toGo = acct.commit + acct.probable;
        const isEditing = editingHandicap?.key === acct.accountKey && editingHandicap?.cat === cat;
        return (
          <tr key={acct.accountKey} className={`border-b border-border/20 hover:bg-accent/20 text-sm cursor-pointer ${selectedAccount?.accountKey === acct.accountKey ? "bg-accent/30 ring-1 ring-primary/20" : ""}`} onClick={() => { setSelectedAccount(acct); setWorkspaceTab("details"); }} data-testid={`row-acct-${acct.accountKey}`}>
            <td className="py-1.5 px-3 pl-12">
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground">{acct.name}</span>
                {acct.isFlagged && (
                  <Tooltip>
                    <TooltipTrigger><Flag className="size-3 text-amber-500 fill-amber-500" /></TooltipTrigger>
                    <TooltipContent side="top" className="max-w-xs text-xs">
                      <div className="font-semibold">Flagged by {acct.flaggedByName}</div>
                      {acct.flagNote && <div>{acct.flagNote}</div>}
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            </td>
            <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">{hideClosed ? "—" : fmtComma(acct.closedWonBooked)}</td>
            <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">{hideClosed ? "—" : fmtComma(acct.cwp)}</td>
            <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">{hideToGo ? "—" : fmtComma(toGo)}</td>
            <td className="py-1.5 px-3 text-right tabular-nums">
              {hideToGo ? <span className="text-muted-foreground/30">—</span> : showHandicap ? (
                isEditing ? (
                  <div className="flex items-center gap-1 justify-end">
                    <Input
                      type="text"
                      className="h-6 w-20 text-xs text-right tabular-nums"
                      value={handicapValue}
                      onChange={e => setHandicapValue(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") saveHandicap(acct, cat); if (e.key === "Escape") setEditingHandicap(null); }}
                      autoFocus
                      data-testid={`input-handicap-${acct.accountKey}`}
                    />
                  </div>
                ) : (
                  <span
                    className={`cursor-pointer hover:underline text-xs ${acct.handicapAmount < 0 ? "text-red-500" : acct.handicapAmount > 0 ? "text-green-600" : "text-muted-foreground/50"}`}
                    onClick={() => { setEditingHandicap({ key: acct.accountKey, cat }); setHandicapValue(acct.handicapAmount !== 0 ? String(acct.handicapAmount) : ""); }}
                  >
                    {acct.handicapAmount !== 0 ? fmtComma(acct.handicapAmount) : "—"}
                  </span>
                )
              ) : <span className="text-muted-foreground/30">—</span>}
            </td>
            <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">
              {hideToGo ? fmtComma(acct.closed) : hideClosed ? fmtComma(toGo + acct.handicapAmount) : fmtComma(acct.closed + toGo + acct.handicapAmount)}
            </td>
          </tr>
        );
      })}
    </>
  );

  const FlowAccountRows = ({ accounts, hideClosed = false }: { accounts: AccountRow[]; hideClosed?: boolean }) => (
    <>
      {sortAccounts(accounts, 'flow', true).map(acct => {
        const isEditing = editingFlowOverride?.key === acct.accountKey;
        const hasConvOverride = acct.flowConversionOverride != null;
        const hasPipeOverride = acct.flowPipelineOverride != null;
        const hasOverride = hasConvOverride || hasPipeOverride;
        const effectiveRate = hasConvOverride ? acct.flowConversionOverride! : localConversionRate;
        const effectivePipeline = hasPipeOverride ? acct.flowPipelineOverride! : acct.pipeline;
        const forecast = acct.flowForecast ?? (effectivePipeline * (effectiveRate / 100));
        return (
          <tr key={acct.accountKey} className={`border-b border-border/20 hover:bg-accent/20 text-sm cursor-pointer ${selectedAccount?.accountKey === acct.accountKey ? "bg-accent/30 ring-1 ring-primary/20" : ""}`} onClick={() => { setSelectedAccount(acct); setWorkspaceTab("details"); }} data-testid={`row-flow-acct-${acct.accountKey}`}>
            <td className="py-1.5 px-3 pl-12">
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground">{acct.name}</span>
                <span className="text-[10px] text-muted-foreground/60 tabular-nums">pipe: {fmtShort(acct.pipeline)}</span>
              </div>
            </td>
            <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">{hideClosed ? "—" : fmtComma(acct.closedWonBooked)}</td>
            <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">{hideClosed ? "—" : fmtComma(acct.cwp)}</td>
            <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">{fmtComma(acct.pipeline)}</td>
            <td className="py-1.5 px-3 text-right tabular-nums">
              {isEditing ? (
                <div className="flex items-center gap-1 justify-end" onClick={e => e.stopPropagation()}>
                  <Select
                    value={editingFlowOverride.mode}
                    onValueChange={(v: "conv" | "pipe") => {
                      setEditingFlowOverride({ key: acct.accountKey, mode: v });
                      setFlowOverrideValue("");
                    }}
                  >
                    <SelectTrigger className="h-5 w-14 text-[10px] px-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="conv">Conv %</SelectItem>
                      <SelectItem value="pipe">Pipeline $</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="text"
                    className="h-6 w-20 text-xs text-right tabular-nums"
                    value={flowOverrideValue}
                    placeholder={editingFlowOverride.mode === "conv" ? `${localConversionRate}%` : fmtComma(acct.pipeline)}
                    onChange={e => setFlowOverrideValue(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") saveFlowOverride(acct);
                      if (e.key === "Escape") setEditingFlowOverride(null);
                    }}
                    autoFocus
                    data-testid={`input-flow-override-${acct.accountKey}`}
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1 justify-end">
                  <span
                    className={`cursor-pointer hover:underline text-xs ${hasOverride ? "text-blue-600 font-semibold" : "text-muted-foreground/50"}`}
                    onClick={() => {
                      const mode = hasConvOverride ? "conv" : hasPipeOverride ? "pipe" : "conv";
                      const val = hasConvOverride ? String(acct.flowConversionOverride) : hasPipeOverride ? String(acct.flowPipelineOverride) : "";
                      setEditingFlowOverride({ key: acct.accountKey, mode });
                      setFlowOverrideValue(val);
                    }}
                    data-testid={`btn-flow-override-${acct.accountKey}`}
                  >
                    {hasConvOverride ? `${acct.flowConversionOverride}%` : hasPipeOverride ? fmtShort(acct.flowPipelineOverride!) : "—"}
                  </span>
                  {hasOverride && (
                    <button
                      className="text-[10px] text-muted-foreground/50 hover:text-red-500"
                      onClick={e => { e.stopPropagation(); clearFlowOverride(acct); }}
                      data-testid={`btn-clear-flow-override-${acct.accountKey}`}
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              )}
            </td>
            <td className="py-1.5 px-3 text-right tabular-nums text-muted-foreground">
              {hideClosed ? fmtComma(forecast) : fmtComma(acct.closed + forecast)}
            </td>
          </tr>
        );
      })}
    </>
  );

  return (
    <div className="-mx-4 md:-mx-6 px-4 md:px-6 space-y-4" style={{ minHeight: "calc(100vh - 140px)" }} data-testid="page-forecast-builder">
      <NearTabsSlot>
        <div className="inline-flex items-stretch rounded-lg border border-border/60 overflow-hidden shadow-sm bg-muted/30" data-testid="toggle-view-mode">
          <button
            className={`flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
              viewMode === "deal_type" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
            }`}
            onClick={() => setViewMode("deal_type")}
            data-testid="btn-view-deal-type"
          >
            Deal Type
          </button>
          <button
            className={`flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold tracking-tight transition-all duration-200 cursor-pointer border-l border-border/40 ${
              viewMode === "to_go" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
            }`}
            onClick={() => setViewMode("to_go")}
            data-testid="btn-view-to-go"
          >
            To Go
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
            <DropdownMenuItem onClick={() => setSettingsOpen(true)} data-testid="btn-builder-settings">
              <Settings2 className="size-3.5 mr-2" />
              Thresholds
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={collapseAll} data-testid="btn-collapse-all">
              <ChevronsDownUp className="size-3.5 mr-2" />
              Collapse All
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ActionsSlot>
      <div className="flex items-center gap-2 flex-wrap">
        <Select value={selectedQuarter} onValueChange={setSelectedQuarter}>
          <SelectTrigger className="w-[200px] h-8 text-xs" data-testid="select-quarter">
            <Calendar className="h-3 w-3 mr-1 shrink-0" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {quarters.map(q => (
              <SelectItem key={q.value} value={q.value}>
                {q.label} {q.isCurrent && "(Current)"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {builderData?.filters && (
          <>
            <div className="w-px h-5 bg-border/60" />
            <Filter className="size-3.5 text-muted-foreground" />
            {(!builderData.scopeLevel || builderData.scopeLevel === "global" || builderData.scopeLevel === "geo") && renderFilterSelect("Geo", builderData.filters.geos, geoFilter, setGeoFilter)}
            {(!builderData.scopeLevel || builderData.scopeLevel === "global" || builderData.scopeLevel === "geo" || builderData.scopeLevel === "area") && renderFilterSelect("Area", builderData.filters.areas, areaFilter, setAreaFilter)}
            {renderFilterSelect("Region", builderData.filters.regions, regionFilter, setRegionFilter)}
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" className="h-8 text-xs gap-1" onClick={() => { setGeoFilter([]); setAreaFilter([]); setRegionFilter([]); }} data-testid="btn-clear-filters">
                <X className="size-3" /> Clear
              </Button>
            )}
          </>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : builderData ? (
        <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div className="w-full lg:flex-1 lg:min-w-0 space-y-4 overflow-y-auto">
          {timing && (
            <Card className="border-border/60" data-testid="card-quarter-timing">
              <CardContent className="pt-4 pb-3">
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5 w-[72px] shrink-0">
                      <Calendar className="size-3.5 text-muted-foreground" />
                      <span className="text-xs font-semibold text-muted-foreground">Days</span>
                    </div>
                    <div className="flex-1" data-testid="bar-days-elapsed"><Progress value={Math.min(timing.pctElapsed * 100, 100)} className="h-2" /></div>
                    <div className="flex items-center gap-2 text-xs tabular-nums shrink-0">
                      <span data-testid="text-days-elapsed"><span className="font-bold">{timing.daysElapsed}</span><span className="text-muted-foreground">/{timing.daysInQuarter}</span></span>
                      <Badge variant="secondary" className="tabular-nums font-bold text-[10px] px-1.5" data-testid="text-days-pct">{Math.min(Math.round(timing.pctElapsed * 100), 100)}%</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5 w-[72px] shrink-0">
                      <DollarSign className="size-3.5 text-emerald-600" />
                      <span className="text-xs font-semibold text-emerald-700">$ Pace</span>
                    </div>
                    <div className="flex-1" data-testid="bar-dollar-pace">
                      <div className="relative h-2 rounded-full bg-secondary overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500"
                          style={{ width: `${historicalPct !== null ? Math.min(historicalPct, 100) : 0}%` }}
                          data-testid="bar-dollar-pace-fill"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs tabular-nums shrink-0">
                      {historicalPct !== null ? (
                        <>
                          <span className="text-emerald-700 font-semibold" data-testid="text-dollar-pace-label">Historical avg</span>
                          <Badge className="tabular-nums font-bold text-[10px] px-1.5 bg-emerald-100 text-emerald-800 hover:bg-emerald-100" data-testid="text-dollar-pace-pct">{historicalPct}%</Badge>
                        </>
                      ) : (
                        <span className="text-muted-foreground text-[10px]" data-testid="text-dollar-pace-nodata">No data</span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border-border/60 overflow-hidden" data-testid="builder-grid">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse table-fixed" data-testid="builder-table">
                <colgroup>
                  <col className="w-auto" />
                  <col className="w-[100px]" />
                  <col className="w-[100px]" />
                  <col className="w-[120px]" />
                  <col className="w-[100px]" />
                  <col className="w-[110px]" />
                </colgroup>
                <thead>
                  <tr className="bg-muted/40 border-b border-border/60">
                    <th className="text-left py-2.5 px-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Category</th>
                    <th className="text-right py-2.5 px-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">CWB</th>
                    <th className="text-right py-2.5 px-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">CWP</th>
                    <th className="text-right py-2.5 px-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">To Go / Pipeline</th>
                    <th className="text-right py-2.5 px-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Handicap</th>
                    <th className="text-right py-2.5 px-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {viewMode === "deal_type" ? (
                  <>
                  <tr
                    className="border-b border-border/50 bg-green-500/[0.04] cursor-pointer hover:bg-green-500/[0.08] transition-colors"
                    onClick={() => toggle("ld")}
                    data-testid="row-category-ld"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.ld ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <TrendingUp className="size-4 text-green-600" />
                        <span className="font-bold">Large Deals</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">{builderData.largeDeals.accounts.length}</Badge>
                        <span className="text-xs text-muted-foreground">≥ {fmtShort(localDealThreshold)}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(ldCWB)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(ldCWP)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(ldToGo)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-muted-foreground">
                      {builderData.largeDeals.handicapTotal !== 0 ? fmtComma(builderData.largeDeals.handicapTotal) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold">{fmtComma(ldTotal)}</td>
                  </tr>

                  {expanded.ld && (
                    <>
                      <tr
                        className="border-b border-border/30 bg-muted/20 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggle("ld_closed")}
                        data-testid="row-ld-closed"
                      >
                        <td className="py-1.5 px-3 pl-8">
                          <div className="flex items-center gap-2">
                            {expanded.ld_closed ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-semibold text-sm">Closed</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.largeDeals.accounts.filter(a => a.closed !== 0).length}</Badge>
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(ldCWB)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(ldCWP)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(ldClosed)}</td>
                      </tr>
                      {expanded.ld_closed && (
                        <>
                          <AccountSortHeaders cat="large_deals" />
                          <AccountRows accounts={builderData.largeDeals.accounts.filter(a => a.closed !== 0)} cat="large_deals" showHandicap={false} />
                        </>
                      )}

                      <tr
                        className="border-b border-border/30 bg-muted/20 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggle("ld_togo")}
                        data-testid="row-ld-togo"
                      >
                        <td className="py-1.5 px-3 pl-8">
                          <div className="flex items-center gap-2">
                            {expanded.ld_togo ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-semibold text-sm">To Go</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.largeDeals.accounts.filter(a => (a.commit + a.probable) !== 0).length}</Badge>
                            {builderData.largeDeals.accounts.some(a => a.isFlagged) && (
                              <AlertTriangle className="size-3 text-amber-500" />
                            )}
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(builderData.largeDeals.totalToGo)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">
                          {builderData.largeDeals.handicapTotal !== 0 ? fmtComma(builderData.largeDeals.handicapTotal) : "—"}
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(ldToGo)}</td>
                      </tr>
                      {expanded.ld_togo && (
                        <>
                          <AccountSortHeaders cat="large_deals" />
                          <AccountRows accounts={builderData.largeDeals.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0)} cat="large_deals" />
                        </>
                      )}
                    </>
                  )}
                  <tr
                    className="border-b border-border/50 bg-blue-500/[0.04] cursor-pointer hover:bg-blue-500/[0.08] transition-colors"
                    onClick={() => toggle("flow")}
                    data-testid="row-category-flow"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.flow ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <CircleDot className="size-4 text-blue-500" />
                        <span className="font-bold">Flow Business</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">{builderData.flow.accounts.length}</Badge>
                        <span className="text-xs text-muted-foreground">
                          Conv:
                          {editingConvRate ? (
                            <span className="inline-flex items-center gap-1 ml-1" onClick={e => e.stopPropagation()}>
                              <Input
                                type="text"
                                className="h-5 w-12 text-xs text-right tabular-nums inline"
                                value={convRateInput}
                                onChange={e => setConvRateInput(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") saveConvRate(); if (e.key === "Escape") setEditingConvRate(false); }}
                                autoFocus
                                data-testid="input-conv-rate"
                              />
                              <span>%</span>
                            </span>
                          ) : (
                            <span
                              className="ml-1 cursor-pointer hover:underline font-semibold"
                              onClick={e => { e.stopPropagation(); setConvRateInput(String(localConversionRate)); setEditingConvRate(true); }}
                              data-testid="text-conv-rate"
                            >
                              {localConversionRate}%
                            </span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(flowCWB)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(flowCWP)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(builderData.flow.openPipeline ?? 0)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold" data-testid="text-flow-handicap">
                      {(() => {
                        const pipe = builderData.flow.openPipeline ?? 0;
                        const wtdPct = pipe !== 0 ? (flowToGo / pipe * 100) : 0;
                        return (
                          <span className={(flowBelow50ConvRate !== null || flowAbove50ConvRate !== null) ? "text-amber-600" : "text-blue-600"}>
                            {wtdPct.toFixed(1)}%
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold">{fmtComma(flowTot)}</td>
                  </tr>

                  {expanded.flow && (
                    <>
                      <tr
                        className="border-b border-border/30 bg-muted/20 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggle("flow_closed")}
                        data-testid="row-flow-closed"
                      >
                        <td className="py-1.5 px-3 pl-8">
                          <div className="flex items-center gap-2">
                            {expanded.flow_closed ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-semibold text-sm">Closed</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.flow.accounts.filter(a => a.closed !== 0).length}</Badge>
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(flowCWB)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(flowCWP)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(flowClosed)}</td>
                      </tr>
                      {expanded.flow_closed && (
                        <>
                          <FlowSortHeaders />
                          <AccountRows accounts={builderData.flow.accounts.filter(a => a.closed !== 0)} cat="flow" showHandicap={false} />
                        </>
                      )}

                      <tr
                        className="border-b border-border/30 bg-muted/20 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggle("flow_togo")}
                        data-testid="row-flow-togo"
                      >
                        <td className="py-1.5 px-3 pl-8">
                          <div className="flex items-center gap-2">
                            {expanded.flow_togo ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-semibold text-sm">To Go (Converted)</span>
                            {timing && (
                              <span className="text-[10px] text-muted-foreground">
                                Run: {fmtShort(builderData.flow.runRatePerDay ?? 0)}/day vs {fmtShort(builderData.flow.toGoPerDayNeeded ?? 0)}/day needed
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(builderData.flow.openPipeline ?? 0)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">
                          {(() => {
                            const pipe = builderData.flow.openPipeline ?? 0;
                            const wtd = pipe !== 0 ? (flowToGo / pipe * 100) : 0;
                            return <span className={(flowBelow50ConvRate !== null || flowAbove50ConvRate !== null) ? "text-amber-600" : "text-blue-600"}>{wtd.toFixed(1)}%</span>;
                          })()}
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(flowToGo)}</td>
                      </tr>
                      {expanded.flow_togo && builderData.flow.subgroups && (
                        <>
                          {/* ── Below 50% subgroup ── */}
                          <tr
                            className="border-b border-border/20 bg-blue-500/[0.03] cursor-pointer hover:bg-blue-500/[0.06]"
                            onClick={() => toggle("flow_below50")}
                            data-testid="row-flow-below50"
                          >
                            <td className="py-1 px-3 pl-12">
                              <div className="flex items-center gap-2">
                                {expanded.flow_below50 ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                                <span className="font-medium text-xs">{builderData.flow.subgroups.below50.label}</span>
                                <Badge variant="secondary" className="text-[10px]">{builderData.flow.subgroups.below50.accountCount}</Badge>
                              </div>
                            </td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs text-muted-foreground">—</td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs text-muted-foreground">—</td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs">{fmtComma(builderData.flow.subgroups.below50.pipeline)}</td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs">
                              {editingFlowBelow50Conv ? (
                                <form className="inline" onSubmit={(e) => { e.preventDefault(); const v = parseFloat(flowSubConvInput); if (!isNaN(v)) setFlowBelow50ConvRate(v); setEditingFlowBelow50Conv(false); }}>
                                  <input
                                    className="w-14 text-right text-xs bg-background border rounded px-1 py-0.5"
                                    value={flowSubConvInput}
                                    onChange={e => setFlowSubConvInput(e.target.value)}
                                    onBlur={() => { const v = parseFloat(flowSubConvInput); if (!isNaN(v)) setFlowBelow50ConvRate(v); setEditingFlowBelow50Conv(false); }}
                                    autoFocus
                                    data-testid="input-flow-below50-handicap"
                                  />
                                  <span className="text-[10px] ml-0.5">%</span>
                                </form>
                              ) : (
                                <span
                                  className={`cursor-pointer hover:underline font-semibold ${flowBelow50ConvRate !== null ? "text-amber-600" : "text-blue-600"}`}
                                  onClick={(e) => { e.stopPropagation(); setFlowSubConvInput(String(effectiveBelow50Rate)); setEditingFlowBelow50Conv(true); }}
                                  data-testid="text-flow-below50-conv"
                                >
                                  {effectiveBelow50Rate}%
                                </span>
                              )}
                            </td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs font-semibold">{fmtComma(flowBelow50Adj)}</td>
                          </tr>
                          {expanded.flow_below50 && (
                            <>
                              <FlowSortHeaders />
                              <FlowAccountRows accounts={builderData.flow.subgroups.below50.accounts.filter(a => a.pipeline !== 0 || (a.flowForecast ?? 0) !== 0)} />
                            </>
                          )}

                          {/* ── Above 50% subgroup ── */}
                          <tr
                            className="border-b border-border/20 bg-blue-500/[0.03] cursor-pointer hover:bg-blue-500/[0.06]"
                            onClick={() => toggle("flow_above50")}
                            data-testid="row-flow-above50"
                          >
                            <td className="py-1 px-3 pl-12">
                              <div className="flex items-center gap-2">
                                {expanded.flow_above50 ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                                <span className="font-medium text-xs">{builderData.flow.subgroups.above50.label}</span>
                                <Badge variant="secondary" className="text-[10px]">{builderData.flow.subgroups.above50.accountCount}</Badge>
                              </div>
                            </td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs text-muted-foreground">—</td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs text-muted-foreground">—</td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs">{fmtComma(builderData.flow.subgroups.above50.pipeline)}</td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs">
                              {editingFlowAbove50Conv ? (
                                <form className="inline" onSubmit={(e) => { e.preventDefault(); const v = parseFloat(flowSubConvInput); if (!isNaN(v)) setFlowAbove50ConvRate(v); setEditingFlowAbove50Conv(false); }}>
                                  <input
                                    className="w-14 text-right text-xs bg-background border rounded px-1 py-0.5"
                                    value={flowSubConvInput}
                                    onChange={e => setFlowSubConvInput(e.target.value)}
                                    onBlur={() => { const v = parseFloat(flowSubConvInput); if (!isNaN(v)) setFlowAbove50ConvRate(v); setEditingFlowAbove50Conv(false); }}
                                    autoFocus
                                    data-testid="input-flow-above50-handicap"
                                  />
                                  <span className="text-[10px] ml-0.5">%</span>
                                </form>
                              ) : (
                                <span
                                  className={`cursor-pointer hover:underline font-semibold ${flowAbove50ConvRate !== null ? "text-amber-600" : "text-blue-600"}`}
                                  onClick={(e) => { e.stopPropagation(); setFlowSubConvInput(String(effectiveAbove50Rate)); setEditingFlowAbove50Conv(true); }}
                                  data-testid="text-flow-above50-conv"
                                >
                                  {effectiveAbove50Rate}%
                                </span>
                              )}
                            </td>
                            <td className="py-1 px-3 text-right tabular-nums text-xs font-semibold">{fmtComma(flowAbove50Adj)}</td>
                          </tr>
                          {expanded.flow_above50 && (
                            <>
                              <FlowSortHeaders />
                              <FlowAccountRows accounts={builderData.flow.subgroups.above50.accounts.filter(a => a.pipeline !== 0 || (a.flowForecast ?? 0) !== 0)} />
                            </>
                          )}
                        </>
                      )}
                    </>
                  )}

                  {/* ── Large DSC ── */}
                  <tr
                    className="border-b border-border/50 bg-red-500/[0.04] cursor-pointer hover:bg-red-500/[0.08] transition-colors"
                    onClick={() => toggle("dsc")}
                    data-testid="row-category-dsc"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.dsc ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <TrendingDown className="size-4 text-red-500" />
                        <span className="font-bold">Large DSC</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">{builderData.largeDsc.accounts.length}</Badge>
                        <span className="text-xs text-muted-foreground">≥ {fmtShort(localDscThreshold)}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-red-500">{fmtComma(dscCWB)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-red-500">{fmtComma(dscCWP)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-red-500">{fmtComma(dscToGo)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-muted-foreground">
                      {builderData.largeDsc.handicapTotal !== 0 ? fmtComma(builderData.largeDsc.handicapTotal) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold text-red-500">{fmtComma(dscTotal)}</td>
                  </tr>

                  {expanded.dsc && (
                    <>
                      <tr
                        className="border-b border-border/30 bg-muted/20 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggle("dsc_closed")}
                        data-testid="row-dsc-closed"
                      >
                        <td className="py-1.5 px-3 pl-8">
                          <div className="flex items-center gap-2">
                            {expanded.dsc_closed ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-semibold text-sm">Closed</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.largeDsc.accounts.filter(a => a.closed !== 0).length}</Badge>
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(dscCWB)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(dscCWP)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(dscClosed)}</td>
                      </tr>
                      {expanded.dsc_closed && (
                        <>
                          <AccountSortHeaders cat="large_dsc" />
                          <AccountRows accounts={builderData.largeDsc.accounts.filter(a => a.closed !== 0)} cat="large_dsc" showHandicap={false} />
                        </>
                      )}

                      <tr
                        className="border-b border-border/30 bg-muted/20 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggle("dsc_togo")}
                        data-testid="row-dsc-togo"
                      >
                        <td className="py-1.5 px-3 pl-8">
                          <div className="flex items-center gap-2">
                            {expanded.dsc_togo ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-semibold text-sm">To Go</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.largeDsc.accounts.filter(a => (a.commit + a.probable) !== 0).length}</Badge>
                            {builderData.largeDsc.accounts.some(a => a.isFlagged) && (
                              <AlertTriangle className="size-3 text-amber-500" />
                            )}
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(builderData.largeDsc.totalToGo)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">
                          {builderData.largeDsc.handicapTotal !== 0 ? fmtComma(builderData.largeDsc.handicapTotal) : "—"}
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(dscToGo)}</td>
                      </tr>
                      {expanded.dsc_togo && (
                        <>
                          <AccountSortHeaders cat="large_dsc" />
                          <AccountRows accounts={builderData.largeDsc.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0)} cat="large_dsc" />
                        </>
                      )}
                    </>
                  )}

                  {/* ── Small DSC ── */}
                  <tr
                    className="border-b border-border/50 bg-orange-500/[0.04] cursor-pointer hover:bg-orange-500/[0.08] transition-colors"
                    onClick={() => toggle("sdsc")}
                    data-testid="row-category-sdsc"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.sdsc ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <TrendingDown className="size-4 text-orange-500" />
                        <span className="font-bold">Small DSC</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">{builderData.smallDsc.accounts.length}</Badge>
                        <span className="text-xs text-muted-foreground">&lt; {fmtShort(localDscThreshold)}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-orange-500">{fmtComma(sdscCWB)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-orange-500">{fmtComma(sdscCWP)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-orange-500">{fmtComma(sdscToGo)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-muted-foreground">
                      {builderData.smallDsc.handicapTotal !== 0 ? fmtComma(builderData.smallDsc.handicapTotal) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold text-orange-500">{fmtComma(sdscTotal)}</td>
                  </tr>

                  {expanded.sdsc && (
                    <>
                      <tr
                        className="border-b border-border/30 bg-muted/20 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggle("sdsc_closed")}
                        data-testid="row-sdsc-closed"
                      >
                        <td className="py-1.5 px-3 pl-8">
                          <div className="flex items-center gap-2">
                            {expanded.sdsc_closed ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-semibold text-sm">Closed</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.smallDsc.accounts.filter(a => a.closed !== 0).length}</Badge>
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(sdscCWB)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(sdscCWP)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(sdscClosed)}</td>
                      </tr>
                      {expanded.sdsc_closed && (
                        <>
                          <AccountSortHeaders cat="small_dsc" />
                          <AccountRows accounts={builderData.smallDsc.accounts.filter(a => a.closed !== 0)} cat="small_dsc" showHandicap={false} />
                        </>
                      )}

                      <tr
                        className="border-b border-border/30 bg-muted/20 cursor-pointer hover:bg-muted/30"
                        onClick={() => toggle("sdsc_togo")}
                        data-testid="row-sdsc-togo"
                      >
                        <td className="py-1.5 px-3 pl-8">
                          <div className="flex items-center gap-2">
                            {expanded.sdsc_togo ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-semibold text-sm">To Go</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.smallDsc.accounts.filter(a => (a.commit + a.probable) !== 0).length}</Badge>
                            {builderData.smallDsc.accounts.some(a => a.isFlagged) && (
                              <AlertTriangle className="size-3 text-amber-500" />
                            )}
                          </div>
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums text-sm text-muted-foreground">—</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(builderData.smallDsc.totalToGo)}</td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">
                          {builderData.smallDsc.handicapTotal !== 0 ? fmtComma(builderData.smallDsc.handicapTotal) : "—"}
                        </td>
                        <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-sm">{fmtComma(sdscToGo)}</td>
                      </tr>
                      {expanded.sdsc_togo && (
                        <>
                          <AccountSortHeaders cat="small_dsc" />
                          <AccountRows accounts={builderData.smallDsc.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0)} cat="small_dsc" />
                        </>
                      )}
                    </>
                  )}

                  <tr className="bg-foreground/[0.05] border-t-2 border-foreground/20" data-testid="row-grand-total">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        <span className="font-extrabold text-base">Grand Total</span>
                        <Button
                          size="sm"
                          className="h-7 gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                          onClick={handleSubmitEstimate}
                          disabled={submitEstimateMutation.isPending || !builderData}
                          data-testid="btn-submit-estimate"
                        >
                          {submitEstimateMutation.isPending ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : submitSuccess ? (
                            <CheckCircle2 className="size-3" />
                          ) : (
                            <Send className="size-3" />
                          )}
                          {submitSuccess ? "Submitted!" : getSubmitLabel()}
                        </Button>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-extrabold text-base">{fmtComma(grandCWB)}</td>
                    <td className="py-3 px-3 text-right tabular-nums font-extrabold text-base">{fmtComma(grandCWP)}</td>
                    <td className="py-3 px-3 text-right tabular-nums font-extrabold text-base">{fmtComma(grandToGo)}</td>
                    <td className="py-3 px-3 text-right tabular-nums font-bold text-muted-foreground">—</td>
                    <td className="py-3 px-3 text-right tabular-nums font-black text-lg">{fmtComma(grandTotal)}</td>
                  </tr>
                  </>
                  ) : (
                  <>
                  <tr
                    className="border-b border-border/50 bg-emerald-500/[0.04] cursor-pointer hover:bg-emerald-500/[0.08] transition-colors"
                    onClick={() => toggle("togo_closed")}
                    data-testid="row-togo-closed"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.togo_closed ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <span className="font-bold">Closed</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">
                          {(builderData.largeDeals.accounts.filter(a => a.closed !== 0).length) + (builderData.flow.accounts.filter(a => a.closed !== 0).length) + (builderData.largeDsc.accounts.filter(a => a.closed !== 0).length) + (builderData.smallDsc.accounts.filter(a => a.closed !== 0).length)}
                        </Badge>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(grandCWB)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(grandCWP)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold">{fmtComma(grandClosed)}</td>
                  </tr>
                  {expanded.togo_closed && (
                    <>
                      <AccountSortHeaders cat="large_deals" />
                      <AccountRows
                        accounts={[
                          ...builderData.largeDeals.accounts.filter(a => a.closed !== 0),
                          ...builderData.flow.accounts.filter(a => a.closed !== 0),
                          ...builderData.largeDsc.accounts.filter(a => a.closed !== 0),
                          ...builderData.smallDsc.accounts.filter(a => a.closed !== 0),
                        ]}
                        cat="large_deals"
                        showHandicap={false}
                        hideToGo
                      />
                    </>
                  )}

                  <tr
                    className="border-b border-border/50 bg-green-500/[0.04] cursor-pointer hover:bg-green-500/[0.08] transition-colors"
                    onClick={() => toggle("togo_ld")}
                    data-testid="row-togo-ld"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.togo_ld ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <TrendingUp className="size-4 text-green-600" />
                        <span className="font-bold">Large Deals</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">
                          {builderData.largeDeals.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0).length}
                        </Badge>
                        {builderData.largeDeals.accounts.some(a => a.isFlagged) && (
                          <AlertTriangle className="size-3 text-amber-500" />
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(ldToGo)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-muted-foreground">
                      {builderData.largeDeals.handicapTotal !== 0 ? fmtComma(builderData.largeDeals.handicapTotal) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold">{fmtComma(ldToGo)}</td>
                  </tr>
                  {expanded.togo_ld && (
                    <>
                      <AccountSortHeaders cat="large_deals" />
                      <AccountRows accounts={builderData.largeDeals.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0)} cat="large_deals" hideClosed />
                    </>
                  )}

                  <tr
                    className="border-b border-border/50 bg-blue-500/[0.04] cursor-pointer hover:bg-blue-500/[0.08] transition-colors"
                    onClick={() => toggle("togo_flow")}
                    data-testid="row-togo-flow"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.togo_flow ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <CircleDot className="size-4 text-blue-500" />
                        <span className="font-bold">Flow Business</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">{builderData.flow.accounts.filter(a => a.pipeline !== 0 || (a.flowForecast ?? 0) !== 0).length}</Badge>
                        <span className="text-xs text-muted-foreground">
                          Conv:
                          {editingConvRate ? (
                            <span className="inline-flex items-center gap-1 ml-1" onClick={e => e.stopPropagation()}>
                              <Input
                                type="text"
                                className="h-5 w-12 text-xs text-right tabular-nums inline"
                                value={convRateInput}
                                onChange={e => setConvRateInput(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") saveConvRate(); if (e.key === "Escape") setEditingConvRate(false); }}
                                autoFocus
                                data-testid="input-conv-rate-togo"
                              />
                              <span>%</span>
                            </span>
                          ) : (
                            <span
                              className="ml-1 cursor-pointer hover:underline font-semibold"
                              onClick={e => { e.stopPropagation(); setConvRateInput(String(localConversionRate)); setEditingConvRate(true); }}
                              data-testid="text-conv-rate-togo"
                            >
                              {localConversionRate}%
                            </span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(builderData.flow.openPipeline ?? 0)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                      {(() => {
                        const pipe = builderData.flow.openPipeline ?? 0;
                        const wtd = pipe !== 0 ? (flowToGo / pipe * 100) : 0;
                        return <span className={(flowBelow50ConvRate !== null || flowAbove50ConvRate !== null) ? "text-amber-600" : "text-blue-600"}>{wtd.toFixed(1)}%</span>;
                      })()}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold">{fmtComma(flowToGo)}</td>
                  </tr>
                  {expanded.togo_flow && builderData.flow.subgroups && (
                    <>
                      <tr
                        className="border-b border-border/20 bg-blue-500/[0.03] cursor-pointer hover:bg-blue-500/[0.06]"
                        onClick={() => toggle("flow_below50")}
                        data-testid="row-togo-flow-below50"
                      >
                        <td className="py-1 px-3 pl-10">
                          <div className="flex items-center gap-2">
                            {expanded.flow_below50 ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-medium text-xs">{builderData.flow.subgroups.below50.label}</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.flow.subgroups.below50.accountCount}</Badge>
                          </div>
                        </td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs text-muted-foreground">—</td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs text-muted-foreground">—</td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs">{fmtComma(builderData.flow.subgroups.below50.pipeline)}</td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs">
                          {editingFlowBelow50Conv ? (
                            <form className="inline" onSubmit={(e) => { e.preventDefault(); const v = parseFloat(flowSubConvInput); if (!isNaN(v)) setFlowBelow50ConvRate(v); setEditingFlowBelow50Conv(false); }}>
                              <input className="w-14 text-right text-xs bg-background border rounded px-1 py-0.5" value={flowSubConvInput} onChange={e => setFlowSubConvInput(e.target.value)} onBlur={() => { const v = parseFloat(flowSubConvInput); if (!isNaN(v)) setFlowBelow50ConvRate(v); setEditingFlowBelow50Conv(false); }} autoFocus />
                              <span className="text-[10px] ml-0.5">%</span>
                            </form>
                          ) : (
                            <span className={`cursor-pointer hover:underline font-semibold ${flowBelow50ConvRate !== null ? "text-amber-600" : "text-blue-600"}`} onClick={(e) => { e.stopPropagation(); setFlowSubConvInput(String(effectiveBelow50Rate)); setEditingFlowBelow50Conv(true); }}>
                              {effectiveBelow50Rate}%
                            </span>
                          )}
                        </td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs font-semibold">{fmtComma(flowBelow50Adj)}</td>
                      </tr>
                      {expanded.flow_below50 && (
                        <>
                          <FlowSortHeaders />
                          <FlowAccountRows accounts={builderData.flow.subgroups.below50.accounts.filter(a => a.pipeline !== 0 || (a.flowForecast ?? 0) !== 0)} hideClosed />
                        </>
                      )}
                      <tr
                        className="border-b border-border/20 bg-blue-500/[0.03] cursor-pointer hover:bg-blue-500/[0.06]"
                        onClick={() => toggle("flow_above50")}
                        data-testid="row-togo-flow-above50"
                      >
                        <td className="py-1 px-3 pl-10">
                          <div className="flex items-center gap-2">
                            {expanded.flow_above50 ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                            <span className="font-medium text-xs">{builderData.flow.subgroups.above50.label}</span>
                            <Badge variant="secondary" className="text-[10px]">{builderData.flow.subgroups.above50.accountCount}</Badge>
                          </div>
                        </td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs text-muted-foreground">—</td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs text-muted-foreground">—</td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs">{fmtComma(builderData.flow.subgroups.above50.pipeline)}</td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs">
                          {editingFlowAbove50Conv ? (
                            <form className="inline" onSubmit={(e) => { e.preventDefault(); const v = parseFloat(flowSubConvInput); if (!isNaN(v)) setFlowAbove50ConvRate(v); setEditingFlowAbove50Conv(false); }}>
                              <input className="w-14 text-right text-xs bg-background border rounded px-1 py-0.5" value={flowSubConvInput} onChange={e => setFlowSubConvInput(e.target.value)} onBlur={() => { const v = parseFloat(flowSubConvInput); if (!isNaN(v)) setFlowAbove50ConvRate(v); setEditingFlowAbove50Conv(false); }} autoFocus />
                              <span className="text-[10px] ml-0.5">%</span>
                            </form>
                          ) : (
                            <span className={`cursor-pointer hover:underline font-semibold ${flowAbove50ConvRate !== null ? "text-amber-600" : "text-blue-600"}`} onClick={(e) => { e.stopPropagation(); setFlowSubConvInput(String(effectiveAbove50Rate)); setEditingFlowAbove50Conv(true); }}>
                              {effectiveAbove50Rate}%
                            </span>
                          )}
                        </td>
                        <td className="py-1 px-3 text-right tabular-nums text-xs font-semibold">{fmtComma(flowAbove50Adj)}</td>
                      </tr>
                      {expanded.flow_above50 && (
                        <>
                          <FlowSortHeaders />
                          <FlowAccountRows accounts={builderData.flow.subgroups.above50.accounts.filter(a => a.pipeline !== 0 || (a.flowForecast ?? 0) !== 0)} hideClosed />
                        </>
                      )}
                    </>
                  )}

                  <tr
                    className="border-b border-border/50 bg-red-500/[0.04] cursor-pointer hover:bg-red-500/[0.08] transition-colors"
                    onClick={() => toggle("togo_dsc")}
                    data-testid="row-togo-dsc"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.togo_dsc ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <TrendingDown className="size-4 text-red-500" />
                        <span className="font-bold">Large DSC</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">
                          {builderData.largeDsc.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0).length}
                        </Badge>
                        {builderData.largeDsc.accounts.some(a => a.isFlagged) && (
                          <AlertTriangle className="size-3 text-amber-500" />
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(dscToGo)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-muted-foreground">
                      {builderData.largeDsc.handicapTotal !== 0 ? fmtComma(builderData.largeDsc.handicapTotal) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold">{fmtComma(dscToGo)}</td>
                  </tr>
                  {expanded.togo_dsc && (
                    <>
                      <AccountSortHeaders cat="large_dsc" />
                      <AccountRows accounts={builderData.largeDsc.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0)} cat="large_dsc" hideClosed />
                    </>
                  )}

                  <tr
                    className="border-b border-border/50 bg-orange-500/[0.04] cursor-pointer hover:bg-orange-500/[0.08] transition-colors"
                    onClick={() => toggle("togo_sdsc")}
                    data-testid="row-togo-sdsc"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        {expanded.togo_sdsc ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        <TrendingDown className="size-4 text-orange-500" />
                        <span className="font-bold">Small DSC</span>
                        <Badge variant="secondary" className="text-[10px] tabular-nums">
                          {builderData.smallDsc.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0).length}
                        </Badge>
                        {builderData.smallDsc.accounts.some(a => a.isFlagged) && (
                          <AlertTriangle className="size-3 text-amber-500" />
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-muted-foreground">—</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold">{fmtComma(sdscToGo)}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-muted-foreground">
                      {builderData.smallDsc.handicapTotal !== 0 ? fmtComma(builderData.smallDsc.handicapTotal) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-extrabold">{fmtComma(sdscToGo)}</td>
                  </tr>
                  {expanded.togo_sdsc && (
                    <>
                      <AccountSortHeaders cat="small_dsc" />
                      <AccountRows accounts={builderData.smallDsc.accounts.filter(a => (a.commit + a.probable) !== 0 || a.handicapAmount !== 0)} cat="small_dsc" hideClosed />
                    </>
                  )}

                  <tr className="bg-foreground/[0.05] border-t-2 border-foreground/20" data-testid="row-togo-grand-total">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        <span className="font-extrabold text-base">Grand Total</span>
                        <Button
                          size="sm"
                          className="h-7 gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                          onClick={handleSubmitEstimate}
                          disabled={submitEstimateMutation.isPending || !builderData}
                          data-testid="btn-submit-estimate-togo"
                        >
                          {submitEstimateMutation.isPending ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : submitSuccess ? (
                            <CheckCircle2 className="size-3" />
                          ) : (
                            <Send className="size-3" />
                          )}
                          {submitSuccess ? "Submitted!" : getSubmitLabel()}
                        </Button>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-extrabold text-base">{fmtComma(grandCWB)}</td>
                    <td className="py-3 px-3 text-right tabular-nums font-extrabold text-base">{fmtComma(grandCWP)}</td>
                    <td className="py-3 px-3 text-right tabular-nums font-extrabold text-base">{fmtComma(grandToGo)}</td>
                    <td className="py-3 px-3 text-right tabular-nums font-bold text-muted-foreground">—</td>
                    <td className="py-3 px-3 text-right tabular-nums font-black text-lg">{fmtComma(grandTotal)}</td>
                  </tr>
                  </>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-md" data-testid="dialog-builder-settings">
          <DialogHeader>
            <DialogTitle>Builder Thresholds</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <label className="text-sm font-semibold">Large Deal Threshold</label>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-8">$</span>
                <Input
                  type="text"
                  value={fmtComma(localDealThreshold)}
                  onChange={e => setLocalDealThreshold(parseFloat(e.target.value.replace(/,/g, "")) || 0)}
                  data-testid="input-deal-threshold"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">Large DSC Threshold</label>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-8">$</span>
                <Input
                  type="text"
                  value={fmtComma(localDscThreshold)}
                  onChange={e => setLocalDscThreshold(parseFloat(e.target.value.replace(/,/g, "")) || 0)}
                  data-testid="input-dsc-threshold"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">Flow Conversion Rate: {localConversionRate}%</label>
              <Slider
                value={[localConversionRate]}
                onValueChange={v => setLocalConversionRate(v[0])}
                min={0} max={100} step={1}
                data-testid="slider-conversion-rate"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>Cancel</Button>
            <Button onClick={saveSettings} disabled={settingsMutation.isPending} data-testid="btn-save-settings">
              {settingsMutation.isPending && <Loader2 className="size-4 animate-spin mr-2" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="border-border/60 bg-muted/30" data-testid="panel-assumptions">
        <button
          className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-muted/40 transition-colors"
          onClick={() => setSummaryExpanded(!summaryExpanded)}
          data-testid="btn-toggle-summary"
        >
          <span className="font-semibold text-sm flex items-center gap-1.5">
            <FileText className="size-3.5 text-primary" />
            Forecast Summary & Insights
          </span>
          {summaryExpanded ? <ChevronDown className="size-4 text-muted-foreground" /> : <ChevronRight className="size-4 text-muted-foreground" />}
        </button>
        {summaryExpanded && (
          <CardContent className="pt-0 pb-3 space-y-3">
            {builderData ? (() => {
              const ld = builderData.largeDeals;
              const fl = builderData.flow;
              const dsc = builderData.largeDsc;
              const sdsc = builderData.smallDsc;
              const convRate = fl.conversionRate ?? builderData.settings.flowConversionRate;
              const flowPipeline = fl.openPipeline ?? 0;
              const topLargeDeals = [...ld.accounts].sort((a, b) => Math.abs(b.totalForecast) - Math.abs(a.totalForecast)).slice(0, 5);
              const handicappedDeals = [...ld.accounts, ...dsc.accounts, ...sdsc.accounts].filter(a => a.handicapAmount !== 0);
              const allAccts = [...ld.accounts, ...fl.accounts, ...dsc.accounts, ...sdsc.accounts];
              const flaggedDeals = allAccts.filter(a => a.isFlagged);
              const totalHandicap = ld.handicapTotal + (dsc.handicapTotal ?? 0) + (sdsc.handicapTotal ?? 0);
              const totalPipeline = allAccts.reduce((s, a) => s + a.pipeline, 0);
              const topDSC = [...dsc.accounts, ...sdsc.accounts].sort((a, b) => a.totalForecast - b.totalForecast).slice(0, 3);
              const commitAccts = allAccts.filter(a => a.commit > 0).sort((a, b) => b.commit - a.commit).slice(0, 3);
              const closedPct = grandTotal !== 0 ? Math.round((grandClosed / grandTotal) * 100) : 0;
              const ldConcentration = ld.accounts.length > 0 ? (topLargeDeals.slice(0, 3).reduce((s, a) => s + a.totalForecast, 0) / (ld.accounts.reduce((s, a) => s + a.totalForecast, 0) || 1) * 100) : 0;

              const catAccounts = { ld: ld.accounts, flow: fl.accounts, dsc: dsc.accounts, sdsc: sdsc.accounts };
              const groupLevel = regionFilter.length > 0 ? "region" : areaFilter.length > 0 ? "region" : geoFilter.length > 0 ? "area" : "geo";
              const groupLabel = regionFilter.length > 0 ? "Region" : areaFilter.length > 0 ? "Region" : geoFilter.length > 0 ? "Area" : "Geo";
              const getKey = (a: AccountRow) => groupLevel === "geo" ? (a.geo || "Unassigned") : groupLevel === "area" ? (a.area || a.geo || "Unassigned") : (a.region || a.area || "Unassigned");

              type TerritoryData = { closed: number; toGo: number; forecast: number; deals: number; flagged: number; ldCount: number; ldForecast: number; ldToGo: number; flowCount: number; flowForecast: number; flowToGo: number; dscCount: number; dscForecast: number; dscToGo: number; sdscCount: number; sdscForecast: number; sdscToGo: number; topDeal: string; topDealAmt: number; accounts: AccountRow[] };
              const territoryMap = new Map<string, TerritoryData>();
              const emptyTerritory = (): TerritoryData => ({ closed: 0, toGo: 0, forecast: 0, deals: 0, flagged: 0, ldCount: 0, ldForecast: 0, ldToGo: 0, flowCount: 0, flowForecast: 0, flowToGo: 0, dscCount: 0, dscForecast: 0, dscToGo: 0, sdscCount: 0, sdscForecast: 0, sdscToGo: 0, topDeal: "", topDealAmt: 0, accounts: [] });
              const addToTerritory = (a: AccountRow, cat: string) => {
                const key = getKey(a);
                const existing = territoryMap.get(key) || emptyTerritory();
                const acctToGo = a.commit + a.probable + (a.handicapAmount || 0);
                existing.closed += a.closed;
                existing.toGo += acctToGo;
                existing.forecast += a.totalForecast;
                existing.deals += a.oppCount;
                existing.flagged += a.isFlagged ? 1 : 0;
                existing.accounts.push(a);
                if (cat === "ld") { existing.ldCount++; existing.ldForecast += a.totalForecast; existing.ldToGo += acctToGo; }
                else if (cat === "flow") { existing.flowCount++; existing.flowForecast += a.totalForecast; existing.flowToGo += acctToGo; }
                else if (cat === "dsc") { existing.dscCount++; existing.dscForecast += a.totalForecast; existing.dscToGo += acctToGo; }
                else { existing.sdscCount++; existing.sdscForecast += a.totalForecast; existing.sdscToGo += acctToGo; }
                if (Math.abs(a.totalForecast) > Math.abs(existing.topDealAmt)) { existing.topDeal = a.name; existing.topDealAmt = a.totalForecast; }
                territoryMap.set(key, existing);
              };
              catAccounts.ld.forEach(a => addToTerritory(a, "ld"));
              catAccounts.flow.forEach(a => addToTerritory(a, "flow"));
              catAccounts.dsc.forEach(a => addToTerritory(a, "dsc"));
              catAccounts.sdsc.forEach(a => addToTerritory(a, "sdsc"));

              const territories = Array.from(territoryMap.entries())
                .map(([name, d]) => ({ name, ...d }))
                .sort((a, b) => Math.abs(b.forecast) - Math.abs(a.forecast));

              return (
                <>
                  <h3 className="font-semibold text-xs flex items-center gap-1.5">
                    <FileText className="size-3.5 text-primary" />
                    Forecast Assumptions & Key Insights
                  </h3>
                  <div className="text-xs text-muted-foreground leading-relaxed space-y-1.5" data-testid="narrative-summary">
                    <p>
                      <span className="font-medium text-foreground">Total: {fmtShort(grandTotal)}</span>
                      {" "}({fmtShort(grandClosed)} closed + {fmtShort(grandToGo)} to-go
                      {grandTotal !== 0 && <>, {closedPct}% closed</>}). Pipeline: {fmtShort(totalPipeline)}.
                    </p>

                    {topLargeDeals.length > 0 && (
                      <p>
                        <span className="font-medium text-foreground">Large Deals</span> ({ld.accounts.length}, {fmtShort(ldTotal)}): {topLargeDeals.map(d => {
                          const parts = [<React.Fragment key={d.accountKey}>{d.name} {fmtShort(d.totalForecast)}</React.Fragment>];
                          if (d.handicapAmount !== 0) parts.push(<span key={`${d.accountKey}-adj`} className="text-amber-600"> adj {fmtShort(d.handicapAmount)}</span>);
                          if (d.isFlagged) parts.push(<span key={`${d.accountKey}-flag`} className="text-red-500"> !</span>);
                          return parts;
                        }).reduce((acc: React.ReactNode[], parts, i) => {
                          if (i > 0) acc.push(<span key={`sep-${i}`}>, </span>);
                          return [...acc, ...parts];
                        }, [])}
                        {ldConcentration > 40 && <span className="text-amber-600"> — top 3 = {Math.round(ldConcentration)}% of LD (concentration risk)</span>}
                      </p>
                    )}

                    <p>
                      <span className="font-medium text-foreground">Flow</span> ({fl.accounts.length} accts, {fmtShort(flowTot)}): {fmtShort(builderData?.flow?.openPipeline ?? 0)} pipeline → {fmtShort(flowToGo)} to-go
                      {(flowBelow50ConvRate !== null || flowAbove50ConvRate !== null) && (
                        <span className="text-amber-600"> (custom rates: {effectiveBelow50Rate}% / {effectiveAbove50Rate}%)</span>
                      )}
                    </p>

                    {(dsc.accounts.length > 0 || sdsc.accounts.length > 0) && (
                      <p>
                        <span className="font-medium text-foreground">DSC:</span>{" "}
                        {dsc.accounts.length > 0 && `Large ${dsc.accounts.length} accts ${fmtShort(dscTotal)}`}
                        {dsc.accounts.length > 0 && sdsc.accounts.length > 0 && ", "}
                        {sdsc.accounts.length > 0 && `Small ${sdsc.accounts.length} accts ${fmtShort(sdscTotal)}`}
                      </p>
                    )}

                    {commitAccts.length > 0 && (
                      <p>
                        <span className="font-medium text-foreground">Largest Commits:</span>{" "}
                        {commitAccts.map((a, i) => <span key={a.accountKey}>{i > 0 ? ", " : ""}{a.name} ({fmtShort(a.commit)})</span>)}
                      </p>
                    )}

                    {topDSC.length > 0 && (
                      <p>
                        <span className="font-medium text-foreground">Largest DSC Risk:</span>{" "}
                        {topDSC.map((a, i) => <span key={a.accountKey} className="text-red-500">{i > 0 ? ", " : ""}{a.name} ({fmtShort(a.totalForecast)})</span>)}
                      </p>
                    )}

                    {handicappedDeals.length > 0 && (
                      <p>
                        <span className="font-medium text-foreground">Handicaps</span> ({fmtShort(totalHandicap)} net): {handicappedDeals.slice(0, 6).map(d => `${d.name} ${fmtShort(d.handicapAmount)}`).join(", ")}
                        {handicappedDeals.length > 6 && ` +${handicappedDeals.length - 6} more`}
                      </p>
                    )}

                    {flaggedDeals.length > 0 && (
                      <p>
                        <span className="font-medium text-foreground">Flagged</span> ({flaggedDeals.length}): {flaggedDeals.slice(0, 5).map(d => `${d.name} ${fmtShort(d.totalForecast)}`).join(", ")}
                        {flaggedDeals.length > 5 && ` +${flaggedDeals.length - 5} more`}
                      </p>
                    )}

                    {builderData.quarterTiming && (() => {
                      const qt = builderData.quarterTiming;
                      const dailyRate = qt.daysElapsed > 0 ? grandClosed / qt.daysElapsed : 0;
                      const projectedAtRate = grandClosed + dailyRate * qt.daysRemaining;
                      return (
                        <p>
                          <span className="font-medium text-foreground">Pace:</span>{" "}
                          {fmtShort(dailyRate)}/day over {qt.daysElapsed}d elapsed. Projected: {fmtShort(projectedAtRate)} by quarter end ({qt.daysRemaining}d remaining).
                        </p>
                      );
                    })()}

                    {submitSuccess && (
                      <p className="text-emerald-600 font-medium flex items-center gap-1">
                        <CheckCircle2 className="size-3" />
                        Submitted {fmtShort(grandTotal)} as My Call {getSubmitLabel().replace("Submit as My Call", "")}
                      </p>
                    )}
                  </div>

                  {territories.length > 0 && (
                    <div className="border-t border-border/40 pt-3">
                      <h3 className="font-semibold text-xs flex items-center gap-1.5 mb-2">
                        <TrendingUp className="size-3.5 text-primary" />
                        {groupLabel} Summary
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-border/40">
                              <th className="text-left py-1 px-2 font-medium text-muted-foreground">{groupLabel}</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">Closed</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">LDs</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">Flow</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">LDSC</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">SDSC</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">Forecast</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">Deals</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">TG</th>
                              <th className="text-right py-1 px-2 font-medium text-muted-foreground">Flags</th>
                            </tr>
                          </thead>
                          <tbody>
                            {territories.map(r => (
                              <tr key={r.name} className="border-b border-border/20 hover:bg-muted/40">
                                <td className="py-1 px-2 font-medium text-foreground truncate max-w-[140px]">{r.name}</td>
                                <td className="py-1 px-2 text-right tabular-nums">{fmtShort(r.closed)}</td>
                                <td className="py-1 px-2 text-right tabular-nums">{r.ldToGo !== 0 ? fmtShort(r.ldToGo) : <span className="text-muted-foreground/50">—</span>}</td>
                                <td className="py-1 px-2 text-right tabular-nums">{r.flowToGo !== 0 ? fmtShort(r.flowToGo) : <span className="text-muted-foreground/50">—</span>}</td>
                                <td className="py-1 px-2 text-right tabular-nums">{r.dscToGo !== 0 ? fmtShort(r.dscToGo) : <span className="text-muted-foreground/50">—</span>}</td>
                                <td className="py-1 px-2 text-right tabular-nums">{r.sdscToGo !== 0 ? fmtShort(r.sdscToGo) : <span className="text-muted-foreground/50">—</span>}</td>
                                <td className="py-1 px-2 text-right tabular-nums font-medium text-foreground">{fmtShort(r.forecast)}</td>
                                <td className="py-1 px-2 text-right tabular-nums">{r.deals}</td>
                                <td className="py-1 px-2 text-right tabular-nums">{fmtShort(r.toGo)}</td>
                                <td className="py-1 px-2 text-right tabular-nums">
                                  {r.flagged > 0 ? <span className="text-red-500">{r.flagged}</span> : <span className="text-muted-foreground/50">—</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {territories.length > 0 && (
                    <div className="border-t border-border/40 pt-3">
                      <h3 className="font-semibold text-xs flex items-center gap-1.5 mb-2">
                        <CircleDot className="size-3.5 text-primary" />
                        {groupLabel} Detail
                      </h3>
                      <div className="space-y-2.5">
                        {territories.map(t => {
                          const tAccts = t.accounts;
                          const tTopDeals = [...tAccts].sort((a, b) => Math.abs(b.totalForecast) - Math.abs(a.totalForecast)).slice(0, 3);
                          const tFlagged = tAccts.filter(a => a.isFlagged);
                          const tDscRisk = [...tAccts].filter(a => a.totalForecast < 0).sort((a, b) => a.totalForecast - b.totalForecast).slice(0, 2);
                          const tClosedPct = t.forecast !== 0 ? Math.round((t.closed / t.forecast) * 100) : 0;
                          return (
                            <div key={t.name} className="text-[11px] text-muted-foreground leading-relaxed">
                              <p className="font-semibold text-foreground text-xs mb-0.5">{t.name} — {fmtShort(t.forecast)} ({t.deals} deals, {tClosedPct}% closed)</p>
                              {tTopDeals.length > 0 && (
                                <p>Top: {tTopDeals.map((a, i) => <span key={a.accountKey}>{i > 0 ? ", " : ""}{a.name} ({fmtShort(a.totalForecast)})</span>)}</p>
                              )}
                              {t.ldCount > 0 && <p>LDs: {t.ldCount} accts, {fmtShort(t.ldForecast)} forecast, {fmtShort(t.ldToGo)} to-go</p>}
                              {t.flowCount > 0 && <p>Flow: {t.flowCount} accts, {fmtShort(t.flowForecast)} forecast, {fmtShort(t.flowToGo)} to-go</p>}
                              {(t.dscCount > 0 || t.sdscCount > 0) && (
                                <p>DSC: {t.dscCount > 0 && `Lg ${t.dscCount} (${fmtShort(t.dscForecast)})`}{t.dscCount > 0 && t.sdscCount > 0 && ", "}{t.sdscCount > 0 && `Sm ${t.sdscCount} (${fmtShort(t.sdscForecast)})`}</p>
                              )}
                              {tDscRisk.length > 0 && (
                                <p className="text-red-500">Risk: {tDscRisk.map((a, i) => `${i > 0 ? ", " : ""}${a.name} (${fmtShort(a.totalForecast)})`).join("")}</p>
                              )}
                              {tFlagged.length > 0 && (
                                <p>Flagged: {tFlagged.map((a, i) => `${i > 0 ? ", " : ""}${a.name}${a.flagNote ? ` — "${a.flagNote}"` : ""}`).join("")}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              );
            })() : (
              <p className="text-xs text-muted-foreground">Select a quarter to see forecast assumptions.</p>
            )}
          </CardContent>
        )}
      </Card>
      </div>
      <div className="w-full lg:w-[420px] lg:shrink-0 lg:sticky lg:top-0" style={{ maxHeight: "calc(100vh - 140px)" }}>
        {!selectedAccount ? (
          <div className="h-full border border-dashed border-border/40 rounded-lg flex flex-col items-center justify-center text-muted-foreground/40 gap-2">
            <ExternalLink className="size-8" />
            <span className="text-sm">Click an account to open workspace</span>
          </div>
        ) : (
          <Card className="h-full flex flex-col overflow-hidden" data-testid="deal-workspace">
            <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/30 shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-sm truncate" data-testid="ws-account-name">{selectedAccount.name}</h3>
                <p className="text-[10px] text-muted-foreground">{selectedAccount.geo} / {selectedAccount.area} / {selectedAccount.region}</p>
              </div>
              <Button variant="ghost" size="sm" className="size-7 p-0 shrink-0" onClick={() => setSelectedAccount(null)} data-testid="btn-close-workspace">
                <X className="size-3.5" />
              </Button>
            </div>
            <div className="flex border-b shrink-0">
              {(["details", "notes"] as const).map(tab => {
                const tabLabel = tab === "notes" ? "Notes / Actions" : "Details";
                return (
                <button
                  key={tab}
                  className={`flex-1 py-2 text-xs font-medium border-b-2 transition-colors ${workspaceTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                  onClick={() => setWorkspaceTab(tab)}
                  data-testid={`ws-tab-${tab}`}
                >
                  <span className="inline-flex items-center gap-1">
                    {tab === "details" && <FileText className="size-3" />}
                    {tab === "notes" && <><MessageSquare className="size-3" />{(wsComments.length + wsActions.filter(a => a.status === "open").length) > 0 && <Badge variant="secondary" className="h-4 px-1 text-[10px]">{wsComments.length + wsActions.filter(a => a.status === "open").length}</Badge>}</>}
                    {tabLabel}
                  </span>
                </button>
                );
              })}
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {workspaceTab === "details" && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Closed Won", value: fmtDollar(selectedAccount.closed), color: "text-green-600" },
                      { label: "To Go", value: fmtDollar(selectedAccount.commit + selectedAccount.probable), color: "text-blue-600" },
                      { label: "Total Forecast", value: fmtDollar(selectedAccount.totalForecast), color: "text-foreground font-bold" },
                    ].map(kpi => (
                      <div key={kpi.label} className="bg-muted/40 rounded-lg p-2 text-center">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{kpi.label}</p>
                        <p className={`text-sm tabular-nums ${kpi.color}`}>{kpi.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-[10px]">
                    <div className="text-center"><span className="text-muted-foreground block">CWB</span><span className="tabular-nums">{fmtShort(selectedAccount.closedWonBooked)}</span></div>
                    <div className="text-center"><span className="text-muted-foreground block">CWP</span><span className="tabular-nums">{fmtShort(selectedAccount.cwp)}</span></div>
                    <div className="text-center"><span className="text-muted-foreground block">Pipeline</span><span className="tabular-nums">{fmtShort(selectedAccount.pipeline)}</span></div>
                    <div className="text-center"><span className="text-muted-foreground block">Opps</span><span className="tabular-nums">{selectedAccount.oppCount}</span></div>
                  </div>
                  {selectedAccount.handicapAmount !== 0 && (
                    <div className={`text-xs p-2 rounded-lg ${selectedAccount.handicapAmount > 0 ? "bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400" : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400"}`}>
                      Handicap: {fmtDollar(selectedAccount.handicapAmount)}
                    </div>
                  )}
                  <div>
                    <h4 className="text-xs font-semibold mb-1.5 flex items-center gap-1"><FileText className="size-3" /> Opportunities ({selectedAccount.opportunities?.length || 0})</h4>
                    {(selectedAccount.opportunities && selectedAccount.opportunities.length > 0) ? (
                      <div className="border border-border/30 rounded-lg overflow-hidden">
                        <table className="w-full text-[11px]">
                          <thead>
                            <tr className="bg-muted/50 text-muted-foreground">
                              <th className="py-1.5 px-2 text-left font-medium">Opportunity</th>
                              <th className="py-1.5 px-2 text-left font-medium">Stage</th>
                              <th className="py-1.5 px-2 text-left font-medium">Forecast Cat.</th>
                              <th className="py-1.5 px-2 text-right font-medium">iARR</th>
                              <th className="py-1.5 px-2 text-left font-medium">Owner</th>
                              <th className="py-1.5 px-2 text-left font-medium">Close</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(selectedAccount.opportunities || [])
                              .sort((a, b) => Math.abs(b.iArr) - Math.abs(a.iArr))
                              .map(opp => (
                              <tr key={opp.opportunityId} className="border-t border-border/20 hover:bg-accent/20" data-testid={`ws-opp-${opp.opportunityId}`}>
                                <td className="py-1.5 px-2">
                                  <p className="font-medium truncate max-w-[140px]" title={opp.name}>{opp.name}</p>
                                  {opp.nextStep && <p className="text-[9px] text-muted-foreground/60 italic truncate max-w-[140px]">Next: {opp.nextStep}</p>}
                                </td>
                                <td className="py-1.5 px-2 text-muted-foreground whitespace-nowrap">{opp.stage || "—"}</td>
                                <td className="py-1.5 px-2 whitespace-nowrap">
                                  {opp.forecastCategory ? (
                                    <Badge variant="outline" className={`text-[9px] h-4 px-1 font-normal ${
                                      opp.forecastCategory.toLowerCase().includes("commit") ? "border-green-500/50 text-green-600" :
                                      opp.forecastCategory.toLowerCase().includes("closed") ? "border-blue-500/50 text-blue-600" :
                                      opp.forecastCategory.toLowerCase().includes("probable") || opp.forecastCategory.toLowerCase().includes("best") ? "border-amber-500/50 text-amber-600" :
                                      opp.forecastCategory.toLowerCase().includes("upside") ? "border-purple-500/50 text-purple-600" :
                                      "border-muted-foreground/30 text-muted-foreground"
                                    }`}>{opp.forecastCategory}</Badge>
                                  ) : <span className="text-muted-foreground/40">—</span>}
                                </td>
                                <td className={`py-1.5 px-2 text-right tabular-nums font-semibold ${opp.iArr < 0 ? "text-red-500" : "text-green-600"}`}>
                                  {fmtShort(opp.iArr)}
                                </td>
                                <td className="py-1.5 px-2 text-muted-foreground truncate max-w-[80px]" title={opp.ownerName || ""}>{opp.ownerName || "—"}</td>
                                <td className="py-1.5 px-2 text-muted-foreground whitespace-nowrap">{opp.closeDate ? new Date(opp.closeDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" }) : "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                        <p className="text-xs text-muted-foreground/50 text-center py-4">No opportunity details available</p>
                      )}
                    </div>
                </>
              )}
              {workspaceTab === "notes" && (
                <>
                  <div className="space-y-2">
                    <Textarea
                      placeholder="Add a comment..."
                      value={newComment}
                      onChange={e => setNewComment(e.target.value)}
                      className="text-xs min-h-[50px] resize-none"
                      data-testid="input-new-comment"
                    />
                    <Button
                      size="sm"
                      className="h-7 text-xs"
                      disabled={!newComment.trim() || addCommentMutation.isPending}
                      onClick={() => addCommentMutation.mutate({ content: newComment.trim() })}
                      data-testid="btn-add-comment"
                    >
                      {addCommentMutation.isPending ? <Loader2 className="size-3 animate-spin mr-1" /> : <Send className="size-3 mr-1" />}
                      Post
                    </Button>
                  </div>
                  <div className="space-y-2 bg-muted/20 rounded-lg p-2.5 border border-border/30">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1"><ListChecks className="size-3" /> Action Items</p>
                    <Input
                      placeholder="Action item title..."
                      value={newActionTitle}
                      onChange={e => setNewActionTitle(e.target.value)}
                      className="h-7 text-xs"
                      data-testid="input-action-title"
                    />
                    <div className="flex gap-2">
                      <EmployeeSearch
                        value={newActionAssignee}
                        email={newActionAssigneeEmail}
                        workerId={newActionAssigneeWorkerId}
                        onChange={(name, em, wid) => { setNewActionAssignee(name); setNewActionAssigneeEmail(em); setNewActionAssigneeWorkerId(wid); }}
                        placeholder="Assign to..."
                        className="flex-1"
                        size="sm"
                        data-testid="input-action-assignee"
                      />
                      <Input
                        type="date"
                        value={newActionDueDate}
                        onChange={e => setNewActionDueDate(e.target.value)}
                        className="h-7 text-xs w-32"
                        data-testid="input-action-due"
                      />
                    </div>
                    <Button
                      size="sm"
                      className="h-7 text-xs"
                      disabled={!newActionTitle.trim() || !newActionAssignee.trim() || addActionMutation.isPending}
                      onClick={() => addActionMutation.mutate({ title: newActionTitle.trim(), assignedTo: newActionAssignee.trim(), assignedToEmail: newActionAssigneeEmail || undefined, assignedToWorkerId: newActionAssigneeWorkerId || undefined, dueDate: newActionDueDate || undefined })}
                      data-testid="btn-add-action"
                    >
                      {addActionMutation.isPending ? <Loader2 className="size-3 animate-spin mr-1" /> : <Plus className="size-3 mr-1" />}
                      Add Action
                    </Button>
                  </div>
                  {wsActions.length > 0 && (
                    <div className="space-y-1.5">
                      {wsActions.map(a => (
                        <div key={a.id} className={`rounded-lg p-2.5 border text-xs ${a.status === "completed" ? "bg-green-50/50 border-green-200/50 dark:bg-green-950/20 dark:border-green-800/30" : "bg-muted/30 border-border/30"}`} data-testid={`action-${a.id}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className={`font-medium ${a.status === "completed" ? "line-through text-muted-foreground" : ""}`}>{a.title}</p>
                              <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                                <span className="inline-flex items-center gap-0.5"><User className="size-2.5" />{a.assignedTo}</span>
                                {a.dueDate && <span className="inline-flex items-center gap-0.5"><Clock className="size-2.5" />{a.dueDate}</span>}
                                <span>by {a.createdByName}</span>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`size-6 p-0 shrink-0 ${a.status === "completed" ? "text-green-600" : "text-muted-foreground hover:text-green-600"}`}
                              onClick={() => updateActionMutation.mutate({ id: a.id, status: a.status === "completed" ? "open" : "completed" })}
                              data-testid={`btn-toggle-action-${a.id}`}
                            >
                              {a.status === "completed" ? <CheckCircle2 className="size-4" /> : <Check className="size-4" />}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {wsComments.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1"><MessageSquare className="size-3" /> Comments</p>
                      {wsComments.map(c => (
                        <div key={c.id} className="bg-muted/30 rounded-lg p-2.5 border border-border/30" data-testid={`comment-${c.id}`}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-semibold inline-flex items-center gap-1"><User className="size-3 text-primary" />{c.authorName}</span>
                            <span className="text-[10px] text-muted-foreground">{new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                          </div>
                          <p className="text-xs text-muted-foreground whitespace-pre-wrap">{c.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {wsComments.length === 0 && wsActions.length === 0 && (
                    <p className="text-xs text-muted-foreground/50 text-center py-4">No notes or actions yet.</p>
                  )}
                </>
              )}
            </div>
          </Card>
        )}
      </div>
      </div>
      ) : null}
    </div>
  );
}

import React, { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Flag,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  ArrowRight,
  Settings2,
  ChevronDown,
  ChevronRight,
  Timer,
  Percent,
  DollarSign,
  Loader2,
  CircleDot,
  MessageSquare,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const MONTH_ABBR_TO_NUM: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
    const m3 = (qStartMonth + 2) % 12;
    const value = `Q${qNum}-FY${fyYear}`;
    const label = `Q${qNum} FY${fyYear} (${MONTH_NAMES[m1]}-${MONTH_NAMES[m3]})`;
    const isCurrent = i === 0;
    quarters.push({ value, label, isCurrent });
  }
  return quarters;
}

const fmt = (n: number) => {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
};

const fmtFull = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

interface AccountRow {
  accountKey: string;
  name: string;
  geo: string;
  area: string;
  region: string;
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
}

interface CategorySummary {
  accounts: AccountRow[];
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
}

interface BuilderData {
  settings: {
    dealThreshold: number;
    dscThreshold: number;
    flowConversionRate: number;
  };
  quarterTiming: {
    daysInQuarter: number;
    daysElapsed: number;
    daysRemaining: number;
    pctElapsed: number;
    pctRemaining: number;
  };
  largeDeals: CategorySummary;
  flow: CategorySummary;
  largeDsc: CategorySummary;
}

export default function ForecastBuilder() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tenant } = useQuery<any>({ queryKey: ["/api/tenant"] });
  const fiscalYearStart = tenant?.fiscalYearStart || "jan";
  const quarters = useMemo(() => generateFiscalQuarters(fiscalYearStart), [fiscalYearStart]);
  const currentQ = quarters.find(q => q.isCurrent);
  const [selectedQuarter, setSelectedQuarter] = useState<string>(currentQ?.value || quarters[0]?.value || "");

  const [localDealThreshold, setLocalDealThreshold] = useState<number>(100000);
  const [localDscThreshold, setLocalDscThreshold] = useState<number>(100000);
  const [localConversionRate, setLocalConversionRate] = useState<number>(50);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    largeDeals: true, flow: true, largeDsc: true,
  });

  const [flagDialog, setFlagDialog] = useState<{ open: boolean; account: AccountRow | null; category: string }>({
    open: false, account: null, category: "",
  });
  const [flagNote, setFlagNote] = useState("");
  const [handicapInput, setHandicapInput] = useState("");

  const { data: builderData, isLoading } = useQuery<BuilderData>({
    queryKey: [`/api/forecast-builder/data?quarter=${selectedQuarter}`],
    enabled: !!selectedQuarter,
  });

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
      queryClient.invalidateQueries({ queryKey: [`/api/forecast-builder/data?quarter=${selectedQuarter}`] });
      setSettingsOpen(false);
      toast({ title: "Settings saved" });
    },
  });

  const adjustmentMutation = useMutation({
    mutationFn: (body: any) => apiRequest("POST", "/api/forecast-builder/adjustment", body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/forecast-builder/data?quarter=${selectedQuarter}`] });
      setFlagDialog({ open: false, account: null, category: "" });
      toast({ title: "Adjustment saved" });
    },
  });

  const saveSettings = () => {
    settingsMutation.mutate({
      quarter: selectedQuarter,
      dealThreshold: localDealThreshold,
      dscThreshold: localDscThreshold,
      flowConversionRate: localConversionRate,
    });
  };

  const openFlagDialog = (account: AccountRow, category: string) => {
    setFlagNote(account.flagNote || "");
    setHandicapInput(account.handicapAmount !== 0 ? String(account.handicapAmount) : "");
    setFlagDialog({ open: true, account, category });
  };

  const saveFlagAdjustment = () => {
    if (!flagDialog.account) return;
    adjustmentMutation.mutate({
      quarter: selectedQuarter,
      category: flagDialog.category,
      accountKey: flagDialog.account.accountKey,
      accountName: flagDialog.account.name,
      handicapAmount: parseFloat(handicapInput) || 0,
      isFlagged: true,
      flagNote,
    });
  };

  const toggleCategory = (key: string) => {
    setExpandedCategories(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const timing = builderData?.quarterTiming;

  const grandClosed = (builderData?.largeDeals?.totalClosed ?? 0) + (builderData?.flow?.totalClosed ?? 0) + (builderData?.largeDsc?.totalClosed ?? 0);
  const grandToGo = (builderData?.largeDeals?.adjustedToGo ?? 0) + (builderData?.flow?.adjustedToGo ?? 0) + (builderData?.largeDsc?.adjustedToGo ?? 0);
  const grandTotal = grandClosed + grandToGo;

  const renderSummaryRow = (label: string, closed: number, toGo: number, total: number, accent: string) => (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-lg border ${accent}`} data-testid={`summary-${label.toLowerCase().replace(/\s/g, "-")}`}>
      <span className="text-sm font-semibold min-w-[120px]">{label}</span>
      <div className="flex-1 grid grid-cols-3 gap-4 text-right">
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider">Closed</div>
          <div className="text-lg font-extrabold tabular-nums">{fmt(closed)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider">To Go</div>
          <div className="text-lg font-extrabold tabular-nums">{fmt(toGo)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider">Total</div>
          <div className="text-lg font-extrabold tabular-nums">{fmt(total)}</div>
        </div>
      </div>
    </div>
  );

  const renderAccountTable = (accounts: AccountRow[], category: string, isDsc: boolean = false) => {
    if (accounts.length === 0) {
      return <div className="text-sm text-muted-foreground py-4 text-center">No accounts in this category</div>;
    }
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-testid={`table-${category}`}>
          <thead>
            <tr className="border-b border-border/50">
              <th className="text-left py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Account</th>
              <th className="text-left py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Region</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Closed</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Commit+Probable</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Handicap</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Adj. To Go</th>
              <th className="text-right py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Total</th>
              <th className="text-center py-2 px-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Risk</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((acct) => {
              const toGo = acct.commit + acct.probable;
              const adjToGo = toGo + acct.handicapAmount;
              const total = acct.closed + adjToGo;
              return (
                <tr
                  key={acct.accountKey}
                  className={`border-b border-border/30 hover:bg-accent/30 transition-colors ${acct.isFlagged ? "bg-amber-500/5" : ""}`}
                  data-testid={`row-account-${acct.accountKey}`}
                >
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{acct.name}</span>
                      {acct.isFlagged && (
                        <Tooltip>
                          <TooltipTrigger>
                            <Flag className="size-3.5 text-amber-500 fill-amber-500" />
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-xs">
                            <div className="text-xs space-y-1">
                              <div className="font-semibold">Flagged by {acct.flaggedByName}</div>
                              {acct.flagNote && <div>{acct.flagNote}</div>}
                              <div>Handicap: {fmtFull(acct.handicapAmount)}</div>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-muted-foreground">{acct.region}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-medium">{fmtFull(acct.closed)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-medium">{fmtFull(toGo)}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    {acct.handicapAmount !== 0 ? (
                      <span className={acct.handicapAmount < 0 ? "text-red-500" : "text-green-600"}>
                        {fmtFull(acct.handicapAmount)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{fmtFull(adjToGo)}</td>
                  <td className={`py-2.5 px-3 text-right tabular-nums font-bold ${isDsc ? "text-red-500" : ""}`}>{fmtFull(total)}</td>
                  <td className="py-2.5 px-3 text-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => openFlagDialog(acct, category)}
                      data-testid={`btn-flag-${acct.accountKey}`}
                    >
                      {acct.isFlagged ? (
                        <Flag className="size-3.5 text-amber-500 fill-amber-500" />
                      ) : (
                        <Flag className="size-3.5 text-muted-foreground" />
                      )}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-5" data-testid="page-forecast-builder">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight" data-testid="text-builder-title">Forecast Builder</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Build your intelligent forecast with methodology and adjustments</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={selectedQuarter} onValueChange={setSelectedQuarter}>
            <SelectTrigger className="w-56 h-9" data-testid="select-quarter">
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
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setSettingsOpen(true)} data-testid="btn-builder-settings">
            <Settings2 className="size-3.5" />
            Thresholds
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : builderData ? (
        <>
          {timing && (
            <Card className="border-border/60" data-testid="card-quarter-timing">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <Timer className="size-4 text-muted-foreground" />
                    <span className="text-sm font-semibold">Quarter Progress</span>
                  </div>
                  <div className="flex-1">
                    <Progress value={timing.pctElapsed * 100} className="h-2" />
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="tabular-nums">
                      <span className="font-bold">{timing.daysElapsed}</span>
                      <span className="text-muted-foreground"> days elapsed</span>
                    </span>
                    <span className="text-border">|</span>
                    <span className="tabular-nums">
                      <span className="font-bold">{timing.daysRemaining}</span>
                      <span className="text-muted-foreground"> days remaining</span>
                    </span>
                    <span className="text-border">|</span>
                    <Badge variant="secondary" className="tabular-nums font-bold">
                      {Math.round(timing.pctElapsed * 100)}% complete
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-3 gap-4" data-testid="builder-summary-grid">
            {renderSummaryRow("Grand Total", grandClosed, grandToGo, grandTotal, "bg-foreground/[0.03] border-foreground/10")}
          </div>

          <div className="grid grid-cols-1 gap-5">
            <Card className="border-border/60 overflow-hidden" data-testid="card-large-deals">
              <div
                className="flex items-center justify-between px-5 py-3.5 cursor-pointer hover:bg-accent/30 transition-colors border-b border-border/40"
                onClick={() => toggleCategory("largeDeals")}
              >
                <div className="flex items-center gap-3">
                  {expandedCategories.largeDeals ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  <div className="flex items-center gap-2">
                    <TrendingUp className="size-4 text-green-600" />
                    <span className="font-bold text-[15px]">Large Deals</span>
                  </div>
                  <Badge variant="secondary" className="text-xs tabular-nums">
                    {builderData.largeDeals.accounts.length} accounts
                  </Badge>
                  <span className="text-xs text-muted-foreground">Threshold: {fmt(localDealThreshold)}</span>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Closed</div>
                    <div className="font-bold tabular-nums">{fmt(builderData.largeDeals.totalClosed)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Adj. To Go</div>
                    <div className="font-bold tabular-nums">{fmt(builderData.largeDeals.adjustedToGo)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Total</div>
                    <div className="font-extrabold tabular-nums text-base">{fmt(builderData.largeDeals.total)}</div>
                  </div>
                </div>
              </div>
              {expandedCategories.largeDeals && (
                <CardContent className="p-0">
                  {builderData.largeDeals.accounts.some(a => a.isFlagged) && (
                    <div className="px-5 py-2.5 bg-amber-500/5 border-b border-amber-500/10 flex items-center gap-2">
                      <AlertTriangle className="size-3.5 text-amber-500" />
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                        {builderData.largeDeals.accounts.filter(a => a.isFlagged).length} deal(s) flagged with risk adjustments totaling {fmtFull(builderData.largeDeals.handicapTotal)}
                      </span>
                    </div>
                  )}
                  {renderAccountTable(builderData.largeDeals.accounts, "large_deals")}
                </CardContent>
              )}
            </Card>

            <Card className="border-border/60 overflow-hidden" data-testid="card-flow">
              <div
                className="flex items-center justify-between px-5 py-3.5 cursor-pointer hover:bg-accent/30 transition-colors border-b border-border/40"
                onClick={() => toggleCategory("flow")}
              >
                <div className="flex items-center gap-3">
                  {expandedCategories.flow ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  <div className="flex items-center gap-2">
                    <CircleDot className="size-4 text-blue-500" />
                    <span className="font-bold text-[15px]">Flow Business</span>
                  </div>
                  <Badge variant="secondary" className="text-xs tabular-nums">
                    {builderData.flow.accounts.length} accounts
                  </Badge>
                  <span className="text-xs text-muted-foreground">Conv. Rate: {localConversionRate}%</span>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Closed</div>
                    <div className="font-bold tabular-nums">{fmt(builderData.flow.totalClosed)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Conv. To Go</div>
                    <div className="font-bold tabular-nums">{fmt(builderData.flow.convertedToGo ?? 0)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Total</div>
                    <div className="font-extrabold tabular-nums text-base">
                      {fmt(builderData.flow.totalClosed + (builderData.flow.convertedToGo ?? 0))}
                    </div>
                  </div>
                </div>
              </div>
              {expandedCategories.flow && (
                <CardContent className="p-0">
                  <div className="px-5 py-4 border-b border-border/40 bg-accent/20">
                    <div className="grid grid-cols-4 gap-6">
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                          <DollarSign className="size-3" /> Open Pipeline
                        </div>
                        <div className="text-lg font-extrabold tabular-nums">{fmt(builderData.flow.openPipeline ?? 0)}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                          <Percent className="size-3" /> Conversion Rate
                        </div>
                        <div className="text-lg font-extrabold tabular-nums">{localConversionRate}%</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground uppercase tracking-wider">Converted To Go</div>
                        <div className="text-lg font-extrabold tabular-nums">{fmt(builderData.flow.convertedToGo ?? 0)}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground uppercase tracking-wider">Run Rate vs Need</div>
                        <div className="flex items-center gap-2">
                          {(builderData.flow.runRatePerDay ?? 0) > 0 && (builderData.flow.toGoPerDayNeeded ?? 0) > 0 ? (
                            <>
                              <span className={`text-lg font-extrabold tabular-nums ${
                                (builderData.flow.runRatePerDay ?? 0) >= (builderData.flow.toGoPerDayNeeded ?? 0) ? "text-green-600" : "text-red-500"
                              }`}>
                                {fmt(builderData.flow.runRatePerDay ?? 0)}/day
                              </span>
                              <span className="text-xs text-muted-foreground">
                                vs {fmt(builderData.flow.toGoPerDayNeeded ?? 0)}/day needed
                              </span>
                            </>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </div>
                      </div>
                    </div>
                    {timing && builderData.flow.convertedToGo != null && (
                      <div className="mt-3 pt-3 border-t border-border/30">
                        <div className="flex items-center gap-2 text-xs">
                          <Timer className="size-3 text-muted-foreground" />
                          <span className="text-muted-foreground">
                            Counting on <span className="font-bold text-foreground">{fmt(builderData.flow.convertedToGo)}</span> to close with{" "}
                            <span className="font-bold text-foreground">{timing.daysRemaining} days</span> remaining ({Math.round(timing.pctRemaining * 100)}% of quarter)
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  {renderAccountTable(builderData.flow.accounts, "flow")}
                </CardContent>
              )}
            </Card>

            <Card className="border-border/60 overflow-hidden" data-testid="card-large-dsc">
              <div
                className="flex items-center justify-between px-5 py-3.5 cursor-pointer hover:bg-accent/30 transition-colors border-b border-border/40"
                onClick={() => toggleCategory("largeDsc")}
              >
                <div className="flex items-center gap-3">
                  {expandedCategories.largeDsc ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  <div className="flex items-center gap-2">
                    <TrendingDown className="size-4 text-red-500" />
                    <span className="font-bold text-[15px]">Large DSC (Churn)</span>
                  </div>
                  <Badge variant="secondary" className="text-xs tabular-nums">
                    {builderData.largeDsc.accounts.length} accounts
                  </Badge>
                  <span className="text-xs text-muted-foreground">Threshold: {fmt(localDscThreshold)}</span>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Closed</div>
                    <div className="font-bold tabular-nums text-red-500">{fmt(builderData.largeDsc.totalClosed)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Adj. To Go</div>
                    <div className="font-bold tabular-nums text-red-500">{fmt(builderData.largeDsc.adjustedToGo)}</div>
                  </div>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Total</div>
                    <div className="font-extrabold tabular-nums text-base text-red-500">{fmt(builderData.largeDsc.total)}</div>
                  </div>
                </div>
              </div>
              {expandedCategories.largeDsc && (
                <CardContent className="p-0">
                  {builderData.largeDsc.accounts.some(a => a.isFlagged) && (
                    <div className="px-5 py-2.5 bg-amber-500/5 border-b border-amber-500/10 flex items-center gap-2">
                      <AlertTriangle className="size-3.5 text-amber-500" />
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                        {builderData.largeDsc.accounts.filter(a => a.isFlagged).length} account(s) flagged with risk adjustments totaling {fmtFull(builderData.largeDsc.handicapTotal)}
                      </span>
                    </div>
                  )}
                  {renderAccountTable(builderData.largeDsc.accounts, "large_dsc", true)}
                </CardContent>
              )}
            </Card>
          </div>

          <Card className="border-border/60 bg-foreground/[0.02]" data-testid="card-forecast-summary">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold">Forecast Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {renderSummaryRow(
                "Large Deals",
                builderData.largeDeals.totalClosed,
                builderData.largeDeals.adjustedToGo,
                builderData.largeDeals.total,
                "bg-green-500/5 border-green-500/20"
              )}
              {renderSummaryRow(
                "Flow Business",
                builderData.flow.totalClosed,
                builderData.flow.convertedToGo ?? builderData.flow.adjustedToGo,
                builderData.flow.totalClosed + (builderData.flow.convertedToGo ?? builderData.flow.adjustedToGo),
                "bg-blue-500/5 border-blue-500/20"
              )}
              {renderSummaryRow(
                "Large DSC",
                builderData.largeDsc.totalClosed,
                builderData.largeDsc.adjustedToGo,
                builderData.largeDsc.total,
                "bg-red-500/5 border-red-500/20"
              )}
              <div className="pt-2">
                {renderSummaryRow("Grand Total", grandClosed, grandToGo, grandTotal, "bg-foreground/5 border-foreground/15")}
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-md" data-testid="dialog-builder-settings">
          <DialogHeader>
            <DialogTitle>Builder Thresholds</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <label className="text-sm font-semibold">Large Deal Threshold</label>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-16">$</span>
                <Input
                  type="number"
                  value={localDealThreshold}
                  onChange={e => setLocalDealThreshold(parseFloat(e.target.value) || 0)}
                  data-testid="input-deal-threshold"
                />
              </div>
              <p className="text-xs text-muted-foreground">Accounts with total forecast at or above this are "Large Deals"</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">Large DSC Threshold</label>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-16">$</span>
                <Input
                  type="number"
                  value={localDscThreshold}
                  onChange={e => setLocalDscThreshold(parseFloat(e.target.value) || 0)}
                  data-testid="input-dsc-threshold"
                />
              </div>
              <p className="text-xs text-muted-foreground">Accounts with negative total forecast at or above this magnitude are "Large DSC"</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">Flow Conversion Rate: {localConversionRate}%</label>
              <Slider
                value={[localConversionRate]}
                onValueChange={v => setLocalConversionRate(v[0])}
                min={0}
                max={100}
                step={1}
                data-testid="slider-conversion-rate"
              />
              <p className="text-xs text-muted-foreground">Percentage of open flow pipeline expected to convert to "To Go"</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>Cancel</Button>
            <Button onClick={saveSettings} disabled={settingsMutation.isPending} data-testid="btn-save-settings">
              {settingsMutation.isPending ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={flagDialog.open} onOpenChange={(o) => !o && setFlagDialog({ open: false, account: null, category: "" })}>
        <DialogContent className="max-w-md" data-testid="dialog-flag-account">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flag className="size-4 text-amber-500" />
              Flag Risk — {flagDialog.account?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="text-sm text-muted-foreground">
              Current forecast: {fmtFull(flagDialog.account?.totalForecast ?? 0)} | Commit+Probable: {fmtFull((flagDialog.account?.commit ?? 0) + (flagDialog.account?.probable ?? 0))}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold">Handicap Amount ($)</label>
              <Input
                type="number"
                placeholder="e.g. -50000 to reduce, 25000 to add"
                value={handicapInput}
                onChange={e => setHandicapInput(e.target.value)}
                data-testid="input-handicap"
              />
              <p className="text-xs text-muted-foreground">Negative = reduce forecast (risk), positive = uplift</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold flex items-center gap-1.5">
                <MessageSquare className="size-3.5" /> Risk Note
              </label>
              <Textarea
                placeholder="Why is this deal being flagged? What's the risk?"
                value={flagNote}
                onChange={e => setFlagNote(e.target.value)}
                rows={3}
                data-testid="input-flag-note"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFlagDialog({ open: false, account: null, category: "" })}>Cancel</Button>
            <Button onClick={saveFlagAdjustment} disabled={adjustmentMutation.isPending} data-testid="btn-save-flag">
              {adjustmentMutation.isPending ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
              Save Adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

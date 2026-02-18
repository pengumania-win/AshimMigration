import React, { useState, useMemo, useCallback, useEffect } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  Line, 
  ComposedChart,
  Area
} from "recharts";
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  AlertTriangle, 
  TrendingUp, 
  DollarSign, 
  Target, 
  Briefcase,
  Zap,
  GripHorizontal,
  Loader2,
  Volume2,
  Square,
  X,
  Sparkles
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, authFetch } from "@/lib/queryClient";
import { Link } from "wouter";
import AIChatPanel from "@/components/AIChatPanel";
import { MultiSelectFilter, FilterCustomizer } from "@/components/ForecastFilters";

import {
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function SortableCard({ id, children, className }: { id: string, children: React.ReactNode, className?: string }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className={className}>
      <div className="relative h-full">
        <div 
           {...attributes} 
           {...listeners} 
           className="absolute top-2 right-2 p-1 text-muted-foreground/15 hover:text-muted-foreground/40 cursor-grab active:cursor-grabbing z-10 transition-colors"
        >
           <GripHorizontal className="h-3.5 w-3.5" />
        </div>
        {children}
      </div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      style={{
        background: "rgba(15,23,42,0.92)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: "14px",
        padding: "12px 16px",
        boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
      }}
    >
      <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "11px", marginBottom: "8px", fontWeight: 500 }}>{label}</p>
      {payload.map((entry: any, i: number) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: entry.color }} />
          <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "12px" }}>{entry.name}</span>
          <span style={{ color: "#fff", fontSize: "12px", fontWeight: 600, marginLeft: "auto" }}>
            {entry.value < 0 ? `($${Math.abs(entry.value).toLocaleString("en-US", { maximumFractionDigits: 0 })})` : `$${entry.value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`}
          </span>
        </div>
      ))}
    </div>
  );
};

const CustomLegend = () => (
  <div style={{ display: "flex", gap: "20px", justifyContent: "center", paddingTop: "12px" }}>
    {[
      { color: "#34d399", label: "Closed Won" },
      { color: "#6366f1", label: "Committed" },
      { color: "#f59e0b", label: "Probable" },
      { color: "#ef4444", label: "Quota" },
    ].map((item) => (
      <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: item.color }} />
        <span style={{ fontSize: "11px", color: "rgba(148,163,184,0.8)", fontWeight: 500 }}>{item.label}</span>
      </div>
    ))}
  </div>
);

const kpiColorMap: Record<string, { gradient: string; border: string }> = {
  primary: { gradient: "linear-gradient(135deg, rgba(99,102,241,0.08) 0%, transparent 60%)", border: "rgba(99,102,241,0.15)" },
  "emerald-500": { gradient: "linear-gradient(135deg, rgba(52,211,153,0.08) 0%, transparent 60%)", border: "rgba(52,211,153,0.15)" },
  "amber-500": { gradient: "linear-gradient(135deg, rgba(245,158,11,0.08) 0%, transparent 60%)", border: "rgba(245,158,11,0.15)" },
  "indigo-500": { gradient: "linear-gradient(135deg, rgba(99,102,241,0.1) 0%, transparent 60%)", border: "rgba(99,102,241,0.18)" },
};

const statColorMap: Record<string, string> = {
  good: "linear-gradient(135deg, rgba(52,211,153,0.06) 0%, transparent 60%)",
  warning: "linear-gradient(135deg, rgba(245,158,11,0.06) 0%, transparent 60%)",
  bad: "linear-gradient(135deg, rgba(239,68,68,0.06) 0%, transparent 60%)",
};

const DASH_STORAGE_KEY = "revpulse_dashboard_visible_filters";
const DASH_DEFAULT_FILTERS = ["forecastCategory", "territoryUltimateGeo", "territoryArea", "stage"];

function loadDashVisibleFilters(): string[] {
  try {
    const saved = localStorage.getItem(DASH_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return DASH_DEFAULT_FILTERS;
}

function saveDashVisibleFilters(filters: string[]) {
  localStorage.setItem(DASH_STORAGE_KEY, JSON.stringify(filters));
}

export default function Dashboard() {
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [visibleFilters, setVisibleFilters] = useState<string[]>(loadDashVisibleFilters);

  const filterQueryString = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, vals]) => {
      if (vals.length > 0) params.set(key, vals.join(","));
    });
    return params.toString();
  }, [filters]);

  const hasActiveFilters = Object.values(filters).some(v => v.length > 0);

  const kpiUrl = useMemo(() => {
    const base = "/api/dashboard/kpis";
    return filterQueryString ? `${base}?${filterQueryString}` : base;
  }, [filterQueryString]);

  const atRiskUrl = useMemo(() => {
    const base = "/api/dashboard/at-risk";
    return filterQueryString ? `${base}?${filterQueryString}` : base;
  }, [filterQueryString]);

  const { data: filterOptionsData } = useQuery<any>({ queryKey: ["/api/forecast/filter-options"] });
  const { data: kpiData, isLoading: kpiLoading } = useQuery<any>({ queryKey: [kpiUrl] });
  const { data: trendData, isLoading: trendLoading } = useQuery<any[]>({ queryKey: ["/api/dashboard/trend"] });
  const { data: atRiskData, isLoading: riskLoading } = useQuery<any[]>({ queryKey: [atRiskUrl] });

  const currentQuarter = useMemo(() => {
    const now = new Date();
    const fy = now.getMonth() >= 1 ? now.getFullYear() + 1 : now.getFullYear();
    const q = now.getMonth() >= 1 && now.getMonth() <= 4 ? 1 : now.getMonth() >= 5 && now.getMonth() <= 7 ? 2 : now.getMonth() >= 8 && now.getMonth() <= 10 ? 3 : 4;
    return `Q${q}-FY${fy}`;
  }, []);
  const { data: callHistoryData } = useQuery<any[]>({ queryKey: [`/api/dashboard/call-history?quarter=${currentQuarter}`] });
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);

  const dashScopeLevel = filterOptionsData?.scopeLevel || "global";
  const filterColumns: { key: string; label: string }[] = useMemo(() => {
    const cols: { key: string; label: string }[] = filterOptionsData?.columns || [];
    const hiddenByScope: Record<string, string[]> = {
      area: ["territoryUltimateGeo"],
      region: ["territoryUltimateGeo", "territoryArea"],
      territory: ["territoryUltimateGeo", "territoryArea", "territoryRegion"],
    };
    const hidden = hiddenByScope[dashScopeLevel] || [];
    return cols.filter(c => !hidden.includes(c.key));
  }, [filterOptionsData, dashScopeLevel]);
  const filterOptions: Record<string, string[]> = filterOptionsData?.options || {};

  const handleFilterChange = useCallback((key: string, values: string[]) => {
    setFilters(prev => ({ ...prev, [key]: values }));
  }, []);

  const handleToggleFilter = useCallback((key: string) => {
    setVisibleFilters(prev => {
      const next = prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key];
      saveDashVisibleFilters(next);
      return next;
    });
  }, []);

  const clearAllFilters = useCallback(() => {
    setFilters({});
  }, []);

  const seedMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/seed"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/kpis"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/trend"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/at-risk"] });
    }
  });

  const [voiceState, setVoiceState] = useState<"idle" | "loading" | "playing">("idle");
  const [audioRef] = useState<{ current: HTMLAudioElement | null }>({ current: null });
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const handleVoiceSummary = async () => {
    if (voiceState === "playing" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setVoiceState("idle");
      return;
    }
    setVoiceState("loading");
    setVoiceError(null);
    try {
      const response = await authFetch("/api/dashboard/voice-summary");
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || "Failed to generate summary");
      }
      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength === 0) {
        throw new Error("Empty audio response");
      }
      const contentType = response.headers.get("content-type") || "audio/mpeg";
      const blob = new Blob([arrayBuffer], { type: contentType });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => {
        setVoiceState("idle");
        URL.revokeObjectURL(url);
      };
      audio.onerror = () => {
        setVoiceState("idle");
        setVoiceError("Audio playback failed");
        URL.revokeObjectURL(url);
      };
      await audio.play();
      setVoiceState("playing");
    } catch (err) {
      console.error("Voice summary error:", err);
      setVoiceState("idle");
      setVoiceError("Could not generate voice summary");
    }
  };

  const atRiskDeals = atRiskData || [];

  const forecastTrend = (trendData || []).map((item: any) => ({
    name: item.week,
    commit: item.commit,
    probable: item.bestCase,
    closed: item.closedWon,
    quota: item.quota,
  }));

  const closedWon = kpiData?.closedWon || 0;
  const commit = kpiData?.commit || 0;
  const probable = kpiData?.probable || 0;
  const quota = kpiData?.quota || 1;
  const gap = kpiData?.gap || 0;
  const pipeline = kpiData?.pipeline || 0;
  const prediction = kpiData?.prediction || 0;

  const mathForecast = closedWon + commit + probable;
  const hasMyCall = kpiData?.myCall !== null && kpiData?.myCall !== undefined;
  const myCall = hasMyCall ? kpiData.myCall : 0;
  const forecastCall = hasMyCall ? myCall : mathForecast;
  const deltaVsQuota = forecastCall - quota;
  const deltaVsMath = forecastCall - mathForecast;
  const pipelineCoverage = quota > 0 ? (pipeline / quota).toFixed(1) : "0.0";

  const initialKpiCards = [
    { id: 'forecast', title: 'Forecast (Call)', icon: DollarSign, value: forecastCall, color: 'primary', deltas: [
      { label: 'vs Quota', value: deltaVsQuota },
      { label: 'vs Math', value: deltaVsMath },
    ] },
    { id: 'closed', title: 'Closed Won', icon: Briefcase, value: closedWon, color: 'emerald-500', subtext: `${Math.round((closedWon / quota) * 100)}% of Quota`, footer: 'vs PY: --' },
    { id: 'pipeline', title: 'Open Pipeline', icon: Target, value: pipeline, color: 'amber-500', subtext: `Coverage: ${pipelineCoverage}x`, footer: 'vs PY: --' },
  ];

  const [kpiCards, setKpiCards] = useState(initialKpiCards);

  React.useEffect(() => {
    const mf = closedWon + commit + probable;
    const fc = hasMyCall ? myCall : mf;
    const dvq = fc - quota;
    const dvm = fc - mf;
    const pc = quota > 0 ? (pipeline / quota).toFixed(1) : "0.0";
    setKpiCards([
      { id: 'forecast', title: 'Forecast (Call)', icon: DollarSign, value: fc, color: 'primary', deltas: [
        { label: 'vs Quota', value: dvq },
        { label: 'vs Math', value: dvm },
      ] },
      { id: 'closed', title: 'Closed Won', icon: Briefcase, value: closedWon, color: 'emerald-500', subtext: `${Math.round((closedWon / quota) * 100)}% of Quota`, footer: 'vs PY: --' },
      { id: 'pipeline', title: 'Open Pipeline', icon: Target, value: pipeline, color: 'amber-500', subtext: `Coverage: ${pc}x`, footer: 'vs PY: --' },
    ]);
  }, [closedWon, commit, probable, quota, pipeline, myCall, hasMyCall]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragEnd(event: any) {
    const { active, over } = event;

    if (active.id !== over.id) {
      setKpiCards((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);

        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }

  const formatCurrency = (val: number) => {
    if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
    return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  };

  const isLoading = kpiLoading || trendLoading || riskLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="dashboard-loading">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const renderKpiCard = (card: typeof kpiCards[0]) => {
    const colors = kpiColorMap[card.color] || kpiColorMap.primary;
    const cardContent = (
      <Card
        className={`h-full border-0 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden ${card.id === 'forecast' ? 'cursor-pointer hover:scale-[1.02]' : ''}`}
        style={{
          background: colors.gradient,
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          border: `1px solid ${colors.border}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "40%",
            background: "linear-gradient(180deg, rgba(255,255,255,0.05) 0%, transparent 100%)",
            pointerEvents: "none",
            borderRadius: "inherit",
          }}
        />
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 relative">
          <CardTitle className="text-xs font-medium text-muted-foreground tracking-wide uppercase">{card.title}</CardTitle>
          <card.icon className={`h-4 w-4 text-${card.color}`} />
        </CardHeader>
        <CardContent className="relative">
          <div className="text-3xl font-extrabold tracking-tight">{formatCurrency(card.value)}</div>
          {card.deltas && (
            <div className="flex flex-col gap-1 mt-2">
              {card.deltas.map((d) => (
                <div key={d.label} className="text-xs flex items-center gap-1">
                  <span className={`flex items-center font-semibold ${d.value >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                    {d.value >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {formatCurrency(d.value)}
                  </span>
                  <span className="text-muted-foreground/70">{d.label}</span>
                </div>
              ))}
            </div>
          )}
          {card.subtext && (
             <div className="text-xs mt-1.5 flex items-center text-muted-foreground/80">
               {card.subtext}
             </div>
          )}
          {card.footer && (
            <div className="mt-2 text-xs font-medium text-muted-foreground/50 italic">
               {card.footer}
            </div>
          )}
        </CardContent>
      </Card>
    );

    if (card.id === 'forecast') {
      return (
        <Link href="/app/forecast" className="block" data-testid="link-forecast-card">
          {cardContent}
        </Link>
      );
    }
    return cardContent;
  };

  return (
    <div className="flex gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ height: "calc(100vh - 120px)" }}>
      <div className="flex-1 space-y-6 overflow-y-auto pr-2 scrollbar-thin" style={{ flex: "1" }}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Executive Overview</h1>
          <p className="text-muted-foreground">Q1 2026 Forecast Performance</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={voiceState === "playing" ? "default" : "outline"}
            className={`gap-2 ${voiceState === "playing" ? "bg-primary text-primary-foreground animate-pulse" : ""}`}
            onClick={handleVoiceSummary}
            disabled={voiceState === "loading"}
            data-testid="button-voice-summary"
          >
            {voiceState === "loading" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : voiceState === "playing" ? (
              <>
                <Square className="h-4 w-4" />
                Stop
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" />
                Voice Brief
              </>
            )}
          </Button>
          <Button
            data-testid="button-run-sync"
            onClick={() => seedMutation.mutate()}
            disabled={seedMutation.isPending}
          >
            {seedMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Seeding...
              </>
            ) : (
              "Run Sync"
            )}
          </Button>
        </div>
        {voiceError && (
          <p className="text-xs text-destructive mt-1">{voiceError}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2" data-testid="dashboard-filters">
        {visibleFilters.map(fk => {
          const col = filterColumns.find(c => c.key === fk);
          if (!col) return null;
          return (
            <MultiSelectFilter
              key={fk}
              label={col.label}
              filterKey={fk}
              options={filterOptions[fk] || []}
              selected={filters[fk] || []}
              onChange={handleFilterChange}
            />
          );
        })}
        <FilterCustomizer
          allColumns={filterColumns}
          visibleFilters={visibleFilters}
          onToggle={handleToggleFilter}
        />
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-destructive"
            onClick={clearAllFilters}
            data-testid="button-clear-all-filters"
          >
            <X className="h-3 w-3" />
            Clear All
          </Button>
        )}
      </div>

      <DndContext 
        sensors={sensors} 
        collisionDetection={closestCenter} 
        onDragEnd={handleDragEnd}
      >
        <SortableContext 
          items={kpiCards}
          strategy={rectSortingStrategy}
        >
          <div className="grid gap-4 md:grid-cols-3">
            {kpiCards.map((card) => (
              <SortableCard key={card.id} id={card.id}>
                {renderKpiCard(card)}
              </SortableCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {(callHistoryData && callHistoryData.length > 0) && (
        <Card className="shadow-sm border-0" data-testid="card-call-history" style={{ background: "rgba(15,23,42,0.02)", backdropFilter: "blur(8px)", border: "1px solid rgba(148,163,184,0.1)" }}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold tracking-tight">Forecast Call History</CardTitle>
                <CardDescription className="text-xs opacity-60">
                  Your submitted forecast calls over time
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                disabled={aiSummaryLoading}
                data-testid="button-ai-summary"
                onClick={async () => {
                  setAiSummaryLoading(true);
                  setAiSummary(null);
                  try {
                    const latest = callHistoryData[callHistoryData.length - 1];
                    const resp = await authFetch("/api/dashboard/call-summary", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        callAmount: latest.callAmount,
                        closedWon: latest.closedWon,
                        committed: latest.committed,
                        probable: latest.probable,
                        upside: latest.upside,
                        quota: kpiData?.quota || 0,
                        prediction: kpiData?.prediction || 0,
                        keyDeals: latest.keyDeals,
                        assumptions: latest.assumptions,
                      }),
                    });
                    if (!resp.ok) throw new Error("API error");
                    const data = await resp.json();
                    setAiSummary(data.summary || "Unable to generate summary.");
                  } catch {
                    setAiSummary("Unable to generate summary.");
                  } finally {
                    setAiSummaryLoading(false);
                  }
                }}
              >
                {aiSummaryLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI Summary
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={callHistoryData} barGap={2}>
                  <defs>
                    <linearGradient id="callBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.85} />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0.3} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "rgba(148,163,184,0.7)" }}
                    tickFormatter={(v: string) => {
                      const d = new Date(v);
                      return `${d.getMonth() + 1}/${d.getDate()}`;
                    }}
                    axisLine={{ stroke: "rgba(148,163,184,0.1)" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "rgba(148,163,184,0.7)" }}
                    tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                    axisLine={false}
                    tickLine={false}
                    width={55}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "rgba(15,23,42,0.95)",
                      border: "1px solid rgba(99,102,241,0.2)",
                      borderRadius: 8,
                      fontSize: 11,
                      padding: "10px 14px",
                    }}
                    labelFormatter={(v: string) => {
                      const d = new Date(v);
                      return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                    }}
                    formatter={(value: number, name: string) => {
                      const labels: Record<string, string> = {
                        callAmount: "My Call",
                        closedWon: "Closed Won",
                        committed: "Committed",
                        probable: "Probable",
                      };
                      return [`$${value.toLocaleString()}`, labels[name] || name];
                    }}
                  />
                  <Bar dataKey="callAmount" fill="url(#callBarGrad)" radius={[4, 4, 0, 0]} name="callAmount" />
                  <Line type="monotone" dataKey="closedWon" stroke="#34d399" strokeWidth={1.5} dot={false} name="closedWon" />
                  <Line type="monotone" dataKey="committed" stroke="#818cf8" strokeWidth={1.5} dot={false} strokeDasharray="4 3" name="committed" />
                  <Line type="monotone" dataKey="probable" stroke="#f59e0b" strokeWidth={1.5} dot={false} strokeDasharray="4 3" name="probable" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center gap-4 mt-2 ml-2">
              {[
                { label: "My Call", color: "#6366f1" },
                { label: "Closed Won", color: "#34d399" },
                { label: "Committed", color: "#818cf8" },
                { label: "Probable", color: "#f59e0b" },
              ].map(l => (
                <div key={l.label} className="flex items-center gap-1.5">
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: l.color }} />
                  <span style={{ fontSize: 10, color: "rgba(148,163,184,0.7)" }}>{l.label}</span>
                </div>
              ))}
            </div>
            {aiSummary && (
              <div className="mt-3 p-3 rounded-lg" style={{ background: "rgba(99,102,241,0.06)", border: "1px solid rgba(99,102,241,0.12)" }} data-testid="text-ai-summary">
                <div className="flex items-start gap-2">
                  <Sparkles className="h-3.5 w-3.5 mt-0.5 text-indigo-400 shrink-0" />
                  <p className="text-xs leading-relaxed" style={{ color: "rgba(148,163,184,0.9)" }}>{aiSummary}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-7">
        <Card className="col-span-4 shadow-sm border-0" style={{ background: "rgba(15,23,42,0.02)", backdropFilter: "blur(8px)", border: "1px solid rgba(148,163,184,0.1)" }}>
          <CardHeader>
            <CardTitle className="text-base font-semibold tracking-tight">Forecast Trend</CardTitle>
            <CardDescription className="text-xs opacity-60">
              Commit + Closed vs Quota over time
            </CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecastTrend}>
                  <defs>
                    <linearGradient id="colorClosed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#34d399" stopOpacity={0.4}/>
                      <stop offset="100%" stopColor="#34d399" stopOpacity={0.02}/>
                    </linearGradient>
                    <linearGradient id="colorCommit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35}/>
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.1)" />
                  <XAxis 
                    dataKey="name" 
                    stroke="rgba(148,163,184,0.4)" 
                    fontSize={11} 
                    tickLine={false} 
                    axisLine={false}
                    fontWeight={500}
                  />
                  <YAxis 
                    stroke="rgba(148,163,184,0.4)" 
                    fontSize={11} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={(value) => `$${value / 1000}k`}
                    fontWeight={500}
                    width={55}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="closed" name="Closed Won" stroke="#34d399" strokeWidth={2.5} fill="url(#colorClosed)" dot={false} activeDot={{ r: 4, fill: "#34d399", strokeWidth: 0 }} />
                  <Area type="monotone" dataKey="commit" name="Committed" stroke="#6366f1" strokeWidth={2.5} fill="url(#colorCommit)" dot={false} activeDot={{ r: 4, fill: "#6366f1", strokeWidth: 0 }} />
                  <Line type="monotone" dataKey="probable" name="Probable" stroke="#f59e0b" strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={{ r: 4, fill: "#f59e0b", strokeWidth: 0 }} />
                  <Line type="monotone" dataKey="quota" name="Quota" stroke="#ef4444" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: "#ef4444", strokeWidth: 0 }} />
                </ComposedChart>
              </ResponsiveContainer>
              <CustomLegend />
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-3 shadow-sm flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              At Risk Deals
            </CardTitle>
            <CardDescription>
              High value opportunities with recent risk signals
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto p-0">
             <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Deal</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {atRiskDeals.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                        No at-risk deals found. Click "Run Sync" to seed demo data.
                      </TableCell>
                    </TableRow>
                  ) : (
                    atRiskDeals.map((deal: any) => (
                      <TableRow key={deal.id} className="group cursor-pointer hover:bg-muted/50" data-testid={`row-deal-${deal.id}`}>
                        <TableCell className="font-medium">
                          <Link href={`/app/deal/${deal.id}`}>
                             <div className="flex flex-col">
                               <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{deal.accountName}</span>
                               <span className="text-xs text-muted-foreground truncate max-w-[120px]">{deal.name}</span>
                             </div>
                          </Link>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {formatCurrency(deal.iArr)}
                        </TableCell>
                        <TableCell className="text-right">
                           <Badge variant={deal.riskScore > 80 ? "destructive" : "secondary"} className="font-mono">
                             {deal.riskScore}
                           </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
          </CardContent>
          <div className="p-4 border-t border-border bg-muted/20">
             <Button variant="ghost" size="sm" className="w-full text-xs" asChild>
                <Link href="/app/pipeline">View all pipeline risks</Link>
             </Button>
          </div>
        </Card>
      </div>

       <div className="grid gap-4 md:grid-cols-3">
         {[
           { label: "Pipeline Coverage", value: pipeline && gap ? `${(pipeline / gap).toFixed(1)}x` : "0.0x", desc: pipeline && gap && (pipeline / gap) > 3 ? "Healthy (>3.0x)" : "Below target (<3.0x)", status: "good" },
           { label: "Slipped Deals", value: "12", desc: "$450k pushed to next qtr", status: "bad" },
           { label: "Stale Opportunities", value: "8", desc: "No activity > 14 days", status: "warning" },
         ].map((stat, i) => (
           <Card
             key={i}
             className="shadow-sm border-0 overflow-hidden relative"
             style={{
               background: statColorMap[stat.status] || statColorMap.warning,
               backdropFilter: "blur(12px)",
               WebkitBackdropFilter: "blur(12px)",
               border: "1px solid rgba(148,163,184,0.1)",
             }}
           >
             <div
               style={{
                 position: "absolute",
                 top: 0,
                 left: 0,
                 right: 0,
                 height: "40%",
                 background: "linear-gradient(180deg, rgba(255,255,255,0.04) 0%, transparent 100%)",
                 pointerEvents: "none",
               }}
             />
             <CardHeader className="pb-2 relative">
               <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
             </CardHeader>
             <CardContent className="relative">
                <div className="text-3xl font-extrabold tracking-tight">{stat.value}</div>
                <div className={
                  `text-xs mt-1.5 font-semibold ${
                    stat.status === 'good' ? 'text-emerald-500' : 
                    stat.status === 'bad' ? 'text-destructive' : 
                    'text-amber-500'
                  }`
                }>
                  {stat.desc}
                </div>
             </CardContent>
           </Card>
         ))}
      </div>
      </div>
      <div className="hidden lg:block shrink-0" style={{ width: "18%" }}>
        <AIChatPanel />
      </div>
    </div>
  );
}

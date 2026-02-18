import React, { useState, useMemo, useCallback, useEffect } from "react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Line, 
  ComposedChart,
  Area
} from "recharts";
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  DollarSign, 
  Target, 
  Briefcase,
  GripHorizontal,
  Loader2,
  Volume2,
  Square,
  X,
  Sparkles,
  Mic,
  Download,
  MessageSquare,
  BarChart3,
  ChevronRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
           className="absolute top-3 right-3 p-1.5 text-gray-300 hover:text-gray-400 cursor-grab active:cursor-grabbing z-10 transition-colors rounded-lg hover:bg-gray-50"
        >
           <GripHorizontal className="h-3.5 w-3.5" />
        </div>
        {children}
      </div>
    </div>
  );
}

const AppleTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      className="bg-card border border-border"
      style={{
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        borderRadius: "16px",
        padding: "14px 18px",
        boxShadow: "0 4px 24px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)",
      }}
    >
      <p className="text-muted-foreground" style={{ fontSize: "11px", marginBottom: "10px", fontWeight: 600, letterSpacing: "0.02em" }}>{label}</p>
      {payload.map((entry: any, i: number) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: i < payload.length - 1 ? "6px" : 0 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: entry.color }} />
          <span className="text-foreground/70" style={{ fontSize: "12px", fontWeight: 500 }}>{entry.name}</span>
          <span className="text-foreground" style={{ fontSize: "12px", fontWeight: 600, marginLeft: "auto" }}>
            {entry.value < 0 ? `($${Math.abs(entry.value).toLocaleString("en-US", { maximumFractionDigits: 0 })})` : `$${entry.value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`}
          </span>
        </div>
      ))}
    </div>
  );
};

const AppleLegend = () => (
  <div style={{ display: "flex", gap: "24px", justifyContent: "center", paddingTop: "16px" }}>
    {[
      { color: appleColors.green, label: "Closed Won" },
      { color: appleColors.blue, label: "Committed" },
      { color: appleColors.orange, label: "Probable" },
      { color: appleColors.red, label: "Quota" },
    ].map((item) => (
      <div key={item.label} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: item.color }} />
        <span className="text-muted-foreground" style={{ fontSize: "12px", fontWeight: 500 }}>{item.label}</span>
      </div>
    ))}
  </div>
);

const appleColors = {
  blue: "#007aff",
  green: "#34c759",
  orange: "#ff9f0a",
  red: "#ff3b30",
  purple: "#af52de",
  teal: "#5ac8fa",
};

const kpiStyles: Record<string, { iconBg: string; iconColor: string }> = {
  primary: { iconBg: "rgba(0,122,255,0.1)", iconColor: appleColors.blue },
  "emerald-500": { iconBg: "rgba(52,199,89,0.1)", iconColor: appleColors.green },
  "amber-500": { iconBg: "rgba(255,159,10,0.1)", iconColor: appleColors.orange },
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
  const [activeTab, setActiveTab] = useState<"current" | "next" | "ntm">("current");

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

  const { data: filterOptionsData } = useQuery<any>({ queryKey: ["/api/forecast/filter-options"] });
  const { data: kpiData, isLoading: kpiLoading } = useQuery<any>({ queryKey: [kpiUrl] });
  const { data: trendData, isLoading: trendLoading } = useQuery<any[]>({ queryKey: ["/api/dashboard/trend"] });

  const currentQuarter = useMemo(() => {
    const now = new Date();
    const fy = now.getMonth() >= 1 ? now.getFullYear() + 1 : now.getFullYear();
    const q = now.getMonth() >= 1 && now.getMonth() <= 4 ? 1 : now.getMonth() >= 5 && now.getMonth() <= 7 ? 2 : now.getMonth() >= 8 && now.getMonth() <= 10 ? 3 : 4;
    return `Q${q}-FY${fy}`;
  }, []);
  const { data: callHistoryData } = useQuery<any[]>({ queryKey: [`/api/dashboard/call-history?quarter=${currentQuarter}`] });
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiSummaryLoading, setAiSummaryLoading] = useState(false);

  const fetchAiSummary = useCallback(() => {
    if (!callHistoryData || callHistoryData.length === 0 || aiSummaryLoading) return;
    setAiSummaryLoading(true);
    const latest = callHistoryData[callHistoryData.length - 1];
    authFetch("/api/dashboard/call-summary", {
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
    })
      .then(resp => {
        if (!resp.ok) throw new Error("API error");
        return resp.json();
      })
      .then(data => setAiSummary(data.summary || "Unable to generate summary."))
      .catch(() => setAiSummary("Unable to generate summary."))
      .finally(() => setAiSummaryLoading(false));
  }, [callHistoryData, kpiData, aiSummaryLoading]);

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
    if (!over || active.id === over.id) return;
    setKpiCards((items) => {
      const oldIndex = items.findIndex((item) => item.id === active.id);
      const newIndex = items.findIndex((item) => item.id === over.id);
      return arrayMove(items, oldIndex, newIndex);
    });
  }

  const formatCurrency = (val: number) => {
    if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
    return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  };

  const isLoading = kpiLoading || trendLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="dashboard-loading">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: appleColors.blue }} />
      </div>
    );
  }

  const renderKpiCard = (card: typeof kpiCards[0]) => {
    const styles = kpiStyles[card.color] || kpiStyles.primary;
    const cardContent = (
      <div
        className={`h-full overflow-hidden apple-card ${card.id === 'forecast' ? 'cursor-pointer hover:scale-[1.02]' : ''}`}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[13px] font-semibold tracking-wide text-muted-foreground">{card.title}</span>
            <div
              className="flex items-center justify-center"
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: styles.iconBg,
              }}
            >
              <card.icon className="h-[18px] w-[18px]" style={{ color: styles.iconColor }} />
            </div>
          </div>
          <div className="text-[32px] font-bold tracking-tight text-foreground" style={{ letterSpacing: "-0.02em" }}>
            {formatCurrency(card.value)}
          </div>
          {card.deltas && (
            <div className="flex flex-col gap-1.5 mt-3">
              {card.deltas.map((d) => (
                <div key={d.label} className="text-[13px] flex items-center gap-1.5">
                  <span className="flex items-center font-semibold" style={{ color: d.value >= 0 ? appleColors.green : appleColors.red }}>
                    {d.value >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                    {formatCurrency(d.value)}
                  </span>
                  <span className="text-muted-foreground">{d.label}</span>
                </div>
              ))}
            </div>
          )}
          {card.subtext && (
             <div className="text-[13px] mt-2 font-medium text-muted-foreground">
               {card.subtext}
             </div>
          )}
          {card.footer && (
            <div className="mt-2 text-[12px] font-medium text-muted-foreground/60">
               {card.footer}
            </div>
          )}
        </div>
      </div>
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
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-stretch rounded-xl border border-border/60 overflow-hidden shadow-sm bg-muted/30">
            {([
              { key: "current" as const, label: "Current Quarter" },
              { key: "next" as const, label: "Next Quarter" },
              { key: "ntm" as const, label: "NTM Pipeline" },
            ]).map((tab, i) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`relative px-6 py-2.5 text-[15px] font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
                  activeTab === tab.key
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
                } ${i > 0 ? "border-l border-border/40" : ""}`}
                style={{ letterSpacing: "-0.01em" }}
                data-testid={`tab-${tab.key}-quarter`}
              >
                {tab.label}
                {activeTab === tab.key && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full" style={{ background: appleColors.blue }} />
                )}
              </button>
            ))}
          </div>
          <p className="text-[15px] mt-2 text-muted-foreground">
            {activeTab === "current" ? "Q1 2026 Forecast Performance" : activeTab === "next" ? "Q2 2026 Forecast Performance" : "Next Twelve Months Pipeline"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant={voiceState === "playing" ? "default" : "outline"}
            className={`gap-2 rounded-full px-5 h-10 text-[13px] font-medium ${voiceState === "playing" ? "animate-pulse" : ""}`}
            style={voiceState === "playing" ? { background: appleColors.blue } : { borderColor: "rgba(0,0,0,0.1)" }}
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
            className="rounded-full px-5 h-10 text-[13px] font-medium"
            style={{ background: appleColors.blue }}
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
          <p className="text-[13px] mt-1" style={{ color: appleColors.red }}>{voiceError}</p>
        )}
      </div>

      {activeTab === "next" ? (
        <div className="flex flex-col items-center justify-center py-32 apple-card">
          <p className="text-[17px] font-semibold text-muted-foreground/50">Next Quarter Summary</p>
          <p className="text-[13px] mt-2 text-muted-foreground/40">Coming soon</p>
        </div>
      ) : activeTab === "ntm" ? (
        <div className="flex flex-col items-center justify-center py-32 apple-card">
          <p className="text-[17px] font-semibold text-muted-foreground/50">NTM Pipeline</p>
          <p className="text-[13px] mt-2 text-muted-foreground/40">Coming soon</p>
        </div>
      ) : (
      <>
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
            className="h-8 gap-1.5 text-[12px] rounded-full"
            style={{ color: "#86868b" }}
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
          <div className="grid gap-5 md:grid-cols-3">
            {kpiCards.map((card) => (
              <SortableCard key={card.id} id={card.id}>
                {renderKpiCard(card)}
              </SortableCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {(callHistoryData && callHistoryData.length > 0) && (
        <div className="apple-card" data-testid="card-call-history">
          <div className="p-6 pb-2">
            <h3 className="text-[17px] font-semibold tracking-tight text-foreground">
              Forecast Call History
            </h3>
            <p className="text-[13px] mt-1 text-muted-foreground">
              Your submitted forecast calls over time
            </p>
          </div>
          <div className="px-6 pb-6">
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={callHistoryData} barGap={2}>
                  <defs>
                    <linearGradient id="callBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={appleColors.blue} stopOpacity={0.85} />
                      <stop offset="100%" stopColor={appleColors.blue} stopOpacity={0.2} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.04)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "currentColor", fontWeight: 500 }}
                    className="text-muted-foreground"
                    tickFormatter={(v: string) => {
                      const d = new Date(v);
                      return `${d.getMonth() + 1}/${d.getDate()}`;
                    }}
                    axisLine={{ stroke: "hsl(var(--border))" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "currentColor", fontWeight: 500 }}
                    className="text-muted-foreground"
                    tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                    axisLine={false}
                    tickLine={false}
                    width={55}
                  />
                  <Tooltip
                    content={({ active, payload, label }: any) => {
                      if (!active || !payload?.length) return null;
                      const labels: Record<string, string> = { callAmount: "My Call", closedWon: "Closed Won", committed: "Committed", probable: "Probable" };
                      const d = new Date(label);
                      const formatted = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                      return (
                        <div className="bg-card border border-border" style={{ backdropFilter: "blur(24px)", borderRadius: 16, padding: "14px 18px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
                          <p className="text-muted-foreground" style={{ fontSize: 11, marginBottom: 10, fontWeight: 600 }}>{formatted}</p>
                          {payload.map((entry: any, i: number) => (
                            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: i < payload.length - 1 ? 6 : 0 }}>
                              <div style={{ width: 8, height: 8, borderRadius: "50%", background: entry.color }} />
                              <span className="text-foreground/70" style={{ fontSize: 12, fontWeight: 500 }}>{labels[entry.name] || entry.name}</span>
                              <span className="text-foreground" style={{ fontSize: 12, fontWeight: 600, marginLeft: "auto" }}>${entry.value.toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="callAmount" fill="url(#callBarGrad)" radius={[6, 6, 0, 0]} name="callAmount" />
                  <Line type="monotone" dataKey="closedWon" stroke={appleColors.green} strokeWidth={2} dot={false} name="closedWon" />
                  <Line type="monotone" dataKey="committed" stroke={appleColors.blue} strokeWidth={2} dot={false} strokeDasharray="4 3" name="committed" />
                  <Line type="monotone" dataKey="probable" stroke={appleColors.orange} strokeWidth={2} dot={false} strokeDasharray="4 3" name="probable" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center gap-5 mt-3">
              {[
                { label: "My Call", color: appleColors.blue },
                { label: "Closed Won", color: appleColors.green },
                { label: "Committed", color: appleColors.blue },
                { label: "Probable", color: appleColors.orange },
              ].map(l => (
                <div key={l.label} className="flex items-center gap-2">
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: l.color }} />
                  <span className="text-muted-foreground" style={{ fontSize: 12, fontWeight: 500 }}>{l.label}</span>
                </div>
              ))}
            </div>
            {callHistoryData && callHistoryData.length > 0 && (
              <div
                className="mt-4 p-4"
                style={{
                  background: "rgba(0,122,255,0.04)",
                  borderRadius: 16,
                  border: "1px solid rgba(0,122,255,0.08)",
                }}
                data-testid="text-ai-summary"
              >
                {aiSummary ? (
                  <div className="flex items-start gap-3">
                    <Sparkles className="h-4 w-4 mt-0.5 shrink-0" style={{ color: appleColors.blue }} />
                    <p className="text-[13px] leading-relaxed text-foreground/70">{aiSummary}</p>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    {aiSummaryLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" style={{ color: appleColors.blue }} />
                        <p className="text-[13px] text-foreground/70">Generating AI summary...</p>
                      </>
                    ) : (
                      <button
                        onClick={fetchAiSummary}
                        className="flex items-center gap-2 text-[13px] font-medium hover:opacity-80 transition-opacity"
                        style={{ color: appleColors.blue }}
                        data-testid="btn-generate-ai-summary"
                      >
                        <Sparkles className="h-4 w-4" />
                        Generate AI Summary
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="apple-card">
        <div className="p-6 pb-2">
          <h3 className="text-[17px] font-semibold tracking-tight text-foreground">
            Forecast Trend
          </h3>
          <p className="text-[13px] mt-1 text-muted-foreground">
            Commit + Closed vs Quota over time
          </p>
        </div>
        <div className="px-6 pb-6">
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={forecastTrend}>
                <defs>
                  <linearGradient id="colorClosed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={appleColors.green} stopOpacity={0.25}/>
                    <stop offset="100%" stopColor={appleColors.green} stopOpacity={0.02}/>
                  </linearGradient>
                  <linearGradient id="colorCommit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={appleColors.blue} stopOpacity={0.2}/>
                    <stop offset="100%" stopColor={appleColors.blue} stopOpacity={0.02}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 12, fill: "currentColor", fontWeight: 500 }}
                  className="text-muted-foreground"
                  tickLine={false} 
                  axisLine={false}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: "currentColor", fontWeight: 500 }}
                  className="text-muted-foreground"
                  tickLine={false} 
                  axisLine={false}
                  tickFormatter={(value) => `$${value / 1000}k`}
                  width={55}
                />
                <Tooltip content={<AppleTooltip />} />
                <Area type="monotone" dataKey="closed" name="Closed Won" stroke={appleColors.green} strokeWidth={2.5} fill="url(#colorClosed)" dot={false} activeDot={{ r: 5, fill: appleColors.green, strokeWidth: 2, stroke: "#fff" }} />
                <Area type="monotone" dataKey="commit" name="Committed" stroke={appleColors.blue} strokeWidth={2.5} fill="url(#colorCommit)" dot={false} activeDot={{ r: 5, fill: appleColors.blue, strokeWidth: 2, stroke: "#fff" }} />
                <Line type="monotone" dataKey="probable" name="Probable" stroke={appleColors.orange} strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={{ r: 5, fill: appleColors.orange, strokeWidth: 2, stroke: "#fff" }} />
                <Line type="monotone" dataKey="quota" name="Quota" stroke={appleColors.red} strokeWidth={2} dot={false} activeDot={{ r: 5, fill: appleColors.red, strokeWidth: 2, stroke: "#fff" }} />
              </ComposedChart>
            </ResponsiveContainer>
            <AppleLegend />
          </div>
        </div>
      </div>

      <VoiceOfFieldDashboard />

      <AIChatPanel />
      </>
      )}
    </div>
  );
}

function VoiceOfFieldDashboard() {
  const [showExecSummary, setShowExecSummary] = useState(false);

  const { data: execData, isLoading: execLoading } = useQuery<{
    totalSessions: number;
    completedSessions: number;
    execSummary: string | null;
    topThemes: [string, number][];
    sessions: { id: number; userName: string; territory: string; area: string; geo: string; summary: string; themes: string[]; completedAt: string }[];
  }>({
    queryKey: ["/api/qmi/exec-summary"],
    queryFn: async () => {
      const res = await authFetch("/api/qmi/exec-summary");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    staleTime: 120_000,
  });

  const downloadReport = () => {
    if (!execData) return;
    const lines: string[] = [
      "QUARTERLY MARKET INTELLIGENCE (QMI) REPORT",
      "=" .repeat(50),
      "",
      `Total Interviews: ${execData.completedSessions}`,
      `Generated: ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`,
      "",
      "TOP THEMES",
      "-".repeat(30),
    ];
    execData.topThemes.forEach(([theme, count]) => {
      lines.push(`  * ${theme} (mentioned ${count}x)`);
    });
    lines.push("", "EXECUTIVE SUMMARY", "-".repeat(30), execData.execSummary || "No summary available", "");

    execData.sessions.forEach((s) => {
      lines.push("", `--- ${s.userName} (${s.territory || s.area || s.geo || "N/A"}) ---`);
      lines.push(`Date: ${new Date(s.completedAt).toLocaleDateString()}`);
      lines.push(s.summary || "No summary");
      if (s.themes?.length) lines.push(`Themes: ${s.themes.join(", ")}`);
    });

    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `QMI_Report_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="apple-card" data-testid="card-voice-of-field">
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(175,82,222,0.1)" }}>
              <Mic className="h-[18px] w-[18px]" style={{ color: "#af52de" }} />
            </div>
            <div>
              <h3 className="text-[17px] font-semibold tracking-tight text-foreground">
                Voice of the Field
              </h3>
              <p className="text-[13px] text-muted-foreground">
                QMI market intelligence from the field
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {execData?.completedSessions ? (
              <Button
                variant="outline"
                size="sm"
                onClick={downloadReport}
                className="gap-1.5 text-[12px] rounded-full h-8 border-border/60"
                data-testid="button-download-qmi"
              >
                <Download className="h-3.5 w-3.5" />
                Download Report
              </Button>
            ) : null}
            <Link href="/app/ae-workspace">
              <Button variant="ghost" size="sm" className="gap-1 text-[12px] rounded-full h-8" data-testid="link-view-all-qmi">
                View All
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        {execLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin" style={{ color: "#af52de" }} />
          </div>
        ) : !execData || execData.completedSessions === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <MessageSquare className="h-8 w-8 mb-3 text-muted-foreground/30" />
            <p className="text-[14px] font-medium text-muted-foreground/60">No QMI interviews completed yet</p>
            <p className="text-[12px] text-muted-foreground/40 mt-1">Field reps can start interviews from the AE Workspace</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-muted/30">
                <p className="text-[12px] font-semibold text-muted-foreground tracking-wide uppercase">Interviews</p>
                <p className="text-[24px] font-bold text-foreground mt-1" style={{ letterSpacing: "-0.02em" }}>{execData.completedSessions}</p>
              </div>
              <div className="p-4 rounded-2xl bg-muted/30">
                <p className="text-[12px] font-semibold text-muted-foreground tracking-wide uppercase">In Progress</p>
                <p className="text-[24px] font-bold text-foreground mt-1" style={{ letterSpacing: "-0.02em" }}>{execData.totalSessions - execData.completedSessions}</p>
              </div>
              <div className="p-4 rounded-2xl bg-muted/30">
                <p className="text-[12px] font-semibold text-muted-foreground tracking-wide uppercase">Key Themes</p>
                <p className="text-[24px] font-bold text-foreground mt-1" style={{ letterSpacing: "-0.02em" }}>{execData.topThemes.length}</p>
              </div>
            </div>

            {execData.topThemes.length > 0 && (
              <div>
                <p className="text-[12px] font-semibold text-muted-foreground tracking-wide uppercase mb-2">Top Themes</p>
                <div className="flex flex-wrap gap-2">
                  {execData.topThemes.map(([theme, count], i) => (
                    <Badge
                      key={i}
                      variant="outline"
                      className="text-[11px] rounded-full gap-1"
                      style={{ background: "rgba(175,82,222,0.06)", color: "#8b5cf6", borderColor: "rgba(175,82,222,0.2)" }}
                    >
                      {theme}
                      <span className="text-muted-foreground/60 ml-0.5">{count}x</span>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {execData.execSummary && (
              <div>
                <button
                  onClick={() => setShowExecSummary(!showExecSummary)}
                  className="flex items-center gap-2 text-[13px] font-semibold cursor-pointer hover:opacity-80 transition-opacity"
                  style={{ color: "#af52de" }}
                  data-testid="button-toggle-exec-summary"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {showExecSummary ? "Hide Executive Summary" : "View Executive Summary"}
                  <ChevronRight className={`h-3.5 w-3.5 transition-transform ${showExecSummary ? "rotate-90" : ""}`} />
                </button>
                {showExecSummary && (
                  <div
                    className="mt-3 p-4 text-[13px] leading-relaxed text-foreground/80 whitespace-pre-wrap"
                    style={{ background: "rgba(175,82,222,0.04)", borderRadius: 16, border: "1px solid rgba(175,82,222,0.08)" }}
                    data-testid="text-exec-summary"
                  >
                    {execData.execSummary}
                  </div>
                )}
              </div>
            )}

            <div>
              <p className="text-[12px] font-semibold text-muted-foreground tracking-wide uppercase mb-2">Recent Interviews</p>
              <div className="space-y-2">
                {execData.sessions.slice(0, 5).map((s) => (
                  <div key={s.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/20 hover:bg-muted/40 transition-colors">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-muted/60">
                      <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-foreground truncate">{s.userName}</p>
                      <p className="text-[11px] text-muted-foreground">{s.territory || s.area || s.geo || "—"} &middot; {new Date(s.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p>
                    </div>
                    {s.themes?.length > 0 && (
                      <Badge variant="outline" className="text-[10px] rounded-full shrink-0">{s.themes.length} themes</Badge>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-dashed border-border/60 text-center">
              <BarChart3 className="h-5 w-5 mx-auto mb-2 text-muted-foreground/30" />
              <p className="text-[13px] font-medium text-muted-foreground/50">Advanced Analytics</p>
              <p className="text-[11px] text-muted-foreground/40">Trend analysis, sentiment tracking, and more — coming soon</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

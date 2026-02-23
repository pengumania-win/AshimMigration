import { useState, useEffect, useCallback, createContext, useContext, useRef } from "react";
import { useLocation } from "wouter";
import { BarChart3, Hammer, GitCompareArrows, CalendarDays } from "lucide-react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/queryClient";
import Forecast from "./Forecast";
import ForecastBridge from "./ForecastBridge";
import ForecastBuilder from "./ForecastBuilder";
import { ForecastCalendarView, type TerritoryOpp } from "./SellMore";

const tabs = [
  { key: "forecast" as const, label: "Forecast", icon: BarChart3, path: "/app/forecast" },
  { key: "builder" as const, label: "Builder", icon: Hammer, path: "/app/forecast/builder" },
  { key: "calendar" as const, label: "Forecast & Calendar", icon: CalendarDays, path: "/app/forecast/calendar" },
  { key: "bridge" as const, label: "Bridge", icon: GitCompareArrows, path: "/app/forecast/bridge" },
] as const;

type TabKey = (typeof tabs)[number]["key"];

function getActiveTab(): TabKey {
  const path = window.location.pathname;
  if (path.includes("/forecast/builder")) return "builder";
  if (path.includes("/forecast/calendar")) return "calendar";
  if (path.includes("/forecast/bridge")) return "bridge";
  return "forecast";
}

interface PortalContextValue {
  nearTabs: HTMLDivElement | null;
  midSlot: HTMLDivElement | null;
  actions: HTMLDivElement | null;
}

const PortalContext = createContext<PortalContextValue>({ nearTabs: null, midSlot: null, actions: null });

export function usePortals() {
  return useContext(PortalContext);
}

export function NearTabsSlot({ children }: { children: React.ReactNode }) {
  const { nearTabs } = usePortals();
  if (!nearTabs) return null;
  return createPortal(children, nearTabs);
}

export function MidSlot({ children }: { children: React.ReactNode }) {
  const { midSlot } = usePortals();
  if (!midSlot) return null;
  return createPortal(children, midSlot);
}

export function ActionsSlot({ children }: { children: React.ReactNode }) {
  const { actions } = usePortals();
  if (!actions) return null;
  return createPortal(children, actions);
}

function ForecastCalendarTab() {
  const { data: opps = [], isLoading } = useQuery<TerritoryOpp[]>({
    queryKey: ["/api/ae/territory-opps"],
    queryFn: async () => { const res = await authFetch("/api/ae/territory-opps"); if (!res.ok) return []; return res.json(); },
    staleTime: 60_000,
  });

  return <ForecastCalendarView opps={opps} showOwner={true} testIdPrefix="forecast-calendar" isLoading={isLoading} />;
}

export default function ForecastModule() {
  const [location, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<TabKey>(getActiveTab);
  const nearTabsRef = useRef<HTMLDivElement>(null);
  const midSlotRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [portalValue, setPortalValue] = useState<PortalContextValue>({ nearTabs: null, midSlot: null, actions: null });

  useEffect(() => {
    setActiveTab(getActiveTab());
  }, [location]);

  useEffect(() => {
    setPortalValue({ nearTabs: nearTabsRef.current, midSlot: midSlotRef.current, actions: actionsRef.current });
  }, []);

  const handleTabChange = useCallback((key: TabKey) => {
    const tab = tabs.find(t => t.key === key);
    if (tab) {
      setLocation(tab.path);
      setActiveTab(key);
    }
  }, [setLocation]);

  return (
    <PortalContext.Provider value={portalValue}>
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-4" data-testid="forecast-module-page">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="inline-flex items-stretch rounded-lg border border-border/60 overflow-hidden shadow-sm bg-muted/30">
              {tabs.map((tab, i) => (
                <button
                  key={tab.key}
                  onClick={() => handleTabChange(tab.key)}
                  className={`relative flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
                    activeTab === tab.key
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
                  } ${i > 0 ? "border-l border-border/40" : ""}`}
                  style={{ letterSpacing: "-0.01em" }}
                  data-testid={`tab-${tab.key}`}
                >
                  <tab.icon className="h-3.5 w-3.5" />
                  {tab.label}
                  {activeTab === tab.key && (
                    <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full" style={{ background: "#007aff" }} />
                  )}
                </button>
              ))}
            </div>
            <div className="w-px h-6 bg-border/50" />
            <div ref={nearTabsRef} className="flex items-center gap-2" />
          </div>
          <div className="flex items-center gap-3">
            <div ref={midSlotRef} className="flex items-center gap-2" />
            <div ref={actionsRef} className="flex items-center gap-2" />
          </div>
        </div>

        {activeTab === "forecast" && <Forecast />}
        {activeTab === "builder" && <ForecastBuilder />}
        {activeTab === "calendar" && <ForecastCalendarTab />}
        {activeTab === "bridge" && <ForecastBridge />}
      </div>
    </PortalContext.Provider>
  );
}

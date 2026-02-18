import { useState, useEffect, useCallback, createContext, useContext, useRef } from "react";
import { useLocation } from "wouter";
import { BarChart3, Hammer, GitCompareArrows } from "lucide-react";
import { createPortal } from "react-dom";
import Forecast from "./Forecast";
import ForecastBridge from "./ForecastBridge";
import ForecastBuilder from "./ForecastBuilder";

const tabs = [
  { key: "forecast" as const, label: "Forecast", icon: BarChart3, path: "/app/forecast" },
  { key: "builder" as const, label: "Builder", icon: Hammer, path: "/app/forecast/builder" },
  { key: "bridge" as const, label: "Bridge", icon: GitCompareArrows, path: "/app/forecast/bridge" },
] as const;

type TabKey = (typeof tabs)[number]["key"];

function getActiveTab(): TabKey {
  const path = window.location.pathname;
  if (path.includes("/forecast/builder")) return "builder";
  if (path.includes("/forecast/bridge")) return "bridge";
  return "forecast";
}

const ToolbarPortalContext = createContext<HTMLDivElement | null>(null);
export function useToolbarPortal() {
  return useContext(ToolbarPortalContext);
}

export function ToolbarSlot({ children }: { children: React.ReactNode }) {
  const container = useToolbarPortal();
  if (!container) return null;
  return createPortal(children, container);
}

export default function ForecastModule() {
  const [location, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<TabKey>(getActiveTab);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [toolbarContainer, setToolbarContainer] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTab(getActiveTab());
  }, [location]);

  useEffect(() => {
    if (toolbarRef.current) {
      setToolbarContainer(toolbarRef.current);
    }
  }, []);

  const handleTabChange = useCallback((key: TabKey) => {
    const tab = tabs.find(t => t.key === key);
    if (tab) {
      setLocation(tab.path);
      setActiveTab(key);
    }
  }, [setLocation]);

  return (
    <ToolbarPortalContext.Provider value={toolbarContainer}>
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-4" data-testid="forecast-module-page">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="inline-flex items-stretch rounded-xl border border-border/60 overflow-hidden shadow-sm bg-muted/30">
            {tabs.map((tab, i) => (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={`relative flex items-center gap-2 px-6 py-2.5 text-[15px] font-semibold tracking-tight transition-all duration-200 cursor-pointer ${
                  activeTab === tab.key
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground/50 hover:text-muted-foreground/80 hover:bg-background/50"
                } ${i > 0 ? "border-l border-border/40" : ""}`}
                style={{ letterSpacing: "-0.01em" }}
                data-testid={`tab-${tab.key}`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
                {activeTab === tab.key && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full" style={{ background: "#007aff" }} />
                )}
              </button>
            ))}
          </div>
          <div ref={toolbarRef} className="flex items-center gap-2 flex-wrap" />
        </div>

        {activeTab === "forecast" && <Forecast />}
        {activeTab === "builder" && <ForecastBuilder />}
        {activeTab === "bridge" && <ForecastBridge />}
      </div>
    </ToolbarPortalContext.Provider>
  );
}

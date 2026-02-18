import { useState, useEffect, createContext, useContext } from "react";
import { useLocation } from "wouter";
import { BarChart3, Hammer, GitCompareArrows } from "lucide-react";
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

type ToolbarContextType = {
  setToolbar: (node: React.ReactNode) => void;
};
const ToolbarContext = createContext<ToolbarContextType>({ setToolbar: () => {} });
export const useToolbar = () => useContext(ToolbarContext);

export default function ForecastModule() {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<TabKey>(getActiveTab);
  const [toolbar, setToolbar] = useState<React.ReactNode>(null);

  useEffect(() => {
    setActiveTab(getActiveTab());
  }, [window.location.pathname]);

  useEffect(() => {
    const handlePopState = () => setActiveTab(getActiveTab());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleTabChange = (key: TabKey) => {
    const tab = tabs.find(t => t.key === key);
    if (tab) {
      setToolbar(null);
      setLocation(tab.path);
      setActiveTab(key);
    }
  };

  return (
    <ToolbarContext.Provider value={{ setToolbar }}>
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
          {toolbar && (
            <div className="flex items-center gap-2 flex-wrap">
              {toolbar}
            </div>
          )}
        </div>

        {activeTab === "forecast" && <Forecast />}
        {activeTab === "builder" && <ForecastBuilder />}
        {activeTab === "bridge" && <ForecastBridge />}
      </div>
    </ToolbarContext.Provider>
  );
}

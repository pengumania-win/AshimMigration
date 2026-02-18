import { createContext, useContext, useEffect, useState, useCallback } from "react";

type CompactLevel = "standard" | "compact" | "ultra";

interface CompactContextValue {
  compact: boolean;
  compactLevel: CompactLevel;
  setCompactLevel: (v: CompactLevel) => void;
  toggleCompact: () => void;
  setCompact: (v: boolean) => void;
}

const CompactContext = createContext<CompactContextValue>({
  compact: false,
  compactLevel: "standard",
  setCompactLevel: () => {},
  toggleCompact: () => {},
  setCompact: () => {},
});

const LEVELS: CompactLevel[] = ["standard", "compact", "ultra"];

export function CompactProvider({ children }: { children: React.ReactNode }) {
  const [compactLevel, setCompactLevelState] = useState<CompactLevel>(() => {
    if (typeof window === "undefined") return "standard";
    const stored = localStorage.getItem("compactLevel");
    if (stored === "compact" || stored === "ultra") return stored;
    if (localStorage.getItem("compact") === "true") return "compact";
    return "standard";
  });

  const compact = compactLevel !== "standard";

  const setCompactLevel = useCallback((v: CompactLevel) => {
    setCompactLevelState(v);
    localStorage.setItem("compactLevel", v);
    localStorage.setItem("compact", String(v !== "standard"));
  }, []);

  const setCompact = useCallback((v: boolean) => {
    setCompactLevel(v ? "compact" : "standard");
  }, [setCompactLevel]);

  const toggleCompact = useCallback(() => {
    setCompactLevelState(prev => {
      const idx = LEVELS.indexOf(prev);
      const next = LEVELS[(idx + 1) % LEVELS.length];
      localStorage.setItem("compactLevel", next);
      localStorage.setItem("compact", String(next !== "standard"));
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("compact", compact);
    document.documentElement.classList.toggle("ultra-compact", compactLevel === "ultra");
  }, [compact, compactLevel]);

  return (
    <CompactContext.Provider value={{ compact, compactLevel, setCompactLevel, toggleCompact, setCompact }}>
      {children}
    </CompactContext.Provider>
  );
}

export function useCompact() {
  return useContext(CompactContext);
}

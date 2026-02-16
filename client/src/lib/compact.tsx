import { createContext, useContext, useEffect, useState, useCallback } from "react";

interface CompactContextValue {
  compact: boolean;
  setCompact: (v: boolean) => void;
  toggleCompact: () => void;
}

const CompactContext = createContext<CompactContextValue>({
  compact: false,
  setCompact: () => {},
  toggleCompact: () => {},
});

export function CompactProvider({ children }: { children: React.ReactNode }) {
  const [compact, setCompactState] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("compact") === "true";
  });

  const setCompact = useCallback((v: boolean) => {
    setCompactState(v);
    localStorage.setItem("compact", String(v));
  }, []);

  const toggleCompact = useCallback(() => {
    setCompactState(prev => {
      const next = !prev;
      localStorage.setItem("compact", String(next));
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("compact", compact);
  }, [compact]);

  return (
    <CompactContext.Provider value={{ compact, setCompact, toggleCompact }}>
      {children}
    </CompactContext.Provider>
  );
}

export function useCompact() {
  return useContext(CompactContext);
}

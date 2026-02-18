import { createContext, useContext, useState, useCallback } from "react";

interface TickerContextValue {
  tickerVisible: boolean;
  setTickerVisible: (v: boolean) => void;
  toggleTicker: () => void;
}

const TickerContext = createContext<TickerContextValue>({
  tickerVisible: true,
  setTickerVisible: () => {},
  toggleTicker: () => {},
});

export function TickerProvider({ children }: { children: React.ReactNode }) {
  const [tickerVisible, setTickerVisibleState] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const stored = localStorage.getItem("tickerVisible");
    return stored === null ? true : stored === "true";
  });

  const setTickerVisible = useCallback((v: boolean) => {
    setTickerVisibleState(v);
    localStorage.setItem("tickerVisible", String(v));
  }, []);

  const toggleTicker = useCallback(() => {
    setTickerVisibleState(prev => {
      const next = !prev;
      localStorage.setItem("tickerVisible", String(next));
      return next;
    });
  }, []);

  return (
    <TickerContext.Provider value={{ tickerVisible, setTickerVisible, toggleTicker }}>
      {children}
    </TickerContext.Provider>
  );
}

export function useTicker() {
  return useContext(TickerContext);
}

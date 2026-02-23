import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { setAuthToken, getAuthToken } from "./queryClient";

type User = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  tenantId: number | null;
  allowedNavItems?: string[];
};

const SLUG_TO_PATH: Record<string, string> = {
  "dashboard": "/app/dashboard",
  "forecast": "/app/forecast",
  "accounts": "/app/ruby",
  "mgr-workspace": "/app/mgr-workspace",
  "sell-more": "/app/mgr-workspace",
  "challenges": "/app/challenges",
  "my-actions": "/app/my-actions",
  "ae-workspace": "/app/ae-workspace",
  "alerts": "/app/alerts",
};

const PATH_TO_SLUG: Record<string, string> = {
  "/app/dashboard": "dashboard",
  "/app/forecast": "forecast",
  "/app/forecast/bridge": "forecast",
  "/app/forecast/builder": "forecast",
  "/app/ruby": "accounts",
  "/app/account": "accounts",
  "/app/mgr-workspace": "mgr-workspace",
  "/app/sell-more": "mgr-workspace",
  "/app/challenges": "challenges",
  "/app/my-actions": "my-actions",
  "/app/ae-workspace": "ae-workspace",
  "/app/alerts": "alerts",
};

export function getDefaultRoute(user: User): string {
  const allowed = user.allowedNavItems;
  if (!allowed || allowed.length === 0) return "/app/dashboard";
  if (allowed.includes("ae-workspace")) return "/app/ae-workspace";
  if (allowed.includes("dashboard")) return "/app/dashboard";
  const first = allowed[0];
  return SLUG_TO_PATH[first] || "/app/dashboard";
}

export function isRouteAllowed(path: string, user: User): boolean {
  const allowed = user.allowedNavItems;
  if (!allowed || allowed.length === 0) return true;
  if (user.role === "admin") return true;
  if (path.startsWith("/app/admin")) return allowed.includes("admin");
  if (path.startsWith("/app/deal/")) return true;
  if (path.startsWith("/app/mgr-workspace/campaign/") || path.startsWith("/app/sell-more/campaign/")) return allowed.includes("mgr-workspace") || allowed.includes("sell-more");
  if (path.startsWith("/app/swat/")) return allowed.includes("accounts");
  if (path === "/app/account") return allowed.includes("accounts");
  if (path === "/app/onboarding") return true;
  const slug = PATH_TO_SLUG[path];
  if (!slug) return true;
  return allowed.includes(slug);
}

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, firstName: string, lastName: string, password: string) => Promise<void>;
  logout: () => void;
  refetchUser: () => Promise<User | null>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const refetchUser = useCallback(async (): Promise<User | null> => {
    try {
      const headers: Record<string, string> = {};
      const token = getAuthToken();
      if (token) {
        headers["X-Auth-Token"] = token;
      }
      const res = await fetch("/api/auth/me", { credentials: "include", headers });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        return data;
      }
    } catch {}
    return null;
  }, []);

  useEffect(() => {
    refetchUser().finally(() => setIsLoading(false));
  }, [refetchUser]);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({ message: "Login failed" }));
        throw new Error(error.message || "Login failed");
      }
      const data = await res.json();
      if (data.authToken) {
        setAuthToken(data.authToken);
      }
      queryClient.clear();
      setUser(data);
      setLocation(getDefaultRoute(data));
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email: string, firstName: string, lastName: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password, firstName, lastName }),
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({ message: "Registration failed" }));
        throw new Error(error.message || "Registration failed");
      }
      const data = await res.json();
      if (data.authToken) {
        setAuthToken(data.authToken);
      }
      setUser(data);
      setLocation("/app/onboarding");
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    const headers: Record<string, string> = {};
    const token = getAuthToken();
    if (token) {
      headers["X-Auth-Token"] = token;
    }
    fetch("/api/auth/logout", { method: "POST", credentials: "include", headers })
      .catch(() => {});
    setAuthToken(null);
    queryClient.clear();
    setUser(null);
    setLocation("/");
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, refetchUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isLoading, refetchUser } = useAuth();
  const [, setLocation] = useLocation();
  const [retried, setRetried] = useState(false);

  useEffect(() => {
    if (!isLoading && !user && !retried) {
      setRetried(true);
      refetchUser().then((u) => {
        if (!u) {
          setLocation("/auth/login");
        }
      });
    } else if (!isLoading && !user && retried) {
      setLocation("/auth/login");
    }
  }, [user, isLoading, retried, setLocation, refetchUser]);

  if (isLoading || !user) {
    return <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="animate-pulse flex flex-col items-center">
        <div className="h-12 w-12 bg-primary/20 rounded-full mb-4"></div>
        <div className="h-4 w-32 bg-muted rounded"></div>
      </div>
    </div>;
  }

  return <>{children}</>;
}

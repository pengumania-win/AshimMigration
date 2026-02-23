import React from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, ProtectedRoute, useAuth, isRouteAllowed, getDefaultRoute } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { CompactProvider } from "@/lib/compact";
import { TickerProvider } from "@/lib/ticker";

import NotFound from "@/pages/not-found";
import Landing from "@/pages/Landing";
import Login from "@/pages/auth/Login";
import Register from "@/pages/auth/Register";

// App Pages
import Dashboard from "@/pages/Dashboard";
import ForecastModule from "@/pages/ForecastModule";
import DealDetail from "@/pages/DealDetail";
import Alerts from "@/pages/Alerts";
import Admin from "@/pages/Admin";
import RiskRules from "@/pages/RiskRules";
import Quotas from "@/pages/Quotas";
import Onboarding from "@/pages/Onboarding";
import RubyAccounts from "@/pages/RubyAccounts";
import MyActions from "@/pages/MyActions";
import AccountDashboard from "@/pages/AccountDashboard";
import SellMore from "@/pages/SellMore";
import CampaignDetail from "@/pages/CampaignDetail";
import SwatTeamDashboard from "@/pages/SwatTeamDashboard";
import AEWorkspace from "@/pages/AEWorkspace";
import AppShell from "@/components/layout/AppShell";

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();

  React.useEffect(() => {
    if (user && !isRouteAllowed(location, user)) {
      setLocation(getDefaultRoute(user));
    }
  }, [location, user, setLocation]);

  if (user && !isRouteAllowed(location, user)) {
    return null;
  }

  return <>{children}</>;
}

function DefaultRedirect() {
  const { user } = useAuth();
  return <Redirect to={user ? getDefaultRoute(user) : "/app/dashboard"} />;
}

function Router() {
  return (
    <Switch>
      {/* Public Routes */}
      <Route path="/" component={Landing} />
      <Route path="/auth/login" component={Login} />
      <Route path="/auth/signup" component={Register} />

      {/* Protected Routes */}
      <Route path="/app/onboarding">
        <ProtectedRoute>
          <Onboarding />
        </ProtectedRoute>
      </Route>
      
      <Route path="/app/swat/:teamId">
        {() => (
          <ProtectedRoute>
            <RouteGuard>
              <AppShell>
                <SwatTeamDashboard />
              </AppShell>
            </RouteGuard>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/app/forecast/bridge">
        {() => (
          <ProtectedRoute>
            <RouteGuard>
              <AppShell>
                <ForecastModule />
              </AppShell>
            </RouteGuard>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/app/forecast/calendar">
        {() => (
          <ProtectedRoute>
            <RouteGuard>
              <AppShell>
                <ForecastModule />
              </AppShell>
            </RouteGuard>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/app/forecast/builder">
        {() => (
          <ProtectedRoute>
            <RouteGuard>
              <AppShell>
                <ForecastModule />
              </AppShell>
            </RouteGuard>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/app/:rest*">
        {(params) => (
          <ProtectedRoute>
            <RouteGuard>
              <AppShell>
                <Switch>
                  <Route path="/app/dashboard" component={Dashboard} />
                  <Route path="/app/forecast" component={ForecastModule} />
                  <Route path="/app/bridge">{() => <Redirect to="/app/forecast/bridge" />}</Route>
                  <Route path="/app/builder">{() => <Redirect to="/app/forecast/builder" />}</Route>
                  <Route path="/app/deal/:id" component={DealDetail} />
                  <Route path="/app/alerts" component={Alerts} />
                  <Route path="/app/ruby" component={RubyAccounts} />
                  <Route path="/app/account" component={AccountDashboard} />
                  <Route path="/app/mgr-workspace/campaign/:id" component={CampaignDetail} />
                  <Route path="/app/mgr-workspace" component={SellMore} />
                  <Route path="/app/sell-more/campaign/:id" component={CampaignDetail} />
                  <Route path="/app/sell-more" component={SellMore} />
                  <Route path="/app/my-actions" component={MyActions} />
                  <Route path="/app/ae-workspace" component={AEWorkspace} />
                  <Route path="/app/admin" component={Admin} />
                  <Route path="/app/admin/risk-rules" component={RiskRules} />
                  <Route path="/app/admin/quotas" component={Quotas} />
                  
                  <Route path="/app">
                    <DefaultRedirect />
                  </Route>
                  <Route component={NotFound} />
                </Switch>
              </AppShell>
            </RouteGuard>
          </ProtectedRoute>
        )}
      </Route>

      {/* Global 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <CompactProvider>
          <TickerProvider>
            <AuthProvider>
              <TooltipProvider>
                <Toaster />
                <Router />
              </TooltipProvider>
            </AuthProvider>
          </TickerProvider>
        </CompactProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, ProtectedRoute } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { CompactProvider } from "@/lib/compact";
import { TickerProvider } from "@/lib/ticker";

import NotFound from "@/pages/not-found";
import Landing from "@/pages/Landing";
import Login from "@/pages/auth/Login";
import Register from "@/pages/auth/Register";

// App Pages
import Dashboard from "@/pages/Dashboard";
import Forecast from "@/pages/Forecast";
import DealDetail from "@/pages/DealDetail";
import Alerts from "@/pages/Alerts";
import Admin from "@/pages/Admin";
import RiskRules from "@/pages/RiskRules";
import Quotas from "@/pages/Quotas";
import Onboarding from "@/pages/Onboarding";
import ForecastBridge from "@/pages/ForecastBridge";
import RubyAccounts from "@/pages/RubyAccounts";
import ForecastBuilder from "@/pages/ForecastBuilder";
import MyActions from "@/pages/MyActions";
import AccountDashboard from "@/pages/AccountDashboard";
import SellMore from "@/pages/SellMore";
import CampaignDetail from "@/pages/CampaignDetail";
import Challenges from "@/pages/Challenges";
import SwatTeamDashboard from "@/pages/SwatTeamDashboard";
import AppShell from "@/components/layout/AppShell";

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
            <AppShell>
              <SwatTeamDashboard />
            </AppShell>
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/app/:rest*">
        {(params) => (
          <ProtectedRoute>
            <AppShell>
              <Switch>
                <Route path="/app/dashboard" component={Dashboard} />
                <Route path="/app/forecast" component={Forecast} />
                <Route path="/app/deal/:id" component={DealDetail} />
                <Route path="/app/alerts" component={Alerts} />
                <Route path="/app/bridge" component={ForecastBridge} />
                <Route path="/app/builder" component={ForecastBuilder} />
                <Route path="/app/ruby" component={RubyAccounts} />
                <Route path="/app/account" component={AccountDashboard} />
                <Route path="/app/sell-more/campaign/:id" component={CampaignDetail} />
                <Route path="/app/sell-more" component={SellMore} />
                <Route path="/app/challenges" component={Challenges} />
                <Route path="/app/my-actions" component={MyActions} />
                <Route path="/app/admin" component={Admin} />
                <Route path="/app/admin/risk-rules" component={RiskRules} />
                <Route path="/app/admin/quotas" component={Quotas} />
                
                <Route path="/app">
                  <Redirect to="/app/dashboard" />
                </Route>
                <Route component={NotFound} />
              </Switch>
            </AppShell>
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
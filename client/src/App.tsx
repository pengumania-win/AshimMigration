import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import Pipeline from "@/pages/Pipeline";
import Forecast from "@/pages/Forecast";
import DealDetail from "@/pages/DealDetail";
import Alerts from "@/pages/Alerts";
import Admin from "@/pages/Admin";
import RiskRules from "@/pages/RiskRules";
import Quotas from "@/pages/Quotas";
import Onboarding from "@/pages/Onboarding";
import AppShell from "@/components/layout/AppShell";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Landing} />
      
      {/* Auth Routes - Placeholder for now */}
      <Route path="/auth/login" component={() => <div>Login Page</div>} />
      <Route path="/auth/signup" component={() => <div>Signup Page</div>} />

      {/* App Routes (Protected) */}
      <Route path="/app/onboarding" component={Onboarding} />
      
      <Route path="/app/:rest*">
        {(params) => (
          <AppShell>
            <Switch>
              <Route path="/app/dashboard" component={Dashboard} />
              <Route path="/app/forecast" component={Forecast} />
              <Route path="/app/pipeline" component={Pipeline} />
              <Route path="/app/deal/:id" component={DealDetail} />
              <Route path="/app/alerts" component={Alerts} />
              <Route path="/app/admin" component={Admin} />
              <Route path="/app/admin/risk-rules" component={RiskRules} />
              <Route path="/app/admin/quotas" component={Quotas} />
              
              {/* Fallback within app to 404 or dashboard */}
              <Route component={NotFound} />
            </Switch>
          </AppShell>
        )}
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
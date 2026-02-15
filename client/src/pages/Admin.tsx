import React, { useState } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Tabs, 
  TabsContent, 
  TabsList, 
  TabsTrigger 
} from "@/components/ui/tabs";
import { 
  Settings, 
  Cloud, 
  Database, 
  ShieldAlert, 
  Users, 
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Save
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Admin() {
  const [syncStatus, setSyncStatus] = useState("idle");
  const queryClient = useQueryClient();

  const { data: tenant } = useQuery<any>({ queryKey: ["/api/tenant"] });

  const [orgName, setOrgName] = useState<string | undefined>(undefined);
  const [fiscalYear, setFiscalYear] = useState<string | undefined>(undefined);
  const [riskLow, setRiskLow] = useState<string | undefined>(undefined);
  const [riskMedium, setRiskMedium] = useState<string | undefined>(undefined);
  const [riskHigh, setRiskHigh] = useState<string | undefined>(undefined);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const body: Record<string, any> = {};
      if (orgName !== undefined) body.name = orgName;
      if (fiscalYear !== undefined) body.fiscalYearStart = fiscalYear;
      if (riskLow !== undefined) body.riskThresholdLow = Number(riskLow);
      if (riskMedium !== undefined) body.riskThresholdMedium = Number(riskMedium);
      if (riskHigh !== undefined) body.riskThresholdHigh = Number(riskHigh);
      await apiRequest("PATCH", "/api/tenant", body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tenant"] });
    },
  });

  const seedMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/seed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
    },
  });

  const runSync = () => {
    setSyncStatus("syncing");
    seedMutation.mutate(undefined, {
      onSettled: () => setSyncStatus("idle"),
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Admin Settings</h1>
          <p className="text-muted-foreground">Manage tenant configuration and integrations</p>
        </div>
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList>
          <TabsTrigger value="general" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            General
          </TabsTrigger>
          <TabsTrigger value="salesforce" className="flex items-center gap-2">
            <Cloud className="h-4 w-4" />
            Salesforce
          </TabsTrigger>
          <TabsTrigger value="users" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Users
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Tenant Configuration</CardTitle>
              <CardDescription>
                Basic settings for your RevPulse organization
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="org-name">Organization Name</Label>
                  <Input
                    id="org-name"
                    data-testid="input-org-name"
                    defaultValue={tenant?.name ?? ""}
                    key={tenant?.name}
                    onChange={(e) => setOrgName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fiscal-year">Fiscal Year Start</Label>
                  <Select
                    defaultValue={tenant?.fiscalYearStart ?? "jan"}
                    key={tenant?.fiscalYearStart}
                    onValueChange={(val) => setFiscalYear(val)}
                  >
                    <SelectTrigger id="fiscal-year" data-testid="select-fiscal-year">
                      <SelectValue placeholder="Select month" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="jan">January</SelectItem>
                      <SelectItem value="feb">February</SelectItem>
                      <SelectItem value="apr">April</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Risk Thresholds</Label>
                <div className="grid grid-cols-3 gap-4">
                   <div className="space-y-1">
                     <Label className="text-xs text-muted-foreground">Low Risk</Label>
                     <div className="flex items-center gap-2">
                       <Input
                         type="number"
                         data-testid="input-risk-low"
                         defaultValue={tenant?.riskThresholdLow ?? 30}
                         key={tenant?.riskThresholdLow}
                         className="w-20"
                         onChange={(e) => setRiskLow(e.target.value)}
                       />
                       <span className="text-sm text-muted-foreground">points</span>
                     </div>
                   </div>
                   <div className="space-y-1">
                     <Label className="text-xs text-muted-foreground">Medium Risk</Label>
                     <div className="flex items-center gap-2">
                       <Input
                         type="number"
                         data-testid="input-risk-medium"
                         defaultValue={tenant?.riskThresholdMedium ?? 60}
                         key={tenant?.riskThresholdMedium}
                         className="w-20"
                         onChange={(e) => setRiskMedium(e.target.value)}
                       />
                       <span className="text-sm text-muted-foreground">points</span>
                     </div>
                   </div>
                   <div className="space-y-1">
                     <Label className="text-xs text-muted-foreground">High Risk</Label>
                     <div className="flex items-center gap-2">
                       <Input
                         type="number"
                         data-testid="input-risk-high"
                         defaultValue={tenant?.riskThresholdHigh ?? 80}
                         key={tenant?.riskThresholdHigh}
                         className="w-20"
                         onChange={(e) => setRiskHigh(e.target.value)}
                       />
                       <span className="text-sm text-muted-foreground">points</span>
                     </div>
                   </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  data-testid="button-save-settings"
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                >
                  <Save className="mr-2 h-4 w-4" />
                  {saveMutation.isPending ? "Saving..." : "Save Settings"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="salesforce" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Connection Status</CardTitle>
              <CardDescription>
                Manage your connection to Salesforce CRM
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 bg-muted/20 rounded-lg border border-border">
                <div className="flex items-center gap-4">
                  <div className="size-12 rounded-full bg-[#00A1E0]/10 flex items-center justify-center">
                    <Cloud className="size-6 text-[#00A1E0]" />
                  </div>
                  <div>
                    <div className="font-semibold flex items-center gap-2">
                      Salesforce Production
                      {tenant?.sfConnected ? (
                        <Badge data-testid="badge-sf-status" className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-emerald-200">Connected</Badge>
                      ) : (
                        <Badge data-testid="badge-sf-status" variant="secondary">Disconnected</Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">Org ID: 00D5G000003Lxyz • Last synced 2 mins ago</div>
                  </div>
                </div>
                <Button variant="outline" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                  Disconnect
                </Button>
              </div>

              <div className="space-y-4">
                 <div className="flex items-center justify-between">
                   <h3 className="text-sm font-medium">Sync Settings</h3>
                   <Button
                     size="sm"
                     data-testid="button-run-sync"
                     onClick={runSync}
                     disabled={syncStatus === "syncing"}
                   >
                     {syncStatus === "syncing" ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                     {syncStatus === "syncing" ? "Syncing..." : "Run Manual Sync"}
                   </Button>
                 </div>
                 
                 <div className="space-y-2">
                   <div className="flex items-center justify-between p-3 border border-border rounded-md">
                      <div className="flex items-center gap-3">
                         <Database className="h-4 w-4 text-muted-foreground" />
                         <span className="text-sm">Opportunities</span>
                      </div>
                      <Switch defaultChecked />
                   </div>
                   <div className="flex items-center justify-between p-3 border border-border rounded-md">
                      <div className="flex items-center gap-3">
                         <Users className="h-4 w-4 text-muted-foreground" />
                         <span className="text-sm">Contacts & Accounts</span>
                      </div>
                      <Switch defaultChecked />
                   </div>
                   <div className="flex items-center justify-between p-3 border border-border rounded-md">
                      <div className="flex items-center gap-3">
                         <ShieldAlert className="h-4 w-4 text-muted-foreground" />
                         <span className="text-sm">Activities (Tasks & Events)</span>
                      </div>
                      <Switch defaultChecked />
                   </div>
                 </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>User Management</CardTitle>
              <CardDescription>
                Manage access and roles
              </CardDescription>
            </CardHeader>
            <CardContent>
               <div className="text-sm text-muted-foreground text-center py-8">
                  User management is handled via Salesforce profiles in this MVP.
               </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
import React, { useState, useRef } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  Settings, 
  Cloud, 
  Database, 
  ShieldAlert, 
  Users, 
  RefreshCw,
  Save,
  Upload,
  Plus,
  Trash2,
  Edit,
  Shield,
  UserCog,
  FileUp,
  CheckCircle2,
  AlertCircle,
  Eye,
  Crown,
  Briefcase,
  User,
  Loader2,
  X,
  Download,
  Star,
  RotateCcw,
  CalendarClock,
  Clock,
  Power,
  PowerOff,
  Bot,
  Copy,
  Play,
  Zap,
  Globe,
  MapPin,
  Map,
  Target,
  Layers,
  Search,
  ChevronDown,
  ChevronUp,
  UserPlus,
  Pencil,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { apiRequest, authFetch, getAuthToken } from "@/lib/queryClient";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";

const formatWithCommas = (n: number) => n.toLocaleString("en-US");

const AdminCommaInput = ({ defaultValue, onValueChange, className, ...rest }: { defaultValue: number; onValueChange: (v: string) => void; className?: string; "data-testid"?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue" | "onChange">) => {
  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState(String(defaultValue));
  const [displayVal, setDisplayVal] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!editing) {
      setDisplayVal(defaultValue);
      setRaw(String(defaultValue));
    }
  }, [defaultValue, editing]);

  return (
    <Input
      ref={inputRef}
      type="text"
      value={editing ? raw : formatWithCommas(displayVal)}
      className={`[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${className ?? ""}`}
      onFocus={() => { setEditing(true); setRaw(String(displayVal)); }}
      onChange={(e) => {
        const cleaned = e.target.value.replace(/[^0-9.-]/g, "");
        setRaw(cleaned);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          const parsed = Number(raw) || 0;
          setDisplayVal(parsed);
          onValueChange(String(parsed));
          setEditing(false);
          inputRef.current?.blur();
        }
      }}
      onBlur={() => {
        const parsed = Number(raw) || 0;
        setDisplayVal(parsed);
        onValueChange(String(parsed));
        setEditing(false);
      }}
      {...rest}
    />
  );
};

const AVAILABLE_PERMISSIONS = [
  { key: "dashboard.view", label: "View Dashboard", category: "Dashboard" },
  { key: "dashboard.edit", label: "Edit Dashboard Layout", category: "Dashboard" },
  { key: "forecast.view", label: "View Forecasts", category: "Forecast" },
  { key: "forecast.edit", label: "Submit Forecasts", category: "Forecast" },
  { key: "forecast.approve", label: "Approve Forecasts", category: "Forecast" },
  { key: "pipeline.view", label: "View Pipeline", category: "Pipeline" },
  { key: "pipeline.edit", label: "Edit Deals", category: "Pipeline" },
  { key: "pipeline.delete", label: "Delete Deals", category: "Pipeline" },
  { key: "alerts.view", label: "View Alerts", category: "Alerts" },
  { key: "alerts.manage", label: "Manage Alerts", category: "Alerts" },
  { key: "admin.users", label: "Manage Users", category: "Admin" },
  { key: "admin.settings", label: "Manage Settings", category: "Admin" },
  { key: "admin.upload", label: "Upload Data", category: "Admin" },
  { key: "admin.personas", label: "Manage Personas", category: "Admin" },
];

const ROLE_ICONS: Record<string, React.ReactNode> = {
  admin: <Crown className="h-4 w-4 text-amber-500" />,
  manager: <Briefcase className="h-4 w-4 text-blue-500" />,
  user: <User className="h-4 w-4 text-slate-500" />,
  viewer: <Eye className="h-4 w-4 text-gray-400" />,
};

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-amber-100 text-amber-800 border-amber-200",
  manager: "bg-blue-100 text-blue-800 border-blue-200",
  user: "bg-slate-100 text-slate-800 border-slate-200",
  viewer: "bg-gray-100 text-gray-600 border-gray-200",
};

export default function Admin() {
  const [syncStatus, setSyncStatus] = useState("idle");
  const queryClient = useQueryClient();

  const { data: tenant } = useQuery<any>({ queryKey: ["/api/tenant"] });
  const { data: users = [] } = useQuery<any[]>({ queryKey: ["/api/admin/users"] });
  const { data: personas = [] } = useQuery<any[]>({ queryKey: ["/api/admin/personas"] });
  const { data: uploads = [] } = useQuery<any[]>({ queryKey: ["/api/admin/uploads"] });

  const [orgName, setOrgName] = useState<string | undefined>(undefined);
  const [fiscalYear, setFiscalYear] = useState<string | undefined>(undefined);
  const [riskLow, setRiskLow] = useState<string | undefined>(undefined);
  const [riskMedium, setRiskMedium] = useState<string | undefined>(undefined);
  const [riskHigh, setRiskHigh] = useState<string | undefined>(undefined);
  const [rubyThreshold, setRubyThreshold] = useState<string | undefined>(undefined);
  const [topazThreshold, setTopazThreshold] = useState<string | undefined>(undefined);
  const [tickerTimeframeValue, setTickerTimeframeValue] = useState<string | undefined>(undefined);
  const [tickerTimeframeUnit, setTickerTimeframeUnit] = useState<string | undefined>(undefined);
  const saveMutation = useMutation({
    mutationFn: async () => {
      const body: Record<string, any> = {};
      if (orgName !== undefined) body.name = orgName;
      if (fiscalYear !== undefined) body.fiscalYearStart = fiscalYear;
      if (riskLow !== undefined) body.riskThresholdLow = Number(riskLow);
      if (riskMedium !== undefined) body.riskThresholdMedium = Number(riskMedium);
      if (riskHigh !== undefined) body.riskThresholdHigh = Number(riskHigh);
      if (rubyThreshold !== undefined) body.rubyAccountThreshold = Number(rubyThreshold);
      if (topazThreshold !== undefined) body.topazAccountThreshold = Number(topazThreshold);
      if (tickerTimeframeValue !== undefined) body.tickerTimeframeValue = Number(tickerTimeframeValue);
      if (tickerTimeframeUnit !== undefined) body.tickerTimeframeUnit = tickerTimeframeUnit;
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
          <h1 className="text-2xl font-extrabold tracking-tight" data-testid="text-admin-title">Admin Settings</h1>
          <p className="text-muted-foreground">Manage permissions, personas, data, and integrations</p>
        </div>
      </div>

      <Tabs defaultValue="permissions" className="space-y-4">
        <TabsList className="grid w-full grid-cols-7 lg:w-auto lg:inline-grid">
          <TabsTrigger value="permissions" className="flex items-center gap-2" data-testid="tab-permissions">
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">Permissions</span>
          </TabsTrigger>
          <TabsTrigger value="personas" className="flex items-center gap-2" data-testid="tab-personas">
            <UserCog className="h-4 w-4" />
            <span className="hidden sm:inline">Personas</span>
          </TabsTrigger>
          <TabsTrigger value="upload" className="flex items-center gap-2" data-testid="tab-upload">
            <FileUp className="h-4 w-4" />
            <span className="hidden sm:inline">Data Upload</span>
          </TabsTrigger>
          <TabsTrigger value="snapshots" className="flex items-center gap-2" data-testid="tab-snapshots">
            <CalendarClock className="h-4 w-4" />
            <span className="hidden sm:inline">Snapshots</span>
          </TabsTrigger>
          <TabsTrigger value="agent-actions" className="flex items-center gap-2" data-testid="tab-agent-actions">
            <Bot className="h-4 w-4" />
            <span className="hidden sm:inline">Agent Actions</span>
          </TabsTrigger>
          <TabsTrigger value="general" className="flex items-center gap-2" data-testid="tab-general">
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">General</span>
          </TabsTrigger>
          <TabsTrigger value="salesforce" className="flex items-center gap-2" data-testid="tab-salesforce">
            <Cloud className="h-4 w-4" />
            <span className="hidden sm:inline">Salesforce</span>
          </TabsTrigger>
        </TabsList>

        {/* PERMISSIONS TAB */}
        <TabsContent value="permissions" className="space-y-4">
          <PermissionsTab users={users} queryClient={queryClient} />
        </TabsContent>

        {/* PERSONAS TAB */}
        <TabsContent value="personas" className="space-y-4">
          <PersonasTab personas={personas} queryClient={queryClient} />
        </TabsContent>

        {/* DATA UPLOAD TAB */}
        <TabsContent value="upload" className="space-y-4">
          <DataUploadTab uploads={uploads} queryClient={queryClient} />
        </TabsContent>

        {/* SNAPSHOTS TAB */}
        <TabsContent value="snapshots" className="space-y-4">
          <SnapshotScheduleTab queryClient={queryClient} fiscalYearStart={tenant?.fiscalYearStart ?? "feb"} />
        </TabsContent>

        {/* AGENT ACTIONS TAB */}
        <TabsContent value="agent-actions" className="space-y-4">
          <AgentActionsTab queryClient={queryClient} />
        </TabsContent>

        {/* GENERAL TAB */}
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
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

              <div className="space-y-2">
                <Label>Ruby / Emerald Account Threshold</Label>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Minimum $ARR to qualify. Negative pipeline = Ruby, Positive pipeline = Emerald</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">$</span>
                    <AdminCommaInput
                      data-testid="input-ruby-threshold"
                      defaultValue={tenant?.rubyAccountThreshold ?? 100000}
                      key={tenant?.rubyAccountThreshold}
                      className="w-36"
                      onValueChange={(v) => setRubyThreshold(v)}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Topaz Account Threshold</Label>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Minimum $ARR to qualify. Pipeline is $0 or less than 3% of $ARR = Topaz (stagnant)</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">$</span>
                    <AdminCommaInput
                      data-testid="input-topaz-threshold"
                      defaultValue={tenant?.topazAccountThreshold ?? 100000}
                      key={tenant?.topazAccountThreshold}
                      className="w-36"
                      onValueChange={(v) => setTopazThreshold(v)}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Closed Deal Ticker Timeframe</Label>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Show closed deals from the last X hours/days in the bottom ticker</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      data-testid="input-ticker-value"
                      defaultValue={tenant?.tickerTimeframeValue ?? 7}
                      key={tenant?.tickerTimeframeValue}
                      className="w-20"
                      min={1}
                      onChange={(e) => setTickerTimeframeValue(e.target.value)}
                    />
                    <select
                      data-testid="select-ticker-unit"
                      defaultValue={tenant?.tickerTimeframeUnit ?? "days"}
                      key={`unit-${tenant?.tickerTimeframeUnit}`}
                      className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                      onChange={(e) => setTickerTimeframeUnit(e.target.value)}
                    >
                      <option value="hours">Hours</option>
                      <option value="days">Days</option>
                    </select>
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

        {/* SALESFORCE TAB */}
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
                    <div className="text-sm text-muted-foreground">Org ID: 00D5G000003Lxyz</div>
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
      </Tabs>
    </div>
  );
}

function PermissionsTab({ users, queryClient }: { users: any[]; queryClient: any }) {
  const roleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: number; role: string }) => {
      await apiRequest("PATCH", `/api/admin/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (userId: number) => {
      await apiRequest("DELETE", `/api/admin/users/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
  });

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                User Permissions
              </CardTitle>
              <CardDescription>
                Control access levels for each team member
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">{users.length} users</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      No users found. Register additional users to manage permissions.
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user: any) => (
                    <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                            {user.firstName?.[0]}{user.lastName?.[0]}
                          </div>
                          <div className="font-medium">{user.firstName} {user.lastName}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{user.email}</TableCell>
                      <TableCell>
                        <Select
                          defaultValue={user.role}
                          onValueChange={(role) => roleMutation.mutate({ userId: user.id, role })}
                        >
                          <SelectTrigger className="w-[140px]" data-testid={`select-role-${user.id}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">
                              <div className="flex items-center gap-2">
                                <Crown className="h-3.5 w-3.5 text-amber-500" /> Admin
                              </div>
                            </SelectItem>
                            <SelectItem value="manager">
                              <div className="flex items-center gap-2">
                                <Briefcase className="h-3.5 w-3.5 text-blue-500" /> Manager
                              </div>
                            </SelectItem>
                            <SelectItem value="user">
                              <div className="flex items-center gap-2">
                                <User className="h-3.5 w-3.5 text-slate-500" /> User
                              </div>
                            </SelectItem>
                            <SelectItem value="viewer">
                              <div className="flex items-center gap-2">
                                <Eye className="h-3.5 w-3.5 text-gray-400" /> Viewer
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          data-testid={`button-delete-user-${user.id}`}
                          onClick={() => {
                            if (confirm("Are you sure you want to remove this user?")) {
                              deleteMutation.mutate(user.id);
                            }
                          }}
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Role Permissions Matrix</CardTitle>
          <CardDescription>What each role can access across the platform</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Permission</TableHead>
                  <TableHead className="text-center">
                    <div className="flex flex-col items-center gap-1">
                      <Crown className="h-4 w-4 text-amber-500" />
                      <span>Admin</span>
                    </div>
                  </TableHead>
                  <TableHead className="text-center">
                    <div className="flex flex-col items-center gap-1">
                      <Briefcase className="h-4 w-4 text-blue-500" />
                      <span>Manager</span>
                    </div>
                  </TableHead>
                  <TableHead className="text-center">
                    <div className="flex flex-col items-center gap-1">
                      <User className="h-4 w-4 text-slate-500" />
                      <span>User</span>
                    </div>
                  </TableHead>
                  <TableHead className="text-center">
                    <div className="flex flex-col items-center gap-1">
                      <Eye className="h-4 w-4 text-gray-400" />
                      <span>Viewer</span>
                    </div>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {AVAILABLE_PERMISSIONS.map((perm) => {
                  const adminHas = true;
                  const managerHas = !perm.key.startsWith("admin.");
                  const userHas = perm.key.endsWith(".view") || perm.key === "forecast.edit" || perm.key === "pipeline.edit";
                  const viewerHas = perm.key.endsWith(".view");
                  return (
                    <TableRow key={perm.key}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <div className="text-sm font-medium">{perm.label}</div>
                          <div className="text-xs text-muted-foreground">{perm.category}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {adminHas ? <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" /> : <X className="h-4 w-4 text-gray-300 mx-auto" />}
                      </TableCell>
                      <TableCell className="text-center">
                        {managerHas ? <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" /> : <X className="h-4 w-4 text-gray-300 mx-auto" />}
                      </TableCell>
                      <TableCell className="text-center">
                        {userHas ? <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" /> : <X className="h-4 w-4 text-gray-300 mx-auto" />}
                      </TableCell>
                      <TableCell className="text-center">
                        {viewerHas ? <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" /> : <X className="h-4 w-4 text-gray-300 mx-auto" />}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

function PersonasTab({ personas, queryClient }: { personas: any[]; queryClient: any }) {
  const { toast } = useToast();
  const [showCreate, setShowCreate] = useState(false);
  const [editingPersona, setEditingPersona] = useState<any>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [role, setRole] = useState("viewer");
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [dashboardLayout, setDashboardLayout] = useState("");
  const [defaultFilters, setDefaultFilters] = useState("");
  const [territoryLevel, setTerritoryLevel] = useState("territory");
  const [canEditForecasts, setCanEditForecasts] = useState(true);
  const [canViewBuilder, setCanViewBuilder] = useState(true);
  const [canCreateChallenges, setCanCreateChallenges] = useState(false);
  const [canManageCampaigns, setCanManageCampaigns] = useState(false);
  const [actionsOwnOnly, setActionsOwnOnly] = useState(false);
  const [allowedNavItems, setAllowedNavItems] = useState<string[]>([
    "dashboard", "forecast", "bridge", "builder", "accounts", "mgr-workspace", "challenges", "my-actions", "alerts", "admin"
  ]);
  const [allowedAgentIds, setAllowedAgentIds] = useState("");

  const [showGuide, setShowGuide] = useState(true);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [assignPersonaId, setAssignPersonaId] = useState("");
  const [assignGeo, setAssignGeo] = useState("");
  const [assignArea, setAssignArea] = useState("");
  const [assignRegion, setAssignRegion] = useState("");
  const [assignMirrors, setAssignMirrors] = useState<number[]>([]);
  const [bulkPersonaId, setBulkPersonaId] = useState("");
  const [bulkTerritoryValue, setBulkTerritoryValue] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [employeeResults, setEmployeeResults] = useState<any[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<any[]>([]);
  const [employeeSearchLoading, setEmployeeSearchLoading] = useState(false);

  const TERRITORY_LEVELS = [
    { value: "global", label: "Global", desc: "Full system access", icon: Globe },
    { value: "geo", label: "Geo", desc: "Sees their assigned Geo and below", icon: Layers },
    { value: "area", label: "Area", desc: "Sees their assigned Area and below", icon: Map },
    { value: "region", label: "Region", desc: "Sees their assigned Region and below", icon: MapPin },
    { value: "territory", label: "Territory", desc: "Sees only their territory", icon: Target },
  ];

  const CAPABILITY_OPTIONS = [
    { key: "canEditForecasts", label: "Edit Forecasts", state: canEditForecasts, setter: setCanEditForecasts },
    { key: "canViewBuilder", label: "View Builder", state: canViewBuilder, setter: setCanViewBuilder },
    { key: "canCreateChallenges", label: "Create Challenges", state: canCreateChallenges, setter: setCanCreateChallenges },
    { key: "canManageCampaigns", label: "Manage Campaigns", state: canManageCampaigns, setter: setCanManageCampaigns },
    { key: "actionsOwnOnly", label: "Actions: Own Assigned Only", state: actionsOwnOnly, setter: setActionsOwnOnly },
  ];

  const ALL_NAV_ITEMS = [
    "dashboard", "forecast", "bridge", "builder", "accounts", "mgr-workspace", "challenges", "my-actions", "alerts", "admin"
  ];

  const TERRITORY_ICON_MAP: Record<string, React.ReactNode> = {
    global: <Globe className="h-3 w-3" />,
    geo: <Layers className="h-3 w-3" />,
    area: <Map className="h-3 w-3" />,
    region: <MapPin className="h-3 w-3" />,
    territory: <Target className="h-3 w-3" />,
  };

  const { data: assignments = [] } = useQuery<any[]>({ queryKey: ["/api/admin/user-assignments"] });
  const { data: territoryValues } = useQuery<any>({ queryKey: ["/api/admin/territory-values"] });
  const { data: allUsers = [] } = useQuery<any[]>({ queryKey: ["/api/admin/users"] });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/admin/personas", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/personas"] });
      resetForm();
      toast({ title: "Persona created", description: "The persona has been saved successfully." });
    },
    onError: (err: any) => {
      toast({ title: "Failed to create persona", description: err.message || "Please check the form and try again.", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PATCH", `/api/admin/personas/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/personas"] });
      resetForm();
      toast({ title: "Persona updated", description: "Changes have been saved." });
    },
    onError: (err: any) => {
      toast({ title: "Failed to update persona", description: err.message || "Please try again.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/personas/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/personas"] });
      toast({ title: "Persona deleted" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to delete persona", description: err.message || "Please try again.", variant: "destructive" });
    },
  });

  const assignMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/admin/user-assignments", data);
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/user-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setShowAssignDialog(false);
      resetAssignForm();
      const count = data?.count || 1;
      const autoCreated = data?.assignments?.filter((a: any) => a.autoCreated)?.length || 0;
      toast({
        title: `${count} user(s) assigned successfully`,
        description: autoCreated > 0 ? `${autoCreated} new account(s) were auto-created.` : undefined,
      });
    },
    onError: (err: any) => {
      toast({ title: "Failed to assign users", description: err.message || "Please try again.", variant: "destructive" });
    },
  });

  const [editingAssignment, setEditingAssignment] = useState<any>(null);
  const [editAssignPersonaId, setEditAssignPersonaId] = useState("");
  const [editAssignGeo, setEditAssignGeo] = useState("");
  const [editAssignArea, setEditAssignArea] = useState("");
  const [editAssignRegion, setEditAssignRegion] = useState("");
  const [editAssignMirrors, setEditAssignMirrors] = useState<number[]>([]);

  const startEditAssignment = (a: any) => {
    setEditingAssignment(a);
    setEditAssignPersonaId(String(a.personaId));
    setEditAssignGeo(a.territoryGeo || "__none__");
    setEditAssignArea(a.territoryArea || "__none__");
    setEditAssignRegion(a.territoryRegion || "__none__");
    setEditAssignMirrors(a.mirrorPersonaIds || []);
  };

  const updateAssignmentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PATCH", `/api/admin/user-assignments/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/user-assignments"] });
      setEditingAssignment(null);
      toast({ title: "Assignment updated" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to update assignment", description: err.message, variant: "destructive" });
    },
  });

  const deleteAssignmentMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/user-assignments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/user-assignments"] });
      toast({ title: "Assignment removed" });
    },
  });

  const bulkAssignMutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/admin/user-assignments/bulk", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/user-assignments"] });
      setShowBulkDialog(false);
      setBulkPersonaId("");
      setBulkTerritoryValue("");
      toast({ title: "Bulk assignment completed" });
    },
  });

  const searchEmployeesDebounced = React.useCallback(
    (() => {
      let timer: ReturnType<typeof setTimeout>;
      return (q: string) => {
        clearTimeout(timer);
        if (q.length < 2) { setEmployeeResults([]); setEmployeeSearchLoading(false); return; }
        setEmployeeSearchLoading(true);
        timer = setTimeout(async () => {
          try {
            const res = await authFetch(`/api/employees/search?q=${encodeURIComponent(q)}`);
            if (res.ok) {
              const data = await res.json();
              setEmployeeResults(data);
            }
          } catch {}
          setEmployeeSearchLoading(false);
        }, 300);
      };
    })(),
    []
  );

  const toggleEmployee = (emp: any) => {
    setSelectedEmployees(prev => {
      const exists = prev.find((e: any) => e.id === emp.id);
      if (exists) return prev.filter((e: any) => e.id !== emp.id);
      return [...prev, emp];
    });
  };

  const matchedUserIds = React.useMemo(() => {
    return selectedEmployees
      .map((emp: any) => {
        const matched = allUsers.find((u: any) =>
          u.email && emp.emailPrimaryWork &&
          u.email.toLowerCase() === emp.emailPrimaryWork.toLowerCase()
        );
        return matched ? { userId: matched.id, employeeId: emp.id, email: emp.emailPrimaryWork, name: emp.fullName, matched: true } : { userId: null, employeeId: emp.id, email: emp.emailPrimaryWork, name: emp.fullName, matched: false };
      });
  }, [selectedEmployees, allUsers]);

  const resetAssignForm = () => {
    setAssignPersonaId("");
    setAssignGeo("");
    setAssignArea("");
    setAssignRegion("");
    setAssignMirrors([]);
    setEmployeeSearch("");
    setEmployeeResults([]);
    setSelectedEmployees([]);
  };

  const clearFormFields = () => {
    setEditingPersona(null);
    setName("");
    setDescription("");
    setRole("viewer");
    setSelectedPerms([]);
    setDashboardLayout("");
    setDefaultFilters("");
    setTerritoryLevel("territory");
    setCanEditForecasts(true);
    setCanViewBuilder(true);
    setCanCreateChallenges(false);
    setCanManageCampaigns(false);
    setActionsOwnOnly(false);
    setAllowedNavItems([...ALL_NAV_ITEMS]);
    setAllowedAgentIds("");
  };

  const resetForm = () => {
    setShowCreate(false);
    clearFormFields();
  };

  const startEdit = (persona: any) => {
    setEditingPersona(persona);
    setName(persona.name);
    setDescription(persona.description || "");
    setRole(persona.role);
    setSelectedPerms(persona.permissions || []);
    setDashboardLayout(persona.dashboardLayout || "");
    setDefaultFilters(persona.defaultFilters || "");
    setTerritoryLevel(persona.territoryLevel || "territory");
    setCanEditForecasts(persona.canEditForecasts ?? true);
    setCanViewBuilder(persona.canViewBuilder ?? true);
    setCanCreateChallenges(persona.canCreateChallenges ?? false);
    setCanManageCampaigns(persona.canManageCampaigns ?? false);
    setActionsOwnOnly(persona.actionsOwnOnly ?? false);
    setAllowedNavItems(persona.allowedNavItems || [...ALL_NAV_ITEMS]);
    setAllowedAgentIds((persona.allowedAgentIds || []).join(", "));
    setShowCreate(true);
  };

  const handleSave = () => {
    const agentIds = allowedAgentIds
      .split(",")
      .map(s => parseInt(s.trim()))
      .filter(n => !isNaN(n));
    const data = {
      name,
      description,
      role,
      permissions: selectedPerms,
      dashboardLayout: dashboardLayout || null,
      defaultFilters: defaultFilters || null,
      territoryLevel,
      canEditForecasts,
      canViewBuilder,
      canCreateChallenges,
      canManageCampaigns,
      actionsOwnOnly,
      allowedNavItems,
      allowedAgentIds: agentIds,
    };
    if (editingPersona) {
      updateMutation.mutate({ id: editingPersona.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const togglePerm = (key: string) => {
    setSelectedPerms(prev =>
      prev.includes(key) ? prev.filter(p => p !== key) : [...prev, key]
    );
  };

  const toggleNavItem = (item: string) => {
    setAllowedNavItems(prev =>
      prev.includes(item) ? prev.filter(n => n !== item) : [...prev, item]
    );
  };

  const permsByCategory = AVAILABLE_PERMISSIONS.reduce((acc, p) => {
    if (!acc[p.category]) acc[p.category] = [];
    acc[p.category].push(p);
    return acc;
  }, {} as Record<string, typeof AVAILABLE_PERMISSIONS>);

  const getAssignedUserCount = (personaId: number) => {
    return (assignments as any[]).filter((a: any) => a.personaId === personaId).length;
  };

  return (
    <>
      {showGuide && (
        <Card className="border-indigo-200 bg-indigo-50/50 dark:bg-indigo-950/20" data-testid="card-setup-guide">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
                <Layers className="h-5 w-5" />
                Quick Setup Guide
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowGuide(false)} data-testid="button-close-guide">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <CardDescription>Click sections to expand and configure your persona hierarchy</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Accordion type="multiple" defaultValue={["step1"]} className="w-full">
              <AccordionItem value="step1" data-testid="guide-step-1">
                <AccordionTrigger className="text-sm font-medium">
                  <span className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-indigo-100 text-indigo-700 border-indigo-200">1</Badge>
                    Define Personas & Territory Levels
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <p className="text-sm text-muted-foreground mb-2">
                    Create personas like "CRO", "Geo VP", "Area VP", "Regional Director", "AE", or "Finance Partner". Each persona defines what a user type can see and do, including their territory level (Global, Geo, Area, Region, or Territory) which controls data visibility.
                  </p>
                  <div className="flex gap-2 flex-wrap mb-3">
                    {TERRITORY_LEVELS.map(t => (
                      <Badge key={t.value} variant="secondary" className="text-xs flex items-center gap-1">
                        <t.icon className="h-3 w-3" />
                        {t.label}: {t.desc}
                      </Badge>
                    ))}
                  </div>
                  <Button size="sm" variant="outline" onClick={() => { clearFormFields(); setShowCreate(true); setTimeout(() => document.getElementById("persona-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100); }} data-testid="button-guide-create-persona">
                    <Plus className="mr-1 h-3 w-3" /> Create a Persona
                  </Button>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="step2" data-testid="guide-step-2">
                <AccordionTrigger className="text-sm font-medium">
                  <span className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-indigo-100 text-indigo-700 border-indigo-200">2</Badge>
                    Assign Users to Personas
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <p className="text-sm text-muted-foreground mb-2">
                    Assign individual users or use bulk assignment to map users by territory. Unassigned users will get a default experience.
                  </p>
                  <Button size="sm" variant="outline" onClick={() => setShowAssignDialog(true)} data-testid="button-guide-assign-users">
                    <UserPlus className="mr-1 h-3 w-3" /> Assign Users
                  </Button>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="step3" data-testid="guide-step-3">
                <AccordionTrigger className="text-sm font-medium">
                  <span className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-indigo-100 text-indigo-700 border-indigo-200">3</Badge>
                    Configure Cross-Persona Access
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <p className="text-sm text-muted-foreground mb-2">
                    Use mirror personas to let users see views from other roles. For example, a Finance Partner can mirror a Sales VP's dashboard to see the same data.
                  </p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <UserCog className="h-5 w-5 text-primary" />
                Personas
              </CardTitle>
              <CardDescription>
                Define user archetypes with specific permissions and default views
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {!showGuide && (
                <Button variant="outline" size="sm" onClick={() => setShowGuide(true)} data-testid="button-show-guide">
                  <Layers className="mr-1 h-4 w-4" /> Setup Guide
                </Button>
              )}
              <Button
                data-testid="button-create-persona"
                onClick={() => { clearFormFields(); setShowCreate(true); setTimeout(() => document.getElementById("persona-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100); }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Create Persona
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {personas.length === 0 && !showCreate ? (
            <div className="text-center py-12 text-muted-foreground">
              <UserCog className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium mb-1">No personas configured</p>
              <p className="text-sm">Create personas to define user archetypes with specific permissions and layouts.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {personas.map((persona: any) => {
                const assignedCount = getAssignedUserCount(persona.id);
                const agentCount = (persona.allowedAgentIds || []).length;
                const tLevel = TERRITORY_LEVELS.find(t => t.value === persona.territoryLevel);
                return (
                  <Card key={persona.id} className="border" data-testid={`card-persona-${persona.id}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          {ROLE_ICONS[persona.role] || <User className="h-4 w-4" />}
                          <CardTitle className="text-base">{persona.name}</CardTitle>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(persona)} data-testid={`button-edit-persona-${persona.id}`}>
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => {
                              if (confirm("Delete this persona?")) deleteMutation.mutate(persona.id);
                            }}
                            data-testid={`button-delete-persona-${persona.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0 space-y-3">
                      {persona.description && (
                        <p className="text-sm text-muted-foreground">{persona.description}</p>
                      )}
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className={ROLE_COLORS[persona.role] || ""}>{persona.role}</Badge>
                        {persona.isActive ? (
                          <Badge variant="outline" className="text-emerald-600 border-emerald-200">Active</Badge>
                        ) : (
                          <Badge variant="outline" className="text-gray-400">Inactive</Badge>
                        )}
                        {tLevel && (
                          <Badge variant="outline" className="flex items-center gap-1 text-xs" data-testid={`badge-territory-${persona.id}`}>
                            {TERRITORY_ICON_MAP[persona.territoryLevel]}
                            {tLevel.label} Level
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {assignedCount > 0 && (
                          <span className="flex items-center gap-1" data-testid={`text-assigned-count-${persona.id}`}>
                            <Users className="h-3 w-3" /> {assignedCount} user{assignedCount !== 1 ? "s" : ""}
                          </span>
                        )}
                        {agentCount > 0 && (
                          <span className="flex items-center gap-1" data-testid={`text-agent-count-${persona.id}`}>
                            <Bot className="h-3 w-3" /> {agentCount} agent{agentCount !== 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                      {persona.permissions?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {persona.permissions.slice(0, 4).map((p: string) => (
                            <Badge key={p} variant="secondary" className="text-xs">{p.split('.').pop()}</Badge>
                          ))}
                          {persona.permissions.length > 4 && (
                            <Badge variant="secondary" className="text-xs">+{persona.permissions.length - 4} more</Badge>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {showCreate && (
        <Card id="persona-form" className="border-primary/30">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{editingPersona ? "Edit Persona" : "Create Persona"}</CardTitle>
              <Button variant="ghost" size="icon" onClick={resetForm}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  data-testid="input-persona-name"
                  placeholder="e.g. Sales Rep, VP of Sales"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Base Role</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger data-testid="select-persona-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                data-testid="input-persona-description"
                placeholder="Describe what this persona does and who it's for..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Permissions & Capabilities</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7"
                  data-testid="button-toggle-all-perms"
                  onClick={() => {
                    const allPermKeys = AVAILABLE_PERMISSIONS.map(p => p.key);
                    const allCapKeys = CAPABILITY_OPTIONS.map(c => c.key);
                    const allSelected = allPermKeys.every(k => selectedPerms.includes(k)) && CAPABILITY_OPTIONS.every(c => c.state);
                    if (allSelected) {
                      setSelectedPerms([]);
                      CAPABILITY_OPTIONS.forEach(c => c.setter(false));
                    } else {
                      setSelectedPerms(allPermKeys);
                      CAPABILITY_OPTIONS.forEach(c => c.setter(true));
                    }
                  }}
                >
                  {AVAILABLE_PERMISSIONS.every(p => selectedPerms.includes(p.key)) && CAPABILITY_OPTIONS.every(c => c.state) ? "Deselect All" : "Select All"}
                </Button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {Object.entries(permsByCategory).map(([category, perms]) => {
                  const allCatSelected = perms.every(p => selectedPerms.includes(p.key));
                  return (
                    <div key={category} className="space-y-2 p-3 rounded-lg bg-muted/30 border border-border/50">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{category}</div>
                        <button
                          type="button"
                          className="text-[10px] text-primary hover:underline cursor-pointer"
                          data-testid={`button-toggle-${category.toLowerCase()}`}
                          onClick={() => {
                            if (allCatSelected) {
                              setSelectedPerms(prev => prev.filter(k => !perms.some(p => p.key === k)));
                            } else {
                              setSelectedPerms(prev => Array.from(new Set([...prev, ...perms.map(p => p.key)])));
                            }
                          }}
                        >
                          {allCatSelected ? "None" : "All"}
                        </button>
                      </div>
                      {perms.map((perm) => (
                        <label key={perm.key} className="flex items-center gap-2 cursor-pointer text-sm">
                          <Checkbox
                            checked={selectedPerms.includes(perm.key)}
                            onCheckedChange={() => togglePerm(perm.key)}
                            data-testid={`checkbox-perm-${perm.key}`}
                          />
                          {perm.label.replace(category + " ", "").replace("View ", "View").replace("Edit ", "Edit").replace("Manage ", "Manage")}
                        </label>
                      ))}
                    </div>
                  );
                })}
                <div className="space-y-2 p-3 rounded-lg bg-muted/30 border border-border/50">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Features</div>
                    <button
                      type="button"
                      className="text-[10px] text-primary hover:underline cursor-pointer"
                      data-testid="button-toggle-features"
                      onClick={() => {
                        const allOn = CAPABILITY_OPTIONS.every(c => c.state);
                        CAPABILITY_OPTIONS.forEach(c => c.setter(!allOn));
                      }}
                    >
                      {CAPABILITY_OPTIONS.every(c => c.state) ? "None" : "All"}
                    </button>
                  </div>
                  {CAPABILITY_OPTIONS.map(cap => (
                    <label key={cap.key} className="flex items-center gap-2 cursor-pointer text-sm">
                      <Checkbox
                        checked={cap.state}
                        onCheckedChange={(checked) => cap.setter(!!checked)}
                        data-testid={`checkbox-cap-${cap.key}`}
                      />
                      {cap.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Territory Level</Label>
                <Select value={territoryLevel} onValueChange={setTerritoryLevel}>
                  <SelectTrigger data-testid="select-territory-level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TERRITORY_LEVELS.map(t => (
                      <SelectItem key={t.value} value={t.value}>
                        <span className="flex items-center gap-2">
                          <t.icon className="h-4 w-4" />
                          {t.label} — {t.desc}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Navigation Access</Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs h-7"
                    data-testid="button-toggle-all-nav"
                    onClick={() => {
                      if (allowedNavItems.length === ALL_NAV_ITEMS.length) {
                        setAllowedNavItems([]);
                      } else {
                        setAllowedNavItems([...ALL_NAV_ITEMS]);
                      }
                    }}
                  >
                    {allowedNavItems.length === ALL_NAV_ITEMS.length ? "Deselect All" : "Select All"}
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ALL_NAV_ITEMS.map(item => (
                    <label key={item} className="flex items-center gap-2 cursor-pointer text-sm p-1.5 rounded bg-muted/30 border border-border/50">
                      <Checkbox
                        checked={allowedNavItems.includes(item)}
                        onCheckedChange={() => toggleNavItem(item)}
                        data-testid={`checkbox-nav-${item}`}
                      />
                      <span className="capitalize text-xs">{item.replace("-", " ")}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Dashboard Layout (optional)</Label>
                <Input
                  data-testid="input-persona-layout"
                  placeholder='e.g. "compact", "executive"'
                  value={dashboardLayout}
                  onChange={(e) => setDashboardLayout(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Default Filters (optional)</Label>
                <Input
                  data-testid="input-persona-filters"
                  placeholder='e.g. "region:NA, stage:open"'
                  value={defaultFilters}
                  onChange={(e) => setDefaultFilters(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Allowed Agent IDs (optional, comma-separated)</Label>
              <Input
                data-testid="input-persona-agent-ids"
                placeholder='e.g. "agent-1, agent-2"'
                value={allowedAgentIds}
                onChange={(e) => setAllowedAgentIds(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button
                data-testid="button-save-persona"
                onClick={handleSave}
                disabled={!name || createMutation.isPending || updateMutation.isPending}
              >
                {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editingPersona ? "Update Persona" : "Create Persona"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="relative flex items-center py-4">
        <div className="flex-grow border-t border-border/60" />
        <span className="mx-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">User Assignments</span>
        <div className="flex-grow border-t border-border/60" />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                User Assignments
              </CardTitle>
              <CardDescription>Map employees to personas with territory scope. Users must exist in the uploaded employee dataset.</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowBulkDialog(true)} data-testid="button-bulk-assign">
                <Zap className="mr-1 h-4 w-4" /> Auto-Assign by Territory
              </Button>
              <Button size="sm" onClick={() => { resetAssignForm(); setShowAssignDialog(true); }} data-testid="button-assign-users">
                <UserPlus className="mr-1 h-4 w-4" /> Assign Users
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {(assignments as any[]).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <UserPlus className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No user assignments yet</p>
              <p className="text-xs">Assign users to personas to control their access and views</p>
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Persona</TableHead>
                  <TableHead>Territory Scope</TableHead>
                  <TableHead>Mirrors</TableHead>
                  <TableHead className="w-16">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(assignments as any[]).map((a: any) => {
                  const persona = personas.find((p: any) => p.id === a.personaId);
                  const user = allUsers.find((u: any) => u.id === a.userId);
                  const mirrorNames = (a.mirrorPersonaIds || [])
                    .map((mid: number) => personas.find((p: any) => p.id === mid)?.name)
                    .filter(Boolean);
                  return (
                    <TableRow key={a.id} data-testid={`row-assignment-${a.id}`}>
                      <TableCell className="font-medium cursor-pointer hover:text-primary" onClick={() => startEditAssignment(a)} data-testid={`cell-user-${a.id}`}>
                        {user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email : `User #${a.userId}`}
                        <div className="text-xs text-muted-foreground font-normal">{user?.email}</div>
                      </TableCell>
                      <TableCell>
                        <Badge className={ROLE_COLORS[persona?.role] || ""} variant="outline">
                          {persona?.name || `Persona #${a.personaId}`}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 flex-wrap">
                          {a.territoryGeo && <Badge variant="secondary" className="text-xs">Geo: {a.territoryGeo}</Badge>}
                          {a.territoryArea && <Badge variant="secondary" className="text-xs">Area: {a.territoryArea}</Badge>}
                          {a.territoryRegion && <Badge variant="secondary" className="text-xs">Region: {a.territoryRegion}</Badge>}
                          {a.territoryName && <Badge variant="secondary" className="text-xs">Territory: {a.territoryName}</Badge>}
                          {!a.territoryGeo && !a.territoryArea && !a.territoryRegion && !a.territoryName && <span className="text-xs text-muted-foreground">—</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        {mirrorNames.length > 0 ? (
                          <div className="flex gap-1 flex-wrap">
                            {mirrorNames.map((mn: string) => (
                              <Badge key={mn} variant="outline" className="text-xs">{mn}</Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => startEditAssignment(a)}
                            data-testid={`button-edit-assignment-${a.id}`}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => deleteAssignmentMutation.mutate(a.id)}
                            data-testid={`button-delete-assignment-${a.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAssignDialog} onOpenChange={(open) => { setShowAssignDialog(open); if (!open) resetAssignForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Assign Users to Persona</DialogTitle>
            <DialogDescription>Search employees from your uploaded dataset. Users are matched by email to their system account.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Persona</Label>
              <Select value={assignPersonaId} onValueChange={setAssignPersonaId}>
                <SelectTrigger data-testid="select-assign-persona">
                  <SelectValue placeholder="Select persona..." />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                  {personas.map((p: any) => (
                    <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Search Employees</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Type name or email to search employees..."
                  value={employeeSearch}
                  onChange={(e) => {
                    setEmployeeSearch(e.target.value);
                    searchEmployeesDebounced(e.target.value);
                  }}
                  className="pl-8"
                  data-testid="input-search-employees"
                />
                {employeeSearchLoading && <Loader2 className="absolute right-2.5 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />}
              </div>
              {employeeSearch.length >= 2 && (
                <div className="max-h-40 overflow-y-auto border rounded-md p-1 space-y-0.5">
                  {employeeResults.length === 0 && !employeeSearchLoading && (
                    <p className="text-xs text-muted-foreground text-center py-3">No employees found matching "{employeeSearch}"</p>
                  )}
                  {employeeResults.map((emp: any) => {
                    const isSelected = selectedEmployees.some((e: any) => e.id === emp.id);
                    const hasUser = allUsers.some((u: any) => u.email?.toLowerCase() === emp.emailPrimaryWork?.toLowerCase());
                    return (
                      <button
                        key={emp.id}
                        type="button"
                        className={`w-full flex items-center gap-2 text-left text-sm p-2 rounded transition-colors ${isSelected ? "bg-primary/10 border border-primary/30" : "hover:bg-muted/50"}`}
                        onClick={() => toggleEmployee(emp)}
                        data-testid={`btn-select-employee-${emp.id}`}
                      >
                        <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${isSelected ? "bg-primary border-primary" : "border-muted-foreground/40"}`}>
                          {isSelected && <CheckCircle2 className="h-3 w-3 text-primary-foreground" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{emp.fullName || "Unknown"}</div>
                          <div className="text-xs text-muted-foreground truncate">{emp.emailPrimaryWork || "No email"} {emp.businessTitle ? `· ${emp.businessTitle}` : ""}</div>
                        </div>
                        {hasUser ? (
                          <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">Linked</Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 shrink-0">Auto-Create</Badge>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              {selectedEmployees.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">{selectedEmployees.length} employee(s) selected</Label>
                  <div className="flex flex-wrap gap-1">
                    {selectedEmployees.map((emp: any) => {
                      const match = matchedUserIds.find((m: any) => m.employeeId === emp.id);
                      return (
                        <Badge key={emp.id} variant={match?.matched ? "default" : "secondary"} className="text-xs gap-1">
                          {emp.fullName}
                          {match?.matched ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                          <button type="button" onClick={() => toggleEmployee(emp)} className="ml-0.5 hover:text-destructive">
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      );
                    })}
                  </div>
                  {matchedUserIds.some((m: any) => !m.matched) && (
                    <p className="text-xs text-blue-600">Employees without existing accounts will have one created automatically with their email.</p>
                  )}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Geo (optional)</Label>
                <Select value={assignGeo} onValueChange={setAssignGeo}>
                  <SelectTrigger data-testid="select-assign-geo">
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                    <SelectItem value="__none__">Any</SelectItem>
                    {(territoryValues?.geos || []).map((g: string) => (
                      <SelectItem key={g} value={g}>{g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Area (optional)</Label>
                <Select value={assignArea} onValueChange={setAssignArea}>
                  <SelectTrigger data-testid="select-assign-area">
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                    <SelectItem value="__none__">Any</SelectItem>
                    {(territoryValues?.areas || []).map((a: string) => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Region (optional)</Label>
                <Select value={assignRegion} onValueChange={setAssignRegion}>
                  <SelectTrigger data-testid="select-assign-region">
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                    <SelectItem value="__none__">Any</SelectItem>
                    {(territoryValues?.regions || []).map((r: string) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Mirror Personas (optional)</Label>
              <div className="flex flex-wrap gap-2">
                {personas.filter((p: any) => String(p.id) !== assignPersonaId).map((p: any) => (
                  <label key={p.id} className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <Checkbox
                      checked={assignMirrors.includes(p.id)}
                      onCheckedChange={(checked) => {
                        setAssignMirrors(prev =>
                          checked ? [...prev, p.id] : prev.filter(id => id !== p.id)
                        );
                      }}
                      data-testid={`checkbox-mirror-${p.id}`}
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignDialog(false)}>Cancel</Button>
            <Button
              data-testid="button-save-assignment"
              disabled={!assignPersonaId || selectedEmployees.length === 0 || assignMutation.isPending}
              onClick={() => {
                const empPayload = selectedEmployees.map((emp: any) => ({
                  emailPrimaryWork: emp.emailPrimaryWork,
                  fullName: emp.fullName,
                  employeeId: emp.id,
                  matched: matchedUserIds.find((m: any) => m.employeeId === emp.id)?.matched || false,
                }));
                assignMutation.mutate({
                  personaId: Number(assignPersonaId),
                  employees: empPayload,
                  geo: assignGeo && assignGeo !== "__none__" ? assignGeo : null,
                  area: assignArea && assignArea !== "__none__" ? assignArea : null,
                  region: assignRegion && assignRegion !== "__none__" ? assignRegion : null,
                  mirrorPersonaIds: assignMirrors.length > 0 ? assignMirrors : null,
                });
              }}
            >
              {assignMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Assign ({selectedEmployees.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingAssignment} onOpenChange={(open) => { if (!open) setEditingAssignment(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit User Assignment</DialogTitle>
            <DialogDescription>
              Update persona, territory scope, and mirror personas for {(() => {
                const user = allUsers.find((u: any) => u.id === editingAssignment?.userId);
                if (!user) return `User #${editingAssignment?.userId}`;
                const fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim();
                return fullName || user.email;
              })()}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Persona</Label>
              <Select value={editAssignPersonaId} onValueChange={setEditAssignPersonaId}>
                <SelectTrigger data-testid="select-edit-assign-persona">
                  <SelectValue placeholder="Select persona..." />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                  {personas.map((p: any) => (
                    <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Geo</Label>
                <Select value={editAssignGeo} onValueChange={setEditAssignGeo}>
                  <SelectTrigger data-testid="select-edit-assign-geo">
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                    <SelectItem value="__none__">Any</SelectItem>
                    {(territoryValues?.geos || []).map((g: string) => (
                      <SelectItem key={g} value={g}>{g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Area</Label>
                <Select value={editAssignArea} onValueChange={setEditAssignArea}>
                  <SelectTrigger data-testid="select-edit-assign-area">
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                    <SelectItem value="__none__">Any</SelectItem>
                    {(territoryValues?.areas || []).map((a: string) => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Region</Label>
                <Select value={editAssignRegion} onValueChange={setEditAssignRegion}>
                  <SelectTrigger data-testid="select-edit-assign-region">
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                    <SelectItem value="__none__">Any</SelectItem>
                    {(territoryValues?.regions || []).map((r: string) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Mirror Personas (optional)</Label>
              <div className="flex flex-wrap gap-2">
                {personas.filter((p: any) => String(p.id) !== editAssignPersonaId).map((p: any) => (
                  <label key={p.id} className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <Checkbox
                      checked={editAssignMirrors.includes(p.id)}
                      onCheckedChange={(checked) => {
                        setEditAssignMirrors(prev =>
                          checked ? [...prev, p.id] : prev.filter(id => id !== p.id)
                        );
                      }}
                      data-testid={`checkbox-edit-mirror-${p.id}`}
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingAssignment(null)}>Cancel</Button>
            <Button
              data-testid="button-save-edit-assignment"
              disabled={!editAssignPersonaId || updateAssignmentMutation.isPending}
              onClick={() => {
                updateAssignmentMutation.mutate({
                  id: editingAssignment.id,
                  data: {
                    personaId: Number(editAssignPersonaId),
                    territoryGeo: editAssignGeo && editAssignGeo !== "__none__" ? editAssignGeo : null,
                    territoryArea: editAssignArea && editAssignArea !== "__none__" ? editAssignArea : null,
                    territoryRegion: editAssignRegion && editAssignRegion !== "__none__" ? editAssignRegion : null,
                    mirrorPersonaIds: editAssignMirrors,
                  },
                });
              }}
            >
              {updateAssignmentMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Auto-Assign by Territory</DialogTitle>
            <DialogDescription>
              Assign all unassigned users matching a territory value to a persona
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Persona</Label>
              <Select value={bulkPersonaId} onValueChange={setBulkPersonaId}>
                <SelectTrigger data-testid="select-bulk-persona">
                  <SelectValue placeholder="Select persona..." />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-[200px] overflow-y-auto z-[9999]">
                  {personas.map((p: any) => (
                    <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Territory Value</Label>
              <Input
                data-testid="input-bulk-territory"
                placeholder='e.g. "Americas", "EMEA", "West"'
                value={bulkTerritoryValue}
                onChange={(e) => setBulkTerritoryValue(e.target.value)}
              />
              {territoryValues && (
                <div className="flex gap-1 flex-wrap mt-1">
                  {[...(territoryValues.geos || []), ...(territoryValues.areas || []), ...(territoryValues.regions || [])].slice(0, 10).map((v: string) => (
                    <Badge
                      key={v}
                      variant="outline"
                      className="text-xs cursor-pointer hover:bg-primary/10"
                      onClick={() => setBulkTerritoryValue(v)}
                    >
                      {v}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkDialog(false)}>Cancel</Button>
            <Button
              data-testid="button-run-bulk-assign"
              disabled={!bulkPersonaId || !bulkTerritoryValue || bulkAssignMutation.isPending}
              onClick={() => {
                bulkAssignMutation.mutate({
                  personaId: Number(bulkPersonaId),
                  territoryValue: bulkTerritoryValue,
                });
              }}
            >
              {bulkAssignMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Auto-Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function DataUploadTab({ uploads, queryClient }: { uploads: any[]; queryClient: any }) {
  const [dataType, setDataType] = useState<string>("opportunities");
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<any[] | null>(null);
  const [parsedCount, setParsedCount] = useState(0);
  const [uploadStage, setUploadStage] = useState<"idle" | "parsing" | "uploading" | "processing" | "done" | "error">("idle");
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadMutation = useMutation({
    mutationFn: async (payload: any) => {
      setUploadStage("uploading");
      setUploadProgress(0);
      return new Promise<any>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/admin/upload", true);
        xhr.setRequestHeader("Content-Type", "application/json");
        const token = getAuthToken();
        if (token) xhr.setRequestHeader("X-Auth-Token", token);
        xhr.withCredentials = true;
        xhr.timeout = 300000;

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const pct = Math.round((e.loaded / e.total) * 80);
            setUploadProgress(pct);
          }
        };

        xhr.upload.onload = () => {
          setUploadProgress(85);
          setUploadStage("processing");
        };

        xhr.onload = () => {
          try {
            const result = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300) {
              setUploadProgress(100);
              setUploadStage("done");
              resolve(result);
            } else {
              setUploadStage("error");
              reject(new Error(result.message || `Server error ${xhr.status}`));
            }
          } catch {
            setUploadStage("error");
            reject(new Error(`Server error ${xhr.status}`));
          }
        };

        xhr.onerror = () => {
          setUploadStage("error");
          reject(new Error("Network error. Please check your connection and try again."));
        };

        xhr.ontimeout = () => {
          setUploadStage("error");
          reject(new Error("Upload timed out after 5 minutes. Try uploading fewer records at a time."));
        };

        xhr.send(JSON.stringify(payload));
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      setTimeout(() => {
        setSelectedFile(null);
        setParsedData(null);
        setParsedCount(0);
        setParseError(null);
        setUploadStage("idle");
        setUploadProgress(0);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }, 3000);
    },
    onError: () => {
      setUploadStage("error");
    },
  });

  const parseCSV = (text: string): Record<string, string>[] => {
    const rows: string[][] = [];
    let currentField = "";
    let currentRow: string[] = [];
    let inQuotes = false;
    const len = text.length;

    for (let i = 0; i < len; i++) {
      const ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < len && text[i + 1] === '"') {
            currentField += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          currentField += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          currentRow.push(currentField);
          currentField = "";
        } else if (ch === '\r' || ch === '\n') {
          if (ch === '\r' && i + 1 < len && text[i + 1] === '\n') i++;
          currentRow.push(currentField);
          currentField = "";
          if (currentRow.some(f => f !== "")) rows.push(currentRow);
          currentRow = [];
        } else {
          currentField += ch;
        }
      }
    }
    currentRow.push(currentField);
    if (currentRow.some(f => f !== "")) rows.push(currentRow);

    if (rows.length < 2) throw new Error("CSV must have a header row and at least one data row");
    const headers = rows[0];
    return rows.slice(1).map(values => {
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = values[i] ?? ""; });
      return row;
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setParseError(null);
    setParsedData(null);
    setParsedCount(0);
    setUploadStage("parsing");
    setUploadProgress(0);
    uploadMutation.reset();

    const ext = file.name.split(".").pop()?.toLowerCase();

    try {
      if (ext === "xlsx" || ext === "xls") {
        const XLSX = await import("xlsx");
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[] = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });
        if (rows.length === 0) throw new Error("The spreadsheet appears to be empty");
        setParsedData(rows);
        setParsedCount(rows.length);
      } else if (ext === "csv") {
        const text = await file.text();
        const rows = parseCSV(text);
        setParsedData(rows);
        setParsedCount(rows.length);
      } else if (ext === "json") {
        const text = await file.text();
        const rows = JSON.parse(text);
        if (!Array.isArray(rows)) throw new Error("JSON file must contain an array of objects");
        setParsedData(rows);
        setParsedCount(rows.length);
      } else {
        throw new Error("Unsupported file type. Please use .xlsx, .xls, .csv, or .json");
      }
      setUploadStage("idle");
    } catch (err: any) {
      setParseError(err.message || "Failed to parse file");
      setParsedData(null);
      setParsedCount(0);
      setUploadStage("error");
    }
  };

  const handleUpload = () => {
    if (!parsedData || parsedData.length === 0) {
      setParseError("No data to upload. Please select a valid file first.");
      return;
    }
    setParseError(null);
    uploadMutation.mutate({
      dataType,
      fileName: selectedFile?.name || `upload-${new Date().toISOString().split("T")[0]}`,
      data: parsedData,
      replaceExisting,
    });
  };

  const downloadTemplate = (type: string, format: "csv" | "json") => {
    window.open(`/api/admin/template/${type}/${format}`, "_blank");
  };

  const dataTypeLabels: Record<string, string> = {
    opportunities: "Opportunities / Deals",
    territories: "Forecast Territories",
    quotas: "Quotas",
    kpi_snapshots: "KPI Snapshots",
    billing_segments: "Billing Segments",
    opportunity_splits: "Opportunity Splits",
    opportunity_line_items: "Opportunity Line Items",
    services_budgets: "Services Budgets",
    employees: "Employee Data",
    territory_owners: "Territory Owners (AVP Assignments)",
  };

  const stageLabel = uploadStage === "parsing" ? "Reading file..." : uploadStage === "uploading" ? "Sending data to server..." : uploadStage === "processing" ? "Server is processing records..." : uploadStage === "done" ? "Upload complete!" : uploadStage === "error" ? "Upload failed" : "";
  const stageColor = uploadStage === "done" ? "bg-emerald-500" : uploadStage === "error" ? "bg-red-500" : uploadStage === "processing" ? "bg-amber-500" : "bg-primary";

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-primary" />
            Upload Data
          </CardTitle>
          <CardDescription>
            Import your data from Excel, CSV, or JSON files.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>1. Select Data Type</Label>
            <Select value={dataType} onValueChange={(v) => { setDataType(v); setParsedData(null); setParsedCount(0); setSelectedFile(null); setParseError(null); setUploadStage("idle"); setUploadProgress(0); uploadMutation.reset(); if (fileInputRef.current) fileInputRef.current.value = ""; }}>
              <SelectTrigger data-testid="select-upload-type" className="max-w-md">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="opportunities">Opportunities / Deals</SelectItem>
                <SelectItem value="territories">Forecast Territories</SelectItem>
                <SelectItem value="quotas">Quotas</SelectItem>
                <SelectItem value="kpi_snapshots">KPI Snapshots</SelectItem>
                <SelectItem value="billing_segments">Billing Segments</SelectItem>
                <SelectItem value="opportunity_splits">Opportunity Splits</SelectItem>
                <SelectItem value="opportunity_line_items">Opportunity Line Items</SelectItem>
                <SelectItem value="services_budgets">Services Budgets</SelectItem>
                <SelectItem value="account_arr">Account ARR Data</SelectItem>
                <SelectItem value="product_data">Product Info</SelectItem>
                <SelectItem value="employees">Employee Data</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>2. Choose File</Label>
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${uploadStage === "parsing" ? "border-primary/50 bg-primary/5" : "border-border hover:border-primary/50 bg-muted/20"}`}
              onClick={() => { if (uploadStage !== "uploading") fileInputRef.current?.click(); }}
              data-testid="dropzone-upload"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.json"
                className="hidden"
                onChange={handleFileSelect}
                data-testid="input-upload-file"
              />
              {uploadStage === "parsing" ? (
                <div>
                  <Loader2 className="h-10 w-10 mx-auto mb-3 text-primary animate-spin" />
                  <p className="text-sm font-medium text-foreground">Reading file...</p>
                  <p className="text-xs text-muted-foreground mt-1">Parsing {selectedFile?.name}</p>
                </div>
              ) : (
                <>
                  <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                  {selectedFile ? (
                    <div>
                      <p className="text-sm font-semibold text-foreground">{selectedFile.name}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {(selectedFile.size / 1024).toFixed(1)} KB
                        {parsedCount > 0 && ` · ${parsedCount} records found`}
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-medium text-foreground">Click to browse for a file</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Supports .xlsx, .xls, .csv, and .json files
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            {parseError && (
              <div className="flex items-center gap-2 text-destructive text-sm p-3 rounded-lg bg-red-50 border border-red-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {parseError}
              </div>
            )}

            {parsedData && parsedData.length > 0 && uploadStage !== "uploading" && uploadStage !== "done" && (
              <div className="flex items-center gap-2 text-emerald-700 text-sm p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                File parsed successfully: {parsedCount} records ready to upload as {dataTypeLabels[dataType] || dataType}
              </div>
            )}
          </div>

          {(uploadStage === "uploading" || uploadStage === "processing" || uploadStage === "done" || uploadStage === "error") && (
            <div className="space-y-3" data-testid="upload-progress">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  {(uploadStage === "uploading" || uploadStage === "processing") && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                  {uploadStage === "done" && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                  {uploadStage === "error" && <AlertCircle className="h-4 w-4 text-red-500" />}
                  <span className="font-medium">{stageLabel}</span>
                </span>
                {uploadStage === "uploading" && (
                  <span className="text-muted-foreground font-medium">{Math.round(uploadProgress)}%</span>
                )}
                {uploadStage === "processing" && (
                  <span className="text-amber-600 font-medium text-xs">Please wait...</span>
                )}
              </div>
              <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ease-out ${stageColor} ${uploadStage === "processing" ? "animate-pulse" : ""}`}
                  style={{ width: `${uploadStage === "done" || uploadStage === "error" ? 100 : uploadProgress}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span className={uploadStage === "uploading" ? "text-primary font-medium" : uploadProgress > 0 ? "text-emerald-600" : ""}>
                  Sending
                </span>
                <span className={uploadStage === "processing" ? "text-amber-600 font-medium" : uploadStage === "done" ? "text-emerald-600" : ""}>
                  Processing
                </span>
                <span className={uploadStage === "done" ? "text-emerald-600 font-medium" : ""}>
                  Complete
                </span>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <Label>3. Upload</Label>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={replaceExisting}
                  onCheckedChange={(checked) => setReplaceExisting(checked as boolean)}
                  data-testid="checkbox-replace-existing"
                />
                <span className="text-sm">Replace existing data (deletes current records before import)</span>
              </label>

              <Button
                data-testid="button-upload-data"
                onClick={handleUpload}
                disabled={!parsedData || parsedData.length === 0 || uploadMutation.isPending}
                size="lg"
              >
                {uploadMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                {uploadMutation.isPending ? "Uploading..." : `Upload ${parsedCount} Records`}
              </Button>
            </div>
          </div>

          {uploadMutation.isSuccess && uploadMutation.data && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-sm">{(uploadMutation.data as any).message}</span>
            </div>
          )}
          {uploadMutation.isError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              <span className="text-sm">
                {(uploadMutation.error as any)?.message || "Upload failed. Please check your data format and try again."}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Download className="h-5 w-5 text-muted-foreground" />
            Templates
          </CardTitle>
          <CardDescription>Download a template to see the expected format for each data type</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Object.entries(dataTypeLabels).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                <span className="text-sm font-medium">{label}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => downloadTemplate(key, "csv")} data-testid={`button-template-csv-${key}`}>
                    CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => downloadTemplate(key, "json")} data-testid={`button-template-json-${key}`}>
                    JSON
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {uploads.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Upload History</CardTitle>
            <CardDescription>Previous data imports. The active upload for each data type is the one currently used by the app.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>File</TableHead>
                    <TableHead>Records</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {uploads.map((upload: any) => (
                    <TableRow key={upload.id} data-testid={`row-upload-${upload.id}`} className={upload.isActive ? "bg-primary/5" : ""}>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(upload.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">{upload.dataType.replace("_", " ")}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{upload.fileName}</TableCell>
                      <TableCell className="text-sm font-medium">{upload.recordCount}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {upload.status === "completed" ? (
                            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Completed
                            </Badge>
                          ) : upload.status === "partial" ? (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-200">
                              <AlertCircle className="h-3 w-3 mr-1" /> Partial
                            </Badge>
                          ) : (
                            <Badge variant="secondary">{upload.status}</Badge>
                          )}
                          {upload.isActive && (
                            <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200">
                              <Star className="h-3 w-3 mr-1 fill-current" /> Active
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {!upload.isActive && upload.status === "completed" && (
                          <ActivateUploadButton uploadId={upload.id} fileName={upload.fileName} queryClient={queryClient} />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}

function ActivateUploadButton({ uploadId, fileName, queryClient }: { uploadId: number; fileName: string; queryClient: any }) {
  const [confirming, setConfirming] = useState(false);
  const activateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/admin/uploads/${uploadId}/activate`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      setConfirming(false);
    },
  });

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Switch to this?</span>
        <Button
          size="sm"
          variant="default"
          disabled={activateMutation.isPending}
          onClick={() => activateMutation.mutate()}
          data-testid={`button-confirm-activate-${uploadId}`}
        >
          {activateMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : "Yes"}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} data-testid={`button-cancel-activate-${uploadId}`}>
          No
        </Button>
      </div>
    );
  }

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => setConfirming(true)}
      data-testid={`button-activate-upload-${uploadId}`}
      className="text-xs"
    >
      <RotateCcw className="h-3 w-3 mr-1" />
      Set as Active
    </Button>
  );
}

const FREQUENCY_OPTIONS = [
  { label: "Every 1 min", value: 1 },
  { label: "Every 5 min", value: 5 },
  { label: "Every 15 min", value: 15 },
  { label: "Every 30 min", value: 30 },
  { label: "Every 1 hour", value: 60 },
  { label: "Every 2 hours", value: 120 },
  { label: "Every 4 hours", value: 240 },
  { label: "Every 6 hours", value: 360 },
  { label: "Every 12 hours", value: 720 },
  { label: "Once a day", value: 1440 },
];

function getFrequencyLabel(minutes: number) {
  return FREQUENCY_OPTIONS.find(f => f.value === minutes)?.label || `Every ${minutes} min`;
}

function generateFiscalWeeks(fiscalYearStart: string): string[] {
  const monthMap: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };
  const startMonth = monthMap[fiscalYearStart] ?? 1;
  const now = new Date();
  const currentYear = now.getFullYear();

  let fyStart = new Date(currentYear, startMonth, 1);
  if (fyStart > now) {
    fyStart = new Date(currentYear - 1, startMonth, 1);
  }

  const weeks: string[] = [];
  const oneWeek = 7 * 24 * 60 * 60 * 1000;
  let weekStart = new Date(fyStart);
  for (let i = 1; i <= 52; i++) {
    const weekEnd = new Date(weekStart.getTime() + oneWeek - 1);
    const label = `FW${i.toString().padStart(2, "0")}`;
    weeks.push(label);
    weekStart = new Date(weekStart.getTime() + oneWeek);
  }
  return weeks;
}

function getCurrentFiscalWeek(fiscalYearStart: string): number {
  const monthMap: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };
  const startMonth = monthMap[fiscalYearStart] ?? 1;
  const now = new Date();
  const currentYear = now.getFullYear();

  let fyStart = new Date(currentYear, startMonth, 1);
  if (fyStart > now) {
    fyStart = new Date(currentYear - 1, startMonth, 1);
  }

  const diffMs = now.getTime() - fyStart.getTime();
  const diffWeeks = Math.floor(diffMs / (7 * 24 * 60 * 60 * 1000));
  return Math.min(Math.max(diffWeeks + 1, 1), 52);
}

interface SnapshotScheduleEntry {
  id: number;
  fiscalWeek: string;
  frequencyMinutes: number;
  enabled: boolean;
  lastRun: string | null;
  nextRun: string | null;
}

function SnapshotScheduleTab({ queryClient, fiscalYearStart }: { queryClient: any; fiscalYearStart: string }) {
  const [bulkFrequency, setBulkFrequency] = useState("1440");
  const [bulkFrom, setBulkFrom] = useState("1");
  const [bulkTo, setBulkTo] = useState("52");

  const { data: schedules = [], isLoading } = useQuery<SnapshotScheduleEntry[]>({
    queryKey: ["/api/admin/snapshot-schedules"],
  });

  const upsertMutation = useMutation({
    mutationFn: async (body: { fiscalWeek: string; frequencyMinutes: number; enabled: boolean }) => {
      await apiRequest("POST", "/api/admin/snapshot-schedules", body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/snapshot-schedules"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/snapshot-schedules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/snapshot-schedules"] });
    },
  });

  const scheduleMap = React.useMemo(() => {
    const m: Record<string, SnapshotScheduleEntry> = {};
    schedules.forEach(s => { m[s.fiscalWeek] = s; });
    return m;
  }, [schedules]);

  const fiscalWeeks = React.useMemo(() => generateFiscalWeeks(fiscalYearStart), [fiscalYearStart]);
  const currentFW = getCurrentFiscalWeek(fiscalYearStart);

  const handleToggle = (fw: string, schedule: SnapshotScheduleEntry | undefined) => {
    if (schedule) {
      upsertMutation.mutate({ fiscalWeek: fw, frequencyMinutes: schedule.frequencyMinutes, enabled: !schedule.enabled });
    } else {
      upsertMutation.mutate({ fiscalWeek: fw, frequencyMinutes: 1440, enabled: true });
    }
  };

  const handleFrequencyChange = (fw: string, freq: number) => {
    const existing = scheduleMap[fw];
    upsertMutation.mutate({ fiscalWeek: fw, frequencyMinutes: freq, enabled: existing?.enabled !== false });
  };

  const handleBulkApply = () => {
    const from = parseInt(bulkFrom);
    const to = parseInt(bulkTo);
    const freq = parseInt(bulkFrequency);
    if (isNaN(from) || isNaN(to) || isNaN(freq)) return;
    for (let i = from; i <= to; i++) {
      const fw = `FW${i.toString().padStart(2, "0")}`;
      upsertMutation.mutate({ fiscalWeek: fw, frequencyMinutes: freq, enabled: true });
    }
  };

  const handleRemove = (id: number) => {
    deleteMutation.mutate(id);
  };

  const activeCount = schedules.filter(s => s.enabled).length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-primary" />
            Snapshot Schedule Calendar
          </CardTitle>
          <CardDescription>
            Configure automated snapshot frequency by fiscal week. Set how often snapshots are taken during each week of the fiscal year.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Card className="border-dashed">
            <CardContent className="pt-4">
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">From Week</Label>
                  <Select value={bulkFrom} onValueChange={setBulkFrom}>
                    <SelectTrigger className="w-[100px] h-9" data-testid="select-bulk-from">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 52 }, (_, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>FW{(i + 1).toString().padStart(2, "0")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">To Week</Label>
                  <Select value={bulkTo} onValueChange={setBulkTo}>
                    <SelectTrigger className="w-[100px] h-9" data-testid="select-bulk-to">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 52 }, (_, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>FW{(i + 1).toString().padStart(2, "0")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">Frequency</Label>
                  <Select value={bulkFrequency} onValueChange={setBulkFrequency}>
                    <SelectTrigger className="w-[160px] h-9" data-testid="select-bulk-frequency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FREQUENCY_OPTIONS.map(f => (
                        <SelectItem key={f.value} value={String(f.value)}>{f.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button size="sm" className="h-9 gap-1.5" onClick={handleBulkApply} disabled={upsertMutation.isPending} data-testid="btn-bulk-apply">
                  {upsertMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Apply to Range
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Quickly set snapshot frequency for a range of fiscal weeks. {activeCount} week{activeCount !== 1 ? "s" : ""} currently scheduled.
              </p>
            </CardContent>
          </Card>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-13 gap-2" data-testid="snapshot-calendar-grid">
              {fiscalWeeks.map((fw, idx) => {
                const weekNum = idx + 1;
                const schedule = scheduleMap[fw];
                const isCurrentWeek = weekNum === currentFW;
                const isActive = schedule?.enabled === true;

                return (
                  <div
                    key={fw}
                    className={`relative rounded-lg border p-2 text-center transition-all cursor-pointer hover:shadow-sm ${
                      isCurrentWeek ? "ring-2 ring-primary border-primary" : ""
                    } ${isActive ? "bg-primary/5 border-primary/30" : "bg-muted/30 border-border/50"}`}
                    data-testid={`snapshot-week-${fw}`}
                  >
                    <div className="text-[10px] font-bold text-muted-foreground mb-1">{fw}</div>
                    {isActive ? (
                      <>
                        <div className="flex items-center justify-center mb-1">
                          <Power className="h-3 w-3 text-green-500" />
                        </div>
                        <Select
                          value={String(schedule.frequencyMinutes)}
                          onValueChange={(v) => handleFrequencyChange(fw, parseInt(v))}
                        >
                          <SelectTrigger className="h-6 text-[9px] px-1 w-full" data-testid={`select-freq-${fw}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {FREQUENCY_OPTIONS.map(f => (
                              <SelectItem key={f.value} value={String(f.value)} className="text-xs">{f.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="flex justify-center gap-1 mt-1">
                          <button
                            className="text-[9px] text-muted-foreground hover:text-destructive"
                            onClick={(e) => { e.stopPropagation(); handleToggle(fw, schedule); }}
                            data-testid={`btn-disable-${fw}`}
                          >
                            <PowerOff className="h-3 w-3" />
                          </button>
                          <button
                            className="text-[9px] text-muted-foreground hover:text-destructive"
                            onClick={(e) => { e.stopPropagation(); handleRemove(schedule.id); }}
                            data-testid={`btn-remove-${fw}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <button
                        className="w-full py-1 text-[9px] text-muted-foreground/50 hover:text-primary"
                        onClick={() => handleToggle(fw, schedule)}
                        data-testid={`btn-enable-${fw}`}
                      >
                        {schedule ? (
                          <PowerOff className="h-3.5 w-3.5 mx-auto" />
                        ) : (
                          <Plus className="h-3.5 w-3.5 mx-auto" />
                        )}
                      </button>
                    )}
                    {isCurrentWeek && (
                      <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[7px] px-1.5 rounded-full font-bold">
                        NOW
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {schedules.filter(s => s.enabled).length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Active Schedules</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[100px]">Week</TableHead>
                        <TableHead>Frequency</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Last Run</TableHead>
                        <TableHead className="w-[80px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {schedules.filter(s => s.enabled).sort((a, b) => a.fiscalWeek.localeCompare(b.fiscalWeek)).map(s => (
                        <TableRow key={s.id} data-testid={`row-schedule-${s.id}`}>
                          <TableCell className="font-semibold">{s.fiscalWeek}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="gap-1">
                              <Clock className="h-3 w-3" />
                              {getFrequencyLabel(s.frequencyMinutes)}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={s.enabled ? "default" : "outline"} className="gap-1">
                              {s.enabled ? <Power className="h-3 w-3" /> : <PowerOff className="h-3 w-3" />}
                              {s.enabled ? "Active" : "Paused"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {s.lastRun ? new Date(s.lastRun).toLocaleString() : "Never"}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                              onClick={() => handleRemove(s.id)}
                              data-testid={`btn-delete-schedule-${s.id}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AgentActionsTab({ queryClient }: { queryClient: any }) {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("general");
  const [agentType, setAgentType] = useState<"account" | "territory">("account");
  const [promptInstructions, setPromptInstructions] = useState("");
  const [selectedPersonaIds, setSelectedPersonaIds] = useState<number[]>([]);

  const { data: templates = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/agent-actions/templates"],
  });

  const { data: allPersonas = [] } = useQuery<any[]>({
    queryKey: ["/api/admin/personas"],
  });

  const { data: allUserAgents = [] } = useQuery<any[]>({
    queryKey: ["/api/admin/user-agents"],
  });

  const [expandedTemplates, setExpandedTemplates] = useState<Set<number>>(new Set());

  const toggleTemplateExpand = (id: number) => {
    setExpandedTemplates(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const getNestedAgentsForTemplate = (templateId: number) => {
    return allUserAgents.filter((a: any) => a.parentTemplateId === templateId);
  };

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/agent-actions/templates", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-actions/templates"] });
      resetForm();
      toast({ title: "Action created" });
    },
    onError: (e: any) => toast({ title: "Failed to create action", description: e.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PATCH", `/api/agent-actions/templates/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-actions/templates"] });
      resetForm();
      toast({ title: "Action updated" });
    },
    onError: (e: any) => toast({ title: "Failed to update action", description: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/agent-actions/templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-actions/templates"] });
      toast({ title: "Action deleted" });
    },
    onError: (e: any) => toast({ title: "Failed to delete action", description: e.message, variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await apiRequest("PATCH", `/api/agent-actions/templates/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agent-actions/templates"] });
    },
    onError: (e: any) => toast({ title: "Failed to toggle action", description: e.message, variant: "destructive" }),
  });

  const [editingChildAgent, setEditingChildAgent] = useState<any>(null);
  const [childName, setChildName] = useState("");
  const [childDescription, setChildDescription] = useState("");
  const [childPrompt, setChildPrompt] = useState("");

  const adminUpdateChildMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PATCH", `/api/admin/user-agents/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/user-agents"] });
      toast({ title: "Child agent updated" });
      setEditingChildAgent(null);
    },
    onError: (e: any) => toast({ title: "Failed to update child agent", description: e.message, variant: "destructive" }),
  });

  const adminToggleChildMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/user-agents/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/user-agents"] });
    },
    onError: (e: any) => toast({ title: "Failed to toggle child agent", description: e.message, variant: "destructive" }),
  });

  const startEditChild = (agent: any) => {
    setEditingChildAgent(agent);
    setChildName(agent.name);
    setChildDescription(agent.description || "");
    setChildPrompt(agent.customPrompt || "");
  };

  const saveChildEdit = () => {
    if (!editingChildAgent) return;
    adminUpdateChildMutation.mutate({
      id: editingChildAgent.id,
      data: { name: childName, description: childDescription, customPrompt: childPrompt },
    });
  };

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setName("");
    setDescription("");
    setCategory("general");
    setAgentType("account");
    setPromptInstructions("");
    setSelectedPersonaIds([]);
  };

  const startEdit = (t: any) => {
    setEditingId(t.id);
    setName(t.name);
    setDescription(t.description || "");
    setCategory(t.category || "general");
    setAgentType(t.agentType || "account");
    setPromptInstructions(t.promptInstructions);
    setSelectedPersonaIds(t.allowedPersonaIds || []);
    setShowForm(true);
  };

  const handleSave = () => {
    const data = { name, description, category, agentType, promptInstructions, allowedPersonaIds: selectedPersonaIds };
    if (editingId) {
      updateMutation.mutate({ id: editingId, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const categoryColors: Record<string, string> = {
    onboarding: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    outreach: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    renewal: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    risk: "bg-red-500/10 text-red-600 dark:text-red-400",
    general: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
    acceleration: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-5 w-5" />
                Agent Action Library
              </CardTitle>
              <CardDescription>
                Create reusable AI-powered actions that can be triggered from account and deal views.
                Use {"{{placeholders}}"} in prompt instructions to inject context at runtime.
              </CardDescription>
            </div>
            <Button onClick={() => { resetForm(); setShowForm(true); }} data-testid="btn-new-agent-action">
              <Plus className="h-4 w-4 mr-2" />
              New Action
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showForm && (
            <Card className="mb-6 border-primary/20 bg-primary/5">
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-lg">{editingId ? "Edit Action Template" : "New Action Template"}</h3>
                  <Button variant="ghost" size="sm" onClick={resetForm} data-testid="btn-cancel-agent-form">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Action Name</Label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Onboarding Welcome Email"
                      data-testid="input-agent-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Agent Type</Label>
                    <Select value={agentType} onValueChange={v => setAgentType(v as any)}>
                      <SelectTrigger data-testid="select-agent-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="account">Account (single account)</SelectItem>
                        <SelectItem value="territory">Territory (cross-account)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger data-testid="select-agent-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General</SelectItem>
                        <SelectItem value="onboarding">Onboarding</SelectItem>
                        <SelectItem value="outreach">Outreach</SelectItem>
                        <SelectItem value="renewal">Renewal</SelectItem>
                        <SelectItem value="risk">Risk Management</SelectItem>
                        <SelectItem value="acceleration">Sales Acceleration</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief description of what this action does"
                    data-testid="input-agent-description"
                  />
                </div>
                {allPersonas.length > 0 && (
                  <div className="space-y-2">
                    <Label>Available to Personas</Label>
                    <p className="text-xs text-muted-foreground">
                      When no personas are selected, this agent is available to all users.
                    </p>
                    <div className="flex flex-wrap gap-3 p-3 rounded-md border bg-background">
                      {allPersonas.map((p: any) => (
                        <label key={p.id} className="flex items-center gap-2 cursor-pointer" data-testid={`checkbox-persona-${p.id}`}>
                          <Checkbox
                            checked={selectedPersonaIds.includes(p.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedPersonaIds(prev => [...prev, p.id]);
                              } else {
                                setSelectedPersonaIds(prev => prev.filter(id => id !== p.id));
                              }
                            }}
                          />
                          <span className="text-sm">{p.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Prompt Instructions</Label>
                  <p className="text-xs text-muted-foreground">
                    Use {"{{accountName}}"}, {"{{territory}}"}, {"{{geo}}"}, {"{{area}}"}, {"{{arr}}"}, {"{{owners}}"} as placeholders.
                    These will be replaced with actual account/deal data at runtime.
                  </p>
                  <Textarea
                    value={promptInstructions}
                    onChange={(e) => setPromptInstructions(e.target.value)}
                    placeholder="You are a professional customer success representative..."
                    rows={10}
                    className="font-mono text-sm"
                    data-testid="textarea-agent-prompt"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={resetForm}>Cancel</Button>
                  <Button
                    onClick={handleSave}
                    disabled={!name || !promptInstructions || createMutation.isPending || updateMutation.isPending}
                    data-testid="btn-save-agent-action"
                  >
                    {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    <Save className="h-4 w-4 mr-2" />
                    {editingId ? "Update" : "Create"} Action
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : templates.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Bot className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p className="font-medium">No agent actions yet</p>
              <p className="text-sm">Create your first AI-powered action template to get started.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {templates.map((t: any) => {
                const nestedAgents = getNestedAgentsForTemplate(t.id);
                const isExpanded = expandedTemplates.has(t.id);
                return (
                <Card key={t.id} className={`transition-all ${!t.isActive ? "opacity-60" : ""}`} data-testid={`card-agent-template-${t.id}`}>
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Zap className="h-4 w-4 text-primary" />
                          <span className="font-semibold">{t.name}</span>
                          <Badge variant="outline" className={`text-xs ${t.agentType === "territory" ? "border-indigo-300 text-indigo-600 dark:text-indigo-400" : "border-slate-300 text-slate-600 dark:text-slate-400"}`}>
                            {t.agentType === "territory" ? "Territory" : "Account"}
                          </Badge>
                          <Badge className={`text-xs ${categoryColors[t.category] || categoryColors.general}`}>
                            {t.category}
                          </Badge>
                          {!t.isActive && <Badge variant="outline" className="text-xs">Inactive</Badge>}
                          {nestedAgents.length > 0 && (
                            <button
                              onClick={() => toggleTemplateExpand(t.id)}
                              className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 hover:bg-indigo-200 dark:hover:bg-indigo-900/60 transition-colors"
                              data-testid={`btn-toggle-nested-${t.id}`}
                            >
                              <ChevronDown className={`h-3 w-3 transition-transform ${isExpanded ? "" : "-rotate-90"}`} />
                              {nestedAgents.length} improved {nestedAgents.length === 1 ? "agent" : "agents"}
                            </button>
                          )}
                        </div>
                        {t.description && (
                          <p className="text-sm text-muted-foreground mb-2">{t.description}</p>
                        )}
                        <div className="bg-muted/50 rounded-md p-3 max-h-24 overflow-y-auto">
                          <pre className="text-xs whitespace-pre-wrap font-mono text-muted-foreground">{t.promptInstructions.substring(0, 300)}{t.promptInstructions.length > 300 ? "..." : ""}</pre>
                        </div>

                        {isExpanded && nestedAgents.length > 0 && (
                          <div className="mt-3 border-l-2 border-indigo-200 dark:border-indigo-800 pl-4 space-y-2">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Personalized Agents</p>
                            {nestedAgents.map((agent: any) => (
                              <div key={agent.id} className={`bg-muted/30 border border-border/50 rounded-lg p-3 ${!agent.isActive ? "opacity-60" : ""}`} data-testid={`nested-agent-admin-${agent.id}`}>
                                {editingChildAgent?.id === agent.id ? (
                                  <div className="space-y-2">
                                    <Input
                                      value={childName}
                                      onChange={(e) => setChildName(e.target.value)}
                                      placeholder="Agent name"
                                      className="h-8 text-sm"
                                      data-testid={`input-child-name-${agent.id}`}
                                    />
                                    <Input
                                      value={childDescription}
                                      onChange={(e) => setChildDescription(e.target.value)}
                                      placeholder="Description"
                                      className="h-8 text-sm"
                                      data-testid={`input-child-desc-${agent.id}`}
                                    />
                                    <Textarea
                                      value={childPrompt}
                                      onChange={(e) => setChildPrompt(e.target.value)}
                                      placeholder="Custom prompt"
                                      rows={4}
                                      className="text-xs font-mono"
                                      data-testid={`input-child-prompt-${agent.id}`}
                                    />
                                    <div className="flex gap-2">
                                      <Button size="sm" className="h-7 text-xs gap-1" onClick={saveChildEdit} disabled={adminUpdateChildMutation.isPending} data-testid={`btn-save-child-${agent.id}`}>
                                        {adminUpdateChildMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                                        Save
                                      </Button>
                                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditingChildAgent(null)} data-testid={`btn-cancel-child-${agent.id}`}>
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 mb-0.5">
                                        <Bot className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                                        <span className="text-sm font-medium">{agent.name}</span>
                                        {!agent.isActive && <Badge variant="outline" className="text-[10px]">Inactive</Badge>}
                                      </div>
                                      {agent.description && (
                                        <p className="text-xs text-muted-foreground mb-1.5 ml-5">{agent.description}</p>
                                      )}
                                      <div className="flex items-center gap-2 ml-5 text-[10px] text-muted-foreground">
                                        <User className="h-3 w-3" />
                                        <span className="font-medium">
                                          {agent.userFirstName && agent.userLastName
                                            ? `${agent.userFirstName} ${agent.userLastName}`
                                            : agent.userEmail || `User #${agent.userId}`}
                                        </span>
                                        {agent.createdAt && (
                                          <span>
                                            {new Date(agent.createdAt).toLocaleDateString()}
                                          </span>
                                        )}
                                      </div>
                                      {agent.customPrompt && (
                                        <div className="mt-2 ml-5 bg-background/50 rounded p-2 max-h-20 overflow-y-auto">
                                          <pre className="text-[10px] whitespace-pre-wrap font-mono text-muted-foreground">{agent.customPrompt.substring(0, 250)}{agent.customPrompt.length > 250 ? "..." : ""}</pre>
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <Switch
                                        checked={agent.isActive}
                                        onCheckedChange={(checked: boolean) => adminToggleChildMutation.mutate({ id: agent.id, isActive: checked })}
                                        data-testid={`switch-child-active-${agent.id}`}
                                      />
                                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => startEditChild(agent)} data-testid={`btn-edit-child-${agent.id}`}>
                                        <Pencil className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Switch
                          checked={t.isActive}
                          onCheckedChange={(checked: boolean) => toggleMutation.mutate({ id: t.id, isActive: checked })}
                          data-testid={`switch-agent-active-${t.id}`}
                        />
                        <Button variant="ghost" size="sm" onClick={() => startEdit(t)} data-testid={`btn-edit-agent-${t.id}`}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            if (confirm("Delete this action template?")) deleteMutation.mutate(t.id);
                          }}
                          data-testid={`btn-delete-agent-${t.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

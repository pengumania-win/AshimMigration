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
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Checkbox } from "@/components/ui/checkbox";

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
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground" data-testid="text-admin-title">Admin Settings</h1>
          <p className="text-muted-foreground">Manage permissions, personas, data, and integrations</p>
        </div>
      </div>

      <Tabs defaultValue="permissions" className="space-y-4">
        <TabsList className="grid w-full grid-cols-5 lg:w-auto lg:inline-grid">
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
          <div className="rounded-md border">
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
  const [showCreate, setShowCreate] = useState(false);
  const [editingPersona, setEditingPersona] = useState<any>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [role, setRole] = useState("viewer");
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [dashboardLayout, setDashboardLayout] = useState("");
  const [defaultFilters, setDefaultFilters] = useState("");

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/admin/personas", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/personas"] });
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      await apiRequest("PATCH", `/api/admin/personas/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/personas"] });
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/personas/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/personas"] });
    },
  });

  const resetForm = () => {
    setShowCreate(false);
    setEditingPersona(null);
    setName("");
    setDescription("");
    setRole("viewer");
    setSelectedPerms([]);
    setDashboardLayout("");
    setDefaultFilters("");
  };

  const startEdit = (persona: any) => {
    setEditingPersona(persona);
    setName(persona.name);
    setDescription(persona.description || "");
    setRole(persona.role);
    setSelectedPerms(persona.permissions || []);
    setDashboardLayout(persona.dashboardLayout || "");
    setDefaultFilters(persona.defaultFilters || "");
    setShowCreate(true);
  };

  const handleSave = () => {
    const data = {
      name,
      description,
      role,
      permissions: selectedPerms,
      dashboardLayout: dashboardLayout || null,
      defaultFilters: defaultFilters || null,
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

  const permsByCategory = AVAILABLE_PERMISSIONS.reduce((acc, p) => {
    if (!acc[p.category]) acc[p.category] = [];
    acc[p.category].push(p);
    return acc;
  }, {} as Record<string, typeof AVAILABLE_PERMISSIONS>);

  return (
    <>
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
            <Button
              data-testid="button-create-persona"
              onClick={() => { resetForm(); setShowCreate(true); }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Create Persona
            </Button>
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
              {personas.map((persona: any) => (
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
                    <div className="flex items-center gap-2">
                      <Badge className={ROLE_COLORS[persona.role] || ""}>{persona.role}</Badge>
                      {persona.isActive ? (
                        <Badge variant="outline" className="text-emerald-600 border-emerald-200">Active</Badge>
                      ) : (
                        <Badge variant="outline" className="text-gray-400">Inactive</Badge>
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
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {showCreate && (
        <Card className="border-primary/30">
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
              <Label>Permissions</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {Object.entries(permsByCategory).map(([category, perms]) => (
                  <div key={category} className="space-y-2 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{category}</div>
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
                ))}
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
    </>
  );
}

function DataUploadTab({ uploads, queryClient }: { uploads: any[]; queryClient: any }) {
  const [dataType, setDataType] = useState<string>("opportunities");
  const [jsonInput, setJsonInput] = useState("");
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await apiRequest("POST", "/api/admin/upload", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      setJsonInput("");
      setParseError(null);
    },
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      try {
        if (file.name.endsWith(".csv")) {
          const parsed = parseCSV(text);
          setJsonInput(JSON.stringify(parsed, null, 2));
          setParseError(null);
        } else {
          JSON.parse(text);
          setJsonInput(text);
          setParseError(null);
        }
      } catch (err: any) {
        setParseError(`Failed to parse file: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  const parseCSV = (text: string): Record<string, string>[] => {
    const lines = text.trim().split("\n");
    if (lines.length < 2) throw new Error("CSV must have a header row and at least one data row");
    const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
    return lines.slice(1).map(line => {
      const values = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = values[i] || ""; });
      return row;
    });
  };

  const handleUpload = () => {
    try {
      const data = JSON.parse(jsonInput);
      if (!Array.isArray(data)) {
        setParseError("Data must be a JSON array of objects");
        return;
      }
      uploadMutation.mutate({
        dataType,
        fileName: `manual-upload-${new Date().toISOString().split("T")[0]}.json`,
        data,
        replaceExisting,
      });
    } catch (err: any) {
      setParseError(`Invalid JSON: ${err.message}`);
    }
  };

  const csvTemplates: Record<string, { headers: string[]; rows: string[][] }> = {
    opportunities: {
      headers: ["opportunityId", "name", "customerName", "customerNumber", "status", "iArr", "forecastTag", "ownerName", "territoryId", "closeDate", "riskScore"],
      rows: [
        ["OPP-100", "Acme Corp - Enterprise Expansion", "Acme Corp", "CUST-100", "open", "50000", "committed", "Sarah Jenkins", "rep-1", "2026-06-30", "25"],
        ["OPP-101", "Globex - Platform Renewal", "Globex Inc", "CUST-101", "open", "75000", "probable", "Mike Torres", "rep-2", "2026-07-15", "40"],
        ["OPP-102", "Initech - Cloud Migration", "Initech", "CUST-102", "closed", "120000", "committed", "Sarah Jenkins", "rep-1", "2026-03-01", "0"],
      ],
    },
    territories: {
      headers: ["territoryId", "name", "ownerName", "parentTerritoryId"],
      rows: [
        ["region-na", "North America", "VP North America", ""],
        ["team-enterprise", "Enterprise Team", "Director Enterprise", "region-na"],
        ["rep-1", "Sarah Jenkins Territory", "Sarah Jenkins", "team-enterprise"],
        ["rep-2", "Mike Torres Territory", "Mike Torres", "team-enterprise"],
      ],
    },
    quotas: {
      headers: ["userName", "territoryId", "userRole", "q1", "q2", "q3", "q4"],
      rows: [
        ["Sarah Jenkins", "rep-1", "Rep", "250000", "250000", "300000", "300000"],
        ["Mike Torres", "rep-2", "Rep", "200000", "225000", "250000", "275000"],
      ],
    },
    kpi_snapshots: {
      headers: ["quota", "closedWon", "commit", "bestCase", "pipeline", "gap", "prediction", "week"],
      rows: [
        ["2500000", "500000", "600000", "900000", "3000000", "1400000", "1370000", "Week 6"],
        ["2500000", "650000", "750000", "1050000", "2800000", "1100000", "1500000", "Week 7"],
      ],
    },
  };

  const templateDescriptions: Record<string, { label: string; fields: { name: string; desc: string; required: boolean }[] }> = {
    opportunities: {
      label: "Opportunities / Deals",
      fields: [
        { name: "opportunityId", desc: "Unique ID (e.g. OPP-100)", required: true },
        { name: "name", desc: "Deal name", required: true },
        { name: "customerName", desc: "Account / company name", required: true },
        { name: "customerNumber", desc: "Customer reference number", required: true },
        { name: "status", desc: "open or closed", required: true },
        { name: "iArr", desc: "Dollar amount (number)", required: true },
        { name: "forecastTag", desc: "committed, probable, or upside", required: true },
        { name: "ownerName", desc: "Sales rep name", required: false },
        { name: "territoryId", desc: "Territory ID this deal belongs to", required: false },
        { name: "closeDate", desc: "Expected close date (YYYY-MM-DD)", required: false },
        { name: "riskScore", desc: "Risk score 0-100", required: false },
      ],
    },
    territories: {
      label: "Forecast Territories",
      fields: [
        { name: "territoryId", desc: "Unique territory ID", required: true },
        { name: "name", desc: "Territory display name", required: true },
        { name: "ownerName", desc: "Territory owner name", required: false },
        { name: "parentTerritoryId", desc: "Parent territory ID (empty for top-level)", required: false },
      ],
    },
    quotas: {
      label: "Quotas",
      fields: [
        { name: "userName", desc: "Rep or manager name", required: true },
        { name: "territoryId", desc: "Territory ID", required: true },
        { name: "userRole", desc: "Role (Rep, Manager, VP, etc.)", required: false },
        { name: "q1", desc: "Q1 quota amount", required: true },
        { name: "q2", desc: "Q2 quota amount", required: true },
        { name: "q3", desc: "Q3 quota amount", required: true },
        { name: "q4", desc: "Q4 quota amount", required: true },
      ],
    },
    kpi_snapshots: {
      label: "KPI Snapshots",
      fields: [
        { name: "quota", desc: "Total quota", required: true },
        { name: "closedWon", desc: "Closed won amount", required: true },
        { name: "commit", desc: "Committed pipeline", required: true },
        { name: "bestCase", desc: "Best case (probable) pipeline", required: true },
        { name: "pipeline", desc: "Total pipeline", required: true },
        { name: "gap", desc: "Gap to quota", required: false },
        { name: "prediction", desc: "AI prediction amount", required: false },
        { name: "week", desc: "Week label (e.g. Week 6)", required: true },
      ],
    },
  };

  const downloadTemplate = (type: string, format: "csv" | "json") => {
    const template = csvTemplates[type];
    if (!template) return;

    let content: string;
    let mimeType: string;
    let extension: string;

    if (format === "csv") {
      const lines = [template.headers.join(",")];
      template.rows.forEach((row) => {
        lines.push(row.map((cell) => {
          if (cell.includes(",") || cell.includes('"') || cell.includes("\n")) {
            return `"${cell.replace(/"/g, '""')}"`;
          }
          return cell;
        }).join(","));
      });
      content = lines.join("\n");
      mimeType = "text/csv";
      extension = "csv";
    } else {
      const jsonData = template.rows.map((row) => {
        const obj: Record<string, string | number | null> = {};
        template.headers.forEach((header, i) => {
          const val = row[i];
          if (val === "") {
            obj[header] = null;
          } else if (!isNaN(Number(val)) && val !== "") {
            obj[header] = Number(val);
          } else {
            obj[header] = val;
          }
        });
        return obj;
      });
      content = JSON.stringify(jsonData, null, 2);
      mimeType = "application/json";
      extension = "json";
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}_template.${extension}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const sampleData: Record<string, string> = {
    opportunities: `[
  {
    "opportunityId": "OPP-100",
    "name": "Acme Corp - Enterprise Expansion",
    "customerName": "Acme Corp",
    "customerNumber": "CUST-100",
    "status": "open",
    "iArr": 50000,
    "forecastTag": "committed",
    "ownerName": "Sarah Jenkins",
    "territoryId": "rep-1",
    "closeDate": "2026-06-30",
    "riskScore": 25
  }
]`,
    territories: `[
  {
    "territoryId": "region-apac",
    "name": "APAC",
    "ownerName": "VP APAC",
    "parentTerritoryId": null
  }
]`,
    quotas: `[
  {
    "userName": "Sarah Jenkins",
    "territoryId": "rep-1",
    "userRole": "Rep",
    "q1": 250000,
    "q2": 250000,
    "q3": 300000,
    "q4": 300000
  }
]`,
    kpi_snapshots: `[
  {
    "quota": 2500000,
    "closedWon": 500000,
    "commit": 600000,
    "bestCase": 900000,
    "pipeline": 3000000,
    "gap": 1400000,
    "prediction": 1370000,
    "week": "Week 6"
  }
]`,
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-primary" />
            Manual Data Upload
          </CardTitle>
          <CardDescription>
            Import data as a backup to the Salesforce API. Upload CSV or JSON files for opportunities, territories, quotas, or KPI snapshots.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data Type</Label>
              <Select value={dataType} onValueChange={setDataType}>
                <SelectTrigger data-testid="select-upload-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="opportunities">Opportunities / Deals</SelectItem>
                  <SelectItem value="territories">Forecast Territories</SelectItem>
                  <SelectItem value="quotas">Quotas</SelectItem>
                  <SelectItem value="kpi_snapshots">KPI Snapshots</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Import File</Label>
              <div className="flex gap-2">
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.json"
                  data-testid="input-upload-file"
                  onChange={handleFileUpload}
                  className="cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold">Download Template</h4>
                <p className="text-xs text-muted-foreground">
                  Get a pre-formatted template with sample rows for {templateDescriptions[dataType]?.label || dataType}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="button-download-csv-template"
                  onClick={() => downloadTemplate(dataType, "csv")}
                >
                  <Download className="h-4 w-4 mr-1.5" />
                  CSV Template
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="button-download-json-template"
                  onClick={() => downloadTemplate(dataType, "json")}
                >
                  <Download className="h-4 w-4 mr-1.5" />
                  JSON Template
                </Button>
              </div>
            </div>
            <div className="rounded border bg-background">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs w-[160px]">Field</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                    <TableHead className="text-xs w-[80px] text-center">Required</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templateDescriptions[dataType]?.fields.map((field) => (
                    <TableRow key={field.name}>
                      <TableCell className="text-xs font-mono py-1.5">{field.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground py-1.5">{field.desc}</TableCell>
                      <TableCell className="text-xs text-center py-1.5">
                        {field.required ? (
                          <Badge variant="default" className="text-[10px] px-1.5 py-0">Yes</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">No</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Data (JSON)</Label>
              <Button
                variant="link"
                size="sm"
                className="text-xs h-auto p-0"
                onClick={() => {
                  setJsonInput(sampleData[dataType] || "[]");
                  setParseError(null);
                }}
                data-testid="button-load-sample"
              >
                Load Sample Data
              </Button>
            </div>
            <Textarea
              data-testid="input-upload-json"
              placeholder={`Paste JSON array here, or upload a CSV/JSON file above...`}
              value={jsonInput}
              onChange={(e) => { setJsonInput(e.target.value); setParseError(null); }}
              rows={10}
              className="font-mono text-sm"
            />
            {parseError && (
              <div className="flex items-center gap-2 text-destructive text-sm">
                <AlertCircle className="h-4 w-4" />
                {parseError}
              </div>
            )}
          </div>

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
              disabled={!jsonInput.trim() || uploadMutation.isPending}
            >
              {uploadMutation.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              {uploadMutation.isPending ? "Uploading..." : "Upload Data"}
            </Button>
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
              <span className="text-sm">Upload failed. Please check your data format and try again.</span>
            </div>
          )}
        </CardContent>
      </Card>

      {uploads.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Upload History</CardTitle>
            <CardDescription>Previous data imports</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>File</TableHead>
                    <TableHead>Records</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {uploads.map((upload: any) => (
                    <TableRow key={upload.id} data-testid={`row-upload-${upload.id}`}>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(upload.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">{upload.dataType.replace("_", " ")}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{upload.fileName}</TableCell>
                      <TableCell className="text-sm font-medium">{upload.recordCount}</TableCell>
                      <TableCell>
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

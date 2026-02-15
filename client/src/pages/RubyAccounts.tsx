import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Gem,
  Save,
  Loader2,
  DollarSign,
  CheckCircle2,
  AlertTriangle,
  Clock,
  PlayCircle,
  CircleDot,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface RubyAccount {
  customerName: string;
  customerNumber: string;
  totalArr: number;
  territory: string;
  csm: string;
  actionPlanId: number | null;
  actionPlan: string;
  status: string;
}

const STATUS_OPTIONS = [
  { value: "not_started", label: "Not Started", icon: Clock, color: "bg-gray-100 text-gray-700 border-gray-200" },
  { value: "in_progress", label: "In Progress", icon: PlayCircle, color: "bg-blue-100 text-blue-700 border-blue-200" },
  { value: "on_track", label: "On Track", icon: CircleDot, color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  { value: "at_risk", label: "At Risk", icon: AlertTriangle, color: "bg-amber-100 text-amber-700 border-amber-200" },
  { value: "completed", label: "Completed", icon: CheckCircle2, color: "bg-green-100 text-green-700 border-green-200" },
];

function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(val);
}

export default function RubyAccounts() {
  const queryClient = useQueryClient();
  const [editingRow, setEditingRow] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<Record<string, { csm: string; actionPlan: string; status: string }>>({});
  const [savingRow, setSavingRow] = useState<string | null>(null);

  const { data, isLoading } = useQuery<{ threshold: number; accounts: RubyAccount[] }>({
    queryKey: ["/api/ruby/accounts"],
  });

  const saveMutation = useMutation({
    mutationFn: async (params: { account: RubyAccount; csm: string; actionPlan: string; status: string }) => {
      await apiRequest("POST", "/api/ruby/action-plans", {
        customerName: params.account.customerName,
        customerNumber: params.account.customerNumber,
        csmName: params.csm,
        actionPlan: params.actionPlan,
        status: params.status,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ruby/accounts"] });
    },
  });

  const handleEdit = (account: RubyAccount) => {
    setEditingRow(account.customerNumber);
    setEditValues(prev => ({
      ...prev,
      [account.customerNumber]: {
        csm: account.csm,
        actionPlan: account.actionPlan,
        status: account.status,
      },
    }));
  };

  const handleSave = async (account: RubyAccount) => {
    const vals = editValues[account.customerNumber];
    if (!vals) return;
    setSavingRow(account.customerNumber);
    try {
      await saveMutation.mutateAsync({
        account,
        csm: vals.csm,
        actionPlan: vals.actionPlan,
        status: vals.status,
      });
      setEditingRow(null);
    } finally {
      setSavingRow(null);
    }
  };

  const handleCancel = () => {
    setEditingRow(null);
  };

  const accounts = data?.accounts ?? [];
  const threshold = data?.threshold ?? 100000;

  const totalRubyArr = accounts.reduce((s, a) => s + a.totalArr, 0);
  const atRiskCount = accounts.filter(a => a.status === "at_risk").length;
  const withPlanCount = accounts.filter(a => a.actionPlan.length > 0).length;

  const getStatusBadge = (status: string) => {
    const opt = STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
    const Icon = opt.icon;
    return (
      <Badge variant="outline" className={`${opt.color} gap-1`}>
        <Icon className="h-3 w-3" />
        {opt.label}
      </Badge>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground flex items-center gap-2" data-testid="text-ruby-title">
            <Gem className="h-8 w-8 text-rose-500" />
            Ruby Accounts
          </h1>
          <p className="text-muted-foreground">
            High-value accounts with $ARR above {formatCurrency(threshold)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-rose-100">
                <Gem className="h-5 w-5 text-rose-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Ruby Accounts</p>
                <p className="text-2xl font-bold" data-testid="text-ruby-count">{accounts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-100">
                <DollarSign className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total $ARR</p>
                <p className="text-2xl font-bold" data-testid="text-ruby-arr">{formatCurrency(totalRubyArr)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-100">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">At Risk</p>
                <p className="text-2xl font-bold" data-testid="text-ruby-risk">{atRiskCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100">
                <CheckCircle2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">With Action Plan</p>
                <p className="text-2xl font-bold" data-testid="text-ruby-plans">{withPlanCount} / {accounts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account Action Plans</CardTitle>
          <CardDescription>Click any row to edit the CSM, action plan, or status inline</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Gem className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">No Ruby Accounts</p>
              <p className="text-sm">No accounts meet the {formatCurrency(threshold)} $ARR threshold. Adjust the threshold in Admin Settings.</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[180px]">Account Name</TableHead>
                    <TableHead className="w-[120px] text-right">$ARR</TableHead>
                    <TableHead className="w-[140px]">Territory</TableHead>
                    <TableHead className="w-[140px]">CSM</TableHead>
                    <TableHead>Action Plan</TableHead>
                    <TableHead className="w-[140px]">Status</TableHead>
                    <TableHead className="w-[80px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.map((account) => {
                    const isEditing = editingRow === account.customerNumber;
                    const vals = editValues[account.customerNumber];
                    const isSaving = savingRow === account.customerNumber;

                    return (
                      <TableRow
                        key={account.customerNumber}
                        data-testid={`row-ruby-${account.customerNumber}`}
                        className={`${isEditing ? "bg-muted/40" : "cursor-pointer hover:bg-muted/20"}`}
                        onClick={() => !isEditing && handleEdit(account)}
                      >
                        <TableCell className="font-medium">
                          <div>
                            <span data-testid={`text-account-name-${account.customerNumber}`}>{account.customerName}</span>
                            <p className="text-xs text-muted-foreground">{account.customerNumber}</p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums" data-testid={`text-arr-${account.customerNumber}`}>
                          {formatCurrency(account.totalArr)}
                        </TableCell>
                        <TableCell className="text-sm" data-testid={`text-territory-${account.customerNumber}`}>
                          {account.territory}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              data-testid={`input-csm-${account.customerNumber}`}
                              value={vals?.csm ?? ""}
                              onChange={(e) =>
                                setEditValues(prev => ({
                                  ...prev,
                                  [account.customerNumber]: { ...prev[account.customerNumber], csm: e.target.value },
                                }))
                              }
                              className="h-8 text-sm"
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            <span className="text-sm" data-testid={`text-csm-${account.customerNumber}`}>{account.csm || "—"}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Textarea
                              data-testid={`input-action-plan-${account.customerNumber}`}
                              value={vals?.actionPlan ?? ""}
                              onChange={(e) =>
                                setEditValues(prev => ({
                                  ...prev,
                                  [account.customerNumber]: { ...prev[account.customerNumber], actionPlan: e.target.value },
                                }))
                              }
                              className="min-h-[60px] text-sm resize-none"
                              rows={2}
                              placeholder="Enter action plan..."
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            <span className="text-sm text-muted-foreground line-clamp-2" data-testid={`text-action-plan-${account.customerNumber}`}>
                              {account.actionPlan || "No action plan yet — click to add"}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Select
                              value={vals?.status ?? "not_started"}
                              onValueChange={(val) =>
                                setEditValues(prev => ({
                                  ...prev,
                                  [account.customerNumber]: { ...prev[account.customerNumber], status: val },
                                }))
                              }
                            >
                              <SelectTrigger
                                className="h-8 text-xs"
                                data-testid={`select-status-${account.customerNumber}`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {STATUS_OPTIONS.map(opt => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    <span className="flex items-center gap-1.5">
                                      <opt.icon className="h-3 w-3" />
                                      {opt.label}
                                    </span>
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <span data-testid={`text-status-${account.customerNumber}`}>{getStatusBadge(account.status)}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing && (
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="default"
                                className="h-7 px-2"
                                data-testid={`button-save-${account.customerNumber}`}
                                disabled={isSaving}
                                onClick={(e) => { e.stopPropagation(); handleSave(account); }}
                              >
                                {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs"
                                data-testid={`button-cancel-${account.customerNumber}`}
                                onClick={(e) => { e.stopPropagation(); handleCancel(); }}
                              >
                                Cancel
                              </Button>
                            </div>
                          )}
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
    </div>
  );
}

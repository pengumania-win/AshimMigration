import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { ArrowLeft, Save, Upload } from "lucide-react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Quotas() {
  const queryClient = useQueryClient();
  const { data: quotasList = [], isLoading } = useQuery<any[]>({ queryKey: ["/api/quotas"] });
  const [edits, setEdits] = useState<Record<number, Record<string, number>>>({});

  const saveMutation = useMutation({
    mutationFn: async (quota: any) => {
      const changes = edits[quota.id];
      if (!changes) return;
      await apiRequest("PATCH", `/api/quotas/${quota.id}`, changes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotas"] });
      setEdits({});
    },
  });

  const handleFieldChange = (quotaId: number, field: string, value: string) => {
    setEdits((prev) => ({
      ...prev,
      [quotaId]: {
        ...prev[quotaId],
        [field]: Number(value),
      },
    }));
  };

  const saveAll = async () => {
    const quotasToSave = quotasList.filter((q: any) => edits[q.id]);
    for (const quota of quotasToSave) {
      await saveMutation.mutateAsync(quota);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-quotas">
        <div className="text-muted-foreground">Loading quotas...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link href="/app/admin">
          <Button variant="ghost" size="icon" data-testid="button-back-admin">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold tracking-tight">Quota Management</h1>
          <p className="text-muted-foreground">Set targets for FY 2026</p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline" data-testid="button-import-csv">
             <Upload className="mr-2 h-4 w-4" />
             Import CSV
           </Button>
           <Button
             data-testid="button-save-quotas"
             onClick={saveAll}
             disabled={saveMutation.isPending || Object.keys(edits).length === 0}
           >
             <Save className="mr-2 h-4 w-4" />
             {saveMutation.isPending ? "Saving..." : "Save Changes"}
           </Button>
        </div>
      </div>

      <div className="rounded-md border border-border bg-card shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[200px]">User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Q1 2026</TableHead>
              <TableHead>Q2 2026</TableHead>
              <TableHead>Q3 2026</TableHead>
              <TableHead>Q4 2026</TableHead>
              <TableHead className="text-right">Total FY</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {quotasList.map((quota: any) => {
              const q1 = edits[quota.id]?.q1 ?? quota.q1;
              const q2 = edits[quota.id]?.q2 ?? quota.q2;
              const q3 = edits[quota.id]?.q3 ?? quota.q3;
              const q4 = edits[quota.id]?.q4 ?? quota.q4;
              return (
                <TableRow key={quota.id} data-testid={`row-quota-${quota.id}`}>
                  <TableCell className="font-medium">{quota.userName}</TableCell>
                  <TableCell className="text-muted-foreground">{quota.userRole}</TableCell>
                  <TableCell>
                    <Input 
                      type="number" 
                      defaultValue={quota.q1}
                      key={`${quota.id}-q1-${quota.q1}`}
                      className="w-32 h-8 font-mono text-right"
                      data-testid={`input-q1-${quota.id}`}
                      onChange={(e) => handleFieldChange(quota.id, "q1", e.target.value)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input 
                      type="number" 
                      defaultValue={quota.q2}
                      key={`${quota.id}-q2-${quota.q2}`}
                      className="w-32 h-8 font-mono text-right"
                      data-testid={`input-q2-${quota.id}`}
                      onChange={(e) => handleFieldChange(quota.id, "q2", e.target.value)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input 
                      type="number" 
                      defaultValue={quota.q3}
                      key={`${quota.id}-q3-${quota.q3}`}
                      className="w-32 h-8 font-mono text-right"
                      data-testid={`input-q3-${quota.id}`}
                      onChange={(e) => handleFieldChange(quota.id, "q3", e.target.value)}
                    />
                  </TableCell>
                  <TableCell>
                     <Input 
                      type="number" 
                      defaultValue={quota.q4}
                      key={`${quota.id}-q4-${quota.q4}`}
                      className="w-32 h-8 font-mono text-right"
                      data-testid={`input-q4-${quota.id}`}
                      onChange={(e) => handleFieldChange(quota.id, "q4", e.target.value)}
                    />
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium">
                    {(q1 + q2 + q3 + q4) < 0 ? `($${Math.abs(q1 + q2 + q3 + q4).toLocaleString("en-US", { maximumFractionDigits: 0 })})` : `$${(q1 + q2 + q3 + q4).toLocaleString("en-US", { maximumFractionDigits: 0 })}`}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
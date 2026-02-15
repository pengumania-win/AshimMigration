import React from "react";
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

const mockQuotas = [
  { id: 1, name: "Sarah Jenkins", role: "Rep", q1: 250000, q2: 250000, q3: 250000, q4: 250000 },
  { id: 2, name: "Mike Ross", role: "Rep", q1: 250000, q2: 250000, q3: 250000, q4: 250000 },
  { id: 3, name: "Jessica Pearson", role: "Rep", q1: 300000, q2: 300000, q3: 350000, q4: 350000 },
  { id: 4, name: "Harvey Specter", role: "Rep", q1: 350000, q2: 350000, q3: 400000, q4: 400000 },
  { id: 5, name: "Louis Litt", role: "Rep", q1: 350000, q2: 350000, q3: 350000, q4: 350000 },
];

export default function Quotas() {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link href="/app/admin">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Quota Management</h1>
          <p className="text-muted-foreground">Set targets for FY 2026</p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline">
             <Upload className="mr-2 h-4 w-4" />
             Import CSV
           </Button>
           <Button>
             <Save className="mr-2 h-4 w-4" />
             Save Changes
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
            {mockQuotas.map((user) => (
              <TableRow key={user.id}>
                <TableCell className="font-medium">{user.name}</TableCell>
                <TableCell className="text-muted-foreground">{user.role}</TableCell>
                <TableCell>
                  <Input 
                    type="number" 
                    defaultValue={user.q1} 
                    className="w-32 h-8 font-mono text-right" 
                  />
                </TableCell>
                <TableCell>
                  <Input 
                    type="number" 
                    defaultValue={user.q2} 
                    className="w-32 h-8 font-mono text-right" 
                  />
                </TableCell>
                <TableCell>
                  <Input 
                    type="number" 
                    defaultValue={user.q3} 
                    className="w-32 h-8 font-mono text-right" 
                  />
                </TableCell>
                <TableCell>
                   <Input 
                    type="number" 
                    defaultValue={user.q4} 
                    className="w-32 h-8 font-mono text-right" 
                  />
                </TableCell>
                <TableCell className="text-right font-mono font-medium">
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(user.q1 + user.q2 + user.q3 + user.q4)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
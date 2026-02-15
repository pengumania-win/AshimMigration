import React, { useState } from "react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { 
  ChevronRight, 
  ChevronDown, 
  Users, 
  TrendingUp,
  Download,
  MoreHorizontal
} from "lucide-react";
import { kpiData } from "@/lib/mockData";

// Mock Hierarchy Data
const forecastData = [
  {
    id: "region-na",
    name: "North America",
    role: "Region",
    quota: 1500000,
    commit: 420000,
    bestCase: 800000,
    pipeline: 2100000,
    coverage: 3.2,
    children: [
      {
        id: "team-east",
        name: "East Coast Team",
        role: "Team",
        quota: 800000,
        commit: 250000,
        bestCase: 450000,
        pipeline: 1100000,
        coverage: 2.8,
        children: [
          { id: "rep-1", name: "Sarah Jenkins", role: "Rep", quota: 250000, commit: 90000, bestCase: 150000, pipeline: 400000, coverage: 3.5 },
          { id: "rep-2", name: "Mike Ross", role: "Rep", quota: 250000, commit: 60000, bestCase: 120000, pipeline: 300000, coverage: 2.1 },
          { id: "rep-3", name: "Jessica Pearson", role: "Rep", quota: 300000, commit: 100000, bestCase: 180000, pipeline: 400000, coverage: 3.1 },
        ]
      },
      {
        id: "team-west",
        name: "West Coast Team",
        role: "Team",
        quota: 700000,
        commit: 170000,
        bestCase: 350000,
        pipeline: 1000000,
        coverage: 3.8,
        children: [
          { id: "rep-4", name: "Harvey Specter", role: "Rep", quota: 350000, commit: 120000, bestCase: 200000, pipeline: 600000, coverage: 4.0 },
          { id: "rep-5", name: "Louis Litt", role: "Rep", quota: 350000, commit: 50000, bestCase: 150000, pipeline: 400000, coverage: 3.6 },
        ]
      }
    ]
  },
  {
    id: "region-emea",
    name: "EMEA",
    role: "Region",
    quota: 1000000,
    commit: 200000,
    bestCase: 400000,
    pipeline: 1300000,
    coverage: 3.5,
    children: [
      {
        id: "team-uk",
        name: "UK & Ireland",
        role: "Team",
        quota: 500000,
        commit: 120000,
        bestCase: 250000,
        pipeline: 700000,
        coverage: 3.9,
        children: []
      },
      {
        id: "team-dach",
        name: "DACH",
        role: "Team",
        quota: 500000,
        commit: 80000,
        bestCase: 150000,
        pipeline: 600000,
        coverage: 3.0,
        children: []
      }
    ]
  }
];

const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('en-US', { 
    style: 'currency', 
    currency: 'USD',
    maximumFractionDigits: 0 
  }).format(val);
};

// Recursive Row Component
const ForecastRow = ({ item, level = 0 }: { item: any, level?: number }) => {
  const [isOpen, setIsOpen] = useState(level < 1); // Expand top level by default
  const hasChildren = item.children && item.children.length > 0;
  const paddingLeft = `${level * 1.5}rem`;

  return (
    <>
      <TableRow className={`group ${level === 0 ? "bg-muted/10 font-semibold" : ""}`}>
        <TableCell className="w-[300px]">
          <div style={{ paddingLeft }} className="flex items-center gap-2">
            {hasChildren ? (
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6 p-0" 
                onClick={() => setIsOpen(!isOpen)}
              >
                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </Button>
            ) : (
              <div className="w-6" />
            )}
            <div className="flex items-center gap-2">
              {item.role === "Rep" ? (
                 <div className="size-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                    {item.name.split(' ').map((n: string) => n[0]).join('')}
                 </div>
              ) : (
                 <Users className="h-4 w-4 text-muted-foreground" />
              )}
              <span className={level === 0 ? "text-base" : "text-sm"}>{item.name}</span>
            </div>
          </div>
        </TableCell>
        <TableCell className="text-right">{formatCurrency(item.quota)}</TableCell>
        <TableCell className="text-right text-primary font-medium">{formatCurrency(item.commit)}</TableCell>
        <TableCell className="text-right">{formatCurrency(item.bestCase)}</TableCell>
        <TableCell className="text-right text-muted-foreground">{formatCurrency(item.pipeline)}</TableCell>
        <TableCell className="text-right">
          <Badge variant={item.coverage >= 3.0 ? "outline" : "destructive"} className={item.coverage >= 3.0 ? "text-emerald-600 border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20" : ""}>
            {item.coverage.toFixed(1)}x
          </Badge>
        </TableCell>
        <TableCell className="text-right w-[100px]">
          <Progress value={(item.commit / item.quota) * 100} className="h-2" />
        </TableCell>
      </TableRow>
      
      {hasChildren && isOpen && item.children.map((child: any) => (
        <ForecastRow key={child.id} item={child} level={level + 1} />
      ))}
    </>
  );
};

export default function Forecast() {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Forecast Rollup</h1>
          <p className="text-muted-foreground">Weekly commit view by territory</p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline">
             <Download className="mr-2 h-4 w-4" />
             Export
           </Button>
           <Button>
             Submit Forecast
           </Button>
        </div>
      </div>

      <div className="rounded-md border border-border bg-card shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50 text-xs uppercase tracking-wider">
              <TableHead className="w-[300px]">Territory / Owner</TableHead>
              <TableHead className="text-right">Quota</TableHead>
              <TableHead className="text-right text-primary font-bold">Commit</TableHead>
              <TableHead className="text-right">Best Case</TableHead>
              <TableHead className="text-right">Pipeline</TableHead>
              <TableHead className="text-right">Coverage</TableHead>
              <TableHead className="text-right">% to Goal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {forecastData.map((item) => (
              <ForecastRow key={item.id} item={item} />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
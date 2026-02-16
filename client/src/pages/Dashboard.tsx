import React, { useState } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  Line, 
  ComposedChart,
  Area
} from "recharts";
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  AlertTriangle, 
  TrendingUp, 
  DollarSign, 
  Target, 
  Briefcase,
  Zap,
  GripHorizontal,
  Loader2
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import AIChatPanel from "@/components/AIChatPanel";

import {
  DndContext, 
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function SortableCard({ id, children, className }: { id: string, children: React.ReactNode, className?: string }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className={className}>
      <div className="relative h-full">
        <div 
           {...attributes} 
           {...listeners} 
           className="absolute top-2 right-2 p-1 text-muted-foreground/30 hover:text-foreground cursor-grab active:cursor-grabbing z-10"
        >
           <GripHorizontal className="h-4 w-4" />
        </div>
        {children}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { data: kpiData, isLoading: kpiLoading } = useQuery<any>({ queryKey: ["/api/dashboard/kpis"] });
  const { data: trendData, isLoading: trendLoading } = useQuery<any[]>({ queryKey: ["/api/dashboard/trend"] });
  const { data: atRiskData, isLoading: riskLoading } = useQuery<any[]>({ queryKey: ["/api/dashboard/at-risk"] });

  const seedMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/seed"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/kpis"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/trend"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/at-risk"] });
    }
  });

  const atRiskDeals = atRiskData || [];

  const forecastTrend = (trendData || []).map((item: any) => ({
    name: item.week,
    commit: item.commit,
    probable: item.bestCase,
    closed: item.closedWon,
    quota: item.quota,
  }));

  const closedWon = kpiData?.closedWon || 0;
  const commit = kpiData?.commit || 0;
  const quota = kpiData?.quota || 1;
  const gap = kpiData?.gap || 0;
  const pipeline = kpiData?.pipeline || 0;
  const prediction = kpiData?.prediction || 0;

  const initialKpiCards = [
    { id: 'forecast', title: 'Forecast (Closed + Commit)', icon: DollarSign, value: closedWon + commit, trend: 12, trendLabel: 'from last week', progress: ((closedWon + commit) / quota) * 100, color: 'primary' },
    { id: 'closed', title: 'Closed Won', icon: Briefcase, value: closedWon, trend: 4, trendLabel: 'from last week', subtext: `${Math.round((closedWon / quota) * 100)}% of Quota`, color: 'emerald-500' },
    { id: 'gap', title: 'Gap to Quota', icon: Target, value: gap, subtext: `Needs ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(gap / 45)} / day to hit`, footer: `Coverage: ${pipeline && gap ? (pipeline / gap).toFixed(1) : '0.0'}x`, color: 'amber-500' },
    { id: 'prediction', title: 'AI Prediction', icon: Zap, value: prediction, subtext: 'Based on historical win rates', footer: 'End of Quarter Landing', color: 'indigo-500', bgClass: 'bg-indigo-50/50 dark:bg-indigo-950/10' },
  ];

  const [kpiCards, setKpiCards] = useState(initialKpiCards);

  React.useEffect(() => {
    setKpiCards([
      { id: 'forecast', title: 'Forecast (Closed + Commit)', icon: DollarSign, value: closedWon + commit, trend: 12, trendLabel: 'from last week', progress: ((closedWon + commit) / quota) * 100, color: 'primary' },
      { id: 'closed', title: 'Closed Won', icon: Briefcase, value: closedWon, trend: 4, trendLabel: 'from last week', subtext: `${Math.round((closedWon / quota) * 100)}% of Quota`, color: 'emerald-500' },
      { id: 'gap', title: 'Gap to Quota', icon: Target, value: gap, subtext: `Needs ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(gap / 45)} / day to hit`, footer: `Coverage: ${pipeline && gap ? (pipeline / gap).toFixed(1) : '0.0'}x`, color: 'amber-500' },
      { id: 'prediction', title: 'AI Prediction', icon: Zap, value: prediction, subtext: 'Based on historical win rates', footer: 'End of Quarter Landing', color: 'indigo-500', bgClass: 'bg-indigo-50/50 dark:bg-indigo-950/10' },
    ]);
  }, [closedWon, commit, quota, gap, pipeline, prediction]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragEnd(event: any) {
    const { active, over } = event;

    if (active.id !== over.id) {
      setKpiCards((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);

        return arrayMove(items, oldIndex, newIndex);
      });
    }
  }

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency: 'USD',
      maximumFractionDigits: 0 
    }).format(val);
  };

  const isLoading = kpiLoading || trendLoading || riskLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="dashboard-loading">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ height: "calc(100vh - 120px)" }}>
      <div className="flex-1 space-y-6 overflow-y-auto pr-2" style={{ flex: "3" }}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Executive Overview</h1>
          <p className="text-muted-foreground">Q1 2026 Forecast Performance</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="hidden sm:flex">
             Last 30 Days
          </Button>
          <Button
            data-testid="button-run-sync"
            onClick={() => seedMutation.mutate()}
            disabled={seedMutation.isPending}
          >
            {seedMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Seeding...
              </>
            ) : (
              "Run Sync"
            )}
          </Button>
        </div>
      </div>

      <DndContext 
        sensors={sensors} 
        collisionDetection={closestCenter} 
        onDragEnd={handleDragEnd}
      >
        <SortableContext 
          items={kpiCards}
          strategy={rectSortingStrategy}
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {kpiCards.map((card) => (
              <SortableCard key={card.id} id={card.id}>
                <Card className={`h-full border-l-4 border-l-${card.color} shadow-sm hover:shadow-md transition-shadow ${card.bgClass || ''}`}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className={`text-sm font-medium ${card.bgClass ? 'text-indigo-700 dark:text-indigo-300' : 'text-muted-foreground'}`}>{card.title}</CardTitle>
                    <card.icon className={`h-4 w-4 text-${card.color}`} />
                  </CardHeader>
                  <CardContent>
                    <div className={`text-2xl font-bold ${card.bgClass ? 'text-indigo-900 dark:text-indigo-100' : ''}`}>{formatCurrency(card.value)}</div>
                    {card.trend && (
                      <div className="text-xs text-muted-foreground mt-1 flex items-center">
                        <span className="text-emerald-600 flex items-center font-medium">
                          <ArrowUpRight className="mr-1 h-3 w-3" />
                          +{card.trend}%
                        </span>
                        <span className="ml-1">{card.trendLabel}</span>
                      </div>
                    )}
                    {card.progress && (
                       <Progress value={card.progress} className="h-1 mt-3" />
                    )}
                    {card.subtext && (
                       <div className={`text-xs mt-1 flex items-center ${card.bgClass ? 'text-indigo-600/80 dark:text-indigo-300' : 'text-muted-foreground'}`}>
                         {card.subtext}
                       </div>
                    )}
                    {card.footer && (
                      <div className={`mt-3 text-xs font-medium ${card.color === 'amber-500' ? 'text-amber-600' : card.bgClass ? 'text-indigo-700 dark:text-indigo-300' : 'text-muted-foreground'}`}>
                         {card.footer}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </SortableCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div className="grid gap-4 md:grid-cols-7">
        <Card className="col-span-4 shadow-sm">
          <CardHeader>
            <CardTitle>Forecast Trend</CardTitle>
            <CardDescription>
              Commit + Closed vs Quota over time
            </CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecastTrend}>
                  <defs>
                    <linearGradient id="colorCommit" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="name" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12} 
                    tickLine={false} 
                    axisLine={false}
                    tickFormatter={(value) => `$${value / 1000}k`} 
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                    formatter={(value: number) => formatCurrency(value)}
                  />
                  <Legend />
                  <Bar dataKey="closed" stackId="a" name="Closed Won" fill="hsl(var(--chart-2))" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="commit" stackId="a" name="Committed" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Area type="monotone" dataKey="probable" name="Probable" stroke="hsl(var(--chart-4))" fill="none" strokeDasharray="5 5" />
                  <Line type="monotone" dataKey="quota" name="Quota" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-3 shadow-sm flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              At Risk Deals
            </CardTitle>
            <CardDescription>
              High value opportunities with recent risk signals
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto p-0">
             <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Deal</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {atRiskDeals.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                        No at-risk deals found. Click "Run Sync" to seed demo data.
                      </TableCell>
                    </TableRow>
                  ) : (
                    atRiskDeals.map((deal: any) => (
                      <TableRow key={deal.id} className="group cursor-pointer hover:bg-muted/50" data-testid={`row-deal-${deal.id}`}>
                        <TableCell className="font-medium">
                          <Link href={`/app/deal/${deal.id}`}>
                             <div className="flex flex-col">
                               <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{deal.accountName}</span>
                               <span className="text-xs text-muted-foreground truncate max-w-[120px]">{deal.name}</span>
                             </div>
                          </Link>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {formatCurrency(deal.iArr)}
                        </TableCell>
                        <TableCell className="text-right">
                           <Badge variant={deal.riskScore > 80 ? "destructive" : "secondary"} className="font-mono">
                             {deal.riskScore}
                           </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
          </CardContent>
          <div className="p-4 border-t border-border bg-muted/20">
             <Button variant="ghost" size="sm" className="w-full text-xs" asChild>
                <Link href="/app/pipeline">View all pipeline risks</Link>
             </Button>
          </div>
        </Card>
      </div>

       <div className="grid gap-4 md:grid-cols-3">
         {[
           { label: "Pipeline Coverage", value: pipeline && gap ? `${(pipeline / gap).toFixed(1)}x` : "0.0x", desc: pipeline && gap && (pipeline / gap) > 3 ? "Healthy (>3.0x)" : "Below target (<3.0x)", status: pipeline && gap && (pipeline / gap) > 3 ? "good" : "warning" },
           { label: "Slipped Deals", value: "12", desc: "$450k pushed to next qtr", status: "bad" },
           { label: "Stale Opportunities", value: "8", desc: "No activity > 14 days", status: "warning" },
         ].map((stat, i) => (
           <Card key={i} className="shadow-sm">
             <CardHeader className="pb-2">
               <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
             </CardHeader>
             <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className={
                  `text-xs mt-1 font-medium ${
                    stat.status === 'good' ? 'text-emerald-600' : 
                    stat.status === 'bad' ? 'text-destructive' : 
                    'text-amber-600'
                  }`
                }>
                  {stat.desc}
                </div>
             </CardContent>
           </Card>
         ))}
      </div>
      </div>
      <div className="hidden lg:block" style={{ flex: "1", minWidth: "280px", maxWidth: "380px" }}>
        <AIChatPanel />
      </div>
    </div>
  );
}

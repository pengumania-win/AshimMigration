import React from "react";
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
  Zap
} from "lucide-react";
import { kpiData, forecastTrend, mockDeals } from "@/lib/mockData";
import { Link } from "wouter";

export default function Dashboard() {
  const atRiskDeals = mockDeals
    .filter(d => d.riskScore > 60 && d.stage !== "Closed Won" && d.stage !== "Closed Lost")
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 5);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency: 'USD',
      maximumFractionDigits: 0 
    }).format(val);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Executive Overview</h1>
          <p className="text-muted-foreground">Q1 2026 Forecast Performance</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="hidden sm:flex">
             Last 30 Days
          </Button>
          <Button>
            Run Sync
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-primary shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Forecast (Closed + Commit)</CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(kpiData.closedWon + kpiData.commit)}</div>
            <div className="text-xs text-muted-foreground mt-1 flex items-center">
              <span className="text-emerald-600 flex items-center font-medium">
                <ArrowUpRight className="mr-1 h-3 w-3" />
                +12%
              </span>
              <span className="ml-1">from last week</span>
            </div>
            <Progress value={((kpiData.closedWon + kpiData.commit) / kpiData.quota) * 100} className="h-1 mt-3" />
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-500 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Closed Won</CardTitle>
            <Briefcase className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(kpiData.closedWon)}</div>
             <div className="text-xs text-muted-foreground mt-1 flex items-center">
              <span className="text-emerald-600 flex items-center font-medium">
                <ArrowUpRight className="mr-1 h-3 w-3" />
                +4%
              </span>
              <span className="ml-1">from last week</span>
            </div>
             <div className="mt-3 text-xs font-medium text-muted-foreground">
              {Math.round((kpiData.closedWon / kpiData.quota) * 100)}% of Quota
             </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500 shadow-sm hover:shadow-md transition-shadow">
           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Gap to Quota</CardTitle>
            <Target className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(kpiData.gap)}</div>
            <div className="text-xs text-muted-foreground mt-1 flex items-center">
               Needs {formatCurrency(kpiData.gap / 45)} / day to hit
            </div>
             <div className="mt-3 text-xs font-medium text-amber-600">
               Coverage: {(kpiData.pipeline / kpiData.gap).toFixed(1)}x
             </div>
          </CardContent>
        </Card>

         <Card className="border-l-4 border-l-indigo-500 shadow-sm hover:shadow-md transition-shadow bg-indigo-50/50 dark:bg-indigo-950/10">
           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-indigo-700 dark:text-indigo-300">AI Prediction</CardTitle>
            <Zap className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-indigo-900 dark:text-indigo-100">{formatCurrency(kpiData.prediction)}</div>
            <div className="text-xs text-indigo-600/80 dark:text-indigo-300 mt-1 flex items-center">
               Based on historical win rates
            </div>
             <div className="mt-3 text-xs font-medium text-indigo-700 dark:text-indigo-300">
               End of Quarter Landing
             </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Chart Section */}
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
                  <Bar dataKey="commit" stackId="a" name="Commit" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Area type="monotone" dataKey="bestCase" name="Best Case" stroke="hsl(var(--chart-4))" fill="none" strokeDasharray="5 5" />
                  <Line type="monotone" dataKey="quota" name="Quota" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Risk Analysis Card */}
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
                  {atRiskDeals.map((deal) => (
                    <TableRow key={deal.id} className="group cursor-pointer hover:bg-muted/50">
                      <TableCell className="font-medium">
                        <Link href={`/app/deal/${deal.id}`}>
                           <div className="flex flex-col">
                             <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">{deal.account}</span>
                             <span className="text-xs text-muted-foreground truncate max-w-[120px]">{deal.name}</span>
                           </div>
                        </Link>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {formatCurrency(deal.amount)}
                      </TableCell>
                      <TableCell className="text-right">
                         <Badge variant={deal.riskScore > 80 ? "destructive" : "secondary"} className="font-mono">
                           {deal.riskScore}
                         </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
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

       {/* Pipeline Coverage Section */}
      <div className="grid gap-4 md:grid-cols-3">
         {[
           { label: "Pipeline Coverage", value: "3.2x", desc: "Healthy (>3.0x)", status: "good" },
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
  );
}
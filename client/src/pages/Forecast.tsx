import React, { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { 
  ChevronRight, 
  ChevronDown, 
  Users, 
  Download,
  Save,
  RotateCcw,
  Loader2
} from "lucide-react";

const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('en-US', { 
    style: 'currency', 
    currency: 'USD',
    maximumFractionDigits: 0 
  }).format(val);
};

function buildTree(items: any[]): any[] {
  const map: Record<string, any> = {};
  items.forEach(item => { map[item.territoryId] = { ...item, children: [] }; });
  const roots: any[] = [];
  items.forEach(item => {
    if (item.parentTerritoryId && map[item.parentTerritoryId]) {
      map[item.parentTerritoryId].children.push(map[item.territoryId]);
    } else {
      roots.push(map[item.territoryId]);
    }
  });
  return roots;
}

interface ForecastRowProps {
  item: any;
  level?: number;
  manualForecasts: Record<string, number>;
  onManualForecastChange: (id: string, value: number) => void;
  onBlurSave: (id: string) => void;
}

const ForecastRow = ({ item, level = 0, manualForecasts, onManualForecastChange, onBlurSave }: ForecastRowProps) => {
  const [isOpen, setIsOpen] = useState(level < 1);
  const hasChildren = item.children && item.children.length > 0;
  const paddingLeft = `${level * 1.5}rem`;

  const manualValue = manualForecasts[item.territoryId] ?? item.commit;
  const variance = manualValue - item.commit;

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
        <TableCell className="text-right text-muted-foreground">{formatCurrency(item.commit)}</TableCell>
        
        <TableCell className="text-right p-2">
           <Input 
             className="h-8 w-28 ml-auto text-right font-medium"
             data-testid={`input-forecast-${item.territoryId}`}
             value={manualValue}
             onChange={(e) => {
                const val = parseFloat(e.target.value.replace(/[^0-9.-]+/g,""));
                if (!isNaN(val)) {
                  onManualForecastChange(item.territoryId, val);
                }
             }}
             onBlur={() => onBlurSave(item.territoryId)}
           />
        </TableCell>

        <TableCell className={`text-right font-medium ${variance >= 0 ? "text-emerald-600" : "text-destructive"}`}>
           {variance > 0 ? "+" : ""}{formatCurrency(variance)}
        </TableCell>

        <TableCell className="text-right">{formatCurrency(item.bestCase)}</TableCell>
        <TableCell className="text-right text-muted-foreground">{formatCurrency(item.pipeline)}</TableCell>
        <TableCell className="text-right">
          <Badge variant={item.coverage >= 3.0 ? "outline" : "destructive"} className={item.coverage >= 3.0 ? "text-emerald-600 border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20" : ""}>
            {item.coverage.toFixed(1)}x
          </Badge>
        </TableCell>
        <TableCell className="text-right w-[100px]">
          <Progress value={(manualValue / item.quota) * 100} className="h-2" />
        </TableCell>
      </TableRow>
      
      {hasChildren && isOpen && item.children.map((child: any) => (
        <ForecastRow 
           key={child.territoryId} 
           item={child} 
           level={level + 1} 
           manualForecasts={manualForecasts}
           onManualForecastChange={onManualForecastChange}
           onBlurSave={onBlurSave}
        />
      ))}
    </>
  );
};

export default function Forecast() {
  const queryClient = useQueryClient();

  const { data: flatTerritories = [], isLoading: territoriesLoading } = useQuery<any[]>({
    queryKey: ["/api/forecast/territories"],
  });

  const { data: forecastEntriesData = [], isLoading: entriesLoading } = useQuery<any[]>({
    queryKey: ["/api/forecast/entries"],
  });

  const forecastData = buildTree(flatTerritories);

  const serverForecasts: Record<string, number> = {};
  forecastEntriesData.forEach((e: any) => {
    serverForecasts[e.territoryId] = e.manualForecast;
  });

  const [manualForecasts, setManualForecasts] = useState<Record<string, number>>({});

  useEffect(() => {
    if (forecastEntriesData.length > 0) {
      const forecasts: Record<string, number> = {};
      forecastEntriesData.forEach((e: any) => {
        forecasts[e.territoryId] = e.manualForecast;
      });
      setManualForecasts(forecasts);
    }
  }, [forecastEntriesData]);

  const saveForecast = useMutation({
    mutationFn: (data: { territoryId: string; manualForecast: number }) =>
      apiRequest("POST", "/api/forecast/entries", { ...data, quarter: "Q1-2026" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/forecast/entries"] }),
  });

  const handleManualForecastChange = (id: string, value: number) => {
    setManualForecasts(prev => ({
      ...prev,
      [id]: value
    }));
  };

  const handleBlurSave = useCallback((territoryId: string) => {
    const value = manualForecasts[territoryId];
    if (value !== undefined && value !== serverForecasts[territoryId]) {
      saveForecast.mutate({ territoryId, manualForecast: value });
    }
  }, [manualForecasts, serverForecasts, saveForecast]);

  const handleSubmitAll = () => {
    Object.entries(manualForecasts).forEach(([territoryId, manualForecast]) => {
      if (manualForecast !== serverForecasts[territoryId]) {
        saveForecast.mutate({ territoryId, manualForecast });
      }
    });
  };

  const handleReset = () => {
    const forecasts: Record<string, number> = {};
    forecastEntriesData.forEach((e: any) => {
      forecasts[e.territoryId] = e.manualForecast;
    });
    setManualForecasts(forecasts);
  };

  const isLoading = territoriesLoading || entriesLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-forecast">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Forecast Rollup</h1>
          <p className="text-muted-foreground">Weekly commit view by territory</p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline" onClick={handleReset} data-testid="button-reset">
             <RotateCcw className="mr-2 h-4 w-4" />
             Reset
           </Button>
           <Button variant="outline" data-testid="button-export">
             <Download className="mr-2 h-4 w-4" />
             Export
           </Button>
           <Button onClick={handleSubmitAll} disabled={saveForecast.isPending} data-testid="button-submit-forecast">
             {saveForecast.isPending ? (
               <Loader2 className="mr-2 h-4 w-4 animate-spin" />
             ) : (
               <Save className="mr-2 h-4 w-4" />
             )}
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
              <TableHead className="text-right">Calc. Commit</TableHead>
              <TableHead className="text-right font-bold text-primary w-[140px]">My Call</TableHead>
              <TableHead className="text-right">Variance</TableHead>
              <TableHead className="text-right">Best Case</TableHead>
              <TableHead className="text-right">Pipeline</TableHead>
              <TableHead className="text-right">Coverage</TableHead>
              <TableHead className="text-right">% to Goal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {forecastData.map((item) => (
              <ForecastRow 
                key={item.territoryId} 
                item={item} 
                manualForecasts={manualForecasts}
                onManualForecastChange={handleManualForecastChange}
                onBlurSave={handleBlurSave}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
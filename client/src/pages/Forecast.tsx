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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  ChevronRight, 
  ChevronDown, 
  Users, 
  Download,
  Save,
  RotateCcw,
  Loader2,
  User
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
  const isLeaf = !hasChildren;

  const manualValue = manualForecasts[item.territoryId] ?? item.mathForecast;
  const variance = manualValue - item.mathForecast;

  return (
    <>
      <TableRow 
        className={`group ${level === 0 ? "bg-muted/10 font-semibold border-t-2 border-border" : ""}`}
        data-testid={`row-territory-${item.territoryId}`}
      >
        <TableCell className="w-[220px]">
          <div style={{ paddingLeft }} className="flex items-center gap-2">
            {hasChildren ? (
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6 p-0" 
                onClick={() => setIsOpen(!isOpen)}
                data-testid={`button-expand-${item.territoryId}`}
              >
                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </Button>
            ) : (
              <div className="w-6" />
            )}
            <div className="flex items-center gap-2">
              {isLeaf ? (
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

        <TableCell className="text-right text-sm text-muted-foreground" data-testid={`text-owner-${item.territoryId}`}>
          {item.ownerName || ""}
        </TableCell>

        <TableCell className="text-right font-medium" data-testid={`text-quota-${item.territoryId}`}>
          {formatCurrency(item.quota)}
        </TableCell>

        <TableCell className="text-right font-medium text-emerald-600" data-testid={`text-closedwon-${item.territoryId}`}>
          {formatCurrency(item.closedWon)}
        </TableCell>

        <TableCell className="text-right" data-testid={`text-committed-${item.territoryId}`}>
          {formatCurrency(item.committed)}
        </TableCell>

        <TableCell className="text-right" data-testid={`text-probable-${item.territoryId}`}>
          {formatCurrency(item.probable)}
        </TableCell>

        <TableCell className="text-right" data-testid={`text-upside-${item.territoryId}`}>
          {formatCurrency(item.upside)}
        </TableCell>

        <TableCell className="text-right font-semibold" data-testid={`text-pipeline-${item.territoryId}`}>
          {formatCurrency(item.totalPipeline)}
        </TableCell>

        <TableCell className="text-right font-bold text-primary" data-testid={`text-forecast-${item.territoryId}`}>
          {formatCurrency(item.mathForecast)}
        </TableCell>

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

        <TableCell className={`text-right font-medium ${variance >= 0 ? "text-emerald-600" : "text-destructive"}`} data-testid={`text-variance-${item.territoryId}`}>
          {variance > 0 ? "+" : ""}{formatCurrency(variance)}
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
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground" data-testid="text-forecast-title">Forecast Rollup</h1>
          <p className="text-muted-foreground">Territory view with pipeline breakdown &middot; Math Forecast = Closed Won + Commit + Best Case</p>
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

      <div className="rounded-md border border-border bg-card shadow-sm overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50 text-xs uppercase tracking-wider">
              <TableHead className="w-[220px]">Territory</TableHead>
              <TableHead className="text-right">Manager</TableHead>
              <TableHead className="text-right">Quota</TableHead>
              <TableHead className="text-right text-emerald-700">Closed Won</TableHead>
              <TableHead className="text-right">Commit</TableHead>
              <TableHead className="text-right">Best Case</TableHead>
              <TableHead className="text-right">Pipeline</TableHead>
              <TableHead className="text-right font-semibold">Total Pipeline</TableHead>
              <TableHead className="text-right font-bold text-primary">Math Forecast</TableHead>
              <TableHead className="text-right text-primary w-[140px]">My Call</TableHead>
              <TableHead className="text-right">Variance</TableHead>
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

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Loader2,
  ClipboardList,
  UserCheck,
  Users,
  Briefcase,
  Wrench,
  Megaphone,
  Crown,
  Shield,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Search,
  ExternalLink,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface AssignmentEntry {
  id: number;
  accountKey: string;
  accountName: string;
  functionType: string;
  action: string;
  assignedPersonName: string;
  assignedPersonEmail: string | null;
  notes: string | null;
  quarter: string | null;
}

interface NlpResult {
  summary: string;
  themes: { name: string; description: string; accountCount: number }[];
  priorities: { area: string; urgency: string; description: string }[];
  gaps: { description: string; affectedAccounts: string[] }[];
}

const FUNCTION_TYPES = [
  { key: "cs", label: "CS", icon: UserCheck, color: "text-blue-600", bg: "bg-blue-50" },
  { key: "tam", label: "TAM", icon: Users, color: "text-purple-600", bg: "bg-purple-50" },
  { key: "product", label: "Product", icon: Briefcase, color: "text-green-600", bg: "bg-green-50" },
  { key: "services", label: "Services", icon: Wrench, color: "text-orange-600", bg: "bg-orange-50" },
  { key: "marketing", label: "Marketing", icon: Megaphone, color: "text-pink-600", bg: "bg-pink-50" },
  { key: "exec1", label: "Exec 1", icon: Crown, color: "text-indigo-600", bg: "bg-indigo-50" },
  { key: "exec2", label: "Exec 2", icon: Shield, color: "text-slate-600", bg: "bg-slate-50" },
];

export default function MyActions() {
  const [, navigate] = useLocation();
  const [filterFunction, setFilterFunction] = useState<string>("all");
  const [filterPerson, setFilterPerson] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [nlpResult, setNlpResult] = useState<NlpResult | null>(null);
  const [nlpLoading, setNlpLoading] = useState(false);
  const [expandedThemes, setExpandedThemes] = useState(false);

  const { data: assignments, isLoading } = useQuery<AssignmentEntry[]>({
    queryKey: ["/api/account-assignments/my-actions"],
  });

  const withActions = useMemo(() => {
    return (assignments || []).filter(a => a.action && a.action !== "" && a.action !== "No Action");
  }, [assignments]);

  const uniquePersons = useMemo(() => {
    const persons = new Map<string, string>();
    withActions.forEach(a => {
      if (a.assignedPersonName) {
        persons.set(a.assignedPersonName.toLowerCase(), a.assignedPersonName);
      }
    });
    return Array.from(persons.values()).sort();
  }, [withActions]);

  const filtered = useMemo(() => {
    let result = withActions;
    if (filterFunction !== "all") {
      result = result.filter(a => a.functionType === filterFunction);
    }
    if (filterPerson !== "all") {
      result = result.filter(a => a.assignedPersonName?.toLowerCase() === filterPerson.toLowerCase());
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(a =>
        a.accountName?.toLowerCase().includes(q) ||
        a.assignedPersonName?.toLowerCase().includes(q) ||
        a.action?.toLowerCase().includes(q) ||
        a.notes?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [withActions, filterFunction, filterPerson, searchQuery]);

  const functionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    withActions.forEach(a => {
      counts[a.functionType] = (counts[a.functionType] || 0) + 1;
    });
    return counts;
  }, [withActions]);

  const totalActions = withActions.length;

  const runNlpSummary = async () => {
    setNlpLoading(true);
    try {
      const res = await apiRequest("POST", "/api/account-assignments/summarize", {
        functionType: filterFunction === "all" ? null : filterFunction,
      });
      const data = await res.json();
      setNlpResult(data);
      setExpandedThemes(true);
    } catch (err) {
      console.error("NLP error:", err);
    } finally {
      setNlpLoading(false);
    }
  };

  const getFnConfig = (key: string) => FUNCTION_TYPES.find(f => f.key === key) || FUNCTION_TYPES[0];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2" data-testid="text-my-actions-title">
            <ClipboardList className="h-7 w-7 text-primary" />
            My Actions
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            All functional owner assignments and actions across accounts
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search accounts, people..."
              className="h-9 w-[200px] pl-8 text-sm"
              data-testid="input-search-actions"
            />
          </div>
          <Select value={filterFunction} onValueChange={setFilterFunction}>
            <SelectTrigger className="w-[170px] h-9" data-testid="select-function-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Functions ({totalActions})</SelectItem>
              {FUNCTION_TYPES.map(fn => (
                <SelectItem key={fn.key} value={fn.key}>
                  <span className="flex items-center gap-2">
                    <fn.icon className={`h-3.5 w-3.5 ${fn.color}`} />
                    {fn.label}
                    {functionCounts[fn.key] ? ` (${functionCounts[fn.key]})` : ""}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterPerson} onValueChange={setFilterPerson}>
            <SelectTrigger className="w-[180px] h-9" data-testid="select-person-filter">
              <SelectValue placeholder="Filter by person" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All People</SelectItem>
              {uniquePersons.map(p => (
                <SelectItem key={p} value={p.toLowerCase()}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={runNlpSummary}
            disabled={nlpLoading || filtered.length === 0}
            data-testid="btn-nlp-summarize"
          >
            {nlpLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            AI Summary
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        {FUNCTION_TYPES.map(fn => {
          const count = functionCounts[fn.key] || 0;
          const Icon = fn.icon;
          const isActive = filterFunction === fn.key;
          return (
            <Card
              key={fn.key}
              className={`cursor-pointer transition-all hover:shadow-sm ${isActive ? "ring-2 ring-primary shadow-sm" : "hover:border-primary/30"}`}
              onClick={() => setFilterFunction(isActive ? "all" : fn.key)}
              data-testid={`card-fn-${fn.key}`}
            >
              <CardContent className="pt-3 pb-3 px-3">
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-md ${fn.bg}`}>
                    <Icon className={`h-3.5 w-3.5 ${fn.color}`} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold">{fn.label}</p>
                    <p className="text-lg font-bold tabular-nums">{count}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {nlpResult && (
        <Card className="border-primary/20 bg-primary/[0.02]" data-testid="card-nlp-result">
          <CardHeader className="pb-3 cursor-pointer" onClick={() => setExpandedThemes(!expandedThemes)}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <CardTitle className="text-base">AI Analysis</CardTitle>
              </div>
              {expandedThemes ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </div>
            <CardDescription className="text-sm">{nlpResult.summary}</CardDescription>
          </CardHeader>
          {expandedThemes && (
            <CardContent className="pt-0 space-y-4">
              {nlpResult.themes?.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Key Themes</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {nlpResult.themes.map((t, i) => (
                      <div key={i} className="border rounded-md p-2.5 bg-background">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium">{t.name}</span>
                          <Badge variant="secondary" className="text-[10px]">{t.accountCount} accounts</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{t.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {nlpResult.priorities?.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Priorities</h4>
                  <div className="space-y-1.5">
                    {nlpResult.priorities.map((p, i) => (
                      <div key={i} className="flex items-start gap-2 text-sm">
                        <Badge variant={p.urgency === "high" ? "destructive" : p.urgency === "medium" ? "default" : "secondary"} className="text-[10px] mt-0.5">
                          {p.urgency}
                        </Badge>
                        <div>
                          <span className="font-medium">{p.area}</span>
                          <span className="text-muted-foreground ml-1">— {p.description}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {nlpResult.gaps?.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Gaps Identified</h4>
                  <div className="space-y-1.5">
                    {nlpResult.gaps.map((g, i) => (
                      <div key={i} className="text-sm border-l-2 border-amber-400 pl-2">
                        <p>{g.description}</p>
                        {g.affectedAccounts?.length > 0 && (
                          <p className="text-xs text-muted-foreground mt-0.5">Affects: {g.affectedAccounts.join(", ")}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          )}
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Actions & Assignments</CardTitle>
          <CardDescription>
            {filtered.length === 0
              ? "No actions found."
              : `${filtered.length} action${filtered.length > 1 ? "s" : ""} across ${new Set(filtered.map(a => a.accountKey)).size} account${new Set(filtered.map(a => a.accountKey)).size > 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ClipboardList className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">No Actions Yet</p>
              <p className="text-sm">Assign functional owners via Account Management to see them here.</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[200px]">Account</TableHead>
                    <TableHead className="w-[100px]">Function</TableHead>
                    <TableHead className="w-[140px]">Action</TableHead>
                    <TableHead className="w-[160px]">Assigned To</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((entry) => {
                    const fnConfig = getFnConfig(entry.functionType);
                    const Icon = fnConfig.icon;
                    return (
                      <TableRow key={entry.id} data-testid={`row-action-${entry.id}`}>
                        <TableCell className="font-medium">{entry.accountName}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <div className={`p-1 rounded ${fnConfig.bg}`}>
                              <Icon className={`h-3 w-3 ${fnConfig.color}`} />
                            </div>
                            <span className="text-xs font-medium">{fnConfig.label}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{entry.action}</Badge>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="text-sm font-medium">{entry.assignedPersonName || "—"}</p>
                            {entry.assignedPersonEmail && (
                              <p className="text-xs text-muted-foreground">{entry.assignedPersonEmail}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground max-w-[300px] truncate">
                          {entry.notes || "—"}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            onClick={() => navigate(`/app/account?key=${encodeURIComponent(entry.accountKey)}`)}
                            data-testid={`btn-goto-account-${entry.id}`}
                          >
                            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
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

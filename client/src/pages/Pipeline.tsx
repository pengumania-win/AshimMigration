import React, { useState } from "react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  DropdownMenu, 
  DropdownMenuCheckboxItem, 
  DropdownMenuContent, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Link } from "wouter";
import { 
  Search, 
  Filter, 
  ArrowUpDown, 
  ChevronDown, 
  MoreHorizontal,
  AlertTriangle,
  Calendar,
  DollarSign
} from "lucide-react";

export default function Pipeline() {
  const [searchTerm, setSearchTerm] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [riskFilter, setRiskFilter] = useState<string>("all");

  const { data: deals = [], isLoading } = useQuery<any[]>({ queryKey: ["/api/opportunities"] });

  const filteredDeals = deals.filter(deal => {
    const matchesSearch = deal.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          deal.accountName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          deal.ownerName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStage = stageFilter === "all" || deal.stage === stageFilter;
    const matchesRisk = riskFilter === "all" || 
                        (riskFilter === "high" && deal.riskScore >= 60) ||
                        (riskFilter === "medium" && deal.riskScore >= 30 && deal.riskScore < 60) ||
                        (riskFilter === "low" && deal.riskScore < 30);
    
    return matchesSearch && matchesStage && matchesRisk;
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency: 'USD',
      maximumFractionDigits: 0 
    }).format(val);
  };

  const getRiskBadgeVariant = (score: number) => {
    if (score >= 60) return "destructive";
    if (score >= 30) return "warning";
    return "secondary";
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading pipeline...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Pipeline Inspection</h1>
          <p className="text-muted-foreground">Manage and review all open opportunities</p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline">
             Export CSV
           </Button>
           <Button>
             Add Deal
           </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col md:flex-row gap-4 p-4 bg-card border border-border rounded-lg shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search deals, accounts, or owners..."
            className="pl-9 bg-background"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="w-[180px] bg-background">
              <SelectValue placeholder="Stage" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stages</SelectItem>
              <SelectItem value="Discovery">Discovery</SelectItem>
              <SelectItem value="Qualification">Qualification</SelectItem>
              <SelectItem value="Proposal">Proposal</SelectItem>
              <SelectItem value="Negotiation">Negotiation</SelectItem>
              <SelectItem value="Closed Won">Closed Won</SelectItem>
            </SelectContent>
          </Select>

          <Select value={riskFilter} onValueChange={setRiskFilter}>
            <SelectTrigger className="w-[180px] bg-background">
              <SelectValue placeholder="Risk Level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Risks</SelectItem>
              <SelectItem value="high">High Risk (60+)</SelectItem>
              <SelectItem value="medium">Medium Risk (30-59)</SelectItem>
              <SelectItem value="low">Low Risk (&lt;30)</SelectItem>
            </SelectContent>
          </Select>
          
          <Button variant="outline" size="icon">
            <Filter className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-md border border-border bg-card shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-[300px]">Deal Name</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead className="text-right">
                <Button variant="ghost" size="sm" className="-ml-3 h-8 data-[state=open]:bg-accent">
                  Amount <ArrowUpDown className="ml-2 h-3 w-3" />
                </Button>
              </TableHead>
              <TableHead>Close Date</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead className="text-center">Risk Score</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDeals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center">
                  No deals found matching your filters.
                </TableCell>
              </TableRow>
            ) : (
              filteredDeals.map((deal) => (
                <TableRow key={deal.id} className="group hover:bg-muted/30 transition-colors">
                  <TableCell className="font-medium">
                    <Link href={`/app/deal/${deal.id}`} className="block">
                      <div className="flex flex-col">
                        <span className="text-foreground font-semibold group-hover:text-primary transition-colors">{deal.accountName}</span>
                        <span className="text-xs text-muted-foreground truncate max-w-[200px]">{deal.name}</span>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-normal bg-background/50">
                      {deal.stage}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatCurrency(deal.amount)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Calendar className="mr-2 h-3 w-3" />
                      {format(new Date(deal.closeDate), "MMM d, yyyy")}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                       <div className="size-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                          {deal.ownerName.split(' ').map((n: string) => n[0]).join('')}
                       </div>
                       <span className="text-sm">{deal.ownerName}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                     <div className="flex items-center justify-center gap-2">
                        {deal.riskScore > 60 && <AlertTriangle className="h-4 w-4 text-destructive animate-pulse" />}
                        <Badge 
                          variant={deal.riskScore > 60 ? "destructive" : "secondary"} 
                          className={deal.riskScore > 60 ? "" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"}
                        >
                          {deal.riskScore}
                        </Badge>
                     </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuCheckboxItem>View Details</DropdownMenuCheckboxItem>
                        <DropdownMenuCheckboxItem>Edit Deal</DropdownMenuCheckboxItem>
                        <DropdownMenuCheckboxItem className="text-destructive">Mark as Lost</DropdownMenuCheckboxItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      
      <div className="flex items-center justify-end space-x-2 py-4">
        <Button variant="outline" size="sm" disabled>
          Previous
        </Button>
        <Button variant="outline" size="sm">
          Next
        </Button>
      </div>
    </div>
  );
}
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
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [riskFilter, setRiskFilter] = useState<string>("all");

  const { data: deals = [], isLoading } = useQuery<any[]>({ queryKey: ["/api/opportunities"] });

  const filteredDeals = deals.filter(deal => {
    const matchesSearch = deal.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          deal.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          deal.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          deal.opportunityId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || deal.status === statusFilter;
    const matchesTag = tagFilter === "all" || deal.forecastTag === tagFilter;
    const matchesRisk = riskFilter === "all" || 
                        (riskFilter === "high" && deal.riskScore >= 60) ||
                        (riskFilter === "medium" && deal.riskScore >= 30 && deal.riskScore < 60) ||
                        (riskFilter === "low" && deal.riskScore < 30);
    
    return matchesSearch && matchesStatus && matchesTag && matchesRisk;
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency: 'USD',
      maximumFractionDigits: 0 
    }).format(val);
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
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground" data-testid="text-pipeline-title">Pipeline Inspection</h1>
          <p className="text-muted-foreground">Manage and review all opportunities</p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline" data-testid="button-export-csv">
             Export CSV
           </Button>
           <Button data-testid="button-add-deal">
             Add Deal
           </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 p-4 bg-card border border-border rounded-lg shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search deals, customers, or owners..."
            className="pl-9 bg-background"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            data-testid="input-search-pipeline"
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px] bg-background" data-testid="select-status-filter">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>

          <Select value={tagFilter} onValueChange={setTagFilter}>
            <SelectTrigger className="w-[160px] bg-background" data-testid="select-tag-filter">
              <SelectValue placeholder="Forecast Tag" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Tags</SelectItem>
              <SelectItem value="committed">Committed</SelectItem>
              <SelectItem value="probable">Probable</SelectItem>
              <SelectItem value="upside">Upside</SelectItem>
            </SelectContent>
          </Select>

          <Select value={riskFilter} onValueChange={setRiskFilter}>
            <SelectTrigger className="w-[180px] bg-background" data-testid="select-risk-filter">
              <SelectValue placeholder="Risk Level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Risks</SelectItem>
              <SelectItem value="high">High Risk (60+)</SelectItem>
              <SelectItem value="medium">Medium Risk (30-59)</SelectItem>
              <SelectItem value="low">Low Risk (&lt;30)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-md border border-border bg-card shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-[100px]">Opp ID</TableHead>
              <TableHead className="w-[250px]">Opportunity</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tag</TableHead>
              <TableHead className="text-right">iARR</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead className="text-center">Risk</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDeals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-24 text-center">
                  No deals found matching your filters.
                </TableCell>
              </TableRow>
            ) : (
              filteredDeals.map((deal) => (
                <TableRow key={deal.id} className="group hover:bg-muted/30 transition-colors" data-testid={`row-deal-${deal.id}`}>
                  <TableCell className="text-xs font-mono text-muted-foreground" data-testid={`text-oppid-${deal.id}`}>
                    {deal.opportunityId}
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link href={`/app/deal/${deal.id}`} className="block">
                      <span className="text-foreground font-semibold group-hover:text-primary transition-colors" data-testid={`text-name-${deal.id}`}>{deal.name}</span>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium" data-testid={`text-customer-${deal.id}`}>{deal.customerName}</span>
                      <span className="text-xs text-muted-foreground">{deal.customerNumber}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge 
                      variant={deal.status === "closed" ? "default" : "outline"} 
                      className={deal.status === "closed" ? "bg-emerald-100 text-emerald-800 border-emerald-200" : ""}
                      data-testid={`badge-status-${deal.id}`}
                    >
                      {deal.status === "closed" ? "Closed Won" : "Open"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge 
                      variant="outline" 
                      className={
                        deal.forecastTag === "committed" ? "bg-blue-50 text-blue-700 border-blue-200" :
                        deal.forecastTag === "probable" ? "bg-amber-50 text-amber-700 border-amber-200" :
                        "bg-slate-50 text-slate-600 border-slate-200"
                      }
                      data-testid={`badge-tag-${deal.id}`}
                    >
                      {deal.forecastTag}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm" data-testid={`text-iarr-${deal.id}`}>
                    {formatCurrency(deal.iArr)}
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
                          data-testid={`badge-risk-${deal.id}`}
                        >
                          {deal.riskScore}
                        </Badge>
                     </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0" data-testid={`button-actions-${deal.id}`}>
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

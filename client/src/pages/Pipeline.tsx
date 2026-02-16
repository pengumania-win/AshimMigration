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
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Search } from "lucide-react";

const formatCurrency = (val: number | null | undefined) => {
  if (val == null) return "—";
  if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
  return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
};

const formatDate = (val: string | null | undefined) => {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return val;
  }
};

export default function Pipeline() {
  const [searchTerm, setSearchTerm] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const { data: deals = [], isLoading } = useQuery<any[]>({ queryKey: ["/api/opportunities"] });

  const filteredDeals = deals.filter(deal => {
    const search = searchTerm.toLowerCase();
    const matchesSearch = !search ||
      (deal.name || "").toLowerCase().includes(search) || 
      (deal.accountName || "").toLowerCase().includes(search) ||
      (deal.opportunityId || "").toLowerCase().includes(search) ||
      (deal.accountIdLong || "").toLowerCase().includes(search) ||
      (deal.ultimateParentName || "").toLowerCase().includes(search) ||
      (deal.territoryRegion || "").toLowerCase().includes(search);
    const matchesStage = stageFilter === "all" || 
                         (stageFilter === "closed_won" && (deal.stage || "").startsWith("Closed Won")) ||
                         (stageFilter === "churn" && ((deal.stage || "") === "Closed Lost" || (deal.stage || "") === "Closed Merged")) ||
                         (stageFilter === "open" && !(deal.stage || "").startsWith("Closed"));
    const matchesCategory = categoryFilter === "all" || deal.forecastCategory === categoryFilter;
    
    return matchesSearch && matchesStage && matchesCategory;
  });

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
          <h1 className="text-2xl font-extrabold tracking-tight" data-testid="text-pipeline-title">Pipeline Inspection</h1>
          <p className="text-muted-foreground">Manage and review all opportunities</p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline" data-testid="button-export-csv">Export CSV</Button>
           <Button data-testid="button-add-deal">Add Deal</Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 p-4 bg-card border border-border rounded-lg shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search deals, accounts, parents, or territories..."
            className="pl-9 bg-background"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            data-testid="input-search-pipeline"
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="w-[150px] bg-background" data-testid="select-status-filter">
              <SelectValue placeholder="Stage" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stages</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="closed_won">Closed Won</SelectItem>
              <SelectItem value="churn">Churn</SelectItem>
            </SelectContent>
          </Select>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[160px] bg-background" data-testid="select-tag-filter">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="Commit">Commit</SelectItem>
              <SelectItem value="Best Case">Best Case</SelectItem>
              <SelectItem value="Pipeline">Pipeline</SelectItem>
              <SelectItem value="Closed">Closed</SelectItem>
              <SelectItem value="Omitted">Omitted</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="rounded-md border border-border bg-card shadow-sm overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="whitespace-nowrap min-w-[120px]">Opportunity ID</TableHead>
              <TableHead className="whitespace-nowrap min-w-[200px]">Name</TableHead>
              <TableHead className="whitespace-nowrap min-w-[120px]">Account ID Long</TableHead>
              <TableHead className="whitespace-nowrap min-w-[160px]">Account Name</TableHead>
              <TableHead className="whitespace-nowrap min-w-[140px]">Ultimate Parent ID</TableHead>
              <TableHead className="whitespace-nowrap min-w-[160px]">Ultimate Parent Name</TableHead>
              <TableHead className="whitespace-nowrap min-w-[120px]">Ultimate Geo</TableHead>
              <TableHead className="whitespace-nowrap min-w-[100px]">Area</TableHead>
              <TableHead className="whitespace-nowrap min-w-[100px]">Region</TableHead>
              <TableHead className="whitespace-nowrap min-w-[140px]">Stage</TableHead>
              <TableHead className="whitespace-nowrap min-w-[120px]">Forecast Category</TableHead>
              <TableHead className="whitespace-nowrap min-w-[100px]">Type</TableHead>
              <TableHead className="whitespace-nowrap min-w-[100px]">Deal Type</TableHead>
              <TableHead className="whitespace-nowrap min-w-[110px]">Deal Sub Type</TableHead>
              <TableHead className="whitespace-nowrap min-w-[100px] text-right">iARR</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">iARR Currency</TableHead>
              <TableHead className="whitespace-nowrap min-w-[100px] text-right">Billed ARR</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">Billed ARR Currency</TableHead>
              <TableHead className="whitespace-nowrap min-w-[110px] text-right">Total Amount</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">Total Amount Currency</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px] text-right">TCV</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">TCV Currency</TableHead>
              <TableHead className="whitespace-nowrap min-w-[120px] text-right">Period 1 Billing</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">Period 1 Currency</TableHead>
              <TableHead className="whitespace-nowrap min-w-[100px] text-right">Booked ARR</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">Booked ARR Currency</TableHead>
              <TableHead className="whitespace-nowrap min-w-[110px] text-right">ARR to Renew</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">ARR to Renew Currency</TableHead>
              <TableHead className="whitespace-nowrap min-w-[120px] text-right">Forecast Amount</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">Forecast Currency</TableHead>
              <TableHead className="whitespace-nowrap min-w-[110px]">Close Date</TableHead>
              <TableHead className="whitespace-nowrap min-w-[130px]">Renewal Expiry Date</TableHead>
              <TableHead className="whitespace-nowrap min-w-[80px]">Duration</TableHead>
              <TableHead className="whitespace-nowrap min-w-[130px]">Contract Start Date</TableHead>
              <TableHead className="whitespace-nowrap min-w-[130px]">Contract End Date</TableHead>
              <TableHead className="whitespace-nowrap min-w-[120px]">Reporting Date</TableHead>
              <TableHead className="whitespace-nowrap min-w-[110px]">Billing Cycle</TableHead>
              <TableHead className="whitespace-nowrap min-w-[130px]">Last Activity Date</TableHead>
              <TableHead className="whitespace-nowrap min-w-[200px]">Next Step</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredDeals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={39} className="h-24 text-center">
                  No deals found matching your filters.
                </TableCell>
              </TableRow>
            ) : (
              filteredDeals.map((deal) => (
                <TableRow key={deal.id} className="group hover:bg-muted/30 transition-colors" data-testid={`row-deal-${deal.id}`}>
                  <TableCell className="text-xs font-mono text-muted-foreground whitespace-nowrap" data-testid={`text-oppid-${deal.id}`}>
                    {deal.opportunityId}
                  </TableCell>
                  <TableCell className="font-medium whitespace-nowrap">
                    <Link href={`/app/deal/${deal.id}`}>
                      <span className="text-foreground font-semibold group-hover:text-primary transition-colors cursor-pointer" data-testid={`text-name-${deal.id}`}>{deal.name}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-accountid-${deal.id}`}>
                    {deal.accountIdLong || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-accountname-${deal.id}`}>
                    {deal.accountName || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-parentid-${deal.id}`}>
                    {deal.ultimateParentIdLong || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-parentname-${deal.id}`}>
                    {deal.ultimateParentName || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-geo-${deal.id}`}>
                    {deal.territoryUltimateGeo || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-area-${deal.id}`}>
                    {deal.territoryArea || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-region-${deal.id}`}>
                    {deal.territoryRegion || "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge 
                      variant={(deal.stage || "").startsWith("Closed Won") ? "default" : (deal.stage === "Closed Lost" || deal.stage === "Closed Merged") ? "destructive" : "outline"} 
                      className={(deal.stage || "").startsWith("Closed Won") ? "bg-emerald-100 text-emerald-800 border-emerald-200" : ""}
                      data-testid={`badge-stage-${deal.id}`}
                    >
                      {deal.stage || "—"}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge 
                      variant="outline" 
                      className={
                        deal.forecastCategory === "Commit" ? "bg-blue-50 text-blue-700 border-blue-200" :
                        deal.forecastCategory === "Best Case" ? "bg-amber-50 text-amber-700 border-amber-200" :
                        deal.forecastCategory === "Pipeline" ? "bg-slate-50 text-slate-600 border-slate-200" :
                        deal.forecastCategory === "Closed" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                        "bg-gray-50 text-gray-500 border-gray-200"
                      }
                      data-testid={`badge-category-${deal.id}`}
                    >
                      {deal.forecastCategory || "—"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-type-${deal.id}`}>
                    {deal.type || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-dealtype-${deal.id}`}>
                    {deal.dealType || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-dealsubtype-${deal.id}`}>
                    {deal.dealSubType || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm whitespace-nowrap" data-testid={`text-iarr-${deal.id}`}>
                    {formatCurrency(deal.iArr)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {deal.iArrCurrency || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm whitespace-nowrap" data-testid={`text-billedarr-${deal.id}`}>
                    {formatCurrency(deal.billedArr)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {deal.billedArrCurrency || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm whitespace-nowrap" data-testid={`text-totalamount-${deal.id}`}>
                    {formatCurrency(deal.totalAmount)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {deal.totalAmountCurrency || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm whitespace-nowrap" data-testid={`text-tcv-${deal.id}`}>
                    {formatCurrency(deal.tcv)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {deal.tcvCurrency || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm whitespace-nowrap" data-testid={`text-period1-${deal.id}`}>
                    {formatCurrency(deal.period1BillingAmount)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {deal.period1BillingCurrency || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm whitespace-nowrap" data-testid={`text-bookedarr-${deal.id}`}>
                    {formatCurrency(deal.bookedArr)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {deal.bookedArrCurrency || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm whitespace-nowrap" data-testid={`text-arrtorenew-${deal.id}`}>
                    {formatCurrency(deal.arrToRenew)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {deal.arrToRenewCurrency || "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm whitespace-nowrap" data-testid={`text-forecastamt-${deal.id}`}>
                    {formatCurrency(deal.forecastAmount)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap">
                    {deal.forecastAmountCurrency || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-closedate-${deal.id}`}>
                    {formatDate(deal.closeDate)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-renewalexpiry-${deal.id}`}>
                    {formatDate(deal.renewalExpiryDate)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-duration-${deal.id}`}>
                    {deal.duration != null ? deal.duration : "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-contractstart-${deal.id}`}>
                    {formatDate(deal.contractStartDate)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-contractend-${deal.id}`}>
                    {formatDate(deal.contractEndDate)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-reportingdate-${deal.id}`}>
                    {formatDate(deal.reportingDate)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-billingcycle-${deal.id}`}>
                    {deal.billingCycle || "—"}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap" data-testid={`text-lastactivity-${deal.id}`}>
                    {formatDate(deal.lastActivityDate)}
                  </TableCell>
                  <TableCell className="text-sm whitespace-nowrap max-w-[300px] truncate" data-testid={`text-nextstep-${deal.id}`}>
                    {deal.nextStep || "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      
      <div className="flex items-center justify-between py-4">
        <p className="text-sm text-muted-foreground">{filteredDeals.length} of {deals.length} opportunities</p>
      </div>
    </div>
  );
}

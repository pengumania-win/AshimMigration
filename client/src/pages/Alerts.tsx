import React, { useState } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  AlertTriangle, 
  Clock, 
  TrendingDown, 
  CalendarX,
  CheckCircle,
  Filter
} from "lucide-react";
import { mockDeals } from "@/lib/mockData";
import { format, subDays } from "date-fns";
import { Link } from "wouter";

type AlertType = {
  id: string;
  type: string;
  severity: string;
  title: string;
  description: string;
  dealId: string;
  date: Date;
  read: boolean;
};

// Generate alerts from mock deals
const generateAlerts = (): AlertType[] => {
  const alerts: AlertType[] = [];
  const riskyDeals = mockDeals.filter(d => d.riskScore > 50).slice(0, 8);

  riskyDeals.forEach((deal, i) => {
    if (i % 3 === 0) {
      alerts.push({
        id: `alert-${i}`,
        type: "stalled",
        severity: "high",
        title: "Deal Stalled",
        description: `No activity for 14 days on ${deal.name}`,
        dealId: deal.id,
        date: subDays(new Date(), i),
        read: false
      });
    } else if (i % 3 === 1) {
      alerts.push({
        id: `alert-${i}`,
        type: "pushed",
        severity: "medium",
        title: "Close Date Pushed",
        description: `${deal.name} pushed from March to April`,
        dealId: deal.id,
        date: subDays(new Date(), i),
        read: false
      });
    } else {
      alerts.push({
        id: `alert-${i}`,
        type: "risk_score",
        severity: "high",
        title: "Risk Score Spike",
        description: `Risk score increased by 20 points for ${deal.account}`,
        dealId: deal.id,
        date: subDays(new Date(), i),
        read: true
      });
    }
  });
  
  return alerts.sort((a, b) => b.date.getTime() - a.date.getTime());
};

const mockAlerts = generateAlerts();

export default function Alerts() {
  const [filter, setFilter] = useState("all");

  const filteredAlerts = filter === "all" 
    ? mockAlerts 
    : filter === "unread" 
      ? mockAlerts.filter(a => !a.read)
      : mockAlerts.filter(a => a.severity === filter);

  const getIcon = (type: string) => {
    switch(type) {
      case "stalled": return <Clock className="h-5 w-5 text-amber-500" />;
      case "pushed": return <CalendarX className="h-5 w-5 text-indigo-500" />;
      case "risk_score": return <TrendingDown className="h-5 w-5 text-destructive" />;
      default: return <AlertTriangle className="h-5 w-5 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Alerts & Signals</h1>
          <p className="text-muted-foreground">Critical updates requiring your attention</p>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline">
             Mark all read
           </Button>
        </div>
      </div>

      <div className="flex gap-2 items-center pb-4 border-b border-border">
         <Button 
            variant={filter === "all" ? "secondary" : "ghost"} 
            size="sm" 
            onClick={() => setFilter("all")}
            className="rounded-full"
         >
           All
         </Button>
         <Button 
            variant={filter === "unread" ? "secondary" : "ghost"} 
            size="sm" 
            onClick={() => setFilter("unread")}
            className="rounded-full"
         >
           Unread
         </Button>
         <Button 
            variant={filter === "high" ? "secondary" : "ghost"} 
            size="sm" 
            onClick={() => setFilter("high")}
            className="rounded-full"
         >
           High Priority
         </Button>
      </div>

      <div className="space-y-2">
        {filteredAlerts.length === 0 ? (
           <div className="text-center py-12 text-muted-foreground">
             No alerts found.
           </div>
        ) : (
          filteredAlerts.map((alert) => (
            <Card key={alert.id} className={`shadow-sm transition-all hover:shadow-md ${!alert.read ? "bg-muted/10 border-l-4 border-l-primary" : "opacity-80"}`}>
              <div className="flex items-start p-4 gap-4">
                <div className={`mt-1 size-10 rounded-full flex items-center justify-center bg-background border border-border shrink-0`}>
                   {getIcon(alert.type)}
                </div>
                <div className="flex-1 min-w-0">
                   <div className="flex items-center justify-between mb-1">
                      <h3 className={`text-sm font-semibold ${!alert.read ? "text-foreground" : "text-muted-foreground"}`}>
                        {alert.title}
                      </h3>
                      <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                        {format(alert.date, "MMM d, h:mm a")}
                      </span>
                   </div>
                   <p className="text-sm text-muted-foreground mb-2">
                     {alert.description}
                   </p>
                   <div className="flex items-center gap-2">
                      <Link href={`/app/deal/${alert.dealId}`}>
                        <Button variant="link" className="h-auto p-0 text-xs font-medium text-primary">
                          View Deal
                        </Button>
                      </Link>
                      {!alert.read && (
                        <Button variant="ghost" className="h-auto p-0 text-xs text-muted-foreground hover:text-foreground">
                          Mark as read
                        </Button>
                      )}
                   </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
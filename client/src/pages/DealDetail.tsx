import React, { useState } from "react";
import { useRoute } from "wouter";
import { mockDeals } from "@/lib/mockData";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  Calendar, 
  User, 
  Building2, 
  DollarSign, 
  AlertTriangle, 
  History, 
  CheckSquare, 
  MessageSquare, 
  ArrowLeft,
  Briefcase,
  MoreHorizontal
} from "lucide-react";
import { format, subDays } from "date-fns";
import { Link } from "wouter";

// Mock specific data for deal detail
const mockActivities = [
  { id: 1, type: "email", subject: "Follow up on proposal", date: subDays(new Date(), 2), user: "Sarah Jenkins" },
  { id: 2, type: "meeting", subject: "Product Demo with Engineering", date: subDays(new Date(), 5), user: "Sarah Jenkins" },
  { id: 3, type: "call", subject: "Discovery Call", date: subDays(new Date(), 12), user: "Sarah Jenkins" },
];

const mockHistory = [
  { id: 1, field: "Stage", oldValue: "Qualification", newValue: "Proposal", date: subDays(new Date(), 5), user: "Sarah Jenkins" },
  { id: 2, field: "Close Date", oldValue: "2026-03-15", newValue: "2026-04-01", date: subDays(new Date(), 8), user: "Sarah Jenkins" },
  { id: 3, field: "Amount", oldValue: "$45,000", newValue: "$52,000", date: subDays(new Date(), 10), user: "Sarah Jenkins" },
];

const mockChecklist = [
  { id: 1, text: "Confirm budget holder", completed: true },
  { id: 2, text: "Send technical requirements", completed: true },
  { id: 3, text: "Schedule legal review", completed: false },
  { id: 4, text: "Finalize pricing proposal", completed: false },
];

export default function DealDetail() {
  const [match, params] = useRoute("/app/deal/:id");
  const dealId = params?.id;
  const deal = mockDeals.find(d => d.id === dealId) || mockDeals[0]; // Fallback to first deal for demo if ID not found

  const [note, setNote] = useState("");
  const [checklist, setChecklist] = useState(mockChecklist);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency: 'USD',
      maximumFractionDigits: 0 
    }).format(val);
  };

  const toggleChecklist = (id: number) => {
    setChecklist(checklist.map(item => 
      item.id === id ? { ...item, completed: !item.completed } : item
    ));
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link href="/app/pipeline">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <Building2 className="h-3 w-3" />
            {deal.account}
          </div>
          <h1 className="text-2xl font-bold font-heading tracking-tight">{deal.name}</h1>
        </div>
        <div className="flex items-center gap-2">
           <Button variant="outline">Log Activity</Button>
           <Button>Edit Deal</Button>
           <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Top Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Amount</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-xl font-bold">{formatCurrency(deal.amount)}</div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2 space-y-0">
             <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Stage</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
             <div className="text-xl font-bold">{deal.stage}</div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2 space-y-0">
             <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Close Date</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
             <div className="text-xl font-bold">{format(new Date(deal.closeDate), "MMM d")}</div>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="p-4 pb-2 space-y-0">
             <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Forecast</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
             <div className="text-xl font-bold">{deal.forecastCategory}</div>
          </CardContent>
        </Card>
        <Card className="shadow-sm border-l-4 border-l-primary">
          <CardHeader className="p-4 pb-2 space-y-0">
             <CardTitle className="text-xs font-medium text-muted-foreground uppercase">Risk Score</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0 flex items-center gap-2">
             <div className={`text-xl font-bold ${deal.riskScore > 60 ? "text-destructive" : ""}`}>{deal.riskScore}</div>
             {deal.riskScore > 60 && <AlertTriangle className="h-4 w-4 text-destructive" />}
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="md:col-span-2 space-y-6">
          
          {/* Risk Factors */}
          {deal.riskScore > 30 && (
            <Card className="border-destructive/20 bg-destructive/5 shadow-sm">
              <CardHeader>
                <CardTitle className="text-destructive flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5" />
                  Risk Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                 <div className="space-y-3">
                   {deal.riskFactors.length > 0 ? deal.riskFactors.map((factor, i) => (
                     <div key={i} className="flex items-start gap-2 text-sm">
                       <div className="mt-1 size-1.5 rounded-full bg-destructive shrink-0" />
                       <span>{factor}</span>
                     </div>
                   )) : (
                     <div className="text-sm text-muted-foreground">AI detected potential stalling pattern based on activity gap.</div>
                   )}
                 </div>
              </CardContent>
            </Card>
          )}

          {/* Activity Timeline */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-muted-foreground" />
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative border-l border-border ml-2 pl-6 space-y-6">
                {mockActivities.map((activity) => (
                   <div key={activity.id} className="relative">
                      <div className="absolute -left-[29px] top-1 size-3 rounded-full border-2 border-background bg-muted-foreground" />
                      <div className="flex items-center justify-between">
                         <h4 className="font-semibold text-sm">{activity.subject}</h4>
                         <span className="text-xs text-muted-foreground">{format(activity.date, "MMM d")}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 capitalize">{activity.type} • {activity.user}</p>
                   </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Change History */}
          <Card className="shadow-sm">
             <CardHeader>
               <CardTitle>Deal Changes</CardTitle>
             </CardHeader>
             <CardContent>
               <div className="space-y-4">
                 {mockHistory.map((change) => (
                   <div key={change.id} className="flex items-center justify-between text-sm py-2 border-b border-border/50 last:border-0">
                      <div className="grid gap-1">
                        <span className="font-medium text-foreground">{change.field} Changed</span>
                        <div className="flex items-center gap-2 text-muted-foreground text-xs">
                          <span className="line-through">{change.oldValue}</span>
                          <span>→</span>
                          <span className="text-foreground font-medium">{change.newValue}</span>
                        </div>
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <div>{format(change.date, "MMM d")}</div>
                        <div>{change.user}</div>
                      </div>
                   </div>
                 ))}
               </div>
             </CardContent>
          </Card>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-6">
           {/* Next Steps */}
           <Card className="shadow-sm">
             <CardHeader>
               <CardTitle className="flex items-center gap-2">
                 <CheckSquare className="h-5 w-5 text-primary" />
                 Next Steps
               </CardTitle>
             </CardHeader>
             <CardContent className="space-y-4">
               {checklist.map((item) => (
                 <div key={item.id} className="flex items-start gap-2">
                   <Checkbox 
                      id={`step-${item.id}`} 
                      checked={item.completed} 
                      onCheckedChange={() => toggleChecklist(item.id)}
                   />
                   <label 
                      htmlFor={`step-${item.id}`} 
                      className={`text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 ${item.completed ? 'line-through text-muted-foreground' : ''}`}
                   >
                     {item.text}
                   </label>
                 </div>
               ))}
               <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground">
                 + Add Step
               </Button>
             </CardContent>
           </Card>

           {/* Notes */}
           <Card className="shadow-sm h-fit">
             <CardHeader>
               <CardTitle className="flex items-center gap-2">
                 <MessageSquare className="h-5 w-5 text-muted-foreground" />
                 Notes
               </CardTitle>
             </CardHeader>
             <CardContent className="space-y-4">
               <Textarea 
                 placeholder="Add a note..." 
                 value={note}
                 onChange={(e) => setNote(e.target.value)}
                 className="resize-none"
               />
               <Button className="w-full" size="sm" disabled={!note}>Save Note</Button>
               
               <div className="pt-4 space-y-4">
                 <div className="bg-muted/30 p-3 rounded-lg text-sm space-y-2">
                    <p>Customer mentioned they are evaluating competitors. Need to emphasize our AI capabilities.</p>
                    <div className="text-xs text-muted-foreground">Sarah Jenkins • 2 days ago</div>
                 </div>
               </div>
             </CardContent>
           </Card>

           {/* Owner Card */}
           <Card className="shadow-sm">
             <CardHeader className="pb-2">
               <CardTitle className="text-sm uppercase text-muted-foreground">Owner</CardTitle>
             </CardHeader>
             <CardContent className="flex items-center gap-3">
                <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                    {deal.owner.split(' ').map(n => n[0]).join('')}
                </div>
                <div>
                  <div className="font-medium">{deal.owner}</div>
                  <div className="text-xs text-muted-foreground">Account Executive</div>
                </div>
             </CardContent>
           </Card>
        </div>
      </div>
    </div>
  );
}
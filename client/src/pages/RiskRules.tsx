import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  Plus, 
  Trash2, 
  Save, 
  ArrowLeft 
} from "lucide-react";
import { Link } from "wouter";
import { Textarea } from "@/components/ui/textarea";

export default function RiskRules() {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Link href="/app/admin">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold font-heading tracking-tight text-foreground">Risk Rules</h1>
          <p className="text-muted-foreground">Configure AI scoring logic</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
         {/* Rule 1 */}
         <Card>
           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
             <CardTitle className="text-base font-semibold">Stalled Deal</CardTitle>
             <Button variant="ghost" size="icon" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
           </CardHeader>
           <CardContent className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Criteria</Label>
                  <Input defaultValue="No activity" readOnly className="bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>Threshold (Days)</Label>
                  <Input type="number" defaultValue="14" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Impact Score (+)</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" defaultValue="25" className="w-24" />
                  <span className="text-sm text-muted-foreground">points added to risk score</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Risk Reason (Displayed to Rep)</Label>
                <Input defaultValue="No activity for >14 days" />
              </div>
           </CardContent>
         </Card>

         {/* Rule 2 */}
         <Card>
           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
             <CardTitle className="text-base font-semibold">Push Counter</CardTitle>
             <Button variant="ghost" size="icon" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
           </CardHeader>
           <CardContent className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Criteria</Label>
                  <Input defaultValue="Close Date Pushed" readOnly className="bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>Threshold (Times)</Label>
                  <Input type="number" defaultValue="3" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Impact Score (+)</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" defaultValue="20" className="w-24" />
                  <span className="text-sm text-muted-foreground">points added to risk score</span>
                </div>
              </div>
               <div className="space-y-2">
                <Label>Risk Reason (Displayed to Rep)</Label>
                <Input defaultValue="Close date pushed >3 times" />
              </div>
           </CardContent>
         </Card>

         {/* Rule 3 */}
         <Card>
           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
             <CardTitle className="text-base font-semibold">Single Threaded</CardTitle>
             <Button variant="ghost" size="icon" className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
           </CardHeader>
           <CardContent className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Criteria</Label>
                  <Input defaultValue="Contacts Count" readOnly className="bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>Threshold (Less Than)</Label>
                  <Input type="number" defaultValue="2" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Impact Score (+)</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" defaultValue="15" className="w-24" />
                  <span className="text-sm text-muted-foreground">points added to risk score</span>
                </div>
              </div>
               <div className="space-y-2">
                <Label>Risk Reason (Displayed to Rep)</Label>
                <Input defaultValue="Only 1 contact associated" />
              </div>
           </CardContent>
         </Card>

         {/* New Rule Placeholder */}
         <Card className="border-dashed border-2 flex items-center justify-center p-6 cursor-pointer hover:bg-muted/50 transition-colors">
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
               <Plus className="size-8" />
               <span className="font-medium">Add New Rule</span>
            </div>
         </Card>
      </div>

      <div className="flex justify-end pt-4">
         <Button size="lg">
           <Save className="mr-2 h-4 w-4" />
           Save Changes
         </Button>
      </div>
    </div>
  );
}
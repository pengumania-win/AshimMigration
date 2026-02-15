import React, { useState, useEffect } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { 
  CheckCircle2, 
  Cloud, 
  ArrowRight, 
  Loader2, 
  ShieldCheck,
  Building2
} from "lucide-react";
import { Link, useLocation } from "wouter";

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [progress, setProgress] = useState(0);
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (step === 3) {
      const interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            return 100;
          }
          return prev + 2;
        });
      }, 100);
      return () => clearInterval(interval);
    }
  }, [step]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/20 p-4">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto size-12 rounded-xl bg-primary flex items-center justify-center text-primary-foreground mb-4">
             <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
               <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
             </svg>
          </div>
          <h2 className="text-2xl font-bold font-heading">Welcome to RevPulse</h2>
          <p className="text-muted-foreground mt-2">Let's get your revenue engine running.</p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2">
           {[1, 2, 3, 4].map((s) => (
             <div 
               key={s} 
               className={`h-2 rounded-full transition-all duration-300 ${
                 s === step ? "w-8 bg-primary" : 
                 s < step ? "w-2 bg-primary/50" : "w-2 bg-muted"
               }`} 
             />
           ))}
        </div>

        <Card className="shadow-lg border-border">
          {step === 1 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-500">
              <CardHeader>
                <CardTitle>Create Organization</CardTitle>
                <CardDescription>First, tell us about your company.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Company Name</Label>
                  <Input placeholder="Acme Corp" />
                </div>
                <div className="space-y-2">
                  <Label>Your Role</Label>
                  <Input placeholder="VP of Sales" />
                </div>
              </CardContent>
              <CardFooter>
                <Button className="w-full" onClick={() => setStep(2)}>
                  Continue <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </CardFooter>
            </div>
          )}

          {step === 2 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-500">
              <CardHeader>
                <CardTitle>Connect Salesforce</CardTitle>
                <CardDescription>Securely sync your CRM data.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                 <div className="bg-[#00A1E0]/5 border border-[#00A1E0]/20 rounded-lg p-4 flex items-start gap-3">
                    <ShieldCheck className="h-5 w-5 text-[#00A1E0] mt-0.5" />
                    <div className="text-sm text-foreground/80">
                      <p className="font-medium mb-1">Secure Connection</p>
                      We use OAuth 2.0 to securely connect. We only read Opportunities, Accounts, and Users. Your data is encrypted at rest.
                    </div>
                 </div>
                 
                 <Button variant="outline" className="w-full h-14 text-base relative overflow-hidden group" onClick={() => setStep(3)}>
                    <Cloud className="mr-2 h-5 w-5 text-[#00A1E0]" />
                    Connect Production
                 </Button>
                 
                 <div className="text-center">
                    <Button variant="link" size="sm" className="text-xs text-muted-foreground" onClick={() => setStep(3)}>
                      Connect Sandbox Environment
                    </Button>
                 </div>
              </CardContent>
            </div>
          )}

          {step === 3 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-500">
              <CardHeader>
                <CardTitle>Syncing Data</CardTitle>
                <CardDescription>This usually takes about 2 minutes.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6 py-8">
                 <div className="flex flex-col items-center justify-center gap-4">
                    {progress < 100 ? (
                      <div className="relative">
                        <Loader2 className="h-12 w-12 animate-spin text-primary" />
                        <div className="absolute inset-0 flex items-center justify-center text-xs font-bold">
                          {progress}%
                        </div>
                      </div>
                    ) : (
                      <CheckCircle2 className="h-12 w-12 text-emerald-500 animate-in zoom-in duration-300" />
                    )}
                    <p className="text-sm text-muted-foreground font-medium animate-pulse">
                      {progress < 30 ? "Connecting to API..." : 
                       progress < 60 ? "Fetching Opportunities..." : 
                       progress < 90 ? "Analyzing Risk Factors..." : 
                       progress < 100 ? "Finalizing..." : "Complete!"}
                    </p>
                 </div>
                 <Progress value={progress} className="h-2" />
              </CardContent>
              <CardFooter>
                <Button className="w-full" disabled={progress < 100} onClick={() => setStep(4)}>
                  {progress < 100 ? "Please Wait..." : "View Dashboard"}
                </Button>
              </CardFooter>
            </div>
          )}

          {step === 4 && (
            <div className="animate-in fade-in slide-in-from-right-8 duration-500">
              <CardHeader className="text-center">
                <div className="mx-auto size-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4">
                   <CheckCircle2 className="size-8 text-emerald-600" />
                </div>
                <CardTitle>You're All Set!</CardTitle>
                <CardDescription>
                   We've analyzed 45 active deals and identified $1.2M in potential pipeline risk.
                </CardDescription>
              </CardHeader>
              <CardContent>
                 <div className="grid grid-cols-2 gap-4 mb-2">
                    <div className="bg-muted/30 p-4 rounded-lg text-center">
                       <div className="text-2xl font-bold font-heading">12</div>
                       <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Risks Found</div>
                    </div>
                    <div className="bg-muted/30 p-4 rounded-lg text-center">
                       <div className="text-2xl font-bold font-heading">94%</div>
                       <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Data Health</div>
                    </div>
                 </div>
              </CardContent>
              <CardFooter>
                <Link href="/app/dashboard" className="w-full">
                  <Button className="w-full size-lg text-lg">
                    Go to Dashboard
                  </Button>
                </Link>
              </CardFooter>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
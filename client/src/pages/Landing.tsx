import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowRight, CheckCircle2, BarChart2, ShieldCheck, Zap } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Navigation */}
      <nav className="border-b border-border/40 backdrop-blur-sm sticky top-0 z-50 bg-background/80">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-xl">
             <div className="size-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                </svg>
              </div>
            <span className="font-heading tracking-tight">RevPulse</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/auth/login">
              <Button variant="ghost" className="text-muted-foreground hover:text-foreground">Log in</Button>
            </Link>
            <Link href="/auth/signup">
              <Button>Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-24 pb-32 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img 
            src="/images/hero-bg.png" 
            alt="Background" 
            className="w-full h-full object-cover opacity-10 md:opacity-20"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background via-transparent to-background"></div>
        </div>

        <div className="container mx-auto px-6 relative z-10 text-center">
          <div className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-sm font-medium text-primary mb-8 backdrop-blur-sm animate-in fade-in slide-in-from-bottom-4 duration-500">
            <span className="flex h-2 w-2 rounded-full bg-primary mr-2 animate-pulse"></span>
            Now supporting Salesforce API v60.0
          </div>
          
          <h1 className="text-5xl md:text-7xl font-bold font-heading tracking-tight mb-6 max-w-4xl mx-auto leading-[1.1] animate-in fade-in slide-in-from-bottom-8 duration-700">
            Stop guessing your <br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-600">revenue forecast.</span>
          </h1>
          
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
            The revenue intelligence platform that syncs directly with Salesforce to give you real-time visibility, risk analysis, and accurate forecasting without the spreadsheet chaos.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
            <Link href="/app/dashboard">
              <Button size="lg" className="h-12 px-8 text-base shadow-lg shadow-primary/20">
                Connect Salesforce
                <ArrowRight className="ml-2 size-4" />
              </Button>
            </Link>
            <Button variant="outline" size="lg" className="h-12 px-8 text-base bg-background/50 backdrop-blur-sm">
              View Demo
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-muted/30 border-y border-border/50">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold font-heading mb-4">Why RevOps teams love us</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              We handle the heavy lifting of Salesforce synchronization so you can focus on strategy.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: Zap,
                title: "Real-time Sync",
                description: "Incremental sync engine that stays up-to-date with your Salesforce data instantly."
              },
              {
                icon: ShieldCheck,
                title: "Risk Analysis",
                description: "AI-driven scoring identifies at-risk deals before they slip, helping you save the quarter."
              },
              {
                icon: BarChart2,
                title: "Accurate Forecasts",
                description: "Roll-up reporting that gives you confidence in your commit number every week."
              }
            ].map((feature, i) => (
              <div key={i} className="bg-background border border-border/50 p-8 rounded-2xl hover:shadow-lg transition-all duration-300 group">
                <div className="size-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <feature.icon className="size-6" />
                </div>
                <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                <p className="text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust Section */}
      <section className="py-24 bg-background">
         <div className="container mx-auto px-6 flex flex-col items-center">
            <h2 className="text-3xl font-bold font-heading mb-12 text-center">Trusted by modern sales teams</h2>
            <div className="flex flex-wrap justify-center gap-x-12 gap-y-8 grayscale opacity-60">
               {/* Mock Logos */}
               <div className="text-2xl font-bold font-heading">ACME Corp</div>
               <div className="text-2xl font-bold font-heading">Globex</div>
               <div className="text-2xl font-bold font-heading">Soylent</div>
               <div className="text-2xl font-bold font-heading">Initech</div>
               <div className="text-2xl font-bold font-heading">Umbrella</div>
            </div>
         </div>
      </section>
      
      <footer className="py-12 border-t border-border bg-muted/10 mt-auto">
        <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2 font-bold text-lg opacity-80">
            <div className="size-6 rounded bg-primary flex items-center justify-center text-primary-foreground">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            RevPulse
          </div>
          <div className="text-sm text-muted-foreground">
            © 2026 RevPulse Inc. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
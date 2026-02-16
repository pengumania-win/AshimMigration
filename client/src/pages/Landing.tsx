import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowRight, BarChart2, ShieldCheck, Zap } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <nav className="border-b border-border/40 bg-background/80 glass sticky top-0 z-50">
        <div className="container mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-foreground flex items-center justify-center text-background">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            <span className="font-extrabold text-[15px] tracking-tight">RevPulse</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth/login">
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground font-semibold text-[13px]">Log in</Button>
            </Link>
            <Link href="/auth/signup">
              <Button size="sm" className="font-semibold text-[13px] rounded-lg shadow-sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      <section className="relative pt-28 pb-36 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-accent/50 via-transparent to-transparent opacity-60"></div>
        </div>

        <div className="container mx-auto px-6 relative z-10 text-center">
          <div className="inline-flex items-center rounded-full border border-border bg-card px-3.5 py-1 text-[13px] font-semibold text-muted-foreground mb-8 shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-500">
            <span className="flex h-1.5 w-1.5 rounded-full bg-green-500 mr-2"></span>
            Now supporting Salesforce API v60.0
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-6 max-w-4xl mx-auto leading-[1.05] animate-in fade-in slide-in-from-bottom-8 duration-700">
            Stop guessing your <br/>
            <span className="text-muted-foreground/60">revenue forecast.</span>
          </h1>
          
          <p className="text-lg text-muted-foreground max-w-xl mx-auto mb-10 leading-relaxed animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100">
            Real-time visibility, risk analysis, and accurate forecasting. Syncs directly with Salesforce.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
            <Link href="/app/dashboard">
              <Button size="lg" className="h-11 px-7 text-sm font-semibold rounded-lg shadow-sm">
                Connect Salesforce
                <ArrowRight className="ml-2 size-4" />
              </Button>
            </Link>
            <Button variant="outline" size="lg" className="h-11 px-7 text-sm font-semibold rounded-lg">
              View Demo
            </Button>
          </div>
        </div>
      </section>

      <section className="py-24 border-t border-border/50">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-2xl font-extrabold tracking-tight mb-3">Why RevOps teams love us</h2>
            <p className="text-muted-foreground text-sm max-w-lg mx-auto">
              We handle the heavy lifting of Salesforce synchronization so you can focus on strategy.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-5 max-w-4xl mx-auto">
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
              <div key={i} className="bg-card border border-border/60 p-6 rounded-2xl hover:shadow-md hover:border-border transition-all duration-300 group">
                <div className="size-10 rounded-xl bg-accent text-foreground flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                  <feature.icon className="size-5" strokeWidth={1.5} />
                </div>
                <h3 className="text-base font-bold mb-2">{feature.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="container mx-auto px-6 flex flex-col items-center">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-8">Trusted by modern sales teams</p>
          <div className="flex flex-wrap justify-center gap-x-10 gap-y-6 text-muted-foreground/40">
            {["ACME Corp", "Globex", "Soylent", "Initech", "Umbrella"].map(name => (
              <div key={name} className="text-xl font-extrabold tracking-tight">{name}</div>
            ))}
          </div>
        </div>
      </section>
      
      <footer className="py-8 border-t border-border/40 mt-auto">
        <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
            <div className="size-5 rounded bg-foreground flex items-center justify-center text-background">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            RevPulse
          </div>
          <div className="text-xs text-muted-foreground">
            &copy; 2026 RevPulse Inc. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

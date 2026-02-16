import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  BarChart3, 
  ListFilter, 
  Bell, 
  Settings, 
  LogOut, 
  GitCompareArrows,
  Gem,
  ShieldAlert,
  Target,
  ChevronDown
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navigation = [
    { name: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard },
    { name: "Forecast", href: "/app/forecast", icon: BarChart3 },
    { name: "Bridge", href: "/app/bridge", icon: GitCompareArrows },
    { name: "Pipeline", href: "/app/pipeline", icon: ListFilter },
    { name: "Accounts", href: "/app/ruby", icon: Gem },
    { name: "Alerts", href: "/app/alerts", icon: Bell },
  ];

  const adminNavigation = [
    { name: "Admin Center", href: "/app/admin", icon: Settings },
    { name: "Risk Rules", href: "/app/admin/risk-rules", icon: ShieldAlert },
    { name: "Quotas", href: "/app/admin/quotas", icon: Target },
  ];

  const isAdminActive = adminNavigation.some(item => location === item.href);

  return (
    <div className="flex flex-col min-h-screen w-full bg-background">
      <header className="h-12 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50 shrink-0">
        <div className="flex items-center h-full px-4 gap-1">
          <Link href="/app/dashboard" className="flex items-center gap-2 mr-4 shrink-0">
            <div className="size-7 rounded-md bg-primary flex items-center justify-center text-primary-foreground">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            <span className="font-bold text-base tracking-tight hidden sm:inline" data-testid="text-app-name">RevPulse</span>
          </Link>

          <nav className="flex items-center gap-0.5 overflow-x-auto scrollbar-none">
            {navigation.map((item) => {
              const isActive = location === item.href || location.startsWith(`${item.href}/`);
              return (
                <Link key={item.name} href={item.href}>
                  <button
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                    }`}
                    data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <item.icon className="size-4" />
                    <span className="hidden md:inline">{item.name}</span>
                  </button>
                </Link>
              );
            })}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    isAdminActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                  data-testid="nav-admin"
                >
                  <Settings className="size-4" />
                  <span className="hidden md:inline">Admin</span>
                  <ChevronDown className="size-3 opacity-60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                {adminNavigation.map((item) => (
                  <DropdownMenuItem key={item.name} asChild>
                    <Link href={item.href} className="flex items-center gap-2 cursor-pointer">
                      <item.icon className="size-4" />
                      {item.name}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <Link href="/app/alerts">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground relative" data-testid="btn-alerts-top">
                <Bell className="size-4" />
                <span className="absolute top-1 right-1 size-1.5 bg-destructive rounded-full"></span>
              </Button>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 gap-1.5 px-2" data-testid="btn-user-menu">
                  <Avatar className="h-6 w-6">
                    <AvatarImage src="https://github.com/shadcn.png" alt="User" />
                    <AvatarFallback className="text-xs">JD</AvatarFallback>
                  </Avatar>
                  <span className="hidden lg:inline text-sm font-medium">John Doe</span>
                  <ChevronDown className="size-3 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">John Doe</p>
                    <p className="text-xs text-muted-foreground">john@acme.com</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="cursor-pointer">
                  <LogOut className="mr-2 size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto bg-muted/20">
        <div className="p-4 md:p-6 max-w-[1800px] mx-auto w-full space-y-4">
          {children}
        </div>
      </main>
    </div>
  );
}

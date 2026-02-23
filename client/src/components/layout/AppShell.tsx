import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import { 
  LayoutDashboard, 
  BarChart3, 
  Bell, 
  Settings, 
  LogOut, 
  Gem,
  ShieldAlert,
  Target,
  ChevronDown,
  Sun,
  Moon,
  Monitor,
  ClipboardList,
  Minimize2,
  Maximize2,
  TrendingUp,
  Rocket,
  Eye,
  Check,
  TicketCheck,
  User,
  Volume2,
  Square,
  Loader2,
  BarChart,
  AlertTriangle,
  ClipboardCheck,
  Briefcase,
  Sparkles,
  Bot,
  Send,
  X,
  Trash2,
  MessageCircle,
  Play,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useTheme } from "@/lib/theme";
import { useCompact } from "@/lib/compact";
import { useTicker } from "@/lib/ticker";
import { useAuth } from "@/lib/auth";
import { apiRequest, authFetch } from "@/lib/queryClient";

type ChatMessage = { role: "user" | "assistant"; content: string };

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { theme, setTheme, resolved } = useTheme();
  const { compact, compactLevel, setCompactLevel, toggleCompact } = useCompact();
  const { tickerVisible, toggleTicker } = useTicker();
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();

  const [assistOpen, setAssistOpen] = useState(false);
  const [assistMessages, setAssistMessages] = useState<ChatMessage[]>([]);
  const [assistInput, setAssistInput] = useState("");
  const [assistStreaming, setAssistStreaming] = useState(false);
  const assistScrollRef = useRef<HTMLDivElement>(null);
  const assistInputRef = useRef<HTMLInputElement>(null);

  const scrollAssistToBottom = () => {
    setTimeout(() => { assistScrollRef.current?.scrollTo({ top: assistScrollRef.current.scrollHeight, behavior: "smooth" }); }, 50);
  };

  const sendAssistMessage = async () => {
    const msg = assistInput.trim();
    if (!msg || assistStreaming) return;
    const newMessages: ChatMessage[] = [...assistMessages, { role: "user", content: msg }];
    setAssistMessages(newMessages);
    setAssistInput("");
    setAssistStreaming(true);
    scrollAssistToBottom();

    try {
      const res = await authFetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, history: newMessages.slice(-10) }),
      });

      if (!res.ok) {
        setAssistMessages(prev => [...prev, { role: "assistant", content: "Sorry, I couldn't process that request. Please try again." }]);
        setAssistStreaming(false);
        scrollAssistToBottom();
        return;
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";
      setAssistMessages(prev => [...prev, { role: "assistant", content: "" }]);

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n").filter(l => l.startsWith("data: "));
          for (const line of lines) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                assistantContent += data.content;
                setAssistMessages(prev => {
                  const updated = [...prev];
                  updated[updated.length - 1] = { role: "assistant", content: assistantContent };
                  return updated;
                });
                scrollAssistToBottom();
              }
              if (data.done || data.error) break;
            } catch {}
          }
        }
      }
    } catch {
      setAssistMessages(prev => [...prev, { role: "assistant", content: "Connection error. Please try again." }]);
    } finally {
      setAssistStreaming(false);
      scrollAssistToBottom();
    }
  };

  const sendAssistSuggestion = async (q: string) => {
    if (assistStreaming) return;
    const newMessages: ChatMessage[] = [{ role: "user", content: q }];
    setAssistMessages(newMessages);
    setAssistInput("");
    setAssistStreaming(true);
    scrollAssistToBottom();
    try {
      const res = await authFetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q, history: [] }),
      });
      if (!res.ok) {
        setAssistMessages(prev => [...prev, { role: "assistant", content: "Sorry, I couldn't process that request." }]);
        setAssistStreaming(false);
        return;
      }
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let content = "";
      setAssistMessages(prev => [...prev, { role: "assistant", content: "" }]);
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          for (const line of text.split("\n").filter(l => l.startsWith("data: "))) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) {
                content += data.content;
                setAssistMessages(prev => { const u = [...prev]; u[u.length - 1] = { role: "assistant", content }; return u; });
                scrollAssistToBottom();
              }
              if (data.done || data.error) break;
            } catch {}
          }
        }
      }
    } catch {
      setAssistMessages(prev => [...prev, { role: "assistant", content: "Connection error." }]);
    } finally {
      setAssistStreaming(false);
      scrollAssistToBottom();
    }
  };

  useEffect(() => {
    if (user) {
      queryClient.prefetchQuery({
        queryKey: ["/api/ruby/accounts", { groupBy: "parent" }],
        queryFn: async () => {
          const res = await authFetch("/api/ruby/accounts?groupBy=parent");
          if (!res.ok) throw new Error("Failed to prefetch accounts");
          return res.json();
        },
        staleTime: 120_000,
      });
    }
  }, [user]);

  const userInitials = user ? `${(user.firstName || "")[0] || ""}${(user.lastName || "")[0] || ""}`.toUpperCase() : "?";
  const userFullName = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "User";

  const [briefingOpen, setBriefingOpen] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(["forecast", "top_deals", "action_items"]);
  const [customPrompt, setCustomPrompt] = useState("");
  const [briefingState, setBriefingState] = useState<"idle" | "generating" | "done">("idle");
  const [briefingResult, setBriefingResult] = useState<{ sections: { title: string; text: string }[]; fullText: string; audio?: string } | null>(null);
  const [briefingError, setBriefingError] = useState<string | null>(null);
  const [briefingPopoverOpen, setBriefingPopoverOpen] = useState(false);
  const [voiceState, setVoiceState] = useState<"idle" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [aiSearchOpen, setAiSearchOpen] = useState(false);
  const [aiQuery, setAiQuery] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<{ success: boolean; message: string; agent?: any } | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [expandedTemplates, setExpandedTemplates] = useState<Set<number>>(new Set());
  const [aiMode, setAiMode] = useState<"direct" | "chat">("direct");
  const [personalizeAgentName, setPersonalizeAgentName] = useState("");
  const [chatMessages, setChatMessages] = useState<{ role: string; content: string }[]>([]);
  const [chatStreaming, setChatStreaming] = useState(false);
  const [chatCurrentResponse, setChatCurrentResponse] = useState("");
  const [agentPanelTab, setAgentPanelTab] = useState<"personalize" | "create">("personalize");
  const [newAgentName, setNewAgentName] = useState("");
  const [newAgentDesc, setNewAgentDesc] = useState("");
  const [newAgentPrompt, setNewAgentPrompt] = useState("");
  const [newAgentTools, setNewAgentTools] = useState<string[]>([]);
  const [executingTool, setExecutingTool] = useState<{ agentId: number; tool: string } | null>(null);
  const [toolContext, setToolContext] = useState("");
  const [toolResult, setToolResult] = useState("");
  const [toolStreaming, setToolStreaming] = useState(false);
  const [runningAgent, setRunningAgent] = useState<{ id: number; name: string } | null>(null);
  const [agentChatInput, setAgentChatInput] = useState("");
  const [agentChatMessages, setAgentChatMessages] = useState<{ role: string; content: string }[]>([]);
  const [agentChatStreaming, setAgentChatStreaming] = useState(false);
  const [agentCurrentResponse, setAgentCurrentResponse] = useState("");
  const aiInputRef = useRef<HTMLInputElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const agentChatScrollRef = useRef<HTMLDivElement>(null);

  const AVAILABLE_TOOLS = [
    { id: "email_draft", label: "Email Draft", icon: "Mail", description: "Draft professional sales emails", requiredPages: ["account", "deal"], needsEntity: true },
    { id: "create_action", label: "Create Action", icon: "ClipboardCheck", description: "Generate actionable task items", requiredPages: ["account", "deal", "dashboard", "pipeline", "forecast", "ae-workspace", "my-actions", "mgr-workspace"], needsEntity: false },
    { id: "meeting_prep", label: "Meeting Prep", icon: "Briefcase", description: "Prepare meeting briefings", requiredPages: ["account", "deal"], needsEntity: true },
    { id: "deal_analysis", label: "Deal Analysis", icon: "BarChart", description: "Analyze deal risk and win probability", requiredPages: ["deal", "pipeline", "forecast"], needsEntity: false },
  ];

  const getPageContext = (): { page: string; label: string; entityId?: string; entityName?: string } => {
    const params = new URLSearchParams(window.location.search);
    if (location.startsWith("/app/account")) {
      const key = params.get("key") || "";
      return { page: "account", label: "Account Dashboard", entityId: key, entityName: key };
    }
    if (location.startsWith("/app/deal/")) {
      const id = location.split("/app/deal/")[1];
      return { page: "deal", label: "Deal Detail", entityId: id };
    }
    if (location === "/app/dashboard") return { page: "dashboard", label: "Dashboard" };
    if (location === "/app/forecast") return { page: "forecast", label: "Forecast" };
    if (location.startsWith("/app/forecast/builder")) return { page: "forecast", label: "Forecast Builder" };
    if (location.startsWith("/app/forecast/bridge")) return { page: "forecast", label: "Forecast Bridge" };
    if (location === "/app/ruby") return { page: "pipeline", label: "Account Management" };
    if (location.startsWith("/app/mgr-workspace") || location.startsWith("/app/sell-more")) return { page: "mgr-workspace", label: "Mgr Workspace" };
    if (location === "/app/my-actions") return { page: "my-actions", label: "My Actions" };
    if (location === "/app/ae-workspace") return { page: "ae-workspace", label: "AE Workspace" };
    if (location === "/app/alerts") return { page: "alerts", label: "Alerts" };
    if (location.startsWith("/app/admin")) return { page: "admin", label: "Admin Center" };
    return { page: "other", label: "RevPulse" };
  };

  const isToolCompatible = (toolId: string): { compatible: boolean; message?: string } => {
    const tool = AVAILABLE_TOOLS.find(t => t.id === toolId);
    if (!tool) return { compatible: false, message: "Unknown tool." };
    const ctx = getPageContext();
    if (!tool.requiredPages.includes(ctx.page)) {
      const friendlyPages = tool.requiredPages.filter(p => !["mgr-workspace", "my-actions", "ae-workspace"].includes(p)).map(p => {
        if (p === "account") return "Account Dashboard";
        if (p === "deal") return "Deal Detail";
        if (p === "dashboard") return "Dashboard";
        if (p === "pipeline") return "Account Management";
        if (p === "forecast") return "Forecast";
        return p;
      });
      return { compatible: false, message: `"${tool.label}" requires context from: ${friendlyPages.join(", ")}. Navigate to one of those pages first.` };
    }
    if (tool.needsEntity && (ctx.page === "account" || ctx.page === "deal") && !ctx.entityId) {
      return { compatible: false, message: `"${tool.label}" needs a specific ${ctx.page === "account" ? "account" : "deal"} selected. Please open a specific ${ctx.page === "account" ? "account" : "deal"} first.` };
    }
    return { compatible: true };
  };

  const { data: userAgents = [], refetch: refetchUserAgents } = useQuery<any[]>({
    queryKey: ["/api/user-agents"],
    enabled: !!user,
  });

  const { data: adminTemplates = [] } = useQuery<any[]>({
    queryKey: ["/api/agent-actions/templates"],
    enabled: !!user,
  });

  const deleteAgentMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/user-agents/${id}`);
    },
    onSuccess: () => refetchUserAgents(),
  });

  const toggleTemplateExpand = (id: number) => {
    setExpandedTemplates(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const getNestedAgents = (templateId: number) => {
    return userAgents.filter((a: any) => a.parentTemplateId === templateId);
  };

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatCurrentResponse]);

  useEffect(() => {
    if (agentChatScrollRef.current) {
      agentChatScrollRef.current.scrollTop = agentChatScrollRef.current.scrollHeight;
    }
  }, [agentChatMessages, agentCurrentResponse]);

  const sendImproveAgent = async () => {
    if (!aiQuery.trim() || aiGenerating || !selectedTemplateId) return;
    setAiGenerating(true);
    setAiResult(null);
    try {
      const res = await apiRequest("POST", "/api/ai/improve-agent", {
        instructions: aiQuery,
        parentTemplateId: selectedTemplateId,
        ...(personalizeAgentName.trim() && { name: personalizeAgentName.trim() }),
      });
      const newAgent = await res.json();
      setAiResult({ success: true, message: `Created "${newAgent.name}" under the selected template.`, agent: newAgent });
      setAiQuery("");
      setPersonalizeAgentName("");
      refetchUserAgents();
      setExpandedTemplates(prev => new Set(prev).add(selectedTemplateId));
    } catch (err) {
      setAiResult({ success: false, message: "Failed to generate improved agent. Please try again." });
    }
    setAiGenerating(false);
  };

  const sendChatMessage = async () => {
    if (!aiQuery.trim() || chatStreaming || !selectedTemplateId) return;
    const userMessage = aiQuery;
    setAiQuery("");
    setChatMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setChatStreaming(true);
    setChatCurrentResponse("");
    try {
      const res = await authFetch("/api/ai/suggest-customization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage,
          parentTemplateId: selectedTemplateId,
          conversationHistory: chatMessages,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No reader");
      let accumulated = "";
      let lineBuf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        lineBuf += text;
        const parts = lineBuf.split("\n");
        lineBuf = parts.pop() || "";
        for (const line of parts) {
          if (line.startsWith("data: ")) {
            try {
              const json = JSON.parse(line.slice(6));
              if (json.content) {
                accumulated += json.content;
                setChatCurrentResponse(accumulated);
              }
              if (json.done) break;
            } catch {}
          }
        }
      }
      setChatMessages(prev => [...prev, { role: "assistant", content: accumulated }]);
      setChatCurrentResponse("");
    } catch (err) {
      setChatMessages(prev => [...prev, { role: "assistant", content: "Sorry, something went wrong. Please try again." }]);
      setChatCurrentResponse("");
    }
    setChatStreaming(false);
  };

  const applyFromChat = async () => {
    if (!selectedTemplateId || aiGenerating) return;
    const lastAssistantMsg = [...chatMessages].reverse().find(m => m.role === "assistant");
    if (!lastAssistantMsg) return;
    const allUserMsgs = chatMessages.filter(m => m.role === "user").map(m => m.content).join(". ");
    setAiGenerating(true);
    setAiResult(null);
    try {
      const res = await apiRequest("POST", "/api/ai/improve-agent", {
        instructions: `Based on this conversation about customization:\n\nUser requests: ${allUserMsgs}\n\nAI recommendations: ${lastAssistantMsg.content}`,
        parentTemplateId: selectedTemplateId,
        ...(personalizeAgentName.trim() && { name: personalizeAgentName.trim() }),
      });
      const newAgent = await res.json();
      setAiResult({ success: true, message: `Created "${newAgent.name}" from your conversation.`, agent: newAgent });
      refetchUserAgents();
      setExpandedTemplates(prev => new Set(prev).add(selectedTemplateId));
      setChatMessages([]);
      setPersonalizeAgentName("");
    } catch (err) {
      setAiResult({ success: false, message: "Failed to create agent. Please try again." });
    }
    setAiGenerating(false);
  };

  const createStandaloneAgent = async () => {
    if (!newAgentName.trim() || aiGenerating) return;
    setAiGenerating(true);
    setAiResult(null);
    try {
      const res = await apiRequest("POST", "/api/user-agents", {
        name: newAgentName,
        description: newAgentDesc,
        customPrompt: newAgentPrompt,
        tools: newAgentTools,
        parentTemplateId: null,
      });
      const agent = await res.json();
      setAiResult({ success: true, message: `Created agent "${agent.name}" with ${newAgentTools.length} tool(s).` });
      setNewAgentName("");
      setNewAgentDesc("");
      setNewAgentPrompt("");
      setNewAgentTools([]);
      refetchUserAgents();
    } catch (err) {
      setAiResult({ success: false, message: "Failed to create agent. Please try again." });
    }
    setAiGenerating(false);
  };

  const toggleTool = (toolId: string) => {
    setNewAgentTools(prev => prev.includes(toolId) ? prev.filter(t => t !== toolId) : [...prev, toolId]);
  };

  const [toolError, setToolError] = useState<string | null>(null);

  const executeAgentTool = async (agentId: number, tool: string) => {
    const compat = isToolCompatible(tool);
    if (!compat.compatible) {
      setToolError(compat.message || "This tool cannot be used on this page.");
      setExecutingTool(null);
      return;
    }
    setToolError(null);
    const ctx = getPageContext();
    let autoContext = "";
    if (ctx.page === "account" && ctx.entityId) {
      autoContext = `Account: ${ctx.entityName || ctx.entityId}`;
    } else if (ctx.page === "deal" && ctx.entityId) {
      autoContext = `Deal ID: ${ctx.entityId}`;
    } else if (ctx.page === "dashboard") {
      autoContext = "Executive dashboard overview";
    } else if (ctx.page === "forecast") {
      autoContext = `Forecast view: ${ctx.label}`;
    } else if (ctx.page === "pipeline") {
      autoContext = "Account management / pipeline view";
    }
    setExecutingTool({ agentId, tool });
    setToolContext(autoContext);
    setToolResult("");
    setToolStreaming(false);
  };

  const runTool = async () => {
    if (!executingTool || toolStreaming) return;
    setToolStreaming(true);
    setToolResult("");
    const ctx = getPageContext();
    try {
      const res = await authFetch(`/api/user-agents/${executingTool.agentId}/execute-tool`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool: executingTool.tool,
          context: toolContext,
          pageContext: { page: ctx.page, label: ctx.label, entityId: ctx.entityId, entityName: ctx.entityName },
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No reader");
      let accumulated = "";
      let lineBuf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        lineBuf += text;
        const parts = lineBuf.split("\n");
        lineBuf = parts.pop() || "";
        for (const line of parts) {
          if (line.startsWith("data: ")) {
            try {
              const json = JSON.parse(line.slice(6));
              if (json.content) {
                accumulated += json.content;
                setToolResult(accumulated);
              }
            } catch {}
          }
        }
      }
      setToolResult(accumulated);
    } catch {
      setToolResult("Error: Failed to execute tool. Please try again.");
    }
    setToolStreaming(false);
  };

  const startAgentChat = (agentId: number, agentName: string) => {
    setRunningAgent({ id: agentId, name: agentName });
    setAgentChatMessages([]);
    setAgentChatInput("");
    setAgentCurrentResponse("");
    setAgentChatStreaming(false);
    setExecutingTool(null);
    setToolError(null);
  };

  const VALID_NAV_ROUTES = [
    "/app/dashboard", "/app/forecast", "/app/forecast/bridge", "/app/forecast/builder",
    "/app/ruby", "/app/alerts", "/app/mgr-workspace", "/app/ae-workspace",
    "/app/my-actions", "/app/admin", "/app/account", "/app/deal",
    "/app/sell-more", "/app/admin/risk-rules", "/app/admin/quotas",
  ];

  const NAV_ROUTE_NAMES: Record<string, string> = {
    "/app/dashboard": "Dashboard",
    "/app/dashboard?tab=builder": "Dashboard Builder",
    "/app/forecast": "Forecast",
    "/app/forecast/bridge": "Forecast Bridge",
    "/app/forecast/builder": "Forecast Builder",
    "/app/ruby": "Account Management",
    "/app/alerts": "Alerts",
    "/app/mgr-workspace": "Manager Workspace",
    "/app/ae-workspace": "AE Workspace",
    "/app/my-actions": "My Actions",
    "/app/admin": "Admin Center",
    "/app/account": "Account Dashboard",
    "/app/deal": "Deal Detail",
    "/app/sell-more": "Manager Workspace",
  };

  const isValidNavRoute = (path: string): boolean => {
    const basePath = path.split("?")[0].replace(/\/\d+$/, "");
    return VALID_NAV_ROUTES.some(r => basePath === r || basePath.startsWith(r + "/"));
  };

  const getNavLabel = (path: string): string => {
    if (NAV_ROUTE_NAMES[path]) return NAV_ROUTE_NAMES[path];
    const basePath = path.split("?")[0].replace(/\/\d+$/, "");
    return NAV_ROUTE_NAMES[basePath] || basePath;
  };

  const navExecutedRef = useRef(false);

  const checkAndNavigate = (text: string) => {
    if (navExecutedRef.current) return;
    const navMatch = text.match(/\[\[NAV:\s*(\/app\/[^\]\s]+)\s*\]\]/);
    if (navMatch) {
      const target = navMatch[1];
      if (isValidNavRoute(target)) {
        navExecutedRef.current = true;
        setTimeout(() => setLocation(target), 300);
      }
    }
  };

  const cleanNavTags = (text: string): string => {
    return text.replace(/\[\[NAV:\s*(\/app\/[^\]\s]+)\s*\]\]/g, (_, path) => {
      return `**Navigating to ${getNavLabel(path)}...**`;
    });
  };

  const sendAgentMessage = async () => {
    if (!runningAgent || !agentChatInput.trim() || agentChatStreaming) return;
    const userMsg = agentChatInput.trim();
    setAgentChatInput("");
    setAgentChatMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setAgentChatStreaming(true);
    setAgentCurrentResponse("");
    navExecutedRef.current = false;
    const ctx = getPageContext();
    try {
      const res = await authFetch(`/api/user-agents/${runningAgent.id}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg,
          pageContext: { page: ctx.page, label: ctx.label, entityId: ctx.entityId, entityName: ctx.entityName },
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No reader");
      let accumulated = "";
      let lineBuf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        lineBuf += text;
        const parts = lineBuf.split("\n");
        lineBuf = parts.pop() || "";
        for (const line of parts) {
          if (line.startsWith("data: ")) {
            try {
              const json = JSON.parse(line.slice(6));
              if (json.content) {
                accumulated += json.content;
                setAgentCurrentResponse(accumulated);
                checkAndNavigate(accumulated);
              }
            } catch {}
          }
        }
      }
      const cleanedResponse = cleanNavTags(accumulated);
      setAgentChatMessages(prev => [...prev, { role: "assistant", content: cleanedResponse }]);
      setAgentCurrentResponse("");
    } catch {
      setAgentChatMessages(prev => [...prev, { role: "assistant", content: "Sorry, I encountered an error. Please try again." }]);
      setAgentCurrentResponse("");
    }
    setAgentChatStreaming(false);
  };

  const getStandaloneAgents = () => {
    return userAgents.filter((a: any) => !a.parentTemplateId);
  };

  const VOICE_TOPICS = [
    { key: "forecast", label: "Forecast Summary", icon: BarChart, description: "Quota attainment and pipeline categories" },
    { key: "top_deals", label: "Top Deals", icon: TrendingUp, description: "Biggest committed and probable deals" },
    { key: "action_items", label: "Action Items", icon: ClipboardCheck, description: "Open actions, past due, priorities" },
    { key: "at_risk", label: "At-Risk Deals", icon: AlertTriangle, description: "High risk deals needing attention" },
  ];

  const toggleTopic = (key: string) => {
    setSelectedTopics(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const generateBriefing = async (mode: "text" | "voice" | "both") => {
    if (selectedTopics.length === 0 && !customPrompt.trim()) return;
    setBriefingState("generating");
    setBriefingResult(null);
    setBriefingError(null);
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    setVoiceState("idle");
    try {
      const response = await authFetch("/api/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics: selectedTopics, customPrompt: customPrompt.trim().slice(0, 500), outputMode: mode }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || "Failed to generate briefing");
      }
      const data = await response.json();
      setBriefingResult(data);
      setBriefingState("done");
      if (mode === "text" || mode === "both") {
        setBriefingPopoverOpen(true);
      }
      if ((mode === "voice" || mode === "both") && data.audio) {
        playAudioBase64(data.audio);
      }
    } catch (err: any) {
      console.error("Briefing error:", err);
      const msg = err.message || "Could not generate briefing. Please try again.";
      setBriefingError(msg);
      setBriefingState("idle");
    }
  };

  const playAudioBase64 = (base64: string) => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: "audio/mpeg" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => { setVoiceState("idle"); URL.revokeObjectURL(url); };
    audio.onerror = () => { setVoiceState("idle"); URL.revokeObjectURL(url); };
    audio.play();
    setVoiceState("playing");
  };

  const stopAudio = () => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.currentTime = 0; audioRef.current = null; }
    setVoiceState("idle");
  };

  const [viewAsUser, setViewAsUser] = useState<any>(null);
  const [viewAsSearch, setViewAsSearch] = useState("");

  const { data: allUsers = [] } = useQuery<any[]>({
    queryKey: ["/api/admin/users"],
    enabled: user?.role === "admin",
  });

  const viewAsMutation = useMutation({
    mutationFn: async (targetUserId: number | null) => {
      const res = await apiRequest("POST", "/api/admin/view-as", { targetUserId });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.cleared) {
        setViewAsUser(null);
      } else {
        setViewAsUser(data);
      }
      queryClient.invalidateQueries();
    },
  });

  const filteredUsers = allUsers.filter((u: any) => {
    if (!viewAsSearch) return true;
    const search = viewAsSearch.toLowerCase();
    return (
      `${u.firstName} ${u.lastName}`.toLowerCase().includes(search) ||
      u.email.toLowerCase().includes(search)
    );
  });

  const allowedNav = user?.allowedNavItems;
  const isAEPersona = allowedNav && allowedNav.includes("ae-workspace") && !allowedNav.includes("mgr-workspace");
  const navigation = isAEPersona
    ? [
        { name: "AE Workspace", href: "/app/ae-workspace", icon: User, slug: "ae-workspace" },
        { name: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard, slug: "dashboard" },
        { name: "Forecast", href: "/app/forecast", icon: BarChart3, slug: "forecast" },
        { name: "Accounts", href: "/app/ruby", icon: Gem, slug: "accounts" },
        { name: "Mgr Workspace", href: "/app/mgr-workspace", icon: Rocket, slug: "mgr-workspace" },
        { name: "My Actions", href: "/app/my-actions", icon: ClipboardList, slug: "my-actions" },
        { name: "Alerts", href: "/app/alerts", icon: Bell, slug: "alerts" },
      ]
    : [
        { name: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard, slug: "dashboard" },
        { name: "Forecast", href: "/app/forecast", icon: BarChart3, slug: "forecast" },
        { name: "Accounts", href: "/app/ruby", icon: Gem, slug: "accounts" },
        { name: "Mgr Workspace", href: "/app/mgr-workspace", icon: Rocket, slug: "mgr-workspace" },
        { name: "AE Workspace", href: "/app/ae-workspace", icon: User, slug: "ae-workspace" },
        { name: "My Actions", href: "/app/my-actions", icon: ClipboardList, slug: "my-actions" },
        { name: "Alerts", href: "/app/alerts", icon: Bell, slug: "alerts" },
      ];
  const filteredNavigation = (!allowedNav || allowedNav.length === 0)
    ? navigation
    : navigation.filter(item => allowedNav.includes(item.slug));

  const adminNavigation = [
    { name: "Admin Center", href: "/app/admin", icon: Settings },
    { name: "Risk Rules", href: "/app/admin/risk-rules", icon: ShieldAlert },
    { name: "Quotas", href: "/app/admin/quotas", icon: Target },
  ];

  const isAdminActive = adminNavigation.some(item => location === item.href);

  return (
    <div className="flex flex-col min-h-screen w-full bg-background">
      <header className={`border-b border-border/60 bg-background/80 glass sticky top-0 z-50 shrink-0 ${compactLevel === "ultra" ? "h-9" : compact ? "h-10" : "h-13"}`}>
        <div className={`flex items-center h-full gap-1 ${compactLevel === "ultra" ? "px-2" : compact ? "px-3" : "px-5"}`}>
          <Sheet open={briefingOpen} onOpenChange={(open) => { if (!open && briefingState === "generating") return; setBriefingOpen(open); }}>
            <SheetTrigger asChild>
              <button className="flex items-center gap-2.5 mr-6 shrink-0 group cursor-pointer" data-testid="btn-briefing-menu">
                <div className={`size-8 rounded-lg flex items-center justify-center shadow-sm transition-all ${voiceState === "playing" ? "bg-blue-600 animate-pulse" : briefingState === "generating" ? "bg-blue-500" : "bg-foreground"} text-background`}>
                  {briefingState === "generating" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : voiceState === "playing" ? (
                    <Volume2 className="size-4" />
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                    </svg>
                  )}
                </div>
                <span className="font-extrabold text-[15px] tracking-tight hidden sm:inline" data-testid="text-app-name">RevPulse</span>
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[400px] sm:w-[440px] flex flex-col overflow-hidden">
              <SheetHeader className="shrink-0">
                <SheetTitle className="flex items-center gap-2 text-lg">
                  <Briefcase className="size-5" />
                  Briefing Topics
                </SheetTitle>
                <SheetDescription>
                  Choose what to include, then tap the icons in the header.
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto space-y-5 mt-4 pr-1">
                <div>
                  <p className="text-sm font-semibold mb-3">Topics</p>
                  <div className="space-y-2">
                    {VOICE_TOPICS.map(topic => (
                      <label
                        key={topic.key}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${selectedTopics.includes(topic.key) ? "border-blue-500/50 bg-blue-50/50 dark:bg-blue-950/20" : "border-border hover:bg-accent/50"}`}
                        data-testid={`checkbox-topic-${topic.key}`}
                      >
                        <Checkbox
                          checked={selectedTopics.includes(topic.key)}
                          onCheckedChange={() => toggleTopic(topic.key)}
                          className="mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <topic.icon className="size-4 text-muted-foreground shrink-0" />
                            <span className="text-sm font-medium">{topic.label}</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{topic.description}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <Sparkles className="size-4 text-blue-500" />
                    Custom Question
                  </p>
                  <textarea
                    className="w-full rounded-lg border border-border bg-background p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/50 placeholder:text-muted-foreground/60"
                    rows={3}
                    placeholder="e.g., Which deals should I focus on this week?"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    data-testid="input-custom-prompt"
                  />
                </div>

                <div className="rounded-lg bg-accent/40 p-4 space-y-2">
                  <p className="text-xs font-medium text-foreground/70">How to generate</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <ClipboardCheck className="size-3.5 shrink-0" />
                    <span>Tap the document icon for a written executive brief</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Volume2 className="size-3.5 shrink-0" />
                    <span>Tap the speaker icon to hear a voice summary</span>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          <nav className="flex items-center gap-0.5 overflow-x-auto scrollbar-none">
            {filteredNavigation.map((item) => {
              const isActive = location === item.href || location.startsWith(`${item.href}/`);
              return (
                <Link key={item.name} href={item.href}>
                  <button
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-all duration-200 whitespace-nowrap ${
                      isActive
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    }`}
                    data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    <item.icon className="size-[15px]" strokeWidth={isActive ? 2.5 : 2} />
                    <span className="hidden md:inline">{item.name}</span>
                  </button>
                </Link>
              );
            })}

          </nav>

          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className={`h-8 w-8 ${assistOpen ? "text-indigo-600" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => { setAssistOpen(o => !o); setTimeout(() => assistInputRef.current?.focus(), 200); }}
              title="AI Assistant"
              data-testid="btn-header-ai-assistant"
            >
              <MessageCircle className="size-[15px]" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className={`h-8 w-8 relative ${briefingState === "generating" ? "text-blue-500" : briefingResult ? "text-blue-600" : "text-muted-foreground hover:text-foreground"}`}
              disabled={briefingState === "generating"}
              onClick={() => {
                if (briefingResult) { setBriefingPopoverOpen(true); return; }
                setBriefingOpen(false);
                generateBriefing("text");
              }}
              title="Written executive brief"
              data-testid="btn-header-text-briefing"
            >
              {briefingState === "generating" ? <Loader2 className="size-[15px] animate-spin" /> : <ClipboardCheck className="size-[15px]" />}
              {briefingResult && briefingResult.sections.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 size-2 bg-blue-500 rounded-full" />
              )}
            </Button>

            <Dialog open={briefingPopoverOpen} onOpenChange={setBriefingPopoverOpen}>
              <DialogContent className="max-w-[80vw] w-[80vw] max-h-[85vh] overflow-y-auto rounded-2xl p-0 gap-0" data-testid="briefing-dialog">
                {briefingResult ? (
                  <div className="p-8 sm:p-10">
                    <div className="border-b border-border/30 pb-5 mb-6">
                      <h2 className="text-xl font-bold tracking-tight" style={{ fontFamily: "'Outfit', sans-serif" }}>Executive Brief</h2>
                      <p className="text-[12px] text-muted-foreground mt-1.5 tracking-wide uppercase">
                        {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                    <div className="space-y-6">
                      {briefingResult.sections.map((section, i) => (
                        <div key={i} data-testid={`briefing-section-${i}`}>
                          <h3 className="text-[13px] font-semibold text-foreground/70 uppercase tracking-wider mb-2.5">{section.title}</h3>
                          <p className="text-[14px] text-foreground/90 leading-[1.75] whitespace-pre-wrap">{section.text}</p>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-border/30 mt-6 pt-4 flex items-center justify-between">
                      <p className="text-[11px] text-muted-foreground/50 italic">Prepared by RevPulse AI</p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-[11px] gap-1.5"
                        onClick={() => { setBriefingPopoverOpen(false); setBriefingResult(null); generateBriefing("text"); }}
                        data-testid="btn-regenerate-brief"
                      >
                        <Loader2 className={`size-3 ${briefingState === "generating" ? "animate-spin" : ""}`} />
                        Regenerate
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="p-10 text-center space-y-3">
                    <Loader2 className="size-8 animate-spin text-blue-500 mx-auto" />
                    <p className="text-sm font-medium text-muted-foreground">Preparing your executive brief...</p>
                    <p className="text-xs text-muted-foreground/60">Analyzing your revenue data...</p>
                  </div>
                )}
              </DialogContent>
            </Dialog>

            <Button
              variant="ghost"
              size="icon"
              className={`h-8 w-8 relative ${voiceState === "playing" ? "text-blue-500" : briefingState === "generating" ? "text-blue-500/50" : "text-muted-foreground hover:text-foreground"}`}
              disabled={briefingState === "generating" || (selectedTopics.length === 0 && !customPrompt.trim())}
              onClick={() => {
                if (voiceState === "playing") { stopAudio(); return; }
                setBriefingOpen(false);
                generateBriefing("voice");
              }}
              title={voiceState === "playing" ? "Stop voice briefing" : "Play voice briefing"}
              data-testid="btn-header-voice-briefing"
            >
              {voiceState === "playing" ? <Square className="size-[13px]" /> : <Volume2 className="size-[15px]" />}
            </Button>

            <div className="w-px h-5 bg-border/60 mx-1" />

            <Link href="/app/alerts">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground relative" data-testid="btn-alerts-top">
                <Bell className="size-[15px]" />
                <span className="absolute top-1.5 right-1.5 size-1.5 bg-red-500 rounded-full"></span>
              </Button>
            </Link>

            <div className="w-px h-5 bg-border/60 mx-1" />

            <div className="relative">
              <button
                onClick={() => { setAiSearchOpen(!aiSearchOpen); setTimeout(() => aiInputRef.current?.focus(), 100); }}
                className={`flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium transition-all ${aiSearchOpen ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
                data-testid="btn-ai-agent-search"
              >
                <Bot className="size-[15px]" />
                <span className="hidden lg:inline">AI Agent</span>
              </button>

              {aiSearchOpen && (
                <div className="absolute right-0 top-10 w-[540px] bg-background border border-border rounded-xl shadow-xl z-50 overflow-hidden" data-testid="ai-agent-panel">
                  <div className="flex items-center justify-between px-3 pt-3 pb-0">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => { setAgentPanelTab("personalize"); setAiResult(null); setExecutingTool(null); setRunningAgent(null); }}
                        className={`h-8 px-3 rounded-t-md text-xs font-medium border-b-2 transition-all ${agentPanelTab === "personalize" ? "border-indigo-500 text-indigo-700 dark:text-indigo-300 bg-muted/30" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                        data-testid="tab-personalize"
                      >
                        Personalize
                      </button>
                      <button
                        onClick={() => { setAgentPanelTab("create"); setAiResult(null); setExecutingTool(null); setRunningAgent(null); }}
                        className={`h-8 px-3 rounded-t-md text-xs font-medium border-b-2 transition-all ${agentPanelTab === "create" ? "border-indigo-500 text-indigo-700 dark:text-indigo-300 bg-muted/30" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                        data-testid="tab-create"
                      >
                        Create New Agent
                      </button>
                    </div>
                    <button onClick={() => { setAiSearchOpen(false); setExecutingTool(null); setToolError(null); setRunningAgent(null); }} className="p-1.5 rounded-md text-muted-foreground hover:bg-accent" data-testid="btn-ai-agent-close">
                      <X className="size-3.5" />
                    </button>
                  </div>

                  <div className="px-3 py-1.5 border-t border-border/30 bg-muted/10 flex items-center gap-2">
                    <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">Context:</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300" data-testid="page-context-badge">
                      {getPageContext().label}
                      {getPageContext().entityName && ` - ${getPageContext().entityName}`}
                    </span>
                  </div>

                  {toolError && (
                    <div className="mx-3 mt-2 p-2.5 rounded-lg text-xs bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300 flex items-start gap-2" data-testid="tool-error">
                      <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium mb-0.5">Cannot run this tool here</p>
                        <p className="text-[11px]">{toolError}</p>
                      </div>
                      <button onClick={() => setToolError(null)} className="ml-auto shrink-0 p-0.5 hover:bg-amber-100 dark:hover:bg-amber-800/30 rounded">
                        <X className="size-3" />
                      </button>
                    </div>
                  )}

                  {runningAgent && (
                    <div className="flex flex-col" style={{ height: "420px" }}>
                      <div className="flex items-center justify-between px-3 py-2 border-t border-border/50 bg-emerald-50/50 dark:bg-emerald-900/10">
                        <div className="flex items-center gap-2">
                          <Bot className="size-3.5 text-emerald-600" />
                          <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">{runningAgent.name}</span>
                        </div>
                        <button onClick={() => setRunningAgent(null)} className="text-[10px] text-muted-foreground hover:text-foreground px-2 py-0.5 rounded hover:bg-muted" data-testid="btn-close-agent-chat">
                          Back
                        </button>
                      </div>
                      <div ref={agentChatScrollRef} className="flex-1 overflow-y-auto px-3 py-2 space-y-3" data-testid="agent-chat-messages">
                        {agentChatMessages.length === 0 && !agentChatStreaming && (
                          <div className="text-center py-8 text-muted-foreground">
                            <Bot className="size-8 mx-auto mb-2 opacity-30" />
                            <p className="text-xs">Ask <span className="font-medium">{runningAgent.name}</span> anything</p>
                            <p className="text-[10px] mt-1 opacity-70">This agent is aware of the page context you're currently viewing</p>
                          </div>
                        )}
                        {agentChatMessages.map((msg, i) => (
                          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                            <div className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${msg.role === "user" ? "bg-indigo-600 text-white" : "bg-muted/60 border border-border/30"}`}>
                              <div className="whitespace-pre-wrap">{msg.content}</div>
                            </div>
                          </div>
                        ))}
                        {agentChatStreaming && agentCurrentResponse && (
                          <div className="flex justify-start">
                            <div className="max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed bg-muted/60 border border-border/30">
                              <div className="whitespace-pre-wrap">{agentCurrentResponse}</div>
                            </div>
                          </div>
                        )}
                        {agentChatStreaming && !agentCurrentResponse && (
                          <div className="flex justify-start">
                            <div className="rounded-xl px-3 py-2 bg-muted/60 border border-border/30">
                              <div className="flex items-center gap-1">
                                <div className="size-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                                <div className="size-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                                <div className="size-1.5 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="border-t border-border/50 p-2.5">
                        <div className="flex items-center gap-2">
                          <input
                            value={agentChatInput}
                            onChange={e => setAgentChatInput(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendAgentMessage(); } }}
                            placeholder={`Ask ${runningAgent.name}...`}
                            className="flex-1 h-8 text-xs rounded-lg bg-muted/50 border border-border/50 px-3 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                            disabled={agentChatStreaming}
                            data-testid="input-agent-chat"
                          />
                          <button
                            onClick={sendAgentMessage}
                            disabled={!agentChatInput.trim() || agentChatStreaming}
                            className="h-8 px-3 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                            data-testid="btn-send-agent-message"
                          >
                            <Send className="size-3" />
                            Send
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {!runningAgent && executingTool && (
                    <div className="p-3 border-t border-border/50">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-xs font-semibold flex items-center gap-1.5">
                          <Sparkles className="size-3 text-indigo-500" />
                          Run: {AVAILABLE_TOOLS.find(t => t.id === executingTool.tool)?.label}
                        </h4>
                        <button onClick={() => setExecutingTool(null)} className="text-[10px] text-muted-foreground hover:text-foreground">Back</button>
                      </div>
                      <textarea
                        value={toolContext}
                        onChange={e => setToolContext(e.target.value)}
                        placeholder="Provide context (e.g., account name, deal details, meeting agenda)..."
                        rows={3}
                        className="w-full text-xs rounded-lg bg-muted/50 border border-border/50 p-2.5 mb-2 focus:outline-none focus:ring-1 focus:ring-indigo-400 resize-none"
                        data-testid="input-tool-context"
                      />
                      <button
                        onClick={runTool}
                        disabled={toolStreaming}
                        className="w-full h-8 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
                        data-testid="btn-run-tool"
                      >
                        {toolStreaming ? <Loader2 className="size-3 animate-spin" /> : <Send className="size-3" />}
                        {toolStreaming ? "Generating..." : "Run Tool"}
                      </button>
                      {toolResult && (
                        <div className="mt-2 max-h-[250px] overflow-y-auto p-3 rounded-lg bg-muted/30 border border-border/30">
                          <pre className="text-xs whitespace-pre-wrap text-foreground leading-relaxed" data-testid="tool-result">{toolResult}</pre>
                        </div>
                      )}
                    </div>
                  )}

                  {!executingTool && agentPanelTab === "personalize" && (
                    <div className="p-3 border-t border-border/50">
                      <select
                        value={selectedTemplateId ?? ""}
                        onChange={e => { setSelectedTemplateId(e.target.value ? parseInt(e.target.value) : null); setChatMessages([]); setChatCurrentResponse(""); setAiResult(null); }}
                        className="w-full h-8 text-xs rounded-md bg-muted/50 border border-border/50 px-2 mb-2 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                        data-testid="select-parent-template"
                      >
                        <option value="">Select a parent agent template...</option>
                        {adminTemplates.filter((t: any) => t.isActive).map((t: any) => (
                          <option key={t.id} value={t.id}>{t.name} ({t.category})</option>
                        ))}
                      </select>

                      <input
                        value={personalizeAgentName}
                        onChange={e => setPersonalizeAgentName(e.target.value)}
                        placeholder="Name your personalized agent (optional)..."
                        className="w-full h-8 text-xs rounded-md bg-muted/50 border border-border/50 px-2.5 mb-2 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                        data-testid="input-personalize-agent-name"
                      />

                      <div className="flex items-center gap-1 mb-2">
                        <button onClick={() => setAiMode("direct")} className={`flex items-center gap-1.5 h-7 px-3 rounded-md text-[11px] font-medium transition-all ${aiMode === "direct" ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"}`} data-testid="btn-mode-direct">
                          <Send className="size-3" />Direct Input
                        </button>
                        <button onClick={() => setAiMode("chat")} className={`flex items-center gap-1.5 h-7 px-3 rounded-md text-[11px] font-medium transition-all ${aiMode === "chat" ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300" : "text-muted-foreground hover:text-foreground hover:bg-muted/50"}`} data-testid="btn-mode-chat">
                          <MessageCircle className="size-3" />AI Assist
                        </button>
                      </div>

                      {aiMode === "chat" && chatMessages.length > 0 && (
                        <div ref={chatScrollRef} className="max-h-[180px] overflow-y-auto mb-2 space-y-2 border border-border/30 rounded-lg p-2 bg-muted/20" data-testid="chat-messages">
                          {chatMessages.map((msg, i) => (
                            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                              <div className={`max-w-[85%] px-3 py-2 rounded-lg text-xs leading-relaxed ${msg.role === "user" ? "bg-indigo-600 text-white" : "bg-muted text-foreground"}`}>
                                <span className="whitespace-pre-wrap">{msg.content}</span>
                              </div>
                            </div>
                          ))}
                          {chatStreaming && chatCurrentResponse && (
                            <div className="flex justify-start">
                              <div className="max-w-[85%] px-3 py-2 rounded-lg text-xs leading-relaxed bg-muted text-foreground">
                                <span className="whitespace-pre-wrap">{chatCurrentResponse}</span>
                                <span className="inline-block w-1.5 h-3.5 bg-indigo-500 animate-pulse ml-0.5 -mb-0.5 rounded-sm" />
                              </div>
                            </div>
                          )}
                          {chatStreaming && !chatCurrentResponse && (
                            <div className="flex justify-start"><div className="px-3 py-2 rounded-lg bg-muted"><Loader2 className="size-3 animate-spin text-indigo-500" /></div></div>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <div className="flex-1 relative">
                          <input ref={aiInputRef} value={aiQuery} onChange={e => setAiQuery(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") { aiMode === "direct" ? sendImproveAgent() : sendChatMessage(); } }}
                            placeholder={!selectedTemplateId ? "Select a template first..." : aiMode === "direct" ? "Personalize this agent..." : "Ask how to customize this agent..."}
                            disabled={!selectedTemplateId || (aiMode === "direct" && aiGenerating) || (aiMode === "chat" && chatStreaming)}
                            className="w-full h-9 pl-3 pr-10 rounded-lg bg-muted/50 border border-border/50 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 disabled:opacity-50"
                            data-testid="input-ai-agent-query" />
                          <button onClick={() => aiMode === "direct" ? sendImproveAgent() : sendChatMessage()}
                            disabled={(aiMode === "direct" ? aiGenerating : chatStreaming) || !aiQuery.trim() || !selectedTemplateId}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 disabled:opacity-30 disabled:cursor-not-allowed"
                            data-testid="btn-ai-agent-send">
                            {(aiMode === "direct" ? aiGenerating : chatStreaming) ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                          </button>
                        </div>
                      </div>

                      {aiMode === "chat" && chatMessages.length > 0 && !chatStreaming && (
                        <button onClick={applyFromChat} disabled={aiGenerating || !chatMessages.some(m => m.role === "assistant")}
                          className="mt-2 w-full h-8 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center gap-1.5 transition-colors"
                          data-testid="btn-apply-chat-suggestion">
                          {aiGenerating ? <Loader2 className="size-3 animate-spin" /> : <Check className="size-3" />}
                          Apply & Create Personalized Agent
                        </button>
                      )}

                      {aiGenerating && aiMode === "direct" && (
                        <div className="mt-2 flex items-center gap-2 text-xs text-indigo-600"><Loader2 className="size-3 animate-spin" />Generating personalized agent...</div>
                      )}

                      {aiResult && (
                        <div className={`mt-2 p-2.5 rounded-lg text-xs ${aiResult.success ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400" : "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400"}`} data-testid="ai-agent-result">
                          {aiResult.success ? <Check className="size-3 inline mr-1" /> : <AlertTriangle className="size-3 inline mr-1" />}
                          {aiResult.message}
                        </div>
                      )}
                    </div>
                  )}

                  {!executingTool && agentPanelTab === "create" && (
                    <div className="p-3 border-t border-border/50 space-y-2">
                      <input value={newAgentName} onChange={e => setNewAgentName(e.target.value)}
                        placeholder="Agent name..."
                        className="w-full h-8 text-xs rounded-md bg-muted/50 border border-border/50 px-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                        data-testid="input-new-agent-name" />
                      <input value={newAgentDesc} onChange={e => setNewAgentDesc(e.target.value)}
                        placeholder="Short description..."
                        className="w-full h-8 text-xs rounded-md bg-muted/50 border border-border/50 px-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                        data-testid="input-new-agent-desc" />
                      <textarea value={newAgentPrompt} onChange={e => setNewAgentPrompt(e.target.value)}
                        placeholder="Agent instructions / prompt (what should this agent do?)..."
                        rows={3}
                        className="w-full text-xs rounded-md bg-muted/50 border border-border/50 p-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-400 resize-none"
                        data-testid="input-new-agent-prompt" />

                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Attach Tools</p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {AVAILABLE_TOOLS.map(tool => (
                            <button key={tool.id} onClick={() => toggleTool(tool.id)}
                              className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all ${newAgentTools.includes(tool.id) ? "border-indigo-300 bg-indigo-50 dark:border-indigo-700 dark:bg-indigo-900/20" : "border-border/50 hover:border-border hover:bg-muted/30"}`}
                              data-testid={`tool-toggle-${tool.id}`}>
                              <div className={`size-5 rounded flex items-center justify-center text-[10px] ${newAgentTools.includes(tool.id) ? "bg-indigo-600 text-white" : "bg-muted text-muted-foreground"}`}>
                                {newAgentTools.includes(tool.id) ? <Check className="size-3" /> : <span>{tool.label.charAt(0)}</span>}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[11px] font-medium">{tool.label}</p>
                                <p className="text-[9px] text-muted-foreground truncate">{tool.description}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      <button onClick={createStandaloneAgent} disabled={!newAgentName.trim() || aiGenerating}
                        className="w-full h-9 rounded-lg text-xs font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-1.5 transition-colors"
                        data-testid="btn-create-standalone-agent">
                        {aiGenerating ? <Loader2 className="size-3 animate-spin" /> : <Bot className="size-3.5" />}
                        Create Agent {newAgentTools.length > 0 && `(${newAgentTools.length} tool${newAgentTools.length > 1 ? "s" : ""})`}
                      </button>

                      {aiResult && (
                        <div className={`p-2.5 rounded-lg text-xs ${aiResult.success ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400" : "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400"}`} data-testid="ai-agent-result-create">
                          {aiResult.success ? <Check className="size-3 inline mr-1" /> : <AlertTriangle className="size-3 inline mr-1" />}
                          {aiResult.message}
                        </div>
                      )}
                    </div>
                  )}

                  {!executingTool && !runningAgent && (
                    <div className="max-h-[280px] overflow-y-auto border-t border-border/30">
                      <div className="p-3">
                        <h4 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Agent Library</h4>

                        {getStandaloneAgents().length > 0 && (
                          <div className="mb-3">
                            <p className="text-[10px] font-medium text-muted-foreground mb-1">My Custom Agents</p>
                            {getStandaloneAgents().map((agent: any) => (
                              <div key={agent.id} className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-muted/50 group mb-0.5" data-testid={`standalone-agent-${agent.id}`}>
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <Bot className="size-3.5 text-emerald-500 shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[11px] font-medium truncate">{agent.name}</p>
                                    {agent.description && <p className="text-[9px] text-muted-foreground truncate">{agent.description}</p>}
                                    {agent.tools && agent.tools.length > 0 && (
                                      <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                        {agent.tools.map((t: string) => (
                                          <button key={t} onClick={() => executeAgentTool(agent.id, t)}
                                            className="px-1.5 py-0.5 rounded text-[8px] font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 hover:bg-indigo-200 dark:hover:bg-indigo-800/40 transition-colors cursor-pointer"
                                            data-testid={`btn-run-${t}-${agent.id}`}>
                                            {AVAILABLE_TOOLS.find(at => at.id === t)?.label || t}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button onClick={() => startAgentChat(agent.id, agent.name)}
                                    className="p-1.5 rounded-md hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
                                    title="Run agent"
                                    data-testid={`btn-run-agent-${agent.id}`}>
                                    <Play className="size-3.5 text-emerald-600" />
                                  </button>
                                  <button onClick={(e) => { e.stopPropagation(); deleteAgentMutation.mutate(agent.id); }}
                                    className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20 opacity-0 group-hover:opacity-100 transition-opacity"
                                    data-testid={`btn-delete-agent-${agent.id}`}>
                                    <Trash2 className="size-3 text-red-400" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {adminTemplates.filter((t: any) => t.isActive).length > 0 && (
                          <p className="text-[10px] font-medium text-muted-foreground mb-1">Templates</p>
                        )}
                        {adminTemplates.filter((t: any) => t.isActive).map((template: any) => {
                          const nested = getNestedAgents(template.id);
                          const isExpanded = expandedTemplates.has(template.id);
                          return (
                            <div key={template.id} className="mb-1" data-testid={`template-row-${template.id}`}>
                              <button onClick={() => toggleTemplateExpand(template.id)}
                                className={`w-full flex items-center gap-2 py-2 px-2.5 rounded-lg text-left transition-colors ${selectedTemplateId === template.id ? "bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800" : "hover:bg-muted/50"}`}
                                data-testid={`btn-expand-template-${template.id}`}>
                                <ChevronDown className={`size-3.5 text-muted-foreground shrink-0 transition-transform ${isExpanded ? "" : "-rotate-90"}`} />
                                <Sparkles className="size-3.5 text-indigo-500 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <p className="text-xs font-semibold truncate">{template.name}</p>
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">{template.category}</span>
                                    {nested.length > 0 && <span className="px-1.5 py-0.5 rounded-full text-[9px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">{nested.length}</span>}
                                  </div>
                                  <p className="text-[10px] text-muted-foreground truncate mt-0.5">{template.description}</p>
                                </div>
                              </button>
                              {isExpanded && (
                                <div className="ml-6 mt-0.5 space-y-0.5 border-l-2 border-indigo-200 dark:border-indigo-800 pl-3 pb-1">
                                  {nested.length === 0 && <p className="text-[10px] text-muted-foreground py-1.5 italic">No personalized agents yet.</p>}
                                  {nested.map((agent: any) => (
                                    <div key={agent.id} className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-muted/50 group" data-testid={`nested-agent-${agent.id}`}>
                                      <div className="flex items-center gap-2 min-w-0 flex-1">
                                        <Bot className="size-3 text-indigo-400 shrink-0" />
                                        <div className="min-w-0">
                                          <p className="text-[11px] font-medium truncate">{agent.name}</p>
                                          {agent.description && <p className="text-[9px] text-muted-foreground truncate">{agent.description}</p>}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-0.5 shrink-0">
                                        <button onClick={() => startAgentChat(agent.id, agent.name)}
                                          className="p-1 rounded-md hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-colors"
                                          title="Run agent"
                                          data-testid={`btn-run-agent-${agent.id}`}>
                                          <Play className="size-3 text-emerald-600" />
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); deleteAgentMutation.mutate(agent.id); }}
                                          className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20 opacity-0 group-hover:opacity-100 transition-opacity"
                                          data-testid={`btn-delete-agent-${agent.id}`}>
                                          <Trash2 className="size-3 text-red-400" />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="w-px h-5 bg-border/60 mx-1" />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 gap-2 px-2 hover:bg-accent" data-testid="btn-user-menu">
                  <Avatar className="h-6 w-6 ring-1 ring-border">
                    <AvatarFallback className="text-[10px] font-bold">{userInitials}</AvatarFallback>
                  </Avatar>
                  <span className="hidden lg:inline text-[13px] font-semibold">{userFullName}</span>
                  <ChevronDown className="size-3 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-semibold">{userFullName}</p>
                    <p className="text-xs text-muted-foreground">{user?.email || ""}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="gap-2 cursor-pointer" data-testid="menu-theme">
                    {resolved === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
                    Theme
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-36">
                    <DropdownMenuItem onClick={() => setTheme("light")} className="gap-2 cursor-pointer" data-testid="menu-theme-light">
                      <Sun className="size-4" />
                      Light
                      {theme === "light" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setTheme("dark")} className="gap-2 cursor-pointer" data-testid="menu-theme-dark">
                      <Moon className="size-4" />
                      Dark
                      {theme === "dark" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setTheme("system")} className="gap-2 cursor-pointer" data-testid="menu-theme-system">
                      <Monitor className="size-4" />
                      System
                      {theme === "system" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className="gap-2 cursor-pointer" data-testid="menu-density">
                    <Minimize2 className="size-4" />
                    Density
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-40">
                    <DropdownMenuItem onClick={() => setCompactLevel("standard")} className="gap-2 cursor-pointer" data-testid="menu-density-standard">
                      <Maximize2 className="size-4" />
                      Standard
                      {compactLevel === "standard" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setCompactLevel("compact")} className="gap-2 cursor-pointer" data-testid="menu-density-compact">
                      <Minimize2 className="size-4" />
                      Compact
                      {compactLevel === "compact" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setCompactLevel("ultra")} className="gap-2 cursor-pointer" data-testid="menu-density-ultra">
                      <Minimize2 className="size-4" />
                      Ultra Compact
                      {compactLevel === "ultra" && <Check className="size-3 ml-auto" />}
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                <DropdownMenuItem onClick={toggleTicker} className="gap-2 cursor-pointer" data-testid="menu-ticker-toggle">
                  <TicketCheck className="size-4" />
                  {tickerVisible ? "Hide Deal Ticker" : "Show Deal Ticker"}
                </DropdownMenuItem>

                {user?.role === "admin" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="gap-2 cursor-pointer" data-testid="menu-view-as">
                        <Eye className="size-4" />
                        {viewAsUser ? `Viewing: ${viewAsUser.persona?.name || `User #${viewAsUser.viewAsUserId}`}` : "View As"}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="w-72 p-0">
                        <div className="p-2 border-b">
                          <Input
                            placeholder="Search users..."
                            value={viewAsSearch}
                            onChange={e => setViewAsSearch(e.target.value)}
                            className="h-8 text-sm"
                            data-testid="input-view-as-search"
                            onClick={e => e.stopPropagation()}
                            onKeyDown={e => e.stopPropagation()}
                          />
                        </div>
                        {viewAsUser && (
                          <div className="p-1 border-b">
                            <DropdownMenuItem onClick={() => viewAsMutation.mutate(null)} className="gap-2 cursor-pointer text-xs" data-testid="btn-reset-view-as">
                              <User className="size-3.5" />
                              Reset to My View
                            </DropdownMenuItem>
                          </div>
                        )}
                        <div className="max-h-[250px] overflow-y-auto p-1">
                          {filteredUsers.map((u: any) => (
                            <DropdownMenuItem
                              key={u.id}
                              onClick={() => viewAsMutation.mutate(u.id)}
                              className="cursor-pointer flex items-center gap-2"
                              data-testid={`btn-view-as-user-${u.id}`}
                            >
                              <div className="flex flex-col">
                                <span className="text-sm font-medium">{u.firstName} {u.lastName}</span>
                                <span className="text-xs text-muted-foreground">{u.email}</span>
                              </div>
                            </DropdownMenuItem>
                          ))}
                        </div>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </>
                )}

                {user?.role === "admin" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger className="gap-2 cursor-pointer" data-testid="menu-admin">
                        <Settings className="size-4" />
                        Admin
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent className="w-48">
                        {adminNavigation.map((item) => (
                          <DropdownMenuItem key={item.name} asChild>
                            <Link href={item.href} className="flex items-center gap-2 cursor-pointer">
                              <item.icon className="size-4" />
                              {item.name}
                            </Link>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </>
                )}

                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="cursor-pointer gap-2" data-testid="menu-logout">
                  <LogOut className="size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {viewAsUser && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-1.5 flex items-center justify-between text-xs" data-testid="banner-view-as">
          <span className="flex items-center gap-2">
            <Eye className="h-3.5 w-3.5 text-amber-600" />
            Viewing as: <span className="font-semibold">{viewAsUser.persona?.name || `User #${viewAsUser.viewAsUserId}`}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={() => viewAsMutation.mutate(null)} className="text-xs h-6" data-testid="btn-exit-view-as">
            Exit View As
          </Button>
        </div>
      )}

      <main className="flex-1 overflow-y-auto" style={compactLevel === "ultra" ? { zoom: 0.65 } : compactLevel === "compact" ? { zoom: 0.8 } : undefined}>
        <div className={compactLevel === "ultra"
          ? "p-1 md:p-2 max-w-full mx-auto w-full space-y-1"
          : compactLevel === "compact"
          ? "p-2 md:p-3 max-w-full mx-auto w-full space-y-2"
          : `p-4 md:p-6 mx-auto w-full space-y-4 ${location === "/app/forecast/builder" ? "max-w-full" : "max-w-[1800px]"}`
        }>
          {children}
        </div>
      </main>

      {tickerVisible && <div className="h-[68px] shrink-0" />}
      {tickerVisible && <ClosedDealTicker />}

      {assistOpen && (
        <div className="fixed top-0 right-0 bottom-0 w-[380px] z-[60] flex flex-col bg-background border-l border-border/60 shadow-2xl" data-testid="ai-assistant-panel">
          <div className="flex items-center justify-between px-4 h-12 border-b border-border/60 shrink-0">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-indigo-500" />
              <span className="text-[14px] font-bold tracking-tight">RevPulse AI</span>
            </div>
            <div className="flex items-center gap-1">
              {assistMessages.length > 0 && (
                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={() => setAssistMessages([])} title="Clear chat" data-testid="btn-assist-clear">
                  <Trash2 className="size-3.5" />
                </Button>
              )}
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={() => setAssistOpen(false)} data-testid="btn-assist-close">
                <X className="size-4" />
              </Button>
            </div>
          </div>

          <div ref={assistScrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {assistMessages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center px-6">
                <div className="size-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 flex items-center justify-center mb-4">
                  <Sparkles className="size-6 text-indigo-500" />
                </div>
                <h3 className="text-[15px] font-bold mb-2">Ask anything about your data</h3>
                <p className="text-[12px] text-muted-foreground leading-relaxed mb-6">I have access to your pipeline, deals, accounts, and actions — scoped to your role and territory.</p>
                <div className="space-y-2 w-full">
                  {["What's my pipeline summary?", "Which deals are at risk?", "Show my top accounts by iARR"].map((q, i) => (
                    <button key={i} className="w-full text-left px-3 py-2.5 text-[12px] rounded-lg border border-border/60 hover:bg-accent/50 transition-colors cursor-pointer" onClick={() => { sendAssistSuggestion(q); }} data-testid={`btn-assist-suggestion-${i}`}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {assistMessages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed ${msg.role === "user" ? "bg-indigo-600 text-white rounded-br-md" : "bg-muted/60 text-foreground rounded-bl-md"}`}>
                  {msg.role === "assistant" ? (
                    <div className="whitespace-pre-wrap">{msg.content || (assistStreaming && i === assistMessages.length - 1 ? <span className="inline-flex gap-1"><span className="size-1.5 bg-muted-foreground/40 rounded-full animate-bounce" /><span className="size-1.5 bg-muted-foreground/40 rounded-full animate-bounce [animation-delay:150ms]" /><span className="size-1.5 bg-muted-foreground/40 rounded-full animate-bounce [animation-delay:300ms]" /></span> : "")}</div>
                  ) : msg.content}
                </div>
              </div>
            ))}
          </div>

          <div className="shrink-0 border-t border-border/60 p-3">
            <div className="flex gap-2">
              <Input
                ref={assistInputRef}
                value={assistInput}
                onChange={e => setAssistInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendAssistMessage(); } }}
                placeholder="Ask about your pipeline, deals, accounts..."
                className="flex-1 h-9 text-[13px]"
                disabled={assistStreaming}
                data-testid="input-assist-chat"
              />
              <Button size="icon" className="h-9 w-9 shrink-0 bg-indigo-600 hover:bg-indigo-700" onClick={sendAssistMessage} disabled={assistStreaming || !assistInput.trim()} data-testid="btn-assist-send">
                {assistStreaming ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function formatDollar(n: number) {
  const abs = Math.abs(n);
  let formatted: string;
  if (abs >= 1_000_000) formatted = `$${(abs / 1_000_000).toFixed(1)}M`;
  else if (abs >= 1_000) formatted = `$${(abs / 1_000).toFixed(0)}K`;
  else formatted = `$${abs.toFixed(0)}`;
  return n < 0 ? `(${formatted})` : formatted;
}

function ClosedDealTicker() {
  const { data } = useQuery<{ deals: any[]; timeframeValue: number; timeframeUnit: string }>({
    queryKey: ["/api/ticker/closed-deals"],
    refetchInterval: 60_000,
  });

  const deals = data?.deals ?? [];
  const tf = data ? `${data.timeframeValue}${data.timeframeUnit === "hours" ? "h" : "d"}` : "";

  if (deals.length === 0) {
    return (
      <div className="fixed bottom-0 left-0 right-0 h-[68px] bg-foreground text-background overflow-hidden z-50 flex items-center justify-center" data-testid="ticker-bar">
        <span className="text-[12px] text-background/60 font-medium">No closed deals in the last {tf || "7d"}</span>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 h-[68px] bg-foreground text-background overflow-hidden z-50 flex items-center" data-testid="ticker-bar">
      <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-foreground to-transparent z-10 pointer-events-none" />
      <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-foreground to-transparent z-10 pointer-events-none" />

      <div className="shrink-0 flex items-center gap-1.5 px-4 z-20 bg-foreground border-r border-background/20 h-full">
        <TrendingUp className="size-4 text-emerald-400" />
        <span className="text-[12px] font-bold uppercase tracking-wider text-emerald-400">Closed {tf}</span>
      </div>

      <div className="ticker-animate flex whitespace-nowrap">
        {[...Array(2)].map((_, dup) => (
          <span key={dup} className="flex items-center">
            {deals.map((deal, i) => (
              <span key={`${dup}-${i}`} className="inline-flex items-center gap-4 px-6 border-r border-background/10 h-[68px]">
                <span className="flex flex-col leading-tight">
                  <span className="text-[12px] font-bold truncate max-w-[180px]">{deal.accountName}</span>
                  <span className="text-[10px] text-background/60 truncate max-w-[180px]">
                    {[deal.territory, deal.ae].filter(Boolean).join(" · ") || "—"}
                  </span>
                </span>
                <span className="text-[13px] font-extrabold text-emerald-400">{formatDollar(deal.amount)}</span>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

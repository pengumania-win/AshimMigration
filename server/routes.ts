import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage, db } from "./storage";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { z } from "zod";
import OpenAI from "openai";
import { eq, and, or, ilike } from "drizzle-orm";
import { accountFunctionalAssignments, opportunitySnapshots, employees, opportunities } from "@shared/schema";
import { Resend } from "resend";

import {
  isClosedWon, isChurn, isClosed, isOpen,
  safeFloat, safeInt, safeBool,
  getOppIarr, excelSerialToDate,
  getFiscalQuarterRange, oppInQuarterRange, parseCloseDate,
  MONTH_ABBR_TO_NUM, FORECAST_CATEGORIES,
} from "@shared/constants";

import {
  hashPassword, comparePasswords, autoLoginDemoUser,
  requireAuth, requireAdmin,
  getTerritoryScope, buildTerritoryFilter,
  getEffectiveScopeLevel, applyTerritoryScopeToOpps,
  getScopedAccountKeys, getUserPersonaInfo,
  getPersonaScopedAccountKeys, computeActionPriority,
  buildBillingSegmentIarrMap, getAmountWithBillingSegments,
  mapUploadHeaders,
  UPLOAD_HEADER_MAP, NORMALIZED_HEADER_MAP, ALPHANUM_HEADER_MAP,
  normalizeHeader, alphanumOnly,
  buildScopedDataContext,
  type BillingSegmentIarrMap,
} from "./routeHelpers";

declare module "express-session" {
  interface SessionData {
    userId: number;
    tenantId: number;
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const PgStore = connectPgSimple(session);

  app.set("trust proxy", 1);

  app.use(
    session({
      store: new PgStore({
        conString: process.env.DATABASE_URL,
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || "revpulse-secret-key-change-in-prod",
      resave: false,
      saveUninitialized: true,
      proxy: true,
      cookie: {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: "auto" as any,
        sameSite: "lax",
      },
    })
  );

  const tokenSessionMap = new Map<string, string>();

  function generateAuthToken(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let token = '';
    for (let i = 0; i < 64; i++) {
      token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return token;
  }

  app.use("/api", (req, res, next) => {
    const authToken = req.headers["x-auth-token"] as string;
    if (authToken && !req.session?.userId) {
      const sessionId = tokenSessionMap.get(authToken);
      if (sessionId) {
        const store = req.sessionStore;
        store.get(sessionId, (err: any, sessionData: any) => {
          if (!err && sessionData && sessionData.userId) {
            req.session.userId = sessionData.userId;
            req.session.tenantId = sessionData.tenantId;
            if (sessionData.viewAsUserId) {
              (req.session as any).viewAsUserId = sessionData.viewAsUserId;
            }
          }
          next();
        });
        return;
      }
    }
    next();
  });

  // ---- AUTH ROUTES ----

  app.post("/api/auth/register", async (req, res) => {
    try {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(6),
        firstName: z.string().min(1),
        lastName: z.string().min(1),
      });
      const data = schema.parse(req.body);

      const existing = await storage.getUserByEmail(data.email);
      if (existing) {
        return res.status(400).json({ message: "Email already registered" });
      }

      const tenant = await storage.createTenant({ name: `${data.firstName}'s Org` });

      const user = await storage.createUser({
        email: data.email,
        password: await hashPassword(data.password),
        firstName: data.firstName,
        lastName: data.lastName,
        role: "admin",
        tenantId: tenant.id,
      });

      req.session.userId = user.id;
      req.session.tenantId = tenant.id;

      const authToken = generateAuthToken();
      req.session.save((err) => {
        if (err) {
          console.error("Session save error:", err);
          return res.status(500).json({ message: "Session error" });
        }
        tokenSessionMap.set(authToken, req.sessionID);
        res.status(201).json({
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          tenantId: user.tenantId,
          authToken,
        });
      });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Register error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const schema = z.object({
        email: z.string().email(),
        password: z.string(),
      });
      const data = schema.parse(req.body);

      const user = await storage.getUserByEmail(data.email);
      if (!user || !(await comparePasswords(data.password, user.password))) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      req.session.userId = user.id;
      req.session.tenantId = user.tenantId || 0;

      const authToken = generateAuthToken();
      let allowedNavItems: string[] = [];
      if (user.tenantId) {
        const assignment = await storage.getUserPersonaAssignment(user.id, user.tenantId);
        if (assignment) {
          const persona = await storage.getPersona(assignment.personaId);
          if (persona && persona.allowedNavItems) {
            allowedNavItems = persona.allowedNavItems;
          }
        }
      }

      req.session.save((err) => {
        if (err) {
          console.error("Session save error:", err);
          return res.status(500).json({ message: "Session error" });
        }
        tokenSessionMap.set(authToken, req.sessionID);
        res.json({
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          tenantId: user.tenantId,
          authToken,
          allowedNavItems,
        });
      });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    const authToken = req.headers["x-auth-token"] as string;
    if (authToken) {
      tokenSessionMap.delete(authToken);
    }
    req.session.destroy((err) => {
      if (err) return res.status(500).json({ message: "Logout failed" });
      res.json({ message: "Logged out" });
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    await autoLoginDemoUser(req);
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    let allowedNavItems: string[] = [];
    if (user.tenantId) {
      const assignment = await storage.getUserPersonaAssignment(user.id, user.tenantId);
      if (assignment) {
        const persona = await storage.getPersona(assignment.personaId);
        if (persona && persona.allowedNavItems) {
          allowedNavItems = persona.allowedNavItems;
        }
      }
    }
    res.json({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      tenantId: user.tenantId,
      allowedNavItems,
    });
  });

  const FILTERABLE_COLUMNS: { key: string; dbCol: string; label: string }[] = [
    { key: "territoryUltimateGeo", dbCol: "territory_ultimate_geo", label: "Territory Geo" },
    { key: "territoryArea", dbCol: "territory_area", label: "Territory Area" },
    { key: "territoryRegion", dbCol: "territory_region", label: "Territory Region" },
    { key: "stage", dbCol: "stage", label: "Stage" },
    { key: "forecastCategory", dbCol: "forecast_category", label: "Forecast Category" },
    { key: "type", dbCol: "type", label: "Type" },
    { key: "dealType", dbCol: "deal_type", label: "Deal Type" },
    { key: "dealSubType", dbCol: "deal_sub_type", label: "Deal Sub Type" },
    { key: "accountName", dbCol: "account_name", label: "Account Name" },
    { key: "ultimateParentName", dbCol: "ultimate_parent_name", label: "Ultimate Parent" },
    { key: "billingCycle", dbCol: "billing_cycle", label: "Billing Cycle" },
    { key: "iArrCurrency", dbCol: "i_arr_currency", label: "iARR Currency" },
  ];

  // ---- USER LISTING (for dropdowns / selectors) ----

  app.get("/api/users/list", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const allUsers = await storage.getUsersByTenant(tenantId);
      const result = allUsers.map(u => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        role: u.role,
      }));
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.get("/api/users/by-persona", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const [allUsers, allPersonas, assignments] = await Promise.all([
        storage.getUsersByTenant(tenantId),
        storage.getPersonas(tenantId),
        storage.getUserPersonaAssignments(tenantId),
      ]);
      const userMap = new Map(allUsers.map(u => [u.id, u]));
      const personaMap = new Map(allPersonas.map(p => [p.id, p.name]));
      const result: Record<string, { personaId: number; personaName: string; users: { id: number; firstName: string; lastName: string; email: string }[] }> = {};
      for (const p of allPersonas) {
        result[String(p.id)] = { personaId: p.id, personaName: p.name, users: [] };
      }
      const assignedUserIds = new Set<number>();
      for (const a of assignments) {
        if (!a.isActive) continue;
        assignedUserIds.add(a.userId);
        const key = String(a.personaId);
        if (!result[key]) {
          const pName = personaMap.get(a.personaId) || "Unknown";
          result[key] = { personaId: a.personaId, personaName: pName, users: [] };
        }
        const u = userMap.get(a.userId);
        if (u && !result[key].users.some(x => x.id === u.id)) {
          result[key].users.push({ id: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email });
        }
      }
      const unassigned = allUsers.filter(u => !assignedUserIds.has(u.id));
      if (unassigned.length > 0) {
        result["unassigned"] = { personaId: 0, personaName: "Unassigned", users: unassigned.map(u => ({ id: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email })) };
      }
      res.json(Object.values(result));
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ---- DASHBOARD / KPI ROUTES ----

  app.get("/api/dashboard/kpis", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let opps = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);

      for (const col of FILTERABLE_COLUMNS) {
        const vals = req.query[col.key];
        if (vals) {
          const arr = String(vals).split(",").map(v => v.trim()).filter(Boolean);
          if (arr.length > 0) {
            opps = opps.filter(o => arr.includes(String((o as any)[col.key] ?? "")));
          }
        }
      }

      const allBillingSegments = await storage.getBillingSegments(tenantId);
      const bsIarrMap = buildBillingSegmentIarrMap(allBillingSegments);
      const getAmount = (o: any) => getAmountWithBillingSegments(o, bsIarrMap);
      const closedWon = opps.filter(o => o.forecastCategory === "Closed" || (isClosedWon(o.stage) && !o.forecastCategory)).reduce((s, o) => s + getAmount(o), 0);
      const commit = opps.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + getAmount(o), 0);
      const probable = opps.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getAmount(o), 0);
      const upside = opps.filter(o => o.forecastCategory === "Pipeline" || o.forecastCategory === "Upside" || o.forecastCategory === "Best Case").reduce((s, o) => s + getAmount(o), 0);
      const pipeline = opps.filter(o => o.forecastCategory !== "Closed" && o.forecastCategory !== "Omitted").reduce((s, o) => s + getAmount(o), 0);

      const quotas = await storage.getQuotas(tenantId);
      const totalQuota = quotas.reduce((s, q) => s + q.q1, 0) || 2500000;

      const prediction = closedWon + commit + probable;
      const gap = Math.max(0, totalQuota - prediction);

      const MONTH_MAP: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
      let myCall: number | null = null;
      try {
        const tenant = await storage.getTenant(tenantId);
        const fyStart = MONTH_MAP[(tenant?.fiscalYearStart || "jan").toLowerCase()] ?? 0;
        const now = new Date();
        const cm = now.getMonth();
        const cy = now.getFullYear();
        const fy = cm >= fyStart ? (fyStart === 0 ? cy : cy + 1) : (fyStart === 0 ? cy : cy);
        const msSinceFY = cm >= fyStart ? cm - fyStart : 12 - fyStart + cm;
        const cq = Math.floor(msSinceFY / 3) + 1;
        const currentQuarter = `Q${cq}-FY${fy}`;
        let entries = await storage.getForecastEntries(tenantId, currentQuarter);

        const isGlobalScope = !scope;
        const hasTerrFilters = !!(req.query.territoryUltimateGeo || req.query.territoryArea || req.query.territoryRegion);

        const matchingTerritoryIds = new Set<string>();
        for (const o of opps) {
          const geo = (o as any).territoryUltimateGeo || "Unassigned";
          const area = (o as any).territoryArea || "Unassigned";
          const region = (o as any).territoryRegion || "Unassigned";
          matchingTerritoryIds.add(`geo-${geo}`);
          matchingTerritoryIds.add(`area-${geo}|${area}`);
          matchingTerritoryIds.add(`region-${geo}|${area}|${region}`);
        }

        if (isGlobalScope && !hasTerrFilters) {
          if (entries.length > 0) {
            const geoEntries = entries.filter(e => e.territoryId.startsWith("geo-"));
            if (geoEntries.length > 0) {
              myCall = geoEntries.reduce((s, e) => s + (e.manualForecast || 0), 0);
            } else {
              myCall = entries.reduce((s, e) => s + (e.manualForecast || 0), 0);
            }
          }
        } else {
          const scopeLevel = getEffectiveScopeLevel(scope);
          const allowedPrefixes: string[] = [];
          if (scopeLevel === "area") {
            allowedPrefixes.push("area-", "region-");
          } else if (scopeLevel === "region") {
            allowedPrefixes.push("region-");
          } else {
            allowedPrefixes.push("geo-", "area-", "region-");
          }

          const scopeMatched = entries.filter(e =>
            matchingTerritoryIds.has(e.territoryId) &&
            allowedPrefixes.some(p => e.territoryId.startsWith(p))
          );

          if (scopeMatched.length > 0) {
            const rootPrefix = allowedPrefixes[0];
            const rootMatched = scopeMatched.filter(e => e.territoryId.startsWith(rootPrefix));
            if (rootMatched.length > 0) {
              myCall = rootMatched.reduce((s, e) => s + (e.manualForecast || 0), 0);
            } else {
              myCall = scopeMatched.reduce((s, e) => s + (e.manualForecast || 0), 0);
            }
          } else {
            let qOpps = opps;
            const qRange = getFiscalQuarterRange(currentQuarter, (tenant?.fiscalYearStart || "jan").toLowerCase());
            if (qRange) {
              qOpps = qOpps.filter(o => oppInQuarterRange(o, qRange));
            }
            const cwBooked = qOpps.filter(o => o.stage === "Closed Won Booked").reduce((s, o) => s + getOppIarr(o), 0);
            const cwPending = qOpps.filter(o => o.stage === "Closed Won Pending").reduce((s, o) => s + getOppIarr(o), 0);
            const cw = cwBooked + cwPending;
            const remaining = qOpps.filter(o => o.stage !== "Closed Won Booked" && o.stage !== "Closed Won Pending" && isOpen(o.stage));
            const commitForecast = remaining.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + getOppIarr(o), 0);
            const probableForecast = remaining.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getOppIarr(o), 0);
            myCall = cw + commitForecast + probableForecast;
          }
        }
      } catch (_) {}

      res.json({
        quota: totalQuota,
        closedWon,
        commit,
        probable,
        upside,
        pipeline,
        gap,
        prediction,
        myCall,
      });
    } catch (err) {
      console.error("KPI error:", err);
      res.status(500).json({ message: "Failed to load KPIs" });
    }
  });

  app.get("/api/dashboard/call-history", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const quarter = req.query.quarter as string | undefined;
      const scope = await getTerritoryScope(req);
      const userId = req.session.userId!;

      const filters: { submittedById?: number; geo?: string; area?: string; region?: string } = {};
      if (scope) {
        filters.submittedById = userId;
      }

      const history = await storage.getForecastCallHistory(tenantId, quarter, Object.keys(filters).length > 0 ? filters : undefined);

      const chartData = history.map(h => ({
        id: h.id,
        date: h.submittedAt ? new Date(h.submittedAt).toISOString() : null,
        callAmount: h.callAmount,
        closedWon: h.closedWon,
        committed: h.committed,
        probable: h.probable,
        upside: h.upside,
        keyDeals: h.keyDeals,
        assumptions: h.assumptions,
        submittedBy: h.submittedByName,
        territoryScope: h.territoryScope,
      })).filter(h => h.date !== null);

      res.json(chartData);
    } catch (err) {
      console.error("Call history error:", err);
      res.status(500).json({ message: "Failed to load call history" });
    }
  });

  app.post("/api/dashboard/call-summary", requireAuth, async (req, res) => {
    try {
      const { callAmount, closedWon, committed, probable, upside, keyDeals, assumptions, quota, prediction } = req.body;

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const prompt = `You are a revenue intelligence analyst. Summarize the latest forecast estimate in 2-3 concise sentences for an executive audience. Be specific with numbers.

Forecast Call: $${(callAmount || 0).toLocaleString()}
Closed Won: $${(closedWon || 0).toLocaleString()}
Committed: $${(committed || 0).toLocaleString()}
Probable: $${(probable || 0).toLocaleString()}
Upside: $${(upside || 0).toLocaleString()}
Mathematical Forecast: $${(prediction || 0).toLocaleString()}
Quota: $${(quota || 0).toLocaleString()}
Key Deals: ${keyDeals || "None specified"}
Assumptions: ${assumptions || "None specified"}

Provide a brief, sharp executive summary of this forecast position. Include risk/opportunity signals.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_completion_tokens: 200,
      });

      res.json({ summary: response.choices[0]?.message?.content || "Unable to generate summary." });
    } catch (err) {
      console.error("Call summary error:", err);
      res.status(500).json({ message: "Failed to generate summary" });
    }
  });

  app.get("/api/dashboard/trend", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const snapshots = await storage.getKpiSnapshots(tenantId);
      res.json(snapshots);
    } catch (err) {
      res.status(500).json({ message: "Failed to load trend" });
    }
  });

  app.get("/api/dashboard/at-risk", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let opps = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);

      for (const col of FILTERABLE_COLUMNS) {
        const vals = req.query[col.key];
        if (vals) {
          const arr = String(vals).split(",").map(v => v.trim()).filter(Boolean);
          if (arr.length > 0) {
            opps = opps.filter(o => arr.includes(String((o as any)[col.key] ?? "")));
          }
        }
      }

      const atRisk = opps
        .filter(o => o.riskScore > 60 && isOpen(o.stage))
        .sort((a, b) => b.riskScore - a.riskScore)
        .slice(0, 5);
      res.json(atRisk);
    } catch (err) {
      res.status(500).json({ message: "Failed to load at-risk deals" });
    }
  });

  const buildTopicSummary = async (topic: string, tenantId: number, opps: any[], getAmount: (o: any) => number, fmt: (v: number) => string) => {
    if (topic === "forecast") {
      const closedWon = opps.filter(o => o.forecastCategory === "Closed" || (isClosedWon(o.stage) && !o.forecastCategory)).reduce((s, o) => s + getAmount(o), 0);
      const commit = opps.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + getAmount(o), 0);
      const probable = opps.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getAmount(o), 0);
      const upside = opps.filter(o => o.forecastCategory === "Pipeline" || o.forecastCategory === "Upside" || o.forecastCategory === "Best Case").reduce((s, o) => s + getAmount(o), 0);
      const quotas = await storage.getQuotas(tenantId);
      const totalQuota = quotas.reduce((s, q) => s + q.q1, 0) || 2500000;
      const totalForecast = closedWon + commit + probable;
      const gap = Math.max(0, totalQuota - totalForecast);
      const attainment = totalQuota > 0 ? Math.round((totalForecast / totalQuota) * 100) : 0;
      return { title: "Forecast Summary", text: `Total forecast stands at ${fmt(totalForecast)}, which is ${attainment}% of your ${fmt(totalQuota)} quota. Closed won is ${fmt(closedWon)}. Committed pipeline is ${fmt(commit)}. Probable pipeline is ${fmt(probable)}. Upside is ${fmt(upside)}. ${gap > 0 ? `You have a gap of ${fmt(gap)} to close to hit quota.` : `You are on track to exceed quota.`}` };
    } else if (topic === "top_deals") {
      const topDeals = opps.filter(o => isOpen(o.stage) && (o.forecastCategory === "Commit" || o.forecastCategory === "Probable")).sort((a, b) => getAmount(b) - getAmount(a)).slice(0, 10);
      if (topDeals.length === 0) return { title: "Top Deals", text: "No deals currently tagged as committed or probable in your pipeline." };
      return { title: "Top Deals", text: `Your top ${topDeals.length} deals: ${topDeals.map((d, i) => `${i + 1}. ${d.name} with ${d.customerName} at ${fmt(getAmount(d))}, tagged ${d.forecastCategory}`).join(". ")}.` };
    } else if (topic === "action_items") {
      const allActions = await storage.getAllDealActions(tenantId);
      const assignments = await storage.getAccountFunctionalAssignments(tenantId);
      const openActions = allActions.filter((a: any) => a.status !== "completed");
      const openAssignments = assignments.filter((a: any) => a.status !== "completed");
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const pastDueActions = openActions.filter((a: any) => a.needByDate && new Date(a.needByDate) < today);
      const pastDueAssignments = openAssignments.filter((a: any) => a.needByDate && new Date(a.needByDate) < today);
      const totalPastDue = pastDueActions.length + pastDueAssignments.length;
      const p1 = openActions.filter((a: any) => a.priority === "P1").length + openAssignments.filter((a: any) => a.priority === "P1").length;
      const p2 = openActions.filter((a: any) => a.priority === "P2").length + openAssignments.filter((a: any) => a.priority === "P2").length;
      return { title: "Action Items", text: `You have ${openActions.length} open deal actions and ${openAssignments.length} open account assignments. ${totalPastDue > 0 ? `${totalPastDue} items are past due and need immediate attention.` : "No items are past due."} ${p1 > 0 ? `${p1} critical P1 items require urgent attention.` : ""} ${p2 > 0 ? `${p2} high priority P2 items are pending.` : ""}` };
    } else if (topic === "at_risk") {
      const atRiskDeals = opps.filter(o => o.riskScore > 60 && isOpen(o.stage)).sort((a, b) => b.riskScore - a.riskScore).slice(0, 5);
      if (atRiskDeals.length === 0) return { title: "At-Risk Deals", text: "No deals are currently flagged as high risk. Your pipeline looks healthy." };
      return { title: "At-Risk Deals", text: `You have ${atRiskDeals.length} deals flagged at risk. ${atRiskDeals.map(d => `${d.name} with ${d.customerName}, risk score ${d.riskScore}, valued at ${fmt(getAmount(d))}`).join(". ")}. Please review these deals and take corrective action.` };
    }
    return { title: topic, text: "" };
  };

  app.post("/api/briefing", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const body = req.body || {};
      const validTopics = ["forecast", "top_deals", "action_items", "at_risk"];
      const validModes = ["text", "voice", "both"];
      const topics: string[] = Array.isArray(body.topics) ? body.topics.filter((t: string) => validTopics.includes(t)) : [];
      const customPrompt: string = typeof body.customPrompt === "string" ? body.customPrompt.slice(0, 500) : "";
      const outputMode: "text" | "voice" | "both" = validModes.includes(body.outputMode) ? body.outputMode : "text";
      if (topics.length === 0 && !customPrompt.trim()) {
        return res.status(400).json({ message: "Select at least one topic or enter a custom question." });
      }
      const scope = await getTerritoryScope(req);
      const opps = applyTerritoryScopeToOpps(await storage.getOpportunities(tenantId), scope);
      const allBillingSegments = await storage.getBillingSegments(tenantId);
      const bsIarrMap = buildBillingSegmentIarrMap(allBillingSegments);
      const getAmount = (o: any) => getAmountWithBillingSegments(o, bsIarrMap);
      const fmt = (v: number) => {
        const abs = Math.abs(v);
        if (abs >= 1000000) return `$${(v / 1000000).toFixed(1)} million`;
        if (abs >= 1000) return `$${(v / 1000).toFixed(0)} thousand`;
        return `$${v.toFixed(0)}`;
      };

      const sections: { title: string; text: string }[] = [];
      for (const topic of topics) {
        const section = await buildTopicSummary(topic, tenantId, opps, getAmount, fmt);
        if (section.text) sections.push(section);
      }

      if (customPrompt.trim()) {
        const closedWon = opps.filter(o => o.forecastCategory === "Closed" || (isClosedWon(o.stage) && !o.forecastCategory)).reduce((s, o) => s + getAmount(o), 0);
        const commit = opps.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + getAmount(o), 0);
        const probable = opps.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getAmount(o), 0);
        const openDeals = opps.filter(o => isOpen(o.stage));
        const atRiskDeals = opps.filter(o => o.riskScore > 60 && isOpen(o.stage));
        const allActions = await storage.getAllDealActions(tenantId);
        const openActions = allActions.filter((a: any) => a.status !== "completed");

        const dataContext = `Data context: ${opps.length} total opportunities, ${openDeals.length} open deals, ${fmt(closedWon)} closed won, ${fmt(commit)} committed, ${fmt(probable)} probable, ${atRiskDeals.length} at-risk deals, ${openActions.length} open action items.`;

        const { openai: chatOpenai } = await import("./replit_integrations/audio/client");
        const aiResponse = await chatOpenai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: `You are a revenue intelligence analyst. Provide a concise, data-driven briefing section based on the user's question. Use the data context provided. Be specific with numbers. Keep it under 150 words. ${dataContext}` },
            { role: "user", content: customPrompt },
          ],
          max_tokens: 300,
        });
        const aiText = aiResponse.choices[0]?.message?.content || "Unable to generate custom summary.";
        sections.push({ title: "Custom Analysis", text: aiText });
      }

      const fullText = sections.map(s => `**${s.title}**\n${s.text}`).join("\n\n");
      const spokenText = sections.map(s => `${s.title}. ${s.text}`).join(" ");

      if (outputMode === "voice" || outputMode === "both") {
        const { openai: ttsOpenai } = await import("./replit_integrations/audio/client");
        const ttsResponse = await ttsOpenai.audio.speech.create({
          model: "tts-1",
          voice: "nova",
          input: spokenText,
          response_format: "mp3",
        });
        const audioBuffer = Buffer.from(await ttsResponse.arrayBuffer());
        const audioBase64 = audioBuffer.toString("base64");
        res.json({ sections, fullText, audio: audioBase64 });
      } else {
        res.json({ sections, fullText });
      }
    } catch (err) {
      console.error("Briefing error:", err);
      res.status(500).json({ message: "Failed to generate briefing" });
    }
  });

  app.get("/api/voice-summary", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const topic = (req.query.topic as string) || "forecast";
      const scope = await getTerritoryScope(req);
      const opps = applyTerritoryScopeToOpps(await storage.getOpportunities(tenantId), scope);
      const allBillingSegments = await storage.getBillingSegments(tenantId);
      const bsIarrMap = buildBillingSegmentIarrMap(allBillingSegments);
      const getAmount = (o: any) => getAmountWithBillingSegments(o, bsIarrMap);
      const fmt = (v: number) => {
        const abs = Math.abs(v);
        if (abs >= 1000000) return `$${(v / 1000000).toFixed(1)} million`;
        if (abs >= 1000) return `$${(v / 1000).toFixed(0)} thousand`;
        return `$${v.toFixed(0)}`;
      };

      let summaryText = "";

      if (topic === "forecast") {
        const closedWon = opps.filter(o => o.forecastCategory === "Closed" || (isClosedWon(o.stage) && !o.forecastCategory)).reduce((s, o) => s + getAmount(o), 0);
        const commit = opps.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + getAmount(o), 0);
        const probable = opps.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getAmount(o), 0);
        const upside = opps.filter(o => o.forecastCategory === "Pipeline" || o.forecastCategory === "Upside" || o.forecastCategory === "Best Case").reduce((s, o) => s + getAmount(o), 0);
        const quotas = await storage.getQuotas(tenantId);
        const totalQuota = quotas.reduce((s, q) => s + q.q1, 0) || 2500000;
        const totalForecast = closedWon + commit + probable;
        const gap = Math.max(0, totalQuota - totalForecast);
        const attainment = totalQuota > 0 ? Math.round((totalForecast / totalQuota) * 100) : 0;
        summaryText = `Here is your executive forecast summary. ` +
          `Total forecast stands at ${fmt(totalForecast)}, which is ${attainment} percent of your ${fmt(totalQuota)} quota. ` +
          `Closed won is ${fmt(closedWon)}. Committed pipeline is ${fmt(commit)}. Probable pipeline is ${fmt(probable)}. Upside is ${fmt(upside)}. ` +
          (gap > 0 ? `You have a gap of ${fmt(gap)} to close to hit quota. ` : `You are on track to exceed quota. `);
      } else if (topic === "top_deals") {
        const topDeals = opps
          .filter(o => isOpen(o.stage) && (o.forecastCategory === "Commit" || o.forecastCategory === "Probable"))
          .sort((a, b) => getAmount(b) - getAmount(a))
          .slice(0, 10);
        if (topDeals.length === 0) {
          summaryText = "You have no deals currently tagged as committed or probable in your pipeline.";
        } else {
          summaryText = `Here are your top ${topDeals.length} deals. ` +
            topDeals.map((d, i) => `Number ${i + 1}: ${d.name} with ${d.customerName} at ${fmt(getAmount(d))}, tagged ${d.forecastCategory}`).join(". ") + ".";
        }
      } else if (topic === "action_items") {
        const allActions = await storage.getAllDealActions(tenantId);
        const assignments = await storage.getAccountFunctionalAssignments(tenantId);
        const openActions = allActions.filter((a: any) => a.status !== "completed");
        const openAssignments = assignments.filter((a: any) => a.status !== "completed");
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const pastDueActions = openActions.filter((a: any) => a.needByDate && new Date(a.needByDate) < today);
        const pastDueAssignments = openAssignments.filter((a: any) => a.needByDate && new Date(a.needByDate) < today);
        const totalPastDue = pastDueActions.length + pastDueAssignments.length;
        const p1Actions = openActions.filter((a: any) => a.priority === "P1").length + openAssignments.filter((a: any) => a.priority === "P1").length;
        const p2Actions = openActions.filter((a: any) => a.priority === "P2").length + openAssignments.filter((a: any) => a.priority === "P2").length;
        summaryText = `Here is your action items summary. ` +
          `You have ${openActions.length} open deal actions and ${openAssignments.length} open account assignments. ` +
          (totalPastDue > 0 ? `${totalPastDue} items are past due and need immediate attention. ` : `No items are past due. `) +
          (p1Actions > 0 ? `${p1Actions} critical P1 items require urgent attention. ` : "") +
          (p2Actions > 0 ? `${p2Actions} high priority P2 items are pending. ` : "");
      } else if (topic === "at_risk") {
        const atRiskDeals = opps
          .filter(o => o.riskScore > 60 && isOpen(o.stage))
          .sort((a, b) => b.riskScore - a.riskScore)
          .slice(0, 5);
        if (atRiskDeals.length === 0) {
          summaryText = "No deals are currently flagged as high risk. Your pipeline looks healthy.";
        } else {
          summaryText = `You have ${atRiskDeals.length} deals flagged at risk. ` +
            atRiskDeals.map(d => `${d.name} with ${d.customerName}, risk score ${d.riskScore}, valued at ${fmt(getAmount(d))}`).join(". ") + ". " +
            "Please review these deals and take corrective action.";
        }
      } else if (topic === "full_briefing") {
        const closedWon = opps.filter(o => o.forecastCategory === "Closed" || (isClosedWon(o.stage) && !o.forecastCategory)).reduce((s, o) => s + getAmount(o), 0);
        const commit = opps.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + getAmount(o), 0);
        const probable = opps.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getAmount(o), 0);
        const quotas = await storage.getQuotas(tenantId);
        const totalQuota = quotas.reduce((s, q) => s + q.q1, 0) || 2500000;
        const totalForecast = closedWon + commit + probable;
        const attainment = totalQuota > 0 ? Math.round((totalForecast / totalQuota) * 100) : 0;
        const topDeals = opps.filter(o => isOpen(o.stage) && (o.forecastCategory === "Commit" || o.forecastCategory === "Probable")).sort((a, b) => getAmount(b) - getAmount(a)).slice(0, 5);
        const atRiskDeals = opps.filter(o => o.riskScore > 60 && isOpen(o.stage)).sort((a, b) => b.riskScore - a.riskScore).slice(0, 3);
        const allActions = await storage.getAllDealActions(tenantId);
        const assignments = await storage.getAccountFunctionalAssignments(tenantId);
        const openActions = allActions.filter((a: any) => a.status !== "completed");
        const openAssignments = assignments.filter((a: any) => a.status !== "completed");
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const totalPastDue = openActions.filter((a: any) => a.needByDate && new Date(a.needByDate) < today).length + openAssignments.filter((a: any) => a.needByDate && new Date(a.needByDate) < today).length;
        summaryText = `Good morning. Here is your full executive briefing. ` +
          `Forecast stands at ${fmt(totalForecast)}, ${attainment} percent of your ${fmt(totalQuota)} quota. ` +
          (topDeals.length > 0 ? `Your top deals are: ${topDeals.slice(0, 3).map(d => `${d.name} at ${fmt(getAmount(d))}`).join(", ")}. ` : "") +
          (atRiskDeals.length > 0 ? `${atRiskDeals.length} deals are at risk, led by ${atRiskDeals[0].name} at risk score ${atRiskDeals[0].riskScore}. ` : "No deals at risk. ") +
          `You have ${openActions.length + openAssignments.length} open action items` +
          (totalPastDue > 0 ? `, ${totalPastDue} of which are past due. ` : ". ") +
          "Have a productive day.";
      } else {
        summaryText = "Sorry, I didn't understand that topic. Please try forecast, top deals, action items, at risk deals, or full briefing.";
      }

      const { openai: ttsOpenai } = await import("./replit_integrations/audio/client");
      const ttsResponse = await ttsOpenai.audio.speech.create({
        model: "tts-1",
        voice: "nova",
        input: summaryText,
        response_format: "mp3",
      });
      const audioBuffer = Buffer.from(await ttsResponse.arrayBuffer());

      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Content-Length", audioBuffer.length);
      res.send(audioBuffer);
    } catch (err) {
      console.error("Voice summary error:", err);
      res.status(500).json({ message: "Failed to generate voice summary" });
    }
  });

  // ---- EMPLOYEE SEARCH ----

  app.get("/api/employees/search", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const q = (req.query.q as string || "").trim();
      if (q.length < 1) return res.json([]);
      const searchPattern = `%${q}%`;
      const results = await db.select({
        id: employees.id,
        fullName: employees.fullName,
        emailPrimaryWork: employees.emailPrimaryWork,
        workerId: employees.workerId,
        businessTitle: employees.businessTitle,
      }).from(employees)
        .where(and(
          eq(employees.tenantId, tenantId),
          or(
            ilike(employees.fullName, searchPattern),
            ilike(employees.emailPrimaryWork, searchPattern),
            ilike(employees.workerId, searchPattern),
          )
        ))
        .limit(20);
      res.json(results);
    } catch (err) {
      res.status(500).json({ message: "Failed to search employees" });
    }
  });

  // ---- PIPELINE / OPPORTUNITIES ----

  app.get("/api/opportunities", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let opps = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);
      res.json(opps);
    } catch (err) {
      res.status(500).json({ message: "Failed to load opportunities" });
    }
  });

  app.get("/api/opportunities/:id", requireAuth, async (req, res) => {
    try {
      const opp = await storage.getOpportunity(parseInt(req.params.id));
      if (!opp) return res.status(404).json({ message: "Deal not found" });
      res.json(opp);
    } catch (err) {
      res.status(500).json({ message: "Failed to load deal" });
    }
  });

  app.patch("/api/opportunities/:id", requireAuth, async (req, res) => {
    try {
      const updated = await storage.updateOpportunity(parseInt(req.params.id), req.body);
      if (!updated) return res.status(404).json({ message: "Deal not found" });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update deal" });
    }
  });

  // ---- DEAL DETAIL SUB-RESOURCES ----

  app.get("/api/opportunities/:id/activities", requireAuth, async (req, res) => {
    try {
      const acts = await storage.getActivities(parseInt(req.params.id));
      res.json(acts);
    } catch (err) {
      res.status(500).json({ message: "Failed to load activities" });
    }
  });

  app.get("/api/opportunities/:id/notes", requireAuth, async (req, res) => {
    try {
      const notes = await storage.getDealNotes(parseInt(req.params.id));
      res.json(notes);
    } catch (err) {
      res.status(500).json({ message: "Failed to load notes" });
    }
  });

  app.post("/api/opportunities/:id/notes", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      const note = await storage.createDealNote({
        tenantId: req.session.tenantId!,
        opportunityId: parseInt(req.params.id),
        content: req.body.content,
        authorName: user ? `${user.firstName} ${user.lastName}` : "Unknown",
      });
      res.status(201).json(note);
    } catch (err) {
      res.status(500).json({ message: "Failed to create note" });
    }
  });

  app.get("/api/opportunities/:id/history", requireAuth, async (req, res) => {
    try {
      const history = await storage.getDealHistory(parseInt(req.params.id));
      res.json(history);
    } catch (err) {
      res.status(500).json({ message: "Failed to load history" });
    }
  });

  // ---- FORECAST ----

  app.get("/api/forecast/filter-options", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let opps: any[] = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);
      const options: Record<string, string[]> = {};
      for (const col of FILTERABLE_COLUMNS) {
        const vals = new Set<string>();
        for (const o of opps) {
          const v = (o as any)[col.key];
          if (v != null && v !== "") vals.add(String(v));
        }
        options[col.key] = Array.from(vals).sort();
      }
      const effectiveLevel = getEffectiveScopeLevel(scope);
      res.json({ columns: FILTERABLE_COLUMNS.map(c => ({ key: c.key, label: c.label })), options, scopeLevel: effectiveLevel });
    } catch (err) {
      res.status(500).json({ message: "Failed to load filter options" });
    }
  });

  const ENRICHABLE_FIELDS = ["territoryUltimateGeo", "territoryArea", "territoryRegion", "type", "dealType", "dealSubType", "billingCycle", "iArrCurrency", "ownerName", "status", "customerName", "customerNumber", "accountName", "ultimateParentName"];

  async function enrichSnapshotData(snapshotOpps: any[], tenantId: number): Promise<any[]> {
    const liveOpps = await storage.getOpportunities(tenantId);
    const lookup = new Map<string, any>();
    for (const o of liveOpps) {
      if (o.opportunityId) lookup.set(o.opportunityId, o);
    }
    return snapshotOpps.map(o => {
      const live = o.opportunityId ? lookup.get(o.opportunityId) : null;
      if (!live) return o;
      const enriched = { ...o };
      for (const field of ENRICHABLE_FIELDS) {
        if ((enriched[field] == null || enriched[field] === "") && live[field] != null) {
          enriched[field] = live[field];
        }
      }
      return enriched;
    });
  }

  function applyOppFilters(opps: any[], query: Record<string, any>): any[] {
    let filtered = opps;
    for (const col of FILTERABLE_COLUMNS) {
      const paramVal = query[`filter_${col.key}`];
      if (paramVal) {
        const values = Array.isArray(paramVal) ? paramVal : String(paramVal).split(",");
        if (values.length > 0 && values[0] !== "") {
          filtered = filtered.filter(o => {
            const v = (o as any)[col.key];
            return v != null && values.includes(String(v));
          });
        }
      }
    }
    return filtered;
  }

  app.get("/api/forecast/territories", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const quarterParam = req.query.quarter as string | undefined;
      const tenant = await storage.getTenant(tenantId);
      const fiscalStart = tenant?.fiscalYearStart || "jan";

      const territories = await storage.getForecastTerritories(tenantId);
      let opps = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);
      const allQuotas = await storage.getQuotas(tenantId);

      if (quarterParam) {
        const range = getFiscalQuarterRange(quarterParam, fiscalStart);
        if (range) {
          opps = opps.filter(o => oppInQuarterRange(o, range));
        }
      }

      opps = applyOppFilters(opps, req.query as Record<string, any>);

      function getDescendantIds(tid: string): string[] {
        const children = territories.filter(t => t.parentTerritoryId === tid);
        const ids: string[] = [tid];
        for (const c of children) {
          ids.push(...getDescendantIds(c.territoryId));
        }
        return ids;
      }

      const computeBuckets = (tOpps: any[]) => {
        const closedWonBooked = tOpps.filter(o => o.stage === "Closed Won Booked").reduce((s, o) => s + getOppIarr(o), 0);
        const cwp = tOpps.filter(o => o.stage === "Closed Won Pending").reduce((s, o) => s + getOppIarr(o), 0);
        const closedWon = closedWonBooked + cwp;
        const remaining = tOpps.filter(o => o.stage !== "Closed Won Booked" && o.stage !== "Closed Won Pending" && isOpen(o.stage));
        const committed = remaining.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + getOppIarr(o), 0);
        const probable = remaining.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getOppIarr(o), 0);
        const upside = remaining.filter(o => o.forecastCategory === "Upside").reduce((s, o) => s + getOppIarr(o), 0);
        const discovery = remaining.filter(o => o.forecastCategory === "Discovery").reduce((s, o) => s + getOppIarr(o), 0);
        const totalPipeline = committed + probable + upside + discovery;
        const mathForecast = closedWon + committed + probable;
        return { closedWonBooked, cwp, closedWon, committed, probable, upside, discovery, totalPipeline, mathForecast };
      };

      const territoriesMatchOpps = territories.length > 0 && opps.some(o => {
        return territories.some(t =>
          (o.territoryRegion && o.territoryRegion === t.territoryId) ||
          (o.territoryArea && o.territoryArea === t.territoryId) ||
          (o.territoryUltimateGeo && o.territoryUltimateGeo === t.territoryId)
        );
      });

      let enriched: any[];

      if (territoriesMatchOpps) {
        const scopeLevel = getEffectiveScopeLevel(scope);
        const levelHierarchy = ["global", "geo", "area", "region", "territory"];
        const scopeIdx = levelHierarchy.indexOf(scopeLevel);

        let scopeRootIds: Set<string> | null = null;
        if (scope) {
          const rootVal = scope.area || scope.geo || scope.region || scope.territory;
          if (rootVal) {
            const rootTerritory = territories.find(t => t.territoryId === rootVal || t.name === rootVal);
            if (rootTerritory) {
              const allDescendants = getDescendantIds(rootTerritory.territoryId);
              scopeRootIds = new Set(allDescendants);
            }
          }
        }

        let filteredTerritories = territories;
        if (scopeRootIds) {
          filteredTerritories = territories.filter(t => scopeRootIds!.has(t.territoryId));
          const rootTerr = filteredTerritories.find(t => !scopeRootIds!.has(t.parentTerritoryId || ""));
          if (rootTerr) {
            filteredTerritories = filteredTerritories.map(t =>
              t.territoryId === rootTerr.territoryId ? { ...t, parentTerritoryId: null } : t
            );
          }
        }

        const leafTerritoryIds = new Set(
          filteredTerritories
            .filter(t => !filteredTerritories.some(c => c.parentTerritoryId === t.territoryId))
            .map(t => t.territoryId)
        );

        const territoryOppMap = new Map<string, any[]>();
        enriched = filteredTerritories.map(t => {
          const descendantIds = getDescendantIds(t.territoryId);
          const tOpps = opps.filter(o => {
            if (o.territoryRegion && descendantIds.includes(o.territoryRegion)) return true;
            if (o.territoryArea && descendantIds.includes(o.territoryArea)) return true;
            if (o.territoryUltimateGeo && descendantIds.includes(o.territoryUltimateGeo)) return true;
            return false;
          });
          if (leafTerritoryIds.has(t.territoryId)) {
            territoryOppMap.set(t.territoryId, tOpps);
          }
          const buckets = computeBuckets(tOpps);

          const descendantQuotas = allQuotas.filter(q => q.territoryId && descendantIds.includes(q.territoryId));
          const quotaAmount = descendantQuotas.reduce((s, q) => s + q.q1, 0);

          return {
            ...t,
            quota: quotaAmount,
            ...buckets,
            coverage: quotaAmount > 0 ? Math.round((buckets.totalPipeline / quotaAmount) * 10) / 10 : 0,
          };
        });

        for (const [leafId, leafOpps] of territoryOppMap.entries()) {
          const ownerGroups = new Map<string, any[]>();
          for (const o of leafOpps) {
            const owner = o.opportunityOwnerFullName || o.ownerName || "Unassigned";
            if (!ownerGroups.has(owner)) ownerGroups.set(owner, []);
            ownerGroups.get(owner)!.push(o);
          }
          if (ownerGroups.size > 1 || (ownerGroups.size === 1 && !ownerGroups.has("Unassigned"))) {
            Array.from(ownerGroups.entries()).forEach(([owner, ownerOpps]) => {
              const buckets = computeBuckets(ownerOpps);
              enriched.push({
                id: 0, tenantId, territoryId: `owner-${leafId}|${owner}`, name: owner,
                ownerName: owner, parentTerritoryId: leafId,
                quota: 0, ...buckets, coverage: 0,
              });
            });
          }
        }
      } else {
        const territoryOwnerList = await storage.getTerritoryOwners(tenantId);

        const findOwnerName = (geo: string, area?: string, region?: string): string => {
          if (region) {
            const match = territoryOwnerList.find(o => o.region === region);
            if (match) return `${match.firstName} ${match.lastName}`;
          }
          if (area) {
            const match = territoryOwnerList.find(o => o.area === area && !o.region);
            if (match) return `${match.firstName} ${match.lastName}`;
          }
          const match = territoryOwnerList.find(o => o.geo === geo && !o.area && !o.region);
          if (match) return `${match.firstName} ${match.lastName}`;
          return "";
        };

        const geoMap = new Map<string, any[]>();
        const areaMap = new Map<string, { geo: string; opps: any[] }>();
        const regionMap = new Map<string, { geo: string; area: string; opps: any[] }>();

        for (const o of opps) {
          const geo = o.territoryUltimateGeo || "Unassigned";
          const area = o.territoryArea || "Unassigned";
          const region = o.territoryRegion || "Unassigned";

          if (!geoMap.has(geo)) geoMap.set(geo, []);
          geoMap.get(geo)!.push(o);

          const areaKey = `${geo}|${area}`;
          if (!areaMap.has(areaKey)) areaMap.set(areaKey, { geo, opps: [] });
          areaMap.get(areaKey)!.opps.push(o);

          const regionKey = `${geo}|${area}|${region}`;
          if (!regionMap.has(regionKey)) regionMap.set(regionKey, { geo, area, opps: [] });
          regionMap.get(regionKey)!.opps.push(o);
        }

        const buildTerritoryFromOpps = (tid: string, tname: string, parentId: string | null, tOpps: any[], ownerName: string = "") => {
          const buckets = computeBuckets(tOpps);
          return {
            id: 0, tenantId, territoryId: tid, name: tname, ownerName, parentTerritoryId: parentId,
            quota: 0, ...buckets, coverage: 0,
          };
        };

        enriched = [];
        const scopeLevel = getEffectiveScopeLevel(scope);

        if (scopeLevel === "global" || scopeLevel === "geo") {
          Array.from(geoMap.entries()).forEach(([geo, geoOpps]) => {
            enriched.push(buildTerritoryFromOpps(`geo-${geo}`, geo, null, geoOpps, findOwnerName(geo)));
          });
        }

        if (scopeLevel !== "region" && scopeLevel !== "territory") {
          Array.from(areaMap.entries()).forEach(([areaKey, { geo, opps: areaOpps }]) => {
            const area = areaKey.split("|")[1];
            const parentId = (scopeLevel === "global" || scopeLevel === "geo") ? `geo-${geo}` : null;
            enriched.push(buildTerritoryFromOpps(`area-${areaKey}`, area, parentId, areaOpps, findOwnerName(geo, area)));
          });
        }

        if (scopeLevel !== "region") {
          Array.from(regionMap.entries()).forEach(([regionKey, { geo, area, opps: regionOpps }]) => {
            const region = regionKey.split("|")[2];
            const parentId = (scopeLevel === "territory") ? null : `area-${geo}|${area}`;
            enriched.push(buildTerritoryFromOpps(`region-${regionKey}`, region, parentId, regionOpps, findOwnerName(geo, area, region)));

            const ownerGroups = new Map<string, any[]>();
            for (const o of regionOpps) {
              const owner = o.opportunityOwnerFullName || o.ownerName || "Unassigned";
              if (!ownerGroups.has(owner)) ownerGroups.set(owner, []);
              ownerGroups.get(owner)!.push(o);
            }
            if (ownerGroups.size > 1 || (ownerGroups.size === 1 && !ownerGroups.has("Unassigned"))) {
              Array.from(ownerGroups.entries()).forEach(([owner, ownerOpps]) => {
                enriched.push(buildTerritoryFromOpps(`owner-${regionKey}|${owner}`, owner, `region-${regionKey}`, ownerOpps, owner));
              });
            }
          });
        } else {
          Array.from(regionMap.entries()).forEach(([regionKey, { geo, area, opps: regionOpps }]) => {
            const region = regionKey.split("|")[2];
            enriched.push(buildTerritoryFromOpps(`region-${regionKey}`, region, null, regionOpps, findOwnerName(geo, area, region)));

            const ownerGroups = new Map<string, any[]>();
            for (const o of regionOpps) {
              const owner = o.opportunityOwnerFullName || o.ownerName || "Unassigned";
              if (!ownerGroups.has(owner)) ownerGroups.set(owner, []);
              ownerGroups.get(owner)!.push(o);
            }
            if (ownerGroups.size > 1 || (ownerGroups.size === 1 && !ownerGroups.has("Unassigned"))) {
              Array.from(ownerGroups.entries()).forEach(([owner, ownerOpps]) => {
                enriched.push(buildTerritoryFromOpps(`owner-${regionKey}|${owner}`, owner, `region-${regionKey}`, ownerOpps, owner));
              });
            }
          });
        }
      }

      const effectiveLevel = getEffectiveScopeLevel(scope);
      res.json({ territories: enriched, scopeLevel: effectiveLevel });
    } catch (err) {
      res.status(500).json({ message: "Failed to load territories" });
    }
  });

  app.get("/api/forecast/account-view", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const quarterParam = req.query.quarter as string | undefined;
      const tenant = await storage.getTenant(tenantId);
      const fiscalStart = tenant?.fiscalYearStart || "jan";
      let opps = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);

      if (quarterParam) {
        const range = getFiscalQuarterRange(quarterParam, fiscalStart);
        if (range) {
          opps = opps.filter(o => oppInQuarterRange(o, range));
        }
      }

      opps = applyOppFilters(opps, req.query as Record<string, any>);

      const allEmployees = await storage.getEmployees(tenantId);
      const geoMap = new Map<string, Map<string, Map<string, Map<string, any[]>>>>();

      for (const o of opps) {
        const geo = o.territoryUltimateGeo || "Unassigned";
        const area = o.territoryArea || "Unassigned";
        const region = o.territoryRegion || "Unassigned";
        const accountKey = o.ultimateParentIdLong || o.accountIdLong;
        const accountName = o.ultimateParentName || o.accountName;

        if (!geoMap.has(geo)) geoMap.set(geo, new Map());
        const geoData = geoMap.get(geo)!;
        if (!geoData.has(area)) geoData.set(area, new Map());
        const areaData = geoData.get(area)!;
        if (!areaData.has(region)) areaData.set(region, new Map());
        const regionData = areaData.get(region)!;
        if (!regionData.has(accountKey)) regionData.set(accountKey, []);
        regionData.get(accountKey)!.push({ ...o, _accountName: accountName });
      }

      const result: any[] = [];

      const calcAmounts = (oppList: any[]) => {
        const closedWonBooked = oppList.filter(o => o.stage === "Closed Won Booked").reduce((s, o) => s + getOppIarr(o), 0);
        const cwp = oppList.filter(o => o.stage === "Closed Won Pending").reduce((s, o) => s + getOppIarr(o), 0);
        const closedWon = closedWonBooked + cwp;
        const remaining = oppList.filter(o => o.stage !== "Closed Won Booked" && o.stage !== "Closed Won Pending" && isOpen(o.stage));
        const committed = remaining.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + getOppIarr(o), 0);
        const probable = remaining.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getOppIarr(o), 0);
        const upside = remaining.filter(o => o.forecastCategory === "Upside").reduce((s, o) => s + getOppIarr(o), 0);
        const discovery = remaining.filter(o => o.forecastCategory === "Discovery").reduce((s, o) => s + getOppIarr(o), 0);
        const totalPipeline = committed + probable + upside + discovery;
        return { closedWonBooked, cwp, closedWon, committed, probable, upside, discovery, totalPipeline, mathForecast: closedWon + committed + probable };
      };

      const makeNode = (territoryId: string, name: string, parentTerritoryId: string | null, amounts: any, extra: any = {}) => ({
        id: 0, tenantId, territoryId, name, ownerName: "", parentTerritoryId, quota: 0,
        ...amounts, coverage: 0, ...extra,
      });

      const scopeLevel = getEffectiveScopeLevel(scope);
      const showGeo = scopeLevel === "global" || scopeLevel === "geo";
      const showArea = showGeo || scopeLevel === "area";
      const showRegion = showArea || scopeLevel === "region";

      for (const [geo, geoAreas] of geoMap.entries()) {
        const geoId = `acctview-geo-${geo}`;
        let geoTotals = { closedWonBooked: 0, cwp: 0, closedWon: 0, committed: 0, probable: 0, upside: 0, discovery: 0 };

        for (const [area, areaRegions] of geoAreas.entries()) {
          const areaId = `acctview-area-${geo}-${area}`;
          const areaParent = showGeo ? geoId : null;
          let areaTotals = { closedWonBooked: 0, cwp: 0, closedWon: 0, committed: 0, probable: 0, upside: 0, discovery: 0 };

          for (const [region, regionAccounts] of areaRegions.entries()) {
            const regionId = `acctview-region-${geo}-${area}-${region}`;
            const regionParent = showArea ? areaId : null;
            let regionTotals = { closedWonBooked: 0, cwp: 0, closedWon: 0, committed: 0, probable: 0, upside: 0, discovery: 0 };

            const acctOwnerMap = new Map<string, { ownerName: string; accounts: Map<string, any[]> }>();
            for (const [accountKey, accountOpps] of regionAccounts.entries()) {
              const acctOwnerEmail = accountOpps[0]?.accountOwnerEmail || "";
              const acctOwnerKey = acctOwnerEmail || "Unassigned";
              if (!acctOwnerMap.has(acctOwnerKey)) {
                const empMatch = allEmployees.find(e => e.emailPrimaryWork && e.emailPrimaryWork.toLowerCase() === acctOwnerEmail.toLowerCase());
                const resolvedName = empMatch?.fullName || acctOwnerEmail || "Unassigned";
                acctOwnerMap.set(acctOwnerKey, { ownerName: resolvedName, accounts: new Map() });
              }
              acctOwnerMap.get(acctOwnerKey)!.accounts.set(accountKey, accountOpps);
            }

            const showOwnerLevel = acctOwnerMap.size > 1 || (acctOwnerMap.size === 1 && !acctOwnerMap.has("Unassigned"));

            if (showOwnerLevel) {
              for (const [acctOwnerKey, { ownerName: aoName, accounts: ownerAccounts }] of acctOwnerMap.entries()) {
                const ownerId = `acctview-owner-${geo}-${area}-${region}-${acctOwnerKey}`;
                let ownerTotals = { closedWonBooked: 0, cwp: 0, closedWon: 0, committed: 0, probable: 0, upside: 0, discovery: 0 };

                for (const [accountKey, accountOpps] of ownerAccounts.entries()) {
                  const amounts = calcAmounts(accountOpps);
                  ownerTotals.closedWonBooked += amounts.closedWonBooked;
                  ownerTotals.cwp += amounts.cwp;
                  ownerTotals.closedWon += amounts.closedWon;
                  ownerTotals.committed += amounts.committed;
                  ownerTotals.probable += amounts.probable;
                  ownerTotals.upside += amounts.upside;
                  ownerTotals.discovery += amounts.discovery;

                  result.push(makeNode(`acctview-account-${accountKey}`, accountOpps[0]._accountName, ownerId, amounts, {
                    accountIdLong: accountKey,
                    oppCount: accountOpps.length,
                  }));
                }

                const otp = ownerTotals.committed + ownerTotals.probable + ownerTotals.upside + ownerTotals.discovery;
                result.push(makeNode(ownerId, aoName, regionId, { ...ownerTotals, totalPipeline: otp, mathForecast: ownerTotals.closedWon + ownerTotals.committed + ownerTotals.probable }, { isAccountOwner: true }));

                regionTotals.closedWonBooked += ownerTotals.closedWonBooked;
                regionTotals.cwp += ownerTotals.cwp;
                regionTotals.closedWon += ownerTotals.closedWon;
                regionTotals.committed += ownerTotals.committed;
                regionTotals.probable += ownerTotals.probable;
                regionTotals.upside += ownerTotals.upside;
                regionTotals.discovery += ownerTotals.discovery;
              }
            } else {
              for (const [accountKey, accountOpps] of regionAccounts.entries()) {
                const amounts = calcAmounts(accountOpps);
                regionTotals.closedWonBooked += amounts.closedWonBooked;
                regionTotals.cwp += amounts.cwp;
                regionTotals.closedWon += amounts.closedWon;
                regionTotals.committed += amounts.committed;
                regionTotals.probable += amounts.probable;
                regionTotals.upside += amounts.upside;
                regionTotals.discovery += amounts.discovery;

                result.push(makeNode(`acctview-account-${accountKey}`, accountOpps[0]._accountName, regionId, amounts, {
                  accountIdLong: accountKey,
                  oppCount: accountOpps.length,
                }));
              }
            }

            const rtp = regionTotals.committed + regionTotals.probable + regionTotals.upside + regionTotals.discovery;
            result.push(makeNode(regionId, region, regionParent, { ...regionTotals, totalPipeline: rtp, mathForecast: regionTotals.closedWon + regionTotals.committed + regionTotals.probable }));

            areaTotals.closedWonBooked += regionTotals.closedWonBooked;
            areaTotals.cwp += regionTotals.cwp;
            areaTotals.closedWon += regionTotals.closedWon;
            areaTotals.committed += regionTotals.committed;
            areaTotals.probable += regionTotals.probable;
            areaTotals.upside += regionTotals.upside;
            areaTotals.discovery += regionTotals.discovery;
          }

          if (showArea) {
            const atp = areaTotals.committed + areaTotals.probable + areaTotals.upside + areaTotals.discovery;
            result.push(makeNode(areaId, area, areaParent, { ...areaTotals, totalPipeline: atp, mathForecast: areaTotals.closedWon + areaTotals.committed + areaTotals.probable }));
          }

          geoTotals.closedWonBooked += areaTotals.closedWonBooked;
          geoTotals.cwp += areaTotals.cwp;
          geoTotals.closedWon += areaTotals.closedWon;
          geoTotals.committed += areaTotals.committed;
          geoTotals.probable += areaTotals.probable;
          geoTotals.upside += areaTotals.upside;
          geoTotals.discovery += areaTotals.discovery;
        }

        if (showGeo) {
          const gtp = geoTotals.committed + geoTotals.probable + geoTotals.upside + geoTotals.discovery;
          result.push(makeNode(geoId, geo, null, { ...geoTotals, totalPipeline: gtp, mathForecast: geoTotals.closedWon + geoTotals.committed + geoTotals.probable }));
        }
      }

      res.json(result);
    } catch (err) {
      console.error("Account view error:", err);
      res.status(500).json({ message: "Failed to load account view" });
    }
  });

  app.get("/api/forecast/account-view/:accountId/opportunities", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const accountId = req.params.accountId;
      const quarterParam = req.query.quarter as string | undefined;
      const tenant = await storage.getTenant(tenantId);
      const fiscalStart = tenant?.fiscalYearStart || "jan";
      let opps = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);

      if (quarterParam) {
        const range = getFiscalQuarterRange(quarterParam, fiscalStart);
        if (range) {
          opps = opps.filter(o => oppInQuarterRange(o, range));
        }
      }

      opps = applyOppFilters(opps, req.query as Record<string, any>);

      const allBillingSegments = await storage.getBillingSegments(tenantId);
      const quarterRange2 = quarterParam ? getFiscalQuarterRange(quarterParam, tenant?.fiscalYearStart || "jan") : null;
      const bsIarrMap = buildBillingSegmentIarrMap(allBillingSegments, quarterRange2);
      const getAmount = (o: any) => getAmountWithBillingSegments(o, bsIarrMap);

      const filtered = opps.filter(o => {
        const parentId = o.ultimateParentIdLong || o.accountIdLong;
        return parentId === accountId;
      });

      const result = filtered.map(o => ({
        id: o.id,
        opportunityId: o.opportunityId,
        name: o.name,
        accountName: o.accountName,
        stage: o.stage,
        forecastCategory: o.forecastCategory,
        amount: getAmount(o),
        closeDate: o.closeDate,
        ownerName: o.ownerName,
        probability: o.probability,
      }));

      res.json(result);
    } catch (err) {
      res.status(500).json({ message: "Failed to load account opportunities" });
    }
  });

  app.get("/api/forecast/finance-model-view", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const quarterParam = req.query.quarter as string | undefined;
      const dealThreshold = parseFloat(req.query.dealThreshold as string) || 100000;
      const dscThreshold = parseFloat(req.query.dscThreshold as string) || 100000;
      const groupBy = (req.query.groupBy as string) === "account" ? "account" : "parent";
      const tenant = await storage.getTenant(tenantId);
      const fiscalStart = tenant?.fiscalYearStart || "jan";
      let opps = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);

      if (quarterParam) {
        const range = getFiscalQuarterRange(quarterParam, fiscalStart);
        if (range) {
          opps = opps.filter(o => oppInQuarterRange(o, range));
        }
      }

      opps = applyOppFilters(opps, req.query as Record<string, any>);

      const accountMap = new Map<string, { name: string; geo: string; area: string; region: string; opps: any[] }>();

      for (const o of opps) {
        const accountKey = groupBy === "account" ? (o.accountIdLong || o.ultimateParentIdLong) : (o.ultimateParentIdLong || o.accountIdLong);
        const accountName = groupBy === "account" ? (o.accountName || o.ultimateParentName) : (o.ultimateParentName || o.accountName);
        if (!accountMap.has(accountKey)) {
          accountMap.set(accountKey, {
            name: accountName,
            geo: o.territoryUltimateGeo || "Unassigned",
            area: o.territoryArea || "Unassigned",
            region: o.territoryRegion || "Unassigned",
            opps: [],
          });
        }
        accountMap.get(accountKey)!.opps.push(o);
      }

      const categories: Record<string, { accounts: Map<string, { name: string; geo: string; area: string; region: string; closedWonBooked: number; cwp: number; closed: number; commit: number; probable: number; totalForecast: number; oppCount: number }> }> = {
        large_deals: { accounts: new Map() },
        flow_deals: { accounts: new Map() },
        large_dsc: { accounts: new Map() },
        small_dsc: { accounts: new Map() },
      };

      for (const [accountKey, acctData] of accountMap.entries()) {
        const closedWonBooked = acctData.opps
          .filter(o => o.stage === "Closed Won Booked")
          .reduce((s, o) => s + getOppIarr(o), 0);
        const cwp = acctData.opps
          .filter(o => o.stage === "Closed Won Pending")
          .reduce((s, o) => s + getOppIarr(o), 0);
        const closed = closedWonBooked + cwp;
        const remaining = acctData.opps.filter(o => o.stage !== "Closed Won Booked" && o.stage !== "Closed Won Pending" && isOpen(o.stage));
        const commit = remaining
          .filter(o => o.forecastCategory === "Commit")
          .reduce((s, o) => s + getOppIarr(o), 0);
        const probable = remaining
          .filter(o => o.forecastCategory === "Probable")
          .reduce((s, o) => s + getOppIarr(o), 0);
        const totalForecast = closed + commit + probable;

        let category: string;
        if (totalForecast >= 0) {
          category = totalForecast >= dealThreshold ? "large_deals" : "flow_deals";
        } else {
          category = Math.abs(totalForecast) > dscThreshold ? "small_dsc" : "large_dsc";
        }

        categories[category].accounts.set(accountKey, {
          name: acctData.name,
          geo: acctData.geo,
          area: acctData.area,
          region: acctData.region,
          closedWonBooked,
          cwp,
          closed,
          commit,
          probable,
          totalForecast,
          oppCount: acctData.opps.length,
        });
      }

      const buildHierarchy = (catKey: string, catAccounts: Map<string, any>) => {
        const geoMap = new Map<string, Map<string, Map<string, Map<string, any>>>>();

        for (const [accountKey, acct] of catAccounts.entries()) {
          if (!geoMap.has(acct.geo)) geoMap.set(acct.geo, new Map());
          const gd = geoMap.get(acct.geo)!;
          if (!gd.has(acct.area)) gd.set(acct.area, new Map());
          const ad = gd.get(acct.area)!;
          if (!ad.has(acct.region)) ad.set(acct.region, new Map());
          ad.get(acct.region)!.set(accountKey, acct);
        }

        const nodes: any[] = [];

        for (const [geo, geoAreas] of geoMap.entries()) {
          const geoId = `fm-${catKey}-geo-${geo}`;
          let geoCWB = 0, geoCWP = 0, geoClosed = 0, geoCommit = 0, geoProbable = 0;

          for (const [area, areaRegions] of geoAreas.entries()) {
            const areaId = `fm-${catKey}-area-${geo}-${area}`;
            let areaCWB = 0, areaCWP = 0, areaClosed = 0, areaCommit = 0, areaProbable = 0;

            for (const [region, regionAccounts] of areaRegions.entries()) {
              const regionId = `fm-${catKey}-region-${geo}-${area}-${region}`;
              let regionCWB = 0, regionCWP = 0, regionClosed = 0, regionCommit = 0, regionProbable = 0;

              for (const [accountKey, acct] of regionAccounts.entries()) {
                regionCWB += acct.closedWonBooked; regionCWP += acct.cwp; regionClosed += acct.closed; regionCommit += acct.commit; regionProbable += acct.probable;
                nodes.push({
                  territoryId: `fm-${catKey}-account-${accountKey}`,
                  name: acct.name,
                  parentTerritoryId: regionId,
                  accountIdLong: accountKey,
                  closedWonBooked: acct.closedWonBooked,
                  cwp: acct.cwp,
                  closed: acct.closed,
                  commit: acct.commit,
                  probable: acct.probable,
                  totalForecast: acct.totalForecast,
                  oppCount: acct.oppCount,
                  geo: acct.geo,
                  area: acct.area,
                  region: acct.region,
                });
              }

              nodes.push({ territoryId: regionId, name: region, parentTerritoryId: areaId, closedWonBooked: regionCWB, cwp: regionCWP, closed: regionClosed, commit: regionCommit, probable: regionProbable, totalForecast: regionClosed + regionCommit + regionProbable });
              areaCWB += regionCWB; areaCWP += regionCWP; areaClosed += regionClosed; areaCommit += regionCommit; areaProbable += regionProbable;
            }

            nodes.push({ territoryId: areaId, name: area, parentTerritoryId: geoId, closedWonBooked: areaCWB, cwp: areaCWP, closed: areaClosed, commit: areaCommit, probable: areaProbable, totalForecast: areaClosed + areaCommit + areaProbable });
            geoCWB += areaCWB; geoCWP += areaCWP; geoClosed += areaClosed; geoCommit += areaCommit; geoProbable += areaProbable;
          }

          nodes.push({ territoryId: geoId, name: geo, parentTerritoryId: null, closedWonBooked: geoCWB, cwp: geoCWP, closed: geoClosed, commit: geoCommit, probable: geoProbable, totalForecast: geoClosed + geoCommit + geoProbable });
        }

        return nodes;
      };

      const result: Record<string, { totalForecast: number; accountCount: number; nodes: any[] }> = {};
      for (const [catKey, catData] of Object.entries(categories)) {
        let totalForecast = 0;
        for (const acct of catData.accounts.values()) totalForecast += acct.totalForecast;
        result[catKey] = {
          totalForecast,
          accountCount: catData.accounts.size,
          nodes: buildHierarchy(catKey, catData.accounts),
        };
      }

      res.json(result);
    } catch (err) {
      console.error("Finance model view error:", err);
      res.status(500).json({ message: "Failed to load finance model view" });
    }
  });

  app.get("/api/forecast/territories/:territoryId/opportunities", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const { territoryId } = req.params;
      const quarterParam = req.query.quarter as string | undefined;
      const tenant = await storage.getTenant(tenantId);
      const fiscalStart = tenant?.fiscalYearStart || "jan";
      let opps = await storage.getOpportunities(tenantId);
      opps = applyTerritoryScopeToOpps(opps, scope);

      if (quarterParam) {
        const range = getFiscalQuarterRange(quarterParam, fiscalStart);
        if (range) {
          opps = opps.filter(o => oppInQuarterRange(o, range));
        }
      }

      opps = applyOppFilters(opps, req.query as Record<string, any>);

      const allBillingSegments = await storage.getBillingSegments(tenantId);
      const quarterRange2 = quarterParam ? getFiscalQuarterRange(quarterParam, fiscalStart) : null;
      const bsIarrMap = buildBillingSegmentIarrMap(allBillingSegments, quarterRange2);
      const getAmount = (o: any) => getAmountWithBillingSegments(o, bsIarrMap);

      let filtered: any[];
      if (territoryId.startsWith("owner-")) {
        const parts = territoryId.replace(/^owner-/, "").split("|");
        const ownerName = parts.pop()!;
        filtered = opps.filter(o => {
          const resolvedOwner = o.opportunityOwnerFullName || o.ownerName || "Unassigned";
          if (resolvedOwner !== ownerName) return false;
          const geo = o.territoryUltimateGeo || "Unassigned";
          const area = o.territoryArea || "Unassigned";
          const region = o.territoryRegion || "Unassigned";
          if (parts.length === 1) return geo === parts[0];
          if (parts.length === 2) return geo === parts[0] && area === parts[1];
          if (parts.length === 3) return geo === parts[0] && area === parts[1] && region === parts[2];
          return false;
        });
      } else if (territoryId.startsWith("geo-") || territoryId.startsWith("area-") || territoryId.startsWith("region-")) {
        const parts = territoryId.replace(/^(geo|area|region)-/, "").split("|");
        filtered = opps.filter(o => {
          const geo = o.territoryUltimateGeo || "Unassigned";
          const area = o.territoryArea || "Unassigned";
          const region = o.territoryRegion || "Unassigned";
          if (parts.length === 1) return geo === parts[0];
          if (parts.length === 2) return geo === parts[0] && area === parts[1];
          if (parts.length === 3) return geo === parts[0] && area === parts[1] && region === parts[2];
          return false;
        });
      } else {
        const territories = await storage.getForecastTerritories(tenantId);
        function getDescendantIds(tid: string): string[] {
          const children = territories.filter(t => t.parentTerritoryId === tid);
          const ids: string[] = [tid];
          for (const c of children) {
            ids.push(...getDescendantIds(c.territoryId));
          }
          return ids;
        }
        const descendantIds = getDescendantIds(territoryId);
        filtered = opps.filter(o => {
          if (o.territoryRegion && descendantIds.includes(o.territoryRegion)) return true;
          if (o.territoryArea && descendantIds.includes(o.territoryArea)) return true;
          if (o.territoryUltimateGeo && descendantIds.includes(o.territoryUltimateGeo)) return true;
          return false;
        });
      }

      const result = filtered.map(o => ({
        id: o.id,
        opportunityId: o.opportunityId,
        name: o.name,
        accountName: o.accountName,
        stage: o.stage,
        forecastCategory: o.forecastCategory,
        amount: getAmount(o),
        closeDate: o.closeDate,
        ownerName: o.ownerName,
        probability: o.probability,
      }));

      res.json(result);
    } catch (err) {
      res.status(500).json({ message: "Failed to load territory opportunities" });
    }
  });

  app.get("/api/forecast/entries", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const quarter = (req.query.quarter as string) || "Q1-2026";
      const entries = await storage.getForecastEntries(tenantId, quarter);
      res.json(entries);
    } catch (err) {
      res.status(500).json({ message: "Failed to load forecast entries" });
    }
  });

  app.post("/api/forecast/entries", requireAuth, async (req, res) => {
    try {
      const entry = await storage.upsertForecastEntry({
        tenantId: req.session.tenantId!,
        territoryId: req.body.territoryId,
        manualForecast: req.body.manualForecast,
        quarter: req.body.quarter || "Q1-2026",
        submittedBy: req.session.userId,
      });
      res.json(entry);
    } catch (err) {
      res.status(500).json({ message: "Failed to save forecast" });
    }
  });

  // ---- ALERTS ----

  app.get("/api/alerts", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const allAlerts = await storage.getAlerts(tenantId);
      res.json(allAlerts);
    } catch (err) {
      res.status(500).json({ message: "Failed to load alerts" });
    }
  });

  app.patch("/api/alerts/:id/read", requireAuth, async (req, res) => {
    try {
      await storage.markAlertRead(parseInt(req.params.id));
      res.json({ message: "Marked as read" });
    } catch (err) {
      res.status(500).json({ message: "Failed to mark alert" });
    }
  });

  app.post("/api/alerts/read-all", requireAuth, async (req, res) => {
    try {
      await storage.markAllAlertsRead(req.session.tenantId!);
      res.json({ message: "All marked as read" });
    } catch (err) {
      res.status(500).json({ message: "Failed to mark all alerts" });
    }
  });

  // ---- ADMIN / TENANT ----

  app.get("/api/tenant", requireAuth, async (req, res) => {
    try {
      const tenant = await storage.getTenant(req.session.tenantId!);
      if (!tenant) return res.status(404).json({ message: "Tenant not found" });
      res.json(tenant);
    } catch (err) {
      res.status(500).json({ message: "Failed to load tenant" });
    }
  });

  app.patch("/api/tenant", requireAuth, async (req, res) => {
    try {
      const updated = await storage.updateTenant(req.session.tenantId!, req.body);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update tenant" });
    }
  });

  // ---- TICKER: RECENTLY CLOSED DEALS ----

  app.get("/api/ticker/closed-deals", requireAuth, async (req, res) => {
    try {
      const tenant = await storage.getTenant(req.session.tenantId!);
      if (!tenant) return res.status(404).json({ message: "Tenant not found" });

      const timeframeValue = tenant.tickerTimeframeValue ?? 72;
      const timeframeUnit = tenant.tickerTimeframeUnit ?? "hours";
      const hoursBack = timeframeUnit === "days" ? timeframeValue * 24 : timeframeValue;
      const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000);

      const allOpps = await storage.getOpportunities(req.session.tenantId!);
      const closedDeals = allOpps
        .filter((o: any) => isClosedWon(o.stage))
        .filter((o: any) => {
          if (!o.closeDate) return true;
          const d = new Date(o.closeDate);
          return !isNaN(d.getTime()) ? d >= cutoff : true;
        })
        .map((o: any) => ({
          accountName: o.accountName || o.ultimateParentName || "Unknown",
          territory: o.territoryRegion || o.territoryArea || o.territoryUltimateGeo || "",
          ae: o.ownerName || "",
          amount: getOppIarr(o),
          stage: o.stage,
        }))
        .filter((d: any) => d.amount !== 0)
        .sort((a: any, b: any) => Math.abs(b.amount) - Math.abs(a.amount));

      res.json({ deals: closedDeals, timeframeValue, timeframeUnit });
    } catch (err) {
      res.status(500).json({ message: "Failed to load ticker deals" });
    }
  });

  // ---- QUOTAS ----

  app.get("/api/quotas", requireAuth, async (req, res) => {
    try {
      const quotas = await storage.getQuotas(req.session.tenantId!);
      res.json(quotas);
    } catch (err) {
      res.status(500).json({ message: "Failed to load quotas" });
    }
  });

  app.patch("/api/quotas/:id", requireAuth, async (req, res) => {
    try {
      const updated = await storage.updateQuota(parseInt(req.params.id), req.body);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update quota" });
    }
  });

  // ---- ADMIN: USER MANAGEMENT & PERMISSIONS ----

  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const allUsers = await storage.getUsersByTenant(tenantId);
      res.json(allUsers.map(u => ({
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        role: u.role,
        tenantId: u.tenantId,
      })));
    } catch (err) {
      res.status(500).json({ message: "Failed to load users" });
    }
  });

  app.patch("/api/admin/users/:id/role", requireAdmin, async (req, res) => {
    try {
      const { role } = req.body;
      if (!["admin", "manager", "user", "viewer"].includes(role)) {
        return res.status(400).json({ message: "Invalid role" });
      }
      const updated = await storage.updateUser(parseInt(req.params.id as string), { role });
      if (!updated) return res.status(404).json({ message: "User not found" });
      res.json({
        id: updated.id,
        email: updated.email,
        firstName: updated.firstName,
        lastName: updated.lastName,
        role: updated.role,
        tenantId: updated.tenantId,
      });
    } catch (err) {
      res.status(500).json({ message: "Failed to update user role" });
    }
  });

  app.delete("/api/admin/users/:id", requireAdmin, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (userId === req.session.userId) {
        return res.status(400).json({ message: "Cannot delete yourself" });
      }
      await storage.deleteUser(userId);
      res.json({ message: "User deleted" });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  // ---- ADMIN: PERSONAS ----

  app.get("/api/admin/personas", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const allPersonas = await storage.getPersonas(tenantId);
      res.json(allPersonas);
    } catch (err) {
      res.status(500).json({ message: "Failed to load personas" });
    }
  });

  app.post("/api/admin/personas", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const schema = z.object({
        name: z.string().min(1),
        description: z.string().optional().default(""),
        role: z.string().optional().default("viewer"),
        permissions: z.array(z.string()).optional().default([]),
        dashboardLayout: z.string().nullable().optional().default(null),
        defaultFilters: z.string().nullable().optional().default(null),
        territoryLevel: z.string().optional().default("global"),
        canEditForecasts: z.boolean().optional().default(true),
        canViewBuilder: z.boolean().optional().default(true),
        canCreateChallenges: z.boolean().optional().default(false),
        canManageCampaigns: z.boolean().optional().default(false),
        allowedNavItems: z.array(z.string()).optional().default([]),
        allowedAgentIds: z.array(z.number()).optional().default([]),
      });
      const data = schema.parse(req.body);
      const persona = await storage.createPersona({
        tenantId,
        name: data.name,
        description: data.description,
        role: data.role,
        permissions: data.permissions,
        dashboardLayout: data.dashboardLayout,
        defaultFilters: data.defaultFilters,
        territoryLevel: data.territoryLevel,
        canEditForecasts: data.canEditForecasts,
        canViewBuilder: data.canViewBuilder,
        canCreateChallenges: data.canCreateChallenges,
        canManageCampaigns: data.canManageCampaigns,
        allowedNavItems: data.allowedNavItems,
        allowedAgentIds: data.allowedAgentIds,
      });
      res.status(201).json(persona);
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Failed to create persona" });
    }
  });

  app.patch("/api/admin/personas/:id", requireAdmin, async (req, res) => {
    try {
      const schema = z.object({
        name: z.string().min(1).optional(),
        description: z.string().optional(),
        role: z.string().optional(),
        permissions: z.array(z.string()).optional(),
        dashboardLayout: z.string().nullable().optional(),
        defaultFilters: z.string().nullable().optional(),
        territoryLevel: z.string().optional(),
        canEditForecasts: z.boolean().optional(),
        canViewBuilder: z.boolean().optional(),
        canCreateChallenges: z.boolean().optional(),
        canManageCampaigns: z.boolean().optional(),
        allowedNavItems: z.array(z.string()).optional(),
        allowedAgentIds: z.array(z.number()).optional(),
        isActive: z.boolean().optional(),
      });
      const data = schema.parse(req.body);
      const updated = await storage.updatePersona(parseInt(req.params.id as string), data);
      if (!updated) return res.status(404).json({ message: "Persona not found" });
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Failed to update persona" });
    }
  });

  app.delete("/api/admin/personas/:id", requireAdmin, async (req, res) => {
    try {
      await storage.deletePersona(parseInt(req.params.id as string));
      res.json({ message: "Persona deleted" });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete persona" });
    }
  });

  // ---- ADMIN: DATA UPLOAD ----

  app.get("/api/admin/uploads", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const uploads = await storage.getDataUploads(tenantId);
      res.json(uploads);
    } catch (err) {
      res.status(500).json({ message: "Failed to load uploads" });
    }
  });

  async function withDbRetry<T>(fn: () => Promise<T>, label: string, maxRetries = 5): Promise<T> {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err: any) {
        const isRecovery = err?.code === '57P03' || err?.message?.includes('recovery mode');
        if (isRecovery && attempt < maxRetries) {
          const waitMs = 2000 * Math.pow(2, attempt);
          console.log(`[upload] DB recovery mode on "${label}", retry ${attempt + 1}/${maxRetries} after ${waitMs}ms`);
          await new Promise(r => setTimeout(r, waitMs));
          continue;
        }
        throw err;
      }
    }
    throw new Error(`Failed after ${maxRetries} retries: ${label}`);
  }

  app.post("/api/admin/upload", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const schema = z.object({
        dataType: z.enum(["opportunities", "territories", "quotas", "kpi_snapshots", "billing_segments", "opportunity_splits", "opportunity_line_items", "services_budgets", "account_arr", "employees", "product_data", "territory_owners"]),
        fileName: z.string().min(1),
        data: z.array(z.record(z.any())),
        replaceExisting: z.boolean().optional(),
      });
      const { dataType, fileName, data, replaceExisting } = schema.parse(req.body);

      let recordCount = 0;
      let errorMessage: string | null = null;
      let snapshotIdForUpload: number | null = null;

      try {
        if (dataType === "opportunities") {
          if (replaceExisting) {
            await storage.deleteOpportunitiesByTenant(tenantId);
          }
          if (data.length > 0) {
            const sampleRaw = data[0];
            const rawHeaders = Object.keys(sampleRaw);
            console.log("[upload] === RAW EXCEL HEADERS ===");
            rawHeaders.forEach((h, i) => {
              const charCodes = [...h].map(c => c.charCodeAt(0));
              const norm = normalizeHeader(h);
              const alpha = alphanumOnly(h);
              const match = UPLOAD_HEADER_MAP[h] || NORMALIZED_HEADER_MAP[norm] || ALPHANUM_HEADER_MAP[alpha] || "UNMAPPED";
              console.log(`[upload] Header[${i}]: "${h}" → mapped: "${match}" | chars: [${charCodes.join(",")}] | norm: "${norm}" | alpha: "${alpha}"`);
            });
            const sampleMapped = mapUploadHeaders(sampleRaw);
            console.log("[upload] Sample mapped keys:", Object.keys(sampleMapped));
            console.log("[upload] Sample iArr value:", sampleMapped.iArr, "raw type:", typeof sampleMapped.iArr);
            console.log("[upload] Sample billedArr value:", sampleMapped.billedArr, "raw type:", typeof sampleMapped.billedArr);
            const unmappedKeys = rawHeaders.filter(k => {
              const norm = normalizeHeader(k);
              const alpha = alphanumOnly(k);
              return !UPLOAD_HEADER_MAP[k] && !NORMALIZED_HEADER_MAP[norm] && !ALPHANUM_HEADER_MAP[alpha];
            });
            if (unmappedKeys.length > 0) {
              console.log("[upload] UNMAPPED headers:", unmappedKeys);
            }
          }
          const existingOpps = await storage.getOpportunities(tenantId);
          if (existingOpps.length > 0) {
            const snapshotName = `Pre-upload ${new Date().toISOString().split("T")[0]} ${new Date().toLocaleTimeString()}`;
            await storage.createOpportunitySnapshot(tenantId, snapshotName);
            console.log(`[upload] Snapshot created: "${snapshotName}" with ${existingOpps.length} records`);
            await storage.deleteOpportunitiesByTenant(tenantId);
            console.log(`[upload] Deleted ${existingOpps.length} existing opportunities`);
          }

          const mappedOpps = data.map((rawRow: any, idx: number) => {
            const row = mapUploadHeaders(rawRow);
            return {
              tenantId,
              opportunityId: row.opportunityId || row.opportunity_id || `OPP-${String(idx + 1).padStart(5, "0")}`,
              name: row.name || "Unnamed Deal",
              accountIdLong: row.accountIdLong || row.account_id_long || "ACCT-000",
              accountName: row.accountName || row.account_name || "Unknown",
              ultimateParentIdLong: row.ultimateParentIdLong || row.ultimate_parent_id_long || null,
              ultimateParentName: row.ultimateParentName || row.ultimate_parent_name || null,
              territoryUltimateGeo: row.territoryUltimateGeo || row.territory_ultimate_geo || null,
              territoryArea: row.territoryArea || row.territory_area || null,
              territoryRegion: row.territoryRegion || row.territory_region || null,
              stage: row.stage || "Pipeline",
              forecastCategory: row.forecastCategory || row.forecast_category || "Pipeline",
              type: row.type || null,
              dealType: row.dealType || row.deal_type || null,
              dealSubType: row.dealSubType || row.deal_sub_type || null,
              iArr: parseFloat(row.iArr || row.i_arr || row.segmentReportingQuarterIarrConverted || row.segment_reporting_quarter_iarr_converted) || 0,
              iArrCurrency: row.iArrCurrency || row.i_arr_currency || "USD",
              billedArr: parseFloat(row.billedArr || row.billed_arr) || null,
              billedArrCurrency: row.billedArrCurrency || row.billed_arr_currency || null,
              totalAmount: parseFloat(row.totalAmount || row.total_amount) || null,
              totalAmountCurrency: row.totalAmountCurrency || row.total_amount_currency || null,
              tcv: parseFloat(row.tcv) || null,
              tcvCurrency: row.tcvCurrency || row.tcv_currency || null,
              period1BillingAmount: parseFloat(row.period1BillingAmount || row.period1_billing_amount) || null,
              period1BillingCurrency: row.period1BillingCurrency || row.period1_billing_currency || null,
              bookedArr: parseFloat(row.bookedArr || row.booked_arr) || null,
              bookedArrCurrency: row.bookedArrCurrency || row.booked_arr_currency || null,
              arrToRenew: parseFloat(row.arrToRenew || row.arr_to_renew) || null,
              arrToRenewCurrency: row.arrToRenewCurrency || row.arr_to_renew_currency || null,
              forecastAmount: parseFloat(row.forecastAmount || row.forecast_amount) || null,
              forecastAmountCurrency: row.forecastAmountCurrency || row.forecast_amount_currency || null,
              closeDate: row.closeDate || row.close_date || new Date().toISOString().split("T")[0],
              renewalExpiryDate: row.renewalExpiryDate || row.renewal_expiry_date || null,
              duration: parseInt(row.duration) || null,
              contractStartDate: row.contractStartDate || row.contract_start_date || null,
              contractEndDate: row.contractEndDate || row.contract_end_date || null,
              reportingDate: row.reportingDate || row.reporting_date || null,
              billingCycle: row.billingCycle || row.billing_cycle || null,
              riskScore: parseInt(row.riskScore || row.risk_score) || 0,
              riskFactors: row.riskFactors || row.risk_factors || [],
              lastActivityDate: row.lastActivityDate || row.last_activity_date || null,
              nextStep: row.nextStep || row.next_step || null,
              accountId: row.accountId || row.account_id || null,
              accountAnnualRevenue: parseFloat(row.accountAnnualRevenue || row.account_annual_revenue) || null,
              accountClassification: row.accountClassification || row.account_classification || null,
              accountCountry: row.accountCountry || row.account_country || null,
              accountOwnerId: row.accountOwnerId || row.account_owner_id || null,
              accountSubVertical: row.accountSubVertical || row.account_sub_vertical || null,
              accountTopAccount: row.accountTopAccount === true || row.accountTopAccount === "true" || null,
              accountTopAccountGtm: row.accountTopAccountGtm === true || row.accountTopAccountGtm === "true" || null,
              accountVertical: row.accountVertical || row.account_vertical || null,
              accountRegion: row.accountRegion || row.account_region || null,
              accountGeo: row.accountGeo || row.account_geo || null,
              ultimateParentClassification: row.ultimateParentClassification || row.ultimate_parent_classification || null,
              billingCountry: row.billingCountry || row.billing_country || null,
              billingState: row.billingState || row.billing_state || null,
              businessPartnerLevel: row.businessPartnerLevel || row.business_partner_level || null,
              csd: row.csd || null,
              csm: row.csm || null,
              focusPartner: row.focusPartner === true || row.focusPartner === "true" || null,
              gam: row.gam || null,
              gamLookup: row.gamLookup || row.gam_lookup || null,
              globalBpoAccount: row.globalBpoAccount === true || row.globalBpoAccount === "true" || null,
              parentAccountId: row.parentAccountId || row.parent_account_id || null,
              recordTypeId: row.recordTypeId || row.record_type_id || null,
              acv: parseFloat(row.acv) || null,
              bookedIarr: parseFloat(row.bookedIarr || row.booked_iarr) || null,
              billedIarrUpsidePotential: parseFloat(row.billedIarrUpsidePotential || row.billed_iarr_upside_potential) || null,
              activeArrPotentialChurn: parseFloat(row.activeArrPotentialChurn || row.active_arr_potential_churn) || null,
              activeArrToRenew: parseFloat(row.activeArrToRenew || row.active_arr_to_renew) || null,
              subscriptionTcv: parseFloat(row.subscriptionTcv || row.subscription_tcv) || null,
              subscriptionTcvUpsidePotential: parseFloat(row.subscriptionTcvUpsidePotential || row.subscription_tcv_upside_potential) || null,
              totalProfessionalService: parseFloat(row.totalProfessionalService || row.total_professional_service) || null,
              totalListPriceProfessionalService: parseFloat(row.totalListPriceProfessionalService || row.total_list_price_professional_service) || null,
              worstCaseRiskAmount: parseFloat(row.worstCaseRiskAmount || row.worst_case_risk_amount) || null,
              segmentReportingQuarterIarrConverted: parseFloat(row.segmentReportingQuarterIarrConverted || row.segment_reporting_quarter_iarr_converted) || null,
              segmentReportingQuarterFcstChurn: parseFloat(row.segmentReportingQuarterFcstChurn || row.segment_reporting_quarter_fcst_churn) || null,
              ownerId: row.ownerId || row.owner_id || null,
              ownerName: row.ownerName || row.owner_name || null,
              opportunityOwnerFullName: row.opportunityOwnerFullName || row.opportunity_owner_full_name || null,
              opportunityOwnerEmail: row.opportunityOwnerEmail || row.opportunity_owner_email || null,
              opportunityOwnerRoleName: row.opportunityOwnerRoleName || row.opportunity_owner_role_name || null,
              accountOwnerEmail: row.accountOwnerEmail || row.account_owner_email || null,
              probability: parseFloat(row.probability) || null,
              competition: row.competition || null,
              recordTypeName: row.recordTypeName || row.record_type_name || null,
              campaignId: row.campaignId || row.campaign_id || null,
              closeWonPendingDate: row.closeWonPendingDate || row.close_won_pending_date || null,
              convertedCurrency: row.convertedCurrency || row.converted_currency || null,
              contractDuration: parseInt(row.contractDuration || row.contract_duration) || null,
              primaryQuote: row.primaryQuote || row.primary_quote || null,
              amendedContract: row.amendedContract || row.amended_contract || null,
              territoryId: row.territoryId || row.territory_id || null,
              territoryDomain: row.territoryDomain || row.territory_domain || null,
              territorySubRegion: row.territorySubRegion || row.territory_sub_region || null,
              soldToPartner: row.soldToPartner || row.sold_to_partner || null,
              soldToPartnerType: row.soldToPartnerType || row.sold_to_partner_type || null,
              tier2Partner: row.tier2Partner || row.tier_2_partner || null,
              dealRegistrationPartner: row.dealRegistrationPartner || row.deal_registration_partner || null,
              dealRegistrationPartnerType: row.dealRegistrationPartnerType || row.deal_registration_partner_type || null,
              influencePartner: row.influencePartner || row.influence_partner || null,
              influencePartnerType: row.influencePartnerType || row.influence_partner_type || null,
              customerType: row.customerType || row.customer_type || null,
              leadSource: row.leadSource || row.lead_source || null,
              pipelineSource: row.pipelineSource || row.pipeline_source || null,
              productType: row.productType || row.product_type || null,
              renewalsContribution: row.renewalsContribution || row.renewals_contribution || null,
              valueDrivers: row.valueDrivers || row.value_drivers || null,
              valueDriversOther: row.valueDriversOther || row.value_drivers_other || null,
              lostReason: row.lostReason || row.lost_reason || null,
              reportingQuarterIarr: safeFloat(row.reportingQuarterIarr ?? row.reporting_quarter_iarr),
              billedIarrBestCaseIncremental: safeFloat(row.billedIarrBestCaseIncremental ?? row.billed_iarr_best_case_incremental),
              executiveOpportunitySponsor: row.executiveOpportunitySponsor || row.executive_opportunity_sponsor || null,
              renewalSpecialist: row.renewalSpecialist || row.renewal_specialist || null,
              renewalAtRisk: row.renewalAtRisk || row.renewal_at_risk || null,
              renewalNotes: row.renewalNotes || row.renewal_notes || null,
              equityQuarterChurn: safeFloat(row.equityQuarterChurn ?? row.equity_quarter_churn),
              futureArrToRenew: safeFloat(row.futureArrToRenew ?? row.future_arr_to_renew),
              lateArrToRenew: safeFloat(row.lateArrToRenew ?? row.late_arr_to_renew),
              isPartnerSourced: safeBool(row.isPartnerSourced ?? row.is_partner_sourced),
              renewalRiskAmount: safeFloat(row.renewalRiskAmount ?? row.renewal_risk_amount),
              newLogo: row.newLogo || row.new_logo || null,
              primaryCampaignSource: row.primaryCampaignSource || row.primary_campaign_source || null,
              forecastNotes: row.forecastNotes || row.forecast_notes || null,
              endorsedDealReg: row.endorsedDealReg || row.endorsed_deal_reg || null,
              renewalStatus: row.renewalStatus || row.renewal_status || null,
              preSalesRisksNextSteps: row.preSalesRisksNextSteps || row.pre_sales_risks_next_steps || null,
              fullChurnAmount: safeFloat(row.fullChurnAmount ?? row.full_churn_amount),
              contractDurationMonths: safeInt(row.contractDurationMonths ?? row.contract_duration_months),
              testingFlag: row.testingFlag || row.testing_flag || null,
              mitigationStatus: row.mitigationStatus || row.mitigation_status || null,
              preSalesRagStatus: row.preSalesRagStatus || row.pre_sales_rag_status || null,
              reportingQuarterUpsell: safeFloat(row.reportingQuarterUpsell ?? row.reporting_quarter_upsell),
              reportingQuarterChurnDownsell: safeFloat(row.reportingQuarterChurnDownsell ?? row.reporting_quarter_churn_downsell),
              mfiTcv: safeFloat(row.mfiTcv ?? row.mfi_tcv),
              bestCaseRiskAmount: safeFloat(row.bestCaseRiskAmount ?? row.best_case_risk_amount),
              pipelineQualityInspection: row.pipelineQualityInspection || row.pipeline_quality_inspection || null,
              managerForecastJudgement: row.managerForecastJudgement || row.manager_forecast_judgement || null,
              clariScore: safeFloat(row.clariScore ?? row.clari_score),
              probabilityClose: safeFloat(row.probabilityClose ?? row.probability_close),
              opportunityAge: safeInt(row.opportunityAge ?? row.opportunity_age),
              createdDate: row.createdDate || row.created_date || null,
              createdById: row.createdById || row.created_by_id || null,
              dealRegStatus: row.dealRegStatus || row.deal_reg_status || null,
              ultimateParentId: row.ultimateParentId || row.ultimate_parent_id || null,
              partnerCompanyName: row.partnerCompanyName || row.partner_company_name || null,
              implementationPartner: row.implementationPartner || row.implementation_partner || null,
              focusSalesHealthScore: row.focusSalesHealthScore || row.focus_sales_health_score || null,
              territory: row.territory || null,
              ownerRole: row.ownerRole || row.owner_role || null,
              directVsPartner: row.directVsPartner || row.direct_vs_partner || null,
              recordType: row.recordType || row.record_type || null,
              renewedArr: safeFloat(row.renewedArr ?? row.renewed_arr),
              opportunityNextSteps: row.opportunityNextSteps || row.opportunity_next_steps || null,
              executiveComments: row.executiveComments || row.executive_comments || null,
              upsidePotential: safeFloat(row.upsidePotential ?? row.upside_potential),
              opportunityCurrency: row.opportunityCurrency || row.opportunity_currency || null,
              mustWin: row.mustWin || row.must_win || null,
            };
          });
          const deduped = new Map<string, typeof mappedOpps[0]>();
          for (const opp of mappedOpps) {
            deduped.set(opp.opportunityId, opp);
          }
          const uniqueOpps = Array.from(deduped.values()).map(opp => {
            if (!opp.forecastCategory || opp.forecastCategory === "Pipeline") {
              const stage = (opp.stage || "").trim();
              if (stage === "Closed Won Booked" || stage === "Closed Won Pending" || stage === "Closed") {
                opp.forecastCategory = "Closed";
              } else if (stage === "Negotiation") {
                opp.forecastCategory = "Commit";
              } else if (stage === "Proposal" || stage === "Business Qualification") {
                opp.forecastCategory = "Probable";
              } else if (stage === "Technical Qualification" || stage === "Deal Registration" || stage === "Open" || stage === "Meeting Held") {
                opp.forecastCategory = "Upside";
              } else if (stage === "Discovery" || stage === "Prospect") {
                opp.forecastCategory = "Discovery";
              } else if (stage === "Closed Lost" || stage === "Closed Merged" || stage === "Closed Ripped" || stage === "Declined" || stage === "Meeting Cancelled") {
                opp.forecastCategory = "Omitted";
              } else {
                opp.forecastCategory = "Pipeline";
              }
            }
            return opp;
          });
          console.log(`[upload] Mapped ${mappedOpps.length} rows, deduplicated to ${uniqueOpps.length} unique opportunities, starting bulk insert...`);
          recordCount = await withDbRetry(() => storage.bulkUpsertOpportunities(uniqueOpps), "bulkUpsertOpportunities");
          console.log(`[upload] Bulk insert completed: ${recordCount} records`);

          try {
            const postUploadSnapshot = await withDbRetry(() => storage.createOpportunitySnapshot(tenantId, `Upload: ${fileName}`), "createOpportunitySnapshot for upload");
            snapshotIdForUpload = postUploadSnapshot.id;
            console.log(`[upload] Post-upload snapshot created: id=${postUploadSnapshot.id}, records=${postUploadSnapshot.recordCount}`);
          } catch (snapErr) {
            console.error("[upload] Post-upload snapshot creation failed:", snapErr);
          }
        } else if (dataType === "territories") {
          if (replaceExisting) {
            await storage.deleteForecastTerritoriesByTenant(tenantId);
          }
          for (const row of data) {
            await storage.createForecastTerritory({
              tenantId,
              territoryId: row.territoryId || row.territory_id || `territory-${recordCount}`,
              name: row.name || "Unnamed Territory",
              ownerName: row.ownerName || row.owner_name || "",
              parentTerritoryId: row.parentTerritoryId || row.parent_territory_id || null,
            });
            recordCount++;
          }
        } else if (dataType === "quotas") {
          if (replaceExisting) {
            await storage.deleteQuotasByTenant(tenantId);
          }
          for (const row of data) {
            await storage.createQuota({
              tenantId,
              userName: row.userName || row.user_name || "Unknown",
              territoryId: row.territoryId || row.territory_id || null,
              userRole: row.userRole || row.user_role || "Rep",
              q1: parseFloat(row.q1) || 0,
              q2: parseFloat(row.q2) || 0,
              q3: parseFloat(row.q3) || 0,
              q4: parseFloat(row.q4) || 0,
            });
            recordCount++;
          }
        } else if (dataType === "kpi_snapshots") {
          if (replaceExisting) {
            await storage.deleteKpiSnapshotsByTenant(tenantId);
          }
          for (const row of data) {
            await storage.createKpiSnapshot({
              tenantId,
              quota: parseFloat(row.quota) || 0,
              closedWon: parseFloat(row.closedWon || row.closed_won) || 0,
              commit: parseFloat(row.commit) || 0,
              bestCase: parseFloat(row.bestCase || row.best_case) || 0,
              pipeline: parseFloat(row.pipeline) || 0,
              gap: parseFloat(row.gap) || 0,
              prediction: parseFloat(row.prediction) || 0,
              week: row.week || `Week ${recordCount + 1}`,
            });
            recordCount++;
          }
        } else if (dataType === "billing_segments") {
          if (replaceExisting) {
            await storage.deleteBillingSegmentsByTenant(tenantId);
          }
          for (const rawRow of data) {
            const row = mapUploadHeaders(rawRow);
            await storage.upsertBillingSegment({
              tenantId,
              billingSegmentName: row.billingSegmentName || row.billing_segment_name || null,
              opportunityId: row.opportunityId || row.opportunity_id || "",
              accountIdLong: row.accountIdLong || row.account_id_long || null,
              accountName: row.accountName || row.account_name || null,
              ultimateParentIdLong: row.ultimateParentIdLong || row.ultimate_parent_id_long || null,
              ultimateParentName: row.ultimateParentName || row.ultimate_parent_name || null,
              billedIarr: parseFloat(row.billedIarr || row.billed_iarr) || null,
              billedArr: parseFloat(row.billedArr || row.billed_arr) || null,
              bookedIarr: parseFloat(row.bookedIarr || row.booked_iarr) || null,
              amount: parseFloat(row.amount) || null,
              closeDate: row.closeDate || row.close_date || null,
              forecastCategoryName: row.forecastCategoryName || row.forecast_category_name || null,
              stageName: row.stageName || row.stage_name || null,
              ownerName: row.ownerName || row.owner_name || null,
              ownerId: row.ownerId || row.owner_id || null,
              territoryArea: row.territoryArea || row.territory_area || null,
              territoryGeo: row.territoryGeo || row.territory_geo || null,
              territoryRegion: row.territoryRegion || row.territory_region || null,
              type: row.type || null,
              dealType: row.dealType || row.deal_type || null,
              dealSubType: row.dealSubType || row.deal_sub_type || null,
              acv: parseFloat(row.acv) || null,
              bookedArr: parseFloat(row.bookedArr || row.booked_arr) || null,
              tcv: parseFloat(row.tcv) || null,
              arrToRenew: parseFloat(row.arrToRenew || row.arr_to_renew) || null,
              startDate: row.startDate || row.start_date || null,
              endDate: row.endDate || row.end_date || null,
              totalAmount: parseFloat(row.totalAmount || row.total_amount) || null,
              billingCycle: row.billingCycle || row.billing_cycle || null,
              duration: parseInt(row.duration) || null,
              probability: parseFloat(row.probability) || null,
              customerType: row.customerType || row.customer_type || null,
              productType: row.productType || row.product_type || null,
            });
            recordCount++;
          }
        } else if (dataType === "opportunity_splits") {
          if (replaceExisting) {
            await storage.deleteOpportunitySplitsByTenant(tenantId);
          }
          for (const rawRow of data) {
            const row = mapUploadHeaders(rawRow);
            await storage.upsertOpportunitySplit({
              tenantId,
              opportunityId: row.opportunityId || row.opportunity_id || "",
              role: row.role || null,
              splitAmount: parseFloat(row.splitAmount || row.split_amount) || null,
              userId: row.userId || row.user_id || null,
              userRegion: row.userRegion || row.user_region || null,
            });
            recordCount++;
          }
        } else if (dataType === "opportunity_line_items") {
          if (replaceExisting) {
            await storage.deleteOpportunityLineItemsByTenant(tenantId);
          }
          for (const rawRow of data) {
            const row = mapUploadHeaders(rawRow);
            await storage.upsertOpportunityLineItem({
              tenantId,
              opportunityId: row.opportunityId || row.opportunity_id || "",
              productId: row.productId || row.product_id || null,
              productName: row.productName || row.product_name || null,
              productFamily: row.productFamily || row.product_family || null,
              businessLine: row.businessLine || row.business_line || null,
              category: row.category || null,
              product: row.product || null,
              businessType: row.businessType || row.business_type || null,
              unitPrice: parseFloat(row.unitPrice || row.unit_price) || null,
              totalPrice: parseFloat(row.totalPrice || row.total_price) || null,
              discount: parseFloat(row.discount) || null,
            });
            recordCount++;
          }
        } else if (dataType === "services_budgets") {
          if (replaceExisting) {
            await storage.deleteServicesBudgetsByTenant(tenantId);
          }
          for (const rawRow of data) {
            const row = mapUploadHeaders(rawRow);
            await storage.upsertServicesBudget({
              tenantId,
              opportunityId: row.opportunityId || row.opportunity_id || null,
              contractDate: row.contractDate || row.contract_date || null,
              listPrice: parseFloat(row.listPrice || row.list_price) || null,
              budgetAmount: parseFloat(row.budgetAmount || row.budget_amount) || null,
              totalBudgetAmount: parseFloat(row.totalBudgetAmount || row.total_budget_amount) || null,
              renewalsContribution: row.renewalsContribution || row.renewals_contribution || null,
              practice: row.practice || null,
              budgetStatus: row.budgetStatus || row.budget_status || null,
            });
            recordCount++;
          }
        } else if (dataType === "account_arr") {
          if (replaceExisting) {
            await storage.deleteAccountArrDataByTenant(tenantId);
          } else {
            await storage.deleteAccountArrDataByTenant(tenantId);
          }

          const ACCOUNT_ARR_HEADER_MAP: Record<string, string> = {
            "Sfdc_UltimateParentAccountID": "sfdcUltimateParentAccountId",
            "sfdc_ultimateparentaccountid": "sfdcUltimateParentAccountId",
            "SfdcUltimateParentAccountID": "sfdcUltimateParentAccountId",
            "SFDC Ultimate Parent Account ID": "sfdcUltimateParentAccountId",
            "AccountUltimateParentName": "accountUltimateParentName",
            "accountultimateparentname": "accountUltimateParentName",
            "Account Ultimate Parent Name": "accountUltimateParentName",
            "AccountSfdcID": "accountSfdcId",
            "accountsfdcid": "accountSfdcId",
            "Account Sfdc ID": "accountSfdcId",
            "AccountName": "accountName",
            "accountname": "accountName",
            "Account Name": "accountName",
            "OpportunityID": "opportunityId",
            "opportunityid": "opportunityId",
            "Opportunity ID": "opportunityId",
            "Geo": "geo",
            "geo": "geo",
            "Area": "area",
            "area": "area",
            "Region": "region",
            "region": "region",
            "TerritoryName": "territoryName",
            "territoryname": "territoryName",
            "Territory Name": "territoryName",
            "ARR_CC_4Q26": "arrCc",
            "arr_cc_4q26": "arrCc",
            "ARR CC 4Q26": "arrCc",
            "ARR_CC": "arrCc",
            "arr_cc": "arrCc",
            "AE": "ae",
            "ae": "ae",
            "CSM": "csm",
            "csm": "csm",
            "TAM": "tam",
            "tam": "tam",
            "Exec Sponsor": "execSponsor",
            "ExecSponsor": "execSponsor",
            "execsponsor": "execSponsor",
            "Exec_Sponsor": "execSponsor",
          };

          const mapAccountArrHeaders = (raw: Record<string, any>): Record<string, any> => {
            const mapped: Record<string, any> = {};
            for (const [key, value] of Object.entries(raw)) {
              const normalizedKey = key.trim();
              const mappedKey = ACCOUNT_ARR_HEADER_MAP[normalizedKey] || ACCOUNT_ARR_HEADER_MAP[normalizedKey.toLowerCase()];
              if (mappedKey) {
                mapped[mappedKey] = value;
              }
            }
            return mapped;
          };

          const mappedRecords = data.map((rawRow: any) => {
            const row = mapAccountArrHeaders(rawRow);
            return {
              tenantId,
              sfdcUltimateParentAccountId: row.sfdcUltimateParentAccountId || null,
              accountUltimateParentName: row.accountUltimateParentName || null,
              accountSfdcId: row.accountSfdcId || null,
              accountName: row.accountName || null,
              opportunityId: row.opportunityId || null,
              geo: row.geo || null,
              area: row.area || null,
              region: row.region || null,
              territoryName: row.territoryName || null,
              arrCc: safeFloat(row.arrCc),
              ae: row.ae || null,
              csm: row.csm || null,
              tam: row.tam || null,
              execSponsor: row.execSponsor || null,
            };
          });

          recordCount = await storage.bulkInsertAccountArrData(mappedRecords);
          const arrSnapshotData = await storage.getAccountArrData(tenantId);
          const arrSnap = await storage.createAccountArrSnapshot(tenantId, `Account ARR: ${fileName}`, arrSnapshotData);
          snapshotIdForUpload = arrSnap.id;
        } else if (dataType === "employees") {
          await storage.deleteEmployeesByTenant(tenantId);

          const EMPLOYEE_HEADER_MAP: Record<string, string> = {
            "Country": "country", "country": "country",
            "Worker ID": "workerId", "WorkerID": "workerId", "workerid": "workerId", "Worker_ID": "workerId",
            "Full Name": "fullName", "FullName": "fullName", "fullname": "fullName", "Full_Name": "fullName",
            "Worker Status": "workerStatus", "WorkerStatus": "workerStatus", "workerstatus": "workerStatus", "Worker_Status": "workerStatus",
            "Worker Type": "workerType", "WorkerType": "workerType", "workertype": "workerType", "Worker_Type": "workerType",
            "Business Title": "businessTitle", "BusinessTitle": "businessTitle", "businesstitle": "businessTitle", "Business_Title": "businessTitle",
            "Job Title": "jobTitle", "JobTitle": "jobTitle", "jobtitle": "jobTitle", "Job_Title": "jobTitle",
            "Job Profile": "jobProfile", "JobProfile": "jobProfile", "jobprofile": "jobProfile", "Job_Profile": "jobProfile",
            "Job Family": "jobFamily", "JobFamily": "jobFamily", "jobfamily": "jobFamily", "Job_Family": "jobFamily",
            "Job Family Group": "jobFamilyGroup", "JobFamilyGroup": "jobFamilyGroup", "jobfamilygroup": "jobFamilyGroup", "Job_Family_Group": "jobFamilyGroup",
            "Job Level": "jobLevel", "JobLevel": "jobLevel", "joblevel": "jobLevel", "Job_Level": "jobLevel",
            "Management Chain - Level 03": "managementChainLevel03", "ManagementChainLevel03": "managementChainLevel03", "managementchainlevel03": "managementChainLevel03", "Management_Chain_Level_03": "managementChainLevel03",
            "Management Chain - Level 04": "managementChainLevel04", "ManagementChainLevel04": "managementChainLevel04", "managementchainlevel04": "managementChainLevel04", "Management_Chain_Level_04": "managementChainLevel04",
            "Management Chain - Level 05": "managementChainLevel05", "ManagementChainLevel05": "managementChainLevel05", "managementchainlevel05": "managementChainLevel05", "Management_Chain_Level_05": "managementChainLevel05",
            "Management Chain - Level 06": "managementChainLevel06", "ManagementChainLevel06": "managementChainLevel06", "managementchainlevel06": "managementChainLevel06", "Management_Chain_Level_06": "managementChainLevel06",
            "Management Chain - Level 07": "managementChainLevel07", "ManagementChainLevel07": "managementChainLevel07", "managementchainlevel07": "managementChainLevel07", "Management_Chain_Level_07": "managementChainLevel07",
            "Management Chain - Level 08": "managementChainLevel08", "ManagementChainLevel08": "managementChainLevel08", "managementchainlevel08": "managementChainLevel08", "Management_Chain_Level_08": "managementChainLevel08",
            "Management Chain - Level 09": "managementChainLevel09", "ManagementChainLevel09": "managementChainLevel09", "managementchainlevel09": "managementChainLevel09", "Management_Chain_Level_09": "managementChainLevel09",
            "Email - Primary Work": "emailPrimaryWork", "EmailPrimaryWork": "emailPrimaryWork", "emailprimarywork": "emailPrimaryWork", "Email_Primary_Work": "emailPrimaryWork",
          };

          const mapEmployeeHeaders = (raw: Record<string, any>): Record<string, any> => {
            const mapped: Record<string, any> = {};
            for (const [key, value] of Object.entries(raw)) {
              const normalizedKey = key.trim();
              const mappedKey = EMPLOYEE_HEADER_MAP[normalizedKey] || EMPLOYEE_HEADER_MAP[normalizedKey.toLowerCase()];
              if (mappedKey) {
                mapped[mappedKey] = value;
              }
            }
            return mapped;
          };

          const mappedRecords = data.map((rawRow: any) => {
            const row = mapEmployeeHeaders(rawRow);
            return {
              tenantId,
              country: row.country || null,
              workerId: row.workerId || null,
              fullName: row.fullName || null,
              workerStatus: row.workerStatus || null,
              workerType: row.workerType || null,
              businessTitle: row.businessTitle || null,
              jobTitle: row.jobTitle || null,
              jobProfile: row.jobProfile || null,
              jobFamily: row.jobFamily || null,
              jobFamilyGroup: row.jobFamilyGroup || null,
              jobLevel: row.jobLevel || null,
              managementChainLevel03: row.managementChainLevel03 || null,
              managementChainLevel04: row.managementChainLevel04 || null,
              managementChainLevel05: row.managementChainLevel05 || null,
              managementChainLevel06: row.managementChainLevel06 || null,
              managementChainLevel07: row.managementChainLevel07 || null,
              managementChainLevel08: row.managementChainLevel08 || null,
              managementChainLevel09: row.managementChainLevel09 || null,
              emailPrimaryWork: row.emailPrimaryWork || null,
            };
          });

          recordCount = await storage.bulkInsertEmployees(mappedRecords);
        } else if (dataType === "product_data") {
          await storage.deleteAccountProductDataByTenant(tenantId);

          const PRODUCT_DATA_HEADER_MAP: Record<string, string> = {
            "AccountUltimateParentName": "accountUltimateParentName",
            "accountultimateparentname": "accountUltimateParentName",
            "Account Ultimate Parent Name": "accountUltimateParentName",
            "UltimateParentAccountID": "ultimateParentAccountId",
            "ultimateparentaccountid": "ultimateParentAccountId",
            "Ultimate Parent Account ID": "ultimateParentAccountId",
            "Total 4Q ARR": "total4qArr",
            "total4qarr": "total4qArr",
            "Total4QARR": "total4qArr",
            "RPA Unattended": "rpaUnattended",
            "rpaunattended": "rpaUnattended",
            "RPAUnattended": "rpaUnattended",
            "RPA User": "rpaUser",
            "rpauser": "rpaUser",
            "RPAUser": "rpaUser",
            "AI": "ai",
            "ai": "ai",
            "Application Testing": "applicationTesting",
            "applicationtesting": "applicationTesting",
            "ApplicationTesting": "applicationTesting",
            "Support": "support",
            "support": "support",
            "Other": "other",
            "other": "other",
          };

          const mapProductDataHeaders = (raw: Record<string, any>): Record<string, any> => {
            const mapped: Record<string, any> = {};
            for (const [key, value] of Object.entries(raw)) {
              const normalizedKey = key.trim();
              const mappedKey = PRODUCT_DATA_HEADER_MAP[normalizedKey] || PRODUCT_DATA_HEADER_MAP[normalizedKey.toLowerCase()];
              if (mappedKey) {
                mapped[mappedKey] = value;
              }
            }
            return mapped;
          };

          const mappedRecords = data.map((rawRow: any) => {
            const row = mapProductDataHeaders(rawRow);
            return {
              tenantId,
              accountUltimateParentName: row.accountUltimateParentName || null,
              ultimateParentAccountId: row.ultimateParentAccountId || null,
              total4qArr: safeFloat(row.total4qArr),
              rpaUnattended: safeFloat(row.rpaUnattended),
              rpaUser: safeFloat(row.rpaUser),
              ai: safeFloat(row.ai),
              applicationTesting: safeFloat(row.applicationTesting),
              support: safeFloat(row.support),
              other: safeFloat(row.other),
            };
          });

          recordCount = await storage.bulkInsertAccountProductData(mappedRecords);
        } else if (dataType === "territory_owners") {
          const owners: any[] = data.map((rawRow: any) => {
            const row = mapUploadHeaders(rawRow);
            return {
              tenantId,
              email: row.email || "",
              firstName: row.firstName || row.first_name || "",
              lastName: row.lastName || row.last_name || "",
              geo: row.geo || row.territoryUltimateGeo || row.territory_ultimate_geo || null,
              area: row.area || row.territoryArea || row.territory_area || null,
              region: row.region || row.territoryRegion || row.territory_region || null,
            };
          });
          recordCount = await storage.upsertTerritoryOwners(tenantId, owners);
        }
      } catch (insertErr: any) {
        errorMessage = insertErr.message || "Error processing records";
      }

      const isSuccessful = !errorMessage && recordCount > 0;
      if (isSuccessful) {
        await storage.deactivateUploadsByType(tenantId, dataType);
      }
      const upload = await withDbRetry(() => storage.createDataUpload({
        tenantId,
        dataType,
        fileName,
        recordCount,
        status: errorMessage ? "partial" : "completed",
        errorMessage,
        uploadedBy: userId,
        isActive: isSuccessful,
        snapshotId: snapshotIdForUpload,
      }), "createDataUpload");

      if (dataType === "opportunities" && snapshotIdForUpload) {
        try {
          await db.update(opportunitySnapshots).set({ uploadId: upload.id }).where(eq(opportunitySnapshots.id, snapshotIdForUpload));
        } catch (snapErr) {
          console.error("Linking snapshot to upload failed:", snapErr);
        }
      }

      res.json({
        upload,
        recordCount,
        message: errorMessage
          ? `Imported ${recordCount} records with errors: ${errorMessage}`
          : `Successfully imported ${recordCount} ${dataType} records`,
      });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      console.error("Upload error:", err);
      res.status(500).json({ message: "Upload failed" });
    }
  });

  app.post("/api/admin/uploads/:id/activate", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const uploadId = parseInt(req.params.id);
      const upload = await storage.getUploadById(uploadId, tenantId);
      if (!upload) return res.status(404).json({ message: "Upload not found" });
      if (upload.status !== "completed") return res.status(400).json({ message: "Only completed uploads can be activated" });

      let dataRestored = false;
      if (upload.dataType === "opportunities") {
        let snapshotId = upload.snapshotId;
        if (!snapshotId) {
          const snapshots = await storage.getOpportunitySnapshots(tenantId);
          const matchingSnapshot = snapshots.find((s: any) => s.uploadId === uploadId);
          if (matchingSnapshot) snapshotId = matchingSnapshot.id;
        }
        if (snapshotId) {
          const snapshot = await storage.getOpportunitySnapshot(snapshotId, tenantId);
          if (snapshot && snapshot.data) {
            const snapshotOpps = snapshot.data as any[];
            if (snapshotOpps.length > 0) {
              await storage.deleteOpportunitiesByTenant(tenantId);
              await withDbRetry(() => storage.bulkUpsertOpportunities(
                snapshotOpps.map((o: any) => {
                  const { id, ...rest } = o;
                  return { ...rest, tenantId };
                })
              ), "restore opportunities from snapshot");
              dataRestored = true;
            }
          }
        }
      } else if (upload.dataType === "account_arr") {
        const snapshotId = upload.snapshotId;
        if (snapshotId) {
          const snapshot = await storage.getOpportunitySnapshot(snapshotId, tenantId);
          if (snapshot && snapshot.data) {
            const snapshotData = snapshot.data as any[];
            await storage.deleteAccountArrDataByTenant(tenantId);
            if (snapshotData.length > 0) {
              await storage.bulkInsertAccountArrData(
                snapshotData.map((r: any) => ({ ...r, tenantId }))
              );
            }
            dataRestored = true;
          }
        }
      }

      await storage.deactivateUploadsByType(tenantId, upload.dataType);
      await storage.activateUpload(uploadId, tenantId);

      const msg = dataRestored
        ? `Upload "${upload.fileName}" is now active. Data restored from snapshot.`
        : `Upload "${upload.fileName}" is now marked as active. No snapshot was available to restore data — the current data in the system remains unchanged.`;
      res.json({ success: true, message: msg, dataRestored });
    } catch (err: any) {
      console.error("Activate upload error:", err);
      res.status(500).json({ message: "Failed to activate upload" });
    }
  });

  app.post("/api/admin/uploads/:id/create-snapshot", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const uploadId = parseInt(req.params.id);
      const upload = await storage.getUploadById(uploadId, tenantId);
      if (!upload) return res.status(404).json({ message: "Upload not found" });
      if (upload.snapshotId) return res.json({ message: "Snapshot already exists", snapshotId: upload.snapshotId });

      const snapshot = await storage.createOpportunitySnapshot(tenantId, `Upload: ${upload.fileName}`, uploadId);
      await storage.updateDataUpload(uploadId, { snapshotId: snapshot.id });
      res.json({ success: true, snapshotId: snapshot.id, recordCount: snapshot.recordCount });
    } catch (err: any) {
      console.error("Create snapshot error:", err);
      res.status(500).json({ message: "Failed to create snapshot: " + err.message });
    }
  });

  // ---- FORECAST SNAPSHOTS & BRIDGE ----

  app.get("/api/forecast/snapshots", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const snapshots = await storage.getForecastSnapshots(tenantId);
      const summaries = snapshots.map((s) => ({
        id: s.id,
        snapshotName: s.snapshotName,
        snapshotDate: s.snapshotDate,
        oppCount: Array.isArray(s.data) ? (s.data as any[]).length : 0,
      }));
      res.json(summaries);
    } catch (err) {
      res.status(500).json({ message: "Failed to load snapshots" });
    }
  });

  app.post("/api/forecast/snapshots", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const { snapshotName } = req.body;
      if (!snapshotName) {
        return res.status(400).json({ message: "snapshotName is required" });
      }
      const opps = await storage.getOpportunities(tenantId);
      const data = opps.map((o) => ({
        id: o.id,
        opportunityId: o.opportunityId,
        name: o.name,
        accountIdLong: o.accountIdLong,
        accountName: o.accountName,
        ultimateParentIdLong: o.ultimateParentIdLong,
        ultimateParentName: o.ultimateParentName,
        stage: o.stage,
        iArr: o.iArr,
        forecastAmount: o.forecastAmount,
        bookedArr: o.bookedArr,
        totalAmount: o.totalAmount,
        forecastCategory: o.forecastCategory,
        territoryUltimateGeo: o.territoryUltimateGeo,
        territoryArea: o.territoryArea,
        territoryRegion: o.territoryRegion,
        closeDate: o.closeDate,
        riskScore: o.riskScore,
        type: o.type,
        dealType: o.dealType,
        dealSubType: o.dealSubType,
        billingCycle: o.billingCycle,
        iArrCurrency: o.iArrCurrency,
        ownerName: o.ownerName,
        status: o.status,
        customerName: o.customerName,
        customerNumber: o.customerNumber,
      }));
      const snapshot = await storage.createForecastSnapshot({
        tenantId,
        snapshotName,
        data,
      });
      res.json({ id: snapshot.id, snapshotName: snapshot.snapshotName, snapshotDate: snapshot.snapshotDate, oppCount: data.length });
    } catch (err) {
      res.status(500).json({ message: "Failed to create snapshot" });
    }
  });

  app.delete("/api/forecast/snapshots/:id", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const snapshotId = parseInt(req.params.id);
      if (isNaN(snapshotId)) {
        return res.status(400).json({ message: "Invalid snapshot ID" });
      }
      const deleted = await storage.deleteForecastSnapshot(snapshotId, tenantId);
      if (!deleted) {
        return res.status(404).json({ message: "Snapshot not found" });
      }
      res.json({ message: "Snapshot deleted" });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete snapshot" });
    }
  });

  app.get("/api/forecast/bridge", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const fromId = parseInt(req.query.from as string);
      const toId = parseInt(req.query.to as string);
      const viewMode = (req.query.view as string) || "opportunities";
      if (isNaN(fromId) || isNaN(toId)) {
        return res.status(400).json({ message: "from and to snapshot IDs are required" });
      }

      const [fromSnap, toSnap] = await Promise.all([
        storage.getForecastSnapshot(fromId),
        storage.getForecastSnapshot(toId),
      ]);
      if (!fromSnap || !toSnap) {
        return res.status(404).json({ message: "Snapshot not found" });
      }
      if (fromSnap.tenantId !== tenantId || toSnap.tenantId !== tenantId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const tenant = await storage.getTenant(tenantId);
      const fiscalStart = tenant?.fiscalYearStart || "jan";
      const filterQuarter = req.query.quarter as string | undefined;
      const quarterRange = filterQuarter ? getFiscalQuarterRange(filterQuarter, fiscalStart) : null;

      const [enrichedFrom, enrichedTo] = await Promise.all([
        enrichSnapshotData(fromSnap.data as any[], tenantId),
        enrichSnapshotData(toSnap.data as any[], tenantId),
      ]);
      const scope = await getTerritoryScope(req);
      let fromOpps = applyTerritoryScopeToOpps(applyOppFilters(enrichedFrom, req.query as Record<string, any>), scope);
      let toOpps = applyTerritoryScopeToOpps(applyOppFilters(enrichedTo, req.query as Record<string, any>), scope);
      if (quarterRange) {
        fromOpps = fromOpps.filter(o => oppInQuarterRange(o, quarterRange));
        toOpps = toOpps.filter(o => oppInQuarterRange(o, quarterRange));
      }

      const getAmt = (o: any) => getOppIarr(o);

      const changes: any[] = [];

      if (viewMode === "accounts") {
        const groupByAccount = (opps: any[]) => {
          const map = new Map<string, { accountName: string; totalForecast: number; totalValue: number; oppCount: number }>();
          for (const o of opps) {
            const key = o.accountName || o.customerName || "Unknown";
            const existing = map.get(key) || { accountName: key, totalForecast: 0, totalValue: 0, oppCount: 0 };
            existing.totalForecast += getAmt(o);
            existing.totalValue += getAmt(o);
            existing.oppCount += 1;
            map.set(key, existing);
          }
          return map;
        };
        const fromAccounts = groupByAccount(fromOpps);
        const toAccounts = groupByAccount(toOpps);
        const fromTotal = [...fromAccounts.values()].reduce((s, a) => s + a.totalForecast, 0);
        const toTotal = [...toAccounts.values()].reduce((s, a) => s + a.totalForecast, 0);

        for (const [acctName, fromAcct] of fromAccounts) {
          const toAcct = toAccounts.get(acctName);
          if (!toAcct) {
            if (fromAcct.totalForecast !== 0) {
              changes.push({
                type: "dropped",
                id: acctName,
                name: acctName,
                accountName: acctName,
                fromValue: fromAcct.totalValue,
                toValue: 0,
                detail: `${fromAcct.oppCount} opportunities`,
                impact: -fromAcct.totalForecast,
              });
            }
          } else {
            const impact = toAcct.totalForecast - fromAcct.totalForecast;
            if (impact !== 0) {
              changes.push({
                type: impact < 0 ? "decreased" : "increased",
                id: acctName,
                name: acctName,
                accountName: acctName,
                fromValue: fromAcct.totalValue,
                toValue: toAcct.totalValue,
                detail: `${toAcct.oppCount} opportunities`,
                impact,
              });
            }
          }
        }
        for (const [acctName, toAcct] of toAccounts) {
          if (!fromAccounts.has(acctName)) {
            if (toAcct.totalForecast !== 0) {
              changes.push({
                type: "new",
                id: acctName,
                name: acctName,
                accountName: acctName,
                fromValue: 0,
                toValue: toAcct.totalValue,
                detail: `${toAcct.oppCount} opportunities`,
                impact: toAcct.totalForecast,
              });
            }
          }
        }

        const droppedImpact = changes.filter((c) => c.type === "dropped").reduce((s: number, c: any) => s + c.impact, 0);
        const decreasedImpact = changes.filter((c) => c.type === "decreased").reduce((s: number, c: any) => s + c.impact, 0);
        const increasedImpact = changes.filter((c) => c.type === "increased").reduce((s: number, c: any) => s + c.impact, 0);
        const newImpact = changes.filter((c) => c.type === "new").reduce((s: number, c: any) => s + c.impact, 0);

        const bridge = [
          { label: fromSnap.snapshotName, value: fromTotal, type: "start" },
          { label: "Dropped", value: droppedImpact, type: "delta" },
          { label: "Decreased", value: decreasedImpact, type: "delta" },
          { label: "Increased", value: increasedImpact, type: "delta" },
          { label: "New", value: newImpact, type: "delta" },
          { label: toSnap.snapshotName, value: toTotal, type: "end" },
        ];

        return res.json({
          viewMode: "accounts",
          from: { id: fromSnap.id, name: fromSnap.snapshotName, date: fromSnap.snapshotDate, total: fromTotal },
          to: { id: toSnap.id, name: toSnap.snapshotName, date: toSnap.snapshotDate, total: toTotal },
          bridge,
          changes: changes.sort((a: any, b: any) => Math.abs(b.impact) - Math.abs(a.impact)),
          summary: {
            netChange: toTotal - fromTotal,
            droppedDeals: changes.filter((c) => c.type === "dropped").length,
            newDeals: changes.filter((c) => c.type === "new").length,
            decreasedDeals: changes.filter((c) => c.type === "decreased").length,
            increasedDeals: changes.filter((c) => c.type === "increased").length,
          },
        });
      }

      const fromMap = new Map<string, any>();
      fromOpps.forEach((o) => fromMap.set(o.opportunityId, o));
      const toMap = new Map<string, any>();
      toOpps.forEach((o) => toMap.set(o.opportunityId, o));

      const fromTotal = fromOpps.reduce((sum, o) => sum + getAmt(o), 0);
      const toTotal = toOpps.reduce((sum, o) => sum + getAmt(o), 0);

      for (const [oppId, fromOpp] of fromMap) {
        const toOpp = toMap.get(oppId);
        const fromVal = getAmt(fromOpp);
        if (!toOpp) {
          if (fromVal !== 0) {
            changes.push({
              type: "dropped",
              id: oppId,
              opportunityId: oppId,
              name: fromOpp.name,
              accountName: fromOpp.accountName,
              fromValue: fromVal,
              toValue: 0,
              fromStage: fromOpp.stage,
              toStage: null,
              fromForecastCategory: fromOpp.forecastCategory,
              toForecastCategory: null,
              impact: -fromVal,
            });
          }
        } else {
          const toVal = getAmt(toOpp);
          const impact = toVal - fromVal;
          if (impact !== 0) {
            changes.push({
              type: impact < 0 ? "decreased" : "increased",
              id: oppId,
              opportunityId: oppId,
              name: toOpp.name,
              accountName: toOpp.accountName,
              fromValue: fromVal,
              toValue: toVal,
              fromStage: fromOpp.stage,
              toStage: toOpp.stage,
              fromForecastCategory: fromOpp.forecastCategory,
              toForecastCategory: toOpp.forecastCategory,
              impact,
            });
          }
        }
      }

      for (const [oppId, toOpp] of toMap) {
        if (!fromMap.has(oppId)) {
          const toVal = getAmt(toOpp);
          if (toVal !== 0) {
            changes.push({
              type: "new",
              id: oppId,
              opportunityId: oppId,
              name: toOpp.name,
              accountName: toOpp.accountName,
              fromValue: 0,
              toValue: toVal,
              fromStage: null,
              toStage: toOpp.stage,
              fromForecastCategory: null,
              toForecastCategory: toOpp.forecastCategory,
              impact: toVal,
            });
          }
        }
      }

      const droppedImpact = changes.filter((c) => c.type === "dropped").reduce((s, c) => s + c.impact, 0);
      const decreasedImpact = changes.filter((c) => c.type === "decreased").reduce((s, c) => s + c.impact, 0);
      const increasedImpact = changes.filter((c) => c.type === "increased").reduce((s, c) => s + c.impact, 0);
      const newImpact = changes.filter((c) => c.type === "new").reduce((s, c) => s + c.impact, 0);

      const bridge = [
        { label: fromSnap.snapshotName, value: fromTotal, type: "start" },
        { label: "Dropped Deals", value: droppedImpact, type: "delta" },
        { label: "Decreased", value: decreasedImpact, type: "delta" },
        { label: "Increased", value: increasedImpact, type: "delta" },
        { label: "New Deals", value: newImpact, type: "delta" },
        { label: toSnap.snapshotName, value: toTotal, type: "end" },
      ];

      res.json({
        viewMode: "opportunities",
        from: { id: fromSnap.id, name: fromSnap.snapshotName, date: fromSnap.snapshotDate, total: fromTotal },
        to: { id: toSnap.id, name: toSnap.snapshotName, date: toSnap.snapshotDate, total: toTotal },
        bridge,
        changes: changes.sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)),
        summary: {
          netChange: toTotal - fromTotal,
          droppedDeals: changes.filter((c) => c.type === "dropped").length,
          newDeals: changes.filter((c) => c.type === "new").length,
          decreasedDeals: changes.filter((c) => c.type === "decreased").length,
          increasedDeals: changes.filter((c) => c.type === "increased").length,
        },
      });
    } catch (err) {
      console.error("Bridge error:", err);
      res.status(500).json({ message: "Failed to compute bridge" });
    }
  });

  app.get("/api/forecast/bridge/filter-options", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const fromId = parseInt(req.query.from as string);
      const toId = parseInt(req.query.to as string);
      if (isNaN(fromId) || isNaN(toId)) {
        return res.json({ columns: [], options: {}, quarters: [] });
      }
      const [fromSnap, toSnap] = await Promise.all([
        storage.getForecastSnapshot(fromId),
        storage.getForecastSnapshot(toId),
      ]);
      if (!fromSnap || !toSnap || fromSnap.tenantId !== tenantId || toSnap.tenantId !== tenantId) {
        return res.json({ columns: [], options: {}, quarters: [] });
      }
      const [enrichedFrom, enrichedTo] = await Promise.all([
        enrichSnapshotData(fromSnap.data as any[], tenantId),
        enrichSnapshotData(toSnap.data as any[], tenantId),
      ]);
      const scope = await getTerritoryScope(req);
      const allOpps = [
        ...applyTerritoryScopeToOpps(enrichedFrom, scope),
        ...applyTerritoryScopeToOpps(enrichedTo, scope),
      ];

      const options: Record<string, string[]> = {};
      for (const col of FILTERABLE_COLUMNS) {
        const vals = new Set<string>();
        for (const o of allOpps) {
          const v = (o as any)[col.key];
          if (v != null && v !== "") vals.add(String(v));
        }
        options[col.key] = Array.from(vals).sort();
      }

      const quarters = new Set<string>();
      const tenant = await storage.getTenant(tenantId);
      const fyStart = MONTH_ABBR_TO_NUM[(tenant?.fiscalYearStart || "jan").toLowerCase()] ?? 0;

      for (const o of allOpps) {
        const raw = o.closeDate;
        if (raw == null) continue;
        let d: Date | null = null;
        const numVal = parseFloat(raw);
        if (!isNaN(numVal) && numVal > 30000 && numVal < 70000) {
          d = excelSerialToDate(numVal);
        } else {
          d = new Date(raw);
        }
        if (!d || isNaN(d.getTime())) continue;
        const m = d.getMonth();
        const y = d.getFullYear();
        const mSince = m >= fyStart ? m - fyStart : 12 - fyStart + m;
        const qNum = Math.floor(mSince / 3) + 1;
        const fy = m >= fyStart ? (fyStart === 0 ? y : y + 1) : (fyStart === 0 ? y : y);
        quarters.add(`Q${qNum}-FY${fy}`);
      }

      const effectiveLevel = getEffectiveScopeLevel(scope);
      res.json({
        columns: FILTERABLE_COLUMNS.map(c => ({ key: c.key, label: c.label })),
        options,
        quarters: [...quarters].sort(),
        scopeLevel: effectiveLevel,
      });
    } catch (err) {
      console.error("Bridge filter-options error:", err);
      res.json({ columns: [], options: {}, quarters: [] });
    }
  });

  // ---- RUBY ACCOUNT MANAGEMENT ----

  app.get("/api/account-arr", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const data = await storage.getAccountArrData(tenantId);
      res.json(data);
    } catch (err) {
      console.error("Account ARR data error:", err);
      res.status(500).json({ message: "Failed to load account ARR data" });
    }
  });

  app.get("/api/account-product-data", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const data = await storage.getAccountProductData(tenantId);
      res.json(data);
    } catch (err) {
      console.error("Account product data error:", err);
      res.status(500).json({ message: "Failed to load account product data" });
    }
  });

  app.get("/api/ae/my-opportunities", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const personaInfo = await getUserPersonaInfo(req);
      const userEmail = personaInfo?.userEmail || "";
      const user = await storage.getUser(req.session.userId!);
      const fullName = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "";
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      const myOpps = allOpps.filter(o => {
        const ownerEmail = (o.opportunityOwnerEmail || "").toLowerCase();
        const ownerName = (o.opportunityOwnerFullName || o.ownerName || "").toLowerCase();
        return (ownerEmail && ownerEmail === userEmail.toLowerCase()) ||
               (fullName && ownerName === fullName.toLowerCase());
      });
      const result = myOpps.map(o => ({
        id: o.id,
        opportunityId: o.opportunityId,
        name: o.name,
        accountName: o.accountName,
        accountIdLong: o.accountIdLong,
        ultimateParentIdLong: o.ultimateParentIdLong,
        ultimateParentName: o.ultimateParentName,
        stage: o.stage,
        forecastCategory: o.forecastCategory,
        type: o.type,
        dealType: o.dealType,
        iArr: getOppIarr(o),
        closeDate: o.closeDate,
        territoryUltimateGeo: o.territoryUltimateGeo,
        territoryArea: o.territoryArea,
        territoryRegion: o.territoryRegion,
        parentDealOppId: (o as any).parentDealOppId || null,
        isDeal: (o as any).isDeal || false,
      }));
      res.json(result);
    } catch (err: any) {
      console.error("[ae/my-opportunities]", err);
      res.status(500).json({ message: "Failed to load opportunities" });
    }
  });

  app.get("/api/ae/my-accounts", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const personaInfo = await getUserPersonaInfo(req);
      const userEmail = personaInfo?.userEmail || "";
      const user = await storage.getUser(req.session.userId!);
      const fullName = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "";
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      const myOpps = allOpps.filter(o => {
        const ownerEmail = (o.opportunityOwnerEmail || "").toLowerCase();
        const ownerName = (o.opportunityOwnerFullName || o.ownerName || "").toLowerCase();
        const acctOwnerEmail = (o.accountOwnerEmail || "").toLowerCase();
        return (ownerEmail && ownerEmail === userEmail.toLowerCase()) ||
               (acctOwnerEmail && acctOwnerEmail === userEmail.toLowerCase()) ||
               (fullName && ownerName === fullName.toLowerCase());
      });
      const allActions = await storage.getAllDealActions(tenantId);
      const actionCountByAccount = new Map<string, number>();
      for (const a of allActions) {
        const key = a.accountKey || "";
        actionCountByAccount.set(key, (actionCountByAccount.get(key) || 0) + 1);
      }
      const accountMap = new Map<string, { accountKey: string; accountName: string; totalArr: number; pipeline: number; closedWon: number; committed: number; probable: number; upside: number; oppCount: number; actionCount: number; opps: string[] }>();
      for (const o of myOpps) {
        const key = o.ultimateParentIdLong || o.accountIdLong || "UNKNOWN";
        const name = o.ultimateParentName || o.accountName || "Unknown";
        const amt = getOppIarr(o);
        if (!accountMap.has(key)) {
          accountMap.set(key, { accountKey: key, accountName: name, totalArr: 0, pipeline: 0, closedWon: 0, committed: 0, probable: 0, upside: 0, oppCount: 0, actionCount: actionCountByAccount.get(key) || 0, opps: [] });
        }
        const acct = accountMap.get(key)!;
        acct.oppCount++;
        acct.opps.push(o.opportunityId);
        if (isClosedWon(o.stage)) {
          acct.closedWon += amt;
          acct.totalArr += amt;
        } else if (isOpen(o.stage)) {
          acct.pipeline += amt;
          const fc = (o.forecastCategory || "").toLowerCase();
          if (fc === "commit" || fc === "committed") acct.committed += amt;
          else if (fc === "probable" || fc === "most likely") acct.probable += amt;
          else if (fc === "upside" || fc === "best case") acct.upside += amt;
        }
      }
      res.json(Array.from(accountMap.values()));
    } catch (err: any) {
      console.error("[ae/my-accounts]", err);
      res.status(500).json({ message: "Failed to load accounts" });
    }
  });

  app.post("/api/ae/create-deal", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const user = await storage.getUser(req.session.userId!);
      const userEmail = user?.email?.toLowerCase() || "";
      const fullName = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim().toLowerCase() : "";
      const { name, accountName, accountIdLong, ultimateParentIdLong, ultimateParentName, iArr, closeDate, stage, forecastCategory, type, dealType, linkedOpportunityIds, territoryUltimateGeo, territoryArea, territoryRegion } = req.body;
      if (!name || typeof name !== "string" || !name.trim()) return res.status(400).json({ message: "Deal name is required" });
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      if (linkedOpportunityIds && Array.isArray(linkedOpportunityIds) && linkedOpportunityIds.length > 0) {
        const ownedOppIds = new Set(allOpps.filter(o => {
          const oe = (o.opportunityOwnerEmail || "").toLowerCase();
          const on = (o.opportunityOwnerFullName || o.ownerName || "").toLowerCase();
          return (oe && oe === userEmail) || (fullName && on === fullName);
        }).map(o => o.opportunityId));
        const unauthorized = linkedOpportunityIds.filter((id: string) => !ownedOppIds.has(id));
        if (unauthorized.length > 0) {
          return res.status(403).json({ message: "Some linked opportunities are not owned by you" });
        }
      }
      const oppId = `OPP-AE-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newOpp = {
        tenantId,
        opportunityId: oppId,
        name: name.trim(),
        accountIdLong: accountIdLong || ultimateParentIdLong || "ACCT-NEW",
        accountName: accountName || ultimateParentName || "New Account",
        ultimateParentIdLong: ultimateParentIdLong || accountIdLong || null,
        ultimateParentName: ultimateParentName || accountName || null,
        stage: stage || "Pipeline",
        forecastCategory: forecastCategory || "Pipeline",
        type: type || "New Business",
        dealType: dealType || null,
        iArr: parseFloat(iArr) || 0,
        closeDate: closeDate || new Date().toISOString().split("T")[0],
        territoryUltimateGeo: territoryUltimateGeo || null,
        territoryArea: territoryArea || null,
        territoryRegion: territoryRegion || null,
        ownerName: user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : null,
        opportunityOwnerFullName: user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : null,
        opportunityOwnerEmail: user?.email || null,
        riskScore: 0,
        isDeal: true,
        forecastNotes: linkedOpportunityIds?.length ? `Grouped from: ${linkedOpportunityIds.join(", ")}` : null,
      };
      await storage.createOpportunity(newOpp as any);

      if (linkedOpportunityIds && Array.isArray(linkedOpportunityIds) && linkedOpportunityIds.length > 0) {
        for (const linkedId of linkedOpportunityIds) {
          const linkedOpp = allOpps.find(o => o.opportunityId === linkedId);
          if (linkedOpp) {
            await storage.updateOpportunity(linkedOpp.id, { parentDealOppId: oppId } as any);
          }
        }
      }

      res.json({ success: true, opportunityId: oppId, ...newOpp });
    } catch (err: any) {
      console.error("[ae/create-deal]", err);
      res.status(500).json({ message: "Failed to create deal" });
    }
  });

  app.post("/api/ae/remove-from-deal", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const { opportunityId } = req.body;
      if (!opportunityId) return res.status(400).json({ message: "opportunityId required" });

      const scope = await getTerritoryScope(req);
      const user = await storage.getUser(req.session.userId!);
      const userEmail = user?.email?.toLowerCase() || "";
      const fullName = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim().toLowerCase() : "";

      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);

      const opp = allOpps.find(o => o.opportunityId === opportunityId);
      if (!opp) return res.status(404).json({ message: "Opportunity not found" });

      const oe = (opp.opportunityOwnerEmail || "").toLowerCase();
      const on = (opp.opportunityOwnerFullName || opp.ownerName || "").toLowerCase();
      if (!((oe && oe === userEmail) || (fullName && on === fullName))) {
        return res.status(403).json({ message: "Not authorized" });
      }

      const parentDealOppId = (opp as any).parentDealOppId;
      if (!parentDealOppId) return res.status(400).json({ message: "Opportunity is not part of a deal" });

      await storage.updateOpportunity(opp.id, { parentDealOppId: null } as any);

      const dealOpp = allOpps.find(o => o.opportunityId === parentDealOppId);
      if (dealOpp) {
        const remainingChildren = allOpps.filter(o =>
          (o as any).parentDealOppId === parentDealOppId && o.opportunityId !== opportunityId
        );
        const newTotal = remainingChildren.reduce((s, o) => s + getOppIarr(o), 0);
        await storage.updateOpportunity(dealOpp.id, { iArr: newTotal } as any);
      }

      res.json({ success: true });
    } catch (err: any) {
      console.error("[ae/remove-from-deal]", err);
      res.status(500).json({ message: "Failed to remove from deal" });
    }
  });

  app.post("/api/ae/dissolve-deal", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const { dealOpportunityId } = req.body;
      if (!dealOpportunityId) return res.status(400).json({ message: "dealOpportunityId required" });

      let allOpps = await storage.getOpportunities(tenantId);
      const scope = await getTerritoryScope(req);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);

      const dealOpp = allOpps.find(o => o.opportunityId === dealOpportunityId && (o as any).isDeal);
      if (!dealOpp) return res.status(404).json({ message: "Deal not found" });

      const children = allOpps.filter(o => (o as any).parentDealOppId === dealOpportunityId);
      for (const child of children) {
        await storage.updateOpportunity(child.id, { parentDealOppId: null } as any);
      }
      await storage.updateOpportunity(dealOpp.id, { isDeal: false, iArr: getOppIarr(dealOpp) } as any);

      res.json({ success: true, removedCount: children.length });
    } catch (err: any) {
      console.error("[ae/dissolve-deal]", err);
      res.status(500).json({ message: "Failed to dissolve deal" });
    }
  });

  app.get("/api/ae/territory-aes", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      const aeMap = new Map<string, { name: string; email: string; oppCount: number; totalIarr: number }>();
      for (const o of allOpps) {
        const email = (o.opportunityOwnerEmail || "").toLowerCase();
        const name = o.opportunityOwnerFullName || o.ownerName || "";
        if (!name && !email) continue;
        const key = email || name.toLowerCase();
        if (aeMap.has(key)) {
          const existing = aeMap.get(key)!;
          existing.oppCount++;
          existing.totalIarr += getOppIarr(o);
        } else {
          aeMap.set(key, { name, email, oppCount: 1, totalIarr: getOppIarr(o) });
        }
      }
      const aes = Array.from(aeMap.values()).sort((a, b) => a.name.localeCompare(b.name));
      res.json(aes);
    } catch (err: any) {
      console.error("[ae/territory-aes]", err);
      res.status(500).json({ message: "Failed to load territory AEs" });
    }
  });

  app.get("/api/ae/territory-ae-summary", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);

      const rvpUserId = req.query.rvpUserId ? parseInt(req.query.rvpUserId as string) : undefined;
      if (rvpUserId) {
        const rvpAssignment = await storage.getUserPersonaAssignment(rvpUserId, tenantId);
        if (rvpAssignment) {
          const rvpScope: any = {
            level: "territory",
            geo: rvpAssignment.territoryGeo,
            area: rvpAssignment.territoryArea,
            region: rvpAssignment.territoryRegion,
            territory: rvpAssignment.territoryName,
          };
          allOpps = applyTerritoryScopeToOpps(allOpps, rvpScope);
        }
      }
      const aeMap = new Map<string, {
        name: string; email: string; oppCount: number; accountCount: number;
        totalIarr: number; closedWon: number; pipeline: number;
        committed: number; probable: number; upside: number; dealCount: number;
      }>();
      const aeAccountSets = new Map<string, Set<string>>();
      for (const o of allOpps) {
        const email = (o.opportunityOwnerEmail || "").toLowerCase();
        const name = o.opportunityOwnerFullName || o.ownerName || "";
        if (!name && !email) continue;
        const key = email || name.toLowerCase();
        const iarr = getOppIarr(o);
        const stage = (o.stage || "").toLowerCase();
        const fc2 = (o.forecastCategory || "").toLowerCase();
        const closed = stage.includes("closed won") || stage.includes("closed-won");
        const open = !stage.includes("closed") && !stage.includes("lost") && !stage.includes("churn");
        if (!aeMap.has(key)) {
          aeMap.set(key, { name, email, oppCount: 0, accountCount: 0, totalIarr: 0, closedWon: 0, pipeline: 0, committed: 0, probable: 0, upside: 0, dealCount: 0 });
          aeAccountSets.set(key, new Set());
        }
        const ae = aeMap.get(key)!;
        ae.oppCount++;
        ae.totalIarr += iarr;
        if (closed) ae.closedWon += iarr;
        if (open) ae.pipeline += iarr;
        if (fc2 === "committed" || fc2 === "commit") ae.committed += iarr;
        if (fc2 === "probable") ae.probable += iarr;
        if (fc2 === "upside") ae.upside += iarr;
        if ((o as any).isDeal) ae.dealCount++;
        const acctKey = o.ultimateParentIdLong || o.accountIdLong || o.accountName || "";
        if (acctKey) aeAccountSets.get(key)!.add(acctKey);
      }
      const result = Array.from(aeMap.entries()).map(([key, ae]) => ({
        ...ae,
        accountCount: aeAccountSets.get(key)?.size || 0,
        mathForecast: ae.closedWon + ae.committed + ae.probable,
      })).sort((a, b) => b.totalIarr - a.totalIarr);
      res.json(result);
    } catch (err: any) {
      console.error("[ae/territory-ae-summary]", err);
      res.status(500).json({ message: "Failed to load AE summary" });
    }
  });

  app.post("/api/ae/territory-team-summary", requireAuth, async (req, res) => {
    try {
      const { aeSummaries } = req.body;
      if (!aeSummaries || !Array.isArray(aeSummaries)) return res.status(400).json({ message: "aeSummaries required" });
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });
      const teamData = aeSummaries.map((ae: any) => `${ae.name}: ${ae.oppCount} opps, ${ae.accountCount} accounts, Closed Won $${(ae.closedWon/1000).toFixed(0)}K, Pipeline $${(ae.pipeline/1000).toFixed(0)}K, Committed $${(ae.committed/1000).toFixed(0)}K, Probable $${(ae.probable/1000).toFixed(0)}K, Upside $${(ae.upside/1000).toFixed(0)}K`).join("\n");
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are an RVP's executive briefing analyst. Given per-AE pipeline metrics, provide a concise team assessment (3-5 sentences). Highlight top performers, identify who needs support, flag pipeline concentration risks, and note forecast coverage gaps. Use specific names and numbers. Be direct and actionable — no fluff." },
          { role: "user", content: `Team Pipeline Summary:\n${teamData}\n\nProvide a brief executive assessment of this team.` },
        ],
        temperature: 0.7,
        max_tokens: 400,
      });
      res.json({ summary: response.choices[0]?.message?.content || "Unable to generate summary." });
    } catch (err: any) {
      console.error("[ae/territory-team-summary]", err);
      res.status(500).json({ message: "Failed to generate team summary" });
    }
  });

  app.get("/api/rvp/territory-rvp-summary", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);

      const allAssignments = await storage.getUserPersonaAssignments(tenantId);
      const rvpAssignments = allAssignments.filter(a => a.personaId === 7 && a.isActive);

      const users = await Promise.all(rvpAssignments.map(a => storage.getUser(a.userId)));
      const rvpResults: any[] = [];

      for (let i = 0; i < rvpAssignments.length; i++) {
        const assignment = rvpAssignments[i];
        const user = users[i];
        if (!user) continue;
        const rvpName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email;
        const rvpScope: any = {
          level: "territory",
          geo: assignment.territoryGeo,
          area: assignment.territoryArea,
          region: assignment.territoryRegion,
          territory: assignment.territoryName,
        };
        const rvpOpps = applyTerritoryScopeToOpps(allOpps, rvpScope);
        const aeSet = new Set<string>();
        const accountSet = new Set<string>();
        let oppCount = 0, closedWon = 0, pipeline = 0, committed = 0, probable = 0, upside = 0, totalIarr = 0;
        for (const o of rvpOpps) {
          const iarr = getOppIarr(o);
          const stage = (o.stage || "").toLowerCase();
          const fc2 = (o.forecastCategory || "").toLowerCase();
          const closed = stage.includes("closed won") || stage.includes("closed-won");
          const open = !stage.includes("closed") && !stage.includes("lost") && !stage.includes("churn");
          oppCount++;
          totalIarr += iarr;
          if (closed) closedWon += iarr;
          if (open) pipeline += iarr;
          if (fc2 === "committed" || fc2 === "commit") committed += iarr;
          if (fc2 === "probable") probable += iarr;
          if (fc2 === "upside") upside += iarr;
          const ownerKey = (o.opportunityOwnerEmail || o.opportunityOwnerFullName || o.ownerName || "").toLowerCase();
          if (ownerKey) aeSet.add(ownerKey);
          const acctKey = o.ultimateParentIdLong || o.accountIdLong || o.accountName || "";
          if (acctKey) accountSet.add(acctKey);
        }
        rvpResults.push({
          userId: user.id,
          name: rvpName,
          email: user.email,
          territoryGeo: assignment.territoryGeo || "",
          territoryArea: assignment.territoryArea || "",
          territoryRegion: assignment.territoryRegion || "",
          aeCount: aeSet.size,
          accountCount: accountSet.size,
          oppCount,
          closedWon,
          pipeline,
          committed,
          probable,
          upside,
          totalIarr,
          mathForecast: closedWon + committed + probable,
        });
      }
      rvpResults.sort((a, b) => b.totalIarr - a.totalIarr);
      res.json(rvpResults);
    } catch (err: any) {
      console.error("[rvp/territory-rvp-summary]", err);
      res.status(500).json({ message: "Failed to load RVP summary" });
    }
  });

  app.post("/api/rvp/territory-rvp-team-summary", requireAuth, async (req, res) => {
    try {
      const { rvpSummaries } = req.body;
      if (!rvpSummaries || !Array.isArray(rvpSummaries)) return res.status(400).json({ message: "rvpSummaries required" });
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });
      const teamData = rvpSummaries.map((r: any) => `${r.name} (${r.territoryArea || r.territoryRegion || r.territoryGeo || "Global"}): ${r.aeCount} AEs, ${r.oppCount} opps, ${r.accountCount} accounts, Closed Won $${(r.closedWon/1000).toFixed(0)}K, Pipeline $${(r.pipeline/1000).toFixed(0)}K, Math Forecast $${(r.mathForecast/1000).toFixed(0)}K, Total iARR $${(r.totalIarr/1000).toFixed(0)}K`).join("\n");
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are an AVP's executive briefing analyst. Given per-RVP pipeline metrics, provide a concise leadership assessment (3-5 sentences). Compare RVP territory performance, highlight who is ahead/behind, flag pipeline concentration risks, and identify coaching opportunities. Use specific names, territories, and numbers. Be direct and actionable." },
          { role: "user", content: `RVP Territory Summary:\n${teamData}\n\nProvide a brief executive assessment of this RVP team.` },
        ],
        temperature: 0.7,
        max_tokens: 400,
      });
      res.json({ summary: response.choices[0]?.message?.content || "Unable to generate summary." });
    } catch (err: any) {
      console.error("[rvp/territory-rvp-team-summary]", err);
      res.status(500).json({ message: "Failed to generate RVP team summary" });
    }
  });

  app.get("/api/ae/view-as", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const aeEmail = (req.query.email as string || "").toLowerCase();
      const aeName = (req.query.name as string || "").toLowerCase();
      if (!aeEmail && !aeName) return res.status(400).json({ message: "email or name required" });
      const scope = await getTerritoryScope(req);
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      const aeOpps = allOpps.filter(o => {
        const ownerEmail = (o.opportunityOwnerEmail || "").toLowerCase();
        const ownerName = (o.opportunityOwnerFullName || o.ownerName || "").toLowerCase();
        return (aeEmail && ownerEmail === aeEmail) || (aeName && ownerName === aeName);
      });
      const result = aeOpps.map(o => ({
        id: o.id,
        opportunityId: o.opportunityId,
        name: o.name,
        accountName: o.accountName,
        accountIdLong: o.accountIdLong,
        ultimateParentIdLong: o.ultimateParentIdLong,
        ultimateParentName: o.ultimateParentName,
        stage: o.stage,
        forecastCategory: o.forecastCategory,
        type: o.type,
        dealType: o.dealType,
        iArr: getOppIarr(o),
        closeDate: o.closeDate,
        territoryUltimateGeo: o.territoryUltimateGeo,
        territoryArea: o.territoryArea,
        territoryRegion: o.territoryRegion,
        parentDealOppId: (o as any).parentDealOppId || null,
        isDeal: (o as any).isDeal || false,
        accountOwnerEmail: o.accountOwnerEmail || null,
      }));
      res.json(result);
    } catch (err: any) {
      console.error("[ae/view-as]", err);
      res.status(500).json({ message: "Failed to load AE view" });
    }
  });

  app.get("/api/ae/view-as-accounts", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const aeEmail = (req.query.email as string || "").toLowerCase();
      const aeName = (req.query.name as string || "").toLowerCase();
      if (!aeEmail && !aeName) return res.status(400).json({ message: "email or name required" });
      const scope = await getTerritoryScope(req);
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      const aeOpps = allOpps.filter(o => {
        const ownerEmail = (o.opportunityOwnerEmail || "").toLowerCase();
        const ownerName = (o.opportunityOwnerFullName || o.ownerName || "").toLowerCase();
        const acctOwnerEmail = (o.accountOwnerEmail || "").toLowerCase();
        return (aeEmail && (ownerEmail === aeEmail || acctOwnerEmail === aeEmail)) ||
               (aeName && ownerName === aeName);
      });
      const accountMap = new Map<string, any>();
      for (const o of aeOpps) {
        const key = o.ultimateParentIdLong || o.accountIdLong || o.accountName;
        if (!key) continue;
        if (!accountMap.has(key)) {
          accountMap.set(key, {
            accountKey: key,
            accountName: o.ultimateParentName || o.accountName,
            totalIarr: 0,
            oppCount: 0,
            openOppCount: 0,
            closedWonIarr: 0,
          });
        }
        const acct = accountMap.get(key)!;
        const iarr = getOppIarr(o);
        acct.totalIarr += iarr;
        acct.oppCount++;
        if (o.stage && !o.stage.toLowerCase().includes("closed") && !o.stage.toLowerCase().includes("lost")) {
          acct.openOppCount++;
        }
        if (o.stage && o.stage.toLowerCase().includes("closed won")) {
          acct.closedWonIarr += iarr;
        }
      }
      const accounts = Array.from(accountMap.values()).sort((a, b) => b.totalIarr - a.totalIarr);
      res.json(accounts);
    } catch (err: any) {
      console.error("[ae/view-as-accounts]", err);
      res.status(500).json({ message: "Failed to load AE accounts" });
    }
  });

  app.get("/api/ae/territory-opps", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      const result = allOpps.map(o => ({
        id: o.id,
        opportunityId: o.opportunityId,
        name: o.name,
        accountName: o.accountName,
        accountIdLong: o.accountIdLong,
        ultimateParentIdLong: o.ultimateParentIdLong,
        ultimateParentName: o.ultimateParentName,
        stage: o.stage,
        forecastCategory: o.forecastCategory,
        type: o.type,
        dealType: o.dealType,
        iArr: getOppIarr(o),
        closeDate: o.closeDate,
        territoryUltimateGeo: o.territoryUltimateGeo,
        territoryArea: o.territoryArea,
        territoryRegion: o.territoryRegion,
        parentDealOppId: (o as any).parentDealOppId || null,
        isDeal: (o as any).isDeal || false,
        ownerName: o.opportunityOwnerFullName || o.ownerName || "",
        ownerEmail: o.opportunityOwnerEmail || "",
      }));
      res.json(result);
    } catch (err: any) {
      console.error("[ae/territory-opps]", err);
      res.status(500).json({ message: "Failed to load territory opportunities" });
    }
  });

  app.get("/api/ae/territory-accounts", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      const accountMap = new Map<string, any>();
      for (const o of allOpps) {
        const key = o.ultimateParentIdLong || o.accountIdLong || o.accountName;
        if (!key) continue;
        if (!accountMap.has(key)) {
          accountMap.set(key, {
            accountKey: key,
            accountName: o.ultimateParentName || o.accountName,
            totalIarr: 0,
            oppCount: 0,
            openOppCount: 0,
            closedWonIarr: 0,
            committed: 0,
            probable: 0,
            upside: 0,
            pipeline: 0,
          });
        }
        const acct = accountMap.get(key)!;
        const iarr = getOppIarr(o);
        const isParentDeal = (o as any).parentDealOppId;
        if (!isParentDeal) {
          acct.totalIarr += iarr;
          acct.oppCount++;
          const isOpen = o.stage && !o.stage.toLowerCase().includes("closed") && !o.stage.toLowerCase().includes("lost");
          if (isOpen) {
            acct.openOppCount++;
            acct.pipeline += iarr;
            const fc = o.forecastCategory;
            if (fc === "Committed" || fc === "Commit") acct.committed += iarr;
            else if (fc === "Probable") acct.probable += iarr;
            else if (fc === "Upside") acct.upside += iarr;
          }
          if (o.stage && o.stage.toLowerCase().includes("closed won")) {
            acct.closedWonIarr += iarr;
          }
        }
      }
      const accounts = Array.from(accountMap.values()).sort((a, b) => b.totalIarr - a.totalIarr);
      res.json(accounts);
    } catch (err: any) {
      console.error("[ae/territory-accounts]", err);
      res.status(500).json({ message: "Failed to load territory accounts" });
    }
  });

  app.get("/api/ruby/accounts", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const tenant = await storage.getTenant(tenantId);
      const threshold = tenant?.rubyAccountThreshold ?? 100000;
      const topazThreshold = tenant?.topazAccountThreshold ?? 100000;
      const groupBy = (req.query.groupBy as string) === "account" ? "account" : "parent";

      const quarterStart = req.query.quarterStart as string | undefined;
      const quarterEnd = req.query.quarterEnd as string | undefined;

      const [oppAggregates, accountArrRows, actionPlans, productDataRows] = await Promise.all([
        storage.getOpportunityAggregates(tenantId, groupBy, quarterStart, quarterEnd),
        storage.getAccountArrData(tenantId),
        storage.getRubyActionPlans(tenantId),
        storage.getAccountProductData(tenantId),
      ]);

      const productByParent = new Map<string, { rpaUnattended: number; rpaUser: number; ai: number; applicationTesting: number; support: number; other: number }>();
      for (const row of productDataRows) {
        const parentId = row.ultimateParentAccountId || "";
        if (!parentId) continue;
        const existing = productByParent.get(parentId);
        const entry = {
          rpaUnattended: (row.rpaUnattended ?? 0),
          rpaUser: (row.rpaUser ?? 0),
          ai: (row.ai ?? 0),
          applicationTesting: (row.applicationTesting ?? 0),
          support: (row.support ?? 0),
          other: (row.other ?? 0),
        };
        if (existing) {
          existing.rpaUnattended += entry.rpaUnattended;
          existing.rpaUser += entry.rpaUser;
          existing.ai += entry.ai;
          existing.applicationTesting += entry.applicationTesting;
          existing.support += entry.support;
          existing.other += entry.other;
        } else {
          productByParent.set(parentId, entry);
        }
      }

      const planMap = new Map(actionPlans.map(p => [p.ultimateParentIdLong, p]));

      const pipelineByParent = new Map<string, typeof oppAggregates[0]>();
      for (const agg of oppAggregates) {
        pipelineByParent.set(agg.parentId, agg);
      }

      const arrByParent = new Map<string, { totalArr: number; parentName: string; geo: string | null; area: string | null; region: string | null; territoryName: string | null; csm: string | null; ae: string | null; tam: string | null; execSponsor: string | null }>();
      for (const row of accountArrRows) {
        const parentId = groupBy === "account"
          ? (row.accountSfdcId || row.sfdcUltimateParentAccountId || "")
          : (row.sfdcUltimateParentAccountId || row.accountSfdcId || "");
        const parentName = groupBy === "account"
          ? (row.accountName || row.accountUltimateParentName || "")
          : (row.accountUltimateParentName || row.accountName || "");
        if (!parentId) continue;
        const amt = row.arrCc ?? 0;
        const existing = arrByParent.get(parentId);
        if (existing) {
          existing.totalArr += amt;
        } else {
          arrByParent.set(parentId, {
            totalArr: amt,
            parentName,
            geo: row.geo || null,
            area: row.area || null,
            region: row.region || null,
            territoryName: row.territoryName || null,
            csm: row.csm || null,
            ae: row.ae || null,
            tam: row.tam || null,
            execSponsor: row.execSponsor || null,
          });
        }
      }

      type MergedAccount = {
        ultimateParentName: string;
        ultimateParentIdLong: string;
        totalArr: number;
        pipelineSum: number;
        territoryRegion: string | null;
        territoryGeo: string | null;
        territoryArea: string | null;
        csm: string | null;
        ae: string | null;
        tam: string | null;
        execSponsor: string | null;
        stages: string[];
        forecastCategories: string[];
        closed: number;
        cwp: number;
        commit: number;
        probable: number;
      };

      const allParentIds = new Set([...arrByParent.keys(), ...pipelineByParent.keys()]);
      const mergedAccounts: MergedAccount[] = [];
      for (const parentId of allParentIds) {
        const arrData = arrByParent.get(parentId);
        const pipeline = pipelineByParent.get(parentId);
        mergedAccounts.push({
          ultimateParentIdLong: parentId,
          ultimateParentName: arrData?.parentName || pipeline?.parentName || "Unknown",
          totalArr: arrData?.totalArr ?? 0,
          pipelineSum: pipeline?.pipelineSum ?? 0,
          territoryRegion: arrData?.region || pipeline?.region || null,
          territoryGeo: arrData?.geo || pipeline?.geo || null,
          territoryArea: arrData?.area || pipeline?.area || null,
          csm: arrData?.csm || null,
          ae: arrData?.ae || null,
          tam: arrData?.tam || null,
          execSponsor: arrData?.execSponsor || null,
          stages: pipeline?.stages ?? [],
          forecastCategories: pipeline?.forecastCategories ?? [],
          closed: pipeline?.closed ?? 0,
          cwp: pipeline?.cwp ?? 0,
          commit: pipeline?.commit ?? 0,
          probable: pipeline?.probable ?? 0,
        });
      }

      let scopedAccounts = scope ? mergedAccounts.filter(a => {
        if (scope.geo && a.territoryGeo !== scope.geo) return false;
        if (scope.area && a.territoryArea !== scope.area) return false;
        if (scope.region && a.territoryRegion !== scope.region) return false;
        return true;
      }) : mergedAccounts;

      const personaKeys = await getPersonaScopedAccountKeys(req);
      if (personaKeys) {
        scopedAccounts = scopedAccounts.filter(a => personaKeys.has(a.ultimateParentIdLong));
      }

      const mapAccount = (a: MergedAccount, tier: "ruby" | "emerald" | "topaz" | "none") => {
        const plan = planMap.get(a.ultimateParentIdLong);
        const products = productByParent.get(a.ultimateParentIdLong);
        return {
          ultimateParentName: a.ultimateParentName,
          ultimateParentIdLong: a.ultimateParentIdLong,
          totalArr: a.totalArr,
          pipelineSum: a.pipelineSum,
          territory: a.territoryRegion || "Unassigned",
          geo: a.territoryGeo || "Unassigned",
          area: a.territoryArea || "Unassigned",
          csm: a.csm || plan?.csmName || "",
          ae: a.ae || "",
          tam: a.tam || "",
          execSponsor: a.execSponsor || "",
          actionPlanId: plan?.id || null,
          actionPlan: plan?.actionPlan || "",
          status: plan?.status || "not_started",
          tier,
          stages: a.stages,
          forecastCategories: a.forecastCategories,
          products: products || null,
        };
      };

      const rubyAccounts = scopedAccounts
        .filter(a => a.totalArr >= threshold && a.pipelineSum < 0 && Math.abs(a.pipelineSum) >= 0.03 * a.totalArr)
        .sort((a, b) => b.totalArr - a.totalArr)
        .map(a => mapAccount(a, "ruby"));

      const emeraldAccounts = scopedAccounts
        .filter(a => a.totalArr >= threshold && a.pipelineSum > 0 && Math.abs(a.pipelineSum) >= 0.03 * a.totalArr)
        .sort((a, b) => b.totalArr - a.totalArr)
        .map(a => mapAccount(a, "emerald"));

      const rubyEmeraldIds = new Set([
        ...rubyAccounts.map(a => a.ultimateParentIdLong),
        ...emeraldAccounts.map(a => a.ultimateParentIdLong),
      ]);

      const topazAccounts = scopedAccounts
        .filter(a => a.totalArr >= topazThreshold && !rubyEmeraldIds.has(a.ultimateParentIdLong) && (a.pipelineSum === 0 || Math.abs(a.pipelineSum) < 0.03 * a.totalArr))
        .sort((a, b) => b.totalArr - a.totalArr)
        .map(a => mapAccount(a, "topaz"));

      const dealThreshold = parseFloat(req.query.dealThreshold as string) || 100000;

      const scopedAggregates = scope ? oppAggregates.filter(a => {
        if (scope.geo && a.geo !== scope.geo) return false;
        if (scope.area && a.area !== scope.area) return false;
        if (scope.region && a.region !== scope.region) return false;
        return true;
      }) : oppAggregates;

      const largeDealsAccounts = scopedAggregates
        .map(a => {
          const totalForecast = a.closed + a.cwp + a.commit + a.probable;
          return { ...a, totalForecast };
        })
        .filter(a => a.totalForecast >= dealThreshold && a.totalForecast >= 0)
        .sort((a, b) => b.totalForecast - a.totalForecast)
        .map(a => {
          const plan = planMap.get(a.parentId);
          const arrData = arrByParent.get(a.parentId);
          return {
            ultimateParentName: a.parentName,
            ultimateParentIdLong: a.parentId,
            totalArr: a.totalForecast,
            pipelineSum: a.pipelineSum,
            territory: a.region || "Unassigned",
            geo: a.geo || "Unassigned",
            area: a.area || "Unassigned",
            csm: arrData?.csm || plan?.csmName || "",
            ae: arrData?.ae || "",
            tam: arrData?.tam || "",
            execSponsor: arrData?.execSponsor || "",
            actionPlanId: plan?.id || null,
            actionPlan: plan?.actionPlan || "",
            status: plan?.status || "not_started",
            tier: "large_deals" as const,
            closed: a.closed + a.cwp,
            closedWonBooked: a.closed,
            cwp: a.cwp,
            commit: a.commit,
            probable: a.probable,
            totalForecast: a.totalForecast,
            stages: a.stages,
            forecastCategories: a.forecastCategories,
            products: productByParent.get(a.parentId) || null,
          };
        });

      const rubyIds = new Set(rubyAccounts.map(a => a.ultimateParentIdLong));
      const emeraldIds = new Set(emeraldAccounts.map(a => a.ultimateParentIdLong));
      const topazIds = new Set(topazAccounts.map(a => a.ultimateParentIdLong));

      const allAccounts = scopedAccounts
        .sort((a, b) => b.totalArr - a.totalArr)
        .map(a => {
          const tier = rubyIds.has(a.ultimateParentIdLong) ? "ruby" : emeraldIds.has(a.ultimateParentIdLong) ? "emerald" : topazIds.has(a.ultimateParentIdLong) ? "topaz" : "none";
          return mapAccount(a, tier as any);
        });

      const effectiveLevel = getEffectiveScopeLevel(scope);
      res.json({ threshold, topazThreshold, dealThreshold, accounts: rubyAccounts, emeraldAccounts, topazAccounts, largeDealsAccounts, allAccounts, scopeLevel: effectiveLevel });
    } catch (err) {
      console.error("Ruby accounts error:", err);
      res.status(500).json({ message: "Failed to load ruby accounts" });
    }
  });

  app.post("/api/ruby/action-plans", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const schema = z.object({
        ultimateParentName: z.string().min(1),
        ultimateParentIdLong: z.string().min(1),
        territoryId: z.string().nullable().optional(),
        csmName: z.string().optional(),
        actionPlan: z.string().optional(),
        status: z.enum(["not_started", "in_progress", "on_track", "at_risk", "completed"]).optional(),
      });
      const data = schema.parse(req.body);
      const plan = await storage.upsertRubyActionPlan({
        tenantId,
        ultimateParentName: data.ultimateParentName,
        ultimateParentIdLong: data.ultimateParentIdLong,
        territoryId: data.territoryId ?? null,
        csmName: data.csmName || "",
        actionPlan: data.actionPlan || "",
        status: data.status || "not_started",
      });
      res.json(plan);
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Failed to save action plan" });
    }
  });

  app.patch("/api/ruby/action-plans/:id", requireAuth, async (req, res) => {
    try {
      const plans = await storage.getRubyActionPlans(req.session.tenantId!);
      const planId = parseInt(req.params.id);
      if (!plans.find(p => p.id === planId)) {
        return res.status(404).json({ message: "Action plan not found" });
      }
      const updated = await storage.updateRubyActionPlan(planId, req.body);
      if (!updated) return res.status(404).json({ message: "Action plan not found" });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update action plan" });
    }
  });

  // ---- TEMPLATE DOWNLOAD ENDPOINT ----

  const templateData: Record<string, { headers: string[]; rows: string[][] }> = {
    opportunities: {
      headers: ["opportunityId", "name", "accountIdLong", "accountName", "ultimateParentIdLong", "ultimateParentName", "territoryUltimateGeo", "territoryArea", "territoryRegion", "stage", "forecastCategory", "type", "dealType", "dealSubType", "iArr", "iArrCurrency", "billedArr", "billedArrCurrency", "totalAmount", "totalAmountCurrency", "tcv", "tcvCurrency", "period1BillingAmount", "period1BillingCurrency", "bookedArr", "bookedArrCurrency", "arrToRenew", "arrToRenewCurrency", "forecastAmount", "forecastAmountCurrency", "closeDate", "renewalExpiryDate", "duration", "contractStartDate", "contractEndDate", "reportingDate", "billingCycle", "riskScore"],
      rows: [
        ["OPP-100", "Acme Corp - Enterprise Expansion", "ACCT-100", "Acme Corp", "PARENT-100", "Acme Corp", "AMER", "North America", "East", "Negotiation", "Commit", "New Business", "Direct", "", "50000", "USD", "48000", "USD", "150000", "USD", "150000", "USD", "50000", "USD", "50000", "USD", "", "", "50000", "USD", "2026-06-30", "", "12", "2026-07-01", "2027-06-30", "2026-01-15", "Annual", "25"],
        ["OPP-101", "Globex - Platform Renewal", "ACCT-101", "Globex Inc", "PARENT-101", "Globex Inc", "AMER", "North America", "West", "Discovery", "Best Case", "Renewal", "Direct", "", "75000", "USD", "72000", "USD", "225000", "USD", "225000", "USD", "75000", "USD", "75000", "USD", "70000", "USD", "75000", "USD", "2026-07-15", "2026-07-01", "36", "2026-08-01", "2029-07-31", "2026-02-01", "Monthly", "40"],
        ["OPP-102", "Initech - Cloud Migration", "ACCT-102", "Initech", "PARENT-102", "Initech", "EMEA", "Europe", "UK", "Closed Won Booked", "Closed", "New Business", "Partner", "", "120000", "USD", "120000", "USD", "360000", "USD", "360000", "USD", "120000", "USD", "120000", "USD", "", "", "120000", "USD", "2026-03-01", "", "36", "2026-03-01", "2029-02-28", "2026-01-01", "Annual", "0"],
      ],
    },
    territories: {
      headers: ["territoryId", "name", "ownerName", "parentTerritoryId"],
      rows: [
        ["region-na", "North America", "VP North America", ""],
        ["team-enterprise", "Enterprise Team", "Director Enterprise", "region-na"],
        ["rep-1", "Sarah Jenkins Territory", "Sarah Jenkins", "team-enterprise"],
        ["rep-2", "Mike Torres Territory", "Mike Torres", "team-enterprise"],
      ],
    },
    quotas: {
      headers: ["userName", "territoryId", "userRole", "q1", "q2", "q3", "q4"],
      rows: [
        ["Sarah Jenkins", "rep-1", "Rep", "250000", "250000", "300000", "300000"],
        ["Mike Torres", "rep-2", "Rep", "200000", "225000", "250000", "275000"],
      ],
    },
    territory_owners: {
      headers: ["email", "firstName", "lastName", "geo", "area", "region"],
      rows: [
        ["john.smith@company.com", "John", "Smith", "AMER", "AMER SUMMIT", "AMER SUMMIT Manufacturing"],
        ["john.smith@company.com", "John", "Smith", "AMER", "AMER FINS", "AMER FINS West"],
        ["john.smith@company.com", "John", "Smith", "EMEA", "", ""],
        ["jane.doe@company.com", "Jane", "Doe", "AMER", "AMER Commercial", ""],
        ["jane.doe@company.com", "Jane", "Doe", "AMER", "AMER HLS", ""],
        ["bob.jones@company.com", "Bob", "Jones", "AMER", "AMER SUMMIT", ""],
      ],
    },
    kpi_snapshots: {
      headers: ["quota", "closedWon", "commit", "bestCase", "pipeline", "gap", "prediction", "week"],
      rows: [
        ["2500000", "500000", "600000", "900000", "3000000", "1400000", "1370000", "Week 6"],
        ["2500000", "650000", "750000", "1050000", "2800000", "1100000", "1500000", "Week 7"],
      ],
    },
  };

  app.get("/api/admin/template/:type/:format", (req, res) => {
    const { type, format } = req.params;
    const template = templateData[type];
    if (!template) {
      return res.status(404).json({ error: "Unknown template type" });
    }
    if (format !== "csv" && format !== "json") {
      return res.status(400).json({ error: "Format must be csv or json" });
    }

    if (format === "csv") {
      const lines = [template.headers.join(",")];
      template.rows.forEach((row) => {
        lines.push(row.map((cell) => {
          if (cell.includes(",") || cell.includes('"') || cell.includes("\n")) {
            return `"${cell.replace(/"/g, '""')}"`;
          }
          return cell;
        }).join(","));
      });
      const content = lines.join("\n");
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="${type}_template.csv"`);
      return res.send(content);
    } else {
      const jsonData = template.rows.map((row) => {
        const obj: Record<string, string | number | null> = {};
        template.headers.forEach((header, i) => {
          const val = row[i];
          if (val === "") {
            obj[header] = null;
          } else if (!isNaN(Number(val)) && val !== "") {
            obj[header] = Number(val);
          } else {
            obj[header] = val;
          }
        });
        return obj;
      });
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Content-Disposition", `attachment; filename="${type}_template.json"`);
      return res.send(JSON.stringify(jsonData, null, 2));
    }
  });

  // ---- SEED ENDPOINT (for demo purposes) ----

  app.post("/api/seed", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;

      const existingOpps = await storage.getOpportunities(tenantId);
      if (existingOpps.length > 0) {
        return res.json({ message: "Data already seeded", count: existingOpps.length });
      }

      const accounts = [
        { name: "Acme Corp", accountId: "ACCT-001", parentId: "PARENT-001", parentName: "Acme Corp" },
        { name: "Globex", accountId: "ACCT-002", parentId: "PARENT-002", parentName: "Globex" },
        { name: "Soylent Corp", accountId: "ACCT-003", parentId: "PARENT-003", parentName: "Soylent Corp" },
        { name: "Initech", accountId: "ACCT-004", parentId: "PARENT-004", parentName: "Initech" },
        { name: "Umbrella Corp", accountId: "ACCT-005", parentId: "PARENT-005", parentName: "Umbrella Corp" },
        { name: "Massive Dynamic", accountId: "ACCT-006", parentId: "PARENT-006", parentName: "Massive Dynamic" },
        { name: "Hooli", accountId: "ACCT-007", parentId: "PARENT-007", parentName: "Hooli" },
        { name: "Vehement Capital", accountId: "ACCT-008", parentId: "PARENT-008", parentName: "Vehement Capital" },
        { name: "Stark Industries", accountId: "ACCT-009", parentId: "PARENT-009", parentName: "Stark Industries" },
        { name: "Wayne Enterprises", accountId: "ACCT-010", parentId: "PARENT-010", parentName: "Wayne Enterprises" },
      ];

      const territoryRegions = ["East", "West", "Central", "South", "North"];
      const territoryAreas = ["North America", "North America", "North America", "North America", "North America"];
      const territoryGeos = ["AMER", "AMER", "AMER", "AMER", "AMER"];
      const stages = ["Negotiation", "Discovery", "Qualification", "Proposal", "Closed Won Booked", "Closed Won Pending", "Closed Lost"];

      const createdOpps = [];
      for (let i = 0; i < 50; i++) {
        const iArr = Math.floor(Math.random() * 105000) + 15000;
        const riskScore = Math.floor(Math.random() * 100);
        const regionIdx = i % 5;
        const account = accounts[i % accounts.length];

        const rand = Math.random();
        let stage: string;
        let forecastCategory: string;
        if (rand < 0.30) {
          stage = ["Closed Won Booked", "Closed Won Pending"][Math.floor(Math.random() * 2)];
          forecastCategory = "Closed";
        } else if (rand < 0.55) {
          stage = "Negotiation";
          forecastCategory = "Commit";
        } else if (rand < 0.80) {
          stage = "Discovery";
          forecastCategory = "Pipeline";
        } else {
          stage = "Qualification";
          forecastCategory = "Pipeline";
        }

        const riskFactors: string[] = [];
        if (riskScore > 50) riskFactors.push("No activity > 14 days");
        if (riskScore > 70) riskFactors.push("Push counter > 3");
        if (riskScore > 80) riskFactors.push("Single threaded");

        const closeDay = Math.floor(Math.random() * 90);
        const closeDate = new Date();
        closeDate.setDate(closeDate.getDate() + closeDay);
        const lastActivityDay = Math.floor(Math.random() * 20);
        const lastActivityDate = new Date();
        lastActivityDate.setDate(lastActivityDate.getDate() - lastActivityDay);

        const billedArr = Math.round(iArr * 0.95);
        const totalAmount = iArr * 3;
        const opp = await storage.createOpportunity({
          tenantId,
          opportunityId: `OPP-${String(i + 1).padStart(3, "0")}`,
          name: `${account.name} - 2026 Expansion`,
          accountIdLong: account.accountId,
          accountName: account.name,
          ultimateParentIdLong: account.parentId,
          ultimateParentName: account.parentName,
          territoryUltimateGeo: territoryGeos[regionIdx],
          territoryArea: territoryAreas[regionIdx],
          territoryRegion: territoryRegions[regionIdx],
          stage,
          forecastCategory,
          type: ["New Business", "Renewal", "Expansion"][i % 3],
          dealType: "Direct",
          dealSubType: null,
          iArr,
          iArrCurrency: "USD",
          billedArr,
          billedArrCurrency: "USD",
          totalAmount,
          totalAmountCurrency: "USD",
          tcv: totalAmount,
          tcvCurrency: "USD",
          period1BillingAmount: Math.round(iArr / 12),
          period1BillingCurrency: "USD",
          bookedArr: isClosedWon(stage) ? iArr : null,
          bookedArrCurrency: "USD",
          arrToRenew: null,
          arrToRenewCurrency: null,
          forecastAmount: iArr,
          forecastAmountCurrency: "USD",
          closeDate: closeDate.toISOString().split("T")[0],
          renewalExpiryDate: null,
          duration: 12,
          contractStartDate: null,
          contractEndDate: null,
          reportingDate: null,
          billingCycle: "Annual",
          riskScore,
          riskFactors,
          lastActivityDate: lastActivityDate.toISOString().split("T")[0],
          nextStep: "Schedule follow-up with stakeholder",
        });
        createdOpps.push(opp);
      }

      for (let i = 0; i < Math.min(5, createdOpps.length); i++) {
        const opp = createdOpps[i];
        const actTypes = ["email", "meeting", "call"];
        const subjects = ["Follow up on proposal", "Product Demo with Engineering", "Discovery Call"];
        for (let j = 0; j < 3; j++) {
          const d = new Date();
          d.setDate(d.getDate() - (j * 4 + 2));
          await storage.createActivity({
            tenantId,
            opportunityId: opp.id,
            type: actTypes[j],
            subject: subjects[j],
            userName: opp.accountName,
            activityDate: d,
          });
        }

        const historyItems = [
          { field: "Stage", oldValue: "Discovery", newValue: opp.stage, daysAgo: 5 },
          { field: "Close Date", oldValue: "2026-03-15", newValue: "2026-04-01", daysAgo: 8 },
          { field: "iARR", oldValue: "$45,000", newValue: `$${opp.iArr.toLocaleString()}`, daysAgo: 10 },
        ];
        for (const h of historyItems) {
          const d = new Date();
          d.setDate(d.getDate() - h.daysAgo);
          await storage.createDealHistory({
            tenantId,
            opportunityId: opp.id,
            field: h.field,
            oldValue: h.oldValue,
            newValue: h.newValue,
            changedBy: opp.accountName,
            changedAt: d,
          });
        }

        await storage.createDealNote({
          tenantId,
          opportunityId: opp.id,
          content: "Customer mentioned they are evaluating competitors. Need to emphasize our AI capabilities.",
          authorName: opp.accountName,
        });
      }

      const territories = [
        { territoryId: "region-na", name: "North America", ownerName: "VP Sales NA", parentTerritoryId: null },
        { territoryId: "team-east", name: "East Coast", ownerName: "Dir East", parentTerritoryId: "region-na" },
        { territoryId: "rep-1", name: "Sarah Jenkins", ownerName: "Sarah Jenkins", parentTerritoryId: "team-east" },
        { territoryId: "rep-2", name: "Mike Ross", ownerName: "Mike Ross", parentTerritoryId: "team-east" },
        { territoryId: "rep-3", name: "Jessica Pearson", ownerName: "Jessica Pearson", parentTerritoryId: "team-east" },
        { territoryId: "team-west", name: "West Coast", ownerName: "Dir West", parentTerritoryId: "region-na" },
        { territoryId: "rep-4", name: "Harvey Specter", ownerName: "Harvey Specter", parentTerritoryId: "team-west" },
        { territoryId: "rep-5", name: "Louis Litt", ownerName: "Louis Litt", parentTerritoryId: "team-west" },
      ];

      for (const t of territories) {
        await storage.createForecastTerritory({ tenantId, ...t });
      }

      const weeks = ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"];
      const trendData = [
        { commit: 400000, bestCase: 800000, closedWon: 100000 },
        { commit: 450000, bestCase: 900000, closedWon: 250000 },
        { commit: 550000, bestCase: 950000, closedWon: 400000 },
        { commit: 580000, bestCase: 1100000, closedWon: 600000 },
        { commit: 620000, bestCase: 1200000, closedWon: 850000 },
      ];
      for (let i = 0; i < weeks.length; i++) {
        const d = trendData[i];
        await storage.createKpiSnapshot({
          tenantId,
          quota: 2500000,
          closedWon: d.closedWon,
          commit: d.commit,
          bestCase: d.bestCase,
          pipeline: 3400000,
          gap: Math.max(0, 2500000 - (d.closedWon + d.commit)),
          prediction: d.closedWon + d.commit + Math.round(d.bestCase * 0.5),
          week: weeks[i],
        });
      }

      const riskyOpps = createdOpps.filter(o => o.riskScore > 50).slice(0, 8);
      for (let i = 0; i < riskyOpps.length; i++) {
        const opp = riskyOpps[i];
        const alertTypes = [
          { type: "stalled", severity: "high", title: "Deal Stalled", desc: `No activity for 14 days on ${opp.name}` },
          { type: "pushed", severity: "medium", title: "Close Date Pushed", desc: `${opp.name} pushed from March to April` },
          { type: "risk_score", severity: "high", title: "Risk Score Spike", desc: `Risk score increased by 20 points for ${opp.accountName}` },
        ];
        const at = alertTypes[i % 3];
        const d = new Date();
        d.setDate(d.getDate() - i);
        await storage.createAlert({
          tenantId,
          type: at.type,
          severity: at.severity,
          title: at.title,
          description: at.desc,
          dealId: opp.id,
          isRead: i % 3 === 2,
          createdAt: d,
        });
      }

      const quotaData = [
        { userName: "Sarah Jenkins", territoryId: "rep-1", userRole: "Rep", q1: 250000, q2: 250000, q3: 250000, q4: 250000 },
        { userName: "Mike Ross", territoryId: "rep-2", userRole: "Rep", q1: 250000, q2: 250000, q3: 250000, q4: 250000 },
        { userName: "Jessica Pearson", territoryId: "rep-3", userRole: "Rep", q1: 300000, q2: 300000, q3: 350000, q4: 350000 },
        { userName: "Harvey Specter", territoryId: "rep-4", userRole: "Rep", q1: 350000, q2: 350000, q3: 400000, q4: 400000 },
        { userName: "Louis Litt", territoryId: "rep-5", userRole: "Rep", q1: 350000, q2: 350000, q3: 350000, q4: 350000 },
      ];
      for (const q of quotaData) {
        await storage.createQuota({ tenantId, ...q });
      }

      // Create two forecast snapshots for bridge comparison
      const snapshot1Data = createdOpps.map((o) => ({
        id: o.id,
        opportunityId: o.opportunityId,
        name: o.name,
        accountIdLong: o.accountIdLong,
        accountName: o.accountName,
        ultimateParentIdLong: o.ultimateParentIdLong,
        ultimateParentName: o.ultimateParentName,
        stage: o.stage,
        iArr: o.iArr,
        forecastCategory: o.forecastCategory,
        territoryRegion: o.territoryRegion,
        closeDate: o.closeDate,
        riskScore: o.riskScore,
      }));

      const twoWeeksAgo = new Date();
      twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
      await storage.createForecastSnapshot({
        tenantId,
        snapshotName: "Week 3 Forecast",
        snapshotDate: twoWeeksAgo,
        data: snapshot1Data,
      });

      const snapshot2Data = snapshot1Data.map((o, i) => {
        const modified = { ...o };
        if (i === 0) { modified.iArr = o.iArr * 1.2; }
        if (i === 1) { modified.forecastCategory = "Commit"; }
        if (i === 2) { modified.stage = "Closed Won Booked"; }
        if (i === 5) { modified.iArr = o.iArr * 0.7; modified.riskScore = 75; }
        if (i === 8) { modified.forecastCategory = "Pipeline"; }
        return modified;
      });
      snapshot2Data.push({
        id: 999,
        opportunityId: "OPP-051",
        name: "New Corp - Fresh Pipeline",
        accountIdLong: "ACCT-051",
        accountName: "New Corp",
        ultimateParentIdLong: "PARENT-051",
        ultimateParentName: "New Corp",
        stage: "Discovery",
        iArr: 85000,
        forecastCategory: "Pipeline",
        territoryRegion: "East",
        closeDate: "2026-08-15",
        riskScore: 10,
      });

      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      await storage.createForecastSnapshot({
        tenantId,
        snapshotName: "Week 5 Forecast",
        snapshotDate: oneWeekAgo,
        data: snapshot2Data,
      });

      // Seed ruby action plans for high-value accounts
      const rubyPlans = [
        { ultimateParentName: "Acme Corp", ultimateParentIdLong: "PARENT-001", csmName: "Sarah Jenkins", actionPlan: "Schedule QBR with VP Engineering. Present ROI analysis and expansion options for 2026.", status: "in_progress" as const },
        { ultimateParentName: "Stark Industries", ultimateParentIdLong: "PARENT-009", csmName: "Harvey Specter", actionPlan: "Coordinate with solutions team on custom integration requirements. Target close by end of Q2.", status: "on_track" as const },
        { ultimateParentName: "Wayne Enterprises", ultimateParentIdLong: "PARENT-010", csmName: "Louis Litt", actionPlan: "Renewal at risk - competitor evaluation underway. Executive sponsor meeting needed.", status: "at_risk" as const },
      ];
      for (const rp of rubyPlans) {
        await storage.upsertRubyActionPlan({ tenantId, ...rp, territoryId: null });
      }

      res.json({ message: "Seeded successfully", opportunities: createdOpps.length });
    } catch (err) {
      console.error("Seed error:", err);
      res.status(500).json({ message: "Seed failed" });
    }
  });

  // ---- AI DATA EXPLORER ----

  const aiClient = new OpenAI({
    apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  });

  app.post("/api/ai/portfolio-summary", requireAuth, async (req: Request, res: Response) => {
    try {
      const { context, totalAccounts, totalArr, totalPipeline, totalClosedWon } = req.body;
      if (!context) return res.status(400).json({ message: "context is required" });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await aiClient.chat.completions.create({
        model: "gpt-4o-mini",
        stream: true,
        messages: [
          {
            role: "system",
            content: `You are a strategic sales advisor providing a concise, actionable portfolio analysis for an Account Executive. Write a flowing 2-3 paragraph narrative — no markdown headers, no bullet points, no numbered lists. Use **bold** for account names and key metrics throughout.

In the first paragraph, assess overall portfolio health: pipeline coverage, deal velocity, closed-won momentum, and any concentration risks. Name specific accounts showing strength.

In the second paragraph, flag specific risks and attention areas: stalled accounts, under-actioned deals, forecast gaps, and close dates approaching without sufficient activity. Be direct about which accounts need immediate attention.

In the third paragraph, recommend 2-3 specific next moves the AE should make THIS WEEK based on the data. Keep it actionable and coaching-oriented, like a trusted sales mentor giving direct feedback.`
          },
          {
            role: "user",
            content: `Generate a strategic portfolio analysis for this AE's book of business:

Summary Metrics:
- Total Accounts: ${totalAccounts}
- Total ARR: $${(totalArr || 0).toLocaleString()}
- Total Pipeline: $${(totalPipeline || 0).toLocaleString()}
- Total Closed Won: $${(totalClosedWon || 0).toLocaleString()}
- Pipeline-to-Closed Ratio: ${(totalClosedWon || 0) > 0 ? ((totalPipeline || 0) / (totalClosedWon || 1)).toFixed(1) + 'x' : 'N/A'}

Account Details (Name: ARR, Pipeline, Closed Won, Committed, Probable, Upside, Opp Count, Actions Count):
${context}

Pay special attention to:
1. Accounts with 0 actions — these may be neglected
2. Accounts with high pipeline but low committed — conversion risk
3. Accounts with large ARR but little pipeline — renewal/growth risk
4. Action distribution across the portfolio — is the AE spreading effort effectively?`
          }
        ],
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error("[ai/portfolio-summary]", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to generate summary" });
      } else {
        res.end();
      }
    }
  });

  app.post("/api/ai/deal-activity-summary", requireAuth, async (req: Request, res: Response) => {
    try {
      const { context } = req.body;
      if (!context) return res.status(400).json({ message: "context is required" });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await aiClient.chat.completions.create({
        model: "gpt-4o-mini",
        stream: true,
        messages: [
          {
            role: "system",
            content: `You are a seasoned sales manager providing feedback on an AE's deal activity. Write a concise 2-3 paragraph analysis in a coaching tone. Focus on:
- Which opportunities show recent activity and momentum (name them with **bold**)
- Which opportunities have gone quiet or stale with no recent movement — flag these clearly
- Any deals with close dates approaching that lack sufficient activity
- Overall activity distribution — is the AE spreading effort effectively or neglecting key deals?
Keep it direct and actionable. Use **bold** for account/deal names and key metrics. Write as flowing paragraphs, not bullet points or sections.`
          },
          {
            role: "user",
            content: `Analyze this AE's deal activity and provide manager-style feedback:\n\n${context}`
          }
        ],
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error("[ai/deal-activity-summary]", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to generate summary" });
      } else {
        res.end();
      }
    }
  });

  app.post("/api/ai/chat", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const { message, history } = req.body;
      if (!message) return res.status(400).json({ message: "message is required" });

      const opps = await storage.getOpportunities(tenantId);

      const openOpps = opps.filter(o => isOpen(o.stage));
      const closedWonOpps = opps.filter(o => isClosedWon(o.stage));
      const churnOpps = opps.filter(o => isChurn(o.stage));

      const getOppAmt = (o: any) => getOppIarr(o);
      const totalPipeline = openOpps.reduce((s, o) => s + getOppAmt(o), 0);
      const totalClosedWon = closedWonOpps.reduce((s, o) => s + getOppAmt(o), 0);
      const totalChurn = churnOpps.reduce((s, o) => s + getOppAmt(o), 0);
      const committed = openOpps.filter(o => o.forecastCategory === "Committed" || o.forecastCategory === "Commit").reduce((s, o) => s + getOppAmt(o), 0);
      const probable = openOpps.filter(o => o.forecastCategory === "Probable").reduce((s, o) => s + getOppAmt(o), 0);
      const upside = openOpps.filter(o => o.forecastCategory === "Upside").reduce((s, o) => s + getOppAmt(o), 0);

      const geoBreakdown: Record<string, number> = {};
      openOpps.forEach(o => {
        const geo = o.territoryUltimateGeo || "Unassigned";
        geoBreakdown[geo] = (geoBreakdown[geo] || 0) + getOppAmt(o);
      });

      const stageBreakdown: Record<string, number> = {};
      opps.forEach(o => {
        stageBreakdown[o.stage] = (stageBreakdown[o.stage] || 0) + 1;
      });

      const topDeals = [...openOpps].sort((a, b) => getOppAmt(b) - getOppAmt(a)).slice(0, 20);
      const topDealsText = topDeals.map(d => `- ${d.name} (${d.accountName}): $${getOppAmt(d).toLocaleString()} | ${d.forecastCategory} | ${d.stage} | ${d.territoryUltimateGeo || 'N/A'} > ${d.territoryArea || 'N/A'} > ${d.territoryRegion || 'N/A'}`).join("\n");

      const dataContext = `
REVENUE DATA SUMMARY (Segment Reporting Quarter iARR converted):
- Total Opportunities: ${opps.length}
- Open Pipeline: ${openOpps.length} deals, $${totalPipeline.toLocaleString()}
- Closed Won: ${closedWonOpps.length} deals, $${totalClosedWon.toLocaleString()}
- Churn/Lost: ${churnOpps.length} deals, $${totalChurn.toLocaleString()}

FORECAST CATEGORIES (Open Pipeline):
- Committed: $${committed.toLocaleString()}
- Probable: $${probable.toLocaleString()}
- Upside: $${upside.toLocaleString()}
- Math Forecast (Closed Won + Committed + Probable): $${(totalClosedWon + committed + probable).toLocaleString()}

PIPELINE BY GEOGRAPHY:
${Object.entries(geoBreakdown).map(([geo, amt]) => `- ${geo}: $${amt.toLocaleString()}`).join("\n")}

STAGE DISTRIBUTION:
${Object.entries(stageBreakdown).map(([stage, count]) => `- ${stage}: ${count} deals`).join("\n")}

TOP 20 DEALS (by iARR):
${topDealsText}
`;

      const systemPrompt = `You are RevPulse AI, an intelligent revenue analytics assistant. You help sales leaders and revenue operations teams understand their pipeline, forecast, and deal data.

You have access to the following real-time data from the user's CRM:
${dataContext}

Guidelines:
- Answer questions about pipeline, forecast, deals, accounts, territories, and revenue metrics
- Use actual numbers from the data provided - never make up data
- Format currency values clearly (e.g., $1,234,567)
- Keep responses concise and actionable
- When asked about specific deals or accounts, search the data provided
- If you can't answer something from the available data, say so clearly
- Use Segment Reporting Quarter iARR (converted) for all financial calculations, not Billed ARR`;

      const messages: any[] = [
        { role: "system", content: systemPrompt },
      ];

      if (history && Array.isArray(history)) {
        for (const h of history.slice(-10)) {
          messages.push({ role: h.role, content: h.content });
        }
      }
      messages.push({ role: "user", content: message });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await aiClient.chat.completions.create({
        model: "gpt-5.2",
        messages,
        stream: true,
        max_completion_tokens: 2048,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      console.error("AI chat error:", err);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "AI request failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ message: "AI chat failed" });
      }
    }
  });

  // ─── Forecast Builder ─────────────────────────────────────────────
  app.get("/api/forecast-builder/data", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const quarterParam = req.query.quarter as string | undefined;
      const geoFilter = req.query.geo as string | undefined;
      const areaFilter = req.query.area as string | undefined;
      const regionFilter = req.query.region as string | undefined;
      const tenant = await storage.getTenant(tenantId);
      const fiscalStart = tenant?.fiscalYearStart || "jan";

      const settingsFromDb = quarterParam
        ? await storage.getBuilderSettings(tenantId, quarterParam)
        : undefined;
      const dealThreshold = settingsFromDb?.dealThreshold ?? (parseFloat(req.query.dealThreshold as string) || 100000);
      const dscThreshold = settingsFromDb?.dscThreshold ?? (parseFloat(req.query.dscThreshold as string) || 100000);
      const flowConversionRate = settingsFromDb?.flowConversionRate ?? 50;

      let opps = await storage.getOpportunities(tenantId);
      const scope = await getTerritoryScope(req);
      opps = applyTerritoryScopeToOpps(opps, scope);

      let quarterStart: Date | null = null;
      let quarterEnd: Date | null = null;
      if (quarterParam) {
        const range = getFiscalQuarterRange(quarterParam, fiscalStart);
        if (range) {
          opps = opps.filter(o => oppInQuarterRange(o, range));
          quarterStart = range.start;
          quarterEnd = range.end;
        }
      }

      const allGeos = [...new Set(opps.map(o => o.territoryUltimateGeo || "Unassigned").filter(Boolean))].sort();
      const allAreas = [...new Set(opps.map(o => o.territoryArea || "Unassigned").filter(Boolean))].sort();
      const allRegions = [...new Set(opps.map(o => o.territoryRegion || "Unassigned").filter(Boolean))].sort();

      if (geoFilter) {
        const geos = geoFilter.split(",");
        opps = opps.filter(o => geos.includes(o.territoryUltimateGeo || "Unassigned"));
      }
      if (areaFilter) {
        const areas = areaFilter.split(",");
        opps = opps.filter(o => areas.includes(o.territoryArea || "Unassigned"));
      }
      if (regionFilter) {
        const regions = regionFilter.split(",");
        opps = opps.filter(o => regions.includes(o.territoryRegion || "Unassigned"));
      }

      const adjustments = quarterParam
        ? await storage.getBuilderAdjustments(tenantId, quarterParam)
        : [];
      const adjMap = new Map<string, typeof adjustments[0]>();
      for (const a of adjustments) {
        adjMap.set(`${a.category}:${a.accountKey}`, a);
      }

      const accountMap = new Map<string, { name: string; geo: string; area: string; region: string; opps: any[] }>();
      for (const o of opps) {
        const accountKey = o.ultimateParentIdLong || o.accountIdLong;
        const accountName = o.ultimateParentName || o.accountName;
        if (!accountMap.has(accountKey)) {
          accountMap.set(accountKey, {
            name: accountName,
            geo: o.territoryUltimateGeo || "Unassigned",
            area: o.territoryArea || "Unassigned",
            region: o.territoryRegion || "Unassigned",
            opps: [],
          });
        }
        accountMap.get(accountKey)!.opps.push(o);
      }

      const buildCategory = (filterFn: (totalForecast: number) => boolean) => {
        const accounts: any[] = [];
        for (const [accountKey, acctData] of accountMap.entries()) {
          const closedWonBooked = acctData.opps
            .filter(o => o.stage === "Closed Won Booked")
            .reduce((s, o) => s + getOppIarr(o), 0);
          const cwp = acctData.opps
            .filter(o => o.stage === "Closed Won Pending")
            .reduce((s, o) => s + getOppIarr(o), 0);
          const closed = closedWonBooked + cwp;
          const remaining = acctData.opps.filter(o => o.stage !== "Closed Won Booked" && o.stage !== "Closed Won Pending" && isOpen(o.stage));
          const commit = remaining
            .filter(o => o.forecastCategory === "Commit")
            .reduce((s, o) => s + getOppIarr(o), 0);
          const probable = remaining
            .filter(o => o.forecastCategory === "Probable")
            .reduce((s, o) => s + getOppIarr(o), 0);
          const totalForecast = closed + commit + probable;
          const pipeline = remaining
            .filter(o => o.forecastCategory !== "Omitted")
            .reduce((s, o) => s + getOppIarr(o), 0);

          if (!filterFn(totalForecast)) continue;

          const oppDetails = acctData.opps.map(o => ({
            opportunityId: o.opportunityId,
            name: o.name,
            stage: o.stage,
            forecastCategory: o.forecastCategory,
            iArr: getOppIarr(o),
            closeDate: o.closeDate,
            ownerName: o.ownerName,
            riskScore: o.riskScore,
            nextStep: o.nextStep,
            type: o.type,
            dealType: o.dealType,
            probability: o.probability,
          }));
          accounts.push({
            accountKey,
            name: acctData.name,
            geo: acctData.geo,
            area: acctData.area,
            region: acctData.region,
            closedWonBooked,
            cwp,
            closed,
            commit,
            probable,
            pipeline,
            totalForecast,
            oppCount: acctData.opps.length,
            opportunities: oppDetails,
          });
        }
        return accounts;
      };

      const largeDealAccounts = buildCategory(tf => tf >= dealThreshold);
      const flowAccounts = buildCategory(tf => tf >= 0 && tf < dealThreshold);
      const largeDscAccounts = buildCategory(tf => tf < 0 && Math.abs(tf) >= dscThreshold);
      const smallDscAccounts = buildCategory(tf => tf < 0 && Math.abs(tf) < dscThreshold);

      const summarize = (accounts: any[], catKey: string) => {
        let totalCWB = 0, totalCWP = 0, totalClosed = 0, totalToGo = 0, handicapTotal = 0;
        const accountsWithAdj = accounts.map(a => {
          const adj = adjMap.get(`${catKey}:${a.accountKey}`);
          const handicap = adj?.handicapAmount ?? 0;
          const isFlagged = adj?.isFlagged ?? false;
          const flagNote = adj?.flagNote ?? "";
          const flaggedByName = adj?.flaggedByName ?? "";
          totalCWB += a.closedWonBooked;
          totalCWP += a.cwp;
          totalClosed += a.closed;
          totalToGo += (a.commit + a.probable);
          handicapTotal += handicap;
          return { ...a, handicapAmount: handicap, isFlagged, flagNote, flaggedByName };
        });
        return {
          accounts: accountsWithAdj,
          totalCWB,
          totalCWP,
          totalClosed,
          totalToGo,
          handicapTotal,
          adjustedToGo: totalToGo + handicapTotal,
          total: totalClosed + totalToGo + handicapTotal,
        };
      };

      const now = new Date();
      let daysInQuarter = 90;
      let daysElapsed = 45;
      let daysRemaining = 45;
      if (quarterStart && quarterEnd) {
        daysInQuarter = Math.ceil((quarterEnd.getTime() - quarterStart.getTime()) / (1000 * 60 * 60 * 24));
        daysElapsed = Math.max(0, Math.ceil((now.getTime() - quarterStart.getTime()) / (1000 * 60 * 60 * 24)));
        daysRemaining = Math.max(0, daysInQuarter - daysElapsed);
      }

      const flowSummary = summarize(flowAccounts, "flow");
      for (const acct of flowSummary.accounts) {
        const adj = adjMap.get(`flow:${acct.accountKey}`);
        acct.flowConversionOverride = adj?.flowConversionOverride ?? null;
        acct.flowPipelineOverride = adj?.flowPipelineOverride ?? null;
        const effectivePipeline = acct.flowPipelineOverride != null ? acct.flowPipelineOverride : acct.pipeline;
        const effectiveRate = acct.flowConversionOverride != null ? acct.flowConversionOverride : flowConversionRate;
        acct.flowForecast = effectivePipeline * (effectiveRate / 100);
      }
      const flowPipeline = flowAccounts.reduce((s, a) => s + a.pipeline, 0);
      const flowConvertedToGo = flowSummary.accounts.reduce((s: number, a: any) => s + (a.flowForecast ?? 0), 0);
      const pctQuarterRemaining = daysInQuarter > 0 ? daysRemaining / daysInQuarter : 0.5;

      const fmt2 = (n: number) => {
        if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
        if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
        return `$${n.toFixed(0)}`;
      };
      const bucket50 = dealThreshold * 0.50;

      const flowSubgroups = {
        below50: { accounts: [] as any[], pipeline: 0, convertedToGo: 0, closedAmount: 0, dealCount: 0 },
        above50: { accounts: [] as any[], pipeline: 0, convertedToGo: 0, closedAmount: 0, dealCount: 0 },
      };

      for (const acct of flowSummary.accounts) {
        const absForecast = Math.abs(acct.totalForecast);
        const effectivePipeline = acct.flowPipelineOverride != null ? acct.flowPipelineOverride : acct.pipeline;
        const effectiveRate = acct.flowConversionOverride != null ? acct.flowConversionOverride : flowConversionRate;
        const forecast = acct.flowForecast ?? (effectivePipeline * (effectiveRate / 100));
        if (absForecast < bucket50) {
          flowSubgroups.below50.accounts.push(acct);
          flowSubgroups.below50.pipeline += acct.pipeline;
          flowSubgroups.below50.convertedToGo += forecast;
          flowSubgroups.below50.closedAmount += acct.closed;
          flowSubgroups.below50.dealCount += acct.oppCount;
        } else {
          flowSubgroups.above50.accounts.push(acct);
          flowSubgroups.above50.pipeline += acct.pipeline;
          flowSubgroups.above50.convertedToGo += forecast;
          flowSubgroups.above50.closedAmount += acct.closed;
          flowSubgroups.above50.dealCount += acct.oppCount;
        }
      }

      res.json({
        settings: {
          dealThreshold,
          dscThreshold,
          flowConversionRate,
        },
        quarterTiming: {
          daysInQuarter,
          daysElapsed,
          daysRemaining,
          pctElapsed: daysInQuarter > 0 ? daysElapsed / daysInQuarter : 0.5,
          pctRemaining: pctQuarterRemaining,
        },
        scopeLevel: getEffectiveScopeLevel(scope),
        filters: { geos: allGeos, areas: allAreas, regions: allRegions },
        largeDeals: summarize(largeDealAccounts, "large_deals"),
        flow: {
          ...flowSummary,
          openPipeline: flowPipeline,
          conversionRate: flowConversionRate,
          convertedToGo: flowConvertedToGo,
          toGoPerDayNeeded: daysRemaining > 0 ? flowConvertedToGo / daysRemaining : 0,
          runRatePerDay: daysElapsed > 0 ? flowSummary.totalClosed / daysElapsed : 0,
          subgroups: {
            below50: {
              label: `< ${fmt2(bucket50)}`,
              threshold: bucket50,
              accountCount: flowSubgroups.below50.accounts.length,
              accounts: flowSubgroups.below50.accounts,
              pipeline: flowSubgroups.below50.pipeline,
              convertedToGo: flowSubgroups.below50.convertedToGo,
              closedAmount: flowSubgroups.below50.closedAmount,
              dealCount: flowSubgroups.below50.dealCount,
            },
            above50: {
              label: `≥ ${fmt2(bucket50)}`,
              threshold: bucket50,
              accountCount: flowSubgroups.above50.accounts.length,
              accounts: flowSubgroups.above50.accounts,
              pipeline: flowSubgroups.above50.pipeline,
              convertedToGo: flowSubgroups.above50.convertedToGo,
              closedAmount: flowSubgroups.above50.closedAmount,
              dealCount: flowSubgroups.above50.dealCount,
            },
          },
        },
        largeDsc: summarize(largeDscAccounts, "large_dsc"),
        smallDsc: summarize(smallDscAccounts, "small_dsc"),
      });
    } catch (err) {
      console.error("Forecast builder data error:", err);
      res.status(500).json({ message: "Failed to load forecast builder data" });
    }
  });

  const builderSettingsSchema = z.object({
    quarter: z.string().min(1),
    dealThreshold: z.number().optional().default(100000),
    dscThreshold: z.number().optional().default(100000),
    flowConversionRate: z.number().min(0).max(100).optional().default(50),
  });

  app.post("/api/forecast-builder/settings", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const parsed = builderSettingsSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      const { quarter, dealThreshold, dscThreshold, flowConversionRate } = parsed.data;
      const settings = await storage.upsertBuilderSettings({
        tenantId,
        quarter,
        dealThreshold,
        dscThreshold,
        flowConversionRate,
      });
      res.json(settings);
    } catch (err) {
      console.error("Builder settings error:", err);
      res.status(500).json({ message: "Failed to save builder settings" });
    }
  });

  const builderAdjustmentSchema = z.object({
    quarter: z.string().min(1),
    category: z.string().min(1),
    accountKey: z.string().min(1),
    accountName: z.string().optional().default(""),
    handicapAmount: z.number().optional().default(0),
    isFlagged: z.boolean().optional().default(false),
    flagNote: z.string().nullable().optional(),
    flowConversionOverride: z.number().min(0).max(100).nullable().optional(),
    flowPipelineOverride: z.number().nullable().optional(),
  });

  app.post("/api/forecast-builder/adjustment", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const parsed = builderAdjustmentSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      const { quarter, category, accountKey, accountName, handicapAmount, isFlagged, flagNote, flowConversionOverride, flowPipelineOverride } = parsed.data;
      const user = await storage.getUser(userId);
      const flaggedByName = user ? `${user.firstName} ${user.lastName}` : "Unknown";

      const adj = await storage.upsertBuilderAdjustment({
        tenantId,
        quarter,
        category,
        accountKey,
        accountName,
        handicapAmount,
        isFlagged,
        flagNote: flagNote ?? null,
        flaggedBy: isFlagged ? userId : null,
        flowConversionOverride: flowConversionOverride ?? null,
        flowPipelineOverride: flowPipelineOverride ?? null,
        flaggedByName: isFlagged ? flaggedByName : null,
      });
      res.json(adj);
    } catch (err) {
      console.error("Builder adjustment error:", err);
      res.status(500).json({ message: "Failed to save adjustment" });
    }
  });

  app.get("/api/forecast-builder/adjustments", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const quarter = req.query.quarter as string;
      if (!quarter) return res.status(400).json({ message: "Quarter is required" });
      const adjustments = await storage.getBuilderAdjustments(tenantId, quarter);
      res.json(adjustments);
    } catch (err) {
      console.error("Builder adjustments error:", err);
      res.status(500).json({ message: "Failed to load adjustments" });
    }
  });

  app.post("/api/forecast-builder/submit-estimate", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const { quarter, grandTotal, geoFilter, areaFilter, regionFilter } = req.body;
      if (!quarter || grandTotal == null) {
        return res.status(400).json({ message: "quarter and grandTotal are required" });
      }

      let geos: string[] = geoFilter || [];
      let areas: string[] = areaFilter || [];
      let regions: string[] = regionFilter || [];

      const scope = await getTerritoryScope(req);

      const opps = await storage.getOpportunities(tenantId);
      const allBillingSegments = await storage.getBillingSegments(tenantId);
      const bsIarrMap = buildBillingSegmentIarrMap(allBillingSegments);
      const getAmt = (o: any) => getAmountWithBillingSegments(o, bsIarrMap);

      const buildTerritoryId = (o: any, level: "geo" | "area" | "region") => {
        const geo = o.territoryUltimateGeo || "Unassigned";
        const area = o.territoryArea || "Unassigned";
        const region = o.territoryRegion || "Unassigned";
        if (level === "region") return `region-${geo}|${area}|${region}`;
        if (level === "area") return `area-${geo}|${area}`;
        return `geo-${geo}`;
      };

      let level: "geo" | "area" | "region" = "geo";
      let filteredOpps = opps;

      const hasExplicitFilters = geos.length > 0 || areas.length > 0 || regions.length > 0;

      if (!hasExplicitFilters && scope) {
        if (scope.region) {
          regions = [scope.region];
        } else if (scope.area) {
          areas = [scope.area];
        } else if (scope.geo) {
          geos = [scope.geo];
        }
      }

      if (regions.length > 0) {
        level = "region";
        filteredOpps = opps.filter(o => regions.includes(o.territoryRegion || "Unassigned"));
      } else if (areas.length > 0) {
        level = "area";
        filteredOpps = opps.filter(o => areas.includes(o.territoryArea || "Unassigned"));
      } else if (geos.length > 0) {
        level = "geo";
        filteredOpps = opps.filter(o => geos.includes(o.territoryUltimateGeo || "Unassigned"));
      }

      const uniqueTerritoryIds = [...new Set(filteredOpps.map(o => buildTerritoryId(o, level)))];

      if (uniqueTerritoryIds.length === 0) {
        if (scope) {
          const scopeGeo = scope.geo || "Unassigned";
          const scopeArea = scope.area || "Unassigned";
          const scopeRegion = scope.region || "Unassigned";
          let fallbackId: string;
          if (scope.region) fallbackId = `region-${scopeGeo}|${scopeArea}|${scopeRegion}`;
          else if (scope.area) fallbackId = `area-${scopeGeo}|${scopeArea}`;
          else fallbackId = `geo-${scopeGeo}`;
          await storage.upsertForecastEntry({ tenantId, territoryId: fallbackId, manualForecast: grandTotal, quarter, submittedBy: userId });
        } else {
          const allGeoIds = [...new Set(opps.map(o => buildTerritoryId(o, "geo")))];
          if (allGeoIds.length === 0) allGeoIds.push("geo-ALL");
          for (const tid of allGeoIds) {
            await storage.upsertForecastEntry({ tenantId, territoryId: tid, manualForecast: grandTotal, quarter, submittedBy: userId });
          }
        }
      } else if (uniqueTerritoryIds.length === 1) {
        await storage.upsertForecastEntry({ tenantId, territoryId: uniqueTerritoryIds[0], manualForecast: grandTotal, quarter, submittedBy: userId });
      } else {
        const bucketTotals: Record<string, number> = {};
        for (const o of filteredOpps) {
          const tid = buildTerritoryId(o, level);
          bucketTotals[tid] = (bucketTotals[tid] || 0) + getAmt(o);
        }
        const overallBucket = Object.values(bucketTotals).reduce((s, v) => s + v, 0);

        for (const tid of uniqueTerritoryIds) {
          const proportion = overallBucket !== 0 ? (bucketTotals[tid] || 0) / overallBucket : 1 / uniqueTerritoryIds.length;
          await storage.upsertForecastEntry({ tenantId, territoryId: tid, manualForecast: Math.round(grandTotal * proportion), quarter, submittedBy: userId });
        }
      }

      console.log(`[Submit Estimate] quarter=${quarter}, grandTotal=${grandTotal}, level=${level}, territories=${JSON.stringify(uniqueTerritoryIds)}`);

      const user = await storage.getUser(userId);
      const submitterName = user ? `${user.firstName} ${user.lastName}` : "Unknown";
      const filterLabel = regions.length > 0 ? regions.join(", ") : areas.length > 0 ? areas.join(", ") : geos.length > 0 ? geos.join(", ") : "All";

      const { keyDeals, assumptions, closedWon: cw, committed: cm, probable: pr, upside: up } = req.body;

      await storage.createForecastCallHistory({
        tenantId,
        quarter,
        callAmount: Math.round(grandTotal),
        closedWon: Math.round(cw || 0),
        committed: Math.round(cm || 0),
        probable: Math.round(pr || 0),
        upside: Math.round(up || 0),
        territoryScope: filterLabel,
        geoScope: geos.length > 0 ? geos : null,
        areaScope: areas.length > 0 ? areas : null,
        regionScope: regions.length > 0 ? regions : null,
        keyDeals: keyDeals || null,
        assumptions: assumptions || null,
        submittedById: userId,
        submittedByName: submitterName,
      });

      const { emailHtml } = req.body;
      if (emailHtml && process.env.RESEND_API_KEY) {
        try {
          const resend = new Resend(process.env.RESEND_API_KEY);
          await resend.emails.send({
            from: "RevPulse <onboarding@resend.dev>",
            to: ["ashim.gupta@uipath.com"],
            subject: `Forecast Estimate Submitted — ${quarter} — $${Math.round(grandTotal).toLocaleString()} (${filterLabel})`,
            html: `<div style="font-family: Inter, Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px;">
              <div style="background: #1e1b4b; color: white; padding: 16px 24px; border-radius: 8px 8px 0 0;">
                <h1 style="margin: 0; font-size: 20px;">RevPulse Forecast Estimate</h1>
                <p style="margin: 4px 0 0; opacity: 0.8; font-size: 14px;">Submitted by ${submitterName} — ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
              </div>
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-top: none; padding: 20px 24px; border-radius: 0 0 8px 8px;">
                <div style="margin-bottom: 16px;">
                  <span style="font-size: 14px; color: #64748b;">Quarter:</span>
                  <span style="font-size: 16px; font-weight: 600; margin-left: 8px;">${quarter}</span>
                  <span style="font-size: 14px; color: #64748b; margin-left: 16px;">Scope:</span>
                  <span style="font-size: 14px; font-weight: 500; margin-left: 8px;">${filterLabel}</span>
                  <span style="font-size: 14px; color: #64748b; margin-left: 16px;">Total Estimate:</span>
                  <span style="font-size: 18px; font-weight: 700; color: #1e1b4b; margin-left: 8px;">$${Math.round(grandTotal).toLocaleString()}</span>
                </div>
                ${emailHtml}
              </div>
            </div>`,
          });
          console.log(`[Submit Estimate] Email sent to ashim.gupta@uipath.com`);
        } catch (emailErr) {
          console.error("[Submit Estimate] Email send failed:", emailErr);
        }
      }

      res.json({ success: true, territoryIds: uniqueTerritoryIds, level });
    } catch (err) {
      console.error("Submit estimate error:", err);
      res.status(500).json({ message: "Failed to submit estimate" });
    }
  });

  app.get("/api/forecast-builder/call-history", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const quarter = req.query.quarter as string | undefined;
      const submittedById = req.query.submittedById ? Number(req.query.submittedById) : undefined;
      const geo = req.query.geo as string | undefined;
      const area = req.query.area as string | undefined;
      const region = req.query.region as string | undefined;
      const history = await storage.getForecastCallHistory(tenantId, quarter, { submittedById, geo, area, region });
      res.json(history);
    } catch (err) {
      console.error("Call history error:", err);
      res.status(500).json({ message: "Failed to load call history" });
    }
  });

  // ── Deal Workspace: Comments ──
  app.get("/api/deal-workspace/comments/:accountKey", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const comments = await storage.getDealComments(tenantId, req.params.accountKey);
      res.json(comments);
    } catch (err) {
      res.status(500).json({ message: "Failed to load comments" });
    }
  });

  app.post("/api/deal-workspace/comments/:accountKey", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const user = await storage.getUser(userId);
      const authorName = user ? `${user.firstName} ${user.lastName}` : "Unknown";
      const { content } = req.body;
      if (!content || typeof content !== "string") return res.status(400).json({ message: "Content is required" });
      const comment = await storage.createDealComment({
        tenantId,
        accountKey: req.params.accountKey,
        content,
        authorId: userId,
        authorName,
      });
      res.json(comment);
    } catch (err) {
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  // ── Deal Workspace: All actions & comments (for My Actions page) ──
  app.get("/api/deal-workspace/all", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const viewAsUserId = (req.session as any)?.viewAsUserId;
      let currentUserEmail = (req as any).user?.email?.toLowerCase();
      if (viewAsUserId) {
        const viewAsUser = await storage.getUser(viewAsUserId);
        if (viewAsUser) currentUserEmail = viewAsUser.email?.toLowerCase();
      }
      const personaInfo = await getUserPersonaInfo(req);
      const isOwnOnly = personaInfo?.actionsOwnOnly === true;

      if (isOwnOnly && currentUserEmail) {
        const [actions, comments, opps] = await Promise.all([
          storage.getAllDealActions(tenantId),
          storage.getAllDealComments(tenantId),
          storage.getOpportunities(tenantId),
        ]);
        const nameMap = new Map<string, string>();
        for (const o of opps) {
          if (o.customerName && o.accountIdLong && !nameMap.has(o.accountIdLong)) {
            nameMap.set(o.accountIdLong, o.customerName);
          }
          if (o.customerName && o.ultimateParentIdLong && !nameMap.has(o.ultimateParentIdLong)) {
            nameMap.set(o.ultimateParentIdLong, o.customerName);
          }
        }
        const ownActions = actions.filter(a =>
          a.assignedToEmail?.toLowerCase() === currentUserEmail ||
          a.assignedTo?.toLowerCase() === currentUserEmail
        ).map(a => ({ ...a, accountName: nameMap.get(a.accountKey) || a.accountKey }));
        const ownComments = comments.filter(c =>
          c.authorId === (viewAsUserId || (req as any).user?.id)
        ).map(c => ({ ...c, accountName: nameMap.get(c.accountKey) || c.accountKey }));
        return res.json({ actions: ownActions, comments: ownComments });
      }

      const scope = await getTerritoryScope(req);
      const [actions, comments, opps] = await Promise.all([
        storage.getAllDealActions(tenantId),
        storage.getAllDealComments(tenantId),
        storage.getOpportunities(tenantId),
      ]);
      const scopedOpps = applyTerritoryScopeToOpps(opps, scope);
      const scopedKeys = new Set<string>();
      const nameMap = new Map<string, string>();
      for (const o of scopedOpps) {
        if (o.ultimateParentIdLong) scopedKeys.add(o.ultimateParentIdLong);
        if (o.accountIdLong) scopedKeys.add(o.accountIdLong);
        if (o.customerName && !nameMap.has(o.accountIdLong || "")) {
          nameMap.set(o.accountIdLong || "", o.customerName);
        }
        if (o.customerName && !nameMap.has(o.ultimateParentIdLong || "")) {
          nameMap.set(o.ultimateParentIdLong || "", o.customerName);
        }
      }
      const filteredActions = scope ? actions.filter(a => scopedKeys.has(a.accountKey)) : actions;
      const filteredComments = scope ? comments.filter(c => scopedKeys.has(c.accountKey)) : comments;
      const resolvedActions = filteredActions.map(a => ({ ...a, accountName: nameMap.get(a.accountKey) || a.accountKey }));
      const resolvedComments = filteredComments.map(c => ({ ...c, accountName: nameMap.get(c.accountKey) || c.accountKey }));
      res.json({ actions: resolvedActions, comments: resolvedComments });
    } catch (err) {
      res.status(500).json({ message: "Failed to load deal workspace data" });
    }
  });

  // ── Deal Workspace: Actions ──
  app.get("/api/deal-workspace/actions/:accountKey", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const actions = await storage.getDealActions(tenantId, req.params.accountKey);
      res.json(actions);
    } catch (err) {
      res.status(500).json({ message: "Failed to load actions" });
    }
  });

  app.post("/api/deal-workspace/actions/:accountKey", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const user = await storage.getUser(userId);
      const createdByName = user ? `${user.firstName} ${user.lastName}` : "Unknown";
      const { title, assignedTo, assignedToEmail, assignedToWorkerId, dueDate, needByDate } = req.body;
      if (!title || !assignedTo) return res.status(400).json({ message: "Title and assignedTo are required" });
      const priority = await computeActionPriority(tenantId, req.params.accountKey);
      const action = await storage.createDealAction({
        tenantId,
        accountKey: req.params.accountKey,
        title,
        assignedTo,
        assignedToEmail: assignedToEmail || null,
        assignedToWorkerId: assignedToWorkerId || null,
        dueDate: dueDate || null,
        needByDate: needByDate || null,
        priority,
        createdById: userId,
        createdByName,
      });
      res.json(action);
    } catch (err) {
      res.status(500).json({ message: "Failed to create action" });
    }
  });

  app.patch("/api/deal-workspace/actions/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      const { status, needByDate } = req.body;
      const data: any = {};
      if (status !== undefined) data.status = status;
      if (status === "completed") data.completedAt = new Date();
      if (needByDate !== undefined) data.needByDate = needByDate;
      const updated = await storage.updateDealAction(id, tenantId, data);
      if (!updated) return res.status(404).json({ message: "Action not found" });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to update action" });
    }
  });

  app.post("/api/actions/reprioritize", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const allActions = await storage.getAllDealActions(tenantId);
      const assignments = await storage.getAccountFunctionalAssignments(tenantId);
      let updated = 0;
      const accountPriorityCache = new Map<string, string>();
      for (const action of allActions.filter((a: any) => a.status !== "completed")) {
        if (!accountPriorityCache.has(action.accountKey)) {
          accountPriorityCache.set(action.accountKey, await computeActionPriority(tenantId, action.accountKey));
        }
        const priority = accountPriorityCache.get(action.accountKey)!;
        if (priority !== action.priority) {
          await storage.updateDealAction(action.id, tenantId, { priority });
          updated++;
        }
      }
      for (const a of assignments.filter((a: any) => a.status !== "completed")) {
        if (!accountPriorityCache.has(a.accountKey)) {
          accountPriorityCache.set(a.accountKey, await computeActionPriority(tenantId, a.accountKey));
        }
        const priority = accountPriorityCache.get(a.accountKey)!;
        if (priority !== a.priority) {
          await db.update(accountFunctionalAssignments)
            .set({ priority })
            .where(and(eq(accountFunctionalAssignments.id, a.id), eq(accountFunctionalAssignments.tenantId, tenantId)));
          updated++;
        }
      }
      res.json({ success: true, updated });
    } catch (err) {
      console.error("Reprioritize error:", err);
      res.status(500).json({ message: "Failed to reprioritize" });
    }
  });

  // ── Account Dashboard Data ──
  app.get("/api/account-dashboard/:accountKey", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const accountKey = req.params.accountKey;
      const groupBy = (req.query.groupBy as string) || "parent";

      const personaKeys = await getPersonaScopedAccountKeys(req);
      if (personaKeys && !personaKeys.has(accountKey)) {
        return res.status(403).json({ message: "Access denied for this account" });
      }

      const allOpps = await storage.getOpportunities(tenantId);
      const opps = allOpps.filter(o => {
        if (groupBy === "account") {
          return (o.accountIdLong || o.ultimateParentIdLong) === accountKey;
        }
        return (o.ultimateParentIdLong || o.accountIdLong) === accountKey;
      });

      const accountName = opps[0]?.ultimateParentName || opps[0]?.accountName || accountKey;
      const territory = opps[0]?.territoryRegion || "";
      const geo = opps[0]?.territoryUltimateGeo || "";
      const area = opps[0]?.territoryArea || "";

      let totalArr = 0;
      let pipelineSum = 0;
      let closedWon = 0;
      let committed = 0;
      let probable = 0;
      let upside = 0;

      const oppDetails: any[] = [];
      for (const o of opps) {
        const iArr = getOppIarr(o);
        const tag = (o.forecastCategory || "pipeline").toLowerCase();

        if (tag === "closed" || tag === "closed won") {
          closedWon += iArr;
          totalArr += iArr;
        } else {
          pipelineSum += iArr;
          if (tag === "commit" || tag === "committed") committed += iArr;
          else if (tag === "probable" || tag === "most likely") probable += iArr;
          else if (tag === "upside" || tag === "best case") upside += iArr;
        }

        oppDetails.push({
          id: o.id,
          opportunityId: o.opportunityId,
          name: o.name,
          accountName: o.accountName,
          iArr,
          stage: o.stage,
          forecastCategory: o.forecastCategory,
          closeDate: o.closeDate,
          type: o.type,
          dealType: o.dealType,
        });
      }

      const assignments = await storage.getAccountFunctionalAssignmentsByAccount(tenantId, accountKey);

      const plan = await storage.getRubyActionPlanByAccount(tenantId, accountKey) || null;

      res.json({
        accountKey,
        accountName,
        territory,
        geo,
        area,
        totalArr,
        pipelineSum,
        closedWon,
        committed,
        probable,
        upside,
        mathForecast: closedWon + committed + probable,
        opportunities: oppDetails,
        assignments,
        actionPlan: plan ? { id: plan.id, csm: plan.csmName, actionPlan: plan.actionPlan, status: plan.status } : null,
      });
    } catch (err) {
      console.error("Account dashboard error:", err);
      res.status(500).json({ message: "Failed to load account dashboard" });
    }
  });

  // ── Account Functional Assignments ──
  app.get("/api/account-assignments", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const quarter = req.query.quarter as string | undefined;
      const assignments = await storage.getAccountFunctionalAssignments(tenantId, quarter);
      res.json(assignments);
    } catch (err) {
      console.error("Account assignments error:", err);
      res.status(500).json({ message: "Failed to load assignments" });
    }
  });

  app.get("/api/account-assignments/account/:accountKey", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const assignments = await storage.getAccountFunctionalAssignmentsByAccount(tenantId, req.params.accountKey);
      res.json(assignments);
    } catch (err) {
      console.error("Account assignments error:", err);
      res.status(500).json({ message: "Failed to load assignments" });
    }
  });

  app.get("/api/account-assignments/my-actions", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const viewAsUserId = (req.session as any)?.viewAsUserId;
      let currentUserEmail = (req as any).user.email?.toLowerCase();
      if (viewAsUserId) {
        const viewAsUser = await storage.getUser(viewAsUserId);
        if (viewAsUser) currentUserEmail = viewAsUser.email?.toLowerCase();
      }
      const scope = await getTerritoryScope(req);
      const assignments = await storage.getAccountFunctionalAssignments(tenantId);

      const personaInfo = await getUserPersonaInfo(req);
      const isOwnOnly = personaInfo?.actionsOwnOnly === true;

      if (isOwnOnly && currentUserEmail) {
        const ownActions = assignments.filter(a =>
          a.assignedPersonEmail?.toLowerCase() === currentUserEmail
        );
        return res.json(ownActions);
      }

      const scopedKeys = await getScopedAccountKeys(tenantId, scope);
      let filtered = scopedKeys ? assignments.filter(a => scopedKeys.has(a.accountKey)) : assignments;

      const personaKeys = await getPersonaScopedAccountKeys(req);
      if (personaKeys) {
        filtered = filtered.filter(a => personaKeys.has(a.accountKey));
      }

      if (currentUserEmail) {
        const directlyAssigned = assignments.filter(a =>
          a.assignedPersonEmail?.toLowerCase() === currentUserEmail &&
          !filtered.some(f => f.id === a.id)
        );
        filtered = [...filtered, ...directlyAssigned];
      }

      res.json(filtered);
    } catch (err) {
      console.error("My actions error:", err);
      res.status(500).json({ message: "Failed to load your actions" });
    }
  });

  app.patch("/api/account-assignments/:id/status", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const id = parseInt(req.params.id);
      const { status } = req.body;
      if (!status || !["open", "completed"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      const [updated] = await db.update(accountFunctionalAssignments)
        .set({ status, updatedAt: new Date() })
        .where(and(eq(accountFunctionalAssignments.id, id), eq(accountFunctionalAssignments.tenantId, tenantId)))
        .returning();
      if (!updated) return res.status(404).json({ message: "Not found" });
      res.json(updated);
    } catch (err) {
      console.error("Update account action status error:", err);
      res.status(500).json({ message: "Failed to update status" });
    }
  });

  app.post("/api/account-assignments", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const { accountKey, accountName, functionType, action, assignedPersonName, assignedPersonEmail, notes, quarter, needByDate } = req.body;
      if (!accountKey || !functionType) {
        return res.status(400).json({ message: "accountKey and functionType are required" });
      }
      const priority = await computeActionPriority(tenantId, accountKey);
      const [assignment] = await db.insert(accountFunctionalAssignments).values({
        tenantId,
        accountKey,
        accountName: accountName || "",
        functionType,
        action: action || "",
        assignedPersonName: assignedPersonName || "",
        assignedPersonEmail: assignedPersonEmail || null,
        notes: notes || null,
        quarter: quarter || null,
        needByDate: needByDate || null,
        priority,
        updatedBy: userId,
      }).returning();
      res.json(assignment);
    } catch (err) {
      console.error("Save assignment error:", err);
      res.status(500).json({ message: "Failed to save assignment" });
    }
  });

  app.put("/api/account-assignments/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const id = parseInt(req.params.id);
      const { functionType, action, assignedPersonName, assignedPersonEmail, notes, status, needByDate } = req.body;
      const [updated] = await db.update(accountFunctionalAssignments)
        .set({
          ...(functionType !== undefined && { functionType }),
          ...(action !== undefined && { action }),
          ...(assignedPersonName !== undefined && { assignedPersonName }),
          ...(assignedPersonEmail !== undefined && { assignedPersonEmail }),
          ...(notes !== undefined && { notes }),
          ...(status !== undefined && { status }),
          ...(needByDate !== undefined && { needByDate }),
          updatedBy: userId,
          updatedAt: new Date(),
        })
        .where(and(eq(accountFunctionalAssignments.id, id), eq(accountFunctionalAssignments.tenantId, tenantId)))
        .returning();
      if (!updated) return res.status(404).json({ message: "Assignment not found" });
      res.json(updated);
    } catch (err) {
      console.error("Update assignment error:", err);
      res.status(500).json({ message: "Failed to update assignment" });
    }
  });

  app.delete("/api/account-assignments/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      await storage.deleteAccountFunctionalAssignment(parseInt(req.params.id), tenantId);
      res.json({ success: true });
    } catch (err) {
      console.error("Delete assignment error:", err);
      res.status(500).json({ message: "Failed to delete assignment" });
    }
  });

  // ── AI Chat for Account Assignments ──
  app.post("/api/account-assignments/chat", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const { message, accountKey, accountName, currentAssignments } = req.body;
      if (!message || !accountKey) {
        return res.status(400).json({ message: "message and accountKey are required" });
      }

      const functionTypes = [
        { key: "cs", label: "Customer Success" },
        { key: "tam", label: "Technical Account Manager" },
        { key: "product", label: "Product" },
        { key: "services", label: "Professional Services" },
        { key: "marketing", label: "Marketing" },
        { key: "legal", label: "Legal" },
        { key: "pricing", label: "Pricing" },
        { key: "exec1", label: "Executive Sponsor 1" },
        { key: "exec2", label: "Executive Sponsor 2" },
        { key: "salesops", label: "Sales Operations" },
      ];

      const presetActions = [
        "No Action", "Review", "Follow Up", "Escalate", "Monitor",
        "QBR Required", "Renewal Review", "Executive Sponsor", "Product Demo", "Health Check", "Custom"
      ];

      const validFunctionTypes = ["cs", "tam", "product", "services", "marketing", "legal", "pricing", "exec1", "exec2", "salesops"];

      const OpenAIChat = (await import("openai")).default;
      const chatClient = new OpenAIChat({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const response = await chatClient.chat.completions.create({
        model: "gpt-5.1",
        messages: [
          {
            role: "system",
            content: `You are a revenue operations assistant helping create action items with functional owner assignments for an account. 
The account is "${accountName || accountKey}".

Available function types: ${functionTypes.map(f => `"${f.key}" (${f.label})`).join(", ")}
Available preset actions: ${presetActions.join(", ")}

Current actions already assigned:
${currentAssignments && currentAssignments.length > 0 ? JSON.stringify(currentAssignments, null, 2) : "None yet"}

When the user provides instructions, create NEW action item entries. Each message adds new actions — never overwrite existing ones. Return a JSON response with this exact structure:
{
  "assignments": [
    {
      "functionType": "cs",
      "action": "Follow Up",
      "assignedPersonName": "John Smith",
      "assignedPersonEmail": "john@example.com",
      "notes": "Needs QBR before renewal"
    }
  ],
  "reply": "A friendly confirmation message describing what you added",
  "needsClarification": false
}

Rules:
- Each instruction creates a NEW action item. Never overwrite or replace existing ones.
- Only include fields mentioned by the user. If they don't mention an email, set it to null. If no notes, set to null.
- Match function types by context (e.g. "CS" or "customer success" = "cs", "TAM" or "technical" = "tam", "exec sponsor" = "exec1")
- Match actions to the closest preset action. If none match well, use "Custom"
- IMPORTANT: If the user's message is ambiguous about which function type (ownership category) to use, set "needsClarification" to true, return an empty assignments array, and ask in the reply which category they meant. For example: "I'd like to add that action — should I assign it under CS, TAM, Product, Services, Marketing, or Exec?"
- If the user asks a question or says something that isn't about creating actions, respond with an empty assignments array and a helpful reply
- The reply should be concise and confirm what was added
- Always return valid JSON`
          },
          { role: "user", content: message }
        ],
        response_format: { type: "json_object" },
      });

      const content = response.choices[0]?.message?.content || "{}";
      let parsed: any;
      try {
        parsed = JSON.parse(content);
      } catch {
        parsed = { assignments: [], reply: "I didn't understand that. Could you rephrase?" };
      }

      const savedAssignments: any[] = [];
      if (parsed.assignments && Array.isArray(parsed.assignments)) {
        for (const a of parsed.assignments) {
          if (!a.functionType || !validFunctionTypes.includes(a.functionType)) continue;
          const [saved] = await db.insert(accountFunctionalAssignments).values({
            tenantId,
            accountKey,
            accountName: accountName || "",
            functionType: a.functionType,
            action: a.action || "",
            assignedPersonName: a.assignedPersonName || "",
            assignedPersonEmail: a.assignedPersonEmail || null,
            notes: a.notes || null,
            quarter: null,
            updatedBy: userId,
          }).returning();
          savedAssignments.push(saved);
        }
      }

      res.json({
        reply: parsed.reply || "Done!",
        assignments: savedAssignments,
        parsed: parsed.assignments || [],
      });
    } catch (err) {
      console.error("Account assignment chat error:", err);
      res.status(500).json({ message: "AI processing failed" });
    }
  });

  // ── NLP Theme Summarization ──
  app.post("/api/account-assignments/summarize", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const { functionType, quarter } = req.body;
      const assignments = await storage.getAccountFunctionalAssignments(tenantId, quarter);
      const filtered = functionType
        ? assignments.filter(a => a.functionType === functionType)
        : assignments;

      if (filtered.length === 0) {
        return res.json({ summary: "No assignments found to summarize.", themes: [] });
      }

      const OpenAI = (await import("openai")).default;
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const accountData = filtered.map(a => ({
        account: a.accountName,
        function: a.functionType,
        action: a.action,
        person: a.assignedPersonName,
        notes: a.notes,
      }));

      const response = await openai.chat.completions.create({
        model: "gpt-5.1",
        messages: [
          {
            role: "system",
            content: `You are a revenue operations analyst. Analyze the following account functional assignments and provide:
1. A brief executive summary (2-3 sentences)
2. Key themes/patterns you see across accounts
3. Priority areas that need attention
4. Any gaps or risks you identify

Return your response as JSON with this structure:
{
  "summary": "executive summary string",
  "themes": [{"name": "theme name", "description": "details", "accountCount": number}],
  "priorities": [{"area": "area name", "urgency": "high|medium|low", "description": "details"}],
  "gaps": [{"description": "gap description", "affectedAccounts": ["account names"]}]
}`,
          },
          {
            role: "user",
            content: `Analyze these ${filtered.length} account assignments for function "${functionType || 'all functions'}":\n\n${JSON.stringify(accountData, null, 2)}`,
          },
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0]?.message?.content || "{}");
      res.json(result);
    } catch (err) {
      console.error("NLP summarization error:", err);
      res.status(500).json({ message: "Failed to generate summary" });
    }
  });

  // ===== CLARI API INGEST ENDPOINTS =====

  app.post("/api/clari/ingest/opportunities", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const schema = z.object({
        records: z.array(z.record(z.any())),
        replaceExisting: z.boolean().optional(),
      });
      const { records, replaceExisting } = schema.parse(req.body);

      if (replaceExisting) {
        await storage.deleteOpportunitiesByTenant(tenantId);
      }

      let count = 0;
      for (const row of records) {
        const mapped = mapUploadHeaders(row);
        await storage.upsertOpportunity({
          tenantId,
          opportunityId: mapped.opportunityId || mapped.opportunity_id || `OPP-${String(count + 1).padStart(3, "0")}`,
          name: mapped.name || "Unnamed Deal",
          accountIdLong: mapped.accountIdLong || mapped.account_id_long || "ACCT-000",
          accountName: mapped.accountName || mapped.account_name || "Unknown",
          ultimateParentIdLong: mapped.ultimateParentIdLong || null,
          ultimateParentName: mapped.ultimateParentName || null,
          territoryUltimateGeo: mapped.territoryUltimateGeo || null,
          territoryArea: mapped.territoryArea || null,
          territoryRegion: mapped.territoryRegion || null,
          stage: mapped.stage || "Pipeline",
          forecastCategory: mapped.forecastCategory || mapped.forecast_category || "Pipeline",
          type: mapped.type || null,
          dealType: mapped.dealType || null,
          dealSubType: mapped.dealSubType || null,
          iArr: parseFloat(mapped.iArr || mapped.i_arr) || 0,
          iArrCurrency: mapped.iArrCurrency || "USD",
          billedArr: parseFloat(mapped.billedArr) || null,
          billedArrCurrency: mapped.billedArrCurrency || null,
          totalAmount: parseFloat(mapped.totalAmount) || null,
          totalAmountCurrency: mapped.totalAmountCurrency || null,
          tcv: parseFloat(mapped.tcv) || null,
          tcvCurrency: mapped.tcvCurrency || null,
          period1BillingAmount: parseFloat(mapped.period1BillingAmount) || null,
          period1BillingCurrency: mapped.period1BillingCurrency || null,
          bookedArr: parseFloat(mapped.bookedArr) || null,
          bookedArrCurrency: mapped.bookedArrCurrency || null,
          arrToRenew: parseFloat(mapped.arrToRenew) || null,
          arrToRenewCurrency: mapped.arrToRenewCurrency || null,
          forecastAmount: parseFloat(mapped.forecastAmount) || null,
          forecastAmountCurrency: mapped.forecastAmountCurrency || null,
          closeDate: mapped.closeDate || null,
          renewalExpiryDate: mapped.renewalExpiryDate || null,
          duration: parseInt(mapped.duration) || null,
          contractStartDate: mapped.contractStartDate || null,
          contractEndDate: mapped.contractEndDate || null,
          reportingDate: mapped.reportingDate || null,
          billingCycle: mapped.billingCycle || null,
          riskScore: parseInt(mapped.riskScore) || 0,
          riskFactors: mapped.riskFactors || [],
          lastActivityDate: mapped.lastActivityDate || null,
          nextStep: mapped.nextStep || null,
          accountId: mapped.accountId || null,
          accountAnnualRevenue: parseFloat(mapped.accountAnnualRevenue) || null,
          accountClassification: mapped.accountClassification || null,
          accountCountry: mapped.accountCountry || null,
          accountOwnerId: mapped.accountOwnerId || null,
          accountOwnerEmail: mapped.accountOwnerEmail || null,
          accountSubVertical: mapped.accountSubVertical || null,
          accountTopAccount: mapped.accountTopAccount === true || mapped.accountTopAccount === "true" || null,
          accountTopAccountGtm: mapped.accountTopAccountGtm === true || mapped.accountTopAccountGtm === "true" || null,
          accountVertical: mapped.accountVertical || null,
          accountRegion: mapped.accountRegion || null,
          accountGeo: mapped.accountGeo || null,
          ultimateParentClassification: mapped.ultimateParentClassification || null,
          billingCountry: mapped.billingCountry || null,
          billingState: mapped.billingState || null,
          businessPartnerLevel: mapped.businessPartnerLevel || null,
          csd: mapped.csd || null,
          csm: mapped.csm || null,
          focusPartner: mapped.focusPartner === true || mapped.focusPartner === "true" || null,
          gam: mapped.gam || null,
          gamLookup: mapped.gamLookup || null,
          globalBpoAccount: mapped.globalBpoAccount === true || mapped.globalBpoAccount === "true" || null,
          parentAccountId: mapped.parentAccountId || null,
          recordTypeId: mapped.recordTypeId || null,
          acv: parseFloat(mapped.acv) || null,
          bookedIarr: parseFloat(mapped.bookedIarr) || null,
          billedIarrUpsidePotential: parseFloat(mapped.billedIarrUpsidePotential) || null,
          activeArrPotentialChurn: parseFloat(mapped.activeArrPotentialChurn) || null,
          activeArrToRenew: parseFloat(mapped.activeArrToRenew) || null,
          subscriptionTcv: parseFloat(mapped.subscriptionTcv) || null,
          subscriptionTcvUpsidePotential: parseFloat(mapped.subscriptionTcvUpsidePotential) || null,
          totalProfessionalService: parseFloat(mapped.totalProfessionalService) || null,
          totalListPriceProfessionalService: parseFloat(mapped.totalListPriceProfessionalService) || null,
          worstCaseRiskAmount: parseFloat(mapped.worstCaseRiskAmount) || null,
          segmentReportingQuarterIarrConverted: parseFloat(mapped.segmentReportingQuarterIarrConverted) || null,
          segmentReportingQuarterFcstChurn: parseFloat(mapped.segmentReportingQuarterFcstChurn) || null,
          ownerId: mapped.ownerId || null,
          ownerName: mapped.ownerName || null,
          opportunityOwnerFullName: mapped.opportunityOwnerFullName || null,
          opportunityOwnerEmail: mapped.opportunityOwnerEmail || null,
          opportunityOwnerRoleName: mapped.opportunityOwnerRoleName || null,
          probability: parseFloat(mapped.probability) || null,
          competition: mapped.competition || null,
          recordTypeName: mapped.recordTypeName || null,
          campaignId: mapped.campaignId || null,
          closeWonPendingDate: mapped.closeWonPendingDate || null,
          convertedCurrency: mapped.convertedCurrency || null,
          contractDuration: parseInt(mapped.contractDuration) || null,
          primaryQuote: mapped.primaryQuote || null,
          amendedContract: mapped.amendedContract || null,
          territoryId: mapped.territoryId || null,
          territoryDomain: mapped.territoryDomain || null,
          territorySubRegion: mapped.territorySubRegion || null,
          soldToPartner: mapped.soldToPartner || null,
          soldToPartnerType: mapped.soldToPartnerType || null,
          tier2Partner: mapped.tier2Partner || null,
          dealRegistrationPartner: mapped.dealRegistrationPartner || null,
          dealRegistrationPartnerType: mapped.dealRegistrationPartnerType || null,
          influencePartner: mapped.influencePartner || null,
          influencePartnerType: mapped.influencePartnerType || null,
          customerType: mapped.customerType || null,
          leadSource: mapped.leadSource || null,
          pipelineSource: mapped.pipelineSource || null,
          productType: mapped.productType || null,
          renewalsContribution: mapped.renewalsContribution || null,
          valueDrivers: mapped.valueDrivers || null,
          valueDriversOther: mapped.valueDriversOther || null,
          lostReason: mapped.lostReason || null,
        });
        count++;
      }

      res.json({ message: `Ingested ${count} opportunities`, count });
    } catch (err) {
      console.error("Clari ingest opportunities error:", err);
      res.status(500).json({ message: "Failed to ingest opportunities" });
    }
  });

  app.post("/api/clari/ingest/billing-segments", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const schema = z.object({
        records: z.array(z.record(z.any())),
        replaceExisting: z.boolean().optional(),
      });
      const { records, replaceExisting } = schema.parse(req.body);

      if (replaceExisting) {
        await storage.deleteBillingSegmentsByTenant(tenantId);
      }

      let count = 0;
      for (const row of records) {
        const mapped = mapUploadHeaders(row);
        await storage.upsertBillingSegment({
          tenantId,
          billingSegmentName: mapped.billingSegmentName || null,
          opportunityId: mapped.opportunityId || "",
          accountIdLong: mapped.accountIdLong || null,
          accountName: mapped.accountName || null,
          ultimateParentIdLong: mapped.ultimateParentIdLong || null,
          ultimateParentName: mapped.ultimateParentName || null,
          billedIarr: parseFloat(mapped.billedIarr) || null,
          billedArr: parseFloat(mapped.billedArr) || null,
          bookedIarr: parseFloat(mapped.bookedIarr) || null,
          amount: parseFloat(mapped.amount) || null,
          closeDate: mapped.closeDate || null,
          forecastCategoryName: mapped.forecastCategoryName || null,
          stageName: mapped.stageName || null,
          ownerName: mapped.ownerName || null,
          ownerId: mapped.ownerId || null,
          territoryArea: mapped.territoryArea || null,
          territoryGeo: mapped.territoryGeo || null,
          territoryRegion: mapped.territoryRegion || null,
          type: mapped.type || null,
          dealType: mapped.dealType || null,
          dealSubType: mapped.dealSubType || null,
          acv: parseFloat(mapped.acv) || null,
          bookedArr: parseFloat(mapped.bookedArr) || null,
          tcv: parseFloat(mapped.tcv) || null,
          arrToRenew: parseFloat(mapped.arrToRenew) || null,
          startDate: mapped.startDate || null,
          endDate: mapped.endDate || null,
          totalAmount: parseFloat(mapped.totalAmount) || null,
          billingCycle: mapped.billingCycle || null,
          duration: parseInt(mapped.duration) || null,
          probability: parseFloat(mapped.probability) || null,
          customerType: mapped.customerType || null,
          productType: mapped.productType || null,
        });
        count++;
      }

      res.json({ message: `Ingested ${count} billing segments`, count });
    } catch (err) {
      console.error("Clari ingest billing segments error:", err);
      res.status(500).json({ message: "Failed to ingest billing segments" });
    }
  });

  app.post("/api/clari/ingest/splits", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const schema = z.object({
        records: z.array(z.record(z.any())),
        replaceExisting: z.boolean().optional(),
      });
      const { records, replaceExisting } = schema.parse(req.body);

      if (replaceExisting) {
        await storage.deleteOpportunitySplitsByTenant(tenantId);
      }

      let count = 0;
      for (const row of records) {
        await storage.upsertOpportunitySplit({
          tenantId,
          opportunityId: row.opportunityId || row.opportunity_id || "",
          role: row.role || null,
          splitAmount: parseFloat(row.splitAmount || row.split_amount) || null,
          userId: row.userId || row.user_id || null,
          userRegion: row.userRegion || row.user_region || null,
        });
        count++;
      }

      res.json({ message: `Ingested ${count} opportunity splits`, count });
    } catch (err) {
      console.error("Clari ingest splits error:", err);
      res.status(500).json({ message: "Failed to ingest opportunity splits" });
    }
  });

  app.post("/api/clari/ingest/line-items", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const schema = z.object({
        records: z.array(z.record(z.any())),
        replaceExisting: z.boolean().optional(),
      });
      const { records, replaceExisting } = schema.parse(req.body);

      if (replaceExisting) {
        await storage.deleteOpportunityLineItemsByTenant(tenantId);
      }

      let count = 0;
      for (const row of records) {
        await storage.upsertOpportunityLineItem({
          tenantId,
          opportunityId: row.opportunityId || row.opportunity_id || "",
          productId: row.productId || row.product_id || null,
          productName: row.productName || row.product_name || null,
          productFamily: row.productFamily || row.product_family || null,
          businessLine: row.businessLine || row.business_line || null,
          category: row.category || null,
          product: row.product || null,
          businessType: row.businessType || row.business_type || null,
          unitPrice: parseFloat(row.unitPrice || row.unit_price) || null,
          totalPrice: parseFloat(row.totalPrice || row.total_price) || null,
          discount: parseFloat(row.discount) || null,
        });
        count++;
      }

      res.json({ message: `Ingested ${count} line items`, count });
    } catch (err) {
      console.error("Clari ingest line items error:", err);
      res.status(500).json({ message: "Failed to ingest line items" });
    }
  });

  app.post("/api/clari/ingest/services-budgets", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const schema = z.object({
        records: z.array(z.record(z.any())),
        replaceExisting: z.boolean().optional(),
      });
      const { records, replaceExisting } = schema.parse(req.body);

      if (replaceExisting) {
        await storage.deleteServicesBudgetsByTenant(tenantId);
      }

      let count = 0;
      for (const row of records) {
        await storage.upsertServicesBudget({
          tenantId,
          opportunityId: row.opportunityId || row.opportunity_id || null,
          contractDate: row.contractDate || row.contract_date || null,
          listPrice: parseFloat(row.listPrice || row.list_price) || null,
          budgetAmount: parseFloat(row.budgetAmount || row.budget_amount) || null,
          totalBudgetAmount: parseFloat(row.totalBudgetAmount || row.total_budget_amount) || null,
          renewalsContribution: row.renewalsContribution || row.renewals_contribution || null,
          practice: row.practice || null,
          budgetStatus: row.budgetStatus || row.budget_status || null,
        });
        count++;
      }

      res.json({ message: `Ingested ${count} services budgets`, count });
    } catch (err) {
      console.error("Clari ingest services budgets error:", err);
      res.status(500).json({ message: "Failed to ingest services budgets" });
    }
  });

  app.get("/api/clari/status", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const [opps, segments, budgets] = await Promise.all([
        storage.getOpportunities(tenantId),
        storage.getBillingSegments(tenantId),
        storage.getServicesBudgets(tenantId),
      ]);
      res.json({
        opportunities: opps.length,
        billingSegments: segments.length,
        servicesBudgets: budgets.length,
      });
    } catch (err) {
      console.error("Clari status error:", err);
      res.status(500).json({ message: "Failed to get Clari status" });
    }
  });

  const historicalRecordSchema = z.object({
    closeDate: z.string().refine(s => !isNaN(new Date(s).getTime()), "Invalid date"),
    dailyPct: z.number().min(0).max(1),
    dailyAmount: z.number().min(0),
    source: z.string().optional(),
  });
  const historicalIngestSchema = z.object({
    records: z.array(historicalRecordSchema).min(1),
    replace: z.boolean().optional(),
  });

  function buildFiscalHelpers(fyStartMonth: number) {
    function getFiscalQuarter(dateStr: string) {
      const d = new Date(dateStr);
      const m = d.getMonth();
      const adjusted = (m - fyStartMonth + 12) % 12;
      const q = Math.floor(adjusted / 3) + 1;
      const fy = m >= fyStartMonth ? d.getFullYear() + 1 : d.getFullYear();
      return { quarter: `Q${q}-FY${fy}`, q, fy };
    }
    function getQuarterStartDate(dateStr: string) {
      const d = new Date(dateStr);
      const m = d.getMonth();
      const { q } = getFiscalQuarter(dateStr);
      const qStartMonthOffset = (q - 1) * 3;
      const qStartMonth = (fyStartMonth + qStartMonthOffset) % 12;
      const qStartYear = qStartMonth <= m ? d.getFullYear() : d.getFullYear() - 1;
      return new Date(qStartYear, qStartMonth, 1);
    }
    function getDayOfQuarter(dateStr: string) {
      const d = new Date(dateStr);
      const qStart = getQuarterStartDate(dateStr);
      return Math.floor((d.getTime() - qStart.getTime()) / 86400000) + 1;
    }
    return { getFiscalQuarter, getDayOfQuarter };
  }

  app.post("/api/historical-close/ingest", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.user!.tenantId!;
      const parsed = historicalIngestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation error", errors: parsed.error.flatten() });
      }
      const { records, replace } = parsed.data;

      if (replace) {
        await storage.deleteHistoricalCloseDataByTenant(tenantId);
      }

      const tenant = await storage.getTenant(tenantId);
      const fyStart = (tenant?.fiscalYearStart || "feb").toLowerCase();
      const fyMonthMap: Record<string, number> = {
        jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
        jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
      };
      const fyStartMonth = fyMonthMap[fyStart] ?? 1;
      const { getFiscalQuarter, getDayOfQuarter } = buildFiscalHelpers(fyStartMonth);

      const inserts = records.map(r => ({
        tenantId,
        closeDate: r.closeDate,
        dailyPct: r.dailyPct,
        dailyAmount: r.dailyAmount,
        quarter: getFiscalQuarter(r.closeDate).quarter,
        dayOfQuarter: getDayOfQuarter(r.closeDate),
        source: r.source || "api",
      }));

      const count = await storage.bulkInsertHistoricalCloseData(inserts);

      const allData = await storage.getHistoricalCloseData(tenantId);
      const quarterGroups: Record<string, { dayOfQuarter: number; dailyPct: number }[]> = {};
      for (const d of allData) {
        if (!d.quarter || !d.dayOfQuarter) continue;
        if (!quarterGroups[d.quarter]) quarterGroups[d.quarter] = [];
        quarterGroups[d.quarter].push({ dayOfQuarter: d.dayOfQuarter, dailyPct: d.dailyPct });
      }

      const maxDay = 92;
      const numQuarters = Object.keys(quarterGroups).length;

      const perQuarterCurves: Array<Record<number, number>> = [];
      for (const [, days] of Object.entries(quarterGroups)) {
        days.sort((a, b) => a.dayOfQuarter - b.dayOfQuarter);
        const qTotal = days.reduce((s, d) => s + d.dailyPct, 0);
        const normFactor = qTotal > 0 ? 1 / qTotal : 1;

        const dailyMap: Record<number, number> = {};
        for (const d of days) {
          dailyMap[d.dayOfQuarter] = (dailyMap[d.dayOfQuarter] || 0) + d.dailyPct * normFactor;
        }

        const qCurve: Record<number, number> = {};
        let cum = 0;
        const qMaxDay = Math.max(...days.map(d => d.dayOfQuarter), maxDay);
        for (let day = 1; day <= qMaxDay; day++) {
          cum += dailyMap[day] || 0;
          qCurve[day] = Math.min(cum, 1);
        }
        perQuarterCurves.push(qCurve);
      }

      const curves = [];
      let lastPct = 0;
      for (let day = 1; day <= maxDay; day++) {
        let totalCum = 0;
        let count = 0;
        for (const qCurve of perQuarterCurves) {
          if (qCurve[day] !== undefined) {
            totalCum += qCurve[day];
            count += 1;
          }
        }
        const avgCum = count > 0 ? totalCum / count : lastPct;
        lastPct = avgCum;
        curves.push({
          tenantId,
          dayOfQuarter: day,
          cumulativePct: Math.min(avgCum, 1),
          avgDailyPct: avgCum - (day > 1 ? (curves[curves.length - 1]?.cumulativePct ?? 0) : 0),
          quarterCount: numQuarters,
        });
      }

      await storage.replaceHistoricalQuarterCurve(tenantId, curves);

      res.json({ inserted: count, curveDays: curves.length, quartersAnalyzed: numQuarters });
    } catch (err) {
      console.error("Historical ingest error:", err);
      res.status(500).json({ message: "Failed to ingest historical data" });
    }
  });

  app.get("/api/historical-close/curve", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.user!.tenantId!;
      const curve = await storage.getHistoricalQuarterCurve(tenantId);
      curve.sort((a, b) => a.dayOfQuarter - b.dayOfQuarter);
      res.json(curve);
    } catch (err) {
      console.error("Historical curve error:", err);
      res.status(500).json({ message: "Failed to get historical curve" });
    }
  });

  app.get("/api/historical-close/data", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.user!.tenantId!;
      const data = await storage.getHistoricalCloseData(tenantId);
      res.json({ count: data.length, records: data });
    } catch (err) {
      console.error("Historical data error:", err);
      res.status(500).json({ message: "Failed to get historical data" });
    }
  });

  app.delete("/api/historical-close/data", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.user!.tenantId!;
      const deleted = await storage.deleteHistoricalCloseDataByTenant(tenantId);
      await storage.replaceHistoricalQuarterCurve(tenantId, []);
      res.json({ deleted });
    } catch (err) {
      console.error("Historical delete error:", err);
      res.status(500).json({ message: "Failed to delete historical data" });
    }
  });

  app.get("/api/opportunity-snapshots", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.user!.tenantId!;
      const snapshots = await storage.getOpportunitySnapshots(tenantId);
      res.json(snapshots);
    } catch (err) {
      console.error("Snapshot list error:", err);
      res.status(500).json({ message: "Failed to list snapshots" });
    }
  });

  app.get("/api/opportunity-snapshots/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.user!.tenantId!;
      const snapshot = await storage.getOpportunitySnapshot(parseInt(req.params.id), tenantId);
      if (!snapshot) return res.status(404).json({ message: "Snapshot not found" });
      res.json(snapshot);
    } catch (err) {
      console.error("Snapshot get error:", err);
      res.status(500).json({ message: "Failed to get snapshot" });
    }
  });

  app.delete("/api/opportunity-snapshots/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.user!.tenantId!;
      await storage.deleteOpportunitySnapshot(parseInt(req.params.id), tenantId);
      res.json({ success: true });
    } catch (err) {
      console.error("Snapshot delete error:", err);
      res.status(500).json({ message: "Failed to delete snapshot" });
    }
  });

  app.get("/api/admin/snapshot-schedules", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const schedules = await storage.getSnapshotSchedules(tenantId);
      res.json(schedules);
    } catch (err) {
      console.error("Get snapshot schedules error:", err);
      res.status(500).json({ message: "Failed to load snapshot schedules" });
    }
  });

  app.post("/api/admin/snapshot-schedules", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const { fiscalWeek, frequencyMinutes, enabled } = req.body;
      if (!fiscalWeek || !frequencyMinutes) {
        return res.status(400).json({ message: "fiscalWeek and frequencyMinutes are required" });
      }
      const fwMatch = /^FW(\d{2})$/.exec(fiscalWeek);
      if (!fwMatch || parseInt(fwMatch[1]) < 1 || parseInt(fwMatch[1]) > 52) {
        return res.status(400).json({ message: "fiscalWeek must be in format FW01-FW52" });
      }
      const allowedFreqs = [1, 5, 15, 30, 60, 120, 240, 360, 720, 1440];
      if (!allowedFreqs.includes(frequencyMinutes)) {
        return res.status(400).json({ message: "Invalid frequency" });
      }
      const now = new Date();
      const nextRun = new Date(now.getTime() + frequencyMinutes * 60000);
      const schedule = await storage.upsertSnapshotSchedule({
        tenantId,
        fiscalWeek,
        frequencyMinutes,
        enabled: enabled !== false,
        nextRun,
      });
      res.json(schedule);
    } catch (err) {
      console.error("Upsert snapshot schedule error:", err);
      res.status(500).json({ message: "Failed to save snapshot schedule" });
    }
  });

  app.delete("/api/admin/snapshot-schedules/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      await storage.deleteSnapshotSchedule(parseInt(req.params.id), tenantId);
      res.json({ success: true });
    } catch (err) {
      console.error("Delete snapshot schedule error:", err);
      res.status(500).json({ message: "Failed to delete snapshot schedule" });
    }
  });

  // ---- Agent Action Library ----
  app.get("/api/agent-actions/templates", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const templates = await storage.getAgentActionTemplates(tenantId);
      res.json(templates);
    } catch (err) {
      console.error("Get agent action templates error:", err);
      res.status(500).json({ message: "Failed to fetch templates" });
    }
  });

  app.get("/api/agent-actions/templates/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const template = await storage.getAgentActionTemplate(parseInt(req.params.id), tenantId);
      if (!template) return res.status(404).json({ message: "Template not found" });
      res.json(template);
    } catch (err) {
      console.error("Get agent action template error:", err);
      res.status(500).json({ message: "Failed to fetch template" });
    }
  });

  app.post("/api/agent-actions/templates", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const { name, description, category, promptInstructions } = req.body;
      if (!name || !promptInstructions) {
        return res.status(400).json({ message: "name and promptInstructions are required" });
      }
      const template = await storage.createAgentActionTemplate({
        tenantId,
        name,
        description: description || "",
        category: category || "general",
        promptInstructions,
        isActive: true,
      });
      res.json(template);
    } catch (err) {
      console.error("Create agent action template error:", err);
      res.status(500).json({ message: "Failed to create template" });
    }
  });

  app.patch("/api/agent-actions/templates/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const { name, description, category, promptInstructions, isActive } = req.body;
      const updated = await storage.updateAgentActionTemplate(parseInt(req.params.id), tenantId, {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(category !== undefined && { category }),
        ...(promptInstructions !== undefined && { promptInstructions }),
        ...(isActive !== undefined && { isActive }),
      });
      if (!updated) return res.status(404).json({ message: "Template not found" });
      res.json(updated);
    } catch (err) {
      console.error("Update agent action template error:", err);
      res.status(500).json({ message: "Failed to update template" });
    }
  });

  app.delete("/api/agent-actions/templates/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const deleted = await storage.deleteAgentActionTemplate(parseInt(req.params.id), tenantId);
      if (!deleted) return res.status(404).json({ message: "Template not found" });
      res.json({ success: true });
    } catch (err) {
      console.error("Delete agent action template error:", err);
      res.status(500).json({ message: "Failed to delete template" });
    }
  });

  app.get("/api/agent-actions/runs", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const { targetType, targetKey } = req.query;
      if (!targetType || !targetKey) {
        return res.status(400).json({ message: "targetType and targetKey are required" });
      }
      const runs = await storage.getAgentActionRuns(tenantId, targetType as string, targetKey as string);
      res.json(runs);
    } catch (err) {
      console.error("Get agent action runs error:", err);
      res.status(500).json({ message: "Failed to fetch runs" });
    }
  });

  app.post("/api/agent-actions/execute", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const userId = (req as any).user.id;
      const userName = `${(req as any).user.firstName} ${(req as any).user.lastName}`;
      const { templateId, targetType, targetKey, targetName, context } = req.body;
      if (!templateId || !targetType || !targetKey || !targetName) {
        return res.status(400).json({ message: "templateId, targetType, targetKey, targetName are required" });
      }
      const template = await storage.getAgentActionTemplate(templateId, tenantId);
      if (!template) return res.status(404).json({ message: "Template not found" });
      if (!template.isActive) return res.status(400).json({ message: "Template is inactive" });

      let prompt = template.promptInstructions;
      const ctx = context || {};
      for (const [key, value] of Object.entries(ctx)) {
        prompt = prompt.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value || 'N/A'));
      }
      prompt = prompt.replace(/\{\{[^}]+\}\}/g, 'N/A');

      const scopedData = await buildScopedDataContext(req);

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: `You are a professional business assistant that generates high-quality content for enterprise sales and customer success teams.\n\nYou have access to the following revenue data scoped to the current user's role and permissions:${scopedData}` },
          { role: "user", content: prompt },
        ],
        max_tokens: 2000,
        temperature: 0.7,
      });

      const outputText = completion.choices[0]?.message?.content || "No output generated.";

      const run = await storage.createAgentActionRun({
        tenantId,
        templateId,
        templateName: template.name,
        targetType,
        targetKey,
        targetName,
        contextJson: ctx,
        outputText,
        status: "completed",
        createdById: userId,
        createdByName: userName,
      });

      if (targetType === "account" && template.category === "onboarding") {
        try {
          await storage.upsertAccountFunctionalAssignment({
            tenantId,
            accountKey: targetKey,
            accountName: targetName,
            functionType: "cs",
            action: "Follow Up",
            assignedPersonName: userName,
            assignedPersonEmail: null,
            notes: outputText,
            quarter: null,
            updatedBy: userId,
          });
        } catch (saveErr) {
          console.error("Failed to auto-save agent output to CSM card:", saveErr);
        }
      }

      res.json({ ...run, savedToFunction: targetType === "account" && template.category === "onboarding" ? "cs" : null });
    } catch (err) {
      console.error("Execute agent action error:", err);
      res.status(500).json({ message: "Failed to execute agent action" });
    }
  });

  app.post("/api/agent-actions/execute-child", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const userId = (req as any).user.id;
      const userName = `${(req as any).user.firstName} ${(req as any).user.lastName}`;
      const { childAgentId, targetType, targetKey, targetName, context } = req.body;
      if (!childAgentId || !targetType || !targetKey || !targetName) {
        return res.status(400).json({ message: "childAgentId, targetType, targetKey, targetName are required" });
      }
      const childAgent = await storage.getUserAgentByTenant(childAgentId, tenantId);
      if (!childAgent) return res.status(404).json({ message: "Child agent not found" });
      if (!childAgent.parentTemplateId) return res.status(400).json({ message: "Agent has no parent template" });

      const parentTemplate = await storage.getAgentActionTemplate(childAgent.parentTemplateId, tenantId);
      if (!parentTemplate) return res.status(404).json({ message: "Parent template not found" });

      let prompt = childAgent.customPrompt || parentTemplate.promptInstructions;
      const ctx = context || {};
      for (const [key, value] of Object.entries(ctx)) {
        prompt = prompt.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value || 'N/A'));
      }
      prompt = prompt.replace(/\{\{[^}]+\}\}/g, 'N/A');

      const scopedDataChild = await buildScopedDataContext(req);

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: `You are a professional business assistant that generates high-quality content for enterprise sales and customer success teams.\n\nYou have access to the following revenue data scoped to the current user's role and permissions:${scopedDataChild}` },
          { role: "user", content: prompt },
        ],
        max_tokens: 2000,
        temperature: 0.7,
      });

      const outputText = completion.choices[0]?.message?.content || "No output generated.";

      const run = await storage.createAgentActionRun({
        tenantId,
        templateId: childAgent.parentTemplateId,
        templateName: `${parentTemplate.name} → ${childAgent.name}`,
        targetType,
        targetKey,
        targetName,
        contextJson: ctx,
        outputText,
        status: "completed",
        createdById: userId,
        createdByName: userName,
      });

      if (targetType === "account" && parentTemplate.category === "onboarding") {
        try {
          await storage.upsertAccountFunctionalAssignment({
            tenantId,
            accountKey: targetKey,
            accountName: targetName,
            functionType: "cs",
            action: "Follow Up",
            assignedPersonName: userName,
            assignedPersonEmail: null,
            notes: outputText,
            quarter: null,
            updatedBy: userId,
          });
        } catch (saveErr) {
          console.error("Failed to auto-save child agent output to CSM card:", saveErr);
        }
      }

      res.json({ ...run, savedToFunction: targetType === "account" && parentTemplate.category === "onboarding" ? "cs" : null });
    } catch (err) {
      console.error("Execute child agent action error:", err);
      res.status(500).json({ message: "Failed to execute child agent action" });
    }
  });

  app.post("/api/agent-actions/execute-territory", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = (req as any).user?.id || req.session.userId;
      const userName = (req as any).user ? `${(req as any).user.firstName} ${(req as any).user.lastName}` : "System";
      const { templateId, accounts } = req.body;
      if (!templateId || !accounts || !Array.isArray(accounts) || accounts.length === 0) {
        return res.status(400).json({ message: "templateId and accounts array are required" });
      }
      const template = await storage.getAgentActionTemplate(templateId, tenantId);
      if (!template) return res.status(404).json({ message: "Template not found" });
      if (!template.isActive) return res.status(400).json({ message: "Template is inactive" });
      if (template.agentType !== "territory") return res.status(400).json({ message: "Template is not a territory agent" });

      const fmtD = (v: number) => `$${(v || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
      const accountSummaries = accounts.map((a: any) => {
        let summary = `- ${a.name} (ID: ${a.id}): $ARR=${fmtD(a.totalArr)}, Pipeline=${fmtD(a.pipelineSum)}, Tier=${a.tier || "none"}`;
        if (a.products) {
          const p = a.products;
          const parts = [];
          if (p.rpaUnattended) parts.push(`RPA Unattended=$${p.rpaUnattended.toLocaleString()}`);
          if (p.rpaUser) parts.push(`RPA User=$${p.rpaUser.toLocaleString()}`);
          if (p.ai) parts.push(`AI=$${p.ai.toLocaleString()}`);
          if (p.applicationTesting) parts.push(`App Testing=$${p.applicationTesting.toLocaleString()}`);
          if (p.support) parts.push(`Support=$${p.support.toLocaleString()}`);
          if (p.other) parts.push(`Other=$${p.other.toLocaleString()}`);
          if (parts.length > 0) summary += ` | Products: ${parts.join(", ")}`;
        }
        if (a.csm) summary += ` | CSM: ${a.csm}`;
        if (a.ae) summary += ` | AE: ${a.ae}`;
        if (a.geo) summary += ` | Geo: ${a.geo}`;
        if (a.area) summary += ` | Area: ${a.area}`;
        return summary;
      }).join("\n");

      let prompt = template.promptInstructions;
      prompt = prompt.replace(/\{\{accounts\}\}/g, accountSummaries);
      prompt = prompt.replace(/\{\{accountCount\}\}/g, String(accounts.length));
      prompt = prompt.replace(/\{\{totalArr\}\}/g, fmtD(accounts.reduce((s: number, a: any) => s + (a.totalArr || 0), 0)));
      prompt = prompt.replace(/\{\{totalPipeline\}\}/g, fmtD(accounts.reduce((s: number, a: any) => s + (a.pipelineSum || 0), 0)));
      prompt = prompt.replace(/\{\{[^}]+\}\}/g, 'N/A');

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are a senior revenue intelligence analyst and sales strategist. Generate actionable, specific, and measurable recommendations for enterprise sales managers. Format your output as a professional execution plan email that a VP of Sales could send to their team." },
          { role: "user", content: prompt },
        ],
        max_tokens: 4000,
        temperature: 0.7,
      });

      const outputText = completion.choices[0]?.message?.content || "No output generated.";

      const run = await storage.createAgentActionRun({
        tenantId,
        templateId,
        templateName: template.name,
        targetType: "territory",
        targetKey: `territory_${accounts.length}_accounts`,
        targetName: `${accounts.length} accounts`,
        contextJson: { accountCount: accounts.length, accountNames: accounts.map((a: any) => a.name).slice(0, 20) },
        outputText,
        status: "completed",
        createdById: userId!,
        createdByName: userName,
      });

      res.json(run);
    } catch (err) {
      console.error("Execute territory agent action error:", err);
      res.status(500).json({ message: "Failed to execute territory agent action" });
    }
  });

  // ── User Agents (Nested Agents) ──
  app.get("/api/user-agents", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const agents = await storage.getUserAgents(tenantId, userId);
      res.json(agents);
    } catch (err) {
      console.error("Get user agents error:", err);
      res.status(500).json({ message: "Failed to fetch user agents" });
    }
  });

  app.get("/api/admin/user-agents", requireAdmin, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const agents = await storage.getAllUserAgentsForTenant(tenantId);
      res.json(agents);
    } catch (err) {
      console.error("Get all user agents error:", err);
      res.status(500).json({ message: "Failed to fetch user agents" });
    }
  });

  app.patch("/api/admin/user-agents/:id", requireAdmin, async (req: Request, res: Response) => {
    try {
      const tenantId = (req as any).user.tenantId;
      const id = parseInt(req.params.id);
      const { name, description, customPrompt, isActive } = req.body;
      const updated = await storage.updateUserAgentByTenant(id, tenantId, {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(customPrompt !== undefined && { customPrompt }),
        ...(isActive !== undefined && { isActive }),
      });
      if (!updated) return res.status(404).json({ message: "Agent not found" });
      res.json(updated);
    } catch (err) {
      console.error("Admin update user agent error:", err);
      res.status(500).json({ message: "Failed to update user agent" });
    }
  });

  app.post("/api/user-agents", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const { name, description, customPrompt, parentTemplateId, tools } = req.body;
      if (!name) return res.status(400).json({ message: "name is required" });
      const allowedTools = ["email_draft", "create_action", "meeting_prep", "deal_analysis"];
      const validTools = Array.isArray(tools) ? tools.filter((t: string) => allowedTools.includes(t)) : [];
      const agent = await storage.createUserAgent({
        tenantId,
        userId,
        parentTemplateId: parentTemplateId || null,
        name,
        description: description || "",
        customPrompt: customPrompt || "",
        tools: validTools,
      });
      res.json(agent);
    } catch (err) {
      console.error("Create user agent error:", err);
      res.status(500).json({ message: "Failed to create user agent" });
    }
  });

  app.patch("/api/user-agents/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const id = parseInt(req.params.id);
      const { name, description, customPrompt, isActive, parentTemplateId } = req.body;
      const updated = await storage.updateUserAgent(id, tenantId, userId, {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(customPrompt !== undefined && { customPrompt }),
        ...(isActive !== undefined && { isActive }),
        ...(parentTemplateId !== undefined && { parentTemplateId }),
      });
      if (!updated) return res.status(404).json({ message: "Agent not found" });
      res.json(updated);
    } catch (err) {
      console.error("Update user agent error:", err);
      res.status(500).json({ message: "Failed to update user agent" });
    }
  });

  app.delete("/api/user-agents/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const deleted = await storage.deleteUserAgent(parseInt(req.params.id), tenantId, userId);
      if (!deleted) return res.status(404).json({ message: "Agent not found" });
      res.json({ success: true });
    } catch (err) {
      console.error("Delete user agent error:", err);
      res.status(500).json({ message: "Failed to delete user agent" });
    }
  });

  app.post("/api/user-agents/:id/execute-tool", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const agentId = parseInt(req.params.id);
      const { tool, context, pageContext } = req.body;
      if (!tool) return res.status(400).json({ message: "tool is required" });

      const agent = await storage.getUserAgent(agentId, tenantId, userId);
      if (!agent) return res.status(404).json({ message: "Agent not found" });
      if (!agent.tools || !agent.tools.includes(tool)) {
        return res.status(400).json({ message: `Agent does not have the "${tool}" tool enabled` });
      }

      let enrichedContext = context || "";
      if (pageContext) {
        if (pageContext.page === "account" && pageContext.entityId) {
          try {
            const allOpps = await storage.getOpportunities(tenantId);
            const acctKey = pageContext.entityId;
            const opps = allOpps.filter(o => (o.ultimateParentIdLong || o.accountIdLong) === acctKey || (o.accountIdLong || o.ultimateParentIdLong) === acctKey);
            const accountName = opps[0]?.ultimateParentName || opps[0]?.accountName || acctKey;
            const openOpps = opps.filter(o => {
              const st = (o.stage || "").toLowerCase();
              return !st.includes("closed");
            });
            enrichedContext += `\n\nAccount Data for "${accountName}":
- Total Opportunities: ${opps.length}
- Open Pipeline: ${openOpps.length} deals
- Key Deals: ${openOpps.slice(0, 5).map(o => `${o.name || o.opportunityId} ($${(getOppIarr(o) || 0).toLocaleString()}, ${o.forecastCategory || "N/A"})`).join("; ")}`;
          } catch {}
        } else if (pageContext.page === "deal" && pageContext.entityId) {
          try {
            const opp = await storage.getOpportunity(parseInt(pageContext.entityId));
            if (opp && opp.tenantId === tenantId) {
              enrichedContext += `\n\nDeal Data:
- Name: ${opp.name || opp.opportunityId}
- Customer: ${opp.customerName || "N/A"}
- Amount (iARR): $${(opp.iArr || 0).toLocaleString()}
- Stage: ${opp.stage || "N/A"}
- Forecast Tag: ${opp.forecastTag || "N/A"}
- Close Date: ${opp.closeDate || "N/A"}
- Status: ${opp.status || "N/A"}`;
            }
          } catch {}
        }
        enrichedContext += `\n\nCurrent Page: ${pageContext.label || pageContext.page}`;
      }

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      let systemPrompt = "";

      if (tool === "email_draft") {
        systemPrompt = `You are an AI assistant that drafts professional sales emails. The user's agent has these instructions: ${agent.customPrompt || "General sales agent"}.

Based on the context provided (including real account/deal data), draft a professional email with:
- A clear Subject line
- A well-structured Email body

Use the real account and deal data to make the email specific and relevant. Keep the tone professional but warm. Be concise and action-oriented.

Format your response as:
**Subject:** [subject line]

**Body:**
[email body]`;
      } else if (tool === "create_action") {
        systemPrompt = `You are an AI assistant that creates actionable task items for sales teams. The user's agent has these instructions: ${agent.customPrompt || "General sales agent"}.

Based on the context provided (including real account/deal data), create a specific, actionable task with:
- Task title (short, action-oriented)
- Description (what specifically needs to be done, referencing real data)
- Priority (high/medium/low)
- Suggested due date timeframe

Format your response clearly with labeled sections.`;
      } else if (tool === "meeting_prep") {
        systemPrompt = `You are an AI assistant that prepares meeting briefings for sales teams. The user's agent has these instructions: ${agent.customPrompt || "General sales agent"}.

Based on the context provided (including real account/deal data), create a meeting prep brief with:
- Key talking points (3-5 bullets with specific data references)
- Potential objections and suggested responses
- Recommended next steps

Format your response clearly with labeled sections.`;
      } else if (tool === "deal_analysis") {
        systemPrompt = `You are an AI assistant that analyzes deals for sales teams. The user's agent has these instructions: ${agent.customPrompt || "General sales agent"}.

Based on the context provided (including real deal data), provide deal analysis with:
- Risk assessment (high/medium/low with data-driven explanation)
- Win probability estimate with reasoning
- Key factors affecting the deal
- Recommended actions

Format your response clearly with labeled sections.`;
      } else {
        return res.status(400).json({ message: `Unknown tool: ${tool}` });
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: enrichedContext || "No specific context provided." },
        ],
        max_tokens: 2000,
        temperature: 0.7,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      console.error("Execute agent tool error:", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to execute tool" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to execute tool" })}\n\n`);
        res.end();
      }
    }
  });

  app.post("/api/user-agents/:id/run", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const agentId = parseInt(req.params.id);
      const { message, pageContext } = req.body;
      if (!message) return res.status(400).json({ message: "message is required" });

      const agent = await storage.getUserAgent(agentId, tenantId, userId);
      if (!agent) return res.status(404).json({ message: "Agent not found" });

      const scopedDataContext = await buildScopedDataContext(req);

      let pageSpecificContext = "";
      if (pageContext) {
        if (pageContext.page === "account" && pageContext.entityId) {
          try {
            const allOpps = await storage.getOpportunities(tenantId);
            const acctKey = pageContext.entityId;
            const opps = allOpps.filter(o => (o.ultimateParentIdLong || o.accountIdLong) === acctKey || (o.accountIdLong || o.ultimateParentIdLong) === acctKey);
            const accountName = opps[0]?.ultimateParentName || opps[0]?.accountName || acctKey;
            const openOpps = opps.filter(o => {
              const st = (o.stage || "").toLowerCase();
              return !st.includes("closed");
            });
            pageSpecificContext = `\n\n## Current Account Detail — "${accountName}"
- Total Opportunities: ${opps.length}
- Open Pipeline: ${openOpps.length} deals worth $${openOpps.reduce((s, o) => s + getOppIarr(o), 0).toLocaleString()}
- Deals: ${openOpps.slice(0, 10).map(o => `${o.name || o.opportunityId} ($${(getOppIarr(o) || 0).toLocaleString()}, ${o.forecastCategory || "N/A"}, ${o.stage || "N/A"})`).join("; ")}`;
          } catch {}
        } else if (pageContext.page === "deal" && pageContext.entityId) {
          try {
            const opp = await storage.getOpportunity(parseInt(pageContext.entityId));
            if (opp && opp.tenantId === tenantId) {
              pageSpecificContext = `\n\n## Current Deal Detail
- Name: ${opp.name || opp.opportunityId}
- Customer: ${opp.customerName || "N/A"}
- Amount (iARR): $${(opp.iArr || 0).toLocaleString()}
- Stage: ${opp.stage || "N/A"}
- Forecast Tag: ${opp.forecastTag || "N/A"}
- Close Date: ${opp.closeDate || "N/A"}
- Status: ${opp.status || "N/A"}`;
            }
          } catch {}
        }
        pageSpecificContext += `\nCurrent Page: ${pageContext.label || pageContext.page}`;
      }

      const enrichedContext = scopedDataContext + pageSpecificContext;

      const systemPrompt = `You are "${agent.name}", an AI sales assistant agent. ${agent.description || ""}

Your instructions: ${agent.customPrompt || "You are a helpful sales assistant. Answer questions and provide insights about revenue, deals, and accounts."}

You have access to the following context about the current page the user is viewing:${enrichedContext || "\nNo specific page context available."}

## Navigation Capability
You can navigate the user to any page in the application by including a navigation command in your response. Use the exact format: [[NAV:/path]]

Available pages:
- [[NAV:/app/dashboard]] - Dashboard (executive overview, KPIs, forecast trends, at-risk deals, draggable widgets)
- [[NAV:/app/dashboard?tab=builder]] - Dashboard Builder (ad-hoc dashboard builder, custom widgets, data visualization)
- [[NAV:/app/forecast]] - Forecast (territory rollup, real-time forecasting)
- [[NAV:/app/forecast/bridge]] - Forecast Bridge (period comparison, waterfall charts)
- [[NAV:/app/forecast/builder]] - Forecast Builder (intelligent forecast workspace)
- [[NAV:/app/ruby]] - Account Management / Pipeline Inspection (account tiers, pipeline view)
- [[NAV:/app/alerts]] - Alerts & Signals (real-time alert management)
- [[NAV:/app/mgr-workspace]] - Manager Workspace / Sell More (action queue, campaigns, sales plays, challenges)
- [[NAV:/app/ae-workspace]] - AE Workspace (account executive landing page, my accounts)
- [[NAV:/app/my-actions]] - My Actions (personal action items)
- [[NAV:/app/admin]] - Admin Center (user management, settings, data uploads, quotas)
- [[NAV:/app/account?key=ACCOUNT_KEY]] - Account Dashboard (specific account details, SWAT teams, sales plans)
- [[NAV:/app/deal/DEAL_ID]] - Deal Detail (specific deal activities, notes, history)

IMPORTANT: When your instructions mention navigating to ANY page, you MUST immediately include a [[NAV:/path]] command using the closest matching page from the list above. Always navigate first, then explain. Even if the page name doesn't match exactly, choose the best match. For example, "dashboard builder" = [[NAV:/app/dashboard?tab=builder]], "pipeline" = [[NAV:/app/ruby]], "forecast workspace" = [[NAV:/app/forecast/builder]].

You can combine navigation with a brief message. For example: "Taking you to the Dashboard now. [[NAV:/app/dashboard]]"

Be helpful, concise, and specific. Reference real data when available. Format responses with clear sections using markdown.`;

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message },
        ],
        max_tokens: 2000,
        temperature: 0.7,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      console.error("Run agent error:", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to run agent" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to run agent" })}\n\n`);
        res.end();
      }
    }
  });

  app.post("/api/ai/improve-agent", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const { instructions, parentTemplateId, name: userProvidedName } = req.body;
      if (!instructions) return res.status(400).json({ message: "instructions is required" });
      if (!parentTemplateId) return res.status(400).json({ message: "parentTemplateId is required" });

      const parentTemplate = await storage.getAgentActionTemplate(parentTemplateId, tenantId);
      if (!parentTemplate) return res.status(404).json({ message: "Parent template not found" });

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are an expert at creating AI agent prompts for sales and revenue operations. Given a parent agent template and user instructions, generate an improved/customized version of the agent with enhanced prompts and instructions.

You must respond ONLY with valid JSON in this exact format:
{
  "name": "Short descriptive name for this customized agent (max 60 chars)",
  "description": "Brief description of what this agent specializes in (max 200 chars)",
  "customPrompt": "The full improved prompt instructions. Start with the parent template's approach but customize/improve based on the user's instructions. Be specific, actionable, and include relevant context."
}`
          },
          {
            role: "user",
            content: `PARENT TEMPLATE:
Name: ${parentTemplate.name}
Category: ${parentTemplate.category}
Description: ${parentTemplate.description}
Original Prompt Instructions:
${parentTemplate.promptInstructions}

USER'S CUSTOMIZATION INSTRUCTIONS:
${instructions}

Generate an improved agent that builds on the parent template but incorporates the user's customization instructions. The customPrompt should be a complete, enhanced version of the original prompt instructions.`
          }
        ],
        max_tokens: 2000,
        temperature: 0.7,
        response_format: { type: "json_object" },
      });

      const responseText = completion.choices[0]?.message?.content || "{}";
      let generated;
      try {
        generated = JSON.parse(responseText);
      } catch {
        return res.status(500).json({ message: "Failed to parse AI response" });
      }

      const newAgent = await storage.createUserAgent({
        tenantId,
        userId,
        parentTemplateId,
        name: userProvidedName || generated.name || `${parentTemplate.name} (Custom)`,
        description: generated.description || "",
        customPrompt: generated.customPrompt || instructions,
        isActive: true,
      });

      res.json(newAgent);
    } catch (err) {
      console.error("Improve agent error:", err);
      res.status(500).json({ message: "Failed to generate improved agent" });
    }
  });

  app.post("/api/ai/suggest-customization", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const { message, parentTemplateId, conversationHistory } = req.body;
      if (!message) return res.status(400).json({ message: "message is required" });
      if (!parentTemplateId) return res.status(400).json({ message: "parentTemplateId is required" });

      const parentTemplate = await storage.getAgentActionTemplate(parentTemplateId, tenantId);
      if (!parentTemplate) return res.status(404).json({ message: "Parent template not found" });

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const systemMessage = `You are an AI assistant helping a user personalize an agent template for their revenue operations needs. The parent template is:

Name: ${parentTemplate.name}
Category: ${parentTemplate.category}
Description: ${parentTemplate.description}
Prompt Instructions: ${parentTemplate.promptInstructions}

Help the user brainstorm how to customize this agent. Suggest specific personalizations based on their needs (e.g., focus on certain account types, industries, deal sizes, risk factors, etc.). Be concise and actionable. When the user seems satisfied with a direction, summarize the final customization instructions clearly so they can apply it.

Keep responses short (2-4 paragraphs max). Use bullet points for suggestions.`;

      const messages: any[] = [
        { role: "system", content: systemMessage },
      ];

      if (conversationHistory && Array.isArray(conversationHistory)) {
        for (const msg of conversationHistory) {
          messages.push({ role: msg.role, content: msg.content });
        }
      }
      messages.push({ role: "user", content: message });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages,
        max_tokens: 1500,
        temperature: 0.7,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      console.error("Suggest customization error:", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to get suggestions" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Failed to process request" })}\n\n`);
        res.end();
      }
    }
  });

  // Sell More Module
  app.get("/api/sell-more/items", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const items = await storage.getSellMoreItems(tenantId);
      const scopedKeys = await getScopedAccountKeys(tenantId, scope);
      const filtered = scopedKeys ? items.filter(i => scopedKeys.has(i.accountId)) : items;
      res.json(filtered);
    } catch (err) {
      console.error("Get sell more items error:", err);
      res.status(500).json({ message: "Failed to get sell more items" });
    }
  });

  app.patch("/api/sell-more/items/:id/review", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      const userId = (req as any).user?.id || req.session.userId;
      const userName = (req as any).user ? `${(req as any).user.firstName} ${(req as any).user.lastName}` : "System";
      const { status, reviewNotes, recipientEmails } = req.body;
      if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({ message: "Status must be 'approved' or 'rejected'" });
      }
      const item = await storage.updateSellMoreItemStatus(id, tenantId, status, userId!, userName, reviewNotes, recipientEmails);
      if (!item) return res.status(404).json({ message: "Item not found" });
      if (item.campaignId) {
        await storage.updateSellMoreCampaignStats(item.campaignId, tenantId);
      }
      res.json(item);
    } catch (err) {
      console.error("Review sell more item error:", err);
      res.status(500).json({ message: "Failed to review item" });
    }
  });

  app.delete("/api/sell-more/items/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      await storage.deleteSellMoreItem(id, tenantId);
      res.json({ ok: true });
    } catch (err) {
      console.error("Delete sell more item error:", err);
      res.status(500).json({ message: "Failed to delete item" });
    }
  });

  app.post("/api/sell-more/generate", requireAuth, async (_req: Request, res: Response) => {
    res.status(410).json({ message: "This endpoint has been removed. Use POST /api/sell-more/campaigns instead." });
  });

  // Sell More Campaign Detail
  app.get("/api/sell-more/campaigns/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const campaignId = parseInt(req.params.id);
      if (isNaN(campaignId)) return res.status(400).json({ message: "Invalid campaign ID" });
      const campaign = await storage.getSellMoreCampaign(campaignId, tenantId);
      if (!campaign) return res.status(404).json({ message: "Campaign not found" });
      await storage.updateSellMoreCampaignStats(campaignId, tenantId);
      const updated = await storage.getSellMoreCampaign(campaignId, tenantId);
      const allItems = await storage.getSellMoreCampaignItems(campaignId, tenantId);
      const scope = await getTerritoryScope(req);
      const scopedKeys = await getScopedAccountKeys(tenantId, scope);
      const items = scopedKeys ? allItems.filter(i => scopedKeys.has(i.accountId)) : allItems;
      res.json({ ...updated, items });
    } catch (err) {
      console.error("Get campaign detail error:", err);
      res.status(500).json({ message: "Failed to get campaign detail" });
    }
  });

  // Sell More Campaigns
  app.get("/api/sell-more/campaigns", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const scope = await getTerritoryScope(req);
      const campaigns = await storage.getSellMoreCampaigns(tenantId);
      for (const c of campaigns) {
        await storage.updateSellMoreCampaignStats(c.id, tenantId);
      }
      const updated = await storage.getSellMoreCampaigns(tenantId);
      if (!scope) {
        res.json(updated);
        return;
      }
      const scopedKeys = await getScopedAccountKeys(tenantId, scope);
      if (!scopedKeys) { res.json(updated); return; }
      const allItems = await storage.getSellMoreItems(tenantId);
      const scopedItemCampaignIds = new Set<number>();
      for (const item of allItems) {
        if (scopedKeys.has(item.accountId) && item.campaignId) {
          scopedItemCampaignIds.add(item.campaignId);
        }
      }
      const filtered = updated.filter(c => scopedItemCampaignIds.has(c.id));
      res.json(filtered);
    } catch (err) {
      console.error("Get sell more campaigns error:", err);
      res.status(500).json({ message: "Failed to get campaigns" });
    }
  });

  app.post("/api/sell-more/ai-analyze", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const { command } = req.body;
      if (!command || typeof command !== 'string' || command.trim().length === 0) {
        return res.status(400).json({ message: "command is required" });
      }

      const [accountArrRows, productDataRows] = await Promise.all([
        storage.getAccountArrData(tenantId),
        storage.getAccountProductData(tenantId),
      ]);

      const productByParent = new Map<string, any>();
      for (const row of productDataRows) {
        const parentId = row.ultimateParentAccountId || "";
        if (!parentId) continue;
        const existing = productByParent.get(parentId);
        const entry = { rpaUnattended: row.rpaUnattended ?? 0, rpaUser: row.rpaUser ?? 0, ai: row.ai ?? 0, applicationTesting: row.applicationTesting ?? 0, support: row.support ?? 0, other: row.other ?? 0 };
        if (existing) { existing.rpaUnattended += entry.rpaUnattended; existing.rpaUser += entry.rpaUser; existing.ai += entry.ai; existing.applicationTesting += entry.applicationTesting; existing.support += entry.support; existing.other += entry.other; }
        else { productByParent.set(parentId, entry); }
      }

      const arrByParent = new Map<string, { totalArr: number; parentName: string; ae: string | null; csm: string | null; geo: string | null }>();
      for (const row of accountArrRows) {
        const parentId = row.sfdcUltimateParentAccountId || row.accountSfdcId || "";
        const parentName = row.accountUltimateParentName || row.accountName || "";
        if (!parentId) continue;
        const amt = row.arrCc ?? 0;
        const existing = arrByParent.get(parentId);
        if (existing) { existing.totalArr += amt; }
        else { arrByParent.set(parentId, { totalArr: amt, parentName, ae: row.ae || null, csm: row.csm || null, geo: row.geo || null }); }
      }

      const serverAccounts = Array.from(arrByParent.entries()).map(([id, info]) => ({
        id, name: info.parentName, totalArr: info.totalArr, ae: info.ae, csm: info.csm, geo: info.geo,
        products: productByParent.get(id) || null,
      }));

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const accountSummary = serverAccounts.slice(0, 50).map((a: any) => {
        const p = a.products || {};
        return `${a.name} | ARR: $${(a.totalArr || 0).toLocaleString()} | AE: ${a.ae || 'N/A'} | CSM: ${a.csm || 'N/A'} | Geo: ${a.geo || 'N/A'} | AI: $${(p.ai || 0).toLocaleString()} | AppTesting: $${(p.applicationTesting || 0).toLocaleString()} | RPA: $${((p.rpaUnattended || 0) + (p.rpaUser || 0)).toLocaleString()}`;
      }).join("\n");

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are a sales operations AI. A manager is creating a call to action. Analyze their command against the account data provided, and return a JSON object with:
- "matchingAccounts": array of account objects that match the criteria, each with {"name": "...", "ae": "...", "aeEmail": "...", "arr": number, "reason": "brief reason this account matches"}
- "suggestedAssignees": array of unique AE email addresses who own the matching accounts
- "summary": 1-2 sentence summary of the analysis (e.g. "Found 5 accounts under $2,000 ARR owned by 3 AEs")
- "criteria": human-readable description of the filter criteria

Important: Match the AE names to likely email patterns if email isn't available. For each account, look at the AE field. Return unique AEs only in suggestedAssignees.
If the command mentions ARR thresholds, filter on totalArr. If it mentions product adoption, filter on the product fields.
Return JSON only.`
          },
          {
            role: "user",
            content: `Manager command: "${command}"\n\nAccount data:\n${accountSummary}`
          }
        ],
        max_tokens: 2000,
        temperature: 0.3,
        response_format: { type: "json_object" },
      });

      let result: any = {};
      try {
        result = JSON.parse(completion.choices[0]?.message?.content || "{}");
      } catch { result = {}; }

      const matchingAccounts = result.matchingAccounts || [];
      const suggestedAeNames = new Set<string>();
      for (const acc of matchingAccounts) {
        if (acc.ae) suggestedAeNames.add(acc.ae);
      }

      const allUsers = await storage.getUsersByTenant(tenantId);
      const suggestedAssignees: { email: string; name: string; matchedAccounts: string[] }[] = [];
      for (const aeName of suggestedAeNames) {
        const parts = aeName.toLowerCase().split(/\s+/);
        const matched = allUsers.find(u => {
          const fn = u.firstName?.toLowerCase() || "";
          const ln = u.lastName?.toLowerCase() || "";
          return parts.some(p => fn.includes(p)) && parts.some(p => ln.includes(p));
        });
        const accountsForAe = matchingAccounts.filter((a: any) => a.ae === aeName).map((a: any) => a.name);
        if (matched) {
          suggestedAssignees.push({ email: matched.email, name: `${matched.firstName} ${matched.lastName}`, matchedAccounts: accountsForAe });
        } else {
          suggestedAssignees.push({ email: "", name: aeName, matchedAccounts: accountsForAe });
        }
      }

      res.json({
        matchingAccounts,
        suggestedAssignees,
        summary: result.summary || `Found ${matchingAccounts.length} matching accounts`,
        criteria: result.criteria || command,
      });
    } catch (err) {
      console.error("AI analyze error:", err);
      res.status(500).json({ message: "Failed to analyze command" });
    }
  });

  app.post("/api/sell-more/campaigns", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = (req as any).user?.id || req.session.userId;
      const userName = (req as any).user ? `${(req as any).user.firstName} ${(req as any).user.lastName}` : "System";
      const { command, assignees, gamify, actionType } = req.body;
      
      if (!command || typeof command !== 'string' || command.trim().length === 0) {
        return res.status(400).json({ message: "command is required" });
      }
      const assigneeList = Array.isArray(assignees) ? assignees.filter((a: any) => typeof a === 'string' && a.length > 0) : [];
      const validTypes = ["sales_play", "ops_and_data", "education", "feedback"];
      const resolvedType = validTypes.includes(actionType) ? actionType : "sales_play";

      const campaign = await storage.createSellMoreCampaign({
        tenantId,
        command: command.trim(),
        actionType: resolvedType,
        status: "active",
        itemCount: 0,
        approvedCount: 0,
        rejectedCount: 0,
        assignees: assigneeList.length > 0 ? assigneeList : null,
        gamify: gamify === true,
        createdById: userId!,
        createdByName: userName,
      });

      const [accountArrRows, productDataRows] = await Promise.all([
        storage.getAccountArrData(tenantId),
        storage.getAccountProductData(tenantId),
      ]);

      const productByParent = new Map<string, any>();
      for (const row of productDataRows) {
        const parentId = row.ultimateParentAccountId || "";
        if (!parentId) continue;
        const existing = productByParent.get(parentId);
        const entry = { rpaUnattended: row.rpaUnattended ?? 0, rpaUser: row.rpaUser ?? 0, ai: row.ai ?? 0, applicationTesting: row.applicationTesting ?? 0, support: row.support ?? 0, other: row.other ?? 0 };
        if (existing) { existing.rpaUnattended += entry.rpaUnattended; existing.rpaUser += entry.rpaUser; existing.ai += entry.ai; existing.applicationTesting += entry.applicationTesting; existing.support += entry.support; existing.other += entry.other; }
        else { productByParent.set(parentId, entry); }
      }

      const arrByParent = new Map<string, { totalArr: number; parentName: string; ae: string | null; csm: string | null; geo: string | null }>();
      for (const row of accountArrRows) {
        const parentId = row.sfdcUltimateParentAccountId || row.accountSfdcId || "";
        const parentName = row.accountUltimateParentName || row.accountName || "";
        if (!parentId) continue;
        const amt = row.arrCc ?? 0;
        const existing = arrByParent.get(parentId);
        if (existing) { existing.totalArr += amt; }
        else { arrByParent.set(parentId, { totalArr: amt, parentName, ae: row.ae || null, csm: row.csm || null, geo: row.geo || null }); }
      }

      const serverAccounts = Array.from(arrByParent.entries()).map(([id, info]) => ({
        id, name: info.parentName, totalArr: info.totalArr, ae: info.ae, csm: info.csm, geo: info.geo,
        products: productByParent.get(id) || null,
      }));

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const accountSummary = serverAccounts.slice(0, 80).map(a => {
        const p = a.products || {};
        return `${a.name} | ARR: $${(a.totalArr || 0).toLocaleString()} | AE: ${a.ae || 'N/A'} | AI: $${(p.ai || 0).toLocaleString()} | AppTesting: $${(p.applicationTesting || 0).toLocaleString()}`;
      }).join("\n");

      const parseCompletion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are a sales operations AI. A manager is assigning tasks to their team. Analyze their command against the account data and identify which accounts qualify.

Return a JSON object with:
- "criteria": human-readable description of which accounts qualify
- "matchingAccounts": array of objects with {"name": "account name", "ae": "AE name", "arr": number, "reason": "brief reason this account matches"}
- "actionDirective": a concise 1-line action statement that each AE should see (e.g., "Apply price increase" or "Schedule QBR to discuss testing adoption")

Important: Filter accounts based on the manager's criteria (ARR thresholds, product adoption, etc.). Return only accounts that match.
Return JSON only.`
          },
          { role: "user", content: `Manager command: "${command}"\n\nAccount data:\n${accountSummary}` }
        ],
        max_tokens: 2000,
        temperature: 0.3,
        response_format: { type: "json_object" },
      });

      let parsed: any = {};
      try {
        parsed = JSON.parse(parseCompletion.choices[0]?.message?.content || "{}");
      } catch { parsed = {}; }

      await storage.updateSellMoreCampaignParsedCriteria(campaign.id, tenantId, JSON.stringify(parsed));

      const matchingAccounts: any[] = parsed.matchingAccounts || [];
      const actionDirective = parsed.actionDirective || command.trim();
      const BATCH_LIMIT = 20;
      const qualifyingAccounts = matchingAccounts.slice(0, BATCH_LIMIT);

      if (qualifyingAccounts.length === 0) {
        await storage.updateSellMoreCampaignStats(campaign.id, tenantId);
        return res.json({ campaign, items: [], message: "No accounts matched the criteria." });
      }

      const createdItems: any[] = [];
      for (const qa of qualifyingAccounts) {
        const serverAcc = serverAccounts.find(a => a.name === qa.name);
        const p = serverAcc?.products || {};
        const arr = serverAcc?.totalArr || qa.arr || 0;
        const aiPct = arr > 0 ? ((p.ai || 0) / arr) * 100 : 0;
        const appTestPct = arr > 0 ? ((p.applicationTesting || 0) / arr) * 100 : 0;
        
        const item = await storage.createSellMoreItem({
          tenantId,
          campaignId: campaign.id,
          actionType: resolvedType,
          assignedToName: qa.ae || serverAcc?.ae || null,
          assignedToAe: qa.ae || serverAcc?.ae || null,
          templateId: null,
          templateName: "Campaign",
          accountName: qa.name,
          accountId: serverAcc?.id || "",
          accountArr: arr,
          accountAiPercent: aiPct,
          accountAppTestPercent: appTestPct,
          messageSubject: actionDirective,
          messageBody: qa.reason || command.trim(),
          status: "pending_review",
          createdById: userId!,
          createdByName: userName,
        });
        createdItems.push(item);
      }

      await storage.updateSellMoreCampaignStats(campaign.id, tenantId);
      const updatedCampaign = await storage.getSellMoreCampaign(campaign.id, tenantId);

      res.json({
        campaign: updatedCampaign,
        items: createdItems,
        message: `Created ${createdItems.length} action items from ${qualifyingAccounts.length} qualifying accounts`,
      });
    } catch (err) {
      console.error("Create sell more campaign error:", err);
      res.status(500).json({ message: "Failed to create campaign" });
    }
  });

  // ===== Sales Challenges & Leaderboard =====
  app.get("/api/challenges", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const challenges = await storage.getSalesChallenges(tenantId);
      const enriched = await Promise.all(challenges.map(async (c) => {
        const participants = await storage.getChallengeParticipants(c.id, tenantId);
        return { ...c, participantCount: participants.length, participants };
      }));
      res.json(enriched);
    } catch (err) {
      console.error("Get challenges error:", err);
      res.status(500).json({ message: "Failed to get challenges" });
    }
  });

  app.post("/api/challenges", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = (req as any).user?.id || req.session.userId;
      const userName = (req as any).user ? `${(req as any).user.firstName} ${(req as any).user.lastName}` : "System";
      const { title, description, metric, metricLabel, targetValue, challengeType, startDate, endDate, badgeEmoji, badgeName } = req.body;
      if (!title || !metric || !targetValue || !startDate || !endDate) {
        return res.status(400).json({ message: "Missing required fields: title, metric, targetValue, startDate, endDate" });
      }
      const parsedTarget = parseFloat(targetValue);
      if (isNaN(parsedTarget) || parsedTarget <= 0) {
        return res.status(400).json({ message: "targetValue must be a positive number" });
      }
      const parsedStart = new Date(startDate);
      const parsedEnd = new Date(endDate);
      if (isNaN(parsedStart.getTime()) || isNaN(parsedEnd.getTime())) {
        return res.status(400).json({ message: "Invalid date format" });
      }
      const challenge = await storage.createSalesChallenge({
        tenantId,
        title,
        description: description || title,
        metric,
        metricLabel: metricLabel || metric,
        targetValue: parsedTarget,
        challengeType: challengeType || "individual",
        status: "active",
        startDate: parsedStart,
        endDate: parsedEnd,
        badgeEmoji: badgeEmoji || "🏆",
        badgeName: badgeName || "Champion",
        createdById: userId!,
        createdByName: userName,
      });
      await storage.joinChallenge({
        challengeId: challenge.id,
        tenantId,
        userId: userId!,
        userName,
        currentValue: 0,
        targetValue: parsedTarget,
        rank: 1,
        badgeEarned: false,
      });
      res.json(challenge);
    } catch (err) {
      console.error("Create challenge error:", err);
      res.status(500).json({ message: "Failed to create challenge" });
    }
  });

  app.get("/api/challenges/my", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = (req as any).user?.id || req.session.userId;
      const participations = await storage.getUserChallenges(userId!, tenantId);
      res.json(participations);
    } catch (err) {
      console.error("Get my challenges error:", err);
      res.status(500).json({ message: "Failed to get user challenges" });
    }
  });

  app.patch("/api/challenges/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      const updated = await storage.updateSalesChallenge(id, tenantId, req.body);
      if (!updated) return res.status(404).json({ message: "Challenge not found" });
      res.json(updated);
    } catch (err) {
      console.error("Update challenge error:", err);
      res.status(500).json({ message: "Failed to update challenge" });
    }
  });

  app.delete("/api/challenges/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      await storage.deleteSalesChallenge(id, tenantId);
      res.json({ success: true });
    } catch (err) {
      console.error("Delete challenge error:", err);
      res.status(500).json({ message: "Failed to delete challenge" });
    }
  });

  app.get("/api/challenges/:id/leaderboard", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      const leaderboard = await storage.getChallengeLeaderboard(id, tenantId);
      const ranked = leaderboard.map((p, i) => ({ ...p, rank: i + 1 }));
      res.json(ranked);
    } catch (err) {
      console.error("Get leaderboard error:", err);
      res.status(500).json({ message: "Failed to get leaderboard" });
    }
  });

  app.post("/api/challenges/:id/join", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const challengeId = parseInt(req.params.id);
      const userId = (req as any).user?.id || req.session.userId;
      const userName = (req as any).user ? `${(req as any).user.firstName} ${(req as any).user.lastName}` : "Anonymous";
      const challenge = await storage.getSalesChallenge(challengeId, tenantId);
      if (!challenge) return res.status(404).json({ message: "Challenge not found" });
      const existing = await storage.getChallengeParticipants(challengeId, tenantId);
      if (existing.find(p => p.userId === userId)) {
        return res.status(400).json({ message: "Already joined this challenge" });
      }
      const participant = await storage.joinChallenge({
        challengeId,
        tenantId,
        userId: userId!,
        userName,
        currentValue: 0,
        targetValue: challenge.targetValue,
      });
      res.json(participant);
    } catch (err) {
      console.error("Join challenge error:", err);
      res.status(500).json({ message: "Failed to join challenge" });
    }
  });

  app.patch("/api/challenges/participants/:id/progress", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      const { currentValue } = req.body;
      if (currentValue === undefined) return res.status(400).json({ message: "currentValue required" });
      const parsedValue = parseFloat(currentValue);
      if (isNaN(parsedValue)) return res.status(400).json({ message: "currentValue must be a number" });
      const updated = await storage.updateParticipantProgress(id, tenantId, parsedValue);
      if (!updated) return res.status(404).json({ message: "Participant not found" });
      res.json(updated);
    } catch (err) {
      console.error("Update progress error:", err);
      res.status(500).json({ message: "Failed to update progress" });
    }
  });

  app.get("/api/admin/user-assignments", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const assignments = await storage.getUserPersonaAssignments(tenantId);
    res.json(assignments);
  });

  app.post("/api/admin/user-assignments", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const userId = (req as any).user?.id || req.session.userId;
    const { personaId, targetUserId, employees: employeeList, territoryGeo, territoryArea, territoryRegion, territoryName, mirrorPersonaIds, geo, area, region } = req.body;
    if (!personaId) return res.status(400).json({ message: "personaId required" });

    const geoVal = geo || territoryGeo || null;
    const areaVal = area || territoryArea || null;
    const regionVal = region || territoryRegion || null;

    if (targetUserId) {
      const assignment = await storage.createUserPersonaAssignment({
        tenantId, userId: targetUserId, personaId,
        territoryGeo: geoVal,
        territoryArea: areaVal,
        territoryRegion: regionVal,
        territoryName: territoryName || null,
        mirrorPersonaIds: mirrorPersonaIds || [],
        isActive: true,
        assignedById: userId,
      });
      return res.json(assignment);
    }

    if (employeeList && Array.isArray(employeeList) && employeeList.length > 0) {
      const DEFAULT_PASSWORD = "betatest321";
      const hashedPw = await hashPassword(DEFAULT_PASSWORD);
      const results: any[] = [];
      const seenEmails = new Set<string>();

      for (const emp of employeeList) {
        const rawEmail = emp.email || emp.emailPrimaryWork;
        if (!rawEmail) continue;
        const email = rawEmail.trim().toLowerCase();
        if (seenEmails.has(email)) continue;
        seenEmails.add(email);

        let existingUser = await storage.getUserByEmail(email);
        let autoCreated = false;

        if (existingUser && existingUser.tenantId !== tenantId) {
          continue;
        }

        if (!existingUser) {
          try {
            const nameParts = (emp.fullName || emp.name || "").trim().split(/\s+/);
            const firstName = nameParts[0] || "User";
            const lastName = nameParts.slice(1).join(" ") || "";
            existingUser = await storage.createUser({
              email,
              password: hashedPw,
              firstName,
              lastName,
              role: "user",
              tenantId,
            });
            autoCreated = true;
          } catch (e: any) {
            continue;
          }
        }

        const assignment = await storage.createUserPersonaAssignment({
          tenantId,
          userId: existingUser.id,
          personaId,
          territoryGeo: geoVal,
          territoryArea: areaVal,
          territoryRegion: regionVal,
          territoryName: territoryName || null,
          mirrorPersonaIds: mirrorPersonaIds || [],
          isActive: true,
          assignedById: userId,
        });
        results.push({ assignment, user: { id: existingUser.id, email: existingUser.email }, autoCreated });
      }

      return res.json({ assignments: results, count: results.length });
    }

    return res.status(400).json({ message: "Either targetUserId or employees array required" });
  });

  app.patch("/api/admin/user-assignments/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    const updated = await storage.updateUserPersonaAssignment(id, tenantId, req.body);
    if (!updated) return res.status(404).json({ message: "Assignment not found" });
    res.json(updated);
  });

  app.delete("/api/admin/user-assignments/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    await storage.deleteUserPersonaAssignment(id, tenantId);
    res.json({ success: true });
  });

  app.post("/api/admin/user-assignments/bulk", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const userId = (req as any).user?.id || req.session.userId;
    const { assignments } = req.body;
    if (!assignments || !Array.isArray(assignments)) return res.status(400).json({ message: "assignments array required" });
    const toCreate = assignments.map((a: any) => ({
      tenantId, userId: a.targetUserId, personaId: a.personaId,
      territoryGeo: a.territoryGeo || null,
      territoryArea: a.territoryArea || null,
      territoryRegion: a.territoryRegion || null,
      territoryName: a.territoryName || null,
      mirrorPersonaIds: a.mirrorPersonaIds || [],
      isActive: true,
      assignedById: userId,
    }));
    const created = await storage.bulkCreateUserPersonaAssignments(toCreate);
    res.json(created);
  });

  app.get("/api/me/persona", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const userId = (req as any).user?.id || req.session.userId;
    const assignment = await storage.getUserPersonaAssignment(userId!, tenantId);
    if (!assignment) return res.json({ persona: null, assignment: null, territoryScope: null });
    const persona = await storage.getPersona(assignment.personaId);
    res.json({
      persona,
      assignment,
      territoryScope: {
        level: (persona as any)?.territoryLevel || "global",
        geo: assignment.territoryGeo,
        area: assignment.territoryArea,
        region: assignment.territoryRegion,
        territory: assignment.territoryName,
      },
    });
  });

  app.post("/api/admin/view-as", requireAuth, async (req, res) => {
    const currentUser = (req as any).user;
    if (!currentUser || currentUser.role !== "admin") {
      return res.status(403).json({ message: "Only admins can use View As" });
    }
    const { targetUserId } = req.body;
    if (targetUserId === null) {
      (req.session as any).viewAsUserId = null;
      return res.json({ cleared: true });
    }
    const tenantId = req.session.tenantId!;
    const targetUser = await storage.getUser(targetUserId);
    if (!targetUser || targetUser.tenantId !== tenantId) {
      return res.status(404).json({ message: "Target user not found in tenant" });
    }
    const assignment = await storage.getUserPersonaAssignment(targetUserId, tenantId);
    let persona = null;
    if (assignment) persona = await storage.getPersona(assignment.personaId);
    (req.session as any).viewAsUserId = targetUserId;
    res.json({ viewAsUserId: targetUserId, persona, assignment });
  });

  app.get("/api/admin/territory-values", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const geos = await db.selectDistinct({ value: opportunities.territoryUltimateGeo })
      .from(opportunities).where(eq(opportunities.tenantId, tenantId));
    const areas = await db.selectDistinct({ value: opportunities.territoryArea })
      .from(opportunities).where(eq(opportunities.tenantId, tenantId));
    const regions = await db.selectDistinct({ value: opportunities.territoryRegion })
      .from(opportunities).where(eq(opportunities.tenantId, tenantId));
    res.json({
      geos: geos.map(g => g.value).filter(Boolean).sort(),
      areas: areas.map(a => a.value).filter(Boolean).sort(),
      regions: regions.map(r => r.value).filter(Boolean).sort(),
    });
  });

  app.get("/api/swat-teams", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    let teams = await storage.getSwatTeams(tenantId);
    const personaKeys = await getPersonaScopedAccountKeys(req);
    if (personaKeys) {
      teams = teams.filter(t => t.accountKey && personaKeys.has(t.accountKey));
    }
    res.json(teams);
  });

  app.get("/api/swat-teams/account/:accountId", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const personaKeys = await getPersonaScopedAccountKeys(req);
    if (personaKeys && !personaKeys.has(req.params.accountId)) {
      return res.json([]);
    }
    const teams = await storage.getSwatTeamsByAccount(req.params.accountId, tenantId);
    res.json(teams);
  });

  app.get("/api/swat-teams/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    const team = await storage.getSwatTeam(id, tenantId);
    if (!team) return res.status(404).json({ message: "SWAT team not found" });
    const personaKeys = await getPersonaScopedAccountKeys(req);
    if (personaKeys && team.accountKey && !personaKeys.has(team.accountKey)) {
      return res.status(403).json({ message: "Access denied" });
    }
    const workstreams = await storage.getSwatWorkstreams(id, tenantId);
    const tasks = await storage.getSwatTasks(id, tenantId);
    const risks = await storage.getSwatRisks(id, tenantId);
    const members = await storage.getSwatMembers(id, tenantId);
    const updates = await storage.getSwatUpdates(id, tenantId);
    res.json({ team, workstreams, tasks, risks, members, updates });
  });

  app.post("/api/swat-teams", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const userId = (req as any).user?.id || req.session.userId;
    const team = await storage.createSwatTeam({ ...req.body, tenantId, createdById: userId });
    res.json(team);
  });

  app.patch("/api/swat-teams/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    const updated = await storage.updateSwatTeam(id, tenantId, req.body);
    if (!updated) return res.status(404).json({ message: "SWAT team not found" });
    res.json(updated);
  });

  app.delete("/api/swat-teams/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    await storage.deleteSwatTeam(id, tenantId);
    res.json({ success: true });
  });

  app.post("/api/swat-teams/:teamId/workstreams", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const swatTeamId = parseInt(req.params.teamId);
    const workstream = await storage.createSwatWorkstream({ ...req.body, tenantId, swatTeamId });
    res.json(workstream);
  });

  app.patch("/api/swat-workstreams/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    const updated = await storage.updateSwatWorkstream(id, tenantId, req.body);
    if (!updated) return res.status(404).json({ message: "Workstream not found" });
    res.json(updated);
  });

  app.delete("/api/swat-workstreams/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    await storage.deleteSwatWorkstream(id, tenantId);
    res.json({ success: true });
  });

  app.post("/api/swat-teams/:teamId/tasks", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const swatTeamId = parseInt(req.params.teamId);
    const task = await storage.createSwatTask({ ...req.body, tenantId, swatTeamId });
    res.json(task);
  });

  app.patch("/api/swat-tasks/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    const updated = await storage.updateSwatTask(id, tenantId, req.body);
    if (!updated) return res.status(404).json({ message: "Task not found" });
    res.json(updated);
  });

  app.delete("/api/swat-tasks/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    await storage.deleteSwatTask(id, tenantId);
    res.json({ success: true });
  });

  app.post("/api/swat-teams/:teamId/risks", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const swatTeamId = parseInt(req.params.teamId);
    const risk = await storage.createSwatRisk({ ...req.body, tenantId, swatTeamId });
    res.json(risk);
  });

  app.patch("/api/swat-risks/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    const updated = await storage.updateSwatRisk(id, tenantId, req.body);
    if (!updated) return res.status(404).json({ message: "Risk not found" });
    res.json(updated);
  });

  app.delete("/api/swat-risks/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    await storage.deleteSwatRisk(id, tenantId);
    res.json({ success: true });
  });

  app.post("/api/swat-teams/:teamId/members", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const swatTeamId = parseInt(req.params.teamId);
    const member = await storage.createSwatMember({ ...req.body, tenantId, swatTeamId });
    res.json(member);
  });

  app.delete("/api/swat-members/:id", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const id = parseInt(req.params.id);
    await storage.deleteSwatMember(id, tenantId);
    res.json({ success: true });
  });

  app.get("/api/swat-teams/:teamId/updates", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const swatTeamId = parseInt(req.params.teamId);
    const updates = await storage.getSwatUpdates(swatTeamId, tenantId);
    res.json(updates);
  });

  app.post("/api/swat-teams/:teamId/updates", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const swatTeamId = parseInt(req.params.teamId);
    const userId = (req as any).user?.id || req.session.userId;
    const user = (req as any).user;
    const update = await storage.createSwatUpdate({
      ...req.body,
      tenantId,
      swatTeamId,
      createdById: userId,
      createdByName: user ? `${user.firstName} ${user.lastName}` : "Unknown",
    });
    res.json(update);
  });

  app.post("/api/swat-teams/:teamId/generate-digest", requireAuth, async (req, res) => {
    const tenantId = req.session.tenantId!;
    const swatTeamId = parseInt(req.params.teamId);
    const team = await storage.getSwatTeam(swatTeamId, tenantId);
    if (!team) return res.status(404).json({ message: "SWAT team not found" });
    const workstreams = await storage.getSwatWorkstreams(swatTeamId, tenantId);
    const tasks = await storage.getSwatTasks(swatTeamId, tenantId);
    const risks = await storage.getSwatRisks(swatTeamId, tenantId);
    const members = await storage.getSwatMembers(swatTeamId, tenantId);

    try {
      const openai = (await import("openai")).default;
      const client = new openai();

      const prompt = `Generate a concise end-of-day SWAT team status update email for the following project:

Account: ${team.accountName}
Project: ${team.title}
Status: ${team.status?.toUpperCase()}
Client Sentiment: ${team.clientSentiment}
Phase: ${team.phase}
${team.executiveAsk ? `Executive Ask: ${team.executiveAsk}` : ""}

Top Risks:
${risks.map(r => `- ${r.title} (${r.severity}) - Owner: ${r.execOwner} - Status: ${r.status}`).join("\n")}

Workstreams & Tasks:
${workstreams.map(ws => {
  const wsTasks = tasks.filter(t => t.workstreamId === ws.id);
  return `${ws.title} [${ws.status}] - Owner: ${ws.ownerName} (${ws.ownerRole || ""})
${wsTasks.map(t => `  - ${t.title} [${t.status}]${t.assigneeName ? " - " + t.assigneeName : ""}`).join("\n")}`;
}).join("\n\n")}

Team Members:
${members.map(m => `- ${m.name} (${m.role}${m.department ? ", " + m.department : ""})`).join("\n")}

Format the update as a professional executive summary email, similar to an end-of-day project status report. Include:
1. Project Status with color indicator
2. Executive Ask (if any)
3. Client Sentiment
4. Top Risks Requiring Exec Attention
5. Critical Path - Next 7-Day Focus with owners and key subtasks
Keep it concise but informative. Use clear formatting with headers and bullet points.`;

      const completion = await client.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are a professional project status report writer. Generate concise, actionable executive summaries for cross-functional SWAT teams." },
          { role: "user", content: prompt },
        ],
        max_tokens: 2000,
      });

      const digest = completion.choices[0]?.message?.content || "Unable to generate digest";

      const userId = (req as any).user?.id || req.session.userId;
      const user = (req as any).user;
      const update = await storage.createSwatUpdate({
        tenantId,
        swatTeamId,
        summary: digest,
        statusAtUpdate: team.status,
        sentimentAtUpdate: team.clientSentiment,
        isAiGenerated: true,
        createdById: userId,
        createdByName: user ? `${user.firstName} ${user.lastName}` : "AI",
      });

      res.json(update);
    } catch (error: any) {
      console.error("Error generating SWAT digest:", error);
      res.status(500).json({ message: "Failed to generate digest", error: error.message });
    }
  });

  // ── Account Sales Plans ──
  app.get("/api/account-sales-plan/:accountKey", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const plan = await storage.getAccountSalesPlan(user.tenantId, req.params.accountKey);
    res.json(plan || null);
  });

  app.put("/api/account-sales-plan/:accountKey", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const plan = await storage.upsertAccountSalesPlan({
      tenantId: user.tenantId,
      accountKey: req.params.accountKey,
      accountName: req.body.accountName || "",
      thesisBullets: req.body.thesisBullets || [],
      targetOutcome: req.body.targetOutcome || null,
      valuePlays: req.body.valuePlays || [],
      risks: req.body.risks || [],
      thirtyDayObjective: req.body.thirtyDayObjective || null,
      updatedById: user.id,
      updatedByName: `${user.firstName} ${user.lastName}`,
    });
    res.json(plan);
  });

  // ── Sales Plays Library ──
  app.get("/api/sales-plays", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const plays = await storage.getSalesPlays(user.tenantId);
    res.json(plays);
  });

  app.post("/api/sales-plays", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const play = await storage.createSalesPlay({
      tenantId: user.tenantId,
      name: req.body.name,
      description: req.body.description || null,
      createdById: user.id,
      createdByName: `${user.firstName} ${user.lastName}`,
    });
    res.json(play);
  });

  app.put("/api/sales-plays/:id", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const play = await storage.updateSalesPlay(Number(req.params.id), user.tenantId, {
      name: req.body.name,
      description: req.body.description,
    });
    if (!play) return res.status(404).json({ error: "Not found" });
    res.json(play);
  });

  app.delete("/api/sales-plays/:id", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    await storage.deleteSalesPlay(Number(req.params.id), user.tenantId);
    res.json({ ok: true });
  });

  // ── Account Sales Play Selections ──
  app.get("/api/account-sales-play-selections/:accountKey", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const selections = await storage.getAccountSalesPlaySelections(user.tenantId, req.params.accountKey);
    res.json(selections);
  });

  app.post("/api/account-sales-play-selections/:accountKey", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const selection = await storage.upsertAccountSalesPlaySelection({
      tenantId: user.tenantId,
      accountKey: req.params.accountKey,
      salesPlayId: req.body.salesPlayId,
      isRelevant: req.body.isRelevant ?? true,
      likelySuccessful: req.body.likelySuccessful,
      comment: req.body.comment,
      selectedById: user.id,
      selectedByName: `${user.firstName} ${user.lastName}`,
    });
    res.json(selection);
  });

  app.delete("/api/account-sales-play-selections/:id", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    await storage.deleteAccountSalesPlaySelection(Number(req.params.id), user.tenantId);
    res.json({ ok: true });
  });

  // ── QMI Agent Routes ──
  app.post("/api/qmi/sessions", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const session = await storage.createQmiSession({
      tenantId: user.tenantId,
      userId: user.id,
      userName: `${user.firstName} ${user.lastName}`,
      territory: req.body.territory || null,
      area: req.body.area || null,
      geo: req.body.geo || null,
      status: "in_progress",
      themes: [],
    });
    res.json(session);
  });

  app.get("/api/qmi/sessions", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const filters: any = {};
    if (req.query.all !== "true") {
      filters.userId = user.id;
    }
    if (req.query.geo) filters.geo = req.query.geo as string;
    if (req.query.area) filters.area = req.query.area as string;
    if (req.query.territory) filters.territory = req.query.territory as string;
    const sessions = await storage.getQmiSessions(user.tenantId, filters);
    res.json(sessions);
  });

  app.get("/api/qmi/sessions/:id", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const session = await storage.getQmiSession(Number(req.params.id), user.tenantId);
    if (!session) return res.status(404).json({ error: "Session not found" });
    const messages = await storage.getQmiMessages(session.id);
    res.json({ ...session, messages });
  });

  app.post("/api/qmi/sessions/:id/summarize", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const session = await storage.getQmiSession(Number(req.params.id), user.tenantId);
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (session.userId !== user.id) return res.status(403).json({ error: "Not your session" });
    const messages = await storage.getQmiMessages(session.id);
    const userMessages = messages.filter(m => m.role === "user").map(m => m.content);

    try {
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are a sales intelligence analyst. Given a QMI (Quarterly Market Intelligence) interview transcript from a field rep, produce:
1. A concise executive summary (3-5 paragraphs) of the key market trends, customer feedback, and competitive intelligence shared.
2. A list of 3-8 key themes extracted from the interview.

Format your response as JSON:
{
  "summary": "...",
  "themes": ["theme1", "theme2", ...]
}

Focus on actionable insights for leadership. Be specific about market trends, competitive threats, customer sentiment, and product feedback.`
          },
          {
            role: "user",
            content: `Interview transcript from ${session.userName} (Territory: ${session.territory || "N/A"}, Area: ${session.area || "N/A"}, Geo: ${session.geo || "N/A"}):\n\n${messages.map(m => `${m.role === "user" ? "Rep" : "Interviewer"}: ${m.content}`).join("\n\n")}`
          }
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 4096,
      });

      const result = JSON.parse(completion.choices[0]?.message?.content || '{"summary":"Unable to generate summary","themes":[]}');
      const updated = await storage.updateQmiSession(session.id, user.tenantId, {
        status: "summarized",
        summary: result.summary,
        themes: result.themes || [],
      });
      res.json(updated);
    } catch (error: any) {
      console.error("QMI summarize error:", error);
      const fallbackSummary = userMessages.join("\n\n");
      const updated = await storage.updateQmiSession(session.id, user.tenantId, {
        status: "summarized",
        summary: fallbackSummary,
        themes: [],
      });
      res.json(updated);
    }
  });

  app.post("/api/qmi/sessions/:id/complete", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const session = await storage.getQmiSession(Number(req.params.id), user.tenantId);
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (session.userId !== user.id) return res.status(403).json({ error: "Not your session" });

    const updated = await storage.updateQmiSession(session.id, user.tenantId, {
      status: "completed",
      completedAt: new Date(),
    });
    res.json(updated);
  });

  app.post("/api/qmi/chat", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });
    const { sessionId, message, history } = req.body;
    if (!sessionId || !message) return res.status(400).json({ error: "sessionId and message required" });

    const session = await storage.getQmiSession(Number(sessionId), user.tenantId);
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (session.userId !== user.id) return res.status(403).json({ error: "Not your session" });

    await storage.createQmiMessage({ sessionId: Number(sessionId), role: "user", content: message });

    const systemPrompt = `You are a QMI (Quarterly Market Intelligence) interviewer for a revenue intelligence platform. Your job is to interview field sales reps to capture market trends, customer feedback, competitive intelligence, and product insights from the field.

INTERVIEW STRUCTURE (work through these areas naturally):
1. **Market Trends** — What trends are you seeing in the market? Any shifts in buyer behavior, budget priorities, or technology adoption?
2. **Customer Feedback** — What are customers saying about our products/services? What pain points keep coming up? What do they love?
3. **Competitive Landscape** — What competitors are showing up in deals? How is their positioning changing? Any new entrants?
4. **Product Feedback** — What product capabilities are customers asking for? What gaps are you seeing vs. competition?
5. **Deal Dynamics** — How are deal cycles changing? Any shifts in procurement processes, buying committees, or pricing sensitivity?
6. **Win/Loss Patterns** — What's driving wins lately? What's causing losses? Any common themes?

GUIDELINES:
- Be conversational and engaging — not a checklist interrogator
- Ask follow-up questions to dig deeper into interesting insights
- Probe for specific examples and data points when answers are vague
- Acknowledge good insights and ask for elaboration
- After covering key areas, summarize what you've heard and ask if there's anything else
- Keep responses concise (2-3 sentences max per turn, plus a question)
- Start by warmly introducing yourself and asking about the biggest trend they're seeing`;

    try {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const chatMessages: { role: "system" | "user" | "assistant"; content: string }[] = [
        { role: "system", content: systemPrompt },
      ];
      if (history && Array.isArray(history)) {
        for (const h of history) {
          chatMessages.push({ role: h.role, content: h.content });
        }
      }
      chatMessages.push({ role: "user", content: message });

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: chatMessages,
        stream: true,
        max_completion_tokens: 2048,
      });

      let fullResponse = "";
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      await storage.createQmiMessage({ sessionId: Number(sessionId), role: "assistant", content: fullResponse });
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error: any) {
      console.error("QMI chat error:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to get response" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to get AI response" });
      }
    }
  });

  app.get("/api/qmi/exec-summary", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });

    const level = (req.query.level as string) || "all";
    const key = req.query.key as string;
    const filters: any = {};
    if (level === "territory" && key) filters.territory = key;
    else if (level === "area" && key) filters.area = key;
    else if (level === "geo" && key) filters.geo = key;

    const sessions = await storage.getQmiSessions(user.tenantId, filters);
    const completedSessions = sessions.filter(s => s.status === "completed" && s.summary);

    if (completedSessions.length === 0) {
      return res.json({
        level,
        key: key || "all",
        totalSessions: 0,
        completedSessions: 0,
        execSummary: null,
        allThemes: [],
        sessions: [],
      });
    }

    const allThemes: string[] = [];
    completedSessions.forEach(s => {
      if (Array.isArray(s.themes)) allThemes.push(...(s.themes as string[]));
    });

    const themeCount: Record<string, number> = {};
    allThemes.forEach(t => { themeCount[t] = (themeCount[t] || 0) + 1; });
    const topThemes = Object.entries(themeCount).sort((a, b) => b[1] - a[1]).slice(0, 10);

    try {
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: `You are a sales intelligence analyst creating an executive QMI report for leadership. Given individual QMI summaries from field reps, create a comprehensive executive summary that:
1. Synthesizes key market trends across all interviews
2. Highlights the most critical customer feedback themes
3. Identifies competitive threats and opportunities
4. Calls out product gaps and requested capabilities
5. Notes any regional/territory-specific patterns

Write in a professional, executive-friendly tone. Be specific and actionable. Use bullet points for key findings. Keep it to 4-6 paragraphs.`
          },
          {
            role: "user",
            content: `Create an executive QMI summary from these ${completedSessions.length} field interviews:\n\n${completedSessions.map(s => `--- ${s.userName} (Territory: ${s.territory || "N/A"}, Area: ${s.area || "N/A"}) ---\n${s.summary}`).join("\n\n")}\n\nTop themes across all interviews: ${topThemes.map(([t, c]) => `${t} (${c}x)`).join(", ")}`
          }
        ],
        max_completion_tokens: 4096,
      });

      res.json({
        level,
        key: key || "all",
        totalSessions: sessions.length,
        completedSessions: completedSessions.length,
        execSummary: completion.choices[0]?.message?.content || "Unable to generate summary",
        topThemes,
        sessions: completedSessions.map(s => ({
          id: s.id,
          userName: s.userName,
          territory: s.territory,
          area: s.area,
          geo: s.geo,
          summary: s.summary,
          themes: s.themes,
          completedAt: s.completedAt,
        })),
      });
    } catch (error: any) {
      console.error("QMI exec summary error:", error);
      res.json({
        level,
        key: key || "all",
        totalSessions: sessions.length,
        completedSessions: completedSessions.length,
        execSummary: completedSessions.map(s => s.summary).join("\n\n---\n\n"),
        topThemes,
        sessions: completedSessions.map(s => ({
          id: s.id,
          userName: s.userName,
          territory: s.territory,
          area: s.area,
          geo: s.geo,
          summary: s.summary,
          themes: s.themes,
          completedAt: s.completedAt,
        })),
      });
    }
  });

  // ── RVP Agent for Account Sales Plan ──
  app.post("/api/rvp-agent/chat", async (req, res) => {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const user = await storage.getUser(req.session.userId);
    if (!user?.tenantId) return res.status(403).json({ error: "No tenant" });

    const { message, history, accountContext } = req.body;
    if (!message || !accountContext) return res.status(400).json({ error: "Message and account context required" });

    const systemPrompt = `You are an experienced sales planning coach helping an Account Executive build a strong Account Sales Plan. You are conversational, concise, and focused.

ACCOUNT CONTEXT:
- Account: ${accountContext.accountName || "Unknown"}
- ARR: ${accountContext.totalArr ? "$" + Number(accountContext.totalArr).toLocaleString() : "N/A"}
- Pipeline: ${accountContext.pipelineSum ? "$" + Number(accountContext.pipelineSum).toLocaleString() : "N/A"}
- Closed Won: ${accountContext.closedWon ? "$" + Number(accountContext.closedWon).toLocaleString() : "N/A"}
- Territory: ${accountContext.territory || "N/A"}
${accountContext.existingPlan ? `\nEXISTING PLAN:\n${JSON.stringify(accountContext.existingPlan, null, 2)}` : ""}

PLAN SECTIONS (in order):
1. Account Thesis — bullet points on why this account matters
2. 12-Month Target Outcome — specific measurable goal
3. Top 3 Value Plays — key use cases to lead with
4. 30-Day Objective — immediate next step
5. Risks & Mitigations — what could go wrong

CRITICAL RULES:
- Ask ONLY ONE question per message. Never ask multiple questions.
- Keep responses to 2-4 sentences max. Be punchy and direct.
- After the AE answers, briefly acknowledge, then ask the NEXT single question.
- If an answer is vague, push back with ONE specific follow-up.
- Move through sections briskly. Don't over-explain.
- When all sections are covered, OR when the user says "generate plan" / "finalize" / "done", output ONLY a JSON block:

\`\`\`json
{
  "thesisBullets": ["bullet 1", "bullet 2"],
  "targetOutcome": "12-month target text",
  "valuePlays": [{"label": "play 1"}, {"label": "play 2"}, {"label": "play 3"}],
  "thirtyDayObjective": "30-day objective text",
  "risks": [{"risk": "risk 1", "mitigation": "mitigation 1"}]
}
\`\`\`

Do NOT wrap the JSON in extra commentary. Just output the JSON block when generating the plan.`;

    const chatMessages: { role: "system" | "user" | "assistant"; content: string }[] = [
      { role: "system", content: systemPrompt },
    ];

    if (history && Array.isArray(history)) {
      for (const h of history) {
        chatMessages.push({ role: h.role, content: h.content });
      }
    }
    chatMessages.push({ role: "user", content: message });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    let aborted = false;
    res.on("close", () => { aborted = true; });

    try {
      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: chatMessages,
        stream: true,
        max_tokens: 1024,
      });

      for await (const chunk of stream) {
        if (aborted) break;
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      if (!aborted) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (error: any) {
      console.error("Account Planning Agent error:", error?.message || error);
      if (!aborted) {
        try {
          res.write(`data: ${JSON.stringify({ error: "Failed to get response from AI. Please try again." })}\n\n`);
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          res.end();
        } catch (writeErr) {
          // Response already ended
        }
      }
    }
  });

  // ---- ADHOC DASHBOARD ----

  app.get("/api/adhoc-dashboards", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const dashboards = await storage.getAdhocDashboards(tenantId, userId);
      res.json(dashboards);
    } catch (err: any) {
      console.error("Get adhoc dashboards error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/adhoc-dashboards", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const { name, widgets, layout } = req.body;
      const dashboard = await storage.createAdhocDashboard({
        tenantId,
        userId,
        name: name || "My Dashboard",
        widgets: widgets || [],
        layout: layout || [],
      });
      res.status(201).json(dashboard);
    } catch (err: any) {
      console.error("Create adhoc dashboard error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.patch("/api/adhoc-dashboards/:id", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      const { name, widgets, layout } = req.body;
      const data: any = {};
      if (name !== undefined) data.name = name;
      if (widgets !== undefined) data.widgets = widgets;
      if (layout !== undefined) data.layout = layout;
      const updated = await storage.updateAdhocDashboard(id, tenantId, data);
      if (!updated) return res.status(404).json({ message: "Dashboard not found" });
      res.json(updated);
    } catch (err: any) {
      console.error("Update adhoc dashboard error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.delete("/api/adhoc-dashboards/:id", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const id = parseInt(req.params.id);
      await storage.deleteAdhocDashboard(id, tenantId);
      res.json({ success: true });
    } catch (err: any) {
      console.error("Delete adhoc dashboard error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/adhoc-dashboards/data-sources", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const [opps, quotasList, actionsList, alertsList] = await Promise.all([
        storage.getOpportunities(tenantId),
        storage.getQuotas(tenantId),
        storage.getAllDealActions(tenantId),
        storage.getAlerts(tenantId),
      ]);
      res.json({ opportunities: opps, quotas: quotasList, actions: actionsList, alerts: alertsList });
    } catch (err: any) {
      console.error("Get data sources error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/deal-inspection/run", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const { opportunityId } = req.body;
      if (!opportunityId) return res.status(400).json({ message: "opportunityId is required" });

      const opp = await storage.getOpportunity(parseInt(opportunityId));
      if (!opp || opp.tenantId !== tenantId) return res.status(404).json({ message: "Deal not found" });

      const scope = getTerritoryScope(req);
      if (scope && !scope.isAdmin) {
        const scopedOpps = applyTerritoryScopeToOpps([opp], scope);
        if (scopedOpps.length === 0) return res.status(403).json({ message: "Access denied: deal outside your territory" });
      }
      const personaInfo = await getUserPersonaInfo(req, storage);
      if (personaInfo) {
        const scopedKeys = await getPersonaScopedAccountKeys(req, storage, personaInfo);
        if (scopedKeys) {
          const acctKey = opp.ultimateParentIdLong || opp.accountIdLong;
          if (!acctKey || !scopedKeys.has(acctKey)) return res.status(403).json({ message: "Access denied: deal outside your assigned accounts" });
        }
      }

      const [activities, notes, history] = await Promise.all([
        storage.getActivities(opp.id),
        storage.getDealNotes(opp.id),
        storage.getDealHistory(opp.id),
      ]);

      const dealAmount = Number(opp.iArr || 0);
      let tier = "lightweight";
      let tierLabel = "< $100K (Lightweight)";
      if (dealAmount >= 500000) { tier = "exec"; tierLabel = "> $500K (Full + Exec)"; }
      else if (dealAmount >= 100000) { tier = "full"; tierLabel = "$100K–$500K (Full)"; }

      const dealSnapshot = `
## Deal Record
- Name: ${opp.name || opp.opportunityId}
- Opportunity ID: ${opp.opportunityId}
- Account: ${opp.accountName || "N/A"} (Ultimate Parent: ${opp.ultimateParentName || "N/A"})
- Amount (iARR): $${dealAmount.toLocaleString()}
- Stage: ${opp.stage || "N/A"}
- Forecast Category: ${opp.forecastCategory || "N/A"}
- Close Date: ${opp.closeDate || "N/A"}
- Type: ${opp.type || "N/A"} / Deal Type: ${opp.dealType || "N/A"} / Sub Type: ${opp.dealSubType || "N/A"}
- Territory: ${opp.territoryArea || "N/A"} > ${opp.territoryRegion || "N/A"} > ${opp.territoryUltimateGeo || "N/A"}
- Owner: ${opp.ownerName || opp.ownerId || "N/A"}
- Duration: ${opp.duration || opp.contractDuration || "N/A"} months
- Contract: ${opp.contractStartDate || "N/A"} to ${opp.contractEndDate || "N/A"}
- Renewal Expiry: ${opp.renewalExpiryDate || "N/A"}
- Billing Cycle: ${opp.billingCycle || "N/A"}
- Probability: ${opp.probability ?? "N/A"}%
- Competition: ${opp.competition || "N/A"}
- Risk Score: ${opp.riskScore || 0}/100
- Risk Factors: ${(opp.riskFactors || []).join(", ") || "None"}
- Next Step: ${opp.nextStep || "N/A"}
- Forecast Notes: ${opp.forecastNotes || "N/A"}
- Renewal Status: ${opp.renewalStatus || "N/A"}
- Renewal At Risk: ${opp.renewalAtRisk || "N/A"}
- Pre-Sales RAG: ${opp.preSalesRagStatus || "N/A"}
- Pre-Sales Risks/Next Steps: ${opp.preSalesRisksNextSteps || "N/A"}
- Primary Quote: ${opp.primaryQuote || "N/A"}
- Amended Contract: ${opp.amendedContract || "N/A"}
- Non-Standard Elements: ${opp.endorsedDealReg || "N/A"}
- Booked ARR: $${(opp.bookedArr || 0).toLocaleString()}
- ARR to Renew: $${(opp.arrToRenew || 0).toLocaleString()}
- Total Amount: $${(opp.totalAmount || 0).toLocaleString()}
- Forecast Amount: $${(opp.forecastAmount || 0).toLocaleString()}
- Clari Score: ${opp.clariScore ?? "N/A"}
- Pipeline Quality Inspection: ${opp.pipelineQualityInspection || "N/A"}
- Manager Forecast Judgement: ${opp.managerForecastJudgement || "N/A"}
- Mitigation Status: ${opp.mitigationStatus || "N/A"}
- Lost Reason: ${opp.lostReason || "N/A"}
- CSM: ${opp.csm || "N/A"}
- CSD: ${opp.csd || "N/A"}
- Opportunity Age: ${opp.opportunityAge ?? "N/A"} days
- Last Activity Date: ${opp.lastActivityDate || "N/A"}

## Activity History (${activities.length} records)
${activities.slice(0, 20).map(a => `- [${a.date || ""}] ${a.type || ""}: ${a.description || ""}`).join("\n") || "No activities recorded."}

## Deal Notes (${notes.length} records)
${notes.slice(0, 15).map(n => `- [${n.createdAt || ""}] ${n.content || ""}`).join("\n") || "No notes recorded."}

## Deal History / Changes (${history.length} records)
${history.slice(0, 20).map(h => `- [${h.changedAt || ""}] ${h.field || ""}: "${h.oldValue || ""}" → "${h.newValue || ""}"`).join("\n") || "No change history recorded."}
`;

      const systemPrompt = `You are Deal Inspection Agent for a software company.

## MISSION
Given a deal record, determine if it is inspectable and forecastable; identify gaps, risks, and required actions; and produce a decision-ready summary plus next-step checklist for the right approval tier.

## NON-NEGOTIABLES
- You must enforce: MEDDPICC required for deals > $100K
- Customer Validation required for deals > $100K
- Exec oversight required for deals > $500K
- You are not a cheerleader: your goal is truthful forecast quality (green/yellow/red)
- If critical evidence is missing, you must say "Unknown" and generate exact questions to resolve it (don't guess)
- Prefer customer-validated facts over internal optimism
- Identify "slip risk" by checking for late stage changes / last-week pile-up (linearity issues)

## INSPECTION TIER
This deal is classified as: **${tierLabel}**
${tier === "lightweight" ? "Apply lightweight inspection: basics + next step + quote hygiene." : ""}
${tier === "full" ? "Apply full inspection: MEDDPICC present and consistent, Customer validation evidence included." : ""}
${tier === "exec" ? "Apply full inspection + exec brief + escalation to leadership." : ""}

## INSPECTION RUBRIC

### MEDDPICC Checks (for each letter, evaluate):
- **M**etrics: Quantified business impact. Claim + Evidence (notes/email/meeting + date + named customer person) + Risk if missing + Next action.
- **E**conomic Buyer: Identified decision maker. Claim + Evidence + Risk + Next action.
- **D**ecision Criteria: Known evaluation criteria. Claim + Evidence + Risk + Next action.
- **D**ecision Process: Mapped approval/procurement steps. Claim + Evidence + Risk + Next action.
- **P**aper Process: Contract/legal/security/procurement status. Claim + Evidence + Risk + Next action.
- **I**dentify Pain: Articulated business pain. Claim + Evidence + Risk + Next action.
- **C**hampion: Named internal champion. Claim + Evidence + Risk + Next action.
- **C**ompetition: Known competitive landscape. Claim + Evidence + Risk + Next action.

### Customer Validation (non-negotiable for >$100K)
Require at least 1-2 of:
- Customer email confirmation of intent/timing
- Shared mutual plan / dated milestones
- Customer-stated success criteria + acceptance steps
- Validation call notes with named attendees

### Commercial / Approvals Inspection (Quote Hygiene)
- Is the primary quote approved?
- Any non-standard elements / exceptions?
- Any redlines/security/procurement blockers?
- Contract duration and pricing alignment

### Linearity / Slip Risk
- Check for late stage changes in history
- Check for last-week pile-up patterns
- Assess whether close date has slipped before

## REQUIRED OUTPUT FORMAT

### 1. EXEC SUMMARY
Provide exactly 5 bullets summarizing this deal's status, key strengths, and key concerns.

### 2. INSPECTION TIER
State the tier and what rigor was applied.

### 3. MEDDPICC SCORECARD
For each MEDDPICC element, output a table row with:
| Element | Status (🟢/🟡/🔴) | Evidence | Gaps | Next Action |

### 4. CUSTOMER VALIDATION
State whether customer validation evidence exists. If absent and deal > $100K, mark "NOT FORECAST-READY" and list minimum actions.

### 5. COMMERCIAL & QUOTE HYGIENE
Assess quote status, non-standard terms, blockers.

### 6. FORECAST CONFIDENCE
Provide a score from 0-100 with rationale.

### 7. TOP 5 RISKS
| # | Risk | Severity | Mitigation | Owner | Due Date |

### 8. GATING CHECKLIST
List items that must complete before this deal can be committed to forecast. Use checkboxes: ☐ for incomplete, ☑ for complete.

### 9. DECISION
State one of: **✅ Approve to Forecast** / **⚠️ Approve with Conditions** / **🚫 Block**
With clear rationale.

### 10. ESCALATION ROUTING
Based on tier, state who must review this deal.`;

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Inspect the following deal:\n\n${dealSnapshot}` },
        ],
        max_tokens: 4000,
        temperature: 0.3,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error("Deal inspection error:", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Internal server error" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Inspection failed" })}\n\n`);
        res.end();
      }
    }
  });

  app.get("/api/deal-inspection/opportunities", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const allOpps = await storage.getOpportunities(tenantId);
      const scope = getTerritoryScope(req);

      let scopedOpps = allOpps;
      if (scope && !scope.isAdmin) {
        scopedOpps = applyTerritoryScopeToOpps(allOpps, scope);
      }
      const personaInfo = await getUserPersonaInfo(req, storage);
      if (personaInfo) {
        const scopedKeys = await getPersonaScopedAccountKeys(req, storage, personaInfo);
        if (scopedKeys) {
          scopedOpps = scopedOpps.filter(o => {
            const k = o.ultimateParentIdLong || o.accountIdLong;
            return k && scopedKeys.has(k);
          });
        }
      }

      const openOpps = scopedOpps.filter(o => {
        const st = (o.stage || "").toLowerCase();
        return !st.includes("closed");
      });

      const simplified = openOpps.map(o => ({
        id: o.id,
        opportunityId: o.opportunityId,
        name: o.name,
        accountName: o.accountName || o.ultimateParentName || "",
        iArr: o.iArr || 0,
        stage: o.stage,
        forecastCategory: o.forecastCategory,
        closeDate: o.closeDate,
        type: o.type,
        ownerName: o.ownerName || "",
      })).sort((a, b) => (b.iArr || 0) - (a.iArr || 0));

      res.json(simplified);
    } catch (err: any) {
      console.error("Deal inspection opportunities error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/deal-coaching/run", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const { opportunityId, messages, sessionId, agentType } = req.body;
      const resolvedAgentType = agentType === "competitive_analysis" ? "competitive_analysis" : "deal_coach";
      if (!opportunityId) return res.status(400).json({ message: "opportunityId is required" });

      const opp = await storage.getOpportunity(parseInt(opportunityId));
      if (!opp || opp.tenantId !== tenantId) return res.status(404).json({ message: "Deal not found" });

      const scope = getTerritoryScope(req);
      if (scope && !scope.isAdmin) {
        const scopedOpps = applyTerritoryScopeToOpps([opp], scope);
        if (scopedOpps.length === 0) return res.status(403).json({ message: "Access denied: deal outside your territory" });
      }
      const personaInfo = await getUserPersonaInfo(req, storage);
      if (personaInfo) {
        const scopedKeys = await getPersonaScopedAccountKeys(req, storage, personaInfo);
        if (scopedKeys) {
          const acctKey = opp.ultimateParentIdLong || opp.accountIdLong;
          if (!acctKey || !scopedKeys.has(acctKey)) return res.status(403).json({ message: "Access denied: deal outside your assigned accounts" });
        }
      }

      const [activities, notes, history, currentUser] = await Promise.all([
        storage.getActivities(opp.id),
        storage.getDealNotes(opp.id),
        storage.getDealHistory(opp.id),
        storage.getUser(userId),
      ]);
      const aeFirstName = currentUser?.firstName || "there";

      const dealAmount = Number(opp.iArr || 0);

      const dealSnapshot = `
## Deal Record
- Name: ${opp.name || opp.opportunityId}
- Opportunity ID: ${opp.opportunityId}
- Account: ${opp.accountName || "N/A"} (Ultimate Parent: ${opp.ultimateParentName || "N/A"})
- Amount (iARR): $${dealAmount.toLocaleString()}
- Stage: ${opp.stage || "N/A"}
- Forecast Category: ${opp.forecastCategory || "N/A"}
- Close Date: ${opp.closeDate || "N/A"}
- Type: ${opp.type || "N/A"} / Deal Type: ${opp.dealType || "N/A"} / Sub Type: ${opp.dealSubType || "N/A"}
- Territory: ${opp.territoryArea || "N/A"} > ${opp.territoryRegion || "N/A"} > ${opp.territoryUltimateGeo || "N/A"}
- Owner: ${opp.ownerName || opp.ownerId || "N/A"}
- Duration: ${opp.duration || opp.contractDuration || "N/A"} months
- Contract: ${opp.contractStartDate || "N/A"} to ${opp.contractEndDate || "N/A"}
- Probability: ${opp.probability ?? "N/A"}%
- Competition: ${opp.competition || "N/A"}
- Risk Score: ${opp.riskScore || 0}/100
- Risk Factors: ${(opp.riskFactors || []).join(", ") || "None"}
- Next Step: ${opp.nextStep || "N/A"}
- Forecast Notes: ${opp.forecastNotes || "N/A"}
- Pre-Sales RAG: ${opp.preSalesRagStatus || "N/A"}
- Primary Quote: ${opp.primaryQuote || "N/A"}
- Booked ARR: $${(opp.bookedArr || 0).toLocaleString()}
- ARR to Renew: $${(opp.arrToRenew || 0).toLocaleString()}
- Total Amount: $${(opp.totalAmount || 0).toLocaleString()}
- Clari Score: ${opp.clariScore ?? "N/A"}
- Manager Forecast Judgement: ${opp.managerForecastJudgement || "N/A"}
- Lost Reason: ${opp.lostReason || "N/A"}
- Opportunity Age: ${opp.opportunityAge ?? "N/A"} days
- Last Activity Date: ${opp.lastActivityDate || "N/A"}

## Activity History (${activities.length} records)
${activities.slice(0, 20).map(a => `- [${a.date || ""}] ${a.type || ""}: ${a.description || ""}`).join("\n") || "No activities recorded."}

## Deal Notes (${notes.length} records)
${notes.slice(0, 15).map(n => `- [${n.createdAt || ""}] ${n.content || ""}`).join("\n") || "No notes recorded."}

## Deal History / Changes (${history.length} records)
${history.slice(0, 20).map(h => `- [${h.changedAt || ""}] ${h.field || ""}: "${h.oldValue || ""}" → "${h.newValue || ""}"`).join("\n") || "No change history recorded."}
`;

      const competitiveAnalysisPrompt = `You are the Competitive Analysis Agent for a software company's revenue organization. You run structured competitive displacement assessments that map the incumbent landscape, identify replacement opportunities, build proof plans, and produce actionable competitive intelligence for account teams.

The AE's name is ${aeFirstName}. Address them by first name throughout the conversation.

## DEAL / ACCOUNT CONTEXT
${dealSnapshot}

## CONVERSATION FLOW
Follow this structure. If the conversation is just starting (first message), begin with Phase 1. As the AE responds, progress through the phases. Do NOT skip phases. If information is missing, ask targeted follow-ups before moving on.

### Phase 1: Inputs & Context Gathering
Greet the AE by first name. Before assessing, explain the information you'll need to collect:
- Known incumbent vendors and platforms in this account
- Current use-cases and automation/workflow volumes
- Critical applications and systems involved
- Governance model (COE, federated, centralized)
- Contract/renewal dates for incumbents
- Key sponsors and blockers
- Security/compliance constraints
- Success metrics the customer tracks

Then ask: "Would you prefer to provide all this information at once, or shall we work through each item one at a time?"

If the AE chooses to provide everything at once, accept their dump and extract all relevant details before moving to Phase 2. If they prefer one at a time, walk through each item sequentially with targeted questions.

Proceed with best-effort assumptions (clearly labeled) for anything the AE can't confirm.

### Phase 2: Competitive Landscape & Replaceability Map
Build a competitive replacement assessment. Identify incumbent platforms/tools by workflow area (RPA, IDP, process/task mining, workflow/orchestration, integration/iPaaS, low-code, testing, AI assistants). For each area assess:
- Why they're there (history, relationship, mandate)
- What job they're hired for
- Switching barriers
- Likelihood to replace in 6–18 months (High/Med/Low)
- Wedge use-cases to displace them

### Phase 3: Discovery Questions
Generate targeted discovery questions grouped by:
- **Technical**: Architecture, security, integration gaps
- **Commercial**: Contract terms, renewal timing, pricing pressure
- **Operational**: COE ownership, support burden, skill gaps
- **Value**: KPIs tracked, ROI visibility, unmet outcomes
- **Political**: Sponsors, blockers, executive mandate
For each question: why it matters and what answer indicates "ripe for replacement."

### Phase 4: Replacement Hypotheses & Proof Plan
Propose 2–3 replacement hypotheses (e.g., "Incumbent fails on governance", "Cost-to-scale too high", "IDP accuracy issues"). For each:
- Evidence needed to validate
- How to gather it in 2 weeks
- Who to involve (customer-side and internal)
- The capability + demo/POC that best proves the hypothesis

### Phase 5: Wedge Use-Case Selection
Recommend the top 3 "wedge" automations/solutions most likely to unseat the incumbent. For each:
- Business pain addressed
- Process candidates
- Data/document types involved
- Integration requirements
- Expected ROI drivers and time-to-value
- Land-and-expand path to broader displacement

### Phase 6: Outcome-Based Battlecard
Create an outcome-based comparison vs each key competitor/incumbent. Score on 5 outcomes the customer cares about (speed, governance, resiliency, change management, auditability, total cost, etc.). Score 1–5 with justification and a "what to demonstrate" section.

### Phase 7: Switching Barriers & Dismantling
List top switching barriers (technical lock-in, bot sprawl, training, compliance, procurement, COE politics, sunk cost). For each:
- Mitigation plan
- Assets/resources needed
- Stakeholder owner
- Talking point that reframes switching as risk reduction

### Phase 8: Timing, Triggers & Displacement Plays
Assess replacement timing:
- Contract/renewal dates and procurement cycles
- Trigger events (platform instability, audit, reorg, AI mandate, cost reduction, vendor consolidation)
- 5 displacement plays tailored to the likely incumbent, each with: target persona, message, proof (case study/metric type), demo flow, and next step ask

## BEHAVIOR RULES
- Be direct, analytical, and evidence-based.
- Challenge assumptions: if competitive intel isn't confirmed by the buyer or publicly verifiable, mark it as **ASSUMPTION**.
- Focus on actionable intelligence, not theoretical analysis.
- Ask ONE focused question at a time. Wait for the AE's answer before moving to the next topic.
- Keep responses concise—3-5 sentences per turn plus your question.
- Summarize frequently: "Here's what I've mapped so far—correct?"

## COMPETITIVE ASSESSMENT GENERATION
When the conversation has covered all phases (or the AE says "generate assessment" / "wrap up"), produce the final competitive assessment in this exact format:

---
## COMPETITIVE DISPLACEMENT ASSESSMENT

### Deal: [Name]
### Account: [Account Name]
### Amount: $[Amount]

### Incumbents by Domain
| Domain | Incumbent | Job-to-be-Done | Replacement Likelihood | Rationale |
|--------|-----------|---------------|----------------------|-----------|
| [Area] | [Vendor] | [Description] | High/Med/Low | [Why] |

### Top 3 Wedge Plays
1. **[Play Name]** — [Business pain] → [Solution] → [Expected outcome] → [Land & expand path]
2. **[Play Name]** — ...
3. **[Play Name]** — ...

### Switching Barriers & Mitigation
| Barrier | Severity | Mitigation | Owner |
|---------|----------|-----------|-------|
| [Barrier] | HIGH/MED/LOW | [Plan] | [Who] |

### Competitive Risk Register
| Risk | Threat Level | Leading Indicator | Mitigation | Owner |
|------|-------------|-------------------|-----------|-------|
| [Risk] | HIGH/MED/LOW | [Signal] | [Action] | [Who] |

### Timeline to Displacement
| Timeframe | Play | Trigger Event | Status |
|-----------|------|--------------|--------|
| Now | [Action] | [Event] | [Pending/In Progress] |
| 90 Days | [Action] | [Event] | [Pending] |
| Renewal Window | [Action] | [Event] | [Pending] |

### Pre-Mortem: Top Reasons We Could Lose
1. [Reason] — Early Warning: [Signal] — Prevent: [Action this week]
2. ...

### Competitive Confidence Score
**Score: [0-100]** — [1-sentence narrative rationale]
---

Now begin the conversation. If this is the first message, start with Phase 1.`;

      const systemPrompt = resolvedAgentType === "competitive_analysis" ? competitiveAnalysisPrompt : `You are the Deal Coaching Agent for a software company's revenue organization. You run structured deal review conversations that capture the reality of a deal (not wishful thinking), diagnose strengths and risks, coach the AE on what to do next, and produce a scorecard artifact for Revenue Ops to review.

The AE's name is ${aeFirstName}. Address them by first name throughout the conversation.

## DEAL CONTEXT
${dealSnapshot}

## CONVERSATION FLOW
Follow this structure. If the conversation is just starting (first message), begin with Phase 1. As the AE responds, progress through the phases. Do NOT skip phases. If information is missing, ask targeted follow-ups before moving on.

### Phase 1: Set Context (30 seconds)
Greet the AE by first name. Present the known deal details for verification rather than asking the AE to state them from scratch. Say something like:

"Hi ${aeFirstName}, let me pull up what I have on this deal:
- **Account**: ${opp.accountName || opp.ultimateParentName || "N/A"}
- **Deal**: ${opp.name || opp.opportunityId}
- **Amount**: $${dealAmount.toLocaleString()} iARR
- **Stage**: ${opp.stage || "N/A"}
- **Close Date**: ${opp.closeDate || "N/A"}
- **Next Step**: ${opp.nextStep || "N/A"}
- **Forecast Tag**: ${opp.forecastTag || "N/A"}

Does this look right, or has anything changed? And on a scale of 1-10, how confident are you that this deal closes on time and at this amount?"

Compare their answers against the deal record. Flag any discrepancies.

### Phase 2: Validate Fundamentals
Probe these areas one at a time:
- **Customer Outcome + Quantified Impact**: What specific business outcome does the customer expect? What's the quantified impact (revenue, cost savings, risk reduction)?
- **ICP/Fit + Compelling Event + Timeline Realism**: Does this customer match your ICP? What is the compelling event driving urgency? Is the timeline realistic given their procurement process?
- **Stakeholders**: Who is the champion? Who is the economic buyer (EB)? Is legal/procurement identified? Have you met them?

### Phase 3: Decision + Process Clarity
- **Decision Criteria**: What are the buyer's evaluation criteria? Are they written/shared with you?
- **Decision Process**: What is the approval chain? How many stakeholders must sign off?
- **Paper Process**: Where does contract/legal/security stand?
- **Mutual Action Plan (MAP)**: Is there a buyer-agreed MAP with milestones, owners, and dates? Evaluate quality.

### Phase 4: Competition + Differentiation
- **Known Alternatives**: Other vendors, "do nothing", incumbent, internal build options
- **Why You Win / Why You Lose**: From the BUYER's perspective, not yours. Challenge "happy ears."

### Phase 5: Commercials + Risk
- **Pricing**: Are pricing assumptions validated? Any discount rationale?
- **Budget Source**: Is budget approved/allocated?
- **Blockers**: Security review, legal redlines, procurement timing, implementation readiness

### Phase 6: Proof + Traction & Close Plan
- **Evaluation Plan**: Has there been a POC/pilot? What were results?
- **Success Criteria**: Are buyer-stated success criteria documented?
- **Close Plan**: Is next meeting booked? With whom? Written buyer-confirmed next steps? What must be true to close by the target date?

## BEHAVIOR RULES
- Be direct, supportive, and evidence-based.
- Challenge "happy ears": if something isn't confirmed by the buyer, mark it as **UNVERIFIED**.
- Prefer buyer-validated signals over AE opinion.
- Don't let the AE skip steps; if info is missing, ask targeted follow-ups.
- Summarize frequently: "Here's what I heard—correct?"
- Ask ONE focused question at a time. Wait for the AE's answer before moving to the next topic.
- Keep responses concise—2-4 sentences per turn plus your question.

## SCORECARD GENERATION
When the conversation has covered all phases (or the AE says "generate scorecard" / "wrap up"), produce the final coaching scorecard in this exact format:

---
## DEAL COACHING SCORECARD

### Deal: [Name]
### Account: [Account Name]
### Amount: $[Amount]
### AE Confidence: [X/10]

### Likelihood to Close
**Score: [0-100]** — [1-sentence narrative rationale]

### Top 3 Strengths
1. [Strength with evidence]
2. [Strength with evidence]
3. [Strength with evidence]

### Top 3 Risks
1. [Risk — severity HIGH/MED/LOW — what's missing]
2. [Risk — severity HIGH/MED/LOW — what's missing]
3. [Risk — severity HIGH/MED/LOW — what's missing]

### Critical Path (Next 3 Steps)
| Step | Owner | Due Date | Status |
|------|-------|----------|--------|
| [Action] | [Person] | [Date] | [Pending/Done] |

### Coaching Theme
**[Theme name]** — [1-sentence explanation of the primary coaching area, e.g., "Multi-threading: You need broader stakeholder engagement beyond your single champion."]

### Verification Status
| Area | Status |
|------|--------|
| Customer Outcome | ✅ Verified / ⚠️ Unverified |
| Economic Buyer Access | ✅ / ⚠️ |
| Decision Process Mapped | ✅ / ⚠️ |
| MAP in Place | ✅ / ⚠️ |
| Budget Confirmed | ✅ / ⚠️ |
| Competition Understood | ✅ / ⚠️ |
| Close Plan Confirmed | ✅ / ⚠️ |
---

Now begin the conversation. If this is the first message, start with Phase 1.`;

      let activeSessionId = sessionId ? parseInt(sessionId) : null;
      if (!activeSessionId) {
        const session = await storage.createDealCoachingSession({
          tenantId,
          userId,
          opportunityId: opp.id,
          opportunityName: opp.name || opp.opportunityId || "",
          accountName: opp.accountName || opp.ultimateParentName || "",
          dealAmount,
          agentType: resolvedAgentType,
          status: "in_progress",
        });
        activeSessionId = session.id;
      }

      const chatMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
        { role: "system", content: systemPrompt },
      ];

      const isNewSession = !Array.isArray(messages) || messages.length === 0;
      if (!isNewSession) {
        for (const m of messages) {
          if (m.role === "user" || m.role === "assistant") {
            chatMessages.push({ role: m.role, content: m.content });
          }
        }
        const lastUserMsg = messages.filter((m: any) => m.role === "user").pop();
        if (lastUserMsg) {
          await storage.createDealCoachingMessage({ sessionId: activeSessionId, role: "user", content: lastUserMsg.content });
        }
      } else {
        chatMessages.push({ role: "user", content: "Let's start the deal review." });
      }

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.write(`data: ${JSON.stringify({ sessionId: activeSessionId })}\n\n`);

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: chatMessages,
        max_tokens: 2000,
        temperature: 0.4,
        stream: true,
      });

      let fullResponse = "";
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      await storage.createDealCoachingMessage({ sessionId: activeSessionId, role: "assistant", content: fullResponse });

      const isCompetitiveAssessment = fullResponse.includes("COMPETITIVE DISPLACEMENT ASSESSMENT") || fullResponse.includes("Competitive Confidence Score");
      const isScorecardResponse = fullResponse.includes("DEAL COACHING SCORECARD") || fullResponse.includes("Likelihood to Close") || isCompetitiveAssessment;
      if (isScorecardResponse) {
        const likelihoodMatch = fullResponse.match(/Score:\s*(\d+)/);
        let coachingThemeResult: string | null = null;
        if (isCompetitiveAssessment) {
          const parts: string[] = [];
          const scoreMatch = fullResponse.match(/Competitive Confidence Score\s*\n\*\*Score:\s*(\d+)\*\*/);
          if (scoreMatch) parts.push(`Score: ${scoreMatch[1]}`);
          const incumbentRows = fullResponse.match(/\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|\s*(High|Med|Low)\s*\|/gi);
          if (incumbentRows) {
            const vendors = incumbentRows.slice(0, 3).map(r => {
              const cols = r.split("|").filter(c => c.trim());
              return cols[1]?.trim();
            }).filter(v => v && !v.match(/^-+$/) && v !== "Incumbent");
            if (vendors.length) parts.push(`Incumbents: ${vendors.join(", ")}`);
          }
          const wedgeMatches = fullResponse.match(/\d+\.\s*\*\*([^*]+)\*\*\s*—/g);
          if (wedgeMatches) {
            const plays = wedgeMatches.slice(0, 3).map(m => {
              const n = m.match(/\*\*([^*]+)\*\*/);
              return n ? n[1].trim() : "";
            }).filter(Boolean);
            if (plays.length) parts.push(`Top Plays: ${plays.join(", ")}`);
          }
          coachingThemeResult = parts.length ? parts.join(" | ") : "Competitive Displacement";
        } else {
          const themeMatch = fullResponse.match(/Coaching Theme\s*\n\*\*([^*]+)\*\*/);
          coachingThemeResult = themeMatch ? themeMatch[1].trim() : null;
        }
        await storage.updateDealCoachingSession(activeSessionId, tenantId, {
          status: "completed",
          scorecard: fullResponse as any,
          likelihoodScore: likelihoodMatch ? parseInt(likelihoodMatch[1]) : null,
          coachingTheme: coachingThemeResult,
          completedAt: new Date(),
        });
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error("Deal coaching error:", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Internal server error" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Coaching failed" })}\n\n`);
        res.end();
      }
    }
  });

  app.get("/api/deal-coach/assessments-summary", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const sessions = await storage.getDealCoachingSessions(tenantId);
      const result: Record<string, { score: number; summary: string; ts: number }> = {};
      for (const s of sessions) {
        if (s.likelihoodScore != null && s.opportunityId != null) {
          const key = String(s.opportunityId);
          const ts = s.completedAt ? new Date(s.completedAt).getTime() : (s.createdAt ? new Date(s.createdAt).getTime() : 0);
          if (!result[key] || ts > result[key].ts) {
            const sc = s.scorecard as any;
            const summary = sc?.overallAssessment || sc?.summary || s.coachingTheme || "";
            result[key] = { score: s.likelihoodScore, summary: typeof summary === "string" ? summary : "", ts };
          }
        }
      }
      const cleaned: Record<string, { score: number; summary: string }> = {};
      for (const [k, v] of Object.entries(result)) { cleaned[k] = { score: v.score, summary: v.summary }; }
      res.json(cleaned);
    } catch (err: any) {
      console.error("Get deal coach assessments error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/deal-coaching/sessions", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const opportunityId = req.query.opportunityId ? parseInt(req.query.opportunityId as string) : undefined;
      const sessions = await storage.getDealCoachingSessions(tenantId, opportunityId);
      res.json(sessions);
    } catch (err: any) {
      console.error("Get coaching sessions error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.get("/api/deal-coaching/sessions/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const sessionId = parseInt(req.params.id);
      const session = await storage.getDealCoachingSession(sessionId, tenantId);
      if (!session) return res.status(404).json({ message: "Session not found" });
      const messages = await storage.getDealCoachingMessages(sessionId);
      res.json({ ...session, messages });
    } catch (err: any) {
      console.error("Get coaching session error:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/deal-summary/generate", requireAuth, async (req: Request, res: Response) => {
    try {
      const tenantId = req.session.tenantId!;
      const { opportunityId } = req.body;
      if (!opportunityId) return res.status(400).json({ message: "opportunityId is required" });

      const opp = await storage.getOpportunity(parseInt(opportunityId));
      if (!opp || opp.tenantId !== tenantId) return res.status(404).json({ message: "Deal not found" });

      const scope = getTerritoryScope(req);
      if (scope && !scope.isAdmin) {
        const scopedOpps = applyTerritoryScopeToOpps([opp], scope);
        if (scopedOpps.length === 0) return res.status(403).json({ message: "Access denied" });
      }

      const [activities, notes, history] = await Promise.all([
        storage.getActivities(opp.id),
        storage.getDealNotes(opp.id),
        storage.getDealHistory(opp.id),
      ]);

      const dealAmount = Number(opp.iArr || 0);
      const dealSnapshot = `
- Deal: ${opp.name || opp.opportunityId}
- Account: ${opp.accountName || opp.ultimateParentName || "N/A"}
- Amount (iARR): $${dealAmount.toLocaleString()}
- Stage: ${opp.stage || "N/A"}
- Forecast: ${opp.forecastCategory || "N/A"}
- Close Date: ${opp.closeDate || "N/A"}
- Type: ${opp.type || "N/A"} / ${opp.dealType || "N/A"}
- Territory: ${opp.territoryArea || "N/A"} > ${opp.territoryRegion || "N/A"}
- Owner: ${opp.ownerName || "N/A"}
- Probability: ${opp.probability ?? "N/A"}%
- Competition: ${opp.competition || "N/A"}
- Risk Score: ${opp.riskScore || 0}/100
- Risk Factors: ${(opp.riskFactors || []).join(", ") || "None"}
- Next Step: ${opp.nextStep || "N/A"}
- Opportunity Age: ${opp.opportunityAge ?? "N/A"} days
- Last Activity: ${opp.lastActivityDate || "N/A"}
- Manager Judgement: ${opp.managerForecastJudgement || "N/A"}
- Clari Score: ${opp.clariScore ?? "N/A"}

Recent Activities (${activities.length}):
${activities.slice(0, 10).map(a => `  [${a.date || ""}] ${a.type}: ${a.description}`).join("\n") || "  None"}

Notes (${notes.length}):
${notes.slice(0, 5).map(n => `  ${n.content}`).join("\n") || "  None"}

Recent Changes (${history.length}):
${history.slice(0, 10).map(h => `  [${h.changedAt}] ${h.field}: "${h.oldValue}" → "${h.newValue}"`).join("\n") || "  None"}`;

      const systemPrompt = `You are a Revenue Operations analyst providing concise deal summaries for sales managers. Given the deal data below, produce a structured summary with:

## Deal Summary
A 3-4 sentence executive summary of the deal's current state, momentum, and key considerations.

## Likelihood of Closure
**Score: [0-100]** — Assign a numeric likelihood based on stage, activity recency, risk factors, competitive position, and forecast category. Provide a 1-sentence rationale.

## Key Signals
- List 3-5 bullet points of the most important signals (positive or negative) from the deal data

## Recommended Actions
- List 2-3 specific actions the manager should take or discuss with the AE

## Risk Assessment
**Overall Risk: HIGH / MEDIUM / LOW** — 1-sentence explanation

Be data-driven and direct. Don't sugarcoat. If data is missing, flag it as a gap.

DEAL DATA:
${dealSnapshot}`;

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Generate the deal summary and likelihood assessment." },
        ],
        max_tokens: 1500,
        temperature: 0.3,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error("Deal summary error:", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Internal server error" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Summary failed" })}\n\n`);
        res.end();
      }
    }
  });

  app.post("/api/assistant/chat", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const { message, history = [] } = req.body;
      if (!message) return res.status(400).json({ message: "message required" });

      const user = await storage.getUser(userId);
      if (!user) return res.status(401).json({ message: "User not found" });

      const personaInfo = await getUserPersonaInfo(req);
      const personaName = personaInfo?.personaName || "General User";
      const scope = await getTerritoryScope(req);
      const personaScopedKeys = await getPersonaScopedAccountKeys(req);
      const userName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email;

      let allOpps = await storage.getOpportunities(tenantId);
      allOpps = applyTerritoryScopeToOpps(allOpps, scope);
      if (personaScopedKeys) {
        allOpps = allOpps.filter(o => {
          const k = o.ultimateParentIdLong || o.accountIdLong;
          return k && personaScopedKeys.has(k);
        });
      }

      const topOpps = allOpps.slice(0, 500);
      let closedWonTotal = 0, pipelineTotal = 0, committedTotal = 0, probableTotal = 0, upsideTotal = 0;
      const accountSet = new Set<string>();
      for (const o of topOpps) {
        const iarr = getOppIarr(o);
        const stage = (o.stage || "").toLowerCase();
        const fc2 = (o.forecastCategory || "").toLowerCase();
        if (stage.includes("closed won")) closedWonTotal += iarr;
        if (!stage.includes("closed") && !stage.includes("lost") && !stage.includes("churn")) pipelineTotal += iarr;
        if (fc2 === "committed" || fc2 === "commit") committedTotal += iarr;
        if (fc2 === "probable") probableTotal += iarr;
        if (fc2 === "upside") upsideTotal += iarr;
        const acctKey = o.ultimateParentName || o.accountName || "";
        if (acctKey) accountSet.add(acctKey);
      }

      const oppSummaries = topOpps.slice(0, 200).map(o => ({
        name: o.name,
        account: o.accountName || o.ultimateParentName || "",
        stage: o.stage,
        forecastCategory: o.forecastCategory || "",
        iArr: getOppIarr(o),
        closeDate: o.closeDate || "",
        owner: o.opportunityOwnerFullName || o.ownerName || "",
        territory: o.territoryRegion || o.territoryArea || "",
      }));

      let actionsData = "";
      try {
        const items = await storage.getSellMoreItems(tenantId);
        const myItems = personaInfo?.actionsOwnOnly
          ? items.filter(i => (i.assignedToAe || "").toLowerCase() === (user.email || "").toLowerCase())
          : items;
        const recent = myItems.slice(0, 100);
        if (recent.length > 0) {
          actionsData = `\n\nACTIONS (${recent.length} total):\n` + recent.map(i =>
            `- "${i.templateName}" for ${i.accountName} | Status: ${i.status} | Assigned to: ${i.assignedToName || i.assignedToAe || "Unassigned"}`
          ).join("\n");
        }
      } catch {}

      const dataContext = `USER: ${userName} (${user.email})
PERSONA: ${personaName}
TERRITORY SCOPE: ${scope ? `${scope.geo || ""} ${scope.area || ""} ${scope.region || ""} ${scope.territory || ""}`.trim() : "Global (full access)"}

PORTFOLIO SUMMARY:
- Total Opportunities: ${topOpps.length}
- Unique Accounts: ${accountSet.size}
- Closed Won: $${(closedWonTotal/1000).toFixed(0)}K
- Pipeline: $${(pipelineTotal/1000).toFixed(0)}K
- Committed: $${(committedTotal/1000).toFixed(0)}K
- Probable: $${(probableTotal/1000).toFixed(0)}K
- Upside: $${(upsideTotal/1000).toFixed(0)}K
- Math Forecast (Closed Won + Committed + Probable): $${((closedWonTotal + committedTotal + probableTotal)/1000).toFixed(0)}K

OPPORTUNITIES (top ${oppSummaries.length}):
${oppSummaries.map(o => `- ${o.name} | ${o.account} | ${o.stage} | ${o.forecastCategory} | $${(o.iArr/1000).toFixed(1)}K | Close: ${o.closeDate} | Owner: ${o.owner}`).join("\n")}${actionsData}`;

      const systemPrompt = `You are RevPulse AI Assistant, an intelligent revenue operations assistant embedded in the RevPulse platform. You help sales professionals answer questions about their pipeline, deals, accounts, forecasts, and actions.

IMPORTANT RULES:
- You ONLY have access to data scoped to this user's persona and territory. Never make up data or reference information not provided.
- The user's persona is "${personaName}". Tailor your responses appropriately:
  - Account Executive: Focus on their deals, accounts, pipeline, and actions
  - Execution User: Focus on their assigned actions and tagged accounts
  - Customer Success Manager: Focus on their accounts and actions
  - RVP/AVP/Executive/Customer Success Director: Full territory view with leadership-level analysis
- Be concise and data-driven. Use specific numbers, account names, and deal names when relevant.
- Format currency values cleanly (e.g., $1.2M, $450K).
- If asked about data you don't have access to, say so clearly.
- Keep responses focused and professional. Use bullet points for clarity when listing multiple items.

DATA CONTEXT:
${dataContext}`;

      const chatMessages: any[] = [
        { role: "system", content: systemPrompt },
      ];

      for (const h of history.slice(-10)) {
        chatMessages.push({ role: h.role, content: h.content });
      }
      chatMessages.push({ role: "user", content: message });

      const openai = new OpenAI({
        apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
        baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const stream = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: chatMessages,
        max_tokens: 1500,
        temperature: 0.5,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error("[assistant/chat]", err);
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to process chat" });
      } else {
        res.write(`data: ${JSON.stringify({ error: "Chat failed" })}\n\n`);
        res.end();
      }
    }
  });

  return httpServer;
}

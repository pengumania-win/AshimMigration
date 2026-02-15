import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { z } from "zod";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string): Promise<boolean> {
  const [hashed, salt] = stored.split(".");
  const buf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(Buffer.from(hashed, "hex"), buf);
}

declare module "express-session" {
  interface SessionData {
    userId: number;
    tenantId: number;
  }
}

const DEV_SKIP_AUTH = process.env.DEV_SKIP_AUTH === "true";

async function autoLoginDemoUser(req: Request) {
  if (DEV_SKIP_AUTH && !req.session.userId) {
    const demoUser = await storage.getUserByEmail("demo@revpulse.com");
    if (demoUser) {
      req.session.userId = demoUser.id;
      req.session.tenantId = demoUser.tenantId;
    }
  }
}

async function requireAuth(req: Request, res: Response, next: NextFunction) {
  await autoLoginDemoUser(req);
  if (!req.session.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  await autoLoginDemoUser(req);
  if (!req.session.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  const user = await storage.getUser(req.session.userId);
  if (!user || user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const PgStore = connectPgSimple(session);

  app.use(
    session({
      store: new PgStore({
        conString: process.env.DATABASE_URL,
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || "revpulse-secret-key-change-in-prod",
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: false,
        sameSite: "lax",
      },
    })
  );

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

      res.status(201).json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        tenantId: user.tenantId,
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

      res.json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        tenantId: user.tenantId,
      });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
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
    res.json({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      tenantId: user.tenantId,
    });
  });

  // ---- DASHBOARD / KPI ROUTES ----

  app.get("/api/dashboard/kpis", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const opps = await storage.getOpportunities(tenantId);

      const closedWon = opps.filter(o => o.status === "closed").reduce((s, o) => s + o.iArr, 0);
      const commit = opps.filter(o => o.status === "open" && o.forecastTag === "committed").reduce((s, o) => s + o.iArr, 0);
      const probable = opps.filter(o => o.status === "open" && o.forecastTag === "probable").reduce((s, o) => s + o.iArr, 0);
      const upside = opps.filter(o => o.status === "open" && o.forecastTag === "upside").reduce((s, o) => s + o.iArr, 0);
      const pipeline = opps.filter(o => o.status === "open").reduce((s, o) => s + o.iArr, 0);

      const quotas = await storage.getQuotas(tenantId);
      const totalQuota = quotas.reduce((s, q) => s + q.q1, 0) || 2500000;

      const prediction = closedWon + commit + probable;
      const gap = Math.max(0, totalQuota - prediction);

      res.json({
        quota: totalQuota,
        closedWon,
        commit,
        probable,
        upside,
        pipeline,
        gap,
        prediction,
      });
    } catch (err) {
      console.error("KPI error:", err);
      res.status(500).json({ message: "Failed to load KPIs" });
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
      const opps = await storage.getOpportunities(tenantId);
      const atRisk = opps
        .filter(o => o.riskScore > 60 && o.status === "open")
        .sort((a, b) => b.riskScore - a.riskScore)
        .slice(0, 5);
      res.json(atRisk);
    } catch (err) {
      res.status(500).json({ message: "Failed to load at-risk deals" });
    }
  });

  // ---- PIPELINE / OPPORTUNITIES ----

  app.get("/api/opportunities", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const opps = await storage.getOpportunities(tenantId);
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

  app.get("/api/forecast/territories", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const territories = await storage.getForecastTerritories(tenantId);
      const opps = await storage.getOpportunities(tenantId);
      const allQuotas = await storage.getQuotas(tenantId);

      function getDescendantIds(tid: string): string[] {
        const children = territories.filter(t => t.parentTerritoryId === tid);
        const ids: string[] = [tid];
        for (const c of children) {
          ids.push(...getDescendantIds(c.territoryId));
        }
        return ids;
      }

      const enriched = territories.map(t => {
        const descendantIds = getDescendantIds(t.territoryId);
        const tOpps = opps.filter(o => o.territoryId && descendantIds.includes(o.territoryId));
        const closedWon = tOpps.filter(o => o.status === "closed").reduce((s, o) => s + o.iArr, 0);
        const committed = tOpps.filter(o => o.status === "open" && o.forecastTag === "committed").reduce((s, o) => s + o.iArr, 0);
        const probable = tOpps.filter(o => o.status === "open" && o.forecastTag === "probable").reduce((s, o) => s + o.iArr, 0);
        const upside = tOpps.filter(o => o.status === "open" && o.forecastTag === "upside").reduce((s, o) => s + o.iArr, 0);
        const totalPipeline = committed + probable + upside;
        const mathForecast = closedWon + committed + probable;

        const descendantQuotas = allQuotas.filter(q => q.territoryId && descendantIds.includes(q.territoryId));
        const quotaAmount = descendantQuotas.reduce((s, q) => s + q.q1, 0);

        return {
          ...t,
          quota: quotaAmount,
          closedWon,
          committed,
          probable,
          upside,
          totalPipeline,
          mathForecast,
          coverage: quotaAmount > 0 ? Math.round((totalPipeline / quotaAmount) * 10) / 10 : 0,
        };
      });

      res.json(enriched);
    } catch (err) {
      res.status(500).json({ message: "Failed to load territories" });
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
        description: z.string().optional(),
        role: z.string().optional(),
        permissions: z.array(z.string()).optional(),
        dashboardLayout: z.string().optional(),
        defaultFilters: z.string().optional(),
      });
      const data = schema.parse(req.body);
      const persona = await storage.createPersona({
        tenantId,
        name: data.name,
        description: data.description || "",
        role: data.role || "viewer",
        permissions: data.permissions || [],
        dashboardLayout: data.dashboardLayout || null,
        defaultFilters: data.defaultFilters || null,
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
      const updated = await storage.updatePersona(parseInt(req.params.id as string), req.body);
      if (!updated) return res.status(404).json({ message: "Persona not found" });
      res.json(updated);
    } catch (err) {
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

  app.post("/api/admin/upload", requireAdmin, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;
      const schema = z.object({
        dataType: z.enum(["opportunities", "territories", "quotas", "kpi_snapshots"]),
        fileName: z.string().min(1),
        data: z.array(z.record(z.any())),
        replaceExisting: z.boolean().optional(),
      });
      const { dataType, fileName, data, replaceExisting } = schema.parse(req.body);

      let recordCount = 0;
      let errorMessage: string | null = null;

      try {
        if (dataType === "opportunities") {
          if (replaceExisting) {
            await storage.deleteOpportunitiesByTenant(tenantId);
          }
          for (const row of data) {
            await storage.createOpportunity({
              tenantId,
              opportunityId: row.opportunityId || row.opportunity_id || `OPP-${String(recordCount + 1).padStart(3, "0")}`,
              name: row.name || "Unnamed Deal",
              customerName: row.customerName || row.customer_name || "Unknown",
              customerNumber: row.customerNumber || row.customer_number || "CUST-000",
              status: row.status || "open",
              iArr: parseFloat(row.iArr || row.i_arr) || 0,
              forecastTag: row.forecastTag || row.forecast_tag || "upside",
              ownerName: row.ownerName || row.owner_name || "Unknown",
              territoryId: row.territoryId || row.territory_id || null,
              closeDate: row.closeDate || row.close_date || new Date().toISOString().split("T")[0],
              riskScore: parseInt(row.riskScore || row.risk_score) || 0,
              riskFactors: row.riskFactors || row.risk_factors || [],
              lastActivityDate: row.lastActivityDate || row.last_activity_date || null,
              nextStep: row.nextStep || row.next_step || null,
            });
            recordCount++;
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
        }
      } catch (insertErr: any) {
        errorMessage = insertErr.message || "Error processing records";
      }

      const upload = await storage.createDataUpload({
        tenantId,
        dataType,
        fileName,
        recordCount,
        status: errorMessage ? "partial" : "completed",
        errorMessage,
        uploadedBy: userId,
      });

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

  // ---- TEMPLATE DOWNLOAD ENDPOINT ----

  const templateData: Record<string, { headers: string[]; rows: string[][] }> = {
    opportunities: {
      headers: ["opportunityId", "name", "customerName", "customerNumber", "status", "iArr", "forecastTag", "ownerName", "territoryId", "closeDate", "riskScore"],
      rows: [
        ["OPP-100", "Acme Corp - Enterprise Expansion", "Acme Corp", "CUST-100", "open", "50000", "committed", "Sarah Jenkins", "rep-1", "2026-06-30", "25"],
        ["OPP-101", "Globex - Platform Renewal", "Globex Inc", "CUST-101", "open", "75000", "probable", "Mike Torres", "rep-2", "2026-07-15", "40"],
        ["OPP-102", "Initech - Cloud Migration", "Initech", "CUST-102", "closed", "120000", "committed", "Sarah Jenkins", "rep-1", "2026-03-01", "0"],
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

      const customers = [
        { name: "Acme Corp", number: "CUST-001" },
        { name: "Globex", number: "CUST-002" },
        { name: "Soylent Corp", number: "CUST-003" },
        { name: "Initech", number: "CUST-004" },
        { name: "Umbrella Corp", number: "CUST-005" },
        { name: "Massive Dynamic", number: "CUST-006" },
        { name: "Hooli", number: "CUST-007" },
        { name: "Vehement Capital", number: "CUST-008" },
        { name: "Stark Industries", number: "CUST-009" },
        { name: "Wayne Enterprises", number: "CUST-010" },
      ];

      const repTerritories = ["rep-1", "rep-2", "rep-3", "rep-4", "rep-5"];
      const repOwners: Record<string, string> = {
        "rep-1": "Sarah Jenkins",
        "rep-2": "Mike Ross",
        "rep-3": "Jessica Pearson",
        "rep-4": "Harvey Specter",
        "rep-5": "Louis Litt",
      };

      const createdOpps = [];
      for (let i = 0; i < 50; i++) {
        const iArr = Math.floor(Math.random() * 105000) + 15000;
        const riskScore = Math.floor(Math.random() * 100);
        const territoryId = repTerritories[i % 5];
        const ownerName = repOwners[territoryId];
        const customer = customers[i % customers.length];

        const rand = Math.random();
        let status: string;
        let forecastTag: string;
        if (rand < 0.30) {
          status = "closed";
          forecastTag = ["committed", "probable", "upside"][Math.floor(Math.random() * 3)];
        } else if (rand < 0.55) {
          status = "open";
          forecastTag = "committed";
        } else if (rand < 0.80) {
          status = "open";
          forecastTag = "probable";
        } else {
          status = "open";
          forecastTag = "upside";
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

        const opp = await storage.createOpportunity({
          tenantId,
          opportunityId: `OPP-${String(i + 1).padStart(3, "0")}`,
          name: `${customer.name} - 2026 Expansion`,
          customerName: customer.name,
          customerNumber: customer.number,
          status,
          iArr,
          forecastTag,
          ownerName,
          territoryId,
          closeDate: closeDate.toISOString().split("T")[0],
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
            userName: opp.ownerName,
            activityDate: d,
          });
        }

        const historyItems = [
          { field: "Status", oldValue: "open", newValue: opp.status, daysAgo: 5 },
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
            changedBy: opp.ownerName,
            changedAt: d,
          });
        }

        await storage.createDealNote({
          tenantId,
          opportunityId: opp.id,
          content: "Customer mentioned they are evaluating competitors. Need to emphasize our AI capabilities.",
          authorName: opp.ownerName,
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
          { type: "risk_score", severity: "high", title: "Risk Score Spike", desc: `Risk score increased by 20 points for ${opp.customerName}` },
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

      res.json({ message: "Seeded successfully", opportunities: createdOpps.length });
    } catch (err) {
      console.error("Seed error:", err);
      res.status(500).json({ message: "Seed failed" });
    }
  });

  return httpServer;
}

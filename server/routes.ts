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

      const closedWon = opps.filter(o => o.stage === "Closed Won").reduce((s, o) => s + o.amount, 0);
      const commit = opps.filter(o => o.forecastCategory === "Commit").reduce((s, o) => s + o.amount, 0);
      const bestCase = opps.filter(o => o.forecastCategory === "Best Case").reduce((s, o) => s + o.amount, 0);
      const pipeline = opps.filter(o => !["Closed Won", "Closed Lost"].includes(o.stage)).reduce((s, o) => s + o.amount, 0);

      const quotas = await storage.getQuotas(tenantId);
      const totalQuota = quotas.reduce((s, q) => s + q.q1, 0) || 2500000;

      const gap = Math.max(0, totalQuota - (closedWon + commit));
      const prediction = Math.round(closedWon + commit * 0.85 + bestCase * 0.4);

      res.json({
        quota: totalQuota,
        closedWon,
        commit,
        bestCase,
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
        .filter(o => o.riskScore > 60 && !["Closed Won", "Closed Lost"].includes(o.stage))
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
      res.json(territories);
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
              name: row.name || "Unnamed Deal",
              amount: parseFloat(row.amount) || 0,
              stage: row.stage || "Discovery",
              closeDate: row.closeDate || row.close_date || new Date().toISOString().split("T")[0],
              ownerName: row.ownerName || row.owner_name || "Unknown",
              accountName: row.accountName || row.account_name || "Unknown",
              probability: parseInt(row.probability) || 0,
              forecastCategory: row.forecastCategory || row.forecast_category || "Pipeline",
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
              role: row.role || "Rep",
              parentTerritoryId: row.parentTerritoryId || row.parent_territory_id || null,
              quota: parseFloat(row.quota) || 0,
              commit: parseFloat(row.commit) || 0,
              bestCase: parseFloat(row.bestCase || row.best_case) || 0,
              pipeline: parseFloat(row.pipeline) || 0,
              coverage: parseFloat(row.coverage) || 0,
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

  // ---- SEED ENDPOINT (for demo purposes) ----

  app.post("/api/seed", requireAuth, async (req, res) => {
    try {
      const tenantId = req.session.tenantId!;
      const userId = req.session.userId!;

      const owners = ["Sarah Jenkins", "Mike Ross", "Jessica Pearson", "Harvey Specter", "Louis Litt"];
      const accounts = ["Acme Corp", "Globex", "Soylent Corp", "Initech", "Umbrella Corp", "Massive Dynamic", "Hooli", "Vehement Capital"];
      const stages = ["Discovery", "Qualification", "Proposal", "Negotiation", "Closed Won", "Closed Lost"];

      const existingOpps = await storage.getOpportunities(tenantId);
      if (existingOpps.length > 0) {
        return res.json({ message: "Data already seeded", count: existingOpps.length });
      }

      const createdOpps = [];
      for (let i = 0; i < 50; i++) {
        const amount = Math.floor(Math.random() * 50000) + 5000;
        const stageIndex = Math.floor(Math.random() * stages.length);
        const stage = stages[stageIndex];
        const riskScore = Math.floor(Math.random() * 100);

        let forecastCategory = "Pipeline";
        if (stage === "Closed Won") forecastCategory = "Closed";
        else if (stage === "Closed Lost") forecastCategory = "Omitted";
        else if (stage === "Negotiation") forecastCategory = "Commit";
        else if (stage === "Proposal") forecastCategory = "Best Case";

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
          name: `${accounts[i % accounts.length]} - 2026 Expansion`,
          amount,
          stage,
          closeDate: closeDate.toISOString().split("T")[0],
          ownerName: owners[Math.floor(Math.random() * owners.length)],
          accountName: accounts[i % accounts.length],
          probability: (stageIndex + 1) * 15,
          forecastCategory,
          riskScore,
          riskFactors,
          lastActivityDate: lastActivityDate.toISOString().split("T")[0],
          nextStep: "Schedule follow-up with stakeholder",
        });
        createdOpps.push(opp);
      }

      // Create activities and history for first few deals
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
          { field: "Stage", oldValue: "Qualification", newValue: "Proposal", daysAgo: 5 },
          { field: "Close Date", oldValue: "2026-03-15", newValue: "2026-04-01", daysAgo: 8 },
          { field: "Amount", oldValue: "$45,000", newValue: `$${opp.amount.toLocaleString()}`, daysAgo: 10 },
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

      // Create forecast territories
      const territories = [
        { territoryId: "region-na", name: "North America", role: "Region", parentTerritoryId: null, quota: 1500000, commit: 420000, bestCase: 800000, pipeline: 2100000, coverage: 3.2 },
        { territoryId: "team-east", name: "East Coast Team", role: "Team", parentTerritoryId: "region-na", quota: 800000, commit: 250000, bestCase: 450000, pipeline: 1100000, coverage: 2.8 },
        { territoryId: "rep-1", name: "Sarah Jenkins", role: "Rep", parentTerritoryId: "team-east", quota: 250000, commit: 90000, bestCase: 150000, pipeline: 400000, coverage: 3.5 },
        { territoryId: "rep-2", name: "Mike Ross", role: "Rep", parentTerritoryId: "team-east", quota: 250000, commit: 60000, bestCase: 120000, pipeline: 300000, coverage: 2.1 },
        { territoryId: "rep-3", name: "Jessica Pearson", role: "Rep", parentTerritoryId: "team-east", quota: 300000, commit: 100000, bestCase: 180000, pipeline: 400000, coverage: 3.1 },
        { territoryId: "team-west", name: "West Coast Team", role: "Team", parentTerritoryId: "region-na", quota: 700000, commit: 170000, bestCase: 350000, pipeline: 1000000, coverage: 3.8 },
        { territoryId: "rep-4", name: "Harvey Specter", role: "Rep", parentTerritoryId: "team-west", quota: 350000, commit: 120000, bestCase: 200000, pipeline: 600000, coverage: 4.0 },
        { territoryId: "rep-5", name: "Louis Litt", role: "Rep", parentTerritoryId: "team-west", quota: 350000, commit: 50000, bestCase: 150000, pipeline: 400000, coverage: 3.6 },
        { territoryId: "region-emea", name: "EMEA", role: "Region", parentTerritoryId: null, quota: 1000000, commit: 200000, bestCase: 400000, pipeline: 1300000, coverage: 3.5 },
        { territoryId: "team-uk", name: "UK & Ireland", role: "Team", parentTerritoryId: "region-emea", quota: 500000, commit: 120000, bestCase: 250000, pipeline: 700000, coverage: 3.9 },
        { territoryId: "team-dach", name: "DACH", role: "Team", parentTerritoryId: "region-emea", quota: 500000, commit: 80000, bestCase: 150000, pipeline: 600000, coverage: 3.0 },
      ];

      for (const t of territories) {
        await storage.createForecastTerritory({ tenantId, ...t });
      }

      // Create KPI snapshots for trend chart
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
          prediction: Math.round(d.closedWon + d.commit * 0.85 + d.bestCase * 0.4),
          week: weeks[i],
        });
      }

      // Create alerts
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

      // Create quotas
      const quotaData = [
        { userName: "Sarah Jenkins", userRole: "Rep", q1: 250000, q2: 250000, q3: 250000, q4: 250000 },
        { userName: "Mike Ross", userRole: "Rep", q1: 250000, q2: 250000, q3: 250000, q4: 250000 },
        { userName: "Jessica Pearson", userRole: "Rep", q1: 300000, q2: 300000, q3: 350000, q4: 350000 },
        { userName: "Harvey Specter", userRole: "Rep", q1: 350000, q2: 350000, q3: 400000, q4: 400000 },
        { userName: "Louis Litt", userRole: "Rep", q1: 350000, q2: 350000, q3: 350000, q4: 350000 },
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

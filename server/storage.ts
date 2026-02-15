import { eq, and } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";
import {
  type User, type InsertUser,
  type Tenant, type InsertTenant,
  type Opportunity, type InsertOpportunity,
  type ForecastEntry, type InsertForecastEntry,
  type ForecastTerritory, type InsertForecastTerritory,
  type Alert, type InsertAlert,
  type Activity, type InsertActivity,
  type DealNote, type InsertDealNote,
  type DealHistoryEntry, type InsertDealHistoryEntry,
  type KpiSnapshot, type InsertKpiSnapshot,
  type Quota, type InsertQuota,
  users, tenants, opportunities, forecastEntries, forecastTerritories,
  alerts, activities, dealNotes, dealHistory, kpiSnapshots, quotas,
} from "@shared/schema";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createTenant(tenant: InsertTenant): Promise<Tenant>;
  getTenant(id: number): Promise<Tenant | undefined>;
  updateTenant(id: number, data: Partial<Tenant>): Promise<Tenant | undefined>;
  getOpportunities(tenantId: number): Promise<Opportunity[]>;
  getOpportunity(id: number): Promise<Opportunity | undefined>;
  createOpportunity(opp: InsertOpportunity): Promise<Opportunity>;
  updateOpportunity(id: number, data: Partial<Opportunity>): Promise<Opportunity | undefined>;
  getForecastTerritories(tenantId: number): Promise<ForecastTerritory[]>;
  createForecastTerritory(territory: InsertForecastTerritory): Promise<ForecastTerritory>;
  getForecastEntries(tenantId: number, quarter: string): Promise<ForecastEntry[]>;
  createForecastEntry(entry: InsertForecastEntry): Promise<ForecastEntry>;
  upsertForecastEntry(entry: InsertForecastEntry): Promise<ForecastEntry>;
  getAlerts(tenantId: number): Promise<Alert[]>;
  createAlert(alert: InsertAlert): Promise<Alert>;
  markAlertRead(id: number): Promise<void>;
  markAllAlertsRead(tenantId: number): Promise<void>;
  getActivities(opportunityId: number): Promise<Activity[]>;
  createActivity(activity: InsertActivity): Promise<Activity>;
  getDealNotes(opportunityId: number): Promise<DealNote[]>;
  createDealNote(note: InsertDealNote): Promise<DealNote>;
  getDealHistory(opportunityId: number): Promise<DealHistoryEntry[]>;
  createDealHistory(entry: InsertDealHistoryEntry): Promise<DealHistoryEntry>;
  getKpiSnapshots(tenantId: number): Promise<KpiSnapshot[]>;
  createKpiSnapshot(snapshot: InsertKpiSnapshot): Promise<KpiSnapshot>;
  getQuotas(tenantId: number): Promise<Quota[]>;
  createQuota(quota: InsertQuota): Promise<Quota>;
  updateQuota(id: number, data: Partial<Quota>): Promise<Quota | undefined>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(user).returning();
    return created;
  }

  async createTenant(tenant: InsertTenant): Promise<Tenant> {
    const [created] = await db.insert(tenants).values(tenant).returning();
    return created;
  }

  async getTenant(id: number): Promise<Tenant | undefined> {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, id));
    return tenant;
  }

  async updateTenant(id: number, data: Partial<Tenant>): Promise<Tenant | undefined> {
    const [updated] = await db.update(tenants).set(data).where(eq(tenants.id, id)).returning();
    return updated;
  }

  async getOpportunities(tenantId: number): Promise<Opportunity[]> {
    return db.select().from(opportunities).where(eq(opportunities.tenantId, tenantId));
  }

  async getOpportunity(id: number): Promise<Opportunity | undefined> {
    const [opp] = await db.select().from(opportunities).where(eq(opportunities.id, id));
    return opp;
  }

  async createOpportunity(opp: InsertOpportunity): Promise<Opportunity> {
    const [created] = await db.insert(opportunities).values(opp).returning();
    return created;
  }

  async updateOpportunity(id: number, data: Partial<Opportunity>): Promise<Opportunity | undefined> {
    const [updated] = await db.update(opportunities).set(data).where(eq(opportunities.id, id)).returning();
    return updated;
  }

  async getForecastTerritories(tenantId: number): Promise<ForecastTerritory[]> {
    return db.select().from(forecastTerritories).where(eq(forecastTerritories.tenantId, tenantId));
  }

  async createForecastTerritory(territory: InsertForecastTerritory): Promise<ForecastTerritory> {
    const [created] = await db.insert(forecastTerritories).values(territory).returning();
    return created;
  }

  async getForecastEntries(tenantId: number, quarter: string): Promise<ForecastEntry[]> {
    return db.select().from(forecastEntries).where(
      and(eq(forecastEntries.tenantId, tenantId), eq(forecastEntries.quarter, quarter))
    );
  }

  async createForecastEntry(entry: InsertForecastEntry): Promise<ForecastEntry> {
    const [created] = await db.insert(forecastEntries).values(entry).returning();
    return created;
  }

  async upsertForecastEntry(entry: InsertForecastEntry): Promise<ForecastEntry> {
    const existing = await db.select().from(forecastEntries).where(
      and(
        eq(forecastEntries.tenantId, entry.tenantId),
        eq(forecastEntries.territoryId, entry.territoryId),
        eq(forecastEntries.quarter, entry.quarter)
      )
    );
    if (existing.length > 0) {
      const [updated] = await db.update(forecastEntries)
        .set(entry)
        .where(eq(forecastEntries.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(forecastEntries).values(entry).returning();
    return created;
  }

  async getAlerts(tenantId: number): Promise<Alert[]> {
    return db.select().from(alerts).where(eq(alerts.tenantId, tenantId));
  }

  async createAlert(alert: InsertAlert): Promise<Alert> {
    const [created] = await db.insert(alerts).values(alert).returning();
    return created;
  }

  async markAlertRead(id: number): Promise<void> {
    await db.update(alerts).set({ isRead: true }).where(eq(alerts.id, id));
  }

  async markAllAlertsRead(tenantId: number): Promise<void> {
    await db.update(alerts).set({ isRead: true }).where(eq(alerts.tenantId, tenantId));
  }

  async getActivities(opportunityId: number): Promise<Activity[]> {
    return db.select().from(activities).where(eq(activities.opportunityId, opportunityId));
  }

  async createActivity(activity: InsertActivity): Promise<Activity> {
    const [created] = await db.insert(activities).values(activity).returning();
    return created;
  }

  async getDealNotes(opportunityId: number): Promise<DealNote[]> {
    return db.select().from(dealNotes).where(eq(dealNotes.opportunityId, opportunityId));
  }

  async createDealNote(note: InsertDealNote): Promise<DealNote> {
    const [created] = await db.insert(dealNotes).values(note).returning();
    return created;
  }

  async getDealHistory(opportunityId: number): Promise<DealHistoryEntry[]> {
    return db.select().from(dealHistory).where(eq(dealHistory.opportunityId, opportunityId));
  }

  async createDealHistory(entry: InsertDealHistoryEntry): Promise<DealHistoryEntry> {
    const [created] = await db.insert(dealHistory).values(entry).returning();
    return created;
  }

  async getKpiSnapshots(tenantId: number): Promise<KpiSnapshot[]> {
    return db.select().from(kpiSnapshots).where(eq(kpiSnapshots.tenantId, tenantId));
  }

  async createKpiSnapshot(snapshot: InsertKpiSnapshot): Promise<KpiSnapshot> {
    const [created] = await db.insert(kpiSnapshots).values(snapshot).returning();
    return created;
  }

  async getQuotas(tenantId: number): Promise<Quota[]> {
    return db.select().from(quotas).where(eq(quotas.tenantId, tenantId));
  }

  async createQuota(quota: InsertQuota): Promise<Quota> {
    const [created] = await db.insert(quotas).values(quota).returning();
    return created;
  }

  async updateQuota(id: number, data: Partial<Quota>): Promise<Quota | undefined> {
    const [updated] = await db.update(quotas).set(data).where(eq(quotas.id, id)).returning();
    return updated;
  }
}

export const storage = new DatabaseStorage();

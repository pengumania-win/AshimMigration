import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, real, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  role: text("role").notNull().default("user"),
  tenantId: integer("tenant_id"),
});

export const tenants = pgTable("tenants", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  fiscalYearStart: text("fiscal_year_start").notNull().default("jan"),
  riskThresholdLow: integer("risk_threshold_low").notNull().default(30),
  riskThresholdMedium: integer("risk_threshold_medium").notNull().default(60),
  riskThresholdHigh: integer("risk_threshold_high").notNull().default(80),
  sfConnected: boolean("sf_connected").notNull().default(false),
  sfOrgId: text("sf_org_id"),
  sfLastSync: timestamp("sf_last_sync"),
  rubyAccountThreshold: real("ruby_account_threshold").notNull().default(100000),
  topazAccountThreshold: real("topaz_account_threshold").notNull().default(100000),
});

export const opportunities = pgTable("opportunities", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  opportunityId: text("opportunity_id").notNull(),
  name: text("name").notNull(),
  accountIdLong: text("account_id_long").notNull(),
  accountName: text("account_name").notNull(),
  ultimateParentIdLong: text("ultimate_parent_id_long"),
  ultimateParentName: text("ultimate_parent_name"),
  territoryUltimateGeo: text("territory_ultimate_geo"),
  territoryArea: text("territory_area"),
  territoryRegion: text("territory_region"),
  stage: text("stage").notNull().default("Pipeline"),
  forecastCategory: text("forecast_category").notNull().default("Pipeline"),
  type: text("type"),
  dealType: text("deal_type"),
  dealSubType: text("deal_sub_type"),
  iArr: real("i_arr").notNull().default(0),
  iArrCurrency: text("i_arr_currency").default("USD"),
  billedArr: real("billed_arr"),
  billedArrCurrency: text("billed_arr_currency"),
  totalAmount: real("total_amount"),
  totalAmountCurrency: text("total_amount_currency"),
  tcv: real("tcv"),
  tcvCurrency: text("tcv_currency"),
  period1BillingAmount: real("period1_billing_amount"),
  period1BillingCurrency: text("period1_billing_currency"),
  bookedArr: real("booked_arr"),
  bookedArrCurrency: text("booked_arr_currency"),
  arrToRenew: real("arr_to_renew"),
  arrToRenewCurrency: text("arr_to_renew_currency"),
  forecastAmount: real("forecast_amount"),
  forecastAmountCurrency: text("forecast_amount_currency"),
  closeDate: text("close_date"),
  renewalExpiryDate: text("renewal_expiry_date"),
  duration: integer("duration"),
  contractStartDate: text("contract_start_date"),
  contractEndDate: text("contract_end_date"),
  reportingDate: text("reporting_date"),
  billingCycle: text("billing_cycle"),
  riskScore: integer("risk_score").notNull().default(0),
  riskFactors: text("risk_factors").array().notNull().default(sql`ARRAY[]::text[]`),
  lastActivityDate: text("last_activity_date"),
  nextStep: text("next_step"),
});

export const forecastEntries = pgTable("forecast_entries", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  territoryId: text("territory_id").notNull(),
  manualForecast: real("manual_forecast").notNull(),
  quarter: text("quarter").notNull(),
  submittedBy: integer("submitted_by"),
  submittedAt: timestamp("submitted_at").defaultNow(),
});

export const forecastTerritories = pgTable("forecast_territories", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  territoryId: text("territory_id").notNull().unique(),
  name: text("name").notNull(),
  ownerName: text("owner_name").notNull().default(""),
  parentTerritoryId: text("parent_territory_id"),
});

export const alerts = pgTable("alerts", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  type: text("type").notNull(),
  severity: text("severity").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  dealId: integer("deal_id"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const activities = pgTable("activities", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  opportunityId: integer("opportunity_id").notNull(),
  type: text("type").notNull(),
  subject: text("subject").notNull(),
  userName: text("user_name").notNull(),
  activityDate: timestamp("activity_date").defaultNow(),
});

export const dealNotes = pgTable("deal_notes", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  opportunityId: integer("opportunity_id").notNull(),
  content: text("content").notNull(),
  authorName: text("author_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const dealHistory = pgTable("deal_history", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  opportunityId: integer("opportunity_id").notNull(),
  field: text("field").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  changedBy: text("changed_by").notNull(),
  changedAt: timestamp("changed_at").defaultNow(),
});

export const kpiSnapshots = pgTable("kpi_snapshots", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  quota: real("quota").notNull(),
  closedWon: real("closed_won").notNull(),
  commit: real("commit").notNull(),
  bestCase: real("best_case").notNull(),
  pipeline: real("pipeline").notNull(),
  gap: real("gap").notNull(),
  prediction: real("prediction").notNull(),
  week: text("week").notNull(),
  snapshotDate: timestamp("snapshot_date").defaultNow(),
});

export const quotas = pgTable("quotas", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  userName: text("user_name").notNull(),
  territoryId: text("territory_id"),
  userRole: text("user_role").notNull().default("Rep"),
  q1: real("q1").notNull().default(0),
  q2: real("q2").notNull().default(0),
  q3: real("q3").notNull().default(0),
  q4: real("q4").notNull().default(0),
});

export const personas = pgTable("personas", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  role: text("role").notNull().default("viewer"),
  permissions: text("permissions").array().notNull().default(sql`ARRAY[]::text[]`),
  dashboardLayout: text("dashboard_layout"),
  defaultFilters: text("default_filters"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const dataUploads = pgTable("data_uploads", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  dataType: text("data_type").notNull(),
  fileName: text("file_name").notNull(),
  recordCount: integer("record_count").notNull().default(0),
  status: text("status").notNull().default("pending"),
  errorMessage: text("error_message"),
  uploadedBy: integer("uploaded_by"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const rubyActionPlans = pgTable("ruby_action_plans", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  ultimateParentName: text("ultimate_parent_name").notNull(),
  ultimateParentIdLong: text("ultimate_parent_id_long").notNull(),
  territoryId: text("territory_id"),
  csmName: text("csm_name").notNull().default(""),
  actionPlan: text("action_plan").notNull().default(""),
  status: text("status").notNull().default("not_started"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const forecastSnapshots = pgTable("forecast_snapshots", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  snapshotName: text("snapshot_name").notNull(),
  snapshotDate: timestamp("snapshot_date").defaultNow(),
  data: jsonb("data").notNull(),
});

export const forecastBuilderAdjustments = pgTable("forecast_builder_adjustments", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  quarter: text("quarter").notNull(),
  category: text("category").notNull(),
  accountKey: text("account_key").notNull(),
  accountName: text("account_name").notNull(),
  handicapAmount: real("handicap_amount").notNull().default(0),
  isFlagged: boolean("is_flagged").notNull().default(false),
  flagNote: text("flag_note"),
  flaggedBy: integer("flagged_by"),
  flaggedByName: text("flagged_by_name"),
  flowConversionOverride: real("flow_conversion_override"),
  flowPipelineOverride: real("flow_pipeline_override"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const forecastBuilderSettings = pgTable("forecast_builder_settings", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  quarter: text("quarter").notNull(),
  dealThreshold: real("deal_threshold").notNull().default(100000),
  dscThreshold: real("dsc_threshold").notNull().default(100000),
  flowConversionRate: real("flow_conversion_rate").notNull().default(50),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const accountFunctionalAssignments = pgTable("account_functional_assignments", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  accountKey: text("account_key").notNull(),
  accountName: text("account_name").notNull(),
  functionType: text("function_type").notNull(),
  action: text("action").notNull().default(""),
  assignedPersonName: text("assigned_person_name").notNull().default(""),
  assignedPersonEmail: text("assigned_person_email"),
  notes: text("notes"),
  quarter: text("quarter"),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: integer("updated_by"),
});

// Insert schemas
export const insertAccountFunctionalAssignmentSchema = createInsertSchema(accountFunctionalAssignments).omit({ id: true });

export const insertUserSchema = createInsertSchema(users, {
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
}).omit({ id: true });
export const insertTenantSchema = createInsertSchema(tenants).omit({ id: true });
export const insertOpportunitySchema = createInsertSchema(opportunities).omit({ id: true });
export const insertForecastEntrySchema = createInsertSchema(forecastEntries).omit({ id: true });
export const insertForecastTerritorySchema = createInsertSchema(forecastTerritories).omit({ id: true });
export const insertAlertSchema = createInsertSchema(alerts).omit({ id: true });
export const insertActivitySchema = createInsertSchema(activities).omit({ id: true });
export const insertDealNoteSchema = createInsertSchema(dealNotes).omit({ id: true });
export const insertDealHistorySchema = createInsertSchema(dealHistory).omit({ id: true });
export const insertKpiSnapshotSchema = createInsertSchema(kpiSnapshots).omit({ id: true });
export const insertQuotaSchema = createInsertSchema(quotas).omit({ id: true });
export const insertPersonaSchema = createInsertSchema(personas).omit({ id: true });
export const insertDataUploadSchema = createInsertSchema(dataUploads).omit({ id: true });
export const insertRubyActionPlanSchema = createInsertSchema(rubyActionPlans).omit({ id: true });
export const insertForecastSnapshotSchema = createInsertSchema(forecastSnapshots).omit({ id: true });
export const insertForecastBuilderAdjustmentSchema = createInsertSchema(forecastBuilderAdjustments).omit({ id: true });
export const insertForecastBuilderSettingsSchema = createInsertSchema(forecastBuilderSettings).omit({ id: true });

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Tenant = typeof tenants.$inferSelect;
export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type Opportunity = typeof opportunities.$inferSelect;
export type InsertOpportunity = z.infer<typeof insertOpportunitySchema>;
export type ForecastEntry = typeof forecastEntries.$inferSelect;
export type InsertForecastEntry = z.infer<typeof insertForecastEntrySchema>;
export type ForecastTerritory = typeof forecastTerritories.$inferSelect;
export type InsertForecastTerritory = z.infer<typeof insertForecastTerritorySchema>;
export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = z.infer<typeof insertAlertSchema>;
export type Activity = typeof activities.$inferSelect;
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type DealNote = typeof dealNotes.$inferSelect;
export type InsertDealNote = z.infer<typeof insertDealNoteSchema>;
export type DealHistoryEntry = typeof dealHistory.$inferSelect;
export type InsertDealHistoryEntry = z.infer<typeof insertDealHistorySchema>;
export type KpiSnapshot = typeof kpiSnapshots.$inferSelect;
export type InsertKpiSnapshot = z.infer<typeof insertKpiSnapshotSchema>;
export type Quota = typeof quotas.$inferSelect;
export type InsertQuota = z.infer<typeof insertQuotaSchema>;
export type Persona = typeof personas.$inferSelect;
export type InsertPersona = z.infer<typeof insertPersonaSchema>;
export type DataUpload = typeof dataUploads.$inferSelect;
export type InsertDataUpload = z.infer<typeof insertDataUploadSchema>;
export type RubyActionPlan = typeof rubyActionPlans.$inferSelect;
export type InsertRubyActionPlan = z.infer<typeof insertRubyActionPlanSchema>;
export type ForecastSnapshot = typeof forecastSnapshots.$inferSelect;
export type InsertForecastSnapshot = z.infer<typeof insertForecastSnapshotSchema>;
export type ForecastBuilderAdjustment = typeof forecastBuilderAdjustments.$inferSelect;
export type InsertForecastBuilderAdjustment = z.infer<typeof insertForecastBuilderAdjustmentSchema>;
export type ForecastBuilderSettings = typeof forecastBuilderSettings.$inferSelect;
export type InsertForecastBuilderSettings = z.infer<typeof insertForecastBuilderSettingsSchema>;
export type AccountFunctionalAssignment = typeof accountFunctionalAssignments.$inferSelect;
export type InsertAccountFunctionalAssignment = z.infer<typeof insertAccountFunctionalAssignmentSchema>;

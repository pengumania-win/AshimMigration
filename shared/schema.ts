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
  tickerTimeframeValue: integer("ticker_timeframe_value").notNull().default(7),
  tickerTimeframeUnit: text("ticker_timeframe_unit").notNull().default("days"),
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
  accountId: text("account_id"),
  accountAnnualRevenue: real("account_annual_revenue"),
  accountClassification: text("account_classification"),
  accountCountry: text("account_country"),
  accountOwnerId: text("account_owner_id"),
  accountOwnerEmail: text("account_owner_email"),
  accountSubVertical: text("account_sub_vertical"),
  accountTopAccount: boolean("account_top_account"),
  accountTopAccountGtm: boolean("account_top_account_gtm"),
  accountVertical: text("account_vertical"),
  accountRegion: text("account_region"),
  accountGeo: text("account_geo"),
  ultimateParentClassification: text("ultimate_parent_classification"),
  billingCountry: text("billing_country"),
  billingState: text("billing_state"),
  businessPartnerLevel: text("business_partner_level"),
  csd: text("csd"),
  csm: text("csm"),
  focusPartner: boolean("focus_partner"),
  gam: text("gam"),
  gamLookup: text("gam_lookup"),
  globalBpoAccount: boolean("global_bpo_account"),
  parentAccountId: text("parent_account_id"),
  recordTypeId: text("record_type_id"),
  acv: real("acv"),
  bookedIarr: real("booked_iarr"),
  billedIarrUpsidePotential: real("billed_iarr_upside_potential"),
  activeArrPotentialChurn: real("active_arr_potential_churn"),
  activeArrToRenew: real("active_arr_to_renew"),
  subscriptionTcv: real("subscription_tcv"),
  subscriptionTcvUpsidePotential: real("subscription_tcv_upside_potential"),
  totalProfessionalService: real("total_professional_service"),
  totalListPriceProfessionalService: real("total_list_price_professional_service"),
  worstCaseRiskAmount: real("worst_case_risk_amount"),
  segmentReportingQuarterIarrConverted: real("segment_reporting_quarter_iarr_converted"),
  segmentReportingQuarterFcstChurn: real("segment_reporting_quarter_fcst_churn"),
  ownerId: text("owner_id"),
  ownerName: text("owner_name"),
  probability: real("probability"),
  competition: text("competition"),
  recordTypeName: text("record_type_name"),
  campaignId: text("campaign_id"),
  closeWonPendingDate: text("close_won_pending_date"),
  convertedCurrency: text("converted_currency"),
  contractDuration: integer("contract_duration"),
  primaryQuote: text("primary_quote"),
  amendedContract: text("amended_contract"),
  territoryId: text("territory_id"),
  territoryDomain: text("territory_domain"),
  territorySubRegion: text("territory_sub_region"),
  soldToPartner: text("sold_to_partner"),
  soldToPartnerType: text("sold_to_partner_type"),
  tier2Partner: text("tier_2_partner"),
  dealRegistrationPartner: text("deal_registration_partner"),
  dealRegistrationPartnerType: text("deal_registration_partner_type"),
  influencePartner: text("influence_partner"),
  influencePartnerType: text("influence_partner_type"),
  customerType: text("customer_type"),
  leadSource: text("lead_source"),
  pipelineSource: text("pipeline_source"),
  productType: text("product_type"),
  renewalsContribution: text("renewals_contribution"),
  valueDrivers: text("value_drivers"),
  valueDriversOther: text("value_drivers_other"),
  lostReason: text("lost_reason"),
  reportingQuarterIarr: real("reporting_quarter_iarr"),
  billedIarrBestCaseIncremental: real("billed_iarr_best_case_incremental"),
  executiveOpportunitySponsor: text("executive_opportunity_sponsor"),
  renewalSpecialist: text("renewal_specialist"),
  renewalAtRisk: text("renewal_at_risk"),
  renewalNotes: text("renewal_notes"),
  equityQuarterChurn: real("equity_quarter_churn"),
  futureArrToRenew: real("future_arr_to_renew"),
  lateArrToRenew: real("late_arr_to_renew"),
  isPartnerSourced: boolean("is_partner_sourced"),
  renewalRiskAmount: real("renewal_risk_amount"),
  newLogo: text("new_logo"),
  primaryCampaignSource: text("primary_campaign_source"),
  forecastNotes: text("forecast_notes"),
  endorsedDealReg: text("endorsed_deal_reg"),
  renewalStatus: text("renewal_status"),
  preSalesRisksNextSteps: text("pre_sales_risks_next_steps"),
  fullChurnAmount: real("full_churn_amount"),
  contractDurationMonths: integer("contract_duration_months"),
  testingFlag: text("testing_flag"),
  mitigationStatus: text("mitigation_status"),
  preSalesRagStatus: text("pre_sales_rag_status"),
  reportingQuarterUpsell: real("reporting_quarter_upsell"),
  reportingQuarterChurnDownsell: real("reporting_quarter_churn_downsell"),
  mfiTcv: real("mfi_tcv"),
  bestCaseRiskAmount: real("best_case_risk_amount"),
  pipelineQualityInspection: text("pipeline_quality_inspection"),
  managerForecastJudgement: text("manager_forecast_judgement"),
  clariScore: real("clari_score"),
  probabilityClose: real("probability_close"),
  opportunityAge: integer("opportunity_age"),
  createdDate: text("created_date"),
  createdById: text("created_by_id"),
  dealRegStatus: text("deal_reg_status"),
  ultimateParentId: text("ultimate_parent_id"),
  partnerCompanyName: text("partner_company_name"),
  implementationPartner: text("implementation_partner"),
  focusSalesHealthScore: text("focus_sales_health_score"),
  territory: text("territory"),
  ownerRole: text("owner_role"),
  directVsPartner: text("direct_vs_partner"),
  recordType: text("record_type"),
  renewedArr: real("renewed_arr"),
  opportunityNextSteps: text("opportunity_next_steps"),
  executiveComments: text("executive_comments"),
  upsidePotential: real("upside_potential"),
  opportunityCurrency: text("opportunity_currency"),
  mustWin: text("must_win"),
  opportunityOwnerFullName: text("opportunity_owner_full_name"),
  opportunityOwnerEmail: text("opportunity_owner_email"),
  opportunityOwnerRoleName: text("opportunity_owner_role_name"),
  parentDealOppId: text("parent_deal_opp_id"),
  isDeal: boolean("is_deal").default(false),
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
  territoryLevel: text("territory_level").notNull().default("global"),
  allowedNavItems: text("allowed_nav_items").array().notNull().default(sql`ARRAY[]::text[]`),
  allowedAgentIds: integer("allowed_agent_ids").array().notNull().default(sql`ARRAY[]::integer[]`),
  canCreateChallenges: boolean("can_create_challenges").notNull().default(false),
  canManageCampaigns: boolean("can_manage_campaigns").notNull().default(false),
  canEditForecasts: boolean("can_edit_forecasts").notNull().default(true),
  canViewBuilder: boolean("can_view_builder").notNull().default(true),
  actionsOwnOnly: boolean("actions_own_only").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const userPersonaAssignments = pgTable("user_persona_assignments", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  userId: integer("user_id").notNull(),
  personaId: integer("persona_id").notNull(),
  territoryGeo: text("territory_geo"),
  territoryArea: text("territory_area"),
  territoryRegion: text("territory_region"),
  territoryName: text("territory_name"),
  mirrorPersonaIds: integer("mirror_persona_ids").array().notNull().default(sql`ARRAY[]::integer[]`),
  isActive: boolean("is_active").notNull().default(true),
  assignedAt: timestamp("assigned_at").defaultNow(),
  assignedById: integer("assigned_by_id"),
});

export const insertUserPersonaAssignmentSchema = createInsertSchema(userPersonaAssignments).omit({ id: true });
export type UserPersonaAssignment = typeof userPersonaAssignments.$inferSelect;
export type InsertUserPersonaAssignment = z.infer<typeof insertUserPersonaAssignmentSchema>;

export const dataUploads = pgTable("data_uploads", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  dataType: text("data_type").notNull(),
  fileName: text("file_name").notNull(),
  recordCount: integer("record_count").notNull().default(0),
  status: text("status").notNull().default("pending"),
  errorMessage: text("error_message"),
  uploadedBy: integer("uploaded_by"),
  isActive: boolean("is_active").notNull().default(false),
  snapshotId: integer("snapshot_id"),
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
  status: text("status").notNull().default("open"),
  needByDate: text("need_by_date"),
  priority: text("priority"),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: integer("updated_by"),
});

export const billingSegments = pgTable("billing_segments", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  billingSegmentName: text("billing_segment_name"),
  opportunityId: text("opportunity_id").notNull(),
  accountIdLong: text("account_id_long"),
  accountName: text("account_name"),
  ultimateParentIdLong: text("ultimate_parent_id_long"),
  ultimateParentName: text("ultimate_parent_name"),
  ultimateParentClassification: text("ultimate_parent_classification"),
  billingCountry: text("billing_country"),
  billingState: text("billing_state"),
  businessPartnerLevel: text("business_partner_level"),
  csd: text("csd"),
  csm: text("csm"),
  focusPartner: boolean("focus_partner"),
  gam: text("gam"),
  gamLookup: text("gam_lookup"),
  geo: text("geo"),
  globalBpoAccount: boolean("global_bpo_account"),
  parentAccountId: text("parent_account_id"),
  recordTypeId: text("record_type_id"),
  region: text("region"),
  subVertical: text("sub_vertical"),
  topAccount: boolean("top_account"),
  vertical: text("vertical"),
  activeArrPotentialChurn: real("active_arr_potential_churn"),
  activeArrToRenew: real("active_arr_to_renew"),
  amount: real("amount"),
  arrToRenew: real("arr_to_renew"),
  billedArr: real("billed_arr"),
  billedIarr: real("billed_iarr"),
  billedIarrUpsidePotential: real("billed_iarr_upside_potential"),
  bookedIarr: real("booked_iarr"),
  campaignId: text("campaign_id"),
  closeDate: text("close_date"),
  competition: text("competition"),
  contractStartDate: text("contract_start_date"),
  acv: real("acv"),
  bookedArr: real("booked_arr"),
  tcv: real("tcv"),
  customerType: text("customer_type"),
  dealRegistrationPartner: text("deal_registration_partner"),
  dealRegistrationPartnerType: text("deal_registration_partner_type"),
  dealSubType: text("deal_sub_type"),
  dealType: text("deal_type"),
  forecastCategoryName: text("forecast_category_name"),
  influencePartner: text("influence_partner"),
  influencePartnerType: text("influence_partner_type"),
  leadSource: text("lead_source"),
  lostReason: text("lost_reason"),
  ownerId: text("owner_id"),
  ownerName: text("owner_name"),
  pipelineSource: text("pipeline_source"),
  probability: real("probability"),
  productType: text("product_type"),
  recordTypeName: text("record_type_name"),
  renewalsContribution: text("renewals_contribution"),
  soldToPartner: text("sold_to_partner"),
  soldToPartnerType: text("sold_to_partner_type"),
  stageName: text("stage_name"),
  subscriptionTcv: real("subscription_tcv"),
  subscriptionTcvUpsidePotential: real("subscription_tcv_upside_potential"),
  territoryArea: text("territory_area"),
  territoryId: text("territory_id_ref"),
  territoryGeo: text("territory_geo"),
  territoryRegion: text("territory_region"),
  territorySubRegion: text("territory_sub_region"),
  tier2Partner: text("tier_2_partner"),
  totalProfessionalService: real("total_professional_service"),
  type: text("type"),
  valueDrivers: text("value_drivers"),
  valueDriversOther: text("value_drivers_other"),
  worstCaseRiskAmount: real("worst_case_risk_amount"),
  segmentReportingQuarterIarrConverted: real("segment_reporting_quarter_iarr_converted"),
  segmentReportingQuarterGrossIarr: real("segment_reporting_quarter_gross_iarr"),
  segmentReportingQuarterFcstChurn: real("segment_reporting_quarter_fcst_churn"),
  servicesBilledAmount: real("services_billed_amount"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  totalAmount: real("total_amount"),
  period1BillingAmount: real("period1_billing_amount"),
  billingCycle: text("billing_cycle"),
  contractEndDate: text("contract_end_date"),
  duration: integer("duration"),
  renewalExpiryDate: text("renewal_expiry_date"),
  contractDuration: integer("contract_duration"),
  nextStep: text("next_step"),
  closeWonPendingDate: text("close_won_pending_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const opportunitySplits = pgTable("opportunity_splits", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  opportunityId: text("opportunity_id").notNull(),
  role: text("role"),
  splitAmount: real("split_amount"),
  userId: text("user_id"),
  userRegion: text("user_region"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const opportunityLineItems = pgTable("opportunity_line_items", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  opportunityId: text("opportunity_id").notNull(),
  productId: text("product_id"),
  productName: text("product_name"),
  productFamily: text("product_family"),
  businessLine: text("business_line"),
  category: text("category"),
  product: text("product"),
  businessType: text("business_type"),
  unitPrice: real("unit_price"),
  totalPrice: real("total_price"),
  discount: real("discount"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const servicesBudgets = pgTable("services_budgets", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  opportunityId: text("opportunity_id"),
  contractDate: text("contract_date"),
  listPrice: real("list_price"),
  budgetAmount: real("budget_amount"),
  totalBudgetAmount: real("total_budget_amount"),
  renewalsContribution: text("renewals_contribution"),
  practice: text("practice"),
  budgetStatus: text("budget_status"),
  createdAt: timestamp("created_at").defaultNow(),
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

export const historicalCloseData = pgTable("historical_close_data", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  closeDate: text("close_date").notNull(),
  dailyPct: real("daily_pct").notNull(),
  dailyAmount: real("daily_amount").notNull(),
  quarter: text("quarter"),
  dayOfQuarter: integer("day_of_quarter"),
  source: text("source").default("manual"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const historicalQuarterCurve = pgTable("historical_quarter_curve", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  dayOfQuarter: integer("day_of_quarter").notNull(),
  cumulativePct: real("cumulative_pct").notNull(),
  avgDailyPct: real("avg_daily_pct").notNull(),
  quarterCount: integer("quarter_count").notNull().default(1),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const opportunitySnapshots = pgTable("opportunity_snapshots", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  snapshotName: text("snapshot_name").notNull(),
  snapshotDate: timestamp("snapshot_date").defaultNow(),
  recordCount: integer("record_count").notNull().default(0),
  data: jsonb("data").notNull(),
  uploadId: integer("upload_id"),
});

export const insertOpportunitySnapshotSchema = createInsertSchema(opportunitySnapshots).omit({ id: true });

export const insertHistoricalCloseDataSchema = createInsertSchema(historicalCloseData).omit({ id: true });
export const insertHistoricalQuarterCurveSchema = createInsertSchema(historicalQuarterCurve).omit({ id: true });

export const insertBillingSegmentSchema = createInsertSchema(billingSegments).omit({ id: true });
export const insertOpportunitySplitSchema = createInsertSchema(opportunitySplits).omit({ id: true });
export const insertOpportunityLineItemSchema = createInsertSchema(opportunityLineItems).omit({ id: true });
export const insertServicesBudgetSchema = createInsertSchema(servicesBudgets).omit({ id: true });

export const accountArrData = pgTable("account_arr_data", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  sfdcUltimateParentAccountId: text("sfdc_ultimate_parent_account_id"),
  accountUltimateParentName: text("account_ultimate_parent_name"),
  accountSfdcId: text("account_sfdc_id"),
  accountName: text("account_name"),
  opportunityId: text("opportunity_id"),
  geo: text("geo"),
  area: text("area"),
  region: text("region"),
  territoryName: text("territory_name"),
  arrCc: real("arr_cc"),
  ae: text("ae"),
  csm: text("csm"),
  tam: text("tam"),
  execSponsor: text("exec_sponsor"),
});

export const insertAccountArrDataSchema = createInsertSchema(accountArrData).omit({ id: true });

export const accountProductData = pgTable("account_product_data", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  accountUltimateParentName: text("account_ultimate_parent_name"),
  ultimateParentAccountId: text("ultimate_parent_account_id"),
  total4qArr: real("total_4q_arr"),
  rpaUnattended: real("rpa_unattended"),
  rpaUser: real("rpa_user"),
  ai: real("ai"),
  applicationTesting: real("application_testing"),
  support: real("support"),
  other: real("other"),
});

export const insertAccountProductDataSchema = createInsertSchema(accountProductData).omit({ id: true });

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
export type BillingSegment = typeof billingSegments.$inferSelect;
export type InsertBillingSegment = z.infer<typeof insertBillingSegmentSchema>;
export type OpportunitySplit = typeof opportunitySplits.$inferSelect;
export type InsertOpportunitySplit = z.infer<typeof insertOpportunitySplitSchema>;
export type OpportunityLineItem = typeof opportunityLineItems.$inferSelect;
export type InsertOpportunityLineItem = z.infer<typeof insertOpportunityLineItemSchema>;
export type ServicesBudget = typeof servicesBudgets.$inferSelect;
export type InsertServicesBudget = z.infer<typeof insertServicesBudgetSchema>;
export type HistoricalCloseData = typeof historicalCloseData.$inferSelect;
export type InsertHistoricalCloseData = z.infer<typeof insertHistoricalCloseDataSchema>;
export type HistoricalQuarterCurve = typeof historicalQuarterCurve.$inferSelect;
export type InsertHistoricalQuarterCurve = z.infer<typeof insertHistoricalQuarterCurveSchema>;
export type OpportunitySnapshot = typeof opportunitySnapshots.$inferSelect;
export type InsertOpportunitySnapshot = z.infer<typeof insertOpportunitySnapshotSchema>;
export type AccountArrData = typeof accountArrData.$inferSelect;
export type InsertAccountArrData = z.infer<typeof insertAccountArrDataSchema>;
export type AccountProductData = typeof accountProductData.$inferSelect;
export type InsertAccountProductData = z.infer<typeof insertAccountProductDataSchema>;

export const snapshotSchedules = pgTable("snapshot_schedules", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  fiscalWeek: text("fiscal_week").notNull(),
  frequencyMinutes: integer("frequency_minutes").notNull().default(1440),
  enabled: boolean("enabled").notNull().default(true),
  lastRun: timestamp("last_run"),
  nextRun: timestamp("next_run"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSnapshotScheduleSchema = createInsertSchema(snapshotSchedules).omit({ id: true });
export type SnapshotSchedule = typeof snapshotSchedules.$inferSelect;
export type InsertSnapshotSchedule = z.infer<typeof insertSnapshotScheduleSchema>;

export const dealComments = pgTable("deal_comments", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  accountKey: text("account_key").notNull(),
  content: text("content").notNull(),
  authorId: integer("author_id").notNull(),
  authorName: text("author_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDealCommentSchema = createInsertSchema(dealComments).omit({ id: true });
export type DealComment = typeof dealComments.$inferSelect;
export type InsertDealComment = z.infer<typeof insertDealCommentSchema>;

export const dealActions = pgTable("deal_actions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  accountKey: text("account_key").notNull(),
  title: text("title").notNull(),
  assignedTo: text("assigned_to").notNull(),
  assignedToEmail: text("assigned_to_email"),
  assignedToWorkerId: text("assigned_to_worker_id"),
  status: text("status").notNull().default("open"),
  dueDate: text("due_date"),
  needByDate: text("need_by_date"),
  priority: text("priority"),
  createdById: integer("created_by_id").notNull(),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertDealActionSchema = createInsertSchema(dealActions).omit({ id: true });
export type DealAction = typeof dealActions.$inferSelect;
export type InsertDealAction = z.infer<typeof insertDealActionSchema>;

export const agentActionTemplates = pgTable("agent_action_templates", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull().default("general"),
  agentType: text("agent_type").notNull().default("account"),
  promptInstructions: text("prompt_instructions").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  allowedPersonaIds: integer("allowed_persona_ids").array().notNull().default(sql`ARRAY[]::integer[]`),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAgentActionTemplateSchema = createInsertSchema(agentActionTemplates).omit({ id: true });
export type AgentActionTemplate = typeof agentActionTemplates.$inferSelect;
export type InsertAgentActionTemplate = z.infer<typeof insertAgentActionTemplateSchema>;

export const agentActionRuns = pgTable("agent_action_runs", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  templateId: integer("template_id").notNull(),
  templateName: text("template_name").notNull(),
  targetType: text("target_type").notNull(),
  targetKey: text("target_key").notNull(),
  targetName: text("target_name").notNull(),
  contextJson: jsonb("context_json"),
  outputText: text("output_text").notNull().default(""),
  status: text("status").notNull().default("completed"),
  createdById: integer("created_by_id").notNull(),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAgentActionRunSchema = createInsertSchema(agentActionRuns).omit({ id: true });
export type AgentActionRun = typeof agentActionRuns.$inferSelect;
export type InsertAgentActionRun = z.infer<typeof insertAgentActionRunSchema>;

export const userAgents = pgTable("user_agents", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  userId: integer("user_id").notNull(),
  parentTemplateId: integer("parent_template_id"),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  customPrompt: text("custom_prompt").notNull().default(""),
  tools: text("tools").array().notNull().default(sql`'{}'::text[]`),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserAgentSchema = createInsertSchema(userAgents).omit({ id: true });
export type UserAgent = typeof userAgents.$inferSelect;
export type InsertUserAgent = z.infer<typeof insertUserAgentSchema>;

export const employees = pgTable("employees", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  country: text("country"),
  workerId: text("worker_id"),
  fullName: text("full_name"),
  workerStatus: text("worker_status"),
  workerType: text("worker_type"),
  businessTitle: text("business_title"),
  jobTitle: text("job_title"),
  jobProfile: text("job_profile"),
  jobFamily: text("job_family"),
  jobFamilyGroup: text("job_family_group"),
  jobLevel: text("job_level"),
  managementChainLevel03: text("management_chain_level_03"),
  managementChainLevel04: text("management_chain_level_04"),
  managementChainLevel05: text("management_chain_level_05"),
  managementChainLevel06: text("management_chain_level_06"),
  managementChainLevel07: text("management_chain_level_07"),
  managementChainLevel08: text("management_chain_level_08"),
  managementChainLevel09: text("management_chain_level_09"),
  emailPrimaryWork: text("email_primary_work"),
});

export const insertEmployeeSchema = createInsertSchema(employees).omit({ id: true });
export type Employee = typeof employees.$inferSelect;
export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;

export const sellMoreItems = pgTable("sell_more_items", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  agentRunId: integer("agent_run_id"),
  templateId: integer("template_id"),
  templateName: text("template_name").notNull().default(""),
  accountName: text("account_name").notNull(),
  accountId: text("account_id").notNull(),
  accountArr: real("account_arr"),
  accountAiPercent: real("account_ai_percent"),
  accountAppTestPercent: real("account_app_test_percent"),
  campaignId: integer("campaign_id"),
  actionType: text("action_type").notNull().default("general"),
  assignedToName: text("assigned_to_name"),
  assignedToAe: text("assigned_to_ae"),
  recipientEmails: text("recipient_emails"),
  messageSubject: text("message_subject").notNull().default(""),
  messageBody: text("message_body").notNull().default(""),
  status: text("status").notNull().default("pending_review"),
  reviewedById: integer("reviewed_by_id"),
  reviewedByName: text("reviewed_by_name"),
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
  createdById: integer("created_by_id").notNull(),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSellMoreItemSchema = createInsertSchema(sellMoreItems).omit({ id: true });
export type SellMoreItem = typeof sellMoreItems.$inferSelect;
export type InsertSellMoreItem = z.infer<typeof insertSellMoreItemSchema>;

export const sellMoreCampaigns = pgTable("sell_more_campaigns", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  command: text("command").notNull(),
  actionType: text("action_type").notNull().default("general"),
  parsedCriteria: text("parsed_criteria"),
  status: text("status").notNull().default("active"),
  itemCount: integer("item_count").notNull().default(0),
  approvedCount: integer("approved_count").notNull().default(0),
  rejectedCount: integer("rejected_count").notNull().default(0),
  assignees: text("assignees").array(),
  gamify: boolean("gamify").default(false),
  createdById: integer("created_by_id").notNull(),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSellMoreCampaignSchema = createInsertSchema(sellMoreCampaigns).omit({ id: true });
export type SellMoreCampaign = typeof sellMoreCampaigns.$inferSelect;
export type InsertSellMoreCampaign = z.infer<typeof insertSellMoreCampaignSchema>;

export const salesChallenges = pgTable("sales_challenges", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  metric: text("metric").notNull(),
  metricLabel: text("metric_label").notNull(),
  targetValue: real("target_value").notNull(),
  challengeType: text("challenge_type").notNull().default("individual"),
  status: text("status").notNull().default("active"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  badgeEmoji: text("badge_emoji").notNull().default("🏆"),
  badgeName: text("badge_name").notNull().default("Champion"),
  createdById: integer("created_by_id").notNull(),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSalesChallengeSchema = createInsertSchema(salesChallenges).omit({ id: true });
export type SalesChallenge = typeof salesChallenges.$inferSelect;
export type InsertSalesChallenge = z.infer<typeof insertSalesChallengeSchema>;

export const challengeParticipants = pgTable("challenge_participants", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  challengeId: integer("challenge_id").notNull(),
  tenantId: integer("tenant_id").notNull(),
  userId: integer("user_id").notNull(),
  userName: text("user_name").notNull(),
  currentValue: real("current_value").notNull().default(0),
  targetValue: real("target_value").notNull(),
  rank: integer("rank"),
  badgeEarned: boolean("badge_earned").notNull().default(false),
  joinedAt: timestamp("joined_at").defaultNow(),
  lastUpdatedAt: timestamp("last_updated_at").defaultNow(),
});

export const insertChallengeParticipantSchema = createInsertSchema(challengeParticipants).omit({ id: true });
export type ChallengeParticipant = typeof challengeParticipants.$inferSelect;
export type InsertChallengeParticipant = z.infer<typeof insertChallengeParticipantSchema>;

export const swatTeams = pgTable("swat_teams", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  accountName: text("account_name").notNull(),
  accountId: text("account_id"),
  title: text("title").notNull(),
  status: text("status").notNull().default("YELLOW"),
  clientSentiment: text("client_sentiment").notNull().default("neutral"),
  executiveSponsor: text("executive_sponsor"),
  executiveBrief: text("executive_brief"),
  executiveAsk: text("executive_ask"),
  phase: text("phase").notNull().default("Phase 1"),
  phaseGoLiveDate: timestamp("phase_go_live_date"),
  isActive: boolean("is_active").notNull().default(true),
  createdById: integer("created_by_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSwatTeamSchema = createInsertSchema(swatTeams).omit({ id: true });
export type SwatTeam = typeof swatTeams.$inferSelect;
export type InsertSwatTeam = z.infer<typeof insertSwatTeamSchema>;

export const swatWorkstreams = pgTable("swat_workstreams", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  swatTeamId: integer("swat_team_id").notNull(),
  title: text("title").notNull(),
  ownerName: text("owner_name").notNull(),
  ownerRole: text("owner_role"),
  status: text("status").notNull().default("in_progress"),
  targetDate: timestamp("target_date"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSwatWorkstreamSchema = createInsertSchema(swatWorkstreams).omit({ id: true });
export type SwatWorkstream = typeof swatWorkstreams.$inferSelect;
export type InsertSwatWorkstream = z.infer<typeof insertSwatWorkstreamSchema>;

export const swatTasks = pgTable("swat_tasks", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  swatTeamId: integer("swat_team_id").notNull(),
  workstreamId: integer("workstream_id").notNull(),
  title: text("title").notNull(),
  assigneeName: text("assignee_name"),
  assigneeRole: text("assignee_role"),
  status: text("status").notNull().default("not_started"),
  dueDate: timestamp("due_date"),
  needByDate: text("need_by_date"),
  priority: text("priority"),
  completedAt: timestamp("completed_at"),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSwatTaskSchema = createInsertSchema(swatTasks).omit({ id: true });
export type SwatTask = typeof swatTasks.$inferSelect;
export type InsertSwatTask = z.infer<typeof insertSwatTaskSchema>;

export const swatRisks = pgTable("swat_risks", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  swatTeamId: integer("swat_team_id").notNull(),
  title: text("title").notNull(),
  severity: text("severity").notNull().default("medium"),
  execOwner: text("exec_owner").notNull(),
  status: text("status").notNull().default("open"),
  mitigationPlan: text("mitigation_plan"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSwatRiskSchema = createInsertSchema(swatRisks).omit({ id: true });
export type SwatRisk = typeof swatRisks.$inferSelect;
export type InsertSwatRisk = z.infer<typeof insertSwatRiskSchema>;

export const swatMembers = pgTable("swat_members", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  swatTeamId: integer("swat_team_id").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  department: text("department"),
  email: text("email"),
  isLead: boolean("is_lead").notNull().default(false),
  joinedAt: timestamp("joined_at").defaultNow(),
});

export const insertSwatMemberSchema = createInsertSchema(swatMembers).omit({ id: true });
export type SwatMember = typeof swatMembers.$inferSelect;
export type InsertSwatMember = z.infer<typeof insertSwatMemberSchema>;

export const swatUpdates = pgTable("swat_updates", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  swatTeamId: integer("swat_team_id").notNull(),
  summary: text("summary").notNull(),
  statusAtUpdate: text("status_at_update").notNull(),
  sentimentAtUpdate: text("sentiment_at_update").notNull(),
  isAiGenerated: boolean("is_ai_generated").notNull().default(false),
  createdById: integer("created_by_id"),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSwatUpdateSchema = createInsertSchema(swatUpdates).omit({ id: true });
export type SwatUpdate = typeof swatUpdates.$inferSelect;
export type InsertSwatUpdate = z.infer<typeof insertSwatUpdateSchema>;

export const territoryOwners = pgTable("territory_owners", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  email: text("email").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  geo: text("geo"),
  area: text("area"),
  region: text("region"),
});

export const insertTerritoryOwnerSchema = createInsertSchema(territoryOwners).omit({ id: true });
export type TerritoryOwner = typeof territoryOwners.$inferSelect;
export type InsertTerritoryOwner = z.infer<typeof insertTerritoryOwnerSchema>;

export const forecastCallHistory = pgTable("forecast_call_history", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  quarter: text("quarter").notNull(),
  callAmount: integer("call_amount").notNull(),
  closedWon: integer("closed_won").notNull().default(0),
  committed: integer("committed").notNull().default(0),
  probable: integer("probable").notNull().default(0),
  upside: integer("upside").notNull().default(0),
  territoryScope: text("territory_scope").notNull().default("All"),
  geoScope: text("geo_scope").array(),
  areaScope: text("area_scope").array(),
  regionScope: text("region_scope").array(),
  keyDeals: text("key_deals"),
  assumptions: text("assumptions"),
  submittedById: integer("submitted_by_id"),
  submittedByName: text("submitted_by_name"),
  submittedAt: timestamp("submitted_at").defaultNow(),
});

export const insertForecastCallHistorySchema = createInsertSchema(forecastCallHistory).omit({ id: true });
export type ForecastCallHistory = typeof forecastCallHistory.$inferSelect;
export type InsertForecastCallHistory = z.infer<typeof insertForecastCallHistorySchema>;

export const accountSalesPlans = pgTable("account_sales_plans", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  accountKey: text("account_key").notNull(),
  accountName: text("account_name").notNull(),
  thesisBullets: text("thesis_bullets").array().notNull().default(sql`ARRAY[]::text[]`),
  targetOutcome: text("target_outcome"),
  valuePlays: jsonb("value_plays").notNull().default(sql`'[]'::jsonb`),
  risks: jsonb("risks").notNull().default(sql`'[]'::jsonb`),
  thirtyDayObjective: text("thirty_day_objective"),
  updatedById: integer("updated_by_id"),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAccountSalesPlanSchema = createInsertSchema(accountSalesPlans).omit({ id: true });
export type AccountSalesPlan = typeof accountSalesPlans.$inferSelect;
export type InsertAccountSalesPlan = z.infer<typeof insertAccountSalesPlanSchema>;

export const salesPlays = pgTable("sales_plays", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  createdById: integer("created_by_id").notNull(),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSalesPlaySchema = createInsertSchema(salesPlays).omit({ id: true });
export type SalesPlay = typeof salesPlays.$inferSelect;
export type InsertSalesPlay = z.infer<typeof insertSalesPlaySchema>;

export const accountSalesPlaySelections = pgTable("account_sales_play_selections", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  accountKey: text("account_key").notNull(),
  salesPlayId: integer("sales_play_id").notNull(),
  isRelevant: boolean("is_relevant").notNull().default(true),
  likelySuccessful: boolean("likely_successful"),
  comment: text("comment"),
  selectedById: integer("selected_by_id"),
  selectedByName: text("selected_by_name"),
  selectedAt: timestamp("selected_at").defaultNow(),
});

export const insertAccountSalesPlaySelectionSchema = createInsertSchema(accountSalesPlaySelections).omit({ id: true });
export type AccountSalesPlaySelection = typeof accountSalesPlaySelections.$inferSelect;
export type InsertAccountSalesPlaySelection = z.infer<typeof insertAccountSalesPlaySelectionSchema>;

export const qmiSessions = pgTable("qmi_sessions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  userId: integer("user_id").notNull(),
  userName: text("user_name").notNull(),
  territory: text("territory"),
  area: text("area"),
  geo: text("geo"),
  status: text("status").notNull().default("in_progress"),
  summary: text("summary"),
  themes: jsonb("themes").notNull().default(sql`'[]'::jsonb`),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertQmiSessionSchema = createInsertSchema(qmiSessions).omit({ id: true });
export type QmiSession = typeof qmiSessions.$inferSelect;
export type InsertQmiSession = z.infer<typeof insertQmiSessionSchema>;

export const qmiMessages = pgTable("qmi_messages", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  sessionId: integer("session_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertQmiMessageSchema = createInsertSchema(qmiMessages).omit({ id: true });
export type QmiMessage = typeof qmiMessages.$inferSelect;
export type InsertQmiMessage = z.infer<typeof insertQmiMessageSchema>;

export const adhocDashboards = pgTable("adhoc_dashboards", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  userId: integer("user_id").notNull(),
  name: text("name").notNull().default("My Dashboard"),
  widgets: jsonb("widgets").notNull().default(sql`'[]'::jsonb`),
  layout: jsonb("layout").notNull().default(sql`'[]'::jsonb`),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertAdhocDashboardSchema = createInsertSchema(adhocDashboards).omit({ id: true });
export type AdhocDashboard = typeof adhocDashboards.$inferSelect;
export type InsertAdhocDashboard = z.infer<typeof insertAdhocDashboardSchema>;

export const dealCoachingSessions = pgTable("deal_coaching_sessions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  tenantId: integer("tenant_id").notNull(),
  userId: integer("user_id").notNull(),
  opportunityId: integer("opportunity_id").notNull(),
  opportunityName: text("opportunity_name"),
  accountName: text("account_name"),
  dealAmount: real("deal_amount"),
  agentType: text("agent_type").notNull().default("deal_coach"),
  status: text("status").notNull().default("in_progress"),
  scorecard: jsonb("scorecard"),
  likelihoodScore: integer("likelihood_score"),
  coachingTheme: text("coaching_theme"),
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const insertDealCoachingSessionSchema = createInsertSchema(dealCoachingSessions).omit({ id: true });
export type DealCoachingSession = typeof dealCoachingSessions.$inferSelect;
export type InsertDealCoachingSession = z.infer<typeof insertDealCoachingSessionSchema>;

export const dealCoachingMessages = pgTable("deal_coaching_messages", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  sessionId: integer("session_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDealCoachingMessageSchema = createInsertSchema(dealCoachingMessages).omit({ id: true });
export type DealCoachingMessage = typeof dealCoachingMessages.$inferSelect;
export type InsertDealCoachingMessage = z.infer<typeof insertDealCoachingMessageSchema>;

export * from "./models/chat";

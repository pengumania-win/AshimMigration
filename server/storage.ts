import { eq, and, sql, desc } from "drizzle-orm";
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
  type Persona, type InsertPersona,
  type DataUpload, type InsertDataUpload,
  type ForecastSnapshot, type InsertForecastSnapshot,
  type RubyActionPlan, type InsertRubyActionPlan,
  type ForecastBuilderAdjustment, type InsertForecastBuilderAdjustment,
  type ForecastBuilderSettings, type InsertForecastBuilderSettings,
  type AccountFunctionalAssignment, type InsertAccountFunctionalAssignment,
  type BillingSegment, type InsertBillingSegment,
  type OpportunitySplit, type InsertOpportunitySplit,
  type OpportunityLineItem, type InsertOpportunityLineItem,
  type ServicesBudget, type InsertServicesBudget,
  type HistoricalCloseData, type InsertHistoricalCloseData,
  type HistoricalQuarterCurve, type InsertHistoricalQuarterCurve,
  type OpportunitySnapshot, type InsertOpportunitySnapshot,
  type AccountArrData, type InsertAccountArrData,
  type AccountProductData, type InsertAccountProductData,
  type SnapshotSchedule, type InsertSnapshotSchedule,
  type DealComment, type InsertDealComment,
  type DealAction, type InsertDealAction,
  type AgentActionTemplate, type InsertAgentActionTemplate,
  type AgentActionRun, type InsertAgentActionRun,
  type UserAgent, type InsertUserAgent,
  type Employee, type InsertEmployee,
  type SellMoreItem, type InsertSellMoreItem,
  type SellMoreCampaign, type InsertSellMoreCampaign,
  type SalesChallenge, type InsertSalesChallenge,
  type ChallengeParticipant, type InsertChallengeParticipant,
  type UserPersonaAssignment, type InsertUserPersonaAssignment,
  type SwatTeam, type InsertSwatTeam,
  type SwatWorkstream, type InsertSwatWorkstream,
  type SwatTask, type InsertSwatTask,
  type SwatRisk, type InsertSwatRisk,
  type SwatMember, type InsertSwatMember,
  type SwatUpdate, type InsertSwatUpdate,
  type ForecastCallHistory, type InsertForecastCallHistory,
  type TerritoryOwner, type InsertTerritoryOwner,
  type AccountSalesPlan, type InsertAccountSalesPlan,
  type SalesPlay, type InsertSalesPlay,
  type AccountSalesPlaySelection, type InsertAccountSalesPlaySelection,
  type QmiSession, type InsertQmiSession,
  type QmiMessage, type InsertQmiMessage,
  type AdhocDashboard, type InsertAdhocDashboard,
  type DealCoachingSession, type InsertDealCoachingSession,
  type DealCoachingMessage, type InsertDealCoachingMessage,
  users, tenants, opportunities, forecastEntries, forecastTerritories,
  alerts, activities, dealNotes, dealHistory, kpiSnapshots, quotas,
  personas, dataUploads, rubyActionPlans, forecastSnapshots,
  forecastBuilderAdjustments, forecastBuilderSettings, accountFunctionalAssignments,
  billingSegments, opportunitySplits, opportunityLineItems, servicesBudgets,
  historicalCloseData, historicalQuarterCurve, opportunitySnapshots, accountArrData,
  accountProductData,
  snapshotSchedules, dealComments, dealActions, agentActionTemplates, agentActionRuns, userAgents,
  employees,
  sellMoreItems,
  sellMoreCampaigns,
  salesChallenges,
  challengeParticipants,
  userPersonaAssignments,
  swatTeams, swatWorkstreams, swatTasks, swatRisks, swatMembers, swatUpdates,
  forecastCallHistory,
  territoryOwners,
  accountSalesPlans,
  salesPlays,
  accountSalesPlaySelections,
  qmiSessions,
  qmiMessages,
  adhocDashboards,
  dealCoachingSessions,
  dealCoachingMessages,
} from "@shared/schema";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle(pool, { schema });

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUsersByTenant(tenantId: number): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, data: Partial<User>): Promise<User | undefined>;
  deleteUser(id: number): Promise<void>;
  createTenant(tenant: InsertTenant): Promise<Tenant>;
  getTenant(id: number): Promise<Tenant | undefined>;
  updateTenant(id: number, data: Partial<Tenant>): Promise<Tenant | undefined>;
  getOpportunities(tenantId: number): Promise<Opportunity[]>;
  getOpportunity(id: number): Promise<Opportunity | undefined>;
  createOpportunity(opp: InsertOpportunity): Promise<Opportunity>;
  upsertOpportunity(opp: InsertOpportunity): Promise<Opportunity>;
  bulkUpsertOpportunities(opps: InsertOpportunity[]): Promise<number>;
  updateOpportunity(id: number, data: Partial<Opportunity>): Promise<Opportunity | undefined>;
  deleteOpportunitiesByTenant(tenantId: number): Promise<number>;
  getForecastTerritories(tenantId: number): Promise<ForecastTerritory[]>;
  createForecastTerritory(territory: InsertForecastTerritory): Promise<ForecastTerritory>;
  deleteForecastTerritoriesByTenant(tenantId: number): Promise<number>;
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
  deleteKpiSnapshotsByTenant(tenantId: number): Promise<number>;
  getQuotas(tenantId: number): Promise<Quota[]>;
  createQuota(quota: InsertQuota): Promise<Quota>;
  updateQuota(id: number, data: Partial<Quota>): Promise<Quota | undefined>;
  deleteQuotasByTenant(tenantId: number): Promise<number>;
  getPersonas(tenantId: number): Promise<Persona[]>;
  getPersona(id: number): Promise<Persona | undefined>;
  createPersona(persona: InsertPersona): Promise<Persona>;
  updatePersona(id: number, data: Partial<Persona>): Promise<Persona | undefined>;
  deletePersona(id: number): Promise<void>;
  getDataUploads(tenantId: number): Promise<DataUpload[]>;
  createDataUpload(upload: InsertDataUpload): Promise<DataUpload>;
  updateDataUpload(id: number, data: Partial<DataUpload>): Promise<DataUpload | undefined>;
  getRubyActionPlans(tenantId: number): Promise<RubyActionPlan[]>;
  getRubyActionPlanByAccount(tenantId: number, ultimateParentIdLong: string): Promise<RubyActionPlan | undefined>;
  upsertRubyActionPlan(plan: InsertRubyActionPlan): Promise<RubyActionPlan>;
  updateRubyActionPlan(id: number, data: Partial<RubyActionPlan>): Promise<RubyActionPlan | undefined>;
  deleteRubyActionPlansByTenant(tenantId: number): Promise<number>;
  getForecastSnapshots(tenantId: number): Promise<ForecastSnapshot[]>;
  createForecastSnapshot(snapshot: InsertForecastSnapshot): Promise<ForecastSnapshot>;
  getForecastSnapshot(id: number): Promise<ForecastSnapshot | undefined>;
  deleteForecastSnapshotsByTenant(tenantId: number): Promise<number>;
  deleteForecastSnapshot(id: number, tenantId: number): Promise<boolean>;
  getBuilderAdjustments(tenantId: number, quarter: string): Promise<ForecastBuilderAdjustment[]>;
  upsertBuilderAdjustment(adj: InsertForecastBuilderAdjustment): Promise<ForecastBuilderAdjustment>;
  getBuilderSettings(tenantId: number, quarter: string): Promise<ForecastBuilderSettings | undefined>;
  upsertBuilderSettings(settings: InsertForecastBuilderSettings): Promise<ForecastBuilderSettings>;
  getAccountFunctionalAssignments(tenantId: number, quarter?: string): Promise<AccountFunctionalAssignment[]>;
  getAccountFunctionalAssignmentsByAccount(tenantId: number, accountKey: string): Promise<AccountFunctionalAssignment[]>;
  getAccountFunctionalAssignmentsByPerson(tenantId: number, personEmail: string): Promise<AccountFunctionalAssignment[]>;
  upsertAccountFunctionalAssignment(assignment: InsertAccountFunctionalAssignment): Promise<AccountFunctionalAssignment>;
  deleteAccountFunctionalAssignment(id: number, tenantId: number): Promise<boolean>;

  getBillingSegments(tenantId: number): Promise<BillingSegment[]>;
  getBillingSegmentsByOpportunity(tenantId: number, opportunityId: string): Promise<BillingSegment[]>;
  upsertBillingSegment(segment: InsertBillingSegment): Promise<BillingSegment>;
  deleteBillingSegmentsByTenant(tenantId: number): Promise<number>;

  getOpportunitySplits(tenantId: number, opportunityId: string): Promise<OpportunitySplit[]>;
  upsertOpportunitySplit(split: InsertOpportunitySplit): Promise<OpportunitySplit>;
  deleteOpportunitySplitsByTenant(tenantId: number): Promise<number>;

  getOpportunityLineItems(tenantId: number, opportunityId: string): Promise<OpportunityLineItem[]>;
  upsertOpportunityLineItem(item: InsertOpportunityLineItem): Promise<OpportunityLineItem>;
  deleteOpportunityLineItemsByTenant(tenantId: number): Promise<number>;

  getServicesBudgets(tenantId: number): Promise<ServicesBudget[]>;
  upsertServicesBudget(budget: InsertServicesBudget): Promise<ServicesBudget>;
  deleteServicesBudgetsByTenant(tenantId: number): Promise<number>;

  getHistoricalCloseData(tenantId: number): Promise<HistoricalCloseData[]>;
  bulkInsertHistoricalCloseData(records: InsertHistoricalCloseData[]): Promise<number>;
  deleteHistoricalCloseDataByTenant(tenantId: number): Promise<number>;
  getHistoricalQuarterCurve(tenantId: number): Promise<HistoricalQuarterCurve[]>;
  replaceHistoricalQuarterCurve(tenantId: number, curves: InsertHistoricalQuarterCurve[]): Promise<number>;
  createOpportunitySnapshot(tenantId: number, snapshotName: string, uploadId?: number): Promise<OpportunitySnapshot>;
  getOpportunitySnapshots(tenantId: number): Promise<OpportunitySnapshot[]>;
  getOpportunitySnapshot(id: number, tenantId: number): Promise<OpportunitySnapshot | undefined>;
  deleteOpportunitySnapshot(id: number, tenantId: number): Promise<void>;
  activateUpload(uploadId: number, tenantId: number): Promise<void>;
  deactivateUploadsByType(tenantId: number, dataType: string): Promise<void>;
  getUploadById(id: number, tenantId: number): Promise<DataUpload | undefined>;
  createAccountArrSnapshot(tenantId: number, name: string, data: any[]): Promise<OpportunitySnapshot>;
  getAccountArrData(tenantId: number): Promise<AccountArrData[]>;
  bulkInsertAccountArrData(records: InsertAccountArrData[]): Promise<number>;
  deleteAccountArrDataByTenant(tenantId: number): Promise<number>;
  getAccountProductData(tenantId: number): Promise<AccountProductData[]>;
  bulkInsertAccountProductData(data: InsertAccountProductData[]): Promise<number>;
  deleteAccountProductDataByTenant(tenantId: number): Promise<void>;
  getEmployees(tenantId: number): Promise<Employee[]>;
  bulkInsertEmployees(records: InsertEmployee[]): Promise<number>;
  deleteEmployeesByTenant(tenantId: number): Promise<number>;
  getSnapshotSchedules(tenantId: number): Promise<SnapshotSchedule[]>;
  upsertSnapshotSchedule(data: InsertSnapshotSchedule): Promise<SnapshotSchedule>;
  deleteSnapshotSchedule(id: number, tenantId: number): Promise<void>;
  updateSnapshotScheduleLastRun(id: number): Promise<void>;
  getDealComments(tenantId: number, accountKey: string): Promise<DealComment[]>;
  createDealComment(comment: InsertDealComment): Promise<DealComment>;
  getDealActions(tenantId: number, accountKey: string): Promise<DealAction[]>;
  getAllDealActions(tenantId: number): Promise<DealAction[]>;
  getAllDealComments(tenantId: number): Promise<DealComment[]>;
  createDealAction(action: InsertDealAction): Promise<DealAction>;
  updateDealAction(id: number, tenantId: number, data: Partial<DealAction>): Promise<DealAction | undefined>;

  getAgentActionTemplates(tenantId: number): Promise<AgentActionTemplate[]>;
  getAgentActionTemplate(id: number, tenantId: number): Promise<AgentActionTemplate | undefined>;
  createAgentActionTemplate(template: InsertAgentActionTemplate): Promise<AgentActionTemplate>;
  updateAgentActionTemplate(id: number, tenantId: number, data: Partial<AgentActionTemplate>): Promise<AgentActionTemplate | undefined>;
  deleteAgentActionTemplate(id: number, tenantId: number): Promise<boolean>;
  getAgentActionRuns(tenantId: number, targetType: string, targetKey: string): Promise<AgentActionRun[]>;
  createAgentActionRun(run: InsertAgentActionRun): Promise<AgentActionRun>;
  getUserAgents(tenantId: number, userId: number): Promise<UserAgent[]>;
  getAllUserAgentsForTenant(tenantId: number): Promise<(UserAgent & { userFirstName?: string; userLastName?: string; userEmail?: string })[]>;
  getUserAgent(id: number, tenantId: number, userId: number): Promise<UserAgent | undefined>;
  getUserAgentByTenant(id: number, tenantId: number): Promise<UserAgent | undefined>;
  createUserAgent(agent: InsertUserAgent): Promise<UserAgent>;
  updateUserAgent(id: number, tenantId: number, userId: number, data: Partial<UserAgent>): Promise<UserAgent | undefined>;
  updateUserAgentByTenant(id: number, tenantId: number, data: Partial<UserAgent>): Promise<UserAgent | undefined>;
  deleteUserAgent(id: number, tenantId: number, userId: number): Promise<boolean>;
  getSellMoreItems(tenantId: number): Promise<SellMoreItem[]>;
  getSellMoreItem(id: number, tenantId: number): Promise<SellMoreItem | undefined>;
  createSellMoreItem(item: InsertSellMoreItem): Promise<SellMoreItem>;
  updateSellMoreItemStatus(id: number, tenantId: number, status: string, reviewedById: number, reviewedByName: string, reviewNotes?: string, recipientEmails?: string): Promise<SellMoreItem | undefined>;
  deleteSellMoreItem(id: number, tenantId: number): Promise<void>;
  getSellMoreCampaignItems(campaignId: number, tenantId: number): Promise<SellMoreItem[]>;
  getSellMoreCampaigns(tenantId: number): Promise<SellMoreCampaign[]>;
  getSellMoreCampaign(id: number, tenantId: number): Promise<SellMoreCampaign | undefined>;
  createSellMoreCampaign(campaign: InsertSellMoreCampaign): Promise<SellMoreCampaign>;
  updateSellMoreCampaignStats(id: number, tenantId: number): Promise<void>;
  updateSellMoreCampaignParsedCriteria(id: number, tenantId: number, parsedCriteria: string): Promise<void>;
  getSalesChallenges(tenantId: number): Promise<SalesChallenge[]>;
  getSalesChallenge(id: number, tenantId: number): Promise<SalesChallenge | undefined>;
  createSalesChallenge(challenge: InsertSalesChallenge): Promise<SalesChallenge>;
  updateSalesChallenge(id: number, tenantId: number, data: Partial<SalesChallenge>): Promise<SalesChallenge | undefined>;
  deleteSalesChallenge(id: number, tenantId: number): Promise<void>;
  getChallengeParticipants(challengeId: number, tenantId: number): Promise<ChallengeParticipant[]>;
  joinChallenge(participant: InsertChallengeParticipant): Promise<ChallengeParticipant>;
  updateParticipantProgress(id: number, tenantId: number, currentValue: number): Promise<ChallengeParticipant | undefined>;
  getChallengeLeaderboard(challengeId: number, tenantId: number): Promise<ChallengeParticipant[]>;
  getUserChallenges(userId: number, tenantId: number): Promise<ChallengeParticipant[]>;
  getUserPersonaAssignments(tenantId: number): Promise<UserPersonaAssignment[]>;
  getUserPersonaAssignment(userId: number, tenantId: number): Promise<UserPersonaAssignment | undefined>;
  createUserPersonaAssignment(assignment: InsertUserPersonaAssignment): Promise<UserPersonaAssignment>;
  updateUserPersonaAssignment(id: number, tenantId: number, data: Partial<UserPersonaAssignment>): Promise<UserPersonaAssignment | undefined>;
  deleteUserPersonaAssignment(id: number, tenantId: number): Promise<void>;
  bulkCreateUserPersonaAssignments(assignments: InsertUserPersonaAssignment[]): Promise<UserPersonaAssignment[]>;

  getSwatTeams(tenantId: number): Promise<SwatTeam[]>;
  getSwatTeam(id: number, tenantId: number): Promise<SwatTeam | undefined>;
  getSwatTeamsByAccount(accountId: string, tenantId: number): Promise<SwatTeam[]>;
  createSwatTeam(team: InsertSwatTeam): Promise<SwatTeam>;
  updateSwatTeam(id: number, tenantId: number, data: Partial<SwatTeam>): Promise<SwatTeam | undefined>;
  deleteSwatTeam(id: number, tenantId: number): Promise<void>;

  getSwatWorkstreams(swatTeamId: number, tenantId: number): Promise<SwatWorkstream[]>;
  createSwatWorkstream(workstream: InsertSwatWorkstream): Promise<SwatWorkstream>;
  updateSwatWorkstream(id: number, tenantId: number, data: Partial<SwatWorkstream>): Promise<SwatWorkstream | undefined>;
  deleteSwatWorkstream(id: number, tenantId: number): Promise<void>;

  getSwatTasks(swatTeamId: number, tenantId: number): Promise<SwatTask[]>;
  getSwatTasksByWorkstream(workstreamId: number, tenantId: number): Promise<SwatTask[]>;
  createSwatTask(task: InsertSwatTask): Promise<SwatTask>;
  updateSwatTask(id: number, tenantId: number, data: Partial<SwatTask>): Promise<SwatTask | undefined>;
  deleteSwatTask(id: number, tenantId: number): Promise<void>;

  getSwatRisks(swatTeamId: number, tenantId: number): Promise<SwatRisk[]>;
  createSwatRisk(risk: InsertSwatRisk): Promise<SwatRisk>;
  updateSwatRisk(id: number, tenantId: number, data: Partial<SwatRisk>): Promise<SwatRisk | undefined>;
  deleteSwatRisk(id: number, tenantId: number): Promise<void>;

  getSwatMembers(swatTeamId: number, tenantId: number): Promise<SwatMember[]>;
  createSwatMember(member: InsertSwatMember): Promise<SwatMember>;
  deleteSwatMember(id: number, tenantId: number): Promise<void>;

  getSwatUpdates(swatTeamId: number, tenantId: number): Promise<SwatUpdate[]>;
  createSwatUpdate(update: InsertSwatUpdate): Promise<SwatUpdate>;

  createForecastCallHistory(data: InsertForecastCallHistory): Promise<ForecastCallHistory>;
  getForecastCallHistory(tenantId: number, quarter?: string, filters?: { submittedById?: number; geo?: string; area?: string; region?: string }): Promise<ForecastCallHistory[]>;
  getTerritoryOwners(tenantId: number): Promise<TerritoryOwner[]>;
  upsertTerritoryOwners(tenantId: number, owners: InsertTerritoryOwner[]): Promise<number>;

  getAccountSalesPlan(tenantId: number, accountKey: string): Promise<AccountSalesPlan | undefined>;
  upsertAccountSalesPlan(plan: InsertAccountSalesPlan): Promise<AccountSalesPlan>;

  getSalesPlays(tenantId: number): Promise<SalesPlay[]>;
  createSalesPlay(play: InsertSalesPlay): Promise<SalesPlay>;
  updateSalesPlay(id: number, tenantId: number, data: Partial<SalesPlay>): Promise<SalesPlay | undefined>;
  deleteSalesPlay(id: number, tenantId: number): Promise<void>;

  getAccountSalesPlaySelections(tenantId: number, accountKey: string): Promise<AccountSalesPlaySelection[]>;
  upsertAccountSalesPlaySelection(selection: InsertAccountSalesPlaySelection): Promise<AccountSalesPlaySelection>;
  deleteAccountSalesPlaySelection(id: number, tenantId: number): Promise<void>;

  createQmiSession(session: InsertQmiSession): Promise<QmiSession>;
  getQmiSessions(tenantId: number, filters?: { userId?: number; geo?: string; area?: string; territory?: string }): Promise<QmiSession[]>;
  getQmiSession(id: number, tenantId: number): Promise<QmiSession | undefined>;
  updateQmiSession(id: number, tenantId: number, data: Partial<QmiSession>): Promise<QmiSession | undefined>;
  createQmiMessage(message: InsertQmiMessage): Promise<QmiMessage>;
  getQmiMessages(sessionId: number): Promise<QmiMessage[]>;

  getAdhocDashboards(tenantId: number, userId: number): Promise<AdhocDashboard[]>;
  getAdhocDashboard(id: number, tenantId: number): Promise<AdhocDashboard | undefined>;
  createAdhocDashboard(dashboard: InsertAdhocDashboard): Promise<AdhocDashboard>;
  updateAdhocDashboard(id: number, tenantId: number, data: Partial<AdhocDashboard>): Promise<AdhocDashboard | undefined>;
  deleteAdhocDashboard(id: number, tenantId: number): Promise<void>;

  createDealCoachingSession(session: InsertDealCoachingSession): Promise<DealCoachingSession>;
  getDealCoachingSessions(tenantId: number, opportunityId?: number): Promise<DealCoachingSession[]>;
  getDealCoachingSession(id: number, tenantId: number): Promise<DealCoachingSession | undefined>;
  updateDealCoachingSession(id: number, tenantId: number, data: Partial<DealCoachingSession>): Promise<DealCoachingSession | undefined>;
  createDealCoachingMessage(message: InsertDealCoachingMessage): Promise<DealCoachingMessage>;
  getDealCoachingMessages(sessionId: number): Promise<DealCoachingMessage[]>;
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

  async getUsersByTenant(tenantId: number): Promise<User[]> {
    return db.select().from(users).where(eq(users.tenantId, tenantId));
  }

  async createUser(user: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(user).returning();
    return created;
  }

  async updateUser(id: number, data: Partial<User>): Promise<User | undefined> {
    const [updated] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return updated;
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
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

  async upsertOpportunity(opp: InsertOpportunity): Promise<Opportunity> {
    const [result] = await db.insert(opportunities).values(opp)
      .onConflictDoUpdate({
        target: [opportunities.tenantId, opportunities.opportunityId],
        set: {
          name: opp.name,
          accountIdLong: opp.accountIdLong,
          accountName: opp.accountName,
          ultimateParentIdLong: opp.ultimateParentIdLong,
          ultimateParentName: opp.ultimateParentName,
          territoryUltimateGeo: opp.territoryUltimateGeo,
          territoryArea: opp.territoryArea,
          territoryRegion: opp.territoryRegion,
          stage: opp.stage,
          forecastCategory: opp.forecastCategory,
          type: opp.type,
          dealType: opp.dealType,
          dealSubType: opp.dealSubType,
          iArr: opp.iArr,
          iArrCurrency: opp.iArrCurrency,
          billedArr: opp.billedArr,
          billedArrCurrency: opp.billedArrCurrency,
          totalAmount: opp.totalAmount,
          totalAmountCurrency: opp.totalAmountCurrency,
          tcv: opp.tcv,
          tcvCurrency: opp.tcvCurrency,
          period1BillingAmount: opp.period1BillingAmount,
          period1BillingCurrency: opp.period1BillingCurrency,
          bookedArr: opp.bookedArr,
          bookedArrCurrency: opp.bookedArrCurrency,
          arrToRenew: opp.arrToRenew,
          arrToRenewCurrency: opp.arrToRenewCurrency,
          forecastAmount: opp.forecastAmount,
          forecastAmountCurrency: opp.forecastAmountCurrency,
          closeDate: opp.closeDate,
          renewalExpiryDate: opp.renewalExpiryDate,
          duration: opp.duration,
          contractStartDate: opp.contractStartDate,
          contractEndDate: opp.contractEndDate,
          reportingDate: opp.reportingDate,
          billingCycle: opp.billingCycle,
          riskScore: opp.riskScore,
          riskFactors: opp.riskFactors,
          lastActivityDate: opp.lastActivityDate,
          nextStep: opp.nextStep,
          accountId: opp.accountId,
          accountAnnualRevenue: opp.accountAnnualRevenue,
          accountClassification: opp.accountClassification,
          accountCountry: opp.accountCountry,
          accountOwnerId: opp.accountOwnerId,
          accountSubVertical: opp.accountSubVertical,
          accountTopAccount: opp.accountTopAccount,
          accountTopAccountGtm: opp.accountTopAccountGtm,
          accountVertical: opp.accountVertical,
          accountRegion: opp.accountRegion,
          accountGeo: opp.accountGeo,
          ultimateParentClassification: opp.ultimateParentClassification,
          billingCountry: opp.billingCountry,
          billingState: opp.billingState,
          businessPartnerLevel: opp.businessPartnerLevel,
          csd: opp.csd,
          csm: opp.csm,
          focusPartner: opp.focusPartner,
          gam: opp.gam,
          gamLookup: opp.gamLookup,
          globalBpoAccount: opp.globalBpoAccount,
          parentAccountId: opp.parentAccountId,
          recordTypeId: opp.recordTypeId,
          acv: opp.acv,
          bookedIarr: opp.bookedIarr,
          billedIarrUpsidePotential: opp.billedIarrUpsidePotential,
          activeArrPotentialChurn: opp.activeArrPotentialChurn,
          activeArrToRenew: opp.activeArrToRenew,
          subscriptionTcv: opp.subscriptionTcv,
          subscriptionTcvUpsidePotential: opp.subscriptionTcvUpsidePotential,
          totalProfessionalService: opp.totalProfessionalService,
          totalListPriceProfessionalService: opp.totalListPriceProfessionalService,
          worstCaseRiskAmount: opp.worstCaseRiskAmount,
          segmentReportingQuarterIarrConverted: opp.segmentReportingQuarterIarrConverted,
          segmentReportingQuarterFcstChurn: opp.segmentReportingQuarterFcstChurn,
          ownerId: opp.ownerId,
          ownerName: opp.ownerName,
          probability: opp.probability,
          competition: opp.competition,
          recordTypeName: opp.recordTypeName,
          campaignId: opp.campaignId,
          closeWonPendingDate: opp.closeWonPendingDate,
          convertedCurrency: opp.convertedCurrency,
          contractDuration: opp.contractDuration,
          primaryQuote: opp.primaryQuote,
          amendedContract: opp.amendedContract,
          territoryId: opp.territoryId,
          territoryDomain: opp.territoryDomain,
          territorySubRegion: opp.territorySubRegion,
          soldToPartner: opp.soldToPartner,
          soldToPartnerType: opp.soldToPartnerType,
          tier2Partner: opp.tier2Partner,
          dealRegistrationPartner: opp.dealRegistrationPartner,
          dealRegistrationPartnerType: opp.dealRegistrationPartnerType,
          influencePartner: opp.influencePartner,
          influencePartnerType: opp.influencePartnerType,
          customerType: opp.customerType,
          leadSource: opp.leadSource,
          pipelineSource: opp.pipelineSource,
          productType: opp.productType,
          renewalsContribution: opp.renewalsContribution,
          valueDrivers: opp.valueDrivers,
          valueDriversOther: opp.valueDriversOther,
          lostReason: opp.lostReason,
        },
      })
      .returning();
    return result;
  }

  async bulkUpsertOpportunities(opps: InsertOpportunity[]): Promise<number> {
    if (opps.length === 0) return 0;
    const BATCH_SIZE = 100;
    const MAX_RETRIES = 3;
    const PAUSE_MS = 200;
    let total = 0;
    for (let i = 0; i < opps.length; i += BATCH_SIZE) {
      const batch = opps.slice(i, i + BATCH_SIZE);
      let retries = 0;
      while (true) {
        try {
          await db.insert(opportunities).values(batch)
            .onConflictDoUpdate({
              target: [opportunities.tenantId, opportunities.opportunityId],
              set: {
            name: sql`excluded.name`,
            accountIdLong: sql`excluded.account_id_long`,
            accountName: sql`excluded.account_name`,
            ultimateParentIdLong: sql`excluded.ultimate_parent_id_long`,
            ultimateParentName: sql`excluded.ultimate_parent_name`,
            territoryUltimateGeo: sql`excluded.territory_ultimate_geo`,
            territoryArea: sql`excluded.territory_area`,
            territoryRegion: sql`excluded.territory_region`,
            stage: sql`excluded.stage`,
            forecastCategory: sql`excluded.forecast_category`,
            type: sql`excluded.type`,
            dealType: sql`excluded.deal_type`,
            dealSubType: sql`excluded.deal_sub_type`,
            iArr: sql`excluded.i_arr`,
            iArrCurrency: sql`excluded.i_arr_currency`,
            billedArr: sql`excluded.billed_arr`,
            billedArrCurrency: sql`excluded.billed_arr_currency`,
            totalAmount: sql`excluded.total_amount`,
            totalAmountCurrency: sql`excluded.total_amount_currency`,
            tcv: sql`excluded.tcv`,
            tcvCurrency: sql`excluded.tcv_currency`,
            period1BillingAmount: sql`excluded.period1_billing_amount`,
            period1BillingCurrency: sql`excluded.period1_billing_currency`,
            bookedArr: sql`excluded.booked_arr`,
            bookedArrCurrency: sql`excluded.booked_arr_currency`,
            arrToRenew: sql`excluded.arr_to_renew`,
            arrToRenewCurrency: sql`excluded.arr_to_renew_currency`,
            forecastAmount: sql`excluded.forecast_amount`,
            forecastAmountCurrency: sql`excluded.forecast_amount_currency`,
            closeDate: sql`excluded.close_date`,
            renewalExpiryDate: sql`excluded.renewal_expiry_date`,
            duration: sql`excluded.duration`,
            contractStartDate: sql`excluded.contract_start_date`,
            contractEndDate: sql`excluded.contract_end_date`,
            reportingDate: sql`excluded.reporting_date`,
            billingCycle: sql`excluded.billing_cycle`,
            riskScore: sql`excluded.risk_score`,
            riskFactors: sql`excluded.risk_factors`,
            lastActivityDate: sql`excluded.last_activity_date`,
            nextStep: sql`excluded.next_step`,
            accountId: sql`excluded.account_id`,
            accountAnnualRevenue: sql`excluded.account_annual_revenue`,
            accountClassification: sql`excluded.account_classification`,
            accountCountry: sql`excluded.account_country`,
            accountOwnerId: sql`excluded.account_owner_id`,
            accountSubVertical: sql`excluded.account_sub_vertical`,
            accountTopAccount: sql`excluded.account_top_account`,
            accountTopAccountGtm: sql`excluded.account_top_account_gtm`,
            accountVertical: sql`excluded.account_vertical`,
            accountRegion: sql`excluded.account_region`,
            accountGeo: sql`excluded.account_geo`,
            ultimateParentClassification: sql`excluded.ultimate_parent_classification`,
            billingCountry: sql`excluded.billing_country`,
            billingState: sql`excluded.billing_state`,
            businessPartnerLevel: sql`excluded.business_partner_level`,
            csd: sql`excluded.csd`,
            csm: sql`excluded.csm`,
            focusPartner: sql`excluded.focus_partner`,
            gam: sql`excluded.gam`,
            gamLookup: sql`excluded.gam_lookup`,
            globalBpoAccount: sql`excluded.global_bpo_account`,
            parentAccountId: sql`excluded.parent_account_id`,
            recordTypeId: sql`excluded.record_type_id`,
            acv: sql`excluded.acv`,
            bookedIarr: sql`excluded.booked_iarr`,
            billedIarrUpsidePotential: sql`excluded.billed_iarr_upside_potential`,
            activeArrPotentialChurn: sql`excluded.active_arr_potential_churn`,
            activeArrToRenew: sql`excluded.active_arr_to_renew`,
            subscriptionTcv: sql`excluded.subscription_tcv`,
            subscriptionTcvUpsidePotential: sql`excluded.subscription_tcv_upside_potential`,
            totalProfessionalService: sql`excluded.total_professional_service`,
            totalListPriceProfessionalService: sql`excluded.total_list_price_professional_service`,
            worstCaseRiskAmount: sql`excluded.worst_case_risk_amount`,
            segmentReportingQuarterIarrConverted: sql`excluded.segment_reporting_quarter_iarr_converted`,
            segmentReportingQuarterFcstChurn: sql`excluded.segment_reporting_quarter_fcst_churn`,
            ownerId: sql`excluded.owner_id`,
            ownerName: sql`excluded.owner_name`,
            probability: sql`excluded.probability`,
            competition: sql`excluded.competition`,
            recordTypeName: sql`excluded.record_type_name`,
            campaignId: sql`excluded.campaign_id`,
            closeWonPendingDate: sql`excluded.close_won_pending_date`,
            convertedCurrency: sql`excluded.converted_currency`,
            contractDuration: sql`excluded.contract_duration`,
            primaryQuote: sql`excluded.primary_quote`,
            amendedContract: sql`excluded.amended_contract`,
            territoryId: sql`excluded.territory_id`,
            territoryDomain: sql`excluded.territory_domain`,
            territorySubRegion: sql`excluded.territory_sub_region`,
            soldToPartner: sql`excluded.sold_to_partner`,
            soldToPartnerType: sql`excluded.sold_to_partner_type`,
            tier2Partner: sql`excluded.tier_2_partner`,
            dealRegistrationPartner: sql`excluded.deal_registration_partner`,
            dealRegistrationPartnerType: sql`excluded.deal_registration_partner_type`,
            influencePartner: sql`excluded.influence_partner`,
            influencePartnerType: sql`excluded.influence_partner_type`,
            customerType: sql`excluded.customer_type`,
            leadSource: sql`excluded.lead_source`,
            pipelineSource: sql`excluded.pipeline_source`,
            productType: sql`excluded.product_type`,
            renewalsContribution: sql`excluded.renewals_contribution`,
            valueDrivers: sql`excluded.value_drivers`,
            valueDriversOther: sql`excluded.value_drivers_other`,
            lostReason: sql`excluded.lost_reason`,
            reportingQuarterIarr: sql`excluded.reporting_quarter_iarr`,
            billedIarrBestCaseIncremental: sql`excluded.billed_iarr_best_case_incremental`,
            executiveOpportunitySponsor: sql`excluded.executive_opportunity_sponsor`,
            renewalSpecialist: sql`excluded.renewal_specialist`,
            renewalAtRisk: sql`excluded.renewal_at_risk`,
            renewalNotes: sql`excluded.renewal_notes`,
            equityQuarterChurn: sql`excluded.equity_quarter_churn`,
            futureArrToRenew: sql`excluded.future_arr_to_renew`,
            lateArrToRenew: sql`excluded.late_arr_to_renew`,
            isPartnerSourced: sql`excluded.is_partner_sourced`,
            renewalRiskAmount: sql`excluded.renewal_risk_amount`,
            newLogo: sql`excluded.new_logo`,
            primaryCampaignSource: sql`excluded.primary_campaign_source`,
            forecastNotes: sql`excluded.forecast_notes`,
            endorsedDealReg: sql`excluded.endorsed_deal_reg`,
            renewalStatus: sql`excluded.renewal_status`,
            preSalesRisksNextSteps: sql`excluded.pre_sales_risks_next_steps`,
            fullChurnAmount: sql`excluded.full_churn_amount`,
            contractDurationMonths: sql`excluded.contract_duration_months`,
            testingFlag: sql`excluded.testing_flag`,
            mitigationStatus: sql`excluded.mitigation_status`,
            preSalesRagStatus: sql`excluded.pre_sales_rag_status`,
            reportingQuarterUpsell: sql`excluded.reporting_quarter_upsell`,
            reportingQuarterChurnDownsell: sql`excluded.reporting_quarter_churn_downsell`,
            mfiTcv: sql`excluded.mfi_tcv`,
            bestCaseRiskAmount: sql`excluded.best_case_risk_amount`,
            pipelineQualityInspection: sql`excluded.pipeline_quality_inspection`,
            managerForecastJudgement: sql`excluded.manager_forecast_judgement`,
            clariScore: sql`excluded.clari_score`,
            probabilityClose: sql`excluded.probability_close`,
            opportunityAge: sql`excluded.opportunity_age`,
            createdDate: sql`excluded.created_date`,
            createdById: sql`excluded.created_by_id`,
            dealRegStatus: sql`excluded.deal_reg_status`,
            ultimateParentId: sql`excluded.ultimate_parent_id`,
            partnerCompanyName: sql`excluded.partner_company_name`,
            implementationPartner: sql`excluded.implementation_partner`,
            focusSalesHealthScore: sql`excluded.focus_sales_health_score`,
            territory: sql`excluded.territory`,
            ownerRole: sql`excluded.owner_role`,
            directVsPartner: sql`excluded.direct_vs_partner`,
            recordType: sql`excluded.record_type`,
            renewedArr: sql`excluded.renewed_arr`,
            opportunityNextSteps: sql`excluded.opportunity_next_steps`,
            executiveComments: sql`excluded.executive_comments`,
            upsidePotential: sql`excluded.upside_potential`,
            opportunityCurrency: sql`excluded.opportunity_currency`,
            mustWin: sql`excluded.must_win`,
          },
        });
          break;
        } catch (err: any) {
          const isRecovery = err?.code === '57P03' || err?.message?.includes('recovery mode');
          if (isRecovery && retries < MAX_RETRIES) {
            retries++;
            const waitMs = PAUSE_MS * Math.pow(2, retries);
            console.log(`[upload] DB in recovery mode, retry ${retries}/${MAX_RETRIES} after ${waitMs}ms (batch ${Math.floor(i/BATCH_SIZE)+1})`);
            await new Promise(r => setTimeout(r, waitMs));
            continue;
          }
          throw err;
        }
      }
      total += batch.length;
      if (PAUSE_MS > 0) await new Promise(r => setTimeout(r, PAUSE_MS));
    }
    return total;
  }

  async updateOpportunity(id: number, data: Partial<Opportunity>): Promise<Opportunity | undefined> {
    const [updated] = await db.update(opportunities).set(data).where(eq(opportunities.id, id)).returning();
    return updated;
  }

  async deleteOpportunitiesByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(opportunities).where(eq(opportunities.tenantId, tenantId)).returning();
    return result.length;
  }

  async getForecastTerritories(tenantId: number): Promise<ForecastTerritory[]> {
    return db.select().from(forecastTerritories).where(eq(forecastTerritories.tenantId, tenantId));
  }

  async createForecastTerritory(territory: InsertForecastTerritory): Promise<ForecastTerritory> {
    const [created] = await db.insert(forecastTerritories).values(territory).returning();
    return created;
  }

  async deleteForecastTerritoriesByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(forecastTerritories).where(eq(forecastTerritories.tenantId, tenantId)).returning();
    return result.length;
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

  async deleteKpiSnapshotsByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(kpiSnapshots).where(eq(kpiSnapshots.tenantId, tenantId)).returning();
    return result.length;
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

  async deleteQuotasByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(quotas).where(eq(quotas.tenantId, tenantId)).returning();
    return result.length;
  }

  async getPersonas(tenantId: number): Promise<Persona[]> {
    return db.select().from(personas).where(eq(personas.tenantId, tenantId));
  }

  async getPersona(id: number): Promise<Persona | undefined> {
    const [persona] = await db.select().from(personas).where(eq(personas.id, id));
    return persona;
  }

  async createPersona(persona: InsertPersona): Promise<Persona> {
    const [created] = await db.insert(personas).values(persona).returning();
    return created;
  }

  async updatePersona(id: number, data: Partial<Persona>): Promise<Persona | undefined> {
    const [updated] = await db.update(personas).set(data).where(eq(personas.id, id)).returning();
    return updated;
  }

  async deletePersona(id: number): Promise<void> {
    await db.delete(personas).where(eq(personas.id, id));
  }

  async getDataUploads(tenantId: number): Promise<DataUpload[]> {
    return db.select().from(dataUploads).where(eq(dataUploads.tenantId, tenantId)).orderBy(sql`${dataUploads.createdAt} DESC`);
  }

  async createDataUpload(upload: InsertDataUpload): Promise<DataUpload> {
    const [created] = await db.insert(dataUploads).values(upload).returning();
    return created;
  }

  async updateDataUpload(id: number, data: Partial<DataUpload>): Promise<DataUpload | undefined> {
    const [updated] = await db.update(dataUploads).set(data).where(eq(dataUploads.id, id)).returning();
    return updated;
  }

  async getRubyActionPlans(tenantId: number): Promise<RubyActionPlan[]> {
    return db.select().from(rubyActionPlans).where(eq(rubyActionPlans.tenantId, tenantId));
  }

  async getRubyActionPlanByAccount(tenantId: number, ultimateParentIdLong: string): Promise<RubyActionPlan | undefined> {
    const [plan] = await db.select().from(rubyActionPlans).where(
      and(eq(rubyActionPlans.tenantId, tenantId), eq(rubyActionPlans.ultimateParentIdLong, ultimateParentIdLong))
    );
    return plan;
  }

  async upsertRubyActionPlan(plan: InsertRubyActionPlan): Promise<RubyActionPlan> {
    const existing = await this.getRubyActionPlanByAccount(plan.tenantId, plan.ultimateParentIdLong);
    if (existing) {
      const [updated] = await db.update(rubyActionPlans)
        .set({ ...plan, updatedAt: new Date() })
        .where(eq(rubyActionPlans.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(rubyActionPlans).values(plan).returning();
    return created;
  }

  async updateRubyActionPlan(id: number, data: Partial<RubyActionPlan>): Promise<RubyActionPlan | undefined> {
    const [updated] = await db.update(rubyActionPlans)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(rubyActionPlans.id, id))
      .returning();
    return updated;
  }

  async deleteRubyActionPlansByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(rubyActionPlans).where(eq(rubyActionPlans.tenantId, tenantId)).returning();
    return result.length;
  }

  async getForecastSnapshots(tenantId: number): Promise<ForecastSnapshot[]> {
    return db.select().from(forecastSnapshots).where(eq(forecastSnapshots.tenantId, tenantId));
  }

  async createForecastSnapshot(snapshot: InsertForecastSnapshot): Promise<ForecastSnapshot> {
    const [created] = await db.insert(forecastSnapshots).values(snapshot).returning();
    return created;
  }

  async getForecastSnapshot(id: number): Promise<ForecastSnapshot | undefined> {
    const [snapshot] = await db.select().from(forecastSnapshots).where(eq(forecastSnapshots.id, id));
    return snapshot;
  }

  async deleteForecastSnapshotsByTenant(tenantId: number): Promise<number> {
    const deleted = await db.delete(forecastSnapshots).where(eq(forecastSnapshots.tenantId, tenantId)).returning();
    return deleted.length;
  }

  async deleteForecastSnapshot(id: number, tenantId: number): Promise<boolean> {
    const deleted = await db.delete(forecastSnapshots)
      .where(and(eq(forecastSnapshots.id, id), eq(forecastSnapshots.tenantId, tenantId)))
      .returning();
    return deleted.length > 0;
  }

  async getBuilderAdjustments(tenantId: number, quarter: string): Promise<ForecastBuilderAdjustment[]> {
    return db.select().from(forecastBuilderAdjustments)
      .where(and(eq(forecastBuilderAdjustments.tenantId, tenantId), eq(forecastBuilderAdjustments.quarter, quarter)));
  }

  async upsertBuilderAdjustment(adj: InsertForecastBuilderAdjustment): Promise<ForecastBuilderAdjustment> {
    const existing = await db.select().from(forecastBuilderAdjustments)
      .where(and(
        eq(forecastBuilderAdjustments.tenantId, adj.tenantId),
        eq(forecastBuilderAdjustments.quarter, adj.quarter),
        eq(forecastBuilderAdjustments.category, adj.category),
        eq(forecastBuilderAdjustments.accountKey, adj.accountKey),
      ));
    if (existing.length > 0) {
      const [updated] = await db.update(forecastBuilderAdjustments)
        .set({ ...adj, updatedAt: new Date() })
        .where(eq(forecastBuilderAdjustments.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(forecastBuilderAdjustments).values(adj).returning();
    return created;
  }

  async getBuilderSettings(tenantId: number, quarter: string): Promise<ForecastBuilderSettings | undefined> {
    const [settings] = await db.select().from(forecastBuilderSettings)
      .where(and(eq(forecastBuilderSettings.tenantId, tenantId), eq(forecastBuilderSettings.quarter, quarter)));
    return settings;
  }

  async upsertBuilderSettings(settings: InsertForecastBuilderSettings): Promise<ForecastBuilderSettings> {
    const existing = await db.select().from(forecastBuilderSettings)
      .where(and(
        eq(forecastBuilderSettings.tenantId, settings.tenantId),
        eq(forecastBuilderSettings.quarter, settings.quarter),
      ));
    if (existing.length > 0) {
      const [updated] = await db.update(forecastBuilderSettings)
        .set({ ...settings, updatedAt: new Date() })
        .where(eq(forecastBuilderSettings.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(forecastBuilderSettings).values(settings).returning();
    return created;
  }
  async getAccountFunctionalAssignments(tenantId: number, quarter?: string): Promise<AccountFunctionalAssignment[]> {
    if (quarter) {
      return db.select().from(accountFunctionalAssignments)
        .where(and(
          eq(accountFunctionalAssignments.tenantId, tenantId),
          eq(accountFunctionalAssignments.quarter, quarter),
        ));
    }
    return db.select().from(accountFunctionalAssignments)
      .where(eq(accountFunctionalAssignments.tenantId, tenantId));
  }

  async getAccountFunctionalAssignmentsByAccount(tenantId: number, accountKey: string): Promise<AccountFunctionalAssignment[]> {
    return db.select().from(accountFunctionalAssignments)
      .where(and(
        eq(accountFunctionalAssignments.tenantId, tenantId),
        eq(accountFunctionalAssignments.accountKey, accountKey),
      ));
  }

  async getAccountFunctionalAssignmentsByPerson(tenantId: number, personEmail: string): Promise<AccountFunctionalAssignment[]> {
    return db.select().from(accountFunctionalAssignments)
      .where(and(
        eq(accountFunctionalAssignments.tenantId, tenantId),
        eq(accountFunctionalAssignments.assignedPersonEmail, personEmail),
      ));
  }

  async upsertAccountFunctionalAssignment(assignment: InsertAccountFunctionalAssignment): Promise<AccountFunctionalAssignment> {
    const existing = await db.select().from(accountFunctionalAssignments)
      .where(and(
        eq(accountFunctionalAssignments.tenantId, assignment.tenantId),
        eq(accountFunctionalAssignments.accountKey, assignment.accountKey),
        eq(accountFunctionalAssignments.functionType, assignment.functionType),
        ...(assignment.quarter ? [eq(accountFunctionalAssignments.quarter, assignment.quarter)] : []),
      ));
    if (existing.length > 0) {
      const [updated] = await db.update(accountFunctionalAssignments)
        .set({ ...assignment, updatedAt: new Date() })
        .where(eq(accountFunctionalAssignments.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(accountFunctionalAssignments).values(assignment).returning();
    return created;
  }

  async deleteAccountFunctionalAssignment(id: number, tenantId: number): Promise<boolean> {
    const result = await db.delete(accountFunctionalAssignments)
      .where(and(
        eq(accountFunctionalAssignments.id, id),
        eq(accountFunctionalAssignments.tenantId, tenantId),
      ));
    return true;
  }

  async getBillingSegments(tenantId: number): Promise<BillingSegment[]> {
    return db.select().from(billingSegments).where(eq(billingSegments.tenantId, tenantId));
  }

  async getBillingSegmentsByOpportunity(tenantId: number, opportunityId: string): Promise<BillingSegment[]> {
    return db.select().from(billingSegments).where(and(eq(billingSegments.tenantId, tenantId), eq(billingSegments.opportunityId, opportunityId)));
  }

  async upsertBillingSegment(segment: InsertBillingSegment): Promise<BillingSegment> {
    const [created] = await db.insert(billingSegments).values(segment).returning();
    return created;
  }

  async deleteBillingSegmentsByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(billingSegments).where(eq(billingSegments.tenantId, tenantId)).returning();
    return result.length;
  }

  async getOpportunitySplits(tenantId: number, opportunityId: string): Promise<OpportunitySplit[]> {
    return db.select().from(opportunitySplits).where(and(eq(opportunitySplits.tenantId, tenantId), eq(opportunitySplits.opportunityId, opportunityId)));
  }

  async upsertOpportunitySplit(split: InsertOpportunitySplit): Promise<OpportunitySplit> {
    const [created] = await db.insert(opportunitySplits).values(split).returning();
    return created;
  }

  async deleteOpportunitySplitsByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(opportunitySplits).where(eq(opportunitySplits.tenantId, tenantId)).returning();
    return result.length;
  }

  async getOpportunityLineItems(tenantId: number, opportunityId: string): Promise<OpportunityLineItem[]> {
    return db.select().from(opportunityLineItems).where(and(eq(opportunityLineItems.tenantId, tenantId), eq(opportunityLineItems.opportunityId, opportunityId)));
  }

  async upsertOpportunityLineItem(item: InsertOpportunityLineItem): Promise<OpportunityLineItem> {
    const [created] = await db.insert(opportunityLineItems).values(item).returning();
    return created;
  }

  async deleteOpportunityLineItemsByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(opportunityLineItems).where(eq(opportunityLineItems.tenantId, tenantId)).returning();
    return result.length;
  }

  async getServicesBudgets(tenantId: number): Promise<ServicesBudget[]> {
    return db.select().from(servicesBudgets).where(eq(servicesBudgets.tenantId, tenantId));
  }

  async upsertServicesBudget(budget: InsertServicesBudget): Promise<ServicesBudget> {
    const [created] = await db.insert(servicesBudgets).values(budget).returning();
    return created;
  }

  async deleteServicesBudgetsByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(servicesBudgets).where(eq(servicesBudgets.tenantId, tenantId)).returning();
    return result.length;
  }

  async getHistoricalCloseData(tenantId: number): Promise<HistoricalCloseData[]> {
    return db.select().from(historicalCloseData).where(eq(historicalCloseData.tenantId, tenantId));
  }

  async bulkInsertHistoricalCloseData(records: InsertHistoricalCloseData[]): Promise<number> {
    if (records.length === 0) return 0;
    const batchSize = 500;
    let total = 0;
    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      const result = await db.insert(historicalCloseData).values(batch).returning();
      total += result.length;
    }
    return total;
  }

  async deleteHistoricalCloseDataByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(historicalCloseData).where(eq(historicalCloseData.tenantId, tenantId)).returning();
    return result.length;
  }

  async getHistoricalQuarterCurve(tenantId: number): Promise<HistoricalQuarterCurve[]> {
    return db.select().from(historicalQuarterCurve).where(eq(historicalQuarterCurve.tenantId, tenantId));
  }

  async replaceHistoricalQuarterCurve(tenantId: number, curves: InsertHistoricalQuarterCurve[]): Promise<number> {
    await db.delete(historicalQuarterCurve).where(eq(historicalQuarterCurve.tenantId, tenantId));
    if (curves.length === 0) return 0;
    const result = await db.insert(historicalQuarterCurve).values(curves).returning();
    return result.length;
  }

  async createOpportunitySnapshot(tenantId: number, snapshotName: string, uploadId?: number): Promise<OpportunitySnapshot> {
    const currentOpps = await db.select().from(opportunities).where(eq(opportunities.tenantId, tenantId));
    const compactOpps = currentOpps.map((o: any) => {
      const compact: any = {};
      for (const [key, value] of Object.entries(o)) {
        if (value !== null && value !== undefined && value !== "" && key !== "tenantId" && key !== "id") {
          compact[key] = value;
        }
      }
      return compact;
    });
    const [snapshot] = await db.insert(opportunitySnapshots).values({
      tenantId,
      snapshotName,
      recordCount: currentOpps.length,
      data: compactOpps,
      uploadId: uploadId || null,
    }).returning();
    return snapshot;
  }

  async getOpportunitySnapshots(tenantId: number): Promise<OpportunitySnapshot[]> {
    return db.select({
      id: opportunitySnapshots.id,
      tenantId: opportunitySnapshots.tenantId,
      snapshotName: opportunitySnapshots.snapshotName,
      snapshotDate: opportunitySnapshots.snapshotDate,
      recordCount: opportunitySnapshots.recordCount,
      data: sql<any>`'[]'::jsonb`,
    }).from(opportunitySnapshots).where(eq(opportunitySnapshots.tenantId, tenantId)).orderBy(opportunitySnapshots.snapshotDate);
  }

  async getOpportunitySnapshot(id: number, tenantId: number): Promise<OpportunitySnapshot | undefined> {
    const [snapshot] = await db.select().from(opportunitySnapshots).where(
      and(eq(opportunitySnapshots.id, id), eq(opportunitySnapshots.tenantId, tenantId))
    );
    return snapshot;
  }

  async deleteOpportunitySnapshot(id: number, tenantId: number): Promise<void> {
    await db.delete(opportunitySnapshots).where(
      and(eq(opportunitySnapshots.id, id), eq(opportunitySnapshots.tenantId, tenantId))
    );
  }

  async activateUpload(uploadId: number, tenantId: number): Promise<void> {
    await db.update(dataUploads).set({ isActive: true }).where(
      and(eq(dataUploads.id, uploadId), eq(dataUploads.tenantId, tenantId))
    );
  }

  async deactivateUploadsByType(tenantId: number, dataType: string): Promise<void> {
    await db.update(dataUploads).set({ isActive: false }).where(
      and(eq(dataUploads.tenantId, tenantId), eq(dataUploads.dataType, dataType))
    );
  }

  async getUploadById(id: number, tenantId: number): Promise<DataUpload | undefined> {
    const [upload] = await db.select().from(dataUploads).where(
      and(eq(dataUploads.id, id), eq(dataUploads.tenantId, tenantId))
    );
    return upload;
  }

  async createAccountArrSnapshot(tenantId: number, name: string, data: any[]): Promise<OpportunitySnapshot> {
    const [snapshot] = await db.insert(opportunitySnapshots).values({
      tenantId,
      snapshotName: name,
      recordCount: data.length,
      data,
    }).returning();
    return snapshot;
  }

  async getOpportunityAggregates(tenantId: number, groupBy: "parent" | "account" = "parent", quarterStart?: string, quarterEnd?: string): Promise<Array<{
    parentId: string;
    parentName: string;
    geo: string | null;
    area: string | null;
    region: string | null;
    pipelineSum: number;
    closed: number;
    cwp: number;
    commit: number;
    probable: number;
    stages: string[];
    forecastCategories: string[];
  }>> {
    const parentIdCol = groupBy === "account"
      ? "COALESCE(account_id_long, ultimate_parent_id_long)"
      : "COALESCE(ultimate_parent_id_long, account_id_long)";
    const parentNameCol = groupBy === "account"
      ? "COALESCE(account_name, ultimate_parent_name, 'Unknown')"
      : "COALESCE(ultimate_parent_name, account_name, 'Unknown')";

    let dateFilter = "";
    const params: any[] = [tenantId];
    if (quarterStart && quarterEnd) {
      params.push(quarterStart, quarterEnd);
      dateFilter = `AND (
        CASE
          WHEN close_date ~ '^[0-9]{4}-' THEN close_date::date
          WHEN close_date ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$' THEN to_date(close_date, 'MM/DD/YYYY')
          WHEN close_date ~ '^[0-9]+\\.?[0-9]*$' AND close_date::numeric > 30000 AND close_date::numeric < 100000
            THEN (DATE '1899-12-30' + (close_date::numeric)::int)
          ELSE NULL
        END
      ) BETWEEN $${params.length - 1}::date AND $${params.length}::date`;
    }

    const result = await pool.query(`
      SELECT
        ${parentIdCol} AS parent_id,
        (array_agg(${parentNameCol}))[1] AS parent_name,
        (array_agg(territory_ultimate_geo))[1] AS geo,
        (array_agg(territory_area))[1] AS area,
        (array_agg(territory_region))[1] AS region,
        COALESCE(SUM(CASE WHEN stage NOT IN ('Closed Won Booked','Closed Won Pending','Closed Lost','Closed Merged','Closed Ripped','Closed','Declined') THEN COALESCE(segment_reporting_quarter_iarr_converted, 0) ELSE 0 END), 0) AS pipeline_sum,
        COALESCE(SUM(CASE WHEN stage = 'Closed Won Booked' THEN COALESCE(segment_reporting_quarter_iarr_converted, 0) ELSE 0 END), 0) AS closed,
        COALESCE(SUM(CASE WHEN stage = 'Closed Won Pending' THEN COALESCE(segment_reporting_quarter_iarr_converted, 0) ELSE 0 END), 0) AS cwp,
        COALESCE(SUM(CASE WHEN stage NOT IN ('Closed Won Booked','Closed Won Pending','Closed Lost','Closed Merged','Closed Ripped','Closed','Declined') AND forecast_category = 'Commit' THEN COALESCE(segment_reporting_quarter_iarr_converted, 0) ELSE 0 END), 0) AS commit,
        COALESCE(SUM(CASE WHEN stage NOT IN ('Closed Won Booked','Closed Won Pending','Closed Lost','Closed Merged','Closed Ripped','Closed','Declined') AND forecast_category = 'Probable' THEN COALESCE(segment_reporting_quarter_iarr_converted, 0) ELSE 0 END), 0) AS probable,
        array_agg(DISTINCT stage) FILTER (WHERE stage IS NOT NULL) AS stages,
        array_agg(DISTINCT forecast_category) FILTER (WHERE forecast_category IS NOT NULL) AS forecast_categories
      FROM opportunities
      WHERE tenant_id = $1
        AND ${parentIdCol} IS NOT NULL
        ${dateFilter}
      GROUP BY ${parentIdCol}
    `, params);

    return result.rows.map((r: any) => ({
      parentId: r.parent_id,
      parentName: r.parent_name,
      geo: r.geo || null,
      area: r.area || null,
      region: r.region || null,
      pipelineSum: parseFloat(r.pipeline_sum) || 0,
      closed: parseFloat(r.closed) || 0,
      cwp: parseFloat(r.cwp) || 0,
      commit: parseFloat(r.commit) || 0,
      probable: parseFloat(r.probable) || 0,
      stages: r.stages || [],
      forecastCategories: r.forecast_categories || [],
    }));
  }

  async getAccountArrData(tenantId: number): Promise<AccountArrData[]> {
    return db.select().from(accountArrData).where(eq(accountArrData.tenantId, tenantId));
  }

  async bulkInsertAccountArrData(records: InsertAccountArrData[]): Promise<number> {
    if (records.length === 0) return 0;
    const BATCH = 500;
    let count = 0;
    for (let i = 0; i < records.length; i += BATCH) {
      const batch = records.slice(i, i + BATCH);
      await db.insert(accountArrData).values(batch);
      count += batch.length;
    }
    return count;
  }

  async deleteAccountArrDataByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(accountArrData).where(eq(accountArrData.tenantId, tenantId)).returning();
    return result.length;
  }

  async getAccountProductData(tenantId: number): Promise<AccountProductData[]> {
    return db.select().from(accountProductData).where(eq(accountProductData.tenantId, tenantId));
  }

  async bulkInsertAccountProductData(data: InsertAccountProductData[]): Promise<number> {
    if (data.length === 0) return 0;
    const BATCH = 500;
    let count = 0;
    for (let i = 0; i < data.length; i += BATCH) {
      const batch = data.slice(i, i + BATCH);
      await db.insert(accountProductData).values(batch);
      count += batch.length;
    }
    return count;
  }

  async deleteAccountProductDataByTenant(tenantId: number): Promise<void> {
    await db.delete(accountProductData).where(eq(accountProductData.tenantId, tenantId));
  }

  async getEmployees(tenantId: number): Promise<Employee[]> {
    return db.select().from(employees).where(eq(employees.tenantId, tenantId));
  }

  async bulkInsertEmployees(records: InsertEmployee[]): Promise<number> {
    if (records.length === 0) return 0;
    const BATCH = 500;
    let count = 0;
    for (let i = 0; i < records.length; i += BATCH) {
      const batch = records.slice(i, i + BATCH);
      await db.insert(employees).values(batch);
      count += batch.length;
    }
    return count;
  }

  async deleteEmployeesByTenant(tenantId: number): Promise<number> {
    const result = await db.delete(employees).where(eq(employees.tenantId, tenantId)).returning();
    return result.length;
  }

  async getSnapshotSchedules(tenantId: number): Promise<SnapshotSchedule[]> {
    return db.select().from(snapshotSchedules).where(eq(snapshotSchedules.tenantId, tenantId));
  }

  async upsertSnapshotSchedule(data: InsertSnapshotSchedule): Promise<SnapshotSchedule> {
    const existing = await db.select().from(snapshotSchedules)
      .where(and(eq(snapshotSchedules.tenantId, data.tenantId), eq(snapshotSchedules.fiscalWeek, data.fiscalWeek)));
    if (existing.length > 0) {
      const [updated] = await db.update(snapshotSchedules)
        .set({ frequencyMinutes: data.frequencyMinutes, enabled: data.enabled, nextRun: data.nextRun })
        .where(eq(snapshotSchedules.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(snapshotSchedules).values(data).returning();
    return created;
  }

  async deleteSnapshotSchedule(id: number, tenantId: number): Promise<void> {
    await db.delete(snapshotSchedules).where(and(eq(snapshotSchedules.id, id), eq(snapshotSchedules.tenantId, tenantId)));
  }

  async updateSnapshotScheduleLastRun(id: number): Promise<void> {
    await db.update(snapshotSchedules).set({ lastRun: new Date() }).where(eq(snapshotSchedules.id, id));
  }

  async getDealComments(tenantId: number, accountKey: string): Promise<DealComment[]> {
    return db.select().from(dealComments)
      .where(and(eq(dealComments.tenantId, tenantId), eq(dealComments.accountKey, accountKey)))
      .orderBy(sql`created_at DESC`);
  }

  async createDealComment(comment: InsertDealComment): Promise<DealComment> {
    const [created] = await db.insert(dealComments).values(comment).returning();
    return created;
  }

  async getDealActions(tenantId: number, accountKey: string): Promise<DealAction[]> {
    return db.select().from(dealActions)
      .where(and(eq(dealActions.tenantId, tenantId), eq(dealActions.accountKey, accountKey)))
      .orderBy(sql`created_at DESC`);
  }

  async getAllDealActions(tenantId: number): Promise<DealAction[]> {
    return db.select().from(dealActions)
      .where(eq(dealActions.tenantId, tenantId))
      .orderBy(sql`created_at DESC`);
  }

  async getAllDealComments(tenantId: number): Promise<DealComment[]> {
    return db.select().from(dealComments)
      .where(eq(dealComments.tenantId, tenantId))
      .orderBy(sql`created_at DESC`);
  }

  async createDealAction(action: InsertDealAction): Promise<DealAction> {
    const [created] = await db.insert(dealActions).values(action).returning();
    return created;
  }

  async updateDealAction(id: number, tenantId: number, data: Partial<DealAction>): Promise<DealAction | undefined> {
    const [updated] = await db.update(dealActions)
      .set(data)
      .where(and(eq(dealActions.id, id), eq(dealActions.tenantId, tenantId)))
      .returning();
    return updated;
  }

  async getAgentActionTemplates(tenantId: number): Promise<AgentActionTemplate[]> {
    return db.select().from(agentActionTemplates)
      .where(eq(agentActionTemplates.tenantId, tenantId))
      .orderBy(sql`created_at DESC`);
  }

  async getAgentActionTemplate(id: number, tenantId: number): Promise<AgentActionTemplate | undefined> {
    const [template] = await db.select().from(agentActionTemplates)
      .where(and(eq(agentActionTemplates.id, id), eq(agentActionTemplates.tenantId, tenantId)));
    return template;
  }

  async createAgentActionTemplate(template: InsertAgentActionTemplate): Promise<AgentActionTemplate> {
    const [created] = await db.insert(agentActionTemplates).values(template).returning();
    return created;
  }

  async updateAgentActionTemplate(id: number, tenantId: number, data: Partial<AgentActionTemplate>): Promise<AgentActionTemplate | undefined> {
    const [updated] = await db.update(agentActionTemplates)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(agentActionTemplates.id, id), eq(agentActionTemplates.tenantId, tenantId)))
      .returning();
    return updated;
  }

  async deleteAgentActionTemplate(id: number, tenantId: number): Promise<boolean> {
    const result = await db.delete(agentActionTemplates)
      .where(and(eq(agentActionTemplates.id, id), eq(agentActionTemplates.tenantId, tenantId)));
    return (result.rowCount ?? 0) > 0;
  }

  async getAgentActionRuns(tenantId: number, targetType: string, targetKey: string): Promise<AgentActionRun[]> {
    return db.select().from(agentActionRuns)
      .where(and(
        eq(agentActionRuns.tenantId, tenantId),
        eq(agentActionRuns.targetType, targetType),
        eq(agentActionRuns.targetKey, targetKey),
      ))
      .orderBy(sql`created_at DESC`);
  }

  async createAgentActionRun(run: InsertAgentActionRun): Promise<AgentActionRun> {
    const [created] = await db.insert(agentActionRuns).values(run).returning();
    return created;
  }

  async getUserAgents(tenantId: number, userId: number): Promise<UserAgent[]> {
    return db.select().from(userAgents)
      .where(and(eq(userAgents.tenantId, tenantId), eq(userAgents.userId, userId)))
      .orderBy(sql`created_at DESC`);
  }

  async getAllUserAgentsForTenant(tenantId: number): Promise<(UserAgent & { userFirstName?: string; userLastName?: string; userEmail?: string })[]> {
    const results = await db.select({
      id: userAgents.id,
      tenantId: userAgents.tenantId,
      userId: userAgents.userId,
      parentTemplateId: userAgents.parentTemplateId,
      name: userAgents.name,
      description: userAgents.description,
      customPrompt: userAgents.customPrompt,
      tools: userAgents.tools,
      isActive: userAgents.isActive,
      createdAt: userAgents.createdAt,
      updatedAt: userAgents.updatedAt,
      userFirstName: users.firstName,
      userLastName: users.lastName,
      userEmail: users.email,
    }).from(userAgents)
      .leftJoin(users, eq(userAgents.userId, users.id))
      .where(eq(userAgents.tenantId, tenantId))
      .orderBy(sql`${userAgents.createdAt} DESC`);
    return results;
  }

  async getUserAgent(id: number, tenantId: number, userId: number): Promise<UserAgent | undefined> {
    const [agent] = await db.select().from(userAgents)
      .where(and(eq(userAgents.id, id), eq(userAgents.tenantId, tenantId), eq(userAgents.userId, userId)));
    return agent;
  }

  async getUserAgentByTenant(id: number, tenantId: number): Promise<UserAgent | undefined> {
    const [agent] = await db.select().from(userAgents)
      .where(and(eq(userAgents.id, id), eq(userAgents.tenantId, tenantId)));
    return agent;
  }

  async createUserAgent(agent: InsertUserAgent): Promise<UserAgent> {
    const [created] = await db.insert(userAgents).values(agent).returning();
    return created;
  }

  async updateUserAgent(id: number, tenantId: number, userId: number, data: Partial<UserAgent>): Promise<UserAgent | undefined> {
    const [updated] = await db.update(userAgents)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(userAgents.id, id), eq(userAgents.tenantId, tenantId), eq(userAgents.userId, userId)))
      .returning();
    return updated;
  }

  async updateUserAgentByTenant(id: number, tenantId: number, data: Partial<UserAgent>): Promise<UserAgent | undefined> {
    const [updated] = await db.update(userAgents)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(userAgents.id, id), eq(userAgents.tenantId, tenantId)))
      .returning();
    return updated;
  }

  async deleteUserAgent(id: number, tenantId: number, userId: number): Promise<boolean> {
    const result = await db.delete(userAgents)
      .where(and(eq(userAgents.id, id), eq(userAgents.tenantId, tenantId), eq(userAgents.userId, userId)));
    return (result.rowCount ?? 0) > 0;
  }

  async getSellMoreItems(tenantId: number): Promise<SellMoreItem[]> {
    return db.select().from(sellMoreItems).where(eq(sellMoreItems.tenantId, tenantId));
  }

  async getSellMoreItem(id: number, tenantId: number): Promise<SellMoreItem | undefined> {
    const [item] = await db.select().from(sellMoreItems).where(and(eq(sellMoreItems.id, id), eq(sellMoreItems.tenantId, tenantId)));
    return item;
  }

  async createSellMoreItem(item: InsertSellMoreItem): Promise<SellMoreItem> {
    const [created] = await db.insert(sellMoreItems).values(item).returning();
    return created;
  }

  async updateSellMoreItemStatus(id: number, tenantId: number, status: string, reviewedById: number, reviewedByName: string, reviewNotes?: string, recipientEmails?: string): Promise<SellMoreItem | undefined> {
    const setData: any = { status, reviewedById, reviewedByName, reviewedAt: new Date(), reviewNotes: reviewNotes || null };
    if (recipientEmails !== undefined) setData.recipientEmails = recipientEmails;
    const [updated] = await db.update(sellMoreItems)
      .set(setData)
      .where(and(eq(sellMoreItems.id, id), eq(sellMoreItems.tenantId, tenantId)))
      .returning();
    return updated;
  }

  async deleteSellMoreItem(id: number, tenantId: number): Promise<void> {
    await db.delete(sellMoreItems).where(and(eq(sellMoreItems.id, id), eq(sellMoreItems.tenantId, tenantId)));
  }

  async getSellMoreCampaignItems(campaignId: number, tenantId: number): Promise<SellMoreItem[]> {
    return db.select().from(sellMoreItems).where(and(eq(sellMoreItems.campaignId, campaignId), eq(sellMoreItems.tenantId, tenantId)));
  }

  async getSellMoreCampaigns(tenantId: number): Promise<SellMoreCampaign[]> {
    return db.select().from(sellMoreCampaigns).where(eq(sellMoreCampaigns.tenantId, tenantId));
  }

  async getSellMoreCampaign(id: number, tenantId: number): Promise<SellMoreCampaign | undefined> {
    const [campaign] = await db.select().from(sellMoreCampaigns).where(and(eq(sellMoreCampaigns.id, id), eq(sellMoreCampaigns.tenantId, tenantId)));
    return campaign;
  }

  async createSellMoreCampaign(campaign: InsertSellMoreCampaign): Promise<SellMoreCampaign> {
    const [created] = await db.insert(sellMoreCampaigns).values(campaign).returning();
    return created;
  }

  async updateSellMoreCampaignStats(id: number, tenantId: number): Promise<void> {
    const items = await db.select().from(sellMoreItems).where(and(eq(sellMoreItems.campaignId, id), eq(sellMoreItems.tenantId, tenantId)));
    const itemCount = items.length;
    const approvedCount = items.filter(i => i.status === 'approved').length;
    const rejectedCount = items.filter(i => i.status === 'rejected').length;
    await db.update(sellMoreCampaigns).set({ itemCount, approvedCount, rejectedCount }).where(and(eq(sellMoreCampaigns.id, id), eq(sellMoreCampaigns.tenantId, tenantId)));
  }

  async updateSellMoreCampaignParsedCriteria(id: number, tenantId: number, parsedCriteria: string): Promise<void> {
    await db.update(sellMoreCampaigns).set({ parsedCriteria }).where(and(eq(sellMoreCampaigns.id, id), eq(sellMoreCampaigns.tenantId, tenantId)));
  }

  async getSalesChallenges(tenantId: number): Promise<SalesChallenge[]> {
    return db.select().from(salesChallenges).where(eq(salesChallenges.tenantId, tenantId)).orderBy(sql`${salesChallenges.createdAt} DESC`);
  }

  async getSalesChallenge(id: number, tenantId: number): Promise<SalesChallenge | undefined> {
    const [challenge] = await db.select().from(salesChallenges).where(and(eq(salesChallenges.id, id), eq(salesChallenges.tenantId, tenantId)));
    return challenge;
  }

  async createSalesChallenge(challenge: InsertSalesChallenge): Promise<SalesChallenge> {
    const [created] = await db.insert(salesChallenges).values(challenge).returning();
    return created;
  }

  async updateSalesChallenge(id: number, tenantId: number, data: Partial<SalesChallenge>): Promise<SalesChallenge | undefined> {
    const [updated] = await db.update(salesChallenges).set(data).where(and(eq(salesChallenges.id, id), eq(salesChallenges.tenantId, tenantId))).returning();
    return updated;
  }

  async deleteSalesChallenge(id: number, tenantId: number): Promise<void> {
    await db.delete(challengeParticipants).where(and(eq(challengeParticipants.challengeId, id), eq(challengeParticipants.tenantId, tenantId)));
    await db.delete(salesChallenges).where(and(eq(salesChallenges.id, id), eq(salesChallenges.tenantId, tenantId)));
  }

  async getChallengeParticipants(challengeId: number, tenantId: number): Promise<ChallengeParticipant[]> {
    return db.select().from(challengeParticipants).where(and(eq(challengeParticipants.challengeId, challengeId), eq(challengeParticipants.tenantId, tenantId)));
  }

  async joinChallenge(participant: InsertChallengeParticipant): Promise<ChallengeParticipant> {
    const [created] = await db.insert(challengeParticipants).values(participant).returning();
    return created;
  }

  async updateParticipantProgress(id: number, tenantId: number, currentValue: number): Promise<ChallengeParticipant | undefined> {
    const [participant] = await db.select().from(challengeParticipants)
      .where(and(eq(challengeParticipants.id, id), eq(challengeParticipants.tenantId, tenantId)));
    if (!participant) return undefined;
    const badgeEarned = participant.badgeEarned || currentValue >= participant.targetValue;
    const [updated] = await db.update(challengeParticipants)
      .set({ currentValue, lastUpdatedAt: new Date(), badgeEarned })
      .where(and(eq(challengeParticipants.id, id), eq(challengeParticipants.tenantId, tenantId)))
      .returning();
    return updated;
  }

  async getChallengeLeaderboard(challengeId: number, tenantId: number): Promise<ChallengeParticipant[]> {
    return db.select().from(challengeParticipants)
      .where(and(eq(challengeParticipants.challengeId, challengeId), eq(challengeParticipants.tenantId, tenantId)))
      .orderBy(sql`${challengeParticipants.currentValue} DESC`);
  }

  async getUserChallenges(userId: number, tenantId: number): Promise<ChallengeParticipant[]> {
    return db.select().from(challengeParticipants)
      .where(and(eq(challengeParticipants.userId, userId), eq(challengeParticipants.tenantId, tenantId)));
  }
  async getUserPersonaAssignments(tenantId: number): Promise<UserPersonaAssignment[]> {
    return db.select().from(userPersonaAssignments).where(eq(userPersonaAssignments.tenantId, tenantId));
  }

  async getUserPersonaAssignment(userId: number, tenantId: number): Promise<UserPersonaAssignment | undefined> {
    const [assignment] = await db.select().from(userPersonaAssignments)
      .where(and(eq(userPersonaAssignments.userId, userId), eq(userPersonaAssignments.tenantId, tenantId)));
    return assignment;
  }

  async createUserPersonaAssignment(assignment: InsertUserPersonaAssignment): Promise<UserPersonaAssignment> {
    const [created] = await db.insert(userPersonaAssignments).values(assignment).returning();
    return created;
  }

  async updateUserPersonaAssignment(id: number, tenantId: number, data: Partial<UserPersonaAssignment>): Promise<UserPersonaAssignment | undefined> {
    const [updated] = await db.update(userPersonaAssignments).set(data)
      .where(and(eq(userPersonaAssignments.id, id), eq(userPersonaAssignments.tenantId, tenantId))).returning();
    return updated;
  }

  async deleteUserPersonaAssignment(id: number, tenantId: number): Promise<void> {
    await db.delete(userPersonaAssignments).where(and(eq(userPersonaAssignments.id, id), eq(userPersonaAssignments.tenantId, tenantId)));
  }

  async bulkCreateUserPersonaAssignments(assignments: InsertUserPersonaAssignment[]): Promise<UserPersonaAssignment[]> {
    if (assignments.length === 0) return [];
    return db.insert(userPersonaAssignments).values(assignments).returning();
  }
  async getSwatTeams(tenantId: number): Promise<SwatTeam[]> {
    return db.select().from(swatTeams).where(eq(swatTeams.tenantId, tenantId));
  }

  async getSwatTeam(id: number, tenantId: number): Promise<SwatTeam | undefined> {
    const [team] = await db.select().from(swatTeams).where(and(eq(swatTeams.id, id), eq(swatTeams.tenantId, tenantId)));
    return team;
  }

  async getSwatTeamsByAccount(accountId: string, tenantId: number): Promise<SwatTeam[]> {
    return db.select().from(swatTeams).where(and(eq(swatTeams.accountId, accountId), eq(swatTeams.tenantId, tenantId)));
  }

  async createSwatTeam(team: InsertSwatTeam): Promise<SwatTeam> {
    const [created] = await db.insert(swatTeams).values(team).returning();
    return created;
  }

  async updateSwatTeam(id: number, tenantId: number, data: Partial<SwatTeam>): Promise<SwatTeam | undefined> {
    const [updated] = await db.update(swatTeams).set(data).where(and(eq(swatTeams.id, id), eq(swatTeams.tenantId, tenantId))).returning();
    return updated;
  }

  async deleteSwatTeam(id: number, tenantId: number): Promise<void> {
    await db.delete(swatTeams).where(and(eq(swatTeams.id, id), eq(swatTeams.tenantId, tenantId)));
  }

  async getSwatWorkstreams(swatTeamId: number, tenantId: number): Promise<SwatWorkstream[]> {
    return db.select().from(swatWorkstreams).where(and(eq(swatWorkstreams.swatTeamId, swatTeamId), eq(swatWorkstreams.tenantId, tenantId))).orderBy(swatWorkstreams.sortOrder);
  }

  async createSwatWorkstream(workstream: InsertSwatWorkstream): Promise<SwatWorkstream> {
    const [created] = await db.insert(swatWorkstreams).values(workstream).returning();
    return created;
  }

  async updateSwatWorkstream(id: number, tenantId: number, data: Partial<SwatWorkstream>): Promise<SwatWorkstream | undefined> {
    const [updated] = await db.update(swatWorkstreams).set(data).where(and(eq(swatWorkstreams.id, id), eq(swatWorkstreams.tenantId, tenantId))).returning();
    return updated;
  }

  async deleteSwatWorkstream(id: number, tenantId: number): Promise<void> {
    await db.delete(swatWorkstreams).where(and(eq(swatWorkstreams.id, id), eq(swatWorkstreams.tenantId, tenantId)));
  }

  async getSwatTasks(swatTeamId: number, tenantId: number): Promise<SwatTask[]> {
    return db.select().from(swatTasks).where(and(eq(swatTasks.swatTeamId, swatTeamId), eq(swatTasks.tenantId, tenantId))).orderBy(swatTasks.sortOrder);
  }

  async getSwatTasksByWorkstream(workstreamId: number, tenantId: number): Promise<SwatTask[]> {
    return db.select().from(swatTasks).where(and(eq(swatTasks.workstreamId, workstreamId), eq(swatTasks.tenantId, tenantId))).orderBy(swatTasks.sortOrder);
  }

  async createSwatTask(task: InsertSwatTask): Promise<SwatTask> {
    const [created] = await db.insert(swatTasks).values(task).returning();
    return created;
  }

  async updateSwatTask(id: number, tenantId: number, data: Partial<SwatTask>): Promise<SwatTask | undefined> {
    const [updated] = await db.update(swatTasks).set(data).where(and(eq(swatTasks.id, id), eq(swatTasks.tenantId, tenantId))).returning();
    return updated;
  }

  async deleteSwatTask(id: number, tenantId: number): Promise<void> {
    await db.delete(swatTasks).where(and(eq(swatTasks.id, id), eq(swatTasks.tenantId, tenantId)));
  }

  async getSwatRisks(swatTeamId: number, tenantId: number): Promise<SwatRisk[]> {
    return db.select().from(swatRisks).where(and(eq(swatRisks.swatTeamId, swatTeamId), eq(swatRisks.tenantId, tenantId))).orderBy(swatRisks.severity);
  }

  async createSwatRisk(risk: InsertSwatRisk): Promise<SwatRisk> {
    const [created] = await db.insert(swatRisks).values(risk).returning();
    return created;
  }

  async updateSwatRisk(id: number, tenantId: number, data: Partial<SwatRisk>): Promise<SwatRisk | undefined> {
    const [updated] = await db.update(swatRisks).set(data).where(and(eq(swatRisks.id, id), eq(swatRisks.tenantId, tenantId))).returning();
    return updated;
  }

  async deleteSwatRisk(id: number, tenantId: number): Promise<void> {
    await db.delete(swatRisks).where(and(eq(swatRisks.id, id), eq(swatRisks.tenantId, tenantId)));
  }

  async getSwatMembers(swatTeamId: number, tenantId: number): Promise<SwatMember[]> {
    return db.select().from(swatMembers).where(and(eq(swatMembers.swatTeamId, swatTeamId), eq(swatMembers.tenantId, tenantId))).orderBy(sql`${swatMembers.isLead} DESC`, swatMembers.name);
  }

  async createSwatMember(member: InsertSwatMember): Promise<SwatMember> {
    const [created] = await db.insert(swatMembers).values(member).returning();
    return created;
  }

  async deleteSwatMember(id: number, tenantId: number): Promise<void> {
    await db.delete(swatMembers).where(and(eq(swatMembers.id, id), eq(swatMembers.tenantId, tenantId)));
  }

  async getSwatUpdates(swatTeamId: number, tenantId: number): Promise<SwatUpdate[]> {
    return db.select().from(swatUpdates).where(and(eq(swatUpdates.swatTeamId, swatTeamId), eq(swatUpdates.tenantId, tenantId))).orderBy(sql`${swatUpdates.createdAt} DESC`);
  }

  async createSwatUpdate(update: InsertSwatUpdate): Promise<SwatUpdate> {
    const [created] = await db.insert(swatUpdates).values(update).returning();
    return created;
  }

  async createForecastCallHistory(data: InsertForecastCallHistory): Promise<ForecastCallHistory> {
    const [entry] = await db.insert(forecastCallHistory).values(data).returning();
    return entry;
  }

  async getForecastCallHistory(tenantId: number, quarter?: string, filters?: { submittedById?: number; geo?: string; area?: string; region?: string }): Promise<ForecastCallHistory[]> {
    const conditions = [eq(forecastCallHistory.tenantId, tenantId)];
    if (quarter) conditions.push(eq(forecastCallHistory.quarter, quarter));
    if (filters?.submittedById) conditions.push(eq(forecastCallHistory.submittedById, filters.submittedById));
    if (filters?.geo) conditions.push(sql`${filters.geo} = ANY(${forecastCallHistory.geoScope})`);
    if (filters?.area) conditions.push(sql`${filters.area} = ANY(${forecastCallHistory.areaScope})`);
    if (filters?.region) conditions.push(sql`${filters.region} = ANY(${forecastCallHistory.regionScope})`);
    return db.select().from(forecastCallHistory).where(and(...conditions)).orderBy(forecastCallHistory.submittedAt);
  }
  async getTerritoryOwners(tenantId: number): Promise<TerritoryOwner[]> {
    return db.select().from(territoryOwners).where(eq(territoryOwners.tenantId, tenantId));
  }

  async upsertTerritoryOwners(tenantId: number, owners: InsertTerritoryOwner[]): Promise<number> {
    await db.delete(territoryOwners).where(eq(territoryOwners.tenantId, tenantId));
    if (owners.length === 0) return 0;
    await db.insert(territoryOwners).values(owners);
    return owners.length;
  }
  async getAccountSalesPlan(tenantId: number, accountKey: string): Promise<AccountSalesPlan | undefined> {
    const [plan] = await db.select().from(accountSalesPlans).where(and(eq(accountSalesPlans.tenantId, tenantId), eq(accountSalesPlans.accountKey, accountKey)));
    return plan;
  }

  async upsertAccountSalesPlan(plan: InsertAccountSalesPlan): Promise<AccountSalesPlan> {
    const existing = await this.getAccountSalesPlan(plan.tenantId, plan.accountKey);
    if (existing) {
      const [updated] = await db.update(accountSalesPlans).set(plan).where(and(eq(accountSalesPlans.tenantId, plan.tenantId), eq(accountSalesPlans.accountKey, plan.accountKey))).returning();
      return updated;
    }
    const [created] = await db.insert(accountSalesPlans).values(plan).returning();
    return created;
  }

  async getSalesPlays(tenantId: number): Promise<SalesPlay[]> {
    return db.select().from(salesPlays).where(eq(salesPlays.tenantId, tenantId)).orderBy(desc(salesPlays.createdAt));
  }

  async createSalesPlay(play: InsertSalesPlay): Promise<SalesPlay> {
    const [created] = await db.insert(salesPlays).values(play).returning();
    return created;
  }

  async updateSalesPlay(id: number, tenantId: number, data: Partial<SalesPlay>): Promise<SalesPlay | undefined> {
    const [updated] = await db.update(salesPlays).set(data).where(and(eq(salesPlays.id, id), eq(salesPlays.tenantId, tenantId))).returning();
    return updated;
  }

  async deleteSalesPlay(id: number, tenantId: number): Promise<void> {
    await db.delete(accountSalesPlaySelections).where(and(eq(accountSalesPlaySelections.salesPlayId, id), eq(accountSalesPlaySelections.tenantId, tenantId)));
    await db.delete(salesPlays).where(and(eq(salesPlays.id, id), eq(salesPlays.tenantId, tenantId)));
  }

  async getAccountSalesPlaySelections(tenantId: number, accountKey: string): Promise<AccountSalesPlaySelection[]> {
    return db.select().from(accountSalesPlaySelections).where(and(eq(accountSalesPlaySelections.tenantId, tenantId), eq(accountSalesPlaySelections.accountKey, accountKey)));
  }

  async upsertAccountSalesPlaySelection(selection: InsertAccountSalesPlaySelection): Promise<AccountSalesPlaySelection> {
    const [existing] = await db.select().from(accountSalesPlaySelections).where(and(eq(accountSalesPlaySelections.tenantId, selection.tenantId), eq(accountSalesPlaySelections.accountKey, selection.accountKey), eq(accountSalesPlaySelections.salesPlayId, selection.salesPlayId)));
    if (existing) {
      const updateData: any = { isRelevant: selection.isRelevant };
      if (selection.likelySuccessful !== undefined) updateData.likelySuccessful = selection.likelySuccessful;
      if (selection.comment !== undefined) updateData.comment = selection.comment;
      const [updated] = await db.update(accountSalesPlaySelections).set(updateData).where(eq(accountSalesPlaySelections.id, existing.id)).returning();
      return updated;
    }
    const [created] = await db.insert(accountSalesPlaySelections).values(selection).returning();
    return created;
  }

  async deleteAccountSalesPlaySelection(id: number, tenantId: number): Promise<void> {
    await db.delete(accountSalesPlaySelections).where(and(eq(accountSalesPlaySelections.id, id), eq(accountSalesPlaySelections.tenantId, tenantId)));
  }

  async createQmiSession(session: InsertQmiSession): Promise<QmiSession> {
    const [created] = await db.insert(qmiSessions).values(session).returning();
    return created;
  }

  async getQmiSessions(tenantId: number, filters?: { userId?: number; geo?: string; area?: string; territory?: string }): Promise<QmiSession[]> {
    const conditions = [eq(qmiSessions.tenantId, tenantId)];
    if (filters?.userId) conditions.push(eq(qmiSessions.userId, filters.userId));
    if (filters?.geo) conditions.push(eq(qmiSessions.geo, filters.geo));
    if (filters?.area) conditions.push(eq(qmiSessions.area, filters.area));
    if (filters?.territory) conditions.push(eq(qmiSessions.territory, filters.territory));
    return db.select().from(qmiSessions).where(and(...conditions)).orderBy(desc(qmiSessions.createdAt));
  }

  async getQmiSession(id: number, tenantId: number): Promise<QmiSession | undefined> {
    const [session] = await db.select().from(qmiSessions).where(and(eq(qmiSessions.id, id), eq(qmiSessions.tenantId, tenantId)));
    return session;
  }

  async updateQmiSession(id: number, tenantId: number, data: Partial<QmiSession>): Promise<QmiSession | undefined> {
    const [updated] = await db.update(qmiSessions).set(data).where(and(eq(qmiSessions.id, id), eq(qmiSessions.tenantId, tenantId))).returning();
    return updated;
  }

  async createQmiMessage(message: InsertQmiMessage): Promise<QmiMessage> {
    const [created] = await db.insert(qmiMessages).values(message).returning();
    return created;
  }

  async getQmiMessages(sessionId: number): Promise<QmiMessage[]> {
    return db.select().from(qmiMessages).where(eq(qmiMessages.sessionId, sessionId)).orderBy(qmiMessages.createdAt);
  }

  async getAdhocDashboards(tenantId: number, userId: number): Promise<AdhocDashboard[]> {
    return db.select().from(adhocDashboards).where(and(eq(adhocDashboards.tenantId, tenantId), eq(adhocDashboards.userId, userId))).orderBy(desc(adhocDashboards.updatedAt));
  }

  async getAdhocDashboard(id: number, tenantId: number): Promise<AdhocDashboard | undefined> {
    const [dashboard] = await db.select().from(adhocDashboards).where(and(eq(adhocDashboards.id, id), eq(adhocDashboards.tenantId, tenantId)));
    return dashboard;
  }

  async createAdhocDashboard(dashboard: InsertAdhocDashboard): Promise<AdhocDashboard> {
    const [created] = await db.insert(adhocDashboards).values(dashboard).returning();
    return created;
  }

  async updateAdhocDashboard(id: number, tenantId: number, data: Partial<AdhocDashboard>): Promise<AdhocDashboard | undefined> {
    const [updated] = await db.update(adhocDashboards).set({ ...data, updatedAt: new Date() }).where(and(eq(adhocDashboards.id, id), eq(adhocDashboards.tenantId, tenantId))).returning();
    return updated;
  }

  async deleteAdhocDashboard(id: number, tenantId: number): Promise<void> {
    await db.delete(adhocDashboards).where(and(eq(adhocDashboards.id, id), eq(adhocDashboards.tenantId, tenantId)));
  }

  async createDealCoachingSession(session: InsertDealCoachingSession): Promise<DealCoachingSession> {
    const [created] = await db.insert(dealCoachingSessions).values(session).returning();
    return created;
  }

  async getDealCoachingSessions(tenantId: number, opportunityId?: number): Promise<DealCoachingSession[]> {
    if (opportunityId) {
      return db.select().from(dealCoachingSessions).where(and(eq(dealCoachingSessions.tenantId, tenantId), eq(dealCoachingSessions.opportunityId, opportunityId))).orderBy(desc(dealCoachingSessions.createdAt));
    }
    return db.select().from(dealCoachingSessions).where(eq(dealCoachingSessions.tenantId, tenantId)).orderBy(desc(dealCoachingSessions.createdAt));
  }

  async getDealCoachingSession(id: number, tenantId: number): Promise<DealCoachingSession | undefined> {
    const [session] = await db.select().from(dealCoachingSessions).where(and(eq(dealCoachingSessions.id, id), eq(dealCoachingSessions.tenantId, tenantId)));
    return session;
  }

  async updateDealCoachingSession(id: number, tenantId: number, data: Partial<DealCoachingSession>): Promise<DealCoachingSession | undefined> {
    const [updated] = await db.update(dealCoachingSessions).set(data).where(and(eq(dealCoachingSessions.id, id), eq(dealCoachingSessions.tenantId, tenantId))).returning();
    return updated;
  }

  async createDealCoachingMessage(message: InsertDealCoachingMessage): Promise<DealCoachingMessage> {
    const [created] = await db.insert(dealCoachingMessages).values(message).returning();
    return created;
  }

  async getDealCoachingMessages(sessionId: number): Promise<DealCoachingMessage[]> {
    return db.select().from(dealCoachingMessages).where(eq(dealCoachingMessages.sessionId, sessionId)).orderBy(dealCoachingMessages.createdAt);
  }
}

export const storage = new DatabaseStorage();

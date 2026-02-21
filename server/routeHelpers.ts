import type { Request, Response, NextFunction } from "express";
import { storage } from "./storage";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { eq } from "drizzle-orm";
import { opportunities } from "@shared/schema";
import { isClosedWon, isOpen, getOppIarr, generateFiscalQuarters, getFiscalQuarterRange, formatCurrency } from "@shared/constants";

declare module "express-session" {
  interface SessionData {
    userId: number;
    tenantId: number;
  }
}

const scryptAsync = promisify(scrypt);

const DEV_SKIP_AUTH = process.env.DEV_SKIP_AUTH === "true";

export async function autoLoginDemoUser(req: Request) {
  if (DEV_SKIP_AUTH && !req.session?.userId) {
    const demoUser = await storage.getUserByEmail("demo@revpulse.com");
    if (demoUser) {
      req.session.userId = demoUser.id;
      req.session.tenantId = demoUser.tenantId;
    }
  }
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

export async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const buf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(buf, Buffer.from(hashed, "hex"));
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  await autoLoginDemoUser(req);
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  const user = await storage.getUser(req.session.userId);
  if (!user) {
    return res.status(401).json({ message: "User not found" });
  }
  (req as any).user = user;
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  await autoLoginDemoUser(req);
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Not authenticated" });
  }
  const user = await storage.getUser(req.session.userId);
  if (!user || user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  (req as any).user = user;
  next();
}

export type TerritoryScope = {
  level: string;
  geo: string | null;
  area: string | null;
  region: string | null;
  territory: string | null;
};

export async function getTerritoryScope(req: Request): Promise<TerritoryScope | null> {
  const tenantId = req.session.tenantId;
  if (!tenantId) return null;

  const viewAsUserId = (req.session as any).viewAsUserId;
  const userId = viewAsUserId || (req as any).user?.id || req.session.userId;

  if (!userId) return null;

  if (!viewAsUserId) {
    const user = (req as any).user;
    if (user?.role === "admin") return null;
  }

  const assignment = await storage.getUserPersonaAssignment(userId, tenantId);
  if (!assignment) return null;

  const persona = await storage.getPersona(assignment.personaId);
  if (!persona || persona.territoryLevel === "global") return null;

  return {
    level: persona.territoryLevel,
    geo: assignment.territoryGeo,
    area: assignment.territoryArea,
    region: assignment.territoryRegion,
    territory: assignment.territoryName,
  };
}

export function buildTerritoryFilter(scope: TerritoryScope) {
  const conditions: any[] = [];
  if (scope.geo) conditions.push(eq(opportunities.territoryUltimateGeo, scope.geo));
  if (scope.area) conditions.push(eq(opportunities.territoryArea, scope.area));
  if (scope.region) conditions.push(eq(opportunities.territoryRegion, scope.region));
  return conditions;
}

export function getEffectiveScopeLevel(scope: TerritoryScope | null): string {
  if (!scope) return "global";
  if (scope.territory) return "territory";
  if (scope.region) return "region";
  if (scope.area) return "area";
  if (scope.geo) return "geo";
  return "global";
}

export function applyTerritoryScopeToOpps(opps: any[], scope: { geo: string | null; area: string | null; region: string | null; territory: string | null } | null): any[] {
  if (!scope) return opps;
  return opps.filter(o => {
    if (scope.geo && o.territoryUltimateGeo !== scope.geo) return false;
    if (scope.area && o.territoryArea !== scope.area) return false;
    if (scope.region && o.territoryRegion !== scope.region) return false;
    if (scope.territory && o.territoryName !== scope.territory) return false;
    return true;
  });
}

export async function getScopedAccountKeys(tenantId: number, scope: { geo: string | null; area: string | null; region: string | null; territory: string | null } | null): Promise<Set<string> | null> {
  if (!scope) return null;
  const opps = await storage.getOpportunities(tenantId);
  const scopedOpps = applyTerritoryScopeToOpps(opps, scope);
  const keys = new Set<string>();
  for (const o of scopedOpps) {
    if (o.ultimateParentIdLong) keys.add(o.ultimateParentIdLong);
    if (o.accountIdLong) keys.add(o.accountIdLong);
  }
  return keys;
}

export async function getUserPersonaInfo(req: Request): Promise<{ personaName: string; userEmail: string; actionsOwnOnly: boolean } | null> {
  const tenantId = req.session?.tenantId ?? (req as any).user?.tenantId;
  const viewAsUserId = (req.session as any)?.viewAsUserId;
  const userId = viewAsUserId || (req.session?.userId ?? (req as any).user?.id);
  if (!userId || !tenantId) return null;

  const assignment = await storage.getUserPersonaAssignment(userId, tenantId);
  if (!assignment) return null;

  const persona = await storage.getPersona(assignment.personaId);
  if (!persona) return null;

  const user = await storage.getUser(userId);
  return { personaName: persona.name, userEmail: user?.email || "", actionsOwnOnly: persona.actionsOwnOnly ?? false };
}

export async function getPersonaScopedAccountKeys(req: Request): Promise<Set<string> | null> {
  const info = await getUserPersonaInfo(req);
  if (!info) return null;

  const pName = info.personaName.toLowerCase();
  const tenantId = req.session?.tenantId ?? (req as any).user?.tenantId;
  if (!tenantId) return null;

  if (pName === "customer success manager" || pName === "execution user" || pName === "account executive") {
    const keys = new Set<string>();

    const assignments = await storage.getAccountFunctionalAssignments(tenantId);
    for (const a of assignments) {
      if (a.assignedPersonEmail && a.assignedPersonEmail.toLowerCase() === info.userEmail.toLowerCase()) {
        keys.add(a.accountKey);
      }
    }

    if (pName === "execution user" || pName === "account executive") {
      const allSwatTeams = await storage.getSwatTeams(tenantId);
      for (const team of allSwatTeams) {
        const members = await storage.getSwatMembers(team.id, tenantId);
        const isMember = members.some(m => m.email && m.email.toLowerCase() === info.userEmail.toLowerCase());
        if (isMember && team.accountKey) {
          keys.add(team.accountKey);
        }
      }
    }

    return keys;
  }

  return null;
}

export type BillingSegmentIarrMap = Map<string, number>;

export function buildBillingSegmentIarrMap(segments: any[], quarterRange?: { start: Date; end: Date } | null): BillingSegmentIarrMap {
  const map: BillingSegmentIarrMap = new Map();
  for (const seg of segments) {
    if (seg.billedIarr == null) continue;
    if (quarterRange) {
      const dateStr = seg.closeDate || seg.startDate;
      if (!dateStr) continue;
      let d: Date | null = null;
      const numVal = parseFloat(dateStr);
      if (!isNaN(numVal) && numVal > 30000 && numVal < 70000) {
        d = new Date(Date.UTC(1899, 11, 30 + numVal));
      } else {
        d = new Date(dateStr);
      }
      if (!d || isNaN(d.getTime())) continue;
      if (d < quarterRange.start || d > quarterRange.end) continue;
    }
    const key = seg.opportunityId;
    map.set(key, (map.get(key) || 0) + Number(seg.billedIarr));
  }
  return map;
}

export function getAmountWithBillingSegments(o: any, bsMap: BillingSegmentIarrMap | null): number {
  if (bsMap && bsMap.size > 0 && bsMap.has(o.opportunityId)) {
    return bsMap.get(o.opportunityId)!;
  }
  return o.segmentReportingQuarterIarrConverted ?? 0;
}

export async function computeActionPriority(tenantId: number, accountKey: string): Promise<string> {
  const { isClosedWon, isOpen } = await import("@shared/constants");
  try {
    const opps = await storage.getOpportunities(tenantId);
    const accountOpps = opps.filter((o: any) =>
      (o.ultimateParentIdLong === accountKey || o.accountIdLong === accountKey) &&
      !isClosedWon(o.stage) && isOpen(o.stage)
    );
    const totalAccountValue = accountOpps.reduce((s: number, o: any) => s + (o.segmentReportingQuarterIarrConverted ?? 0), 0);
    const allOpenOpps = opps.filter((o: any) => isOpen(o.stage));
    const allValues = allOpenOpps.map((o: any) => o.segmentReportingQuarterIarrConverted ?? 0).sort((a: number, b: number) => b - a);
    const p90Threshold = allValues.length > 0 ? allValues[Math.floor(allValues.length * 0.1)] || 0 : 0;
    const medianValue = allValues.length > 0 ? allValues[Math.floor(allValues.length * 0.5)] || 0 : 0;
    const hasCommitDeals = accountOpps.some((o: any) => o.forecastCategory === "Commit");
    const hasHighRisk = accountOpps.some((o: any) => o.riskScore > 60);
    if (totalAccountValue >= p90Threshold && p90Threshold > 0) return "P1";
    if (totalAccountValue >= medianValue && medianValue > 0 || hasCommitDeals || hasHighRisk) return "P2";
    if (totalAccountValue > 0) return "P3";
    return "P4";
  } catch {
    return "P3";
  }
}

export const UPLOAD_HEADER_MAP: Record<string, string> = {
  "Opportunity Id Long": "opportunityId",
  "Opportunity Name": "name",
  "Account Name: Account ID Long": "accountIdLong",
  "Account Name: Account Name": "accountName",
  "Ultimate Parent Id Long": "ultimateParentIdLong",
  "Account Name: Ultimate Parent Name": "ultimateParentName",
  "Territory: Ultimate Geo": "territoryUltimateGeo",
  "Territory: Area": "territoryArea",
  "Territory: Region": "territoryRegion",
  "Close Date": "closeDate",
  "Stage": "stage",
  "Type": "type",
  "Deal Type": "dealType",
  "Deal SubType": "dealSubType",
  "Forecast Category": "forecastCategory",
  "Segment Reporting Quarter iARR (converted) Currency": "iArrCurrency",
  "Segment Reporting Quarter iARR (converted)": "segmentReportingQuarterIarrConverted",
  "Billed ARR (converted) Currency": "billedArrCurrency",
  "Billed ARR (converted)": "billedArr",
  "Total Amount (converted) Currency": "totalAmountCurrency",
  "Total Amount (converted)": "totalAmount",
  "Total Amount - TCV (converted) Currency": "tcvCurrency",
  "Total Amount - TCV (converted)": "tcv",
  "Period1 Billing Amount (converted) Currency": "period1BillingCurrency",
  "Period1 Billing Amount (converted)": "period1BillingAmount",
  "Booked ARR (converted) Currency": "bookedArrCurrency",
  "Booked ARR (converted)": "bookedArr",
  "ARR to Renew (converted) Currency": "arrToRenewCurrency",
  "ARR to Renew (converted)": "arrToRenew",
  "Renewal Expiry Date": "renewalExpiryDate",
  "Duration": "duration",
  "Contract Start Date": "contractStartDate",
  "Contract End Date": "contractEndDate",
  "Reporting Date": "reportingDate",
  "Billing Cycle": "billingCycle",
  "Forecast Amount (converted) Currency": "forecastAmountCurrency",
  "Forecast Amount (converted)": "forecastAmount",
  "Account ID": "accountId",
  "Account Annual Revenue": "accountAnnualRevenue",
  "Account Classification": "accountClassification",
  "Account Country": "accountCountry",
  "Account Owner Id": "accountOwnerId",
  "Account owner email": "accountOwnerEmail",
  "Account Owner Email": "accountOwnerEmail",
  "Account Sub Vertical": "accountSubVertical",
  "Account Top Account": "accountTopAccount",
  "Account Top Account GTM": "accountTopAccountGtm",
  "Account Vertical": "accountVertical",
  "Account Region": "accountRegion",
  "Account Geo": "accountGeo",
  "Ultimate Parent Classification": "ultimateParentClassification",
  "Billing Country": "billingCountry",
  "Billing State": "billingState",
  "Business Partner Level": "businessPartnerLevel",
  "CSD": "csd",
  "CSM": "csm",
  "Focus Partner": "focusPartner",
  "GAM": "gam",
  "GAM Lookup": "gamLookup",
  "Global BPO Account": "globalBpoAccount",
  "Parent Account ID": "parentAccountId",
  "Record Type Id": "recordTypeId",
  "ACV (converted)": "acv",
  "Booked iARR (converted)": "bookedIarr",
  "Billed iARR Upside Potential (converted)": "billedIarrUpsidePotential",
  "Active ARR - Potential Churn (converted)": "activeArrPotentialChurn",
  "Active ARR to Renew (converted)": "activeArrToRenew",
  "Subscription TCV (converted)": "subscriptionTcv",
  "Subscription TCV - Upside Potential (converted)": "subscriptionTcvUpsidePotential",
  "Total Professional Service (converted)": "totalProfessionalService",
  "Total List Price Professional Service (converted)": "totalListPriceProfessionalService",
  "Worst Case Risk Amount (converted)": "worstCaseRiskAmount",
  "Segment Reporting Quarter Fcst Churn": "segmentReportingQuarterFcstChurn",
  "Owner Id": "ownerId",
  "Owner Name": "ownerName",
  "Probability": "probability",
  "Competition": "competition",
  "Record Type Name": "recordTypeName",
  "Campaign Id": "campaignId",
  "Close Won Pending Date": "closeWonPendingDate",
  "Converted Currency": "convertedCurrency",
  "Contract Duration": "contractDuration",
  "Primary Quote": "primaryQuote",
  "Amended Contract": "amendedContract",
  "Territory ID": "territoryId",
  "Territory Domain": "territoryDomain",
  "Territory: Sub Region": "territorySubRegion",
  "Sold to Partner": "soldToPartner",
  "Sold to Partner Type": "soldToPartnerType",
  "Tier 2 Partner": "tier2Partner",
  "Deal Registration Partner": "dealRegistrationPartner",
  "Deal Registration Partner Type": "dealRegistrationPartnerType",
  "Influence Partner": "influencePartner",
  "Influence Partner Type": "influencePartnerType",
  "Customer Type": "customerType",
  "Lead Source": "leadSource",
  "Pipeline Source": "pipelineSource",
  "Product Type": "productType",
  "Renewals Contribution": "renewalsContribution",
  "Value Drivers": "valueDrivers",
  "Value Drivers (Other)": "valueDriversOther",
  "Lost Reason": "lostReason",
  "Reporting Quarter iARR": "reportingQuarterIarr",
  "Billed iARR Best-Case Incremental": "billedIarrBestCaseIncremental",
  "Billed iARR Best Case Incremental": "billedIarrBestCaseIncremental",
  "Executive Opportunity Sponsor": "executiveOpportunitySponsor",
  "Renewal Specialist": "renewalSpecialist",
  "Renewal at Risk": "renewalAtRisk",
  "Renewal Notes": "renewalNotes",
  "Equity Quarter Churn": "equityQuarterChurn",
  "Future ARR to Renew": "futureArrToRenew",
  "Future ARR to Renew (converted)": "futureArrToRenew",
  "Late ARR to Renew": "lateArrToRenew",
  "Late ARR to Renew (converted)": "lateArrToRenew",
  "Is Partner Sourced?": "isPartnerSourced",
  "Is Partner Sourced": "isPartnerSourced",
  "Renewal Risk Amount": "renewalRiskAmount",
  "Renewal Risk Amount (converted)": "renewalRiskAmount",
  "New Logo": "newLogo",
  "Primary Campaign Source": "primaryCampaignSource",
  "Forecast Notes": "forecastNotes",
  "Endorsed Deal Reg": "endorsedDealReg",
  "Renewal Status": "renewalStatus",
  "Pre-Sales Risks & Next Steps": "preSalesRisksNextSteps",
  "Pre Sales Risks & Next Steps": "preSalesRisksNextSteps",
  "Pre-Sales Risks and Next Steps": "preSalesRisksNextSteps",
  "Full Churn Amount": "fullChurnAmount",
  "Full Churn Amount (converted)": "fullChurnAmount",
  "Contract Duration (Months)": "contractDurationMonths",
  "Contract Duration Months": "contractDurationMonths",
  "Testing Flag": "testingFlag",
  "Mitigation Status": "mitigationStatus",
  "Pre-Sales RAG status": "preSalesRagStatus",
  "Pre-Sales RAG Status": "preSalesRagStatus",
  "Pre Sales RAG status": "preSalesRagStatus",
  "Reporting Quarter Upsell": "reportingQuarterUpsell",
  "Reporting Quarter Churn/Downsell": "reportingQuarterChurnDownsell",
  "Reporting Quarter Churn Downsell": "reportingQuarterChurnDownsell",
  "MFI TCV": "mfiTcv",
  "MFI TCV (converted)": "mfiTcv",
  "Best Case Risk Amount": "bestCaseRiskAmount",
  "Best Case Risk Amount (converted)": "bestCaseRiskAmount",
  "Pipeline Quality Inspection": "pipelineQualityInspection",
  "Manager Forecast Judgement": "managerForecastJudgement",
  "Clari Score": "clariScore",
  "ProbabilityClose": "probabilityClose",
  "Probability Close": "probabilityClose",
  "Opportunity Age": "opportunityAge",
  "Created Date": "createdDate",
  "Created By ID": "createdById",
  "Created By Id": "createdById",
  "Deal Reg Status": "dealRegStatus",
  "Ultimate Parent Id": "ultimateParentId",
  "Ultimate Parent Name": "ultimateParentName",
  "Partner Company Name": "partnerCompanyName",
  "Implementation Partner": "implementationPartner",
  "Focus Sales Health Score": "focusSalesHealthScore",
  "Focus-Sales Health Score": "focusSalesHealthScore",
  "Territory": "territory",
  "Owner Role": "ownerRole",
  "Direct vs Partner": "directVsPartner",
  "Record Type": "recordType",
  "Renewed ARR": "renewedArr",
  "Renewed ARR (converted)": "renewedArr",
  "Renewed iARR": "renewedArr",
  "Opportunity/Next Steps": "opportunityNextSteps",
  "Opportunity Next Steps": "opportunityNextSteps",
  "Executive Comments": "executiveComments",
  "Upside Potential": "upsidePotential",
  "Opportunity Currency": "opportunityCurrency",
  "Must Win": "mustWin",
  "Opportunity": "name",
  "Account Name": "accountName",
  "Owner": "ownerName",
  "Currency": "opportunityCurrency",
  "Amount": "totalAmount",
  "Forecast": "forecastCategory",
  "Forecast Amount": "forecastAmount",
  "ARR": "iArr",
  "iARR": "iArr",
  "IARR": "iArr",
  "iArr": "iArr",
  "ACV": "acv",
  "TCV": "tcv",
  "iF": "billedIarrBestCaseIncremental",
  "Opportunity Type": "type",
  "Opportunity ID Long": "opportunityId",
  "Geo": "territoryUltimateGeo",
  "Billing State/Province": "billingState",
  "Record Type ID": "recordTypeId",
  "Opportunity Id": "opportunityId",
  "Opportunity id Long": "opportunityId",
  "ARR to Renew": "arrToRenew",
  "Subscription TCV": "subscriptionTcv",
  "Active ARR to Renew": "activeArrToRenew",
  "Active ARR Potential Churn": "activeArrPotentialChurn",
  "Late ARR Potential Churn": "activeArrPotentialChurn",
  "Booked iARR": "bookedIarr",
  "Billed ARR": "billedArr",
  "Booked ARR": "bookedArr",
  "Worst Case Risk Amount": "worstCaseRiskAmount",
  "Total Professional Service": "totalProfessionalService",
  "Total List Price Professional Service": "totalListPriceProfessionalService",
  "Next Steps": "nextStep",
  "Opportunity Owner": "opportunityOwnerFullName",
  "Opportunity Owner: Full Name": "opportunityOwnerFullName",
  "Opportunity Owner Full Name": "opportunityOwnerFullName",
  "Opportunity Owner: Email": "opportunityOwnerEmail",
  "Opportunity Owner Email": "opportunityOwnerEmail",
  "Opportunity Owner: Role: Name": "opportunityOwnerRoleName",
  "Opportunity Owner Role Name": "opportunityOwnerRoleName",
  "Email": "email",
  "First Name": "firstName",
  "Last Name": "lastName",
  "first_name": "firstName",
  "last_name": "lastName",
};

export function normalizeHeader(h: string): string {
  return h
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function alphanumOnly(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export const NORMALIZED_HEADER_MAP: Record<string, string> = {};
export const ALPHANUM_HEADER_MAP: Record<string, string> = {};
for (const [key, value] of Object.entries(UPLOAD_HEADER_MAP)) {
  NORMALIZED_HEADER_MAP[normalizeHeader(key)] = value;
  ALPHANUM_HEADER_MAP[alphanumOnly(key)] = value;
}

export function mapUploadHeaders(row: Record<string, any>): Record<string, any> {
  const mapped: Record<string, any> = {};
  for (const [key, value] of Object.entries(row)) {
    const trimmedKey = key.trim();
    const directMatch = UPLOAD_HEADER_MAP[trimmedKey];
    if (directMatch) { mapped[directMatch] = value; continue; }
    const normalizedMatch = NORMALIZED_HEADER_MAP[normalizeHeader(trimmedKey)];
    if (normalizedMatch) { mapped[normalizedMatch] = value; continue; }
    const alphaMatch = ALPHANUM_HEADER_MAP[alphanumOnly(trimmedKey)];
    if (alphaMatch) { mapped[alphaMatch] = value; continue; }
    const camelCase = trimmedKey
      .replace(/\s*\(.*?\)\s*/g, " ")
      .trim()
      .replace(/[^a-zA-Z0-9\s]/g, "")
      .split(/\s+/)
      .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
      .join("");
    mapped[camelCase] = value;
  }
  return mapped;
}

export async function buildScopedDataContext(req: Request): Promise<string> {
  try {
    const tenantId = req.session?.tenantId ?? (req as any).user?.tenantId;
    if (!tenantId) return "\n[No tenant context available]";

    const viewAsUserId = (req.session as any)?.viewAsUserId;
    const userId = viewAsUserId || req.session?.userId || (req as any).user?.id;
    if (!userId) return "\n[No user context available]";

    const user = await storage.getUser(userId);
    const userEmail = user?.email || "";
    const userName = user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "Unknown";

    const scope = await getTerritoryScope(req);
    const personaInfo = await getUserPersonaInfo(req);
    const personaName = personaInfo?.personaName || "Unknown";
    const personaScopedKeys = await getPersonaScopedAccountKeys(req);

    const allOpps = await storage.getOpportunities(tenantId);

    let scopedOpps = applyTerritoryScopeToOpps(allOpps, scope);

    if (personaScopedKeys) {
      scopedOpps = scopedOpps.filter(o => {
        const k = o.ultimateParentIdLong || o.accountIdLong;
        return k && personaScopedKeys.has(k);
      });
    }

    const tenant = await storage.getTenant(tenantId);
    const fiscalYearStart = tenant?.fiscalYearStart || "feb";
    const quarters = generateFiscalQuarters(fiscalYearStart, 4);
    const currentQ = quarters.find(q => q.isCurrent);
    const currentQLabel = currentQ?.value || "";
    const currentQRange = currentQLabel ? getFiscalQuarterRange(currentQLabel, fiscalYearStart) : null;

    let cqOpps = scopedOpps;
    if (currentQRange) {
      const { parseCloseDate } = await import("@shared/constants");
      cqOpps = scopedOpps.filter(o => {
        const cd = parseCloseDate(o.closeDate);
        if (!cd) return false;
        return cd >= currentQRange.start && cd <= currentQRange.end;
      });
    }

    const openOpps = cqOpps.filter(o => isOpen(o.stage || ""));
    const closedWonOpps = cqOpps.filter(o => isClosedWon(o.stage || ""));
    const closedWonTotal = closedWonOpps.reduce((sum, o) => sum + getOppIarr(o), 0);
    const openTotal = openOpps.reduce((sum, o) => sum + getOppIarr(o), 0);

    const committed = openOpps.filter(o => (o.forecastCategory || "").toLowerCase().includes("commit"));
    const probable = openOpps.filter(o => (o.forecastCategory || "").toLowerCase().includes("probable"));
    const upside = openOpps.filter(o => (o.forecastCategory || "").toLowerCase().includes("upside") || (o.forecastCategory || "").toLowerCase().includes("best"));
    const committedTotal = committed.reduce((sum, o) => sum + getOppIarr(o), 0);
    const probableTotal = probable.reduce((sum, o) => sum + getOppIarr(o), 0);
    const upsideTotal = upside.reduce((sum, o) => sum + getOppIarr(o), 0);
    const mathForecast = closedWonTotal + committedTotal + probableTotal;

    let quotaInfo = "";
    try {
      const quotas = await storage.getQuotas(tenantId);
      if (quotas.length > 0) {
        let userQuota = quotas.find(q => q.userName?.toLowerCase() === userName.toLowerCase());
        if (!userQuota && scope?.territory) {
          userQuota = quotas.find(q => q.territoryId === scope.territory);
        }
        if (userQuota) {
          const currentQNum = currentQ ? parseInt(currentQ.value.replace(/[^0-9]/g, "")) : 1;
          const qKey = `q${currentQNum}` as keyof typeof userQuota;
          const qAmt = Number(userQuota[qKey] || 0);
          const attainment = qAmt > 0 ? ((closedWonTotal / qAmt) * 100).toFixed(1) : "N/A";
          quotaInfo = `\n- Quota: ${formatCurrency(qAmt)} | Attainment: ${attainment}%`;
        }
      }
    } catch {}

    const accountMap = new Map<string, { name: string; totalIarr: number; openCount: number; closedWon: number }>();
    for (const o of cqOpps) {
      const key = o.ultimateParentIdLong || o.accountIdLong || "";
      if (!key) continue;
      const existing = accountMap.get(key) || { name: o.ultimateParentName || o.accountName || key, totalIarr: 0, openCount: 0, closedWon: 0 };
      existing.totalIarr += getOppIarr(o);
      if (isOpen(o.stage || "")) existing.openCount++;
      if (isClosedWon(o.stage || "")) existing.closedWon += getOppIarr(o);
      accountMap.set(key, existing);
    }
    const topAccounts = Array.from(accountMap.entries())
      .sort((a, b) => b[1].totalIarr - a[1].totalIarr)
      .slice(0, 10);

    const topDeals = [...openOpps]
      .sort((a, b) => getOppIarr(b) - getOppIarr(a))
      .slice(0, 10);

    const atRiskDeals = openOpps.filter(o => {
      const cat = (o.forecastCategory || "").toLowerCase();
      return cat.includes("upside") || cat.includes("pipeline") || cat.includes("omit");
    }).sort((a, b) => getOppIarr(b) - getOppIarr(a)).slice(0, 5);

    const scopeLabel = scope
      ? `Territory: ${[scope.geo, scope.area, scope.region, scope.territory].filter(Boolean).join(" > ")}`
      : "Global (all territories)";

    let ctx = `
## Your Data Access Context
User: ${userName} (${userEmail})
Role/Persona: ${personaName}
Scope: ${scopeLabel}
Current Quarter: ${currentQLabel || "Unknown"}

## ${currentQLabel} Revenue Summary
- Closed Won: ${formatCurrency(closedWonTotal)} (${closedWonOpps.length} deals)
- Open Pipeline: ${formatCurrency(openTotal)} (${openOpps.length} deals)
- Committed: ${formatCurrency(committedTotal)} (${committed.length} deals)
- Probable: ${formatCurrency(probableTotal)} (${probable.length} deals)
- Upside/Best Case: ${formatCurrency(upsideTotal)} (${upside.length} deals)
- Mathematical Forecast: ${formatCurrency(mathForecast)} (Closed Won + Committed + Probable)${quotaInfo}

## Top 10 Accounts by Value (${currentQLabel})
${topAccounts.map(([key, a], i) => `${i + 1}. ${a.name} — ${formatCurrency(a.totalIarr)} (${a.openCount} open, ${formatCurrency(a.closedWon)} closed won)`).join("\n")}

## Top 10 Open Deals (${currentQLabel})
${topDeals.map((o, i) => `${i + 1}. ${o.name || o.opportunityId} — ${formatCurrency(getOppIarr(o))} | ${o.forecastCategory || "N/A"} | ${o.stage || "N/A"} | ${o.ultimateParentName || o.accountName || "N/A"} | Close: ${o.closeDate || "N/A"}`).join("\n")}`;

    if (atRiskDeals.length > 0) {
      ctx += `\n\n## At-Risk / Upside Deals
${atRiskDeals.map((o, i) => `${i + 1}. ${o.name || o.opportunityId} — ${formatCurrency(getOppIarr(o))} | ${o.forecastCategory || "N/A"} | ${o.stage || "N/A"}`).join("\n")}`;
    }

    ctx += `\n\n## Data Scope Notice
You are showing data scoped to this user's role (${personaName}) and territory assignment. ${personaScopedKeys ? `Account access is restricted to ${personaScopedKeys.size} assigned accounts.` : scope ? "Data is filtered by territory hierarchy." : "Full global access."} Total opportunities visible: ${scopedOpps.length}.`;

    return ctx;
  } catch (err) {
    console.error("buildScopedDataContext error:", err);
    return "\n[Data context unavailable due to an error]";
  }
}

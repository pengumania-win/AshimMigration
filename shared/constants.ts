export const CLOSED_WON_STAGES = ["Closed Won Booked", "Closed Won Pending"] as const;
export const CHURN_STAGES = ["Closed Lost", "Closed Merged", "Closed Ripped", "Closed", "Declined"] as const;
export const CLOSED_STAGES = [...CLOSED_WON_STAGES, ...CHURN_STAGES] as const;

export const isClosedWon = (stage: string) => (CLOSED_WON_STAGES as readonly string[]).includes(stage);
export const isChurn = (stage: string) => (CHURN_STAGES as readonly string[]).includes(stage);
export const isClosed = (stage: string) => isClosedWon(stage) || isChurn(stage);
export const isOpen = (stage: string) => !isClosed(stage);

export const FORECAST_CATEGORIES = {
  COMMIT: "Commit",
  PROBABLE: "Probable",
  UPSIDE: "Upside",
  BEST_CASE: "Best Case",
  PIPELINE: "Pipeline",
  OMITTED: "Omitted",
} as const;

export const MONTH_ABBR_TO_NUM: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

export const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function safeFloat(val: any): number | null {
  if (val == null || val === "") return null;
  const n = parseFloat(val);
  return Number.isNaN(n) ? null : n;
}

export function safeInt(val: any): number | null {
  if (val == null || val === "") return null;
  const n = parseInt(val, 10);
  return Number.isNaN(n) ? null : n;
}

export function safeBool(val: any): boolean | null {
  if (val == null || val === "") return null;
  if (val === true || val === "true" || val === "True" || val === "TRUE" || val === "1" || val === "Yes" || val === "yes") return true;
  if (val === false || val === "false" || val === "False" || val === "FALSE" || val === "0" || val === "No" || val === "no") return false;
  return null;
}

export function getOppIarr(o: any): number {
  const sqic = o.segmentReportingQuarterIarrConverted;
  if (sqic != null && sqic !== 0) return sqic;
  const iarr = o.iArr;
  if (iarr != null && iarr !== 0) return iarr;
  const billed = o.billedArr;
  if (billed != null && billed !== 0) return billed;
  const total = o.totalAmount;
  if (total != null && total !== 0) return total;
  return 0;
}

export function excelSerialToDate(serial: number | string): Date | null {
  const num = typeof serial === "string" ? parseFloat(serial) : serial;
  if (isNaN(num) || num < 1) return null;
  return new Date(Date.UTC(1899, 11, 30 + num));
}

export function parseCloseDate(raw: any): Date | null {
  if (raw == null) return null;
  const str = String(raw);
  const numVal = parseFloat(str);
  if (!isNaN(numVal) && numVal > 30000 && numVal < 70000) {
    return excelSerialToDate(numVal);
  }
  const mdyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdyMatch) {
    return new Date(Date.UTC(parseInt(mdyMatch[3]), parseInt(mdyMatch[1]) - 1, parseInt(mdyMatch[2])));
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

export function getFiscalQuarterRange(quarterLabel: string, fiscalYearStart: string): { start: Date; end: Date } | null {
  const match = quarterLabel.match(/^Q(\d)-FY(\d{4})$/);
  if (!match) return null;
  const qNum = parseInt(match[1]);
  const fy = parseInt(match[2]);
  const fyStartMonth = MONTH_ABBR_TO_NUM[fiscalYearStart.toLowerCase()] ?? 0;
  const quarterStartMonth = fyStartMonth + (qNum - 1) * 3;
  const startYear = fyStartMonth === 0 ? fy : fy - 1;
  const start = new Date(Date.UTC(startYear, quarterStartMonth, 1));
  const end = new Date(Date.UTC(startYear, quarterStartMonth + 3, 0, 23, 59, 59, 999));
  return { start, end };
}

export function oppInQuarterRange(o: any, range: { start: Date; end: Date }): boolean {
  const d = parseCloseDate(o.closeDate);
  if (!d) return false;
  return d >= range.start && d <= range.end;
}

export function getCurrentQuarterValue(fiscalYearStart: string = "jan") {
  const fyStartMonth = MONTH_ABBR_TO_NUM[fiscalYearStart.toLowerCase()] ?? 0;
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const currentFY = currentMonth >= fyStartMonth
    ? (fyStartMonth === 0 ? currentYear : currentYear + 1)
    : (fyStartMonth === 0 ? currentYear : currentYear);
  const monthsSinceFYStart = currentMonth >= fyStartMonth
    ? currentMonth - fyStartMonth
    : 12 - fyStartMonth + currentMonth;
  const currentQ = Math.floor(monthsSinceFYStart / 3) + 1;
  return `Q${currentQ}-FY${currentFY}`;
}

export function generateFiscalQuarters(fiscalYearStart: string, count: number = 8): { value: string; label: string; isCurrent: boolean }[] {
  const fyStartMonth = MONTH_ABBR_TO_NUM[fiscalYearStart.toLowerCase()] ?? 0;
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const currentFY = currentMonth >= fyStartMonth
    ? (fyStartMonth === 0 ? currentYear : currentYear + 1)
    : (fyStartMonth === 0 ? currentYear : currentYear);
  const monthsSinceFYStart = currentMonth >= fyStartMonth
    ? currentMonth - fyStartMonth
    : 12 - fyStartMonth + currentMonth;
  const currentQ = Math.floor(monthsSinceFYStart / 3) + 1;

  const quarters: { value: string; label: string; isCurrent: boolean }[] = [];
  const startOffset = -2;
  for (let i = startOffset; i < startOffset + count; i++) {
    const qIndex = currentQ - 1 + i;
    let qNum = ((qIndex % 4) + 4) % 4 + 1;
    let fyYear = currentFY + Math.floor(qIndex / 4);

    const qStartMonth = fyStartMonth + (qNum - 1) * 3;
    const m1 = qStartMonth % 12;
    const m3 = (qStartMonth + 2) % 12;

    const value = `Q${qNum}-FY${fyYear}`;
    const label = `Q${qNum} FY${fyYear} (${MONTH_NAMES[m1]}-${MONTH_NAMES[m3]})`;
    const isCurrent = i === 0;
    quarters.push({ value, label, isCurrent });
  }
  return quarters;
}

export function generateFiscalQuartersWithDates(fiscalYearStart: string, count: number = 8): { value: string; label: string; isCurrent: boolean; start: string; end: string }[] {
  const fyStartMonth = MONTH_ABBR_TO_NUM[fiscalYearStart.toLowerCase()] ?? 0;
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const currentFY = currentMonth >= fyStartMonth
    ? (fyStartMonth === 0 ? currentYear : currentYear + 1)
    : (fyStartMonth === 0 ? currentYear : currentYear);
  const monthsSinceFYStart = currentMonth >= fyStartMonth
    ? currentMonth - fyStartMonth
    : 12 - fyStartMonth + currentMonth;
  const currentQ = Math.floor(monthsSinceFYStart / 3) + 1;

  const quarters: { value: string; label: string; isCurrent: boolean; start: string; end: string }[] = [];
  const startOffset = -2;
  for (let i = startOffset; i < startOffset + count; i++) {
    const qIndex = currentQ - 1 + i;
    let qNum = ((qIndex % 4) + 4) % 4 + 1;
    const fy = currentFY + Math.floor(qIndex / 4);
    const qStartMonth = fyStartMonth + (qNum - 1) * 3;
    const startYear = qStartMonth >= 12 ? fy : (fyStartMonth === 0 ? fy : fy - 1);
    const actualStartMonth = qStartMonth % 12;
    const startDate = new Date(startYear, actualStartMonth, 1);
    const endDate = new Date(startYear, actualStartMonth + 3, 0);
    quarters.push({
      value: `FY${fy}-Q${qNum}`,
      label: `FY${fy} Q${qNum} (${MONTH_NAMES[actualStartMonth]} - ${MONTH_NAMES[endDate.getMonth()]})`,
      isCurrent: i === 0,
      start: startDate.toISOString().split("T")[0],
      end: endDate.toISOString().split("T")[0],
    });
  }
  return quarters;
}

export function formatCurrency(val: number): string {
  if (val < 0) return `($${Math.abs(val).toLocaleString("en-US", { maximumFractionDigits: 0 })})`;
  return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

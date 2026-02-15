import { addDays, subDays, format } from "date-fns";

// Types
export type Deal = {
  id: string;
  name: string;
  amount: number;
  stage: "Discovery" | "Qualification" | "Proposal" | "Negotiation" | "Closed Won" | "Closed Lost";
  closeDate: string;
  owner: string;
  account: string;
  probability: number;
  forecastCategory: "Pipeline" | "Best Case" | "Commit" | "Omitted" | "Closed";
  riskScore: number;
  riskFactors: string[];
  lastActivity: string;
  nextStep: string;
};

// Generators
const owners = ["Sarah Jenkins", "Mike Ross", "Jessica Pearson", "Harvey Specter", "Louis Litt"];
const accounts = ["Acme Corp", "Globex", "Soylent Corp", "Initech", "Umbrella Corp", "Massive Dynamic", "Hooli", "Vehement Capital"];
const stages = ["Discovery", "Qualification", "Proposal", "Negotiation", "Closed Won", "Closed Lost"] as const;

export const generateDeals = (count: number): Deal[] => {
  return Array.from({ length: count }).map((_, i) => {
    const amount = Math.floor(Math.random() * 50000) + 5000;
    const stageIndex = Math.floor(Math.random() * stages.length);
    const stage = stages[stageIndex];
    const riskScore = Math.floor(Math.random() * 100);
    
    let forecastCategory: Deal["forecastCategory"] = "Pipeline";
    if (stage === "Closed Won") forecastCategory = "Closed";
    else if (stage === "Closed Lost") forecastCategory = "Omitted";
    else if (stage === "Negotiation") forecastCategory = "Commit";
    else if (stage === "Proposal") forecastCategory = "Best Case";

    const riskFactors = [];
    if (riskScore > 50) riskFactors.push("No activity > 14 days");
    if (riskScore > 70) riskFactors.push("Push counter > 3");
    if (riskScore > 80) riskFactors.push("Single threaded");

    return {
      id: `OPP-${1000 + i}`,
      name: `${accounts[i % accounts.length]} - ${2026} Expansion`,
      amount,
      stage,
      closeDate: format(addDays(new Date(), Math.floor(Math.random() * 90)), "yyyy-MM-dd"),
      owner: owners[Math.floor(Math.random() * owners.length)],
      account: accounts[i % accounts.length],
      probability: (stageIndex + 1) * 15,
      forecastCategory,
      riskScore,
      riskFactors,
      lastActivity: format(subDays(new Date(), Math.floor(Math.random() * 20)), "yyyy-MM-dd"),
      nextStep: "Schedule follow-up with stakeholder"
    };
  });
};

export const mockDeals = generateDeals(50);

export const kpiData = {
  quota: 2500000,
  closedWon: 850000,
  commit: 620000,
  bestCase: 1200000,
  pipeline: 3400000,
  gap: 1030000, // Quota - (Closed + Commit)
  prediction: 2100000, // AI Prediction
};

export const forecastTrend = [
  { name: "Week 1", commit: 400000, bestCase: 800000, closed: 100000, quota: 2500000 },
  { name: "Week 2", commit: 450000, bestCase: 900000, closed: 250000, quota: 2500000 },
  { name: "Week 3", commit: 550000, bestCase: 950000, closed: 400000, quota: 2500000 },
  { name: "Week 4", commit: 580000, bestCase: 1100000, closed: 600000, quota: 2500000 },
  { name: "Week 5", commit: 620000, bestCase: 1200000, closed: 850000, quota: 2500000 },
];

import type { StressSnapshot } from "../stress/types";
import type { Entry } from "../types";

export const sampleGoalsSnapshot: StressSnapshot = {
  capturedAt: "2026-12-26T00:00:00.000Z",
  label: "Sample Goals Profile",
  isSample: true,
  monthlyIncome: 60000,
  monthlyExpenses: 35000,
  essentialExpenses: 25000,
  discretionaryExpenses: 10000,
  monthlyEmis: 0,
  monthlyInvestments: 0,
  liquidSavings: 200000,
  investmentAssets: 0,
  otherAssets: 0,
  totalLiabilities: 0,
  goals: [],
};

export const sampleGoalEntries: Entry[] = [
  {
    id: "sample-g-emergency",
    name: "Emergency Fund",
    category: "Emergency Fund",
    amount: 150000,
    saved: 100000,
    contribution: 10000,
    priority: "High",
    date: "2027-06-30",
    description: "3+ months essential reserve",
  },
  {
    id: "sample-g-car",
    name: "Car",
    category: "Vehicle",
    amount: 500000,
    saved: 50000,
    contribution: 10000,
    priority: "Medium",
    date: "2029-12-31",
    description: "Down payment or full purchase fund",
  },
  {
    id: "sample-g-travel",
    name: "Travel",
    category: "Travel",
    amount: 80000,
    saved: 20000,
    contribution: 5000,
    priority: "Low",
    date: "2027-12-31",
    description: "Annual vacation fund",
  },
];

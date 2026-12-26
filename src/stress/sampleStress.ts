import type { SavedStressScenario, StressSnapshot } from "./types";

export const sampleStressSnapshot: StressSnapshot = {
  capturedAt: "2026-12-26T00:00:00.000Z",
  label: "Sample Stress Profile",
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
  goals: [
    {
      id: "sample-stress-goal-1",
      name: "Save ₹5,00,000",
      category: "Custom",
      amount: 500000,
      saved: 200000,
      date: "2028-06-30",
    },
  ],
};

export const sampleStress3MoJobLoss: SavedStressScenario = {
  id: "sample-stress-3mo-job-loss",
  name: "Sample: 3-Month Job Loss",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z",
  isSample: true,
  snapshot: sampleStressSnapshot,
  input: {
    category: "job-loss",
    name: "3-Month Job Loss",
    currentIncome: 60000,
    incomeLossPercent: 100,
    durationMonths: 3,
    essentialExpenses: 25000,
    discretionaryExpenses: 10000,
    mandatoryObligations: 0,
    recoveryIncome: 60000,
  },
};

export const sampleStress1MoJobLoss: SavedStressScenario = {
  id: "sample-stress-1mo-job-loss",
  name: "Sample: 1-Month Job Loss",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z",
  isSample: true,
  snapshot: sampleStressSnapshot,
  input: {
    category: "job-loss",
    name: "1-Month Job Loss",
    currentIncome: 60000,
    incomeLossPercent: 100,
    durationMonths: 1,
    essentialExpenses: 25000,
    discretionaryExpenses: 10000,
    mandatoryObligations: 0,
    recoveryIncome: 60000,
  },
};

export const sampleStress30PctCut: SavedStressScenario = {
  id: "sample-stress-30pct-cut",
  name: "Sample: 30% Salary Reduction (6m)",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z",
  isSample: true,
  snapshot: sampleStressSnapshot,
  input: {
    category: "salary-reduction",
    name: "30% Salary Reduction",
    currentIncome: 60000,
    reductionPercent: 30,
    durationMonths: 6,
    isPermanent: false,
    essentialExpenses: 25000,
    discretionaryExpenses: 10000,
  },
};

export const sampleStressMedical1L: SavedStressScenario = {
  id: "sample-stress-medical-1l",
  name: "Sample: ₹1 Lakh Medical Emergency",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z",
  isSample: true,
  snapshot: sampleStressSnapshot,
  input: {
    category: "medical-emergency",
    name: "₹1 Lakh Medical Emergency",
    amount: 100000,
    paymentMonth: 1,
    isRecurring: false,
    recurringMonths: 1,
    insuranceReimbursement: 0,
    reimbursementMonth: 3,
  },
};

export const sampleStressScenarios: SavedStressScenario[] = [
  sampleStress3MoJobLoss,
  sampleStress1MoJobLoss,
  sampleStress30PctCut,
  sampleStressMedical1L,
];

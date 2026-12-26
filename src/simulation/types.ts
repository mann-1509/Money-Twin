import type { Entry } from "../types";

export type SimulationCategory =
  | "major-purchase"
  | "income-change"
  | "lifestyle-change"
  | "loan-emi"
  | "custom";

export type TimeHorizonMonths = 6 | 12 | 36 | 60;

export type PaymentMethod = "full" | "emi";

export type PurchasePreset =
  | "Laptop"
  | "Car"
  | "Phone"
  | "Furniture"
  | "Travel"
  | "Custom purchase";

export type IncomeChangeType =
  | "Salary increase"
  | "Salary decrease"
  | "New freelance income"
  | "Additional income source"
  | "Temporary loss of income";

export type LifestyleChangeType =
  | "Moving to a new house"
  | "Rent increase"
  | "Rent decrease"
  | "Buying a vehicle"
  | "Increased monthly spending"
  | "Reduced monthly spending"
  | "Other recurring expense";

export type LoanType =
  | "Personal loan"
  | "Education loan"
  | "Home loan"
  | "Vehicle loan";

export interface MajorPurchaseInput {
  category: "major-purchase";
  preset: PurchasePreset;
  name: string;
  price: number;
  paymentMethod: PaymentMethod;
  downPayment: number;
  interestRate: number;
  durationMonths: number;
  purchaseDate: string; // YYYY-MM-DD
}

export interface IncomeChangeInput {
  category: "income-change";
  changeType: IncomeChangeType;
  description: string;
  currentIncome: number;
  newIncome: number;
  effectiveDate: string; // YYYY-MM-DD
  isTemporary: boolean;
  durationMonths: number;
}

export interface LifestyleChangeInput {
  category: "lifestyle-change";
  changeType: LifestyleChangeType;
  description: string;
  currentExpense: number;
  newExpense: number;
  effectiveDate: string; // YYYY-MM-DD
  isTemporary: boolean;
  durationMonths: number;
}

export interface LoanEmiInput {
  category: "loan-emi";
  loanType: LoanType;
  name: string;
  loanAmount: number;
  interestRate: number;
  durationMonths: number;
  processingFee: number;
  downPayment: number;
  startDate: string; // YYYY-MM-DD
}

export interface CustomChangeItem {
  id: string;
  kind: "purchase" | "income" | "expense" | "loan";
  label: string;
  // Purchase / Loan
  amount?: number;
  paymentMethod?: PaymentMethod;
  downPayment?: number;
  interestRate?: number;
  durationMonths?: number;
  processingFee?: number;
  // Income / Expense delta (positive = increase, negative = decrease)
  monthlyDelta?: number;
  startMonthOffset: number;
  endMonthOffset?: number;
}

export interface CustomScenarioInput {
  category: "custom";
  name: string;
  items: CustomChangeItem[];
}

export type SimulationInput =
  | MajorPurchaseInput
  | IncomeChangeInput
  | LifestyleChangeInput
  | LoanEmiInput
  | CustomScenarioInput;

export interface ProfileSnapshot {
  capturedAt: string;
  label: string;
  isSample?: boolean;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyEmis: number;
  monthlyInvestments: number;
  liquidSavings: number;
  investmentAssets: number;
  otherAssets: number;
  totalLiabilities: number;
  goals: Entry[];
}

export interface MonthlyPoint {
  month: number;
  label: string;
  income: number;
  expenses: number;
  emis: number;
  investments: number;
  cashFlow: number;
  monthlySavings: number;
  cashBalance: number;
  investmentBalance: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  emergencyMonths: number;
}

export interface GoalTimelineComparison {
  goalId: string;
  goalName: string;
  targetAmount: number;
  savedSoFar: number;
  baselineMonths: number | null;
  simulatedMonths: number | null;
  delayMonths: number | null;
  baselineProgressAtHorizon: number;
  simulatedProgressAtHorizon: number;
}

export interface ImpactAnalysis {
  totalDecisionCost: number;
  upfrontOutflow: number;
  totalInterestPaid: number;
  recurringMonthlyDelta: number;
  monthlySavingsDelta: number;
  savingsDeltaAtHorizon: number;
  netWorthDeltaAtHorizon: number;
  newEmiAdded: number;
  emergencyMonthsBaseline: number;
  emergencyMonthsSimulated: number;
  emergencyBelowTarget: boolean;
  emergencyTargetMonths: number;
  affordabilityStatus: "comfortable" | "moderate" | "strained";
  affordabilitySummary: string;
  assumptions: string[];
}

export interface SimulationResult {
  horizonMonths: TimeHorizonMonths;
  baseline: MonthlyPoint[];
  simulated: MonthlyPoint[];
  baselineEnd: MonthlyPoint;
  simulatedEnd: MonthlyPoint;
  goals: GoalTimelineComparison[];
  impact: ImpactAnalysis;
}

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  input: SimulationInput;
  snapshot: ProfileSnapshot;
  isSample?: boolean;
}

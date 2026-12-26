import type { ProfileSnapshot } from "../simulation/types";

export type StressCategory =
  | "job-loss"
  | "salary-reduction"
  | "medical-emergency"
  | "unexpected-expense"
  | "rent-increase"
  | "freelance-delay"
  | "custom-stress";

export interface StressSnapshot extends ProfileSnapshot {
  essentialExpenses: number;
  discretionaryExpenses: number;
}

export interface JobLossInput {
  category: "job-loss";
  name: string;
  currentIncome: number;
  incomeLossPercent: number; // 0..100
  durationMonths: number;
  essentialExpenses: number;
  discretionaryExpenses: number;
  mandatoryObligations: number;
  recoveryIncome: number;
}

export interface SalaryReductionInput {
  category: "salary-reduction";
  name: string;
  currentIncome: number;
  reductionPercent: number; // 10, 20, 30, 50, custom
  durationMonths: number; // 0 = permanent within horizon
  isPermanent: boolean;
  essentialExpenses: number;
  discretionaryExpenses: number;
}

export interface MedicalEmergencyInput {
  category: "medical-emergency";
  name: string;
  amount: number;
  paymentMonth: number; // 1-indexed month (1 = immediate/month 1)
  isRecurring: boolean;
  recurringMonths: number;
  insuranceReimbursement: number;
  reimbursementMonth: number;
}

export interface UnexpectedExpenseInput {
  category: "unexpected-expense";
  expenseCategory:
    | "Vehicle repair"
    | "Home repair"
    | "Emergency travel"
    | "Equipment replacement"
    | "Other unexpected cost";
  name: string;
  amount: number;
  paymentMonth: number;
  isRecurring: boolean;
  recurringMonths: number;
}

export interface RentIncreaseInput {
  category: "rent-increase";
  name: string;
  currentRent: number;
  increasePercent: number;
  newRent: number;
  effectiveMonth: number;
  durationMonths: number; // 0 = ongoing
  isOngoing: boolean;
}

export interface FreelanceDelayInput {
  category: "freelance-delay";
  name: string;
  expectedFreelanceIncome: number;
  delayedAmountPerMonth: number;
  delayDurationMonths: number;
  otherIncome: number;
  essentialExpenses: number;
  mandatoryObligations: number;
  recoverDelayedLumpSum: boolean;
}

export interface CustomStressInput {
  category: "custom-stress";
  name: string;
  durationMonths: number;
  salaryReductionPercent: number;
  rentOrExpenseIncrease: number;
  oneTimeUnexpectedExpense: number;
  oneTimeExpenseMonth: number;
  essentialExpenses: number;
  discretionaryExpenses: number;
}

export type StressInput =
  | JobLossInput
  | SalaryReductionInput
  | MedicalEmergencyInput
  | UnexpectedExpenseInput
  | RentIncreaseInput
  | FreelanceDelayInput
  | CustomStressInput;

export type ReserveHealth = "healthy" | "reduced" | "critical" | "shortfall";

export interface StressMonthPoint {
  month: number;
  label: string;
  dateLabel: string;
  isStressActive: boolean;
  openingSavings: number;
  income: number;
  reimbursement: number;
  essentialExpenses: number;
  discretionaryExpenses: number;
  mandatoryEmis: number;
  unexpectedOutflow: number;
  cashFlow: number;
  endingSavings: number; // Never negative; >= 0
  fundingShortfall: number; // Unfunded obligations if savings hit 0
  emergencyCoverageMonths: number;
  health: ReserveHealth;
}

export interface StressGoalImpact {
  goalId: string;
  goalName: string;
  targetAmount: number;
  normalCompletionMonth: number | null;
  normalCompletionDate: string;
  stressedCompletionMonth: number | null;
  stressedCompletionDate: string;
  delayMonths: number | null;
  temporarilyUnaffordable: boolean;
}

export interface StressResult {
  emergencyTargetMonths: number;
  startingSavings: number;
  remainingSavingsAtStressEnd: number;
  lowestSavings: number;
  totalShortfall: number;
  firstShortfallMonth: number | null;
  depletionMonth: number | null;
  financialRunwayMonths: number | null; // null = sustainable throughout
  recoveryMonth: number | null; // month when savings return to >= startingSavings
  monthsToRecoverAfterStress: number | null;
  stressDurationMonths: number;
  normalPoints: StressMonthPoint[];
  stressedPoints: StressMonthPoint[];
  goals: StressGoalImpact[];
  assumptions: string[];
}

export interface SavedStressScenario {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  input: StressInput;
  snapshot: StressSnapshot;
  isSample?: boolean;
}

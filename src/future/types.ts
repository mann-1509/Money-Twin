import type { ProfileSnapshot, SavedScenario, TimeHorizonMonths } from "../simulation/types";

export type ScenarioPresetKey = "conservative" | "expected" | "optimistic";

export interface ForecastAssumptions {
  annualIncomeGrowth: number; // % per year
  annualExpenseGrowth: number; // % per year
  annualInvestmentReturn: number; // % per year
  inflationRate: number; // % per year
  monthlyInvestmentContribution: number; // INR / month
  additionalMonthlyIncome: number; // INR / month
  extraMonthlySavings: number; // INR / month (e.g. "What if I save ₹5,000 more?")
  plannedMajorExpenseAmount: number; // INR one-time
  plannedMajorExpenseMonth: number; // month offset (1..60)
}

export type ScenarioAssumptionsMap = Record<ScenarioPresetKey, ForecastAssumptions>;

export interface FutureMonthPoint {
  month: number;
  label: string;
  dateLabel: string;
  isCurrent: boolean;
  income: number;
  expenses: number;
  emis: number;
  investments: number;
  cashFlow: number;
  monthlySavings: number;
  cashBalance: number;
  investmentBalance: number;
  investmentGrowthThisMonth: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  realNetWorth: number; // inflation-adjusted
  emergencyMonths: number;
}

export interface GoalForecast {
  goalId: string;
  goalName: string;
  targetAmount: number;
  savedSoFar: number;
  remainingAmount: number;
  allocatedMonthlyContribution: number;
  estimatedCompletionMonth: number | null;
  estimatedCompletionDate: string;
  progressPercent: number;
  projectedProgressAtHorizon: number;
}

export interface ProjectedMilestone {
  id: string;
  name: string;
  expectedMonth: number | null;
  expectedDate: string;
  projectedAmount: number;
  status: "achieved" | "projected" | "beyond-horizon";
}

export interface FutureProjectionResult {
  preset: ScenarioPresetKey;
  horizonMonths: TimeHorizonMonths;
  assumptions: ForecastAssumptions;
  points: FutureMonthPoint[];
  endPoint: FutureMonthPoint;
  goals: GoalForecast[];
  milestones: ProjectedMilestone[];
}

export interface FutureVisionState {
  activePreset: ScenarioPresetKey;
  horizon: TimeHorizonMonths;
  useSampleDemo: boolean;
  selectedSimulationId: string | null;
  extraGoalSavingsBoost: number;
  assumptionsByPreset: ScenarioAssumptionsMap;
}

export interface FutureVisionContext {
  snapshot: ProfileSnapshot;
  appliedSimulation: SavedScenario | null;
}

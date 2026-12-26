import type { GoalPriority } from "../types";

export const GOAL_CATEGORIES = [
  "Emergency Fund",
  "Education",
  "Vehicle",
  "House / Property",
  "Travel",
  "Technology / Gadgets",
  "Wedding / Family",
  "Retirement",
  "Business / Entrepreneurship",
  "Custom Goal",
] as const;

export type GoalCategory = (typeof GOAL_CATEGORIES)[number];

export type FeasibilityStatus =
  | "On Track"
  | "Achievable With Adjustments"
  | "Needs Attention"
  | "Currently Unfeasible";

export interface GoalAnalysis {
  goalId: string;
  goalName: string;
  category: string;
  priority: GoalPriority;
  targetAmount: number;
  savedAmount: number;
  remainingAmount: number;
  progressPercent: number;
  targetDate: string;
  monthsRemaining: number;
  isExpired: boolean;
  isCompleted: boolean;
  isPaused: boolean;
  requiredMonthlyContribution: number;
  plannedMonthlyContribution: number;
  estimatedCompletionMonth: number | null;
  estimatedCompletionDate: string;
  feasibility: FeasibilityStatus;
  feasibilityReason: string;
}

export interface GoalMilestone {
  percent: number;
  label: string;
  amountRequired: number;
  estimatedDate: string;
  achieved: boolean;
}

export type RecommendationCategory =
  | "Savings"
  | "Goal Optimization"
  | "Financial Health"
  | "Opportunity";

export interface SmartRecommendation {
  id: string;
  category: RecommendationCategory;
  title: string;
  explanation: string;
  reason: string;
  expectedImpact: string;
  priority: GoalPriority;
  suggestedAction: string;
  targetGoalId?: string;
  suggestedMonthlyBoost?: number;
}

export type ImpactAlternativeType =
  | "save-more"
  | "reduce-target"
  | "extend-deadline"
  | "cut-discretionary"
  | "combined";

export interface ImpactSimulatorComparison {
  goalName: string;
  currentMonthly: number;
  currentCompletionDate: string;
  currentCompletionMonths: number | null;
  optimizedMonthly: number;
  optimizedTarget: number;
  optimizedCompletionDate: string;
  optimizedCompletionMonths: number | null;
  monthsSaved: number | null;
  remainingMonthlySurplus: number;
}

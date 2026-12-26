import { money } from "../finance";
import { formatProjectionDate } from "../future/engine";
import type { Entry } from "../types";
import type { FeasibilityStatus, GoalAnalysis, GoalMilestone } from "./types";

export function monthsUntilDate(dateStr?: string, ref = new Date()): number {
  if (!dateStr) return 12;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return 12;
  const years = target.getFullYear() - ref.getFullYear();
  const months = target.getMonth() - ref.getMonth();
  return years * 12 + months;
}

/**
 * Deterministic goal planning & feasibility analysis for a single goal.
 */
export function analyzeGoalFeasibility(
  goal: Entry,
  availableMonthlySurplus: number,
  totalAllocatedAcrossGoals: number,
  referenceDate = new Date()
): GoalAnalysis {
  const targetAmount = Math.max(0, goal.amount);
  const savedAmount = Math.max(0, goal.saved ?? 0);
  const remainingAmount = Math.max(0, targetAmount - savedAmount);
  const progressPercent =
    targetAmount > 0 ? Math.min(100, (savedAmount / targetAmount) * 100) : 100;

  const isCompleted = Boolean(goal.completed) || remainingAmount === 0;
  const isPaused = Boolean(goal.paused) && !isCompleted;
  const rawMonthsRemaining = monthsUntilDate(goal.date, referenceDate);
  const isExpired = !isCompleted && rawMonthsRemaining <= 0;
  const monthsRemaining = Math.max(1, rawMonthsRemaining);

  const requiredMonthlyContribution = isCompleted
    ? 0
    : Math.ceil(remainingAmount / monthsRemaining);

  const plannedMonthlyContribution = Math.max(
    0,
    goal.contribution ?? requiredMonthlyContribution
  );

  const estimatedCompletionMonth = isCompleted
    ? 0
    : plannedMonthlyContribution > 0
    ? Math.ceil(remainingAmount / plannedMonthlyContribution)
    : null;

  const estimatedCompletionDate = isCompleted
    ? "Completed"
    : estimatedCompletionMonth !== null
    ? formatProjectionDate(estimatedCompletionMonth, referenceDate)
    : "No monthly contribution";

  let feasibility: FeasibilityStatus = "On Track";
  let feasibilityReason = "";

  if (isCompleted) {
    feasibility = "On Track";
    feasibilityReason = "Target amount has already been reached.";
  } else if (isPaused) {
    feasibility = "Needs Attention";
    feasibilityReason = "Goal is currently paused; contributions are on hold.";
  } else if (isExpired) {
    feasibility = "Needs Attention";
    feasibilityReason = `Target date (${goal.date}) has passed with ${money(remainingAmount)} remaining.`;
  } else if (availableMonthlySurplus <= 0) {
    feasibility = "Currently Unfeasible";
    feasibilityReason =
      "Your current monthly surplus is ₹0 or negative after expenses and EMIs, leaving no room for new goal contributions.";
  } else if (plannedMonthlyContribution <= 0) {
    feasibility = "Needs Attention";
    feasibilityReason =
      "Monthly contribution is set to ₹0, so the goal has no projected completion date.";
  } else if (totalAllocatedAcrossGoals > availableMonthlySurplus) {
    const excess = totalAllocatedAcrossGoals - availableMonthlySurplus;
    feasibility = "Currently Unfeasible";
    feasibilityReason = `Total goal allocations exceed your available monthly surplus by ${money(excess)}. Reduce allocations or extend timelines.`;
  } else if (
    estimatedCompletionMonth !== null &&
    estimatedCompletionMonth <= monthsRemaining
  ) {
    feasibility = "On Track";
    feasibilityReason = `Saving ${money(plannedMonthlyContribution)}/mo finishes ${
      monthsRemaining - estimatedCompletionMonth
    } month(s) ahead of or on your target date.`;
  } else if (requiredMonthlyContribution <= availableMonthlySurplus) {
    const gap = requiredMonthlyContribution - plannedMonthlyContribution;
    feasibility = "Achievable With Adjustments";
    feasibilityReason = `Needs ${money(requiredMonthlyContribution)}/mo to meet your target date (+${money(gap)}/mo above current plan), which fits within your ${money(availableMonthlySurplus)}/mo surplus.`;
  } else {
    feasibility = "Needs Attention";
    feasibilityReason = `Requires ${money(requiredMonthlyContribution)}/mo to hit the target date, exceeding your ${money(availableMonthlySurplus)}/mo surplus. Extending the deadline or lowering the target will make it feasible.`;
  }

  return {
    goalId: goal.id,
    goalName: goal.name,
    category: goal.category === "Custom" ? "Custom Goal" : goal.category,
    priority: goal.priority ?? "Medium",
    targetAmount,
    savedAmount,
    remainingAmount,
    progressPercent,
    targetDate: goal.date || "",
    monthsRemaining: rawMonthsRemaining,
    isExpired,
    isCompleted,
    isPaused,
    requiredMonthlyContribution,
    plannedMonthlyContribution,
    estimatedCompletionMonth,
    estimatedCompletionDate,
    feasibility,
    feasibilityReason,
  };
}

/**
 * Calculates 10%, 25%, 50%, 75%, and 100% milestones deterministically.
 */
export function computeGoalMilestones(
  goal: Entry,
  plannedMonthlyContribution: number,
  referenceDate = new Date()
): GoalMilestone[] {
  const target = Math.max(0, goal.amount);
  const saved = Math.max(0, goal.saved ?? 0);
  const percents = [10, 25, 50, 75, 100];

  return percents.map((pct) => {
    const amountRequired = Math.round((target * pct) / 100);
    const achieved = saved >= amountRequired && target > 0;
    const remaining = Math.max(0, amountRequired - saved);
    let estimatedDate = "Achieved";

    if (!achieved) {
      if (plannedMonthlyContribution > 0) {
        const months = Math.ceil(remaining / plannedMonthlyContribution);
        estimatedDate = formatProjectionDate(months, referenceDate);
      } else {
        estimatedDate = "No contribution";
      }
    }

    return {
      percent: pct,
      label: `${pct}% Completed`,
      amountRequired,
      estimatedDate,
      achieved,
    };
  });
}

/**
 * Budget-based goal projection (0% investment return assumed unless explicitly configured).
 */
export function calculateBudgetBasedSavings(
  monthlyBudget: number,
  annualReturnPercent = 0
) {
  const safeMonthly = Math.max(0, monthlyBudget);
  const r = annualReturnPercent > 0 ? Math.pow(1 + annualReturnPercent / 100, 1 / 12) - 1 : 0;

  const project = (months: number) => {
    if (r === 0) return Math.round(safeMonthly * months);
    let total = 0;
    for (let m = 1; m <= months; m++) {
      total = total * (1 + r) + safeMonthly;
    }
    return Math.round(total);
  };

  return {
    sixMonths: project(6),
    oneYear: project(12),
    threeYears: project(36),
    fiveYears: project(60),
  };
}

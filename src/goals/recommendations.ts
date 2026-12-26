import { money } from "../finance";
import { formatProjectionDate } from "../future/engine";
import type { StressSnapshot } from "../stress/types";
import type {
  GoalAnalysis,
  ImpactAlternativeType,
  ImpactSimulatorComparison,
  SmartRecommendation,
} from "./types";

/**
 * Generates deterministic, data-driven recommendations from the user's Financial Twin
 * and goal analyses.
 */
export function generateSmartRecommendations(
  snapshot: StressSnapshot,
  analyses: GoalAnalysis[],
  totalAllocated: number
): SmartRecommendation[] {
  const recs: SmartRecommendation[] = [];
  const monthlySurplus = Math.max(
    0,
    snapshot.monthlyIncome -
      snapshot.monthlyExpenses -
      snapshot.monthlyEmis -
      snapshot.monthlyInvestments
  );
  const unallocated = monthlySurplus - totalAllocated;
  const essentialOutflow = snapshot.essentialExpenses + snapshot.monthlyEmis;
  const emergencyMonths =
    essentialOutflow > 0 ? snapshot.liquidSavings / essentialOutflow : 0;

  // 1. Financial Health: Emergency Fund check
  if (emergencyMonths < 3) {
    const targetEmergency = essentialOutflow * 3;
    const gap = Math.max(0, targetEmergency - snapshot.liquidSavings);
    recs.push({
      id: "rec-emergency-buffer",
      category: "Financial Health",
      title: "Build your 3-month emergency buffer first",
      explanation: `Your liquid savings (${money(snapshot.liquidSavings)}) currently cover ${emergencyMonths.toFixed(1)} months of essential expenses and EMIs (${money(essentialOutflow)}/mo).`,
      reason: `Emergency coverage is below the 3-month resilience baseline by ${money(gap)}.`,
      expectedImpact: `Reaching ${money(targetEmergency)} protects your active goals from unexpected income shocks.`,
      priority: "High",
      suggestedAction: "Prioritize Emergency Fund contributions before discretionary goals.",
      suggestedMonthlyBoost: Math.min(monthlySurplus, 5000),
    });
  }

  // 2. Financial Health: High EMI burden (> 35% of income)
  if (snapshot.monthlyIncome > 0 && snapshot.monthlyEmis / snapshot.monthlyIncome > 0.35) {
    const emiPct = ((snapshot.monthlyEmis / snapshot.monthlyIncome) * 100).toFixed(0);
    recs.push({
      id: "rec-high-emi",
      category: "Financial Health",
      title: "Reduce EMI pressure before taking new debt",
      explanation: `Mandatory EMIs of ${money(snapshot.monthlyEmis)}/mo consume ${emiPct}% of your ${money(snapshot.monthlyIncome)} monthly income.`,
      reason: "EMI obligations above 35% of income limit monthly goal capacity.",
      expectedImpact: "Avoiding new EMIs preserves your current monthly surplus for goals.",
      priority: "High",
      suggestedAction: "Test debt payoff or avoid EMI purchases in Simulation Lab.",
    });
  }

  // 3. Goal Allocation Exceeds Surplus
  if (unallocated < 0) {
    recs.push({
      id: "rec-overallocated",
      category: "Goal Optimization",
      title: `Goal allocations exceed surplus by ${money(Math.abs(unallocated))}/mo`,
      explanation: `You have allocated ${money(totalAllocated)}/mo across goals, but your available monthly surplus is ${money(monthlySurplus)}/mo.`,
      reason: "Total planned goal contributions cannot exceed available cash surplus without depleting savings.",
      expectedImpact: `Trimming allocations by ${money(Math.abs(unallocated))}/mo keeps your cash flow balanced.`,
      priority: "High",
      suggestedAction: "Adjust goal monthly allocations or extend lower-priority deadlines.",
    });
  }

  // 4. Savings Recommendation: Discretionary optimization
  if (snapshot.discretionaryExpenses > 5000) {
    const suggestedCut = Math.round(snapshot.discretionaryExpenses * 0.2);
    const firstActive = analyses.find((a) => !a.isCompleted && !a.isPaused);
    recs.push({
      id: "rec-discretionary-cut",
      category: "Savings",
      title: `Redirect ${money(suggestedCut)}/mo from discretionary spending`,
      explanation: `Your discretionary expenses are ${money(snapshot.discretionaryExpenses)}/mo. Trimming 20% frees up ${money(suggestedCut)}/mo.`,
      reason: "20% of current discretionary expenses can accelerate goal completion without touching essentials.",
      expectedImpact: firstActive
        ? `Adds ${money(suggestedCut)}/mo toward "${firstActive.goalName}".`
        : `Increases annual savings by ${money(suggestedCut * 12)}.`,
      priority: "Medium",
      suggestedAction: "Test this boost in the Recommendation Impact Simulator below.",
      targetGoalId: firstActive?.goalId,
      suggestedMonthlyBoost: suggestedCut,
    });
  }

  // 5. Opportunity: Unallocated Surplus
  if (unallocated >= 2000) {
    const targetGoal =
      analyses.find((a) => !a.isCompleted && a.feasibility !== "On Track") ??
      analyses.find((a) => !a.isCompleted);
    recs.push({
      id: "rec-unallocated-surplus",
      category: "Opportunity",
      title: `Put ${money(unallocated)}/mo of unallocated surplus to work`,
      explanation: `After your current goal allocations (${money(totalAllocated)}/mo), you still have ${money(unallocated)}/mo unassigned.`,
      reason: "Unallocated surplus sits idle instead of accelerating your target timelines.",
      expectedImpact: targetGoal
        ? `Assigning even ${money(Math.min(unallocated, 5000))}/mo to "${targetGoal.goalName}" shortens its timeline.`
        : "Supports starting a new financial goal.",
      priority: "Medium",
      suggestedAction: "Allocate unallocated surplus in the Goal Prioritization panel.",
      targetGoalId: targetGoal?.goalId,
      suggestedMonthlyBoost: Math.min(unallocated, 5000),
    });
  }

  // 6. Goal Optimization: Specific goal needing attention
  for (const a of analyses) {
    if (!a.isCompleted && !a.isPaused && a.feasibility === "Achievable With Adjustments") {
      const gap = Math.max(0, a.requiredMonthlyContribution - a.plannedMonthlyContribution);
      recs.push({
        id: `rec-goal-${a.goalId}`,
        category: "Goal Optimization",
        title: `Boost "${a.goalName}" by ${money(gap)}/mo to stay on schedule`,
        explanation: `At ${money(a.plannedMonthlyContribution)}/mo, "${a.goalName}" finishes in ${a.estimatedCompletionDate}, after your target date.`,
        reason: `Target date requires ${money(a.requiredMonthlyContribution)}/mo (${money(gap)}/mo more).`,
        expectedImpact: `Brings "${a.goalName}" back on track for ${a.targetDate}.`,
        priority: a.priority,
        suggestedAction: "Test increasing monthly savings or extending the deadline.",
        targetGoalId: a.goalId,
        suggestedMonthlyBoost: gap,
      });
    }
  }

  return recs;
}

/**
 * Deterministic Recommendation Impact Simulator: compares Current Plan vs Optimized Plan.
 */
export function simulateRecommendationImpact(
  goal: GoalAnalysis,
  availableMonthlySurplus: number,
  alternative: ImpactAlternativeType,
  boostAmount = 2000,
  targetReductionPct = 10,
  referenceDate = new Date()
): ImpactSimulatorComparison {
  const currentMonthly = goal.plannedMonthlyContribution;
  const currentMonths = goal.estimatedCompletionMonth;

  let optimizedMonthly = currentMonthly;
  let optimizedTarget = goal.targetAmount;

  if (alternative === "save-more" || alternative === "cut-discretionary") {
    optimizedMonthly = currentMonthly + boostAmount;
  } else if (alternative === "reduce-target") {
    optimizedTarget = Math.max(
      goal.savedAmount,
      Math.round(goal.targetAmount * (1 - targetReductionPct / 100))
    );
  } else if (alternative === "extend-deadline") {
    // Extend deadline reduces required monthly pressure by 20%
    optimizedMonthly = Math.max(500, Math.round(currentMonthly * 0.8));
  } else if (alternative === "combined") {
    optimizedMonthly = currentMonthly + boostAmount;
    optimizedTarget = Math.max(
      goal.savedAmount,
      Math.round(goal.targetAmount * (1 - targetReductionPct / 100))
    );
  }

  const remainingOptimized = Math.max(0, optimizedTarget - goal.savedAmount);
  const optimizedMonths =
    remainingOptimized === 0
      ? 0
      : optimizedMonthly > 0
      ? Math.ceil(remainingOptimized / optimizedMonthly)
      : null;

  const optimizedDate =
    optimizedMonths === 0
      ? "Completed"
      : optimizedMonths !== null
      ? formatProjectionDate(optimizedMonths, referenceDate)
      : "No contribution";

  const monthsSaved =
    currentMonths !== null && optimizedMonths !== null
      ? currentMonths - optimizedMonths
      : null;

  const deltaMonthly = optimizedMonthly - currentMonthly;
  const remainingMonthlySurplus =
    alternative === "cut-discretionary"
      ? availableMonthlySurplus // freed from discretionary, so net surplus unchanged
      : availableMonthlySurplus - deltaMonthly;

  return {
    goalName: goal.goalName,
    currentMonthly,
    currentCompletionDate: goal.estimatedCompletionDate,
    currentCompletionMonths: currentMonths,
    optimizedMonthly,
    optimizedTarget,
    optimizedCompletionDate: optimizedDate,
    optimizedCompletionMonths: optimizedMonths,
    monthsSaved,
    remainingMonthlySurplus,
  };
}

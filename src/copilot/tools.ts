import { byCategory, goalProgress, money, summarize } from "../finance";
import { createDefaultAssumptions, runFutureProjection } from "../future/engine";
import {
  calculateEMI,
  extractBaselineSnapshot,
  getDefaultDateString,
  simulateScenario,
} from "../simulation/engine";
import { sampleDemoSnapshot } from "../simulation/sampleScenario";
import type { ProfileSnapshot, SimulationInput, TimeHorizonMonths } from "../simulation/types";
import { extractStressSnapshot, runStressTest } from "../stress/engine";
import { sampleStressSnapshot } from "../stress/sampleStress";
import type { StressInput, StressSnapshot } from "../stress/types";
import type { Profile } from "../types";

export function get_financial_profile(profile: Profile, useSampleDemo: boolean) {
  if (useSampleDemo) {
    return {
      snapshot: sampleDemoSnapshot,
      stressSnapshot: sampleStressSnapshot,
      categories: [
        { name: "Essential", value: sampleStressSnapshot.essentialExpenses },
        { name: "Discretionary", value: sampleStressSnapshot.discretionaryExpenses },
      ],
    };
  }
  return {
    snapshot: extractBaselineSnapshot(profile),
    stressSnapshot: extractStressSnapshot(profile),
    categories: byCategory(profile.expenses),
    summary: summarize(profile),
  };
}

export function get_financial_summary(snapshot: ProfileSnapshot) {
  const monthlySavings =
    snapshot.monthlyIncome -
    snapshot.monthlyExpenses -
    snapshot.monthlyEmis -
    snapshot.monthlyInvestments;
  const totalAssets =
    snapshot.liquidSavings + snapshot.investmentAssets + snapshot.otherAssets;
  const netWorth = totalAssets - snapshot.totalLiabilities;
  const outflow = snapshot.monthlyExpenses + snapshot.monthlyEmis;
  const emergencyMonths = outflow > 0 ? snapshot.liquidSavings / outflow : 0;
  const savingsRate = snapshot.monthlyIncome
    ? (monthlySavings / snapshot.monthlyIncome) * 100
    : 0;
  const expenseRatio = snapshot.monthlyIncome
    ? (snapshot.monthlyExpenses / snapshot.monthlyIncome) * 100
    : 0;

  return {
    monthlyIncome: snapshot.monthlyIncome,
    monthlyExpenses: snapshot.monthlyExpenses,
    monthlyEmis: snapshot.monthlyEmis,
    monthlyInvestments: snapshot.monthlyInvestments,
    monthlySavings,
    liquidSavings: snapshot.liquidSavings,
    totalAssets,
    totalLiabilities: snapshot.totalLiabilities,
    netWorth,
    emergencyMonths,
    savingsRate,
    expenseRatio,
  };
}

export function simulate_purchase(
  snapshot: ProfileSnapshot,
  params: {
    name: string;
    amount: number;
    paymentMethod: "full" | "emi";
    downPayment?: number;
    interestRate?: number;
    durationMonths?: number;
    delayMonths?: number;
    horizon?: TimeHorizonMonths;
  }
) {
  const input: SimulationInput = {
    category: "major-purchase",
    preset: "Custom purchase",
    name: params.name,
    price: params.amount,
    paymentMethod: params.paymentMethod,
    downPayment:
      params.paymentMethod === "emi"
        ? params.downPayment ?? Math.round(params.amount * 0.2)
        : 0,
    interestRate: params.paymentMethod === "emi" ? params.interestRate ?? 14 : 0,
    durationMonths: params.durationMonths ?? 12,
    purchaseDate: getDefaultDateString(params.delayMonths ?? 0),
  };

  return {
    input,
    result: simulateScenario(snapshot, input, params.horizon ?? 12),
  };
}

export function simulate_income_change(
  snapshot: ProfileSnapshot,
  params: {
    description: string;
    newIncome: number;
    isTemporary?: boolean;
    durationMonths?: number;
    horizon?: TimeHorizonMonths;
  }
) {
  const input: SimulationInput = {
    category: "income-change",
    changeType:
      params.newIncome >= snapshot.monthlyIncome ? "Salary increase" : "Salary decrease",
    description: params.description,
    currentIncome: snapshot.monthlyIncome,
    newIncome: params.newIncome,
    effectiveDate: getDefaultDateString(0),
    isTemporary: params.isTemporary ?? false,
    durationMonths: params.durationMonths ?? 6,
  };

  return {
    input,
    result: simulateScenario(snapshot, input, params.horizon ?? 12),
  };
}

export function simulate_expense_change(
  snapshot: ProfileSnapshot,
  params: {
    description: string;
    newExpense: number;
    isTemporary?: boolean;
    durationMonths?: number;
    horizon?: TimeHorizonMonths;
  }
) {
  const input: SimulationInput = {
    category: "lifestyle-change",
    changeType:
      params.newExpense >= snapshot.monthlyExpenses
        ? "Increased monthly spending"
        : "Reduced monthly spending",
    description: params.description,
    currentExpense: snapshot.monthlyExpenses,
    newExpense: params.newExpense,
    effectiveDate: getDefaultDateString(0),
    isTemporary: params.isTemporary ?? false,
    durationMonths: params.durationMonths ?? 12,
  };

  return {
    input,
    result: simulateScenario(snapshot, input, params.horizon ?? 12),
  };
}

export function calculate_loan_emi(
  principal: number,
  annualRatePercent: number,
  durationMonths: number
) {
  const emi = Math.round(calculateEMI(principal, annualRatePercent, durationMonths));
  const totalPayable = emi * durationMonths;
  const totalInterest = Math.max(0, totalPayable - principal);
  return { emi, totalPayable, totalInterest };
}

export function generate_future_projection(
  snapshot: ProfileSnapshot,
  horizonMonths: TimeHorizonMonths = 60,
  extraMonthlyInvestment = 0,
  incomeGrowthOverride?: number
) {
  const defaults = createDefaultAssumptions(snapshot);
  const conservative = runFutureProjection(
    snapshot,
    "conservative",
    defaults.conservative,
    horizonMonths
  );
  const expectedAssumptions = {
    ...defaults.expected,
    monthlyInvestmentContribution:
      defaults.expected.monthlyInvestmentContribution + extraMonthlyInvestment,
    annualIncomeGrowth: incomeGrowthOverride ?? defaults.expected.annualIncomeGrowth,
  };
  const expected = runFutureProjection(
    snapshot,
    "expected",
    expectedAssumptions,
    horizonMonths
  );
  const optimistic = runFutureProjection(
    snapshot,
    "optimistic",
    defaults.optimistic,
    horizonMonths
  );

  return { conservative, expected, optimistic };
}

export function run_stress_test(
  stressSnapshot: StressSnapshot,
  input: StressInput,
  overlaySimulation?: SimulationInput | null
) {
  return runStressTest(stressSnapshot, input, 3, overlaySimulation);
}

export function compare_scenarios(
  snapshot: ProfileSnapshot,
  inputs: { label: string; input: SimulationInput }[],
  horizon: TimeHorizonMonths = 12
) {
  return inputs.map((item) => ({
    label: item.label,
    input: item.input,
    result: simulateScenario(snapshot, item.input, horizon),
  }));
}

export function get_goal_progress(snapshot: ProfileSnapshot) {
  const proj = generate_future_projection(snapshot, 60);
  const goals = snapshot.goals.map((g) => {
    const forecast = proj.expected.goals.find((fg) => fg.goalId === g.id);
    return {
      id: g.id,
      name: g.name,
      target: g.amount,
      saved: g.saved ?? 0,
      progressPct: goalProgress(g),
      estimatedCompletionDate: forecast?.estimatedCompletionDate ?? "Beyond 10 yrs",
      estimatedCompletionMonth: forecast?.estimatedCompletionMonth ?? null,
    };
  });
  return { goals, summaryText: goals.map((g) => `${g.name}: ${money(g.saved)} / ${money(g.target)}`).join(", ") };
}

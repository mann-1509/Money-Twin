import { money } from "../finance";
import { calculateEMI, normalizeChanges } from "../simulation/engine";
import type {
  ProfileSnapshot,
  SimulationInput,
  TimeHorizonMonths,
} from "../simulation/types";
import type {
  ForecastAssumptions,
  FutureMonthPoint,
  FutureProjectionResult,
  GoalForecast,
  ProjectedMilestone,
  ScenarioAssumptionsMap,
  ScenarioPresetKey,
} from "./types";

export function createDefaultAssumptions(snapshot: ProfileSnapshot): ScenarioAssumptionsMap {
  const baseInv = snapshot.monthlyInvestments;
  return {
    conservative: {
      annualIncomeGrowth: 3,
      annualExpenseGrowth: 7,
      annualInvestmentReturn: 6,
      inflationRate: 6.5,
      monthlyInvestmentContribution: baseInv,
      additionalMonthlyIncome: 0,
      extraMonthlySavings: 0,
      plannedMajorExpenseAmount: 0,
      plannedMajorExpenseMonth: 6,
    },
    expected: {
      annualIncomeGrowth: 7,
      annualExpenseGrowth: 5,
      annualInvestmentReturn: 10,
      inflationRate: 5.5,
      monthlyInvestmentContribution: baseInv,
      additionalMonthlyIncome: 0,
      extraMonthlySavings: 0,
      plannedMajorExpenseAmount: 0,
      plannedMajorExpenseMonth: 6,
    },
    optimistic: {
      annualIncomeGrowth: 12,
      annualExpenseGrowth: 4,
      annualInvestmentReturn: 13,
      inflationRate: 4.5,
      monthlyInvestmentContribution: baseInv,
      additionalMonthlyIncome: 0,
      extraMonthlySavings: 0,
      plannedMajorExpenseAmount: 0,
      plannedMajorExpenseMonth: 6,
    },
  };
}

function monthlyRateFromAnnual(annualPercent: number): number {
  if (annualPercent <= -100) return -1;
  return Math.pow(1 + annualPercent / 100, 1 / 12) - 1;
}

export function formatProjectionDate(monthOffset: number, ref = new Date()): string {
  const d = new Date(ref.getFullYear(), ref.getMonth() + monthOffset, 1);
  return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function formatAxisLabel(month: number): string {
  if (month === 0) return "Now";
  if (month % 12 === 0) return `Yr ${month / 12}`;
  return `M${month}`;
}

interface ActiveSimLoan {
  balance: number;
  monthlyRate: number;
  emi: number;
  monthsRemaining: number;
}

/**
 * Deterministic month-by-month Future Vision projection engine.
 * Runs both baseline future and simulation-adjusted future through the exact same math.
 */
export function runFutureProjection(
  snapshot: ProfileSnapshot,
  preset: ScenarioPresetKey,
  assumptions: ForecastAssumptions,
  horizonMonths: TimeHorizonMonths,
  simulationInput?: SimulationInput | null,
  extraGoalSavingsBoost = 0,
  referenceDate = new Date()
): FutureProjectionResult {
  const simChanges = simulationInput ? normalizeChanges(simulationInput, referenceDate) : [];
  const totalSimMonths = Math.max(horizonMonths, 120); // Extended horizon for goal completion dates

  const incRate = monthlyRateFromAnnual(assumptions.annualIncomeGrowth);
  const expRate = monthlyRateFromAnnual(assumptions.annualExpenseGrowth);
  const invRate = monthlyRateFromAnnual(assumptions.annualInvestmentReturn);
  const infRate = monthlyRateFromAnnual(assumptions.inflationRate);

  let cashBalance = snapshot.liquidSavings;
  let investmentBalance = snapshot.investmentAssets;
  let existingLiabilities = snapshot.totalLiabilities;
  const activeLoans: ActiveSimLoan[] = [];

  const applyMonthEvents = (month: number) => {
    for (const c of simChanges) {
      if (c.startMonth === month) {
        if (c.upfrontOutflow > 0) {
          cashBalance -= c.upfrontOutflow;
        }
        if (c.loanPrincipal > 0 && c.loanDurationMonths > 0) {
          activeLoans.push({
            balance: c.loanPrincipal,
            monthlyRate: c.annualRate / 12 / 100,
            emi: calculateEMI(c.loanPrincipal, c.annualRate, c.loanDurationMonths),
            monthsRemaining: c.loanDurationMonths,
          });
        }
      }
    }
    if (
      assumptions.plannedMajorExpenseAmount > 0 &&
      assumptions.plannedMajorExpenseMonth === month
    ) {
      cashBalance -= assumptions.plannedMajorExpenseAmount;
    }
  };

  const getSimDeltasAt = (month: number) => {
    let incomeDelta = 0;
    let expenseDelta = 0;
    for (const c of simChanges) {
      const inRange = month >= c.startMonth && (c.endMonth === undefined || month < c.endMonth);
      if (!inRange) continue;
      if (c.kind === "income") incomeDelta += c.monthlyDelta;
      if (c.kind === "expense") expenseDelta += c.monthlyDelta;
    }
    return { incomeDelta, expenseDelta };
  };

  // Month 0 (Current state + any immediate month-0 simulation events)
  applyMonthEvents(0);
  const d0 = getSimDeltasAt(0);
  const m0Income = Math.max(
    0,
    snapshot.monthlyIncome + assumptions.additionalMonthlyIncome + d0.incomeDelta
  );
  const m0Expenses = Math.max(
    0,
    snapshot.monthlyExpenses + d0.expenseDelta - assumptions.extraMonthlySavings - extraGoalSavingsBoost
  );
  const m0NewEmis = activeLoans.reduce((acc, l) => acc + l.emi, 0);
  const m0Emis = snapshot.monthlyEmis + m0NewEmis;
  const m0Investments = assumptions.monthlyInvestmentContribution;
  const m0CashFlow = m0Income - m0Expenses - m0Emis;
  const m0Savings = m0CashFlow - m0Investments;
  const m0Assets = cashBalance + investmentBalance + snapshot.otherAssets;
  const m0Liabilities =
    existingLiabilities + activeLoans.reduce((acc, l) => acc + l.balance, 0);
  const m0NetWorth = m0Assets - m0Liabilities;
  const m0Outflow = m0Expenses + m0Emis;

  const allPoints: FutureMonthPoint[] = [
    {
      month: 0,
      label: formatAxisLabel(0),
      dateLabel: formatProjectionDate(0, referenceDate),
      isCurrent: true,
      income: Math.round(m0Income),
      expenses: Math.round(m0Expenses),
      emis: Math.round(m0Emis),
      investments: Math.round(m0Investments),
      cashFlow: Math.round(m0CashFlow),
      monthlySavings: Math.round(m0Savings),
      cashBalance: Math.round(cashBalance),
      investmentBalance: Math.round(investmentBalance),
      investmentGrowthThisMonth: 0,
      totalAssets: Math.round(m0Assets),
      totalLiabilities: Math.round(m0Liabilities),
      netWorth: Math.round(m0NetWorth),
      realNetWorth: Math.round(m0NetWorth),
      emergencyMonths: m0Outflow > 0 ? cashBalance / m0Outflow : 0,
    },
  ];

  for (let month = 1; month <= totalSimMonths; month++) {
    applyMonthEvents(month);

    const { incomeDelta, expenseDelta } = getSimDeltasAt(month);
    const grownBaseIncome =
      (snapshot.monthlyIncome + assumptions.additionalMonthlyIncome) * Math.pow(1 + incRate, month);
    const grownBaseExpense = snapshot.monthlyExpenses * Math.pow(1 + expRate, month);

    const income = Math.max(0, grownBaseIncome + incomeDelta);
    const expenses = Math.max(
      0,
      grownBaseExpense + expenseDelta - assumptions.extraMonthlySavings - extraGoalSavingsBoost
    );

    // Step simulated loans
    let simLoanEmi = 0;
    for (const loan of activeLoans) {
      if (loan.monthsRemaining > 0 && loan.balance > 0) {
        const interest = loan.balance * loan.monthlyRate;
        const principalPaid = Math.min(loan.balance, loan.emi - interest);
        loan.balance = Math.max(0, loan.balance - principalPaid);
        loan.monthsRemaining -= 1;
        simLoanEmi += interest + principalPaid;
      }
    }

    // Existing liabilities reduce by EMI principal
    const existingEmi =
      existingLiabilities > 0 ? Math.min(existingLiabilities, snapshot.monthlyEmis) : 0;
    existingLiabilities = Math.max(0, existingLiabilities - existingEmi);

    const emis = existingEmi + simLoanEmi;
    const investments = assumptions.monthlyInvestmentContribution;
    const cashFlow = income - expenses - emis;
    const monthlySavings = cashFlow - investments;

    cashBalance += monthlySavings;

    const investmentGrowthThisMonth = investmentBalance * invRate;
    investmentBalance = Math.max(0, investmentBalance + investmentGrowthThisMonth + investments);

    const totalAssets = cashBalance + investmentBalance + snapshot.otherAssets;
    const totalLiabilities =
      existingLiabilities + activeLoans.reduce((acc, l) => acc + l.balance, 0);
    const netWorth = totalAssets - totalLiabilities;
    const inflationFactor = Math.pow(1 + infRate, month);
    const realNetWorth = inflationFactor > 0 ? netWorth / inflationFactor : netWorth;
    const outflow = expenses + emis;

    allPoints.push({
      month,
      label: formatAxisLabel(month),
      dateLabel: formatProjectionDate(month, referenceDate),
      isCurrent: false,
      income: Math.round(income),
      expenses: Math.round(expenses),
      emis: Math.round(emis),
      investments: Math.round(investments),
      cashFlow: Math.round(cashFlow),
      monthlySavings: Math.round(monthlySavings),
      cashBalance: Math.round(cashBalance),
      investmentBalance: Math.round(investmentBalance),
      investmentGrowthThisMonth: Math.round(investmentGrowthThisMonth),
      totalAssets: Math.round(totalAssets),
      totalLiabilities: Math.round(totalLiabilities),
      netWorth: Math.round(netWorth),
      realNetWorth: Math.round(realNetWorth),
      emergencyMonths: outflow > 0 ? cashBalance / outflow : 0,
    });
  }

  const points = allPoints.slice(0, horizonMonths + 1);
  const endPoint = points[points.length - 1];

  // Sequential Goal Allocation (zero double-counting!)
  const goals = forecastGoalsSequentially(
    snapshot,
    allPoints,
    horizonMonths,
    referenceDate
  );

  // Dynamic Milestones from actual projection points
  const milestones = computeMilestones(snapshot, allPoints, horizonMonths, goals, referenceDate);

  return {
    preset,
    horizonMonths,
    assumptions,
    points,
    endPoint,
    goals,
    milestones,
  };
}

/**
 * Allocates positive monthly cash savings sequentially across goals in priority order
 * so the same rupee is never counted toward multiple goals simultaneously.
 */
function forecastGoalsSequentially(
  snapshot: ProfileSnapshot,
  allPoints: FutureMonthPoint[],
  horizonMonths: TimeHorizonMonths,
  referenceDate: Date
): GoalForecast[] {
  const goalStates = snapshot.goals.map((g) => ({
    goal: g,
    saved: g.saved ?? 0,
    completedMonth: (g.saved ?? 0) >= g.amount ? 0 : (null as number | null),
    horizonSaved: g.saved ?? 0,
    firstMonthContribution: 0,
  }));

  for (let m = 1; m < allPoints.length; m++) {
    let available = Math.max(0, allPoints[m].monthlySavings);
    for (const gs of goalStates) {
      if (gs.saved < gs.goal.amount && available > 0) {
        const needed = gs.goal.amount - gs.saved;
        const alloc = Math.min(needed, available);
        gs.saved += alloc;
        available -= alloc;
        if (m === 1) gs.firstMonthContribution = Math.round(alloc);
        if (gs.saved >= gs.goal.amount && gs.completedMonth === null) {
          gs.completedMonth = m;
        }
      }
      if (m === horizonMonths) {
        gs.horizonSaved = gs.saved;
      }
    }
  }

  // If horizonMonths === 0 (never happens here, min 6) fallback
  return goalStates.map((gs) => {
    const initialSaved = gs.goal.saved ?? 0;
    const remaining = Math.max(0, gs.goal.amount - initialSaved);
    const progressPercent =
      gs.goal.amount > 0 ? Math.min(100, (initialSaved / gs.goal.amount) * 100) : 0;
    const projectedProgressAtHorizon =
      gs.goal.amount > 0 ? Math.min(100, (gs.horizonSaved / gs.goal.amount) * 100) : 0;

    return {
      goalId: gs.goal.id,
      goalName: gs.goal.name,
      targetAmount: gs.goal.amount,
      savedSoFar: initialSaved,
      remainingAmount: remaining,
      allocatedMonthlyContribution: gs.firstMonthContribution,
      estimatedCompletionMonth: gs.completedMonth,
      estimatedCompletionDate:
        gs.completedMonth !== null
          ? gs.completedMonth === 0
            ? "Achieved"
            : formatProjectionDate(gs.completedMonth, referenceDate)
          : "Beyond 10 yrs",
      progressPercent,
      projectedProgressAtHorizon,
    };
  });
}

function computeMilestones(
  snapshot: ProfileSnapshot,
  allPoints: FutureMonthPoint[],
  horizonMonths: TimeHorizonMonths,
  goals: GoalForecast[],
  referenceDate: Date
): ProjectedMilestone[] {
  const milestones: ProjectedMilestone[] = [];

  // 1. Emergency fund (3 months of outgoings)
  const emergencyMonth = allPoints.find((p) => p.emergencyMonths >= 3)?.month ?? null;
  const emergencyTargetAmt = Math.round(
    (allPoints[0].expenses + allPoints[0].emis) * 3
  );
  milestones.push({
    id: "ms-emergency",
    name: "3-Month Emergency Buffer",
    expectedMonth: emergencyMonth,
    expectedDate:
      emergencyMonth === 0
        ? "Already achieved"
        : emergencyMonth !== null
        ? formatProjectionDate(emergencyMonth, referenceDate)
        : "Beyond 10 yrs",
    projectedAmount:
      emergencyMonth !== null
        ? allPoints[emergencyMonth].cashBalance
        : emergencyTargetAmt,
    status:
      emergencyMonth === 0
        ? "achieved"
        : emergencyMonth !== null && emergencyMonth <= horizonMonths
        ? "projected"
        : "beyond-horizon",
  });

  // 2. Savings thresholds (₹1L, ₹5L, ₹10L)
  const thresholds = [100000, 500000, 1000000];
  for (const t of thresholds) {
    const pt = allPoints.find((p) => p.cashBalance >= t);
    const month = pt ? pt.month : null;
    milestones.push({
      id: `ms-save-${t}`,
      name: `${money(t)} Cash Savings Milestone`,
      expectedMonth: month,
      expectedDate:
        month === 0
          ? "Already achieved"
          : month !== null
          ? formatProjectionDate(month, referenceDate)
          : "Beyond 10 yrs",
      projectedAmount: t,
      status:
        month === 0
          ? "achieved"
          : month !== null && month <= horizonMonths
          ? "projected"
          : "beyond-horizon",
    });
  }

  // 3. Debt-free milestone (if starting with liabilities)
  if (snapshot.totalLiabilities > 0) {
    const debtFreeMonth =
      allPoints.find((p) => p.totalLiabilities <= 0)?.month ?? null;
    milestones.push({
      id: "ms-debt-free",
      name: "All Tracked Loans Repaid",
      expectedMonth: debtFreeMonth,
      expectedDate:
        debtFreeMonth !== null
          ? formatProjectionDate(debtFreeMonth, referenceDate)
          : "Beyond 10 yrs",
      projectedAmount: 0,
      status:
        debtFreeMonth !== null && debtFreeMonth <= horizonMonths
          ? "projected"
          : "beyond-horizon",
    });
  }

  // 4. Financial Goals from Module 1
  for (const g of goals) {
    milestones.push({
      id: `ms-goal-${g.goalId}`,
      name: `Goal: ${g.goalName}`,
      expectedMonth: g.estimatedCompletionMonth,
      expectedDate: g.estimatedCompletionDate,
      projectedAmount: g.targetAmount,
      status:
        g.estimatedCompletionMonth === 0
          ? "achieved"
          : g.estimatedCompletionMonth !== null && g.estimatedCompletionMonth <= horizonMonths
          ? "projected"
          : "beyond-horizon",
    });
  }

  return milestones.sort((a, b) => {
    const ma = a.expectedMonth ?? 9999;
    const mb = b.expectedMonth ?? 9999;
    return ma - mb;
  });
}

export function getPresetLabel(preset: ScenarioPresetKey): string {
  switch (preset) {
    case "conservative":
      return "Conservative";
    case "expected":
      return "Expected";
    case "optimistic":
      return "Optimistic";
  }
}

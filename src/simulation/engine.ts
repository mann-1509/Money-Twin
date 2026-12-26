import { summarize, toMonthly } from "../finance";
import { getStoredSettings } from "../settings/useSettings";
import type { Profile } from "../types";
import type {
  CustomChangeItem,
  GoalTimelineComparison,
  ImpactAnalysis,
  MonthlyPoint,
  ProfileSnapshot,
  SimulationInput,
  SimulationResult,
  TimeHorizonMonths,
} from "./types";

const sum = <T>(items: T[], get: (item: T) => number) =>
  items.reduce((acc, item) => acc + get(item), 0);

/**
 * Standard reducing-balance EMI calculation.
 * EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
 */
export function calculateEMI(
  principal: number,
  annualRatePercent: number,
  durationMonths: number
): number {
  if (principal <= 0 || durationMonths <= 0) return 0;
  const r = annualRatePercent / 12 / 100;
  if (r <= 0) return principal / durationMonths;
  const factor = Math.pow(1 + r, durationMonths);
  return (principal * r * factor) / (factor - 1);
}

/**
 * Computes months from today (rounded to whole months, >= 0) for a YYYY-MM-DD date string.
 */
export function dateToMonthOffset(dateStr: string, referenceDate = new Date()): number {
  if (!dateStr) return 0;
  const parts = dateStr.split("-");
  if (parts.length >= 2) {
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    if (!Number.isNaN(year) && !Number.isNaN(month)) {
      const years = year - referenceDate.getFullYear();
      const months = month - referenceDate.getMonth();
      return Math.max(0, years * 12 + months);
    }
  }
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return 0;
  const years = target.getFullYear() - referenceDate.getFullYear();
  const months = target.getMonth() - referenceDate.getMonth();
  return Math.max(0, years * 12 + months);
}

/**
 * Formats a month offset into a short chart label (e.g. "Now", "M6", "Yr 1").
 */
function formatMonthLabel(month: number): string {
  if (month === 0) return "Now";
  if (month % 12 === 0) return `Yr ${month / 12}`;
  return `M${month}`;
}

/**
 * Captures a reproducible snapshot of the Module 1 financial profile.
 */
export function extractBaselineSnapshot(
  profile: Profile,
  label = "Current Financial Twin"
): ProfileSnapshot {
  const s = summarize(profile);
  const liquidSavings = sum(
    profile.assets.filter((a) => a.category === "Bank savings" || a.category === "Cash"),
    (a) => a.amount
  );
  const investmentAssets = sum(
    profile.assets.filter((a) => a.category === "Investments"),
    (a) => a.amount
  );
  const otherAssets = Math.max(0, s.totalAssets - liquidSavings - investmentAssets);

  return {
    capturedAt: new Date().toISOString(),
    label,
    monthlyIncome: s.monthlyIncome,
    monthlyExpenses: s.monthlyExpenses,
    monthlyEmis: s.emis,
    monthlyInvestments: s.investments,
    liquidSavings,
    investmentAssets,
    otherAssets,
    totalLiabilities: s.totalLiabilities,
    goals: profile.goals.map((g) => ({ ...g })),
  };
}

interface NormalizedChange {
  kind: "purchase" | "income" | "expense" | "loan";
  startMonth: number;
  endMonth?: number; // exclusive
  upfrontOutflow: number;
  loanPrincipal: number;
  annualRate: number;
  loanDurationMonths: number;
  monthlyDelta: number;
}

/**
 * Converts any SimulationInput into normalized timeline events for the projection engine.
 */
export function normalizeChanges(
  input: SimulationInput,
  referenceDate = new Date()
): NormalizedChange[] {
  switch (input.category) {
    case "major-purchase": {
      const startMonth = dateToMonthOffset(input.purchaseDate, referenceDate);
      if (input.paymentMethod === "full") {
        return [
          {
            kind: "purchase",
            startMonth,
            upfrontOutflow: Math.max(0, input.price),
            loanPrincipal: 0,
            annualRate: 0,
            loanDurationMonths: 0,
            monthlyDelta: 0,
          },
        ];
      }
      const down = Math.min(Math.max(0, input.downPayment), Math.max(0, input.price));
      const principal = Math.max(0, input.price - down);
      return [
        {
          kind: "purchase",
          startMonth,
          upfrontOutflow: down,
          loanPrincipal: principal,
          annualRate: Math.max(0, input.interestRate),
          loanDurationMonths: Math.max(1, Math.round(input.durationMonths)),
          monthlyDelta: 0,
        },
      ];
    }

    case "income-change": {
      const startMonth = dateToMonthOffset(input.effectiveDate, referenceDate);
      const delta = input.newIncome - input.currentIncome;
      return [
        {
          kind: "income",
          startMonth,
          endMonth:
            input.isTemporary && input.durationMonths > 0
              ? startMonth + Math.round(input.durationMonths)
              : undefined,
          upfrontOutflow: 0,
          loanPrincipal: 0,
          annualRate: 0,
          loanDurationMonths: 0,
          monthlyDelta: delta,
        },
      ];
    }

    case "lifestyle-change": {
      const startMonth = dateToMonthOffset(input.effectiveDate, referenceDate);
      const delta = input.newExpense - input.currentExpense;
      return [
        {
          kind: "expense",
          startMonth,
          endMonth:
            input.isTemporary && input.durationMonths > 0
              ? startMonth + Math.round(input.durationMonths)
              : undefined,
          upfrontOutflow: 0,
          loanPrincipal: 0,
          annualRate: 0,
          loanDurationMonths: 0,
          monthlyDelta: delta,
        },
      ];
    }

    case "loan-emi": {
      const startMonth = dateToMonthOffset(input.startDate, referenceDate);
      const down = Math.min(Math.max(0, input.downPayment), Math.max(0, input.loanAmount));
      const principal = Math.max(0, input.loanAmount - down);
      return [
        {
          kind: "loan",
          startMonth,
          upfrontOutflow: down + Math.max(0, input.processingFee),
          loanPrincipal: principal,
          annualRate: Math.max(0, input.interestRate),
          loanDurationMonths: Math.max(1, Math.round(input.durationMonths)),
          monthlyDelta: 0,
        },
      ];
    }

    case "custom": {
      return input.items.map((item: CustomChangeItem) => {
        if (item.kind === "purchase") {
          const price = Math.max(0, item.amount ?? 0);
          if (item.paymentMethod === "emi") {
            const down = Math.min(Math.max(0, item.downPayment ?? 0), price);
            return {
              kind: "purchase",
              startMonth: item.startMonthOffset,
              upfrontOutflow: down,
              loanPrincipal: Math.max(0, price - down),
              annualRate: Math.max(0, item.interestRate ?? 0),
              loanDurationMonths: Math.max(1, Math.round(item.durationMonths ?? 12)),
              monthlyDelta: 0,
            };
          }
          return {
            kind: "purchase",
            startMonth: item.startMonthOffset,
            upfrontOutflow: price,
            loanPrincipal: 0,
            annualRate: 0,
            loanDurationMonths: 0,
            monthlyDelta: 0,
          };
        }
        if (item.kind === "loan") {
          const amount = Math.max(0, item.amount ?? 0);
          const down = Math.min(Math.max(0, item.downPayment ?? 0), amount);
          return {
            kind: "loan",
            startMonth: item.startMonthOffset,
            upfrontOutflow: down + Math.max(0, item.processingFee ?? 0),
            loanPrincipal: Math.max(0, amount - down),
            annualRate: Math.max(0, item.interestRate ?? 0),
            loanDurationMonths: Math.max(1, Math.round(item.durationMonths ?? 12)),
            monthlyDelta: 0,
          };
        }
        return {
          kind: item.kind,
          startMonth: item.startMonthOffset,
          endMonth: item.endMonthOffset,
          upfrontOutflow: 0,
          loanPrincipal: 0,
          annualRate: 0,
          loanDurationMonths: 0,
          monthlyDelta: item.monthlyDelta ?? 0,
        };
      });
    }
  }
}

interface ActiveLoan {
  balance: number;
  monthlyRate: number;
  emi: number;
  monthsRemaining: number;
  interestPaidTotal: number;
}

/**
 * Runs a deterministic month-by-month financial projection from month 0 to horizonMonths.
 * Both baseline and simulated projections run through this exact function.
 */
export function runProjection(
  snapshot: ProfileSnapshot,
  changes: NormalizedChange[],
  horizonMonths: number
): { points: MonthlyPoint[]; totalInterestPaid: number; totalUpfrontOutflow: number } {
  let cashBalance = snapshot.liquidSavings;
  let investmentBalance = snapshot.investmentAssets;
  let existingLiabilities = snapshot.totalLiabilities;
  const activeLoans: ActiveLoan[] = [];
  let totalInterestPaid = 0;
  let totalUpfrontOutflow = 0;

  const applyMonthEvents = (month: number) => {
    for (const c of changes) {
      if (c.startMonth === month) {
        if (c.upfrontOutflow > 0) {
          cashBalance -= c.upfrontOutflow;
          totalUpfrontOutflow += c.upfrontOutflow;
        }
        if (c.loanPrincipal > 0 && c.loanDurationMonths > 0) {
          activeLoans.push({
            balance: c.loanPrincipal,
            monthlyRate: c.annualRate / 12 / 100,
            emi: calculateEMI(c.loanPrincipal, c.annualRate, c.loanDurationMonths),
            monthsRemaining: c.loanDurationMonths,
            interestPaidTotal: 0,
          });
        }
      }
    }
  };

  const getIncomeAndExpensesAt = (month: number) => {
    let income = snapshot.monthlyIncome;
    let expenses = snapshot.monthlyExpenses;
    for (const c of changes) {
      const inRange = month >= c.startMonth && (c.endMonth === undefined || month < c.endMonth);
      if (!inRange) continue;
      if (c.kind === "income") income = Math.max(0, income + c.monthlyDelta);
      if (c.kind === "expense") expenses = Math.max(0, expenses + c.monthlyDelta);
    }
    return { income, expenses };
  };

  // Month 0: initial state (plus any immediate month-0 upfront purchase/loan events)
  applyMonthEvents(0);
  const m0 = getIncomeAndExpensesAt(0);
  const m0NewEmis = activeLoans.reduce((acc, l) => acc + l.emi, 0);
  const m0Emis = snapshot.monthlyEmis + m0NewEmis;
  const m0CashFlow = m0.income - m0.expenses - m0Emis;
  const m0Savings = m0CashFlow - snapshot.monthlyInvestments;
  const m0Liabilities =
    existingLiabilities + activeLoans.reduce((acc, l) => acc + l.balance, 0);
  const m0Assets = cashBalance + investmentBalance + snapshot.otherAssets;
  const m0Outflow = m0.expenses + m0Emis;

  const points: MonthlyPoint[] = [
    {
      month: 0,
      label: formatMonthLabel(0),
      income: Math.round(m0.income),
      expenses: Math.round(m0.expenses),
      emis: Math.round(m0Emis),
      investments: Math.round(snapshot.monthlyInvestments),
      cashFlow: Math.round(m0CashFlow),
      monthlySavings: Math.round(m0Savings),
      cashBalance: Math.round(cashBalance),
      investmentBalance: Math.round(investmentBalance),
      totalAssets: Math.round(m0Assets),
      totalLiabilities: Math.round(m0Liabilities),
      netWorth: Math.round(m0Assets - m0Liabilities),
      emergencyMonths: m0Outflow > 0 ? cashBalance / m0Outflow : 0,
    },
  ];

  for (let month = 1; month <= horizonMonths; month++) {
    applyMonthEvents(month);

    const { income, expenses } = getIncomeAndExpensesAt(month);

    // Step simulated loans
    let newLoanEmi = 0;
    for (const loan of activeLoans) {
      if (loan.monthsRemaining > 0 && loan.balance > 0) {
        const interest = loan.balance * loan.monthlyRate;
        const principalPaid = Math.min(loan.balance, loan.emi - interest);
        const payment = interest + principalPaid;
        loan.balance = Math.max(0, loan.balance - principalPaid);
        loan.monthsRemaining -= 1;
        loan.interestPaidTotal += interest;
        totalInterestPaid += interest;
        newLoanEmi += payment;
      }
    }

    // Existing liabilities decrease roughly by their EMI (0% interest assumption when rate is not stored in Module 1)
    const existingEmi = existingLiabilities > 0 ? Math.min(existingLiabilities, snapshot.monthlyEmis) : 0;
    existingLiabilities = Math.max(0, existingLiabilities - existingEmi);

    const emis = existingEmi + newLoanEmi;
    const investments = snapshot.monthlyInvestments;
    const cashFlow = income - expenses - emis;
    const monthlySavings = cashFlow - investments;

    cashBalance += monthlySavings;
    investmentBalance += investments;

    const totalAssets = cashBalance + investmentBalance + snapshot.otherAssets;
    const totalLiabilities =
      existingLiabilities + activeLoans.reduce((acc, l) => acc + l.balance, 0);
    const outflow = expenses + emis;

    points.push({
      month,
      label: formatMonthLabel(month),
      income: Math.round(income),
      expenses: Math.round(expenses),
      emis: Math.round(emis),
      investments: Math.round(investments),
      cashFlow: Math.round(cashFlow),
      monthlySavings: Math.round(monthlySavings),
      cashBalance: Math.round(cashBalance),
      investmentBalance: Math.round(investmentBalance),
      totalAssets: Math.round(totalAssets),
      totalLiabilities: Math.round(totalLiabilities),
      netWorth: Math.round(totalAssets - totalLiabilities),
      emergencyMonths: outflow > 0 ? cashBalance / outflow : 0,
    });
  }

  return {
    points,
    totalInterestPaid: Math.round(totalInterestPaid),
    totalUpfrontOutflow: Math.round(totalUpfrontOutflow),
  };
}

function findGoalCompletionMonth(
  points: MonthlyPoint[],
  initialCash: number,
  targetAmount: number,
  savedSoFar: number
): number | null {
  if (savedSoFar >= targetAmount) return 0;
  for (const pt of points) {
    const netCashDelta = pt.cashBalance - initialCash;
    const projectedSaved = Math.max(0, savedSoFar + netCashDelta);
    if (projectedSaved >= targetAmount) {
      return pt.month;
    }
  }
  return null;
}

/**
 * Runs both baseline and simulated projections and builds full comparison & impact analysis.
 */
export function simulateScenario(
  snapshot: ProfileSnapshot,
  input: SimulationInput,
  horizonMonths: TimeHorizonMonths,
  referenceDate = new Date()
): SimulationResult {
  const changes = normalizeChanges(input, referenceDate);

  const baselineRun = runProjection(snapshot, [], horizonMonths);
  const simulatedRun = runProjection(snapshot, changes, horizonMonths);

  // Extended 120-month run to estimate goal completion even beyond selected horizon
  const goalHorizon = Math.max(horizonMonths, 120);
  const baselineGoalRun =
    goalHorizon === horizonMonths
      ? baselineRun
      : runProjection(snapshot, [], goalHorizon);
  const simulatedGoalRun =
    goalHorizon === horizonMonths
      ? simulatedRun
      : runProjection(snapshot, changes, goalHorizon);

  const baselineEnd = baselineRun.points[baselineRun.points.length - 1];
  const simulatedEnd = simulatedRun.points[simulatedRun.points.length - 1];

  const initialBaselineCash = baselineRun.points[0].cashBalance;

  const goals: GoalTimelineComparison[] = snapshot.goals.map((g) => {
    const savedSoFar = g.saved ?? 0;
    const baselineMonths = findGoalCompletionMonth(
      baselineGoalRun.points,
      initialBaselineCash,
      g.amount,
      savedSoFar
    );
    const simulatedMonths = findGoalCompletionMonth(
      simulatedGoalRun.points,
      initialBaselineCash,
      g.amount,
      savedSoFar
    );

    const baselineEndSaved = Math.max(
      0,
      savedSoFar + (baselineEnd.cashBalance - initialBaselineCash)
    );
    const simulatedEndSaved = Math.max(
      0,
      savedSoFar + (simulatedEnd.cashBalance - initialBaselineCash)
    );

    const delayMonths =
      baselineMonths !== null && simulatedMonths !== null
        ? simulatedMonths - baselineMonths
        : null;

    return {
      goalId: g.id,
      goalName: g.name,
      targetAmount: g.amount,
      savedSoFar,
      baselineMonths,
      simulatedMonths,
      delayMonths,
      baselineProgressAtHorizon: g.amount > 0 ? Math.min(100, (baselineEndSaved / g.amount) * 100) : 0,
      simulatedProgressAtHorizon: g.amount > 0 ? Math.min(100, (simulatedEndSaved / g.amount) * 100) : 0,
    };
  });

  // Compute recurring monthly delta at month 1 (or first active month)
  const sampleMonthIndex = Math.min(
    simulatedRun.points.length - 1,
    changes.length > 0 ? Math.max(1, Math.min(...changes.map((c) => c.startMonth))) : 1
  );
  const baseSample = baselineRun.points[sampleMonthIndex] ?? baselineEnd;
  const simSample = simulatedRun.points[sampleMonthIndex] ?? simulatedEnd;

  const monthlySavingsDelta = simSample.monthlySavings - baseSample.monthlySavings;
  const newEmiAdded = Math.max(0, simSample.emis - baseSample.emis);
  const savingsDeltaAtHorizon = simulatedEnd.cashBalance - baselineEnd.cashBalance;
  const netWorthDeltaAtHorizon = simulatedEnd.netWorth - baselineEnd.netWorth;

  const totalDecisionCost =
    simulatedRun.totalUpfrontOutflow +
    simulatedRun.totalInterestPaid +
    changes
      .filter((c) => c.kind === "purchase" || c.kind === "loan")
      .reduce((acc, c) => acc + c.loanPrincipal, 0);

  const emergencyTargetMonths =
    getStoredSettings().financial.emergencyFundMonths || 3;
  const minSimulatedEmergency = Math.min(
    ...simulatedRun.points.map((p) => p.emergencyMonths)
  );
  const emergencyBelowTarget = minSimulatedEmergency < emergencyTargetMonths;

  let affordabilityStatus: ImpactAnalysis["affordabilityStatus"] = "comfortable";
  let affordabilitySummary =
    "Under these modeled assumptions, your cash balance remains positive and your emergency buffer stays above 3 months of expenses.";

  if (simulatedEnd.cashBalance < 0 || simulatedRun.points.some((p) => p.cashBalance < 0)) {
    affordabilityStatus = "strained";
    affordabilitySummary =
      "Under these modeled assumptions, your projected cash savings dip below ₹0 during the selected period, indicating a cash shortfall unless funded from investments or delayed.";
  } else if (emergencyBelowTarget || simSample.monthlySavings < 0) {
    affordabilityStatus = "moderate";
    affordabilitySummary =
      "This scenario keeps your cash balance positive, but reduces your emergency buffer below 3 months of outgoings or creates negative monthly savings in the near term.";
  }

  const assumptions = [
    "Baseline income, expenses, EMIs, and investments are taken from your captured profile snapshot.",
    "Investment contributions are tracked separately from cash savings with 0% assumed market return.",
    "Consumer purchases reduce cash or add loan liabilities without adding speculative resale value to net worth.",
    "Existing Module 1 liabilities reduce monthly by their stated EMI.",
  ];

  return {
    horizonMonths,
    baseline: baselineRun.points,
    simulated: simulatedRun.points,
    baselineEnd,
    simulatedEnd,
    goals,
    impact: {
      totalDecisionCost: Math.round(totalDecisionCost),
      upfrontOutflow: simulatedRun.totalUpfrontOutflow,
      totalInterestPaid: simulatedRun.totalInterestPaid,
      recurringMonthlyDelta: monthlySavingsDelta,
      monthlySavingsDelta,
      savingsDeltaAtHorizon,
      netWorthDeltaAtHorizon,
      newEmiAdded,
      emergencyMonthsBaseline: baselineEnd.emergencyMonths,
      emergencyMonthsSimulated: simulatedEnd.emergencyMonths,
      emergencyBelowTarget,
      emergencyTargetMonths,
      affordabilityStatus,
      affordabilitySummary,
      assumptions,
    },
  };
}

export function getCategoryLabel(category: SimulationInput["category"]): string {
  switch (category) {
    case "major-purchase":
      return "Major Purchase";
    case "income-change":
      return "Income Change";
    case "lifestyle-change":
      return "Lifestyle Change";
    case "loan-emi":
      return "Loan / EMI";
    case "custom":
      return "Custom Scenario";
  }
}

export function getScenarioTitle(input: SimulationInput): string {
  switch (input.category) {
    case "major-purchase":
      return input.name || input.preset;
    case "income-change":
      return input.description || input.changeType;
    case "lifestyle-change":
      return input.description || input.changeType;
    case "loan-emi":
      return input.name || input.loanType;
    case "custom":
      return input.name || "Custom Scenario";
  }
}

export function getDefaultDateString(monthsOffset = 0): string {
  const d = new Date();
  d.setMonth(d.getMonth() + monthsOffset);
  return d.toISOString().slice(0, 10);
}

// Re-export toMonthly for convenience if needed
export { toMonthly };

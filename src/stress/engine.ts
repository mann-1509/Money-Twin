import { summarize } from "../finance";
import { formatProjectionDate } from "../future/engine";
import { calculateEMI, extractBaselineSnapshot, normalizeChanges } from "../simulation/engine";
import type { SimulationInput } from "../simulation/types";
import type { Profile } from "../types";
import type {
  ReserveHealth,
  StressGoalImpact,
  StressInput,
  StressMonthPoint,
  StressResult,
  StressSnapshot,
} from "./types";

/**
 * Extracts a StressSnapshot from the Module 1 Profile, splitting expenses into
 * essential vs discretionary categories using the shared finance engine.
 */
export function extractStressSnapshot(
  profile: Profile,
  label = "Current Financial Twin"
): StressSnapshot {
  const base = extractBaselineSnapshot(profile, label);
  const s = summarize(profile);

  return {
    ...base,
    essentialExpenses: Math.round(s.essentialExpenses),
    discretionaryExpenses: Math.round(s.discretionaryExpenses),
  };
}

function classifyReserveHealth(
  endingSavings: number,
  shortfall: number,
  coverageMonths: number,
  emergencyTargetMonths: number
): ReserveHealth {
  if (shortfall > 0) return "shortfall";
  if (endingSavings <= 0 || coverageMonths < 1) return "critical";
  if (coverageMonths < emergencyTargetMonths) return "reduced";
  return "healthy";
}

function getStressDuration(input: StressInput): number {
  switch (input.category) {
    case "job-loss":
      return Math.max(1, input.durationMonths);
    case "salary-reduction":
      return input.isPermanent ? 36 : Math.max(1, input.durationMonths);
    case "medical-emergency":
      return input.isRecurring
        ? input.paymentMonth + Math.max(1, input.recurringMonths) - 1
        : input.paymentMonth;
    case "unexpected-expense":
      return input.isRecurring
        ? input.paymentMonth + Math.max(1, input.recurringMonths) - 1
        : input.paymentMonth;
    case "rent-increase":
      return input.isOngoing
        ? 36
        : input.effectiveMonth + Math.max(1, input.durationMonths) - 1;
    case "freelance-delay":
      return Math.max(1, input.delayDurationMonths);
    case "custom-stress":
      return Math.max(1, input.durationMonths);
  }
}

interface ActiveOverlayLoan {
  balance: number;
  monthlyRate: number;
  emi: number;
  monthsRemaining: number;
}

/**
 * Deterministic month-by-month stress simulation engine.
 * Evaluates 36 months (stress period + recovery period) for both Normal and Stressed trajectories.
 */
export function runStressTest(
  snapshot: StressSnapshot,
  input: StressInput,
  emergencyTargetMonths = 3,
  overlaySimulation?: SimulationInput | null,
  referenceDate = new Date()
): StressResult {
  const projectionMonths = 36;
  const extendedGoalMonths = 120;
  const stressDuration = getStressDuration(input);

  const overlayChanges = overlaySimulation
    ? normalizeChanges(overlaySimulation, referenceDate)
    : [];

  const simulateSeries = (applyStress: boolean, totalMonths: number): StressMonthPoint[] => {
    let savings = snapshot.liquidSavings;
    let existingLiabilities = snapshot.totalLiabilities;
    const overlayLoans: ActiveOverlayLoan[] = [];

    // Apply month-0 overlay upfront outflows/loans if any
    for (const c of overlayChanges) {
      if (c.startMonth === 0) {
        if (c.upfrontOutflow > 0) savings -= c.upfrontOutflow;
        if (c.loanPrincipal > 0 && c.loanDurationMonths > 0) {
          overlayLoans.push({
            balance: c.loanPrincipal,
            monthlyRate: c.annualRate / 12 / 100,
            emi: calculateEMI(c.loanPrincipal, c.annualRate, c.loanDurationMonths),
            monthsRemaining: c.loanDurationMonths,
          });
        }
      }
    }

    const startingShortfall = savings < 0 ? Math.abs(savings) : 0;
    savings = Math.max(0, savings);

    const baseEssential =
      input.category === "job-loss" ||
      input.category === "salary-reduction" ||
      input.category === "custom-stress"
        ? input.essentialExpenses
        : input.category === "freelance-delay"
        ? input.essentialExpenses
        : snapshot.essentialExpenses;

    const baseDiscretionary =
      input.category === "job-loss" ||
      input.category === "salary-reduction" ||
      input.category === "custom-stress"
        ? input.discretionaryExpenses
        : input.category === "freelance-delay"
        ? 0
        : snapshot.discretionaryExpenses;

    const baseEmis =
      input.category === "job-loss"
        ? input.mandatoryObligations
        : input.category === "freelance-delay"
        ? input.mandatoryObligations
        : snapshot.monthlyEmis;

    const m0Essential = baseEssential;
    const m0Outflow = m0Essential + baseEmis;
    const m0Coverage = m0Outflow > 0 ? savings / m0Outflow : 0;

    const points: StressMonthPoint[] = [
      {
        month: 0,
        label: "Now",
        dateLabel: formatProjectionDate(0, referenceDate),
        isStressActive: false,
        openingSavings: Math.round(savings),
        income: Math.round(snapshot.monthlyIncome),
        reimbursement: 0,
        essentialExpenses: Math.round(baseEssential),
        discretionaryExpenses: Math.round(baseDiscretionary),
        mandatoryEmis: Math.round(baseEmis),
        unexpectedOutflow: 0,
        cashFlow: Math.round(
          snapshot.monthlyIncome - baseEssential - baseDiscretionary - baseEmis
        ),
        endingSavings: Math.round(savings),
        fundingShortfall: Math.round(startingShortfall),
        emergencyCoverageMonths: m0Coverage,
        health: classifyReserveHealth(
          savings,
          startingShortfall,
          m0Coverage,
          emergencyTargetMonths
        ),
      },
    ];

    for (let m = 1; m <= totalMonths; m++) {
      const openingSavings = savings;

      // Overlay simulation events at month m
      let overlayUpfront = 0;
      let overlayIncomeDelta = 0;
      let overlayExpenseDelta = 0;
      for (const c of overlayChanges) {
        if (c.startMonth === m) {
          if (c.upfrontOutflow > 0) overlayUpfront += c.upfrontOutflow;
          if (c.loanPrincipal > 0 && c.loanDurationMonths > 0) {
            overlayLoans.push({
              balance: c.loanPrincipal,
              monthlyRate: c.annualRate / 12 / 100,
              emi: calculateEMI(c.loanPrincipal, c.annualRate, c.loanDurationMonths),
              monthsRemaining: c.loanDurationMonths,
            });
          }
        }
        const inRange = m >= c.startMonth && (c.endMonth === undefined || m < c.endMonth);
        if (inRange) {
          if (c.kind === "income") overlayIncomeDelta += c.monthlyDelta;
          if (c.kind === "expense") overlayExpenseDelta += c.monthlyDelta;
        }
      }

      let overlayEmi = 0;
      for (const loan of overlayLoans) {
        if (loan.monthsRemaining > 0 && loan.balance > 0) {
          const interest = loan.balance * loan.monthlyRate;
          const principalPaid = Math.min(loan.balance, loan.emi - interest);
          loan.balance = Math.max(0, loan.balance - principalPaid);
          loan.monthsRemaining -= 1;
          overlayEmi += interest + principalPaid;
        }
      }

      const existingEmi =
        existingLiabilities > 0 ? Math.min(existingLiabilities, baseEmis) : 0;
      existingLiabilities = Math.max(0, existingLiabilities - existingEmi);

      // Base normal values
      let income = Math.max(0, snapshot.monthlyIncome + overlayIncomeDelta);
      let essential = Math.max(0, baseEssential + overlayExpenseDelta);
      let discretionary = baseDiscretionary;
      const emis = existingEmi + overlayEmi;
      let unexpectedOutflow = overlayUpfront;
      let reimbursement = 0;
      let isStressActive = false;

      if (applyStress) {
        switch (input.category) {
          case "job-loss": {
            income = Math.max(0, input.currentIncome + overlayIncomeDelta);
            if (m <= input.durationMonths) {
              isStressActive = true;
              income = Math.max(
                0,
                input.currentIncome * (1 - input.incomeLossPercent / 100) + overlayIncomeDelta
              );
            } else {
              income = Math.max(0, input.recoveryIncome + overlayIncomeDelta);
            }
            break;
          }
          case "salary-reduction": {
            const active = input.isPermanent || m <= input.durationMonths;
            if (active) {
              isStressActive = true;
              income = Math.max(
                0,
                input.currentIncome * (1 - input.reductionPercent / 100) + overlayIncomeDelta
              );
            } else {
              income = Math.max(0, input.currentIncome + overlayIncomeDelta);
            }
            break;
          }
          case "medical-emergency": {
            const active = input.isRecurring
              ? m >= input.paymentMonth && m < input.paymentMonth + input.recurringMonths
              : m === input.paymentMonth;
            if (active) {
              isStressActive = true;
              unexpectedOutflow += input.amount;
            }
            if (input.insuranceReimbursement > 0 && m === input.reimbursementMonth) {
              reimbursement += input.insuranceReimbursement;
            }
            break;
          }
          case "unexpected-expense": {
            const active = input.isRecurring
              ? m >= input.paymentMonth && m < input.paymentMonth + input.recurringMonths
              : m === input.paymentMonth;
            if (active) {
              isStressActive = true;
              unexpectedOutflow += input.amount;
            }
            break;
          }
          case "rent-increase": {
            const active = input.isOngoing
              ? m >= input.effectiveMonth
              : m >= input.effectiveMonth && m < input.effectiveMonth + input.durationMonths;
            if (active) {
              isStressActive = true;
              const rentDelta = Math.max(0, input.newRent - input.currentRent);
              essential += rentDelta;
            }
            break;
          }
          case "freelance-delay": {
            if (m <= input.delayDurationMonths) {
              isStressActive = true;
              const receivedFreelance = Math.max(
                0,
                input.expectedFreelanceIncome - input.delayedAmountPerMonth
              );
              income = Math.max(0, input.otherIncome + receivedFreelance + overlayIncomeDelta);
            } else {
              income = Math.max(
                0,
                input.otherIncome + input.expectedFreelanceIncome + overlayIncomeDelta
              );
              if (input.recoverDelayedLumpSum && m === input.delayDurationMonths + 1) {
                reimbursement += input.delayedAmountPerMonth * input.delayDurationMonths;
              }
            }
            break;
          }
          case "custom-stress": {
            if (m <= input.durationMonths) {
              isStressActive = true;
              income = Math.max(
                0,
                snapshot.monthlyIncome * (1 - input.salaryReductionPercent / 100) +
                  overlayIncomeDelta
              );
              essential += input.rentOrExpenseIncrease;
            }
            if (input.oneTimeUnexpectedExpense > 0 && m === input.oneTimeExpenseMonth) {
              isStressActive = true;
              unexpectedOutflow += input.oneTimeUnexpectedExpense;
            }
            break;
          }
        }
      }

      const inflows = income + reimbursement;
      const outflows = essential + discretionary + emis + unexpectedOutflow;
      const cashFlow = inflows - outflows;
      const rawEnding = openingSavings + cashFlow;

      const fundingShortfall = rawEnding < 0 ? Math.abs(rawEnding) : 0;
      const endingSavings = Math.max(0, rawEnding);
      savings = endingSavings;

      const monthlyMandatory = essential + emis;
      const coverage = monthlyMandatory > 0 ? endingSavings / monthlyMandatory : 0;

      points.push({
        month: m,
        label: m % 12 === 0 ? `Yr ${m / 12}` : `M${m}`,
        dateLabel: formatProjectionDate(m, referenceDate),
        isStressActive,
        openingSavings: Math.round(openingSavings),
        income: Math.round(income),
        reimbursement: Math.round(reimbursement),
        essentialExpenses: Math.round(essential),
        discretionaryExpenses: Math.round(discretionary),
        mandatoryEmis: Math.round(emis),
        unexpectedOutflow: Math.round(unexpectedOutflow),
        cashFlow: Math.round(cashFlow),
        endingSavings: Math.round(endingSavings),
        fundingShortfall: Math.round(fundingShortfall),
        emergencyCoverageMonths: coverage,
        health: classifyReserveHealth(
          endingSavings,
          fundingShortfall,
          coverage,
          emergencyTargetMonths
        ),
      });
    }

    return points;
  };

  const normalExtended = simulateSeries(false, extendedGoalMonths);
  const stressedExtended = simulateSeries(true, extendedGoalMonths);

  const normalPoints = normalExtended.slice(0, projectionMonths + 1);
  const stressedPoints = stressedExtended.slice(0, projectionMonths + 1);

  const startingSavings = stressedPoints[0].endingSavings;
  const stressEndIdx = Math.min(stressDuration, stressedPoints.length - 1);
  const remainingSavingsAtStressEnd = stressedPoints[stressEndIdx].endingSavings;
  const lowestSavings = Math.min(...stressedPoints.map((p) => p.endingSavings));
  const totalShortfall = stressedPoints.reduce((acc, p) => acc + p.fundingShortfall, 0);
  const firstShortfallMonth =
    stressedPoints.find((p) => p.fundingShortfall > 0)?.month ?? null;
  const depletionMonth =
    stressedPoints.find((p, idx) => idx > 0 && p.endingSavings <= 0)?.month ?? null;

  // Runway: how many months until savings hit 0 during stress (or if never hits 0, compute ratio)
  const financialRunwayMonths =
    depletionMonth !== null
      ? depletionMonth
      : (() => {
          const stressSample = stressedPoints[1];
          if (!stressSample || stressSample.cashFlow >= 0) return null; // Sustainable
          return Math.floor(
            startingSavings / Math.abs(stressSample.cashFlow)
          );
        })();

  // Recovery: first month AFTER stress ends where savings >= startingSavings
  const recoveryPt = stressedExtended.find(
    (p) => p.month > stressDuration && p.endingSavings >= startingSavings
  );
  const recoveryMonth =
    remainingSavingsAtStressEnd >= startingSavings
      ? stressDuration
      : recoveryPt
      ? recoveryPt.month
      : null;

  const monthsToRecoverAfterStress =
    recoveryMonth !== null ? Math.max(0, recoveryMonth - stressDuration) : null;

  // Goal Impact (sequential non-double-counting)
  const goals = computeStressGoalImpacts(
    snapshot,
    normalExtended,
    stressedExtended,
    referenceDate
  );

  const assumptions = [
    "Only liquid cash/bank savings are used to absorb cash flow shortfalls; investments and property are not liquidated automatically.",
    "If liquid savings reach ₹0, remaining unpaid obligations are reported separately as a funding shortfall rather than a negative cash balance.",
    "Insurance reimbursements and delayed freelance lump sums are credited only in their configured arrival month.",
    "Recovery begins in the first month after the stress period ends using your configured recovery income.",
  ];

  return {
    emergencyTargetMonths,
    startingSavings,
    remainingSavingsAtStressEnd,
    lowestSavings,
    totalShortfall,
    firstShortfallMonth,
    depletionMonth,
    financialRunwayMonths,
    recoveryMonth,
    monthsToRecoverAfterStress,
    stressDurationMonths: stressDuration,
    normalPoints,
    stressedPoints,
    goals,
    assumptions,
  };
}

function computeStressGoalImpacts(
  snapshot: StressSnapshot,
  normalPoints: StressMonthPoint[],
  stressedPoints: StressMonthPoint[],
  referenceDate: Date
): StressGoalImpact[] {
  const trackGoals = (points: StressMonthPoint[]) => {
    const states = snapshot.goals.map((g) => ({
      goal: g,
      saved: g.saved ?? 0,
      completedMonth: (g.saved ?? 0) >= g.amount ? 0 : (null as number | null),
    }));

    for (let m = 1; m < points.length; m++) {
      let available = Math.max(0, points[m].cashFlow);
      for (const gs of states) {
        if (gs.saved < gs.goal.amount && available > 0) {
          const alloc = Math.min(gs.goal.amount - gs.saved, available);
          gs.saved += alloc;
          available -= alloc;
          if (gs.saved >= gs.goal.amount && gs.completedMonth === null) {
            gs.completedMonth = m;
          }
        }
      }
    }
    return states;
  };

  const normalStates = trackGoals(normalPoints);
  const stressedStates = trackGoals(stressedPoints);

  return snapshot.goals.map((g, idx) => {
    const nm = normalStates[idx].completedMonth;
    const sm = stressedStates[idx].completedMonth;
    const delayMonths = nm !== null && sm !== null ? sm - nm : null;

    return {
      goalId: g.id,
      goalName: g.name,
      targetAmount: g.amount,
      normalCompletionMonth: nm,
      normalCompletionDate:
        nm === 0 ? "Achieved" : nm !== null ? formatProjectionDate(nm, referenceDate) : "Beyond 10 yrs",
      stressedCompletionMonth: sm,
      stressedCompletionDate:
        sm === 0 ? "Achieved" : sm !== null ? formatProjectionDate(sm, referenceDate) : "Beyond 10 yrs",
      delayMonths,
      temporarilyUnaffordable: stressedPoints.some(
        (p) => p.isStressActive && p.cashFlow < 0
      ),
    };
  });
}

export function getStressCategoryLabel(category: StressInput["category"]): string {
  switch (category) {
    case "job-loss":
      return "Job Loss";
    case "salary-reduction":
      return "Salary Reduction";
    case "medical-emergency":
      return "Medical Emergency";
    case "unexpected-expense":
      return "Unexpected Expense";
    case "rent-increase":
      return "Rent Increase";
    case "freelance-delay":
      return "Freelance Delay";
    case "custom-stress":
      return "Custom Stress";
  }
}

import { describe, expect, it } from "vitest";
import { runDeterministicCopilot } from "../copilot/orchestrator";
import { goalProgress, money, setDisplayCurrency, summarize } from "../finance";
import { createDefaultAssumptions, runFutureProjection } from "../future/engine";
import { analyzeGoalFeasibility } from "../goals/planning";
import { exportProfileToCSV, parseAndValidateImport } from "../settings/dataTransfer";
import {
  calculateEMI,
  dateToMonthOffset,
  extractBaselineSnapshot,
  simulateScenario,
} from "../simulation/engine";
import { extractStressSnapshot, runStressTest } from "../stress/engine";
import type { Profile } from "../types";

const auditProfile: Profile = {
  income: [
    { id: "inc-1", name: "Salary", category: "Salary", amount: 60000, frequency: "Monthly" },
  ],
  expenses: [
    { id: "exp-1", name: "Essential Living", category: "Housing", amount: 25000, frequency: "Monthly" },
    { id: "exp-2", name: "Discretionary", category: "Shopping", amount: 10000, frequency: "Monthly" },
  ],
  assets: [
    { id: "ast-1", name: "Bank Savings", category: "Bank savings", amount: 200000 },
  ],
  liabilities: [],
  goals: [
    {
      id: "goal-1",
      name: "Save ₹5,00,000",
      category: "Custom Goal",
      amount: 500000,
      saved: 200000,
      contribution: 25000,
      date: "2027-12-26",
    },
  ],
};

describe("Phase 5 — Core Financial Formulas & Edge Cases", () => {
  it("calculates surplus, zero savings, and deficit accurately", () => {
    const p1: Profile = {
      ...auditProfile,
      income: [{ id: "1", name: "Sal", category: "Salary", amount: 60000, frequency: "Monthly" }],
      expenses: [{ id: "2", name: "Exp", category: "Food", amount: 35000, frequency: "Monthly" }],
    };
    expect(summarize(p1).savings).toBe(25000);
    expect(summarize(p1).savingsRate).toBeCloseTo(41.6667, 2);

    const p2: Profile = {
      ...p1,
      income: [{ id: "1", name: "Sal", category: "Salary", amount: 50000, frequency: "Monthly" }],
      expenses: [{ id: "2", name: "Exp", category: "Food", amount: 50000, frequency: "Monthly" }],
    };
    expect(summarize(p2).savings).toBe(0);

    const p3: Profile = {
      ...p1,
      income: [{ id: "1", name: "Sal", category: "Salary", amount: 40000, frequency: "Monthly" }],
      expenses: [{ id: "2", name: "Exp", category: "Food", amount: 50000, frequency: "Monthly" }],
    };
    expect(summarize(p3).savings).toBe(-10000);
  });

  it("calculates net worth, zero income safety, goal progress, and 0% EMI", () => {
    const pNet: Profile = {
      income: [],
      expenses: [],
      assets: [{ id: "a", name: "Bank", category: "Bank savings", amount: 500000 }],
      liabilities: [{ id: "l", name: "Loan", category: "Personal loan", amount: 200000, emi: 0 }],
      goals: [{ id: "g", name: "Goal", category: "Custom", amount: 500000, saved: 200000 }],
    };
    const s = summarize(pNet);
    expect(s.netWorth).toBe(300000);
    expect(s.savingsRate).toBe(0);
    expect(Number.isNaN(s.savingsRate)).toBe(false);
    expect(goalProgress(pNet.goals[0])).toBe(40);
    expect(calculateEMI(100000, 0, 10)).toBe(10000);
  });

  it("handles empty profile, recurring vs one-time, and multiple sources", () => {
    const empty: Profile = { income: [], expenses: [], assets: [], liabilities: [], goals: [] };
    const sEmpty = summarize(empty);
    expect(sEmpty.netWorth).toBe(0);
    expect(sEmpty.monthlyIncome).toBe(0);
    expect(sEmpty.emergencyMonths).toBe(0);

    const mixed: Profile = {
      income: [
        { id: "i1", name: "Sal", category: "Salary", amount: 50000, frequency: "Monthly" },
        { id: "i2", name: "Bonus", category: "Other", amount: 120000, frequency: "Yearly" },
        { id: "i3", name: "Gift", category: "Other", amount: 10000, frequency: "One-time" },
      ],
      expenses: [
        { id: "e1", name: "Rent", category: "Housing", amount: 20000, frequency: "Monthly" },
        { id: "e2", name: "Fee", category: "Education", amount: 15000, frequency: "Quarterly" },
      ],
      assets: [{ id: "a1", name: "Cash", category: "Bank savings", amount: 150000 }],
      liabilities: [],
      goals: [],
    };
    const sMixed = summarize(mixed);
    expect(sMixed.monthlyIncome).toBe(60000); // 50k + 120k/12 + 0 (one-time)
    expect(sMixed.monthlyExpenses).toBe(25000); // 20k + 15k/3
    expect(sMixed.emergencyMonths).toBe(6); // 150k / 25k
  });
});

describe("Phase 6 — End-to-End Simulations A–F", () => {
  const snapshot = extractBaselineSnapshot(auditProfile, "Audit Profile");
  const stressSnapshot = extractStressSnapshot(auditProfile, "Audit Stress Profile");

  it("Simulation A: ₹1,20,000 Laptop (Upfront vs 12% 12m EMI)", () => {
    const upfront = simulateScenario(
      snapshot,
      {
        category: "major-purchase",
        preset: "Laptop",
        name: "Laptop Upfront",
        price: 120000,
        paymentMethod: "full",
        downPayment: 0,
        interestRate: 0,
        durationMonths: 12,
        purchaseDate: "",
      },
      12
    );

    // Month 0 cash drops from 2,00,000 to 80,000, then +25,000/mo -> 3,80,000 at M12
    expect(upfront.simulated[0].cashBalance).toBe(80000);
    expect(upfront.simulatedEnd.cashBalance).toBe(380000);
    expect(upfront.goals[0].baselineMonths).toBe(12);
    expect(upfront.goals[0].simulatedMonths).toBe(17);
    expect(upfront.goals[0].delayMonths).toBe(5);

    const emi = simulateScenario(
      snapshot,
      {
        category: "major-purchase",
        preset: "Laptop",
        name: "Laptop 12% EMI",
        price: 120000,
        paymentMethod: "emi",
        downPayment: 0,
        interestRate: 12,
        durationMonths: 12,
        purchaseDate: "",
      },
      12
    );

    const expectedEmi = calculateEMI(120000, 12, 12);
    expect(Math.round(expectedEmi)).toBe(10662);
    expect(emi.impact.newEmiAdded).toBe(10662);
    expect(emi.impact.totalInterestPaid).toBeGreaterThan(7900);
    expect(emi.impact.totalInterestPaid).toBeLessThan(8000);
    expect(emi.simulatedEnd.totalLiabilities).toBe(0); // Paid off after 12m
  });

  it("Simulation B: 3-Month Job Loss (₹25k essential + ₹5k discretionary)", () => {
    const res = runStressTest(
      stressSnapshot,
      {
        category: "job-loss",
        name: "3-Month Job Loss",
        currentIncome: 60000,
        incomeLossPercent: 100,
        durationMonths: 3,
        essentialExpenses: 25000,
        discretionaryExpenses: 5000,
        mandatoryObligations: 0,
        recoveryIncome: 60000,
      },
      3
    );

    expect(res.startingSavings).toBe(200000);
    expect(res.stressedPoints[1].endingSavings).toBe(170000);
    expect(res.stressedPoints[2].endingSavings).toBe(140000);
    expect(res.stressedPoints[3].endingSavings).toBe(110000);
    expect(res.remainingSavingsAtStressEnd).toBe(110000);
    expect(res.totalShortfall).toBe(0);
    expect(res.financialRunwayMonths).toBe(6); // floor(200000 / 30000)
    expect(res.monthsToRecoverAfterStress).toBe(3); // 110k + 3*30k = 200k at M6
  });

  it("Simulation C: 30% Income Reduction + 10% Expense Increase for 12m", () => {
    const res = simulateScenario(
      snapshot,
      {
        category: "custom",
        name: "30% Cut + 10% Exp",
        items: [
          {
            id: "c1",
            kind: "income",
            label: "Salary -30%",
            monthlyDelta: -18000,
            startMonthOffset: 0,
            endMonthOffset: 12,
          },
          {
            id: "c2",
            kind: "expense",
            label: "Expenses +10%",
            monthlyDelta: 3500,
            startMonthOffset: 0,
            endMonthOffset: 12,
          },
        ],
      },
      12
    );

    expect(res.simulated[1].income).toBe(42000);
    expect(res.simulated[1].expenses).toBe(38500);
    expect(res.simulated[1].monthlySavings).toBe(3500);
  });

  it("Simulation D: Increased Savings (+₹5,000/mo) Goal Timeline", () => {
    const baseGoal = analyzeGoalFeasibility(auditProfile.goals[0], 25000, 25000);
    const boostedGoal = analyzeGoalFeasibility(
      { ...auditProfile.goals[0], contribution: 30000 },
      30000,
      30000
    );
    expect(baseGoal.estimatedCompletionMonth).toBe(12); // 300k / 25k
    expect(boostedGoal.estimatedCompletionMonth).toBe(10); // 300k / 30k
  });

  it("Simulation E: Combined Stress Test (20% cut, +15% essential, ₹50k shock)", () => {
    const res = runStressTest(stressSnapshot, {
      category: "custom-stress",
      name: "Combined Shock",
      durationMonths: 3,
      salaryReductionPercent: 20,
      rentOrExpenseIncrease: 3750, // 15% of 25,000
      oneTimeUnexpectedExpense: 50000,
      oneTimeExpenseMonth: 1,
      essentialExpenses: 25000,
      discretionaryExpenses: 10000,
    });

    // Month 1: Income 48,000 - (28,750 + 10,000 + 50,000) = -40,750 -> 200k - 40,750 = 159,250
    expect(res.stressedPoints[1].income).toBe(48000);
    expect(res.stressedPoints[1].endingSavings).toBe(159250);
    expect(res.totalShortfall).toBe(0);
  });

  it("Simulation F: Five-Year Future Projection is deterministic", () => {
    const defaults = createDefaultAssumptions(snapshot);
    const run1 = runFutureProjection(snapshot, "expected", defaults.expected, 60);
    const run2 = runFutureProjection(snapshot, "expected", defaults.expected, 60);
    expect(run1.endPoint.netWorth).toBe(run2.endPoint.netWorth);
    expect(run1.endPoint.cashBalance).toBeGreaterThan(200000);
    expect(run1.goals[0].estimatedCompletionMonth).toBeLessThanOrEqual(12);
  });
});

describe("Phase 7 — AI Copilot Verification", () => {
  it("answers all 6 audit questions deterministically without mutating profile", () => {
    const beforeJson = JSON.stringify(auditProfile);
    let ctx = {};

    const q1 = runDeterministicCopilot("How much do I save every month?", auditProfile, false, ctx);
    expect(q1.message.content).toContain("25,000");
    ctx = q1.nextContext;

    const q2 = runDeterministicCopilot("Can I afford a ₹1,20,000 laptop?", auditProfile, false, ctx);
    expect(q2.message.blocks?.[0].metrics.some((m) => m.value.includes("80,000"))).toBe(true);
    ctx = q2.nextContext;

    const q3 = runDeterministicCopilot("Compare paying upfront versus taking a loan.", auditProfile, false, ctx);
    expect(q3.message.blocks?.[0].rows?.length).toBe(3);
    ctx = q3.nextContext;

    const q4 = runDeterministicCopilot("What happens if I lose my job for three months?", auditProfile, false, ctx);
    expect(q4.message.blocks?.[0].type).toBe("stress");
    ctx = q4.nextContext;

    const q5 = runDeterministicCopilot("How much will saving an extra ₹5,000 per month help me?", auditProfile, false, ctx);
    expect(q5.message.blocks?.[0].type).toBe("projection");
    ctx = q5.nextContext;

    const q6 = runDeterministicCopilot("What will my financial position look like in five years?", auditProfile, false, ctx);
    expect(q6.message.blocks?.[0].type).toBe("projection");

    expect(JSON.stringify(auditProfile)).toBe(beforeJson);
  });
});

describe("Phase 4 & Phase 5 — Data Sync, Settings Currency, & Edge Cases", () => {
  it("propagates profile additions consistently across all engines", () => {
    const updated: Profile = {
      ...auditProfile,
      income: [
        ...auditProfile.income,
        { id: "inc-2", name: "Freelance", category: "Freelance", amount: 15000, frequency: "Monthly" },
      ],
      liabilities: [
        { id: "lib-1", name: "Car Loan", category: "Vehicle loan", amount: 300000, emi: 8000 },
      ],
    };

    const sum = summarize(updated);
    const simSnap = extractBaselineSnapshot(updated);
    const stressSnap = extractStressSnapshot(updated);

    expect(sum.monthlyIncome).toBe(75000);
    expect(simSnap.monthlyIncome).toBe(75000);
    expect(stressSnap.monthlyIncome).toBe(75000);
    expect(sum.emis).toBe(8000);
    expect(simSnap.monthlyEmis).toBe(8000);
    expect(stressSnap.monthlyEmis).toBe(8000);
    expect(sum.netWorth).toBe(-100000); // 200k assets - 300k liabilities
  });

  it("changes currency display without altering underlying numerical values", () => {
    setDisplayCurrency("USD");
    expect(money(60000)).toContain("$");
    expect(summarize(auditProfile).monthlyIncome).toBe(60000);
    setDisplayCurrency("INR");
    expect(money(60000)).toContain("₹");
  });

  it("handles decimal amounts, very large values, invalid dates, and leap years", () => {
    expect(calculateEMI(123456.78, 8.75, 24)).toBeGreaterThan(5600);
    expect(calculateEMI(100000000, 9, 240)).toBeGreaterThan(890000);
    expect(dateToMonthOffset("not-a-date", new Date(2026, 11, 26))).toBe(0);
    expect(dateToMonthOffset("2028-02-29", new Date(2026, 11, 26))).toBe(14);
  });

  it("validates CSV/JSON export & import and flags duplicates", () => {
    const csv = exportProfileToCSV(auditProfile);
    const res = parseAndValidateImport("profile.csv", csv, auditProfile);
    expect(res.errors.length).toBe(0);
    expect(res.validRecords.length).toBe(5);
    expect(res.duplicateCount).toBe(5);

    const bad = parseAndValidateImport("bad.json", "{invalid json", auditProfile);
    expect(bad.errors.length).toBeGreaterThan(0);
  });
});


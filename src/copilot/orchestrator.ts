import { money } from "../finance";
import { analyzeGoalFeasibility } from "../goals/planning";
import { generateSmartRecommendations } from "../goals/recommendations";
import { getStoredSettings } from "../settings/useSettings";
import type { ProfileSnapshot, SimulationInput } from "../simulation/types";
import type { StressInput, StressSnapshot } from "../stress/types";
import type { Profile } from "../types";
import {
  calculate_loan_emi,
  compare_scenarios,
  generate_future_projection,
  get_financial_profile,
  get_financial_summary,
  get_goal_progress,
  run_stress_test,
  simulate_expense_change,
  simulate_income_change,
  simulate_purchase,
} from "./tools";
import type {
  CopilotActionProposal,
  CopilotConversationContext,
  CopilotMessage,
  CopilotStructuredBlock,
  CopilotToolName,
} from "./types";

/**
 * Parses Indian currency expressions like "₹1,20,000", "1.2 lakh", "1L", "15000", "8 lakhs".
 */
function extractAmount(text: string): number | null {
  const lakhMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:lakhs?|lacs?|l)\b/i);
  if (lakhMatch) return Math.round(Number(lakhMatch[1]) * 100000);

  const croreMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:crores?|cr)\b/i);
  if (croreMatch) return Math.round(Number(croreMatch[1]) * 10000000);

  const numMatch = text.match(/₹?\s*(\d[\d,]{2,})/);
  if (numMatch) {
    const cleaned = Number(numMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(cleaned) && cleaned > 0) return cleaned;
  }

  const kMatch = text.match(/(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) return Math.round(Number(kMatch[1]) * 1000);

  return null;
}

function extractMonths(text: string): number | null {
  const wordMap: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    twelve: 12,
  };
  const wordMatch = text.match(
    /\b(one|two|three|four|five|six|twelve)\s+months?\b/i
  );
  if (wordMatch) return wordMap[wordMatch[1].toLowerCase()];

  const yrWordMatch = text.match(/\b(one|two|three|five)\s+years?\b/i);
  if (yrWordMatch) return wordMap[yrWordMatch[1].toLowerCase()] * 12;

  const numMonth = text.match(/(\d+)\s*months?\b/i);
  if (numMonth) return Number(numMonth[1]);

  const numYear = text.match(/(\d+)\s*years?\b/i);
  if (numYear) return Number(numYear[1]) * 12;

  return null;
}

function extractPercent(text: string): number | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*%/);
  return m ? Number(m[1]) : null;
}

export interface OrchestratorOutput {
  message: CopilotMessage;
  nextContext: CopilotConversationContext;
}

/**
 * Deterministic orchestrator: identifies intent, extracts parameters, executes
 * Module 1–4 tools, and builds structured cards + actions.
 */
export function runDeterministicCopilot(
  userQuery: string,
  profile: Profile,
  useSampleDemo: boolean,
  context: CopilotConversationContext
): OrchestratorOutput {
  const q = userQuery.toLowerCase();
  const copilotPrefs = getStoredSettings().copilot;
  const perms = copilotPrefs.permissions;

  const permissionBlocked = (categoryLabel: string): OrchestratorOutput => ({
    message: {
      id: crypto.randomUUID(),
      role: "assistant",
      content: `Access to "${categoryLabel}" is currently disabled in Settings → AI Copilot Preferences. Re-enable that permission to run this analysis on your Financial Twin, or switch to Sample Demo mode.`,
      createdAt: new Date().toISOString(),
      isSample: false,
    },
    nextContext: context,
  });

  if (!useSampleDemo && !perms.financialProfile) {
    return permissionBlocked("Financial profile");
  }

  // Filter profile strictly by permissions so disabled categories cannot be reconstructed
  const filteredProfile: Profile = useSampleDemo
    ? profile
    : {
        income: perms.incomeAndExpenses ? profile.income : [],
        expenses: perms.incomeAndExpenses ? profile.expenses : [],
        assets: perms.assetsAndLiabilities ? profile.assets : [],
        liabilities: perms.assetsAndLiabilities ? profile.liabilities : [],
        goals: perms.financialGoals ? profile.goals : [],
      };

  const { snapshot, stressSnapshot, categories } = get_financial_profile(
    filteredProfile,
    useSampleDemo
  );
  const summary = get_financial_summary(snapshot);
  const nextContext: CopilotConversationContext = { ...context };
  const toolsUsed: CopilotToolName[] = ["get_financial_profile", "get_financial_summary"];
  const blocks: CopilotStructuredBlock[] = [];
  const actions: CopilotActionProposal[] = [];
  let content = "";
  let followUps: string[] = [];

  // 1. Stress Test Intent (Job loss, emergency, freelance delay)
  if (
    q.includes("job") ||
    q.includes("lose") ||
    q.includes("unemploy") ||
    q.includes("without income") ||
    q.includes("survive") ||
    q.includes("emergency") ||
    q.includes("medical") ||
    q.includes("delay") ||
    q.includes("freelance")
  ) {
    if (!useSampleDemo && !perms.stressTestHistory) {
      return permissionBlocked("Stress-test history");
    }
    toolsUsed.push("run_stress_test");
    const months = extractMonths(q) ?? 3;
    const amount = extractAmount(q) ?? 100000;
    const afterBuying =
      (q.includes("after") || q.includes("buying") || q.includes("with it")) &&
      context.lastSimulationInput
        ? context.lastSimulationInput
        : null;

    let stressInput: StressInput;
    if (q.includes("emergency") || q.includes("medical")) {
      stressInput = {
        category: "medical-emergency",
        name: `${money(amount)} Emergency`,
        amount,
        paymentMonth: 1,
        isRecurring: false,
        recurringMonths: 1,
        insuranceReimbursement: 0,
        reimbursementMonth: 3,
      };
    } else if (q.includes("freelance") || q.includes("delay")) {
      stressInput = {
        category: "freelance-delay",
        name: `${months}-Month Freelance Delay`,
        expectedFreelanceIncome: Math.round(stressSnapshot.monthlyIncome * 0.5),
        delayedAmountPerMonth: Math.round(stressSnapshot.monthlyIncome * 0.5),
        delayDurationMonths: months,
        otherIncome: Math.round(stressSnapshot.monthlyIncome * 0.5),
        essentialExpenses: stressSnapshot.essentialExpenses,
        mandatoryObligations: stressSnapshot.monthlyEmis,
        recoverDelayedLumpSum: true,
      };
    } else {
      stressInput = {
        category: "job-loss",
        name: `${months}-Month Job Loss`,
        currentIncome: stressSnapshot.monthlyIncome,
        incomeLossPercent: 100,
        durationMonths: months,
        essentialExpenses: stressSnapshot.essentialExpenses,
        discretionaryExpenses: stressSnapshot.discretionaryExpenses,
        mandatoryObligations: stressSnapshot.monthlyEmis,
        recoveryIncome: stressSnapshot.monthlyIncome,
      };
    }

    const res = run_stress_test(stressSnapshot, stressInput, afterBuying);
    const runwayText =
      res.financialRunwayMonths === null
        ? "Sustainable"
        : `${res.financialRunwayMonths} months`;

    content = afterBuying
      ? `I ran a combined stress test for "${stressInput.name}" right after your simulated purchase (${context.lastPurchaseName ?? "purchase"}). Starting from ${money(res.startingSavings)} liquid savings, your remaining savings after ${res.stressDurationMonths} month(s) would be ${money(res.remainingSavingsAtStressEnd)}${res.totalShortfall > 0 ? `, with an unfunded shortfall of ${money(res.totalShortfall)}` : ""}.`
      : `Under "${stressInput.name}", your liquid savings of ${money(res.startingSavings)} would drop to ${money(res.remainingSavingsAtStressEnd)} at the end of the stress period${res.totalShortfall > 0 ? ` with a funding shortfall of ${money(res.totalShortfall)}` : ""}. Your estimated financial runway is ${runwayText}.`;

    blocks.push({
      type: "stress",
      title: afterBuying
        ? `Combined Stress Test: ${stressInput.name} + ${context.lastPurchaseName ?? "Purchase"}`
        : `Stress Analysis: ${stressInput.name}`,
      dataTag: "Hypothetical Scenario",
      metrics: [
        { label: "Starting savings", value: money(res.startingSavings) },
        {
          label: "After stress",
          value: money(res.remainingSavingsAtStressEnd),
          tone: res.remainingSavingsAtStressEnd > 0 ? "warning" : "negative",
        },
        { label: "Financial runway", value: runwayText },
        {
          label: "Recovery time",
          value:
            res.monthsToRecoverAfterStress !== null
              ? `${res.monthsToRecoverAfterStress} mo post-stress`
              : "10+ yrs",
        },
      ],
      chart: {
        primaryName: "Stressed Savings",
        secondaryName: "Normal Savings",
        points: res.stressedPoints.slice(0, 13).map((p, i) => ({
          label: p.label,
          primary: p.endingSavings,
          secondary: res.normalPoints[i]?.endingSavings ?? p.endingSavings,
        })),
      },
      assumptions: res.assumptions.slice(0, 2),
    });

    actions.push(
      {
        id: crypto.randomUUID(),
        label: "Save to Stress Testing",
        kind: "save-stress",
        stressToSave: { name: stressInput.name, input: stressInput, snapshot: stressSnapshot },
      },
      {
        id: crypto.randomUUID(),
        label: "Open Stress Testing",
        kind: "navigate",
        targetPage: "Stress Testing",
      }
    );

    followUps = [
      "What if I cut discretionary spending during that time?",
      "How does this affect my financial goals?",
    ];

    return {
      message: {
        id: crypto.randomUUID(),
        role: "assistant",
        content,
        createdAt: new Date().toISOString(),
        isSample: useSampleDemo,
        toolsUsed,
        blocks,
        actions,
        followUpSuggestions: followUps,
      },
      nextContext,
    };
  }

  // 2. Purchase Affordability Analysis / Compare Upfront vs Loan / EMI / Wait 6 Months
  if (
    q.includes("afford") ||
    q.includes("laptop") ||
    q.includes("car") ||
    q.includes("phone") ||
    q.includes("buy") ||
    q.includes("purchase") ||
    q.includes("compare both") ||
    q.includes("upfront") ||
    q.includes("loan") ||
    (q.includes("compare") && Boolean(context.lastPurchaseAmount)) ||
    q.includes("installment") ||
    q.includes("emi") ||
    q.includes("wait")
  ) {
    if (!useSampleDemo && !perms.savedSimulations) {
      return permissionBlocked("Saved simulations");
    }
    const detectedAmount = extractAmount(q);
    const amount = detectedAmount ?? context.lastPurchaseAmount ?? 120000;
    const itemName = q.includes("car")
      ? "Car"
      : q.includes("phone")
      ? "Phone"
      : q.includes("laptop")
      ? "Laptop"
      : context.lastPurchaseName ?? "Major Purchase";

    nextContext.lastPurchaseAmount = amount;
    nextContext.lastPurchaseName = itemName;

    toolsUsed.push("simulate_purchase", "calculate_loan_emi", "compare_scenarios");

    const upfrontSim = simulate_purchase(snapshot, {
      name: `${itemName} (Upfront)`,
      amount,
      paymentMethod: "full",
    });
    const emiSim = simulate_purchase(snapshot, {
      name: `${itemName} (12m EMI)`,
      amount,
      paymentMethod: "emi",
      downPayment: Math.round(amount * 0.2),
      interestRate: 14,
      durationMonths: 12,
    });
    const delayedSim = simulate_purchase(snapshot, {
      name: `${itemName} (Delayed 6m)`,
      amount,
      paymentMethod: "full",
      delayMonths: 6,
    });

    const isCompare =
      q.includes("compare") || q.includes("emi") || q.includes("installment") || q.includes("wait");
    const primarySim = q.includes("wait")
      ? delayedSim
      : q.includes("emi") || q.includes("installment")
      ? emiSim
      : upfrontSim;

    nextContext.lastSimulationInput = primarySim.input;

    const emiCalc = calculate_loan_emi(Math.round(amount * 0.8), 14, 12);
    const postUpfrontSavings = snapshot.liquidSavings - amount;
    const goalDelay = upfrontSim.result.goals[0]?.delayMonths;

    content = isCompare
      ? `Here is the side-by-side comparison for your ${money(amount)} ${itemName} using your current profile (${money(snapshot.liquidSavings)} savings, ${money(summary.monthlySavings)}/mo savings). Paying upfront leaves ${money(postUpfrontSavings)} immediately, while a 12-month EMI (20% down, 14% p.a.) adds ${money(emiCalc.emi)}/month and ${money(emiCalc.totalInterest)} in interest.`
      : `Whether a ${money(amount)} ${itemName} fits comfortably depends on your cash buffer: paying upfront reduces your liquid savings from ${money(snapshot.liquidSavings)} to ${money(postUpfrontSavings)} (${upfrontSim.result.impact.emergencyMonthsSimulated.toFixed(1)} months of emergency cover at 12m). Financing on a 12-month EMI keeps more cash upfront (${money(snapshot.liquidSavings - Math.round(amount * 0.2))}) but adds ${money(emiCalc.emi)}/month.`;

    blocks.push({
      type: "comparison",
      title: `${itemName} (${money(amount)}): Upfront vs EMI vs Delayed 6m`,
      dataTag: "Hypothetical Scenario",
      metrics: [
        { label: "Current savings", value: money(snapshot.liquidSavings) },
        {
          label: "After upfront",
          value: money(postUpfrontSavings),
          tone: postUpfrontSavings >= 0 ? "neutral" : "negative",
        },
        { label: "Est. 12m EMI", value: `${money(emiCalc.emi)}/mo`, tone: "warning" },
        {
          label: "Primary goal impact",
          value: goalDelay ? `+${goalDelay} mo delay` : "Minimal",
        },
      ],
      rowHeaders: ["Option", "Monthly Impact", "Savings at 12m", "Emergency Cover"],
      rows: [
        {
          label: "Pay upfront today",
          col1: "₹0 EMI",
          col2: money(upfrontSim.result.simulatedEnd.cashBalance),
          col3: `${upfrontSim.result.impact.emergencyMonthsSimulated.toFixed(1)} mo`,
        },
        {
          label: "12m EMI (20% down)",
          col1: `-${money(emiCalc.emi)}/mo`,
          col2: money(emiSim.result.simulatedEnd.cashBalance),
          col3: `${emiSim.result.impact.emergencyMonthsSimulated.toFixed(1)} mo`,
        },
        {
          label: "Delay 6 months",
          col1: "Preserves buffer now",
          col2: money(delayedSim.result.simulatedEnd.cashBalance),
          col3: `${delayedSim.result.impact.emergencyMonthsSimulated.toFixed(1)} mo`,
        },
      ],
      assumptions: [
        "EMI option assumes 20% down payment, 14% p.a. reducing balance, 12-month tenure.",
        "Upfront purchase is deducted from liquid savings without liquidating investments.",
      ],
    });

    actions.push(
      {
        id: crypto.randomUUID(),
        label: `Save "${primarySim.input.category === "major-purchase" ? primarySim.input.name : itemName}" to Simulation Lab`,
        kind: "save-simulation",
        simulationToSave: {
          name: `${itemName} (${money(amount)})`,
          input: primarySim.input,
          snapshot,
        },
      },
      {
        id: crypto.randomUUID(),
        label: "Open Simulation Lab",
        kind: "navigate",
        targetPage: "Simulation Lab",
      }
    );

    followUps = [
      "Compare both",
      "What if I wait 6 months?",
      "What if I lose my job for three months after buying it?",
    ];

    return {
      message: {
        id: crypto.randomUUID(),
        role: "assistant",
        content,
        createdAt: new Date().toISOString(),
        isSample: useSampleDemo,
        toolsUsed,
        blocks,
        actions,
        followUpSuggestions: followUps,
      },
      nextContext,
    };
  }

  // 3. Income / Rent / Expense / Investment / Extra Savings Change
  if (
    q.includes("salary") ||
    q.includes("income") ||
    q.includes("rent") ||
    q.includes("invest") ||
    (q.includes("saving") && (q.includes("extra") || q.includes("more") || q.includes("increase")))
  ) {
    if (!useSampleDemo && !perms.incomeAndExpenses && (q.includes("salary") || q.includes("income") || q.includes("rent"))) {
      return permissionBlocked("Income and expenses");
    }
    if (!useSampleDemo && !perms.futureProjections && (q.includes("invest") || q.includes("saving"))) {
      return permissionBlocked("Future projections");
    }
    const amount = extractAmount(q);
    const pct = extractPercent(q);

    if (q.includes("rent") || q.includes("house")) {
      toolsUsed.push("simulate_expense_change");
      const delta = amount ?? 5000;
      const newExpense = snapshot.monthlyExpenses + delta;
      const sim = simulate_expense_change(snapshot, {
        description: `Monthly expense +${money(delta)}`,
        newExpense,
      });
      nextContext.lastSimulationInput = sim.input;

      content = `Adding ${money(delta)}/month to your expenses changes your monthly savings from ${money(summary.monthlySavings)} to ${money(sim.result.simulatedEnd.monthlySavings)}. Over 1 year, your projected cash savings would be ${money(sim.result.simulatedEnd.cashBalance)} compared to ${money(sim.result.baselineEnd.cashBalance)} in your baseline.`;

      blocks.push({
        type: "simulation",
        title: `Expense Change (+${money(delta)}/mo)`,
        dataTag: "Hypothetical Scenario",
        metrics: [
          { label: "Baseline savings/mo", value: money(summary.monthlySavings) },
          {
            label: "Simulated savings/mo",
            value: money(sim.result.simulatedEnd.monthlySavings),
            tone: sim.result.simulatedEnd.monthlySavings >= 0 ? "warning" : "negative",
          },
          { label: "1-yr baseline cash", value: money(sim.result.baselineEnd.cashBalance) },
          { label: "1-yr simulated cash", value: money(sim.result.simulatedEnd.cashBalance) },
        ],
      });

      actions.push({
        id: crypto.randomUUID(),
        label: "Save to Simulation Lab",
        kind: "save-simulation",
        simulationToSave: {
          name: `Expense +${money(delta)}/mo`,
          input: sim.input,
          snapshot,
        },
      });
    } else if (q.includes("invest") || q.includes("saving")) {
      toolsUsed.push("generate_future_projection");
      const extraInv = amount ?? 3000;
      const projBase = generate_future_projection(snapshot, 60, 0);
      const projBoost = generate_future_projection(snapshot, 60, extraInv);

      content = `Increasing your monthly investments by ${money(extraInv)} (at an illustrative 10% p.a. return in the Expected scenario) grows your 5-year investment value from ${money(projBase.expected.endPoint.investmentBalance)} to ${money(projBoost.expected.endPoint.investmentBalance)}, lifting projected 5-year net worth to ${money(projBoost.expected.endPoint.netWorth)}.`;

      blocks.push({
        type: "projection",
        title: `5-Year Impact of +${money(extraInv)}/mo Investment`,
        dataTag: "Hypothetical Scenario",
        metrics: [
          { label: "Baseline 5y investments", value: money(projBase.expected.endPoint.investmentBalance) },
          { label: "Boosted 5y investments", value: money(projBoost.expected.endPoint.investmentBalance), tone: "positive" },
          { label: "Baseline 5y net worth", value: money(projBase.expected.endPoint.netWorth) },
          { label: "Boosted 5y net worth", value: money(projBoost.expected.endPoint.netWorth), tone: "positive" },
        ],
        chart: {
          primaryName: "Boosted Net Worth",
          secondaryName: "Baseline Net Worth",
          points: projBoost.expected.points
            .filter((_, i) => i % 6 === 0)
            .map((p, idx) => ({
              label: p.label,
              primary: p.netWorth,
              secondary: projBase.expected.points[idx * 6]?.netWorth ?? p.netWorth,
            })),
        },
      });

      actions.push({
        id: crypto.randomUUID(),
        label: "Open Future Vision",
        kind: "navigate",
        targetPage: "Future Vision",
      });
    } else {
      toolsUsed.push("simulate_income_change");
      const delta = pct
        ? Math.round(snapshot.monthlyIncome * (pct / 100))
        : amount ?? 15000;
      const newIncome = snapshot.monthlyIncome + delta;
      const sim = simulate_income_change(snapshot, {
        description: `Income +${money(delta)}/mo`,
        newIncome,
      });
      nextContext.lastSimulationInput = sim.input;

      content = `With a ${money(delta)}/month income increase (new income: ${money(newIncome)}/mo), your monthly savings rise from ${money(summary.monthlySavings)} to ${money(sim.result.simulatedEnd.monthlySavings)}. Over 1 year, you accumulate ${money(sim.result.impact.savingsDeltaAtHorizon)} more in cash savings.`;

      blocks.push({
        type: "simulation",
        title: `Income Increase (+${money(delta)}/mo)`,
        dataTag: "Hypothetical Scenario",
        metrics: [
          { label: "Current income", value: money(snapshot.monthlyIncome) },
          { label: "New income", value: money(newIncome), tone: "positive" },
          { label: "New monthly savings", value: money(sim.result.simulatedEnd.monthlySavings), tone: "positive" },
          { label: "1-yr extra savings", value: `+${money(sim.result.impact.savingsDeltaAtHorizon)}`, tone: "positive" },
        ],
      });

      actions.push({
        id: crypto.randomUUID(),
        label: "Save to Simulation Lab",
        kind: "save-simulation",
        simulationToSave: {
          name: `Income +${money(delta)}/mo`,
          input: sim.input,
          snapshot,
        },
      });
    }

    return {
      message: {
        id: crypto.randomUUID(),
        role: "assistant",
        content,
        createdAt: new Date().toISOString(),
        isSample: useSampleDemo,
        toolsUsed,
        blocks,
        actions,
        followUpSuggestions: [
          "What could my net worth be in five years?",
          "When will I reach my savings goal?",
        ],
      },
      nextContext,
    };
  }

  // 3.5 Goal Prioritization & Smart Recommendations (Module 6 integration)
  if (
    q.includes("prioritize") ||
    q.includes("next financial goal") ||
    q.includes("all my goals") ||
    q.includes("recommend") ||
    q.includes("emergency fund faster")
  ) {
    if (!useSampleDemo && !perms.financialGoals) {
      return permissionBlocked("Financial goals");
    }
    toolsUsed.push("get_goal_progress");
    const surplus = Math.max(0, summary.monthlySavings);
    const totalAlloc = snapshot.goals.reduce((acc, g) => acc + (g.contribution ?? 0), 0);
    const analyses = snapshot.goals.map((g) =>
      analyzeGoalFeasibility(g, surplus, totalAlloc)
    );
    const recs = generateSmartRecommendations(stressSnapshot, analyses, totalAlloc);
    const topRec = recs[0];

    content =
      analyses.length === 0
        ? `You currently have ${money(surplus)}/month in available savings surplus and no active goals. ${topRec ? topRec.title + ": " + topRec.explanation : ""}`
        : `You have ${analyses.length} tracked goal(s) with ${money(surplus)}/month available surplus (${money(totalAlloc)}/month allocated). ${topRec ? `Top recommendation: ${topRec.title} — ${topRec.explanation}` : "All tracked goals are on track."}`;

    blocks.push({
      type: "summary",
      title: "Goal Feasibility & Smart Recommendations",
      dataTag: "Calculated Result",
      metrics: [
        { label: "Available surplus", value: `${money(surplus)}/mo` },
        { label: "Allocated to goals", value: `${money(totalAlloc)}/mo` },
        {
          label: "Goals on track",
          value: `${analyses.filter((a) => a.feasibility === "On Track").length} / ${analyses.length}`,
          tone: "positive",
        },
        { label: "Recommendations", value: String(recs.length) },
      ],
      rows: analyses.map((a) => ({
        label: a.goalName,
        col1: a.feasibility,
        col2: `${money(a.requiredMonthlyContribution)}/mo req`,
        col3: a.estimatedCompletionDate,
      })),
      rowHeaders: ["Goal", "Feasibility", "Required / mo", "Est. Completion"],
    });

    actions.push({
      id: crypto.randomUUID(),
      label: "Open Financial Goals & Recommendations",
      kind: "navigate",
      targetPage: "Financial Goals",
    });

    return {
      message: {
        id: crypto.randomUUID(),
        role: "assistant",
        content,
        createdAt: new Date().toISOString(),
        isSample: useSampleDemo,
        toolsUsed,
        blocks,
        actions,
        followUpSuggestions: [
          "What could my net worth be in five years?",
          "How can I increase my monthly savings?",
        ],
      },
      nextContext,
    };
  }

  // 4. Future Vision / Net Worth in X years / Goals
  if (
    q.includes("five years") ||
    q.includes("5 years") ||
    q.includes("future") ||
    q.includes("goal") ||
    q.includes("longest") ||
    q.includes("net worth") ||
    q.includes("reach")
  ) {
    if (!useSampleDemo && !perms.futureProjections) {
      return permissionBlocked("Future projections");
    }
    const horizonMonths = extractMonths(q) ?? 60;
    const validHorizon = horizonMonths <= 6 ? 6 : horizonMonths <= 12 ? 12 : horizonMonths <= 36 ? 36 : 60;
    toolsUsed.push("generate_future_projection", "get_goal_progress");

    const proj = generate_future_projection(snapshot, validHorizon);
    const goalData = get_goal_progress(snapshot);

    content = `Today your net worth is ${money(summary.netWorth)}. Over ${validHorizon / 12 >= 1 ? `${validHorizon / 12} year(s)` : `${validHorizon} months`}, your projected net worth ranges from ${money(proj.conservative.endPoint.netWorth)} (Conservative) to ${money(proj.expected.endPoint.netWorth)} (Expected) and ${money(proj.optimistic.endPoint.netWorth)} (Optimistic).`;

    if (goalData.goals.length > 0) {
      const longest = [...goalData.goals].sort(
        (a, b) => (b.estimatedCompletionMonth ?? 999) - (a.estimatedCompletionMonth ?? 999)
      )[0];
      content += ` Among your tracked goals, "${longest.name}" has an estimated completion of ${longest.estimatedCompletionDate}.`;
    }

    blocks.push({
      type: "projection",
      title: `Future Vision (${validHorizon} Months) — 3 Scenarios`,
      dataTag: "Hypothetical Scenario",
      metrics: [
        { label: "Current net worth", value: money(summary.netWorth) },
        { label: "Conservative", value: money(proj.conservative.endPoint.netWorth), tone: "warning" },
        { label: "Expected", value: money(proj.expected.endPoint.netWorth), tone: "positive" },
        { label: "Optimistic", value: money(proj.optimistic.endPoint.netWorth), tone: "positive" },
      ],
      chart: {
        primaryName: "Expected Net Worth",
        secondaryName: "Conservative Net Worth",
        points: proj.expected.points
          .filter((_, i) => i % Math.max(1, Math.floor(validHorizon / 10)) === 0)
          .map((p) => ({
            label: p.label,
            primary: p.netWorth,
            secondary:
              proj.conservative.points.find((cp) => cp.month === p.month)?.netWorth ??
              p.netWorth,
          })),
      },
      assumptions: [
        "Conservative: 3% income growth, 7% expense growth, 6% investment return.",
        "Expected: 7% income growth, 5% expense growth, 10% investment return.",
      ],
    });

    actions.push(
      {
        id: crypto.randomUUID(),
        label: "Open Future Vision",
        kind: "navigate",
        targetPage: "Future Vision",
      },
      {
        id: crypto.randomUUID(),
        label: "View Financial Goals",
        kind: "navigate",
        targetPage: "Financial Goals",
      }
    );

    return {
      message: {
        id: crypto.randomUUID(),
        role: "assistant",
        content,
        createdAt: new Date().toISOString(),
        isSample: useSampleDemo,
        toolsUsed,
        blocks,
        actions,
        followUpSuggestions: [
          "What if I increase my monthly investments by ₹5,000?",
          "How can I increase my monthly savings?",
        ],
      },
      nextContext,
    };
  }

  // 5. Default / Financial Summary & Optimization
  if (!useSampleDemo && !perms.incomeAndExpenses && !perms.assetsAndLiabilities) {
    return permissionBlocked("Income and expenses / Assets and liabilities");
  }
  const topExpense = categories[0];
  content = `Here is a snapshot from your Financial Twin: you earn ${money(summary.monthlyIncome)}/month, spend ${money(summary.monthlyExpenses)}/month (${summary.expenseRatio.toFixed(0)}% of income), pay ${money(summary.monthlyEmis)} in EMIs, and save ${money(summary.monthlySavings)}/month (${summary.savingsRate.toFixed(1)}% savings rate).${topExpense ? ` Your largest expense category is ${topExpense.name} at ${money(topExpense.value)}/month.` : ""}`;

  blocks.push({
    type: "summary",
    title: "Current Financial Twin Summary",
    dataTag: "Actual Profile Data",
    metrics: [
      { label: "Net worth", value: money(summary.netWorth) },
      { label: "Liquid savings", value: money(summary.liquidSavings) },
      {
        label: "Monthly savings",
        value: money(summary.monthlySavings),
        tone: summary.monthlySavings >= 0 ? "positive" : "negative",
      },
      { label: "Emergency cover", value: `${summary.emergencyMonths.toFixed(1)} mo` },
    ],
  });

  actions.push({
    id: crypto.randomUUID(),
    label: "Open Overview",
    kind: "navigate",
    targetPage: "Overview",
  });

  return {
    message: {
      id: crypto.randomUUID(),
      role: "assistant",
      content,
      createdAt: new Date().toISOString(),
      isSample: useSampleDemo,
      toolsUsed,
      blocks,
      actions,
      followUpSuggestions: [
        "Can I afford a ₹1,20,000 laptop?",
        "What if I lose my job for three months?",
        "What could my net worth be in five years?",
      ],
    },
    nextContext,
  };
}

/**
 * Optional Live Gemini AI Mode (BYOK - runtime sessionStorage key only, never hardcoded).
 * Uses deterministic tool output as the source of truth and asks Gemini to explain it clearly.
 */
export async function enhanceWithGeminiIfKeyPresent(
  apiKey: string,
  userQuery: string,
  deterministicOutput: OrchestratorOutput,
  timeoutMs = 12000
): Promise<OrchestratorOutput> {
  if (!apiKey.trim()) return deterministicOutput;

  const copilotPrefs = getStoredSettings().copilot;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const fallbackWithNotice = (reason: string): OrchestratorOutput => ({
    ...deterministicOutput,
    message: {
      ...deterministicOutput.message,
      content: `${deterministicOutput.message.content}\n\n(Live Gemini AI unavailable: ${reason} — showing deterministic local calculation.)`,
    },
  });

  try {
    const toolContext = JSON.stringify({
      toolsUsed: deterministicOutput.message.toolsUsed,
      structuredResults: deterministicOutput.message.blocks?.map((b) => ({
        title: b.title,
        dataTag: b.dataTag,
        metrics: b.metrics,
        rows: b.rows,
        assumptions: b.assumptions,
      })),
    });

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey.trim()
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `You are MoneyTwin AI Financial Copilot.
Response style: ${copilotPrefs.responseStyle}.
Explanation style: ${copilotPrefs.explanationStyle}.
CRITICAL RULES:
- Use ONLY the exact numbers from the deterministic tool results below. Never invent or recalculate numbers.
- State that projections are estimates, not financial advice.
- Never ask for banking passwords, PINs, or OTPs.

User Question: "${userQuery}"
Deterministic Engine Results: ${toolContext}`,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      return fallbackWithNotice(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof aiText === "string" && aiText.trim()) {
      return {
        ...deterministicOutput,
        message: {
          ...deterministicOutput.message,
          content: aiText.trim(),
        },
      };
    }
    return fallbackWithNotice("malformed AI response");
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return fallbackWithNotice("request timed out");
    }
    return fallbackWithNotice("network error");
  } finally {
    clearTimeout(timer);
  }
}

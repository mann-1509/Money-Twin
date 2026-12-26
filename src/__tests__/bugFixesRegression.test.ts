// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  enhanceWithGeminiIfKeyPresent,
  runDeterministicCopilot,
} from "../copilot/orchestrator";
import { summarize } from "../finance";
import { useFutureVision } from "../future/useFutureVision";
import { generateSmartRecommendations } from "../goals/recommendations";
import { sampleProfile } from "../schema";
import { parseAndValidateImport, exportProfileToCSV } from "../settings/dataTransfer";
import { defaultSettings } from "../settings/useSettings";
import { extractBaselineSnapshot } from "../simulation/engine";
import { useSimulations } from "../simulation/useSimulations";
import { extractStressSnapshot, runStressTest } from "../stress/engine";
import { useStressScenarios } from "../stress/useStressScenarios";
import type { Profile } from "../types";
import { emptyProfile, parseAndNormalizeProfile, useProfile } from "../useProfile";

const baseProfile: Profile = {
  income: [{ id: "i1", name: "Salary", category: "Salary", amount: 60000, frequency: "Monthly" }],
  expenses: [
    { id: "e1", name: "Rent", category: "Housing", amount: 20000, frequency: "Monthly" },
    { id: "e2", name: "Food", category: "Food", amount: 5000, frequency: "Monthly" },
    { id: "e3", name: "Shopping", category: "Shopping", amount: 10000, frequency: "Monthly" },
  ],
  assets: [{ id: "a1", name: "Bank", category: "Bank savings", amount: 200000 }],
  liabilities: [{ id: "l1", name: "Loan", category: "Personal loan", amount: 100000, emi: 5000 }],
  goals: [{ id: "g1", name: "Car", category: "Vehicle", amount: 500000, saved: 100000, contribution: 10000, date: "2028-12-31" }],
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("BUG-01 — Scenario Editing Without Duplicates", () => {
  it("updates existing simulation in place without creating duplicates", () => {
    const snap = extractBaselineSnapshot(baseProfile);
    const { result } = renderHook(() => useSimulations());

    let savedId = "";
    let createdAt = "";
    act(() => {
      const created = result.current.saveScenario(
        "Laptop Purchase",
        {
          category: "major-purchase",
          preset: "Laptop",
          name: "Laptop",
          price: 100000,
          paymentMethod: "full",
          downPayment: 0,
          interestRate: 0,
          durationMonths: 12,
          purchaseDate: "2026-12-26",
        },
        snap
      );
      savedId = created.id;
      createdAt = created.createdAt;
    });

    expect(result.current.scenarios.length).toBe(1);

    act(() => {
      const updated = result.current.saveScenario(
        "Laptop Purchase Updated",
        {
          category: "major-purchase",
          preset: "Laptop",
          name: "Laptop",
          price: 120000,
          paymentMethod: "full",
          downPayment: 0,
          interestRate: 0,
          durationMonths: 12,
          purchaseDate: "2026-12-26",
        },
        snap,
        savedId
      );
      expect(updated.id).toBe(savedId);
      expect(updated.createdAt).toBe(createdAt);
      expect(updated.name).toBe("Laptop Purchase Updated");
    });

    expect(result.current.scenarios.length).toBe(1);
    const stored = JSON.parse(localStorage.getItem("moneytwin-simulations") ?? "[]");
    expect(stored.length).toBe(1);
    expect(stored[0].name).toBe("Laptop Purchase Updated");

    // Nonexistent ID creates a new record safely
    act(() => {
      result.current.saveScenario(
        "Fallback New",
        {
          category: "major-purchase",
          preset: "Phone",
          name: "Phone",
          price: 50000,
          paymentMethod: "full",
          downPayment: 0,
          interestRate: 0,
          durationMonths: 12,
          purchaseDate: "2026-12-26",
        },
        snap,
        "non-existent-id"
      );
    });
    expect(result.current.scenarios.length).toBe(2);
  });

  it("updates existing stress test in place without creating duplicates", () => {
    const snap = extractStressSnapshot(baseProfile);
    const { result } = renderHook(() => useStressScenarios());

    let id = "";
    act(() => {
      const created = result.current.saveScenario(
        "3m Job Loss",
        {
          category: "job-loss",
          name: "3m Job Loss",
          currentIncome: 60000,
          incomeLossPercent: 100,
          durationMonths: 3,
          essentialExpenses: 25000,
          discretionaryExpenses: 10000,
          mandatoryObligations: 5000,
          recoveryIncome: 60000,
        },
        snap
      );
      id = created.id;
    });

    act(() => {
      const updated = result.current.saveScenario(
        "6m Job Loss",
        {
          category: "job-loss",
          name: "6m Job Loss",
          currentIncome: 60000,
          incomeLossPercent: 100,
          durationMonths: 6,
          essentialExpenses: 25000,
          discretionaryExpenses: 10000,
          mandatoryObligations: 5000,
          recoveryIncome: 60000,
        },
        snap,
        id
      );
      expect(updated.id).toBe(id);
    });

    expect(result.current.scenarios.length).toBe(1);
    expect(result.current.scenarios[0].name).toBe("6m Job Loss");
  });
});

describe("BUG-02 — Profile Validation & Safe Calculation Fallbacks", () => {
  it("handles empty storage, malformed JSON, empty object, missing arrays, null, and invalid numbers", () => {
    expect(parseAndNormalizeProfile(null)).toEqual(sampleProfile);
    expect(parseAndNormalizeProfile("{bad json")).toEqual(sampleProfile);
    expect(parseAndNormalizeProfile("null")).toEqual(sampleProfile);
    expect(parseAndNormalizeProfile("[]")).toEqual(sampleProfile);

    const partial = parseAndNormalizeProfile(
      JSON.stringify({
        income: [
          { id: "1", name: "Valid Salary", category: "Salary", amount: 50000 },
          { id: "2", name: "Bad NaN", category: "Salary", amount: "not-a-num" },
          { id: "3", name: "Negative", category: "Salary", amount: -100 },
        ],
        // expenses, assets, liabilities, goals missing
      })
    );

    expect(partial.income.length).toBe(1);
    expect(partial.expenses).toEqual([]);
    expect(partial.assets).toEqual([]);
    expect(partial.liabilities).toEqual([]);
    expect(partial.goals).toEqual([]);

    const s = summarize(partial);
    expect(s.monthlyIncome).toBe(50000);
    expect(s.netWorth).toBe(0);
    expect(Number.isNaN(s.savingsRate)).toBe(false);
  });

  it("preserves valid existing user profile on load", () => {
    localStorage.setItem("moneytwin-profile", JSON.stringify(baseProfile));
    const { result } = renderHook(() => useProfile());
    expect(result.current.profile.income[0].amount).toBe(60000);
    expect(result.current.profile.goals[0].name).toBe("Car");
  });
});

describe("BUG-03 — Settings Wired to Future Vision", () => {
  it("initializes Future Vision horizon and preset from saved settings", () => {
    localStorage.setItem(
      "moneytwin-settings",
      JSON.stringify({
        ...defaultSettings,
        financial: {
          ...defaultSettings.financial,
          preferredHorizon: 60,
          riskPreference: "Growth-oriented",
          emergencyFundMonths: 6,
        },
      })
    );

    const snap = extractBaselineSnapshot(baseProfile);
    const { result } = renderHook(() => useFutureVision(snap));
    expect(result.current.state.horizon).toBe(60);
    expect(result.current.state.activePreset).toBe("optimistic");
  });
});

describe("BUG-04 & BUG-07 — AI Copilot Permissions, Style, & Gemini Error Handling", () => {
  it("blocks each of the 7 disabled permissions independently", () => {
    const setPerms = (override: Partial<typeof defaultSettings.copilot.permissions>) => {
      localStorage.setItem(
        "moneytwin-settings",
        JSON.stringify({
          ...defaultSettings,
          copilot: {
            ...defaultSettings.copilot,
            permissions: { ...defaultSettings.copilot.permissions, ...override },
          },
        })
      );
    };

    setPerms({ financialProfile: false });
    expect(runDeterministicCopilot("What is my net worth?", baseProfile, false, {}).message.content).toContain("Financial profile");

    setPerms({ stressTestHistory: false });
    expect(runDeterministicCopilot("What if I lose my job for 3 months?", baseProfile, false, {}).message.content).toContain("Stress-test history");

    setPerms({ savedSimulations: false });
    expect(runDeterministicCopilot("Can I afford a ₹1,20,000 laptop?", baseProfile, false, {}).message.content).toContain("Saved simulations");

    setPerms({ futureProjections: false });
    expect(runDeterministicCopilot("What could my net worth be in 5 years?", baseProfile, false, {}).message.content).toContain("Future projections");

    setPerms({ financialGoals: false });
    expect(runDeterministicCopilot("Which goal should I prioritize?", baseProfile, false, {}).message.content).toContain("Financial goals");

    setPerms({ incomeAndExpenses: false });
    expect(runDeterministicCopilot("What if my salary increases by 20%?", baseProfile, false, {}).message.content).toContain("Income and expenses");

    setPerms({ assetsAndLiabilities: false });
    const noAssets = runDeterministicCopilot("How much do I save every month?", baseProfile, false, {});
    expect(noAssets.message.blocks?.[0].metrics[0].value).toBe("₹0"); // Net worth 0 when assets/liabilities disabled
  });

  it("handles Gemini HTTP errors, timeouts, malformed JSON, and success", async () => {
    const det = runDeterministicCopilot("How much do I save every month?", baseProfile, false, {});

    // HTTP 401
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    const errRes = await enhanceWithGeminiIfKeyPresent("test-key", "test", det);
    expect(errRes.message.content).toContain("HTTP 401");

    // Malformed JSON
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
    const badJson = await enhanceWithGeminiIfKeyPresent("test-key", "test", det);
    expect(badJson.message.content).toContain("malformed AI response");

    // Timeout (AbortError)
    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abortErr));
    const timeoutRes = await enhanceWithGeminiIfKeyPresent("test-key", "test", det);
    expect(timeoutRes.message.content).toContain("timed out");

    // Success
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "Concise AI summary." }] } }],
        }),
      })
    );
    const okRes = await enhanceWithGeminiIfKeyPresent("test-key", "test", det);
    expect(okRes.message.content).toBe("Concise AI summary.");
  });
});

describe("BUG-05, BUG-06, & Potential Issues B/C", () => {
  it("uses identical emergency fund coverage denominator across modules (essential + EMI)", () => {
    // 200,000 liquid / (25,000 essential + 5,000 EMI) = 6.6667 months
    const sum = summarize(baseProfile);
    expect(sum.emergencyMonths).toBeCloseTo(200000 / 30000, 4);

    const stressSnap = extractStressSnapshot(baseProfile);
    const recs = generateSmartRecommendations(stressSnap, [], 0);
    // 6.67 >= 3 months, so no emergency shortfall recommendation
    expect(recs.some((r) => r.id === "rec-emergency-buffer")).toBe(false);
  });

  it("clears moneytwin-profile without wiping unrelated localStorage keys", () => {
    localStorage.setItem("unrelated-app-key", "keep-me");
    localStorage.setItem("moneytwin-profile", JSON.stringify(baseProfile));

    const { result } = renderHook(() => useProfile());
    act(() => {
      localStorage.removeItem("moneytwin-profile");
      result.current.replaceProfile(emptyProfile);
    });

    expect(result.current.profile).toEqual(emptyProfile);
    expect(localStorage.getItem("unrelated-app-key")).toBe("keep-me");
  });

  it("flags duplicates on repeated CSV import", () => {
    const csv = exportProfileToCSV(baseProfile);
    const first = parseAndValidateImport("p.csv", csv, emptyProfile);
    expect(first.duplicateCount).toBe(0);
    expect(first.validRecords.length).toBe(7);

    const second = parseAndValidateImport("p.csv", csv, baseProfile);
    expect(second.duplicateCount).toBe(7);
  });

  it("keeps permanent salary reduction active across full 36-month horizon", () => {
    const snap = extractStressSnapshot(baseProfile);
    const perm = runStressTest(snap, {
      category: "salary-reduction",
      name: "Permanent 50% Cut",
      currentIncome: 60000,
      reductionPercent: 50,
      durationMonths: 6,
      isPermanent: true,
      essentialExpenses: 25000,
      discretionaryExpenses: 10000,
    });
    expect(perm.stressDurationMonths).toBe(36);
    expect(perm.stressedPoints[36].isStressActive).toBe(true);
    expect(perm.stressedPoints[36].income).toBe(30000);
  });
});

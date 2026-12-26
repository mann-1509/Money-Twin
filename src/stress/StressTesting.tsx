import { useState } from "react";
import { money } from "../finance";
import { sampleScenarios } from "../simulation/sampleScenario";
import { useSimulations } from "../simulation/useSimulations";
import type { Store } from "../useProfile";
import { extractStressSnapshot, getStressCategoryLabel } from "./engine";
import { sampleStressScenarios, sampleStressSnapshot } from "./sampleStress";
import StressComparison from "./StressComparison";
import StressForm, { createDefaultStressInput } from "./StressForm";
import StressResults from "./StressResults";
import type {
  SavedStressScenario,
  StressCategory,
  StressInput,
  StressSnapshot,
} from "./types";
import { useStressScenarios } from "./useStressScenarios";

type StressView = "dashboard" | "create" | "results" | "compare";

const stressCategories: {
  id: StressCategory;
  title: string;
  description: string;
  tone: string;
  icon: string;
}[] = [
  {
    id: "job-loss",
    title: "Job Loss",
    description: "Test 1 to 12+ months without employment income and see your runway.",
    tone: "bg-coral text-black",
    icon: "⚡",
  },
  {
    id: "salary-reduction",
    title: "Salary Reduction",
    description: "Simulate a 10%, 20%, 30%, or 50% pay cut on your monthly surplus.",
    tone: "bg-amber text-black",
    icon: "↘",
  },
  {
    id: "medical-emergency",
    title: "Medical Emergency",
    description: "Model sudden medical bills with optional delayed insurance reimbursement.",
    tone: "bg-violet text-white",
    icon: "+",
  },
  {
    id: "unexpected-expense",
    title: "Unexpected Major Expense",
    description: "Simulate vehicle repair, home repair, emergency travel, or equipment loss.",
    tone: "bg-tile text-white",
    icon: "◈",
  },
  {
    id: "rent-increase",
    title: "Rent Increase",
    description: "Test how higher housing costs reduce monthly savings and delay goals.",
    tone: "bg-sage text-black",
    icon: "⌂",
  },
  {
    id: "freelance-delay",
    title: "Freelance Payment Delay",
    description: "Model delayed client invoices and verify if cash reserves cover obligations.",
    tone: "bg-amber text-black",
    icon: "◷",
  },
  {
    id: "custom-stress",
    title: "Custom Stress Scenario",
    description: "Combine a pay cut, rent hike, and unexpected expense in one stress test.",
    tone: "bg-coral text-black",
    icon: "✦",
  },
];

export default function StressTesting({ store }: { store: Store }) {
  const stressStore = useStressScenarios();
  const simStore = useSimulations();
  const realSnapshot = extractStressSnapshot(store.profile);

  const [view, setView] = useState<StressView>("dashboard");
  const [activeSnapshot, setActiveSnapshot] = useState<StressSnapshot>(realSnapshot);
  const [draftInput, setDraftInput] = useState<StressInput>(() =>
    createDefaultStressInput("job-loss", realSnapshot)
  );
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [activeName, setActiveName] = useState("");
  const [selectedSimId, setSelectedSimId] = useState<string>("");

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<SavedStressScenario | null>(null);

  const allSimulations = [...simStore.scenarios, ...sampleScenarios];
  const overlaySim = allSimulations.find((s) => s.id === selectedSimId) ?? null;

  const startStressTest = (category: StressCategory) => {
    const snap = extractStressSnapshot(store.profile);
    setActiveSnapshot(snap);
    setDraftInput(createDefaultStressInput(category, snap));
    setEditingId(undefined);
    setActiveName("");
    setView("create");
  };

  const openSaved = (scenario: SavedStressScenario) => {
    setActiveSnapshot(scenario.snapshot);
    setDraftInput(scenario.input);
    setEditingId(scenario.isSample ? undefined : scenario.id);
    setActiveName(scenario.name);
    setView("results");
  };

  if (view === "create") {
    return (
      <StressForm
        input={draftInput}
        snapshot={activeSnapshot}
        onChange={setDraftInput}
        onSubmit={(valid) => {
          setDraftInput(valid);
          if (!activeName) setActiveName(valid.name);
          setView("results");
        }}
        onBack={() => setView("dashboard")}
      />
    );
  }

  if (view === "results") {
    return (
      <StressResults
        input={draftInput}
        snapshot={activeSnapshot}
        scenarioName={activeName || draftInput.name}
        isSaved={Boolean(editingId)}
        overlaySimulation={overlaySim?.input ?? null}
        overlaySimulationName={overlaySim?.name ?? null}
        onEditInputs={() => setView("create")}
        onSave={(name) => {
          const saved = stressStore.saveScenario(
            name,
            draftInput,
            activeSnapshot,
            editingId
          );
          setEditingId(saved.id);
          setActiveName(saved.name);
        }}
        onOpenCompare={() => setView("compare")}
        onBackToLab={() => setView("dashboard")}
      />
    );
  }

  if (view === "compare") {
    return (
      <StressComparison
        savedScenarios={stressStore.scenarios}
        onOpenScenario={openSaved}
        onBack={() => setView("dashboard")}
      />
    );
  }

  const mandatoryMonthly = realSnapshot.essentialExpenses + realSnapshot.monthlyEmis;
  const emergencyMonths =
    mandatoryMonthly > 0 ? realSnapshot.liquidSavings / mandatoryMonthly : 0;
  const runwayMonths =
    mandatoryMonthly > 0 ? realSnapshot.liquidSavings / mandatoryMonthly : 0;
  const monthlySurplus =
    realSnapshot.monthlyIncome -
    realSnapshot.essentialExpenses -
    realSnapshot.discretionaryExpenses -
    realSnapshot.monthlyEmis;

  const resilienceLabel =
    runwayMonths >= 6
      ? { text: "Strong Resilience (6+ mo runway)", cls: "bg-leaf text-white" }
      : runwayMonths >= 3
      ? { text: "Moderate Resilience (3–6 mo runway)", cls: "bg-amber text-black" }
      : { text: "Vulnerable (<3 mo runway)", cls: "bg-coral text-black" };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl">Financial Stress Testing</h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-300">
            Your financial future isn’t just about how much you can grow. It’s about how well you
            can handle the unexpected.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setView("compare")}
            className="rounded-2xl bg-tile px-4 py-3 font-display text-sm text-white hover:bg-neutral-700"
          >
            Compare Stress Tests
          </button>
          <button
            type="button"
            onClick={() => startStressTest("job-loss")}
            className="rounded-2xl bg-coral px-5 py-3 font-display text-sm text-black hover:opacity-90"
          >
            Run a Stress Test
          </button>
        </div>
      </div>

      {/* Financial Resilience Overview */}
      <section aria-label="Financial resilience overview">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="heading mb-0">Financial resilience overview</h2>
          <span className={`rounded-xl px-3 py-1 text-xs font-bold ${resilienceLabel.cls}`}>
            {resilienceLabel.text}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <article className="rounded-3xl bg-black p-4">
            <p className="text-xs text-neutral-400">Liquid savings</p>
            <p className="mt-2 font-display text-lg">{money(realSnapshot.liquidSavings)}</p>
          </article>
          <article className="rounded-3xl bg-black p-4">
            <p className="text-xs text-neutral-400">Essential expenses</p>
            <p className="mt-2 font-display text-lg">{money(realSnapshot.essentialExpenses)}/mo</p>
          </article>
          <article className="rounded-3xl bg-black p-4">
            <p className="text-xs text-neutral-400">Mandatory EMIs</p>
            <p className="mt-2 font-display text-lg">{money(realSnapshot.monthlyEmis)}/mo</p>
          </article>
          <article className="rounded-3xl bg-black p-4">
            <p className="text-xs text-neutral-400">Monthly surplus</p>
            <p className="mt-2 font-display text-lg">{money(monthlySurplus)}</p>
          </article>
          <article className="rounded-3xl bg-black p-4">
            <p className="text-xs text-neutral-400">Emergency coverage</p>
            <p className="mt-2 font-display text-lg">{emergencyMonths.toFixed(1)} mo</p>
          </article>
          <article className="rounded-3xl bg-sage p-4 text-black">
            <p className="text-xs font-semibold">Est. survival runway</p>
            <p className="mt-2 font-display text-xl">{runwayMonths.toFixed(1)} mo</p>
          </article>
        </div>
      </section>

      {/* Module 2 Integration: Stress-test a saved simulation */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-black p-4">
        <div>
          <p className="text-sm font-bold">Stress-test with a Simulation Lab scenario (optional)</p>
          <p className="text-xs text-neutral-400">
            Include a planned purchase, loan, or lifestyle change from Module 2 inside your stress test.
          </p>
        </div>
        <select
          aria-label="Overlay Simulation Lab scenario"
          className="rounded-xl border border-neutral-700 bg-panel px-3 py-2 text-xs text-white"
          value={selectedSimId}
          onChange={(e) => setSelectedSimId(e.target.value)}
        >
          <option value="">Baseline Profile Only</option>
          {allSimulations.map((s) => (
            <option key={s.id} value={s.id}>
              + {s.name}
            </option>
          ))}
        </select>
      </section>

      {/* 7 Stress Scenario Cards */}
      <section aria-label="Stress scenario categories">
        <h2 className="heading">Choose a stress scenario</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stressCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => startStressTest(cat.id)}
              className={`flex flex-col justify-between rounded-3xl p-5 text-left transition hover:scale-[1.01] ${cat.tone}`}
            >
              <div>
                <span className="inline-block text-2xl">{cat.icon}</span>
                <h3 className="mt-3 font-display text-base">{cat.title}</h3>
                <p className="mt-2 text-xs leading-relaxed opacity-85">{cat.description}</p>
              </div>
              <span className="mt-4 inline-block text-xs font-bold underline">
                Test scenario →
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Sample Demonstration */}
      <section className="rounded-[2rem] border border-neutral-800 bg-black p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-lg bg-amber px-2.5 py-1 text-xs font-bold text-black">
              Sample Data
            </span>
            <h2 className="mt-3 font-display text-xl">
              Try the 3-Month Job Loss Sample Stress Test
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-neutral-400">
              Illustrative demo profile: {money(sampleStressSnapshot.monthlyIncome)}/mo income,{" "}
              {money(sampleStressSnapshot.essentialExpenses)}/mo essential +{" "}
              {money(sampleStressSnapshot.discretionaryExpenses)}/mo discretionary expenses,{" "}
              {money(sampleStressSnapshot.liquidSavings)} liquid savings, and a{" "}
              {money(sampleStressSnapshot.goals[0].amount)} savings goal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView("compare")}
            className="rounded-2xl bg-violet px-4 py-2.5 text-xs font-bold text-white hover:opacity-90"
          >
            Compare All 4 Sample Tests
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {sampleStressScenarios.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => openSaved(sample)}
              className="rounded-2xl bg-panel px-4 py-2.5 text-sm text-neutral-200 hover:bg-tile"
            >
              {sample.name.replace("Sample: ", "")} →
            </button>
          ))}
        </div>
      </section>

      {/* Saved Stress Tests */}
      <section aria-label="Saved stress tests">
        <h2 className="heading">Saved stress tests ({stressStore.scenarios.length})</h2>
        {stressStore.scenarios.length === 0 ? (
          <div className="rounded-3xl bg-black p-8 text-center">
            <p className="font-display text-base text-neutral-300">No saved stress tests yet</p>
            <p className="mt-1 text-sm text-neutral-500">
              Run a stress scenario above or open a sample test, then save it to compare later.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {stressStore.scenarios.map((sc) => (
              <li key={sc.id} className="rounded-3xl bg-black p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="mr-auto min-w-[200px]">
                    {renamingId === sc.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          aria-label="Rename stress test"
                          className="rounded-xl border border-neutral-700 bg-panel px-3 py-1.5 text-sm text-white"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            stressStore.renameScenario(sc.id, renameValue);
                            setRenamingId(null);
                          }}
                          className="rounded-xl bg-sage px-3 py-1.5 text-xs font-bold text-black"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          className="text-xs text-neutral-400 underline"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="font-bold">{sc.name}</p>
                        <p className="mt-0.5 text-xs text-neutral-400">
                          {getStressCategoryLabel(sc.input.category)} · Saved{" "}
                          {new Date(sc.updatedAt).toLocaleDateString()} · Snapshot savings{" "}
                          {money(sc.snapshot.liquidSavings)}
                        </p>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openSaved(sc)}
                    className="rounded-xl bg-sage px-3.5 py-2 text-xs font-bold text-black"
                  >
                    Open results
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(sc.id);
                      setRenameValue(sc.name);
                    }}
                    className="rounded-xl bg-tile px-3 py-2 text-xs text-white"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => stressStore.duplicateScenario(sc.id)}
                    className="rounded-xl bg-tile px-3 py-2 text-xs text-white"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(sc)}
                    className="rounded-xl bg-coral px-3 py-2 text-xs text-black"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {deleting && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-20 grid place-items-center bg-black/80 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-panel p-6">
            <p className="mb-5">Delete “{deleting.name}”? This cannot be undone.</p>
            <div className="flex gap-3">
              <button
                type="button"
                className="flex-1 rounded-2xl bg-coral py-3 font-semibold text-black"
                onClick={() => {
                  stressStore.deleteScenario(deleting.id);
                  setDeleting(null);
                }}
              >
                Delete
              </button>
              <button
                type="button"
                autoFocus
                className="button flex-1"
                onClick={() => setDeleting(null)}
              >
                Keep it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from "react";
import { money, summarize } from "../finance";
import type { Store } from "../useProfile";
import { extractBaselineSnapshot, getCategoryLabel, getScenarioTitle } from "./engine";
import { sampleDemoSnapshot, sampleScenarios } from "./sampleScenario";
import ScenarioComparison from "./ScenarioComparison";
import SimulationForm, { createDefaultInput } from "./SimulationForm";
import SimulationResults from "./SimulationResults";
import type {
  ProfileSnapshot,
  SavedScenario,
  SimulationCategory,
  SimulationInput,
} from "./types";
import { useSimulations } from "./useSimulations";

type LabView = "dashboard" | "create" | "results" | "compare";

const categories: {
  id: SimulationCategory;
  title: string;
  description: string;
  tone: string;
  icon: string;
}[] = [
  {
    id: "major-purchase",
    title: "Major Purchase",
    description: "Test buying a laptop, car, phone, furniture, or travel outright or on EMI.",
    tone: "bg-coral text-black",
    icon: "◈",
  },
  {
    id: "income-change",
    title: "Income Change",
    description: "Model a raise, freelance income, side hustle, or temporary income gap.",
    tone: "bg-sage text-black",
    icon: "↗",
  },
  {
    id: "lifestyle-change",
    title: "Lifestyle Change",
    description: "Simulate moving homes, rent changes, or recurring monthly spending shifts.",
    tone: "bg-amber text-black",
    icon: "⌂",
  },
  {
    id: "loan-emi",
    title: "Loan / EMI",
    description: "Calculate reducing-balance EMIs for personal, education, home, or vehicle loans.",
    tone: "bg-violet text-white",
    icon: "◷",
  },
  {
    id: "custom",
    title: "Custom Scenario",
    description: "Combine multiple purchases, income shifts, and expenses in one timeline.",
    tone: "bg-tile text-white",
    icon: "✦",
  },
];

export default function SimulationLab({ store }: { store: Store }) {
  const simStore = useSimulations();
  const s = summarize(store.profile);
  const currentSnapshot = extractBaselineSnapshot(store.profile);

  const [view, setView] = useState<LabView>("dashboard");
  const [draftInput, setDraftInput] = useState<SimulationInput>(() =>
    createDefaultInput("major-purchase", currentSnapshot)
  );
  const [activeSnapshot, setActiveSnapshot] = useState<ProfileSnapshot>(currentSnapshot);
  const [editingScenarioId, setEditingScenarioId] = useState<string | undefined>(undefined);
  const [activeScenarioName, setActiveScenarioName] = useState<string>("");

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deletingScenario, setDeletingScenario] = useState<SavedScenario | null>(null);

  const startNewSimulation = (category: SimulationCategory) => {
    const snap = extractBaselineSnapshot(store.profile);
    setActiveSnapshot(snap);
    setDraftInput(createDefaultInput(category, snap));
    setEditingScenarioId(undefined);
    setActiveScenarioName("");
    setView("create");
  };

  const openSavedScenario = (scenario: SavedScenario) => {
    setActiveSnapshot(scenario.snapshot);
    setDraftInput(scenario.input);
    setEditingScenarioId(scenario.isSample ? undefined : scenario.id);
    setActiveScenarioName(scenario.name);
    setView("results");
  };

  if (view === "create") {
    return (
      <SimulationForm
        input={draftInput}
        snapshot={activeSnapshot}
        onChange={setDraftInput}
        onSubmit={(validInput) => {
          setDraftInput(validInput);
          if (!activeScenarioName) {
            setActiveScenarioName(getScenarioTitle(validInput));
          }
          setView("results");
        }}
        onBack={() => setView("dashboard")}
      />
    );
  }

  if (view === "results") {
    return (
      <SimulationResults
        input={draftInput}
        snapshot={activeSnapshot}
        scenarioName={activeScenarioName || getScenarioTitle(draftInput)}
        isSaved={Boolean(editingScenarioId)}
        onEditInputs={() => setView("create")}
        onSave={(name) => {
          const saved = simStore.saveScenario(
            name,
            draftInput,
            activeSnapshot,
            editingScenarioId
          );
          setEditingScenarioId(saved.id);
          setActiveScenarioName(saved.name);
        }}
        onOpenCompare={() => setView("compare")}
        onBackToLab={() => setView("dashboard")}
      />
    );
  }

  if (view === "compare") {
    return (
      <ScenarioComparison
        savedScenarios={simStore.scenarios}
        onOpenScenario={openSavedScenario}
        onBack={() => setView("dashboard")}
      />
    );
  }

  const snapshotCards = [
    { label: "Monthly income", value: money(currentSnapshot.monthlyIncome), tone: "bg-black" },
    { label: "Monthly expenses", value: money(currentSnapshot.monthlyExpenses), tone: "bg-black" },
    { label: "Current savings", value: money(currentSnapshot.liquidSavings), tone: "bg-black" },
    { label: "Current net worth", value: money(s.netWorth), tone: "bg-black" },
  ];

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl">Simulation Lab</h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-300">
            Test hypothetical financial decisions against your Financial Twin before making them
            in real life. Ask: <span className="text-white font-semibold">“What happens to my financial future if I make this decision today?”</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setView("compare")}
            className="rounded-2xl bg-tile px-4 py-3 font-display text-sm text-white hover:bg-neutral-700"
          >
            Compare Scenarios
          </button>
          <button
            type="button"
            onClick={() => startNewSimulation("major-purchase")}
            className="rounded-2xl bg-sage px-5 py-3 font-display text-sm text-black hover:opacity-90"
          >
            + Create New Simulation
          </button>
        </div>
      </div>

      {/* Current Financial Snapshot */}
      <section aria-label="Current financial snapshot">
        <h2 className="heading">Current financial snapshot (Module 1 baseline)</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {snapshotCards.map((c) => (
            <article key={c.label} className={`rounded-3xl p-5 ${c.tone}`}>
              <p className="text-xs text-neutral-400">{c.label}</p>
              <p className="mt-2 font-display text-xl sm:text-2xl">{c.value}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Simulation Category Cards */}
      <section aria-label="Simulation categories">
        <h2 className="heading">Choose a simulation category</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => startNewSimulation(cat.id)}
              className={`flex flex-col justify-between rounded-3xl p-5 text-left transition hover:scale-[1.01] ${cat.tone}`}
            >
              <div>
                <span className="inline-block text-2xl">{cat.icon}</span>
                <h3 className="mt-3 font-display text-base">{cat.title}</h3>
                <p className="mt-2 text-xs leading-relaxed opacity-85">{cat.description}</p>
              </div>
              <span className="mt-5 inline-block text-xs font-bold underline">
                Simulate →
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Sample Demo Scenario */}
      <section className="rounded-[2rem] border border-neutral-800 bg-black p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-lg bg-amber px-2.5 py-1 text-xs font-bold text-black">
              Sample Data
            </span>
            <h2 className="mt-3 font-display text-xl">
              Try the Laptop Purchase Demo Scenario
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-neutral-400">
              Explore a realistic benchmark: {money(sampleDemoSnapshot.monthlyIncome)}/mo income,{" "}
              {money(sampleDemoSnapshot.monthlyExpenses)}/mo expenses,{" "}
              {money(sampleDemoSnapshot.liquidSavings)} savings, ₹0 EMI, and a{" "}
              {money(sampleDemoSnapshot.goals[0].amount)} savings goal — simulating a ₹1,20,000 laptop.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView("compare")}
            className="rounded-2xl bg-violet px-4 py-2.5 text-xs font-bold text-white hover:opacity-90"
          >
            Compare All 3 Sample Options
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {sampleScenarios.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => openSavedScenario(sample)}
              className="rounded-2xl bg-panel px-4 py-2.5 text-sm text-neutral-200 hover:bg-tile"
            >
              {sample.name.replace("Sample: ", "")} →
            </button>
          ))}
        </div>
      </section>

      {/* Active & Previously Saved Simulations */}
      <section aria-label="Saved simulations">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="heading mb-0">Saved simulations ({simStore.scenarios.length})</h2>
        </div>

        {simStore.scenarios.length === 0 ? (
          <div className="rounded-3xl bg-black p-8 text-center">
            <p className="font-display text-base text-neutral-300">No saved simulations yet</p>
            <p className="mt-1 text-sm text-neutral-500">
              Pick a category above or run the sample demo, then save your scenario to revisit or compare it anytime.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {simStore.scenarios.map((scenario) => (
              <li key={scenario.id} className="rounded-3xl bg-black p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="mr-auto min-w-[200px]">
                    {renamingId === scenario.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          aria-label="Rename scenario"
                          className="rounded-xl border border-neutral-700 bg-panel px-3 py-1.5 text-sm text-white"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            simStore.renameScenario(scenario.id, renameValue);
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
                        <p className="font-bold">{scenario.name}</p>
                        <p className="mt-0.5 text-xs text-neutral-400">
                          {getCategoryLabel(scenario.input.category)} · Saved{" "}
                          {new Date(scenario.updatedAt).toLocaleDateString()} · Snapshot income{" "}
                          {money(scenario.snapshot.monthlyIncome)}
                        </p>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openSavedScenario(scenario)}
                    className="rounded-xl bg-sage px-3.5 py-2 text-xs font-bold text-black"
                  >
                    Open results
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(scenario.id);
                      setRenameValue(scenario.name);
                    }}
                    className="rounded-xl bg-tile px-3 py-2 text-xs text-white"
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    onClick={() => simStore.duplicateScenario(scenario.id)}
                    className="rounded-xl bg-tile px-3 py-2 text-xs text-white"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingScenario(scenario)}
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

      {/* Delete Confirmation Modal matching Module 1 */}
      {deletingScenario && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-20 grid place-items-center bg-black/80 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-panel p-6">
            <p className="mb-5">
              Delete “{deletingScenario.name}”? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                className="flex-1 rounded-2xl bg-coral py-3 text-black font-semibold"
                onClick={() => {
                  simStore.deleteScenario(deletingScenario.id);
                  setDeletingScenario(null);
                }}
              >
                Delete
              </button>
              <button
                type="button"
                autoFocus
                className="button flex-1"
                onClick={() => setDeletingScenario(null)}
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

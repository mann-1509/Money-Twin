import { useState } from "react";
import { money } from "../finance";
import { extractStressSnapshot } from "../stress/engine";
import type { Entry, GoalPriority } from "../types";
import type { Store } from "../useProfile";
import GoalDetail from "./GoalDetail";
import GoalForm from "./GoalForm";
import { analyzeGoalFeasibility, computeGoalMilestones } from "./planning";
import {
  generateSmartRecommendations,
  simulateRecommendationImpact,
} from "./recommendations";
import { sampleGoalEntries, sampleGoalsSnapshot } from "./sampleGoals";
import type { ImpactAlternativeType } from "./types";

type GoalsTab = "goals" | "recommendations" | "milestones";

const priorityOrder: GoalPriority[] = ["High", "Medium", "Low"];

export default function FinancialGoals({ store }: { store: Store }) {
  const realSnapshot = extractStressSnapshot(store.profile);
  const [useSampleDemo, setUseSampleDemo] = useState(false);
  const [sampleGoals, setSampleGoals] = useState<Entry[]>(sampleGoalEntries);
  const [tab, setTab] = useState<GoalsTab>("goals");

  const [creating, setCreating] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Entry | null>(null);
  const [detailGoalId, setDetailGoalId] = useState<string | null>(null);

  // Recommendation Impact Simulator state
  const [simGoalId, setSimGoalId] = useState<string>("");
  const [simAlt, setSimAlt] = useState<ImpactAlternativeType>("save-more");
  const [simBoost, setSimBoost] = useState<number>(2000);
  const [simTargetCutPct, setSimTargetCutPct] = useState<number>(10);

  const snapshot = useSampleDemo ? sampleGoalsSnapshot : realSnapshot;
  const goals = useSampleDemo ? sampleGoals : store.profile.goals;

  const availableMonthlySurplus = Math.max(
    0,
    snapshot.monthlyIncome -
      snapshot.monthlyExpenses -
      snapshot.monthlyEmis -
      snapshot.monthlyInvestments
  );

  // Total allocated across active (non-completed, non-paused) goals
  const totalAllocated = goals.reduce((acc, g) => {
    if (g.completed || g.paused || (g.saved ?? 0) >= g.amount) return acc;
    return acc + Math.max(0, g.contribution ?? 0);
  }, 0);

  const analyses = goals.map((g) =>
    analyzeGoalFeasibility(g, availableMonthlySurplus, totalAllocated)
  );

  const activeAnalyses = analyses.filter((a) => !a.isCompleted);
  const completedCount = analyses.filter((a) => a.isCompleted).length;
  const totalTarget = analyses.reduce((acc, a) => acc + a.targetAmount, 0);
  const totalSaved = analyses.reduce((acc, a) => acc + a.savedAmount, 0);
  const totalRemaining = analyses.reduce((acc, a) => acc + a.remainingAmount, 0);
  const unallocatedSurplus = availableMonthlySurplus - totalAllocated;

  const nextMilestoneGoal = [...activeAnalyses]
    .filter((a) => a.estimatedCompletionMonth !== null)
    .sort(
      (a, b) =>
        (a.estimatedCompletionMonth ?? 9999) - (b.estimatedCompletionMonth ?? 9999)
    )[0];

  const recommendations = generateSmartRecommendations(
    snapshot,
    analyses,
    totalAllocated
  );

  const updateGoal = (updated: Entry) => {
    if (useSampleDemo) {
      setSampleGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    } else {
      store.save("goals", updated);
    }
  };

  const saveNewOrEditedGoal = (goal: Entry) => {
    if (useSampleDemo) {
      setSampleGoals((prev) =>
        prev.some((g) => g.id === goal.id)
          ? prev.map((g) => (g.id === goal.id ? goal : g))
          : [...prev, goal]
      );
    } else {
      store.save("goals", goal);
    }
    setCreating(false);
    setEditingGoal(null);
  };

  const deleteGoal = (id: string) => {
    if (useSampleDemo) {
      setSampleGoals((prev) => prev.filter((g) => g.id !== id));
    } else {
      store.remove("goals", id);
    }
    setDetailGoalId(null);
  };

  if (creating || editingGoal) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            setCreating(false);
            setEditingGoal(null);
          }}
          className="text-sm text-neutral-400 hover:text-white"
        >
          ← Back to Financial Goals
        </button>
        <GoalForm
          initialGoal={editingGoal}
          availableMonthlySurplus={availableMonthlySurplus}
          onSave={saveNewOrEditedGoal}
          onCancel={() => {
            setCreating(false);
            setEditingGoal(null);
          }}
        />
      </div>
    );
  }

  if (detailGoalId) {
    const goal = goals.find((g) => g.id === detailGoalId);
    const analysis = analyses.find((a) => a.goalId === detailGoalId);
    if (goal && analysis) {
      return (
        <GoalDetail
          goal={goal}
          analysis={analysis}
          readOnlySample={useSampleDemo}
          onUpdateGoal={updateGoal}
          onEdit={() => setEditingGoal(goal)}
          onDelete={() => deleteGoal(goal.id)}
          onBack={() => setDetailGoalId(null)}
        />
      );
    }
  }

  const selectedSimAnalysis =
    activeAnalyses.find((a) => a.goalId === simGoalId) ?? activeAnalyses[0] ?? null;

  const impactComparison = selectedSimAnalysis
    ? simulateRecommendationImpact(
        selectedSimAnalysis,
        availableMonthlySurplus,
        simAlt,
        simBoost,
        simTargetCutPct
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl sm:text-4xl">
              Financial Goals & Recommendations
            </h1>
            {useSampleDemo && (
              <span className="rounded-lg bg-amber px-2.5 py-1 text-xs font-bold text-black">
                Sample Data
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-300">
            Turn your financial ambitions into achievable milestones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-2xl bg-black p-1 text-xs">
            <button
              type="button"
              onClick={() => setUseSampleDemo(false)}
              className={`rounded-xl px-3 py-1.5 font-semibold ${
                !useSampleDemo ? "bg-sage text-black" : "text-neutral-400"
              }`}
            >
              My Financial Twin
            </button>
            <button
              type="button"
              onClick={() => setUseSampleDemo(true)}
              className={`rounded-xl px-3 py-1.5 font-semibold ${
                useSampleDemo ? "bg-amber text-black" : "text-neutral-400"
              }`}
            >
              Sample Demo
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="rounded-2xl bg-sage px-5 py-2.5 font-display text-sm text-black hover:opacity-90"
          >
            + New Goal
          </button>
        </div>
      </div>

      {/* Goal Overview Metrics */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <article className="rounded-3xl bg-black p-4">
          <p className="text-xs text-neutral-400">Active / Completed</p>
          <p className="mt-2 font-display text-lg">
            {activeAnalyses.length} / {completedCount}
          </p>
        </article>
        <article className="rounded-3xl bg-black p-4">
          <p className="text-xs text-neutral-400">Total target</p>
          <p className="mt-2 font-display text-lg">{money(totalTarget)}</p>
        </article>
        <article className="rounded-3xl bg-black p-4">
          <p className="text-xs text-neutral-400">Total saved</p>
          <p className="mt-2 font-display text-lg text-sage">{money(totalSaved)}</p>
        </article>
        <article className="rounded-3xl bg-black p-4">
          <p className="text-xs text-neutral-400">Remaining</p>
          <p className="mt-2 font-display text-lg">{money(totalRemaining)}</p>
        </article>
        <article className="rounded-3xl bg-black p-4">
          <p className="text-xs text-neutral-400">Allocated / mo</p>
          <p
            className={`mt-2 font-display text-lg ${
              unallocatedSurplus < 0 ? "text-coral" : "text-white"
            }`}
          >
            {money(totalAllocated)}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            of {money(availableMonthlySurplus)} surplus
          </p>
        </article>
        <article className="rounded-3xl bg-amber p-4 text-black">
          <p className="text-xs font-semibold">Next milestone</p>
          <p className="mt-2 truncate font-bold text-sm">
            {nextMilestoneGoal ? nextMilestoneGoal.goalName : "—"}
          </p>
          <p className="mt-0.5 text-[11px] opacity-80">
            {nextMilestoneGoal ? nextMilestoneGoal.estimatedCompletionDate : "Set a contribution"}
          </p>
        </article>
      </section>

      {/* Sub-navigation Pill Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["goals", "Goals & Allocation"],
            ["recommendations", `Smart Recommendations (${recommendations.length})`],
            ["milestones", "Milestones"],
          ] as [GoalsTab, string][]
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-full px-5 py-2 text-sm ${
              tab === k ? "bg-white text-black font-semibold" : "bg-black text-neutral-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: GOALS & PRIORITIZATION / ALLOCATION */}
      {tab === "goals" && (
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            {goals.length === 0 ? (
              <div className="rounded-3xl bg-black p-8 text-center">
                <p className="font-display text-base text-neutral-300">
                  No financial goals yet
                </p>
                <p className="mt-1 text-sm text-neutral-500">
                  Create your first Target-Based or Budget-Based goal to start planning.
                </p>
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="mt-4 rounded-2xl bg-sage px-4 py-2 text-xs font-bold text-black"
                >
                  + Create Goal
                </button>
              </div>
            ) : (
              priorityOrder.map((prio) => {
                const group = analyses.filter((a) => !a.isCompleted && a.priority === prio);
                if (group.length === 0) return null;
                return (
                  <section key={prio} className="space-y-3">
                    <h2 className="heading mb-0">{prio} Priority Goals</h2>
                    {group.map((a) => {
                      const badgeCls =
                        a.feasibility === "On Track"
                          ? "bg-leaf text-white"
                          : a.feasibility === "Achievable With Adjustments"
                          ? "bg-amber text-black"
                          : "bg-coral text-black";
                      return (
                        <article
                          key={a.goalId}
                          className="rounded-3xl bg-black p-5 transition hover:ring-1 hover:ring-neutral-700"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <button
                                type="button"
                                onClick={() => setDetailGoalId(a.goalId)}
                                className="text-left font-display text-lg hover:underline"
                              >
                                {a.goalName}
                              </button>
                              <p className="text-xs text-neutral-400">
                                {a.category} · Target {money(a.targetAmount)} · Est.{" "}
                                {a.estimatedCompletionDate}
                              </p>
                            </div>
                            <span className={`rounded-xl px-3 py-1 text-xs font-bold ${badgeCls}`}>
                              {a.feasibility}
                            </span>
                          </div>

                          <div className="mt-4">
                            <div className="mb-1.5 flex justify-between text-xs text-neutral-400">
                              <span>{money(a.savedAmount)} saved</span>
                              <span>{a.progressPercent.toFixed(0)}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-tile">
                              <div
                                className="h-2 rounded-full bg-sage"
                                style={{ width: `${a.progressPercent}%` }}
                              />
                            </div>
                          </div>

                          <p className="mt-3 text-xs text-neutral-400">{a.feasibilityReason}</p>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800/70 pt-3 text-xs">
                            <span>
                              Monthly plan:{" "}
                              <strong className="text-white">
                                {money(a.plannedMonthlyContribution)}/mo
                              </strong>{" "}
                              (Req: {money(a.requiredMonthlyContribution)}/mo)
                            </span>
                            <button
                              type="button"
                              onClick={() => setDetailGoalId(a.goalId)}
                              className="rounded-xl bg-tile px-3 py-1.5 font-semibold text-white hover:bg-neutral-700"
                            >
                              Track & Manage →
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </section>
                );
              })
            )}

            {/* Completed Goals */}
            {completedCount > 0 && (
              <section className="space-y-2">
                <h2 className="heading mb-0">Completed Goals ({completedCount})</h2>
                {analyses
                  .filter((a) => a.isCompleted)
                  .map((a) => (
                    <div
                      key={a.goalId}
                      className="flex items-center justify-between rounded-2xl bg-black p-4 text-sm"
                    >
                      <button
                        type="button"
                        onClick={() => setDetailGoalId(a.goalId)}
                        className="font-bold hover:underline"
                      >
                        {a.goalName}
                      </button>
                      <span className="rounded-xl bg-leaf px-3 py-1 text-xs font-bold text-white">
                        100% Completed
                      </span>
                    </div>
                  ))}
              </section>
            )}
          </div>

          {/* Interactive Monthly Surplus Allocation Panel */}
          <aside className="h-fit space-y-4 rounded-[2rem] bg-sage p-5 text-black">
            <h2 className="font-display text-xl">Monthly Allocation</h2>
            <p className="text-xs">
              Distribute your {money(availableMonthlySurplus)}/mo surplus across active goals
              without double-counting.
            </p>

            {unallocatedSurplus < 0 && (
              <div className="rounded-2xl bg-coral p-3 text-xs font-bold text-black">
                Warning: Allocations exceed your monthly surplus by{" "}
                {money(Math.abs(unallocatedSurplus))}/mo.
              </div>
            )}

            <div className="space-y-3">
              {goals
                .filter((g) => !g.completed && (g.saved ?? 0) < g.amount)
                .map((g) => (
                  <div key={g.id} className="rounded-2xl border border-black/30 p-3 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{g.name}</span>
                      <span>{money(g.contribution ?? 0)}/mo</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max={Math.max(availableMonthlySurplus, g.contribution ?? 0, 10000)}
                      step="500"
                      aria-label={`Monthly allocation for ${g.name}`}
                      value={g.contribution ?? 0}
                      onChange={(e) =>
                        updateGoal({ ...g, contribution: Number(e.target.value) })
                      }
                      className="mt-2 w-full accent-black"
                    />
                  </div>
                ))}
            </div>

            <div className="rounded-2xl bg-black/10 p-3 text-xs">
              <div className="flex justify-between">
                <span>Total allocated</span>
                <span className="font-bold">{money(totalAllocated)}/mo</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Unallocated surplus</span>
                <span className="font-display">{money(unallocatedSurplus)}/mo</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: SMART RECOMMENDATIONS & IMPACT SIMULATOR */}
      {tab === "recommendations" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {recommendations.map((rec) => {
              const catBadge =
                rec.category === "Financial Health"
                  ? "bg-coral text-black"
                  : rec.category === "Savings"
                  ? "bg-sage text-black"
                  : rec.category === "Goal Optimization"
                  ? "bg-amber text-black"
                  : "bg-violet text-white";
              return (
                <article key={rec.id} className="flex flex-col justify-between rounded-3xl bg-black p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${catBadge}`}>
                        {rec.category}
                      </span>
                      <span className="text-xs text-neutral-400">Priority: {rec.priority}</span>
                    </div>
                    <h3 className="mt-3 font-display text-base">{rec.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-neutral-300">
                      {rec.explanation}
                    </p>
                    <p className="mt-2 text-[11px] text-neutral-400">
                      <strong>Why:</strong> {rec.reason}
                    </p>
                    <p className="mt-1 text-[11px] text-sage">
                      <strong>Expected impact:</strong> {rec.expectedImpact}
                    </p>
                  </div>

                  {rec.targetGoalId && rec.suggestedMonthlyBoost && (
                    <button
                      type="button"
                      onClick={() => {
                        setSimGoalId(rec.targetGoalId!);
                        setSimAlt("save-more");
                        setSimBoost(rec.suggestedMonthlyBoost!);
                      }}
                      className="mt-4 rounded-xl bg-tile px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-700"
                    >
                      Test in Impact Simulator ↓
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {/* Recommendation Impact Simulator */}
          {selectedSimAnalysis && impactComparison && (
            <section className="rounded-[2rem] border border-neutral-800 bg-black p-5 sm:p-6">
              <h2 className="font-display text-xl">Recommendation Impact Simulator</h2>
              <p className="mt-1 text-xs text-neutral-400">
                Test adjustments before applying them to your goal plan.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="block text-xs text-neutral-400">
                  Goal to test
                  <select
                    className="mt-1 w-full rounded-xl border border-neutral-700 bg-panel px-3 py-2 text-sm text-white"
                    value={selectedSimAnalysis.goalId}
                    onChange={(e) => setSimGoalId(e.target.value)}
                  >
                    {activeAnalyses.map((a) => (
                      <option key={a.goalId} value={a.goalId}>
                        {a.goalName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs text-neutral-400">
                  Strategy alternative
                  <select
                    className="mt-1 w-full rounded-xl border border-neutral-700 bg-panel px-3 py-2 text-sm text-white"
                    value={simAlt}
                    onChange={(e) => setSimAlt(e.target.value as ImpactAlternativeType)}
                  >
                    <option value="save-more">1. Save more every month</option>
                    <option value="reduce-target">2. Reduce the goal target</option>
                    <option value="extend-deadline">3. Extend deadline (lower monthly)</option>
                    <option value="cut-discretionary">4. Cut discretionary spending</option>
                    <option value="combined">5. Combine save more + lower target</option>
                  </select>
                </label>

                {(simAlt === "save-more" ||
                  simAlt === "cut-discretionary" ||
                  simAlt === "combined") && (
                  <label className="block text-xs text-neutral-400">
                    Monthly boost (₹)
                    <input
                      type="number"
                      min="500"
                      step="500"
                      className="mt-1 w-full rounded-xl border border-neutral-700 bg-panel px-3 py-2 text-sm text-white"
                      value={simBoost}
                      onChange={(e) => setSimBoost(Math.max(0, Number(e.target.value)))}
                    />
                  </label>
                )}

                {simAlt === "reduce-target" && (
                  <label className="block text-xs text-neutral-400">
                    Target reduction (%)
                    <input
                      type="number"
                      min="5"
                      max="50"
                      className="mt-1 w-full rounded-xl border border-neutral-700 bg-panel px-3 py-2 text-sm text-white"
                      value={simTargetCutPct}
                      onChange={(e) => setSimTargetCutPct(Math.max(1, Number(e.target.value)))}
                    />
                  </label>
                )}
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-panel p-4">
                  <p className="text-xs font-bold uppercase text-neutral-400">Current Plan</p>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-neutral-400">Monthly contribution</dt>
                      <dd className="font-display">{money(impactComparison.currentMonthly)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-neutral-400">Est. completion</dt>
                      <dd className="font-bold">{impactComparison.currentCompletionDate}</dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-2xl bg-sage p-4 text-black">
                  <p className="text-xs font-bold uppercase">Optimized Plan</p>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt>New monthly contribution</dt>
                      <dd className="font-display">{money(impactComparison.optimizedMonthly)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>New est. completion</dt>
                      <dd className="font-bold">{impactComparison.optimizedCompletionDate}</dd>
                    </div>
                    {impactComparison.monthsSaved !== null && (
                      <div className="flex justify-between border-t border-black/20 pt-2">
                        <dt>Time saved</dt>
                        <dd className="font-display">
                          {impactComparison.monthsSaved >= 0
                            ? `${impactComparison.monthsSaved} month(s) sooner`
                            : `${Math.abs(impactComparison.monthsSaved)} month(s) longer`}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: MILESTONES */}
      {tab === "milestones" && (
        <section className="space-y-4">
          {goals.length === 0 ? (
            <p className="rounded-3xl bg-black p-6 text-sm text-neutral-400">
              Add a goal to see calculated 10%, 25%, 50%, 75%, and 100% milestones.
            </p>
          ) : (
            goals.map((g, idx) => {
              const msList = computeGoalMilestones(
                g,
                analyses[idx]?.plannedMonthlyContribution ?? 0
              );
              return (
                <div key={g.id} className="rounded-3xl bg-black p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-display text-base">{g.name}</h3>
                    <span className="text-xs text-neutral-400">Target {money(g.amount)}</span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-5">
                    {msList.map((ms) => (
                      <div
                        key={ms.percent}
                        className={`rounded-2xl p-3 text-xs ${
                          ms.achieved ? "bg-leaf text-white" : "bg-panel text-neutral-300"
                        }`}
                      >
                        <p className="font-display text-sm">{ms.percent}%</p>
                        <p className="mt-1">{money(ms.amountRequired)}</p>
                        <p className="mt-1 text-[10px] opacity-80">{ms.estimatedDate}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}
    </div>
  );
}

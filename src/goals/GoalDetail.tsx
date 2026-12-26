import { FormEvent, useState } from "react";
import { money } from "../finance";
import type { Entry } from "../types";
import { computeGoalMilestones } from "./planning";
import type { GoalAnalysis } from "./types";

interface Props {
  goal: Entry;
  analysis: GoalAnalysis;
  readOnlySample?: boolean;
  onUpdateGoal: (updated: Entry) => void;
  onEdit: () => void;
  onDelete: () => void;
  onBack: () => void;
}

export default function GoalDetail({
  goal,
  analysis,
  readOnlySample,
  onUpdateGoal,
  onEdit,
  onDelete,
  onBack,
}: Props) {
  const [contribAmount, setContribAmount] = useState("");
  const [contribNote, setContribNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const milestones = computeGoalMilestones(goal, analysis.plannedMonthlyContribution);
  const contributions = goal.contributions ?? [];

  const handleAddContribution = (e: FormEvent) => {
    e.preventDefault();
    const amt = Number(contribAmount);
    if (!(amt > 0)) return;
    const nextSaved = (goal.saved ?? 0) + amt;
    onUpdateGoal({
      ...goal,
      saved: nextSaved,
      completed: nextSaved >= goal.amount,
      contributions: [
        {
          id: crypto.randomUUID(),
          date: new Date().toISOString().slice(0, 10),
          amount: amt,
          note: contribNote.trim() || "Goal contribution",
        },
        ...contributions,
      ],
    });
    setContribAmount("");
    setContribNote("");
  };

  const badgeTone =
    analysis.feasibility === "On Track"
      ? "bg-leaf text-white"
      : analysis.feasibility === "Achievable With Adjustments"
      ? "bg-amber text-black"
      : "bg-coral text-black";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 text-sm text-neutral-400 hover:text-white"
          >
            ← Back to Financial Goals
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl sm:text-3xl">{goal.name}</h1>
            <span className={`rounded-xl px-3 py-1 text-xs font-bold ${badgeTone}`}>
              {analysis.feasibility}
            </span>
            {goal.paused && (
              <span className="rounded-xl bg-tile px-3 py-1 text-xs text-neutral-300">
                Paused
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-neutral-400">
            {analysis.category} · Priority: {analysis.priority} · Original target date:{" "}
            {goal.date || "Not set"}
          </p>
        </div>

        {!readOnlySample && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="rounded-2xl bg-tile px-4 py-2 text-xs font-semibold text-white"
            >
              Edit goal
            </button>
            <button
              type="button"
              onClick={() => onUpdateGoal({ ...goal, paused: !goal.paused })}
              className="rounded-2xl bg-tile px-4 py-2 text-xs font-semibold text-white"
            >
              {goal.paused ? "Resume goal" : "Pause goal"}
            </button>
            {!analysis.isCompleted && (
              <button
                type="button"
                onClick={() =>
                  onUpdateGoal({ ...goal, saved: goal.amount, completed: true, paused: false })
                }
                className="rounded-2xl bg-sage px-4 py-2 text-xs font-bold text-black"
              >
                Mark completed
              </button>
            )}
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="rounded-2xl bg-coral px-4 py-2 text-xs font-bold text-black"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Progress & Metrics */}
      <section className="rounded-3xl bg-black p-6">
        <div className="mb-2 flex justify-between text-sm">
          <span>
            {money(analysis.savedAmount)} saved of {money(analysis.targetAmount)}
          </span>
          <span className="font-display">{analysis.progressPercent.toFixed(0)}%</span>
        </div>
        <div className="h-3 rounded-full bg-tile">
          <div
            className="h-3 rounded-full bg-sage"
            style={{ width: `${analysis.progressPercent}%` }}
          />
        </div>
        <p className="mt-3 text-xs text-neutral-300">{analysis.feasibilityReason}</p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-panel p-3.5">
            <p className="text-xs text-neutral-400">Remaining</p>
            <p className="mt-1 font-display text-lg">{money(analysis.remainingAmount)}</p>
          </div>
          <div className="rounded-2xl bg-panel p-3.5">
            <p className="text-xs text-neutral-400">Planned / mo</p>
            <p className="mt-1 font-display text-lg">
              {money(analysis.plannedMonthlyContribution)}
            </p>
          </div>
          <div className="rounded-2xl bg-panel p-3.5">
            <p className="text-xs text-neutral-400">Required / mo</p>
            <p className="mt-1 font-display text-lg">
              {money(analysis.requiredMonthlyContribution)}
            </p>
          </div>
          <div className="rounded-2xl bg-panel p-3.5">
            <p className="text-xs text-neutral-400">Est. completion</p>
            <p className="mt-1 font-display text-lg">{analysis.estimatedCompletionDate}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Milestones */}
        <section className="rounded-3xl bg-black p-5">
          <h2 className="heading">Goal Milestones</h2>
          <ul className="space-y-2.5">
            {milestones.map((ms) => (
              <li
                key={ms.percent}
                className="flex items-center justify-between rounded-2xl bg-panel p-3.5 text-xs"
              >
                <div>
                  <p className="font-bold">{ms.label}</p>
                  <p className="text-neutral-400">Target: {money(ms.amountRequired)}</p>
                </div>
                <span
                  className={`rounded-xl px-2.5 py-1 font-bold ${
                    ms.achieved ? "bg-leaf text-white" : "bg-tile text-neutral-300"
                  }`}
                >
                  {ms.estimatedDate}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Add Contribution & History */}
        <section className="space-y-4 rounded-3xl bg-black p-5">
          <h2 className="heading">Contribution Tracking</h2>
          {!readOnlySample && (
            <form onSubmit={handleAddContribution} className="space-y-2.5 rounded-2xl bg-panel p-4">
              <p className="text-xs text-neutral-400">
                Record a transfer toward this goal (updates goal progress only; does not add new
                income).
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  min="1"
                  placeholder="Amount (₹)"
                  className="w-36 rounded-xl border border-neutral-700 bg-black px-3 py-2 text-sm text-white"
                  value={contribAmount}
                  onChange={(e) => setContribAmount(e.target.value)}
                />
                <input
                  placeholder="Note (optional)"
                  className="flex-1 rounded-xl border border-neutral-700 bg-black px-3 py-2 text-sm text-white"
                  value={contribNote}
                  onChange={(e) => setContribNote(e.target.value)}
                />
                <button
                  type="submit"
                  className="rounded-xl bg-sage px-4 py-2 text-xs font-bold text-black"
                >
                  + Add
                </button>
              </div>
            </form>
          )}

          {contributions.length === 0 ? (
            <p className="text-xs text-neutral-500">No individual contributions logged yet.</p>
          ) : (
            <ul className="space-y-2">
              {contributions.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl bg-panel px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold">{c.note}</p>
                    <p className="text-neutral-500">{c.date}</p>
                  </div>
                  <span className="font-display text-sage">+{money(c.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {confirmDelete && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-20 grid place-items-center bg-black/80 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-panel p-6">
            <p className="mb-5">Delete goal “{goal.name}”? This cannot be undone.</p>
            <div className="flex gap-3">
              <button
                type="button"
                className="flex-1 rounded-2xl bg-coral py-3 font-semibold text-black"
                onClick={() => {
                  setConfirmDelete(false);
                  onDelete();
                }}
              >
                Delete
              </button>
              <button
                type="button"
                autoFocus
                className="button flex-1"
                onClick={() => setConfirmDelete(false)}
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

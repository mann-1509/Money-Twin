import { FormEvent, useState } from "react";
import { money } from "../finance";
import { formatProjectionDate } from "../future/engine";
import { getDefaultDateString } from "../simulation/engine";
import type { Entry, GoalPriority } from "../types";
import { calculateBudgetBasedSavings, monthsUntilDate } from "./planning";
import { GOAL_CATEGORIES } from "./types";

const darkField =
  "w-full rounded-2xl border border-neutral-700 bg-panel px-4 py-3 text-white outline-none focus:ring-2 focus:ring-white";

interface Props {
  initialGoal?: Entry | null;
  availableMonthlySurplus: number;
  onSave: (goal: Entry) => void;
  onCancel: () => void;
}

export default function GoalForm({
  initialGoal,
  availableMonthlySurplus,
  onSave,
  onCancel,
}: Props) {
  const [mode, setMode] = useState<"target" | "budget">("target");
  const [name, setName] = useState(initialGoal?.name ?? "");
  const [category, setCategory] = useState(initialGoal?.category ?? GOAL_CATEGORIES[0]);
  const [amount, setAmount] = useState(initialGoal?.amount ?? 500000);
  const [saved, setSaved] = useState(initialGoal?.saved ?? 0);
  const [date, setDate] = useState(initialGoal?.date ?? getDefaultDateString(36));
  const [priority, setPriority] = useState<GoalPriority>(initialGoal?.priority ?? "Medium");
  const [contribution, setContribution] = useState(
    initialGoal?.contribution ?? Math.min(10000, Math.max(2000, availableMonthlySurplus))
  );
  const [description, setDescription] = useState(initialGoal?.description ?? "");
  const [budgetHorizon, setBudgetHorizon] = useState<6 | 12 | 36>(12);
  const [error, setError] = useState("");

  const budgetProjection = calculateBudgetBasedSavings(contribution, 0);
  const effectiveTarget =
    mode === "budget"
      ? saved +
        (budgetHorizon === 6
          ? budgetProjection.sixMonths
          : budgetHorizon === 12
          ? budgetProjection.oneYear
          : budgetProjection.threeYears)
      : amount;

  const remaining = Math.max(0, effectiveTarget - saved);
  const monthsLeft = Math.max(1, monthsUntilDate(date));
  const requiredMonthly = Math.ceil(remaining / monthsLeft);
  const estMonths = contribution > 0 ? Math.ceil(remaining / contribution) : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Enter a goal name.");
    if (!(effectiveTarget > 0)) return setError("Target amount must be greater than ₹0.");
    if (saved < 0) return setError("Saved amount cannot be negative.");
    if (contribution < 0) return setError("Monthly contribution cannot be negative.");
    if (mode === "target" && !date) return setError("Select a target date.");

    const finalDate =
      mode === "budget" ? getDefaultDateString(budgetHorizon) : date;

    onSave({
      id: initialGoal?.id ?? crypto.randomUUID(),
      name: name.trim(),
      category,
      amount: Math.round(effectiveTarget),
      saved: Math.round(saved),
      contribution: Math.round(contribution),
      date: finalDate,
      priority,
      description: description.trim() || undefined,
      paused: initialGoal?.paused ?? false,
      completed: saved >= effectiveTarget,
      contributions: initialGoal?.contributions ?? [],
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <section className="space-y-5 rounded-3xl bg-black p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl">
            {initialGoal ? "Edit Financial Goal" : "Create a Financial Goal"}
          </h2>
          {!initialGoal && (
            <div className="flex rounded-2xl bg-panel p-1 text-xs">
              <button
                type="button"
                onClick={() => setMode("target")}
                className={`rounded-xl px-3 py-1.5 font-semibold ${
                  mode === "target" ? "bg-white text-black" : "text-neutral-400"
                }`}
              >
                Target-Based
              </button>
              <button
                type="button"
                onClick={() => setMode("budget")}
                className={`rounded-xl px-3 py-1.5 font-semibold ${
                  mode === "budget" ? "bg-white text-black" : "text-neutral-400"
                }`}
              >
                Budget-Based
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-neutral-300">
            Goal name
            <input
              className={`${darkField} mt-1`}
              placeholder="e.g. New Car, Emergency Fund"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="block text-sm text-neutral-300">
            Category
            <select
              className={`${darkField} mt-1`}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        {mode === "target" ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm text-neutral-300">
              Target amount (₹)
              <input
                type="number"
                min="0"
                className={`${darkField} mt-1 font-display text-lg`}
                value={amount || ""}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
            </label>
            <label className="block text-sm text-neutral-300">
              Current saved (₹)
              <input
                type="number"
                min="0"
                className={`${darkField} mt-1`}
                value={saved}
                onChange={(e) => setSaved(Number(e.target.value))}
              />
            </label>
            <label className="block text-sm text-neutral-300">
              Target date
              <input
                type="date"
                className={`${darkField} mt-1`}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl bg-panel p-4">
            <p className="text-xs text-neutral-300">
              Budget-Based Mode: Choose how much you can save monthly and see what you can achieve
              (0% investment return assumed).
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm text-neutral-300">
                Current saved (₹)
                <input
                  type="number"
                  min="0"
                  className={`${darkField} mt-1`}
                  value={saved}
                  onChange={(e) => setSaved(Number(e.target.value))}
                />
              </label>
              <label className="block text-sm text-neutral-300">
                Goal timeline
                <select
                  className={`${darkField} mt-1`}
                  value={budgetHorizon}
                  onChange={(e) => setBudgetHorizon(Number(e.target.value) as 6 | 12 | 36)}
                >
                  <option value={6}>6 months ({money(budgetProjection.sixMonths)})</option>
                  <option value={12}>1 year ({money(budgetProjection.oneYear)})</option>
                  <option value={36}>3 years ({money(budgetProjection.threeYears)})</option>
                </select>
              </label>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-neutral-300">
            Planned monthly contribution (₹)
            <input
              type="number"
              min="0"
              className={`${darkField} mt-1 font-display text-lg`}
              value={contribution}
              onChange={(e) => setContribution(Number(e.target.value))}
            />
          </label>
          <div>
            <p className="text-sm text-neutral-300">Priority</p>
            <div className="mt-1 flex gap-2">
              {(["High", "Medium", "Low"] as GoalPriority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`flex-1 rounded-2xl py-3 text-xs font-bold ${
                    priority === p
                      ? p === "High"
                        ? "bg-coral text-black"
                        : p === "Medium"
                        ? "bg-amber text-black"
                        : "bg-sage text-black"
                      : "bg-panel text-neutral-400"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="block text-sm text-neutral-300">
          Description (optional)
          <input
            className={`${darkField} mt-1`}
            placeholder="Why this goal matters to you"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-2xl bg-coral p-3 text-sm font-bold text-black">
            {error}
          </p>
        )}
      </section>

      <aside className="h-fit space-y-4 rounded-[2rem] bg-sage p-5 text-black">
        <h3 className="font-display text-xl">Plan Summary</h3>
        <div className="space-y-2 rounded-2xl border border-black/40 p-4 text-sm">
          <div className="flex justify-between">
            <span>Target amount</span>
            <span className="font-bold">{money(effectiveTarget)}</span>
          </div>
          <div className="flex justify-between">
            <span>Remaining</span>
            <span className="font-bold">{money(remaining)}</span>
          </div>
          {mode === "target" && (
            <div className="flex justify-between">
              <span>Required / mo</span>
              <span className="font-bold">{money(requiredMonthly)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Est. completion</span>
            <span className="font-bold">
              {estMonths === 0
                ? "Completed"
                : estMonths !== null
                ? formatProjectionDate(estMonths)
                : "No contribution"}
            </span>
          </div>
          <div className="flex justify-between border-t border-black/20 pt-2">
            <span>Available surplus</span>
            <span className="font-display">{money(availableMonthlySurplus)}/mo</span>
          </div>
        </div>

        <button type="submit" className="button w-full">
          {initialGoal ? "Save Goal Changes" : "Create Goal"}
        </button>
        <button type="button" onClick={onCancel} className="w-full text-sm underline">
          Cancel
        </button>
      </aside>
    </form>
  );
}

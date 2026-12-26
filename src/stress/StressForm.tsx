import { FormEvent, useState } from "react";
import { money } from "../finance";
import type {
  StressCategory,
  StressInput,
  StressSnapshot,
  UnexpectedExpenseInput,
} from "./types";

const darkField =
  "w-full rounded-2xl border border-neutral-700 bg-panel px-4 py-3 text-white outline-none focus:ring-2 focus:ring-white";

export function createDefaultStressInput(
  category: StressCategory,
  snapshot: StressSnapshot
): StressInput {
  switch (category) {
    case "job-loss":
      return {
        category: "job-loss",
        name: "3-Month Job Loss",
        currentIncome: snapshot.monthlyIncome,
        incomeLossPercent: 100,
        durationMonths: 3,
        essentialExpenses: snapshot.essentialExpenses,
        discretionaryExpenses: snapshot.discretionaryExpenses,
        mandatoryObligations: snapshot.monthlyEmis,
        recoveryIncome: snapshot.monthlyIncome,
      };
    case "salary-reduction":
      return {
        category: "salary-reduction",
        name: "30% Salary Reduction",
        currentIncome: snapshot.monthlyIncome,
        reductionPercent: 30,
        durationMonths: 6,
        isPermanent: false,
        essentialExpenses: snapshot.essentialExpenses,
        discretionaryExpenses: snapshot.discretionaryExpenses,
      };
    case "medical-emergency":
      return {
        category: "medical-emergency",
        name: "Medical Emergency",
        amount: 100000,
        paymentMonth: 1,
        isRecurring: false,
        recurringMonths: 2,
        insuranceReimbursement: 0,
        reimbursementMonth: 3,
      };
    case "unexpected-expense":
      return {
        category: "unexpected-expense",
        expenseCategory: "Vehicle repair",
        name: "Vehicle Repair",
        amount: 50000,
        paymentMonth: 1,
        isRecurring: false,
        recurringMonths: 2,
      };
    case "rent-increase":
      return {
        category: "rent-increase",
        name: "Rent Increase",
        currentRent: Math.round(snapshot.essentialExpenses * 0.5),
        increasePercent: 20,
        newRent: Math.round(snapshot.essentialExpenses * 0.5 * 1.2),
        effectiveMonth: 1,
        durationMonths: 12,
        isOngoing: true,
      };
    case "freelance-delay":
      return {
        category: "freelance-delay",
        name: "3-Month Freelance Payment Delay",
        expectedFreelanceIncome: Math.round(snapshot.monthlyIncome * 0.5),
        delayedAmountPerMonth: Math.round(snapshot.monthlyIncome * 0.5),
        delayDurationMonths: 3,
        otherIncome: Math.round(snapshot.monthlyIncome * 0.5),
        essentialExpenses: snapshot.essentialExpenses,
        mandatoryObligations: snapshot.monthlyEmis,
        recoverDelayedLumpSum: true,
      };
    case "custom-stress":
      return {
        category: "custom-stress",
        name: "Combined Financial Shock",
        durationMonths: 3,
        salaryReductionPercent: 30,
        rentOrExpenseIncrease: 5000,
        oneTimeUnexpectedExpense: 40000,
        oneTimeExpenseMonth: 1,
        essentialExpenses: snapshot.essentialExpenses,
        discretionaryExpenses: snapshot.discretionaryExpenses,
      };
  }
}

interface Props {
  input: StressInput;
  snapshot: StressSnapshot;
  onChange: (next: StressInput) => void;
  onSubmit: (valid: StressInput) => void;
  onBack: () => void;
}

export default function StressForm({
  input,
  snapshot,
  onChange,
  onSubmit,
  onBack,
}: Props) {
  const [error, setError] = useState("");

  const handleReset = () => {
    setError("");
    onChange(createDefaultStressInput(input.category, snapshot));
  };

  const validateAndSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!input.name.trim()) return setError("Enter a scenario name.");

    if (input.category === "job-loss") {
      if (!(input.durationMonths >= 1 && input.durationMonths <= 36))
        return setError("Unemployment duration must be between 1 and 36 months.");
      if (input.incomeLossPercent < 0 || input.incomeLossPercent > 100)
        return setError("Income loss percentage must be between 0% and 100%.");
      if (input.essentialExpenses < 0 || input.discretionaryExpenses < 0 || input.mandatoryObligations < 0)
        return setError("Expense and obligation values cannot be negative.");
    } else if (input.category === "salary-reduction") {
      if (input.reductionPercent <= 0 || input.reductionPercent > 100)
        return setError("Salary reduction must be between 1% and 100%.");
      if (!input.isPermanent && !(input.durationMonths >= 1))
        return setError("Duration must be at least 1 month.");
    } else if (input.category === "medical-emergency") {
      if (!(input.amount > 0)) return setError("Medical expense must be greater than ₹0.");
      if (input.paymentMonth < 1) return setError("Payment month must be at least 1.");
      if (input.insuranceReimbursement < 0)
        return setError("Reimbursement cannot be negative.");
      if (input.insuranceReimbursement > 0 && input.reimbursementMonth < input.paymentMonth)
        return setError("Reimbursement month cannot be before the payment month.");
    } else if (input.category === "unexpected-expense") {
      if (!(input.amount > 0)) return setError("Expense amount must be greater than ₹0.");
      if (input.paymentMonth < 1) return setError("Payment month must be at least 1.");
    } else if (input.category === "rent-increase") {
      if (input.newRent <= input.currentRent)
        return setError("New rent must be higher than current rent.");
      if (input.effectiveMonth < 1) return setError("Effective month must be at least 1.");
    } else if (input.category === "freelance-delay") {
      if (!(input.delayDurationMonths >= 1))
        return setError("Delay duration must be at least 1 month.");
      if (input.delayedAmountPerMonth > input.expectedFreelanceIncome)
        return setError("Delayed amount cannot exceed expected freelance income.");
    } else if (input.category === "custom-stress") {
      if (!(input.durationMonths >= 1)) return setError("Duration must be at least 1 month.");
      if (input.salaryReductionPercent < 0 || input.salaryReductionPercent > 100)
        return setError("Salary reduction must be between 0% and 100%.");
    }

    onSubmit(input);
  };

  const mandatoryBaseline = snapshot.essentialExpenses + snapshot.monthlyEmis;
  const baselineRunway =
    mandatoryBaseline > 0 ? snapshot.liquidSavings / mandatoryBaseline : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 text-sm text-neutral-400 hover:text-white"
          >
            ← Back to Stress Testing
          </button>
          <h1 className="font-display text-2xl sm:text-3xl">
            Configure Stress Scenario
          </h1>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="rounded-2xl bg-tile px-4 py-2 text-sm text-neutral-200 hover:bg-neutral-700"
        >
          Reset inputs
        </button>
      </div>

      <form onSubmit={validateAndSubmit} noValidate className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <section className="space-y-5 rounded-3xl bg-black p-5 sm:p-6">
          <label className="block text-sm text-neutral-300">
            Scenario name
            <input
              className={`${darkField} mt-1`}
              value={input.name}
              onChange={(e) => onChange({ ...input, name: e.target.value })}
            />
          </label>

          {/* A. JOB LOSS */}
          {input.category === "job-loss" && (
            <>
              <div>
                <p className="heading">Unemployment duration</p>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 6, 12].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        onChange({ ...input, durationMonths: m, name: `${m}-Month Job Loss` })
                      }
                      className={`rounded-full px-4 py-2 text-sm ${
                        input.durationMonths === m
                          ? "bg-white text-black font-semibold"
                          : "bg-tile text-neutral-300"
                      }`}
                    >
                      {m} {m === 1 ? "month" : "months"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-sm text-neutral-300">
                  Current income (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.currentIncome}
                    onChange={(e) => onChange({ ...input, currentIncome: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Income loss (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className={`${darkField} mt-1`}
                    value={input.incomeLossPercent}
                    onChange={(e) =>
                      onChange({ ...input, incomeLossPercent: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Custom duration (mo)
                  <input
                    type="number"
                    min="1"
                    max="36"
                    className={`${darkField} mt-1`}
                    value={input.durationMonths}
                    onChange={(e) =>
                      onChange({ ...input, durationMonths: Number(e.target.value) })
                    }
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Essential monthly expenses (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.essentialExpenses}
                    onChange={(e) =>
                      onChange({ ...input, essentialExpenses: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Discretionary monthly expenses (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.discretionaryExpenses}
                    onChange={(e) =>
                      onChange({ ...input, discretionaryExpenses: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Mandatory EMIs / obligations (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.mandatoryObligations}
                    onChange={(e) =>
                      onChange({ ...input, mandatoryObligations: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Expected recovery income (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.recoveryIncome}
                    onChange={(e) => onChange({ ...input, recoveryIncome: Number(e.target.value) })}
                  />
                </label>
              </div>
            </>
          )}

          {/* B. SALARY REDUCTION */}
          {input.category === "salary-reduction" && (
            <>
              <div>
                <p className="heading">Salary reduction percentage</p>
                <div className="flex flex-wrap gap-2">
                  {[10, 20, 30, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...input,
                          reductionPercent: pct,
                          name: `${pct}% Salary Reduction`,
                        })
                      }
                      className={`rounded-full px-4 py-2 text-sm ${
                        input.reductionPercent === pct
                          ? "bg-white text-black font-semibold"
                          : "bg-tile text-neutral-300"
                      }`}
                    >
                      -{pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-sm text-neutral-300">
                  Current income (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.currentIncome}
                    onChange={(e) => onChange({ ...input, currentIncome: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Reduction (%)
                  <input
                    type="number"
                    min="1"
                    max="100"
                    className={`${darkField} mt-1`}
                    value={input.reductionPercent}
                    onChange={(e) =>
                      onChange({ ...input, reductionPercent: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Duration (months)
                  <input
                    type="number"
                    min="1"
                    disabled={input.isPermanent}
                    className={`${darkField} mt-1 disabled:opacity-40`}
                    value={input.durationMonths}
                    onChange={(e) =>
                      onChange({ ...input, durationMonths: Number(e.target.value) })
                    }
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-sm text-neutral-200">
                <input
                  type="checkbox"
                  checked={input.isPermanent}
                  onChange={(e) => onChange({ ...input, isPermanent: e.target.checked })}
                  className="h-4 w-4 accent-coral"
                />
                Ongoing reduction (24+ months)
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Essential expenses (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.essentialExpenses}
                    onChange={(e) =>
                      onChange({ ...input, essentialExpenses: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Discretionary expenses (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.discretionaryExpenses}
                    onChange={(e) =>
                      onChange({ ...input, discretionaryExpenses: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
            </>
          )}

          {/* C. MEDICAL EMERGENCY */}
          {input.category === "medical-emergency" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Medical expense amount (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.amount || ""}
                    onChange={(e) => onChange({ ...input, amount: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Payment month (1 = next month)
                  <input
                    type="number"
                    min="1"
                    max="36"
                    className={`${darkField} mt-1`}
                    value={input.paymentMonth}
                    onChange={(e) => onChange({ ...input, paymentMonth: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Expected insurance reimbursement (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.insuranceReimbursement}
                    onChange={(e) =>
                      onChange({ ...input, insuranceReimbursement: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Reimbursement month
                  <input
                    type="number"
                    min={input.paymentMonth}
                    max="36"
                    className={`${darkField} mt-1`}
                    value={input.reimbursementMonth}
                    onChange={(e) =>
                      onChange({ ...input, reimbursementMonth: Number(e.target.value) })
                    }
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-neutral-200">
                  <input
                    type="checkbox"
                    checked={input.isRecurring}
                    onChange={(e) => onChange({ ...input, isRecurring: e.target.checked })}
                    className="h-4 w-4 accent-coral"
                  />
                  Recurring treatment expense
                </label>
                {input.isRecurring && (
                  <label className="flex items-center gap-2 text-sm text-neutral-300">
                    For months:
                    <input
                      type="number"
                      min="1"
                      max="24"
                      className="w-24 rounded-xl border border-neutral-700 bg-panel px-3 py-1.5 text-white"
                      value={input.recurringMonths}
                      onChange={(e) =>
                        onChange({ ...input, recurringMonths: Number(e.target.value) })
                      }
                    />
                  </label>
                )}
              </div>
            </>
          )}

          {/* D. UNEXPECTED MAJOR EXPENSE */}
          {input.category === "unexpected-expense" && (
            <>
              <div>
                <p className="heading">Expense category</p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      "Vehicle repair",
                      "Home repair",
                      "Emergency travel",
                      "Equipment replacement",
                      "Other unexpected cost",
                    ] as UnexpectedExpenseInput["expenseCategory"][]
                  ).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => onChange({ ...input, expenseCategory: cat, name: cat })}
                      className={`rounded-full px-4 py-2 text-sm ${
                        input.expenseCategory === cat
                          ? "bg-white text-black font-semibold"
                          : "bg-tile text-neutral-300"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Expense amount (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.amount || ""}
                    onChange={(e) => onChange({ ...input, amount: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Payment month (1 = immediate)
                  <input
                    type="number"
                    min="1"
                    max="36"
                    className={`${darkField} mt-1`}
                    value={input.paymentMonth}
                    onChange={(e) => onChange({ ...input, paymentMonth: Number(e.target.value) })}
                  />
                </label>
              </div>
            </>
          )}

          {/* E. RENT INCREASE */}
          {input.category === "rent-increase" && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-sm text-neutral-300">
                  Current monthly rent (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.currentRent}
                    onChange={(e) => {
                      const curr = Number(e.target.value);
                      onChange({
                        ...input,
                        currentRent: curr,
                        newRent: Math.round(curr * (1 + input.increasePercent / 100)),
                      });
                    }}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Increase (%)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.increasePercent}
                    onChange={(e) => {
                      const pct = Number(e.target.value);
                      onChange({
                        ...input,
                        increasePercent: pct,
                        newRent: Math.round(input.currentRent * (1 + pct / 100)),
                      });
                    }}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  New monthly rent (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.newRent}
                    onChange={(e) => onChange({ ...input, newRent: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Effective month
                  <input
                    type="number"
                    min="1"
                    className={`${darkField} mt-1`}
                    value={input.effectiveMonth}
                    onChange={(e) =>
                      onChange({ ...input, effectiveMonth: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="flex items-center gap-2 pt-7 text-sm text-neutral-200">
                  <input
                    type="checkbox"
                    checked={input.isOngoing}
                    onChange={(e) => onChange({ ...input, isOngoing: e.target.checked })}
                    className="h-4 w-4 accent-coral"
                  />
                  Ongoing rent increase
                </label>
              </div>
            </>
          )}

          {/* F. FREELANCE PAYMENT DELAY */}
          {input.category === "freelance-delay" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Expected freelance income (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.expectedFreelanceIncome}
                    onChange={(e) =>
                      onChange({ ...input, expectedFreelanceIncome: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Delayed amount per month (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.delayedAmountPerMonth}
                    onChange={(e) =>
                      onChange({ ...input, delayedAmountPerMonth: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Delay duration (months)
                  <input
                    type="number"
                    min="1"
                    max="24"
                    className={`${darkField} mt-1`}
                    value={input.delayDurationMonths}
                    onChange={(e) =>
                      onChange({ ...input, delayDurationMonths: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Other stable income (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.otherIncome}
                    onChange={(e) => onChange({ ...input, otherIncome: Number(e.target.value) })}
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-sm text-neutral-200">
                <input
                  type="checkbox"
                  checked={input.recoverDelayedLumpSum}
                  onChange={(e) =>
                    onChange({ ...input, recoverDelayedLumpSum: e.target.checked })
                  }
                  className="h-4 w-4 accent-sage"
                />
                Delayed lump sum is paid after the delay period ends
              </label>
            </>
          )}

          {/* G. CUSTOM STRESS SCENARIO */}
          {input.category === "custom-stress" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Stress duration (months)
                  <input
                    type="number"
                    min="1"
                    max="36"
                    className={`${darkField} mt-1`}
                    value={input.durationMonths}
                    onChange={(e) =>
                      onChange({ ...input, durationMonths: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Salary reduction (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className={`${darkField} mt-1`}
                    value={input.salaryReductionPercent}
                    onChange={(e) =>
                      onChange({ ...input, salaryReductionPercent: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Monthly rent / expense increase (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.rentOrExpenseIncrease}
                    onChange={(e) =>
                      onChange({ ...input, rentOrExpenseIncrease: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  One-time unexpected expense (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.oneTimeUnexpectedExpense}
                    onChange={(e) =>
                      onChange({ ...input, oneTimeUnexpectedExpense: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
            </>
          )}

          {error && (
            <p role="alert" className="rounded-2xl bg-coral p-3 text-sm font-bold text-black">
              {error}
            </p>
          )}
        </section>

        {/* Right-hand Resilience Context Panel (Sage card matching Module 1 & 2) */}
        <aside className="h-fit space-y-4 rounded-[2rem] bg-sage p-5 text-black">
          <h2 className="font-display text-xl">Resilience Baseline</h2>
          <div className="space-y-2 rounded-2xl border border-black/40 p-4 text-sm">
            <div className="flex justify-between">
              <span>Liquid savings</span>
              <span className="font-bold">{money(snapshot.liquidSavings)}</span>
            </div>
            <div className="flex justify-between">
              <span>Essential expenses</span>
              <span className="font-bold">{money(snapshot.essentialExpenses)}/mo</span>
            </div>
            <div className="flex justify-between">
              <span>Discretionary</span>
              <span className="font-bold">{money(snapshot.discretionaryExpenses)}/mo</span>
            </div>
            <div className="flex justify-between">
              <span>Mandatory EMIs</span>
              <span className="font-bold">{money(snapshot.monthlyEmis)}/mo</span>
            </div>
            <div className="flex justify-between border-t border-black/20 pt-2">
              <span>Baseline runway</span>
              <span className="font-display">{baselineRunway.toFixed(1)} mo</span>
            </div>
          </div>

          <button type="submit" className="button w-full">
            Run Stress Test
          </button>
          <p className="text-xs text-black/75">
            Simulates month-by-month cash depletion, funding shortfalls, goal delays, and
            post-stress recovery without modifying your Module 1 profile.
          </p>
        </aside>
      </form>
    </div>
  );
}

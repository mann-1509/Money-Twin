import { FormEvent, useState } from "react";
import { money } from "../finance";
import { calculateEMI, dateToMonthOffset, getDefaultDateString } from "./engine";
import type {
  CustomChangeItem,
  CustomScenarioInput,
  IncomeChangeInput,
  IncomeChangeType,
  LifestyleChangeInput,
  LifestyleChangeType,
  LoanEmiInput,
  LoanType,
  MajorPurchaseInput,
  ProfileSnapshot,
  PurchasePreset,
  SimulationCategory,
  SimulationInput,
} from "./types";

const purchasePresets: { label: PurchasePreset; defaultPrice: number }[] = [
  { label: "Laptop", defaultPrice: 120000 },
  { label: "Car", defaultPrice: 850000 },
  { label: "Phone", defaultPrice: 75000 },
  { label: "Furniture", defaultPrice: 45000 },
  { label: "Travel", defaultPrice: 60000 },
  { label: "Custom purchase", defaultPrice: 50000 },
];

const incomeTypes: IncomeChangeType[] = [
  "Salary increase",
  "Salary decrease",
  "New freelance income",
  "Additional income source",
  "Temporary loss of income",
];

const lifestyleTypes: LifestyleChangeType[] = [
  "Moving to a new house",
  "Rent increase",
  "Rent decrease",
  "Buying a vehicle",
  "Increased monthly spending",
  "Reduced monthly spending",
  "Other recurring expense",
];

const loanTypes: LoanType[] = [
  "Personal loan",
  "Education loan",
  "Home loan",
  "Vehicle loan",
];

export function createDefaultInput(
  category: SimulationCategory,
  snapshot: ProfileSnapshot
): SimulationInput {
  const today = getDefaultDateString(0);
  switch (category) {
    case "major-purchase":
      return {
        category: "major-purchase",
        preset: "Laptop",
        name: "New Laptop",
        price: 120000,
        paymentMethod: "full",
        downPayment: 20000,
        interestRate: 14,
        durationMonths: 12,
        purchaseDate: today,
      };
    case "income-change":
      return {
        category: "income-change",
        changeType: "Salary increase",
        description: "Annual salary raise",
        currentIncome: snapshot.monthlyIncome,
        newIncome: Math.round(snapshot.monthlyIncome * 1.15),
        effectiveDate: today,
        isTemporary: false,
        durationMonths: 6,
      };
    case "lifestyle-change":
      return {
        category: "lifestyle-change",
        changeType: "Moving to a new house",
        description: "Updated monthly housing & lifestyle",
        currentExpense: snapshot.monthlyExpenses,
        newExpense: snapshot.monthlyExpenses + 8000,
        effectiveDate: today,
        isTemporary: false,
        durationMonths: 12,
      };
    case "loan-emi":
      return {
        category: "loan-emi",
        loanType: "Personal loan",
        name: "Personal Loan",
        loanAmount: 300000,
        interestRate: 12,
        durationMonths: 24,
        processingFee: 3000,
        downPayment: 0,
        startDate: today,
      };
    case "custom":
      return {
        category: "custom",
        name: "Career Upgrade & Laptop",
        items: [
          {
            id: crypto.randomUUID(),
            kind: "purchase",
            label: "Buy a laptop",
            amount: 120000,
            paymentMethod: "full",
            startMonthOffset: 0,
          },
          {
            id: crypto.randomUUID(),
            kind: "income",
            label: "Monthly income increase",
            monthlyDelta: 10000,
            startMonthOffset: 0,
          },
          {
            id: crypto.randomUUID(),
            kind: "expense",
            label: "Monthly expense increase",
            monthlyDelta: 3000,
            startMonthOffset: 0,
          },
        ],
      };
  }
}

interface Props {
  input: SimulationInput;
  snapshot: ProfileSnapshot;
  onChange: (next: SimulationInput) => void;
  onSubmit: (validInput: SimulationInput) => void;
  onBack: () => void;
}

const darkField =
  "w-full rounded-2xl border border-neutral-700 bg-panel px-4 py-3 text-white outline-none focus:ring-2 focus:ring-white";

export default function SimulationForm({
  input,
  snapshot,
  onChange,
  onSubmit,
  onBack,
}: Props) {
  const [error, setError] = useState("");
  const [newItemKind, setNewItemKind] = useState<CustomChangeItem["kind"]>("purchase");

  const handleReset = () => {
    setError("");
    onChange(createDefaultInput(input.category, snapshot));
  };

  const validateAndSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (input.category === "major-purchase") {
      if (!input.name.trim()) return setError("Enter a purchase name.");
      if (!(input.price > 0)) return setError("Purchase price must be greater than ₹0.");
      if (!input.purchaseDate) return setError("Select a purchase date.");
      if (input.paymentMethod === "emi") {
        if (input.downPayment < 0 || input.downPayment >= input.price) {
          return setError("Down payment must be between ₹0 and less than the purchase price.");
        }
        if (input.interestRate < 0 || input.interestRate > 60) {
          return setError("Interest rate must be between 0% and 60%.");
        }
        if (!(input.durationMonths >= 1 && input.durationMonths <= 360)) {
          return setError("Loan duration must be between 1 and 360 months.");
        }
      }
    } else if (input.category === "income-change") {
      if (!input.description.trim()) return setError("Enter a short description.");
      if (input.currentIncome < 0 || input.newIncome < 0) {
        return setError("Income values cannot be negative.");
      }
      if (!input.effectiveDate) return setError("Select an effective date.");
      if (input.isTemporary && !(input.durationMonths >= 1)) {
        return setError("Temporary duration must be at least 1 month.");
      }
    } else if (input.category === "lifestyle-change") {
      if (!input.description.trim()) return setError("Enter a change description.");
      if (input.currentExpense < 0 || input.newExpense < 0) {
        return setError("Expense values cannot be negative.");
      }
      if (!input.effectiveDate) return setError("Select an effective date.");
      if (input.isTemporary && !(input.durationMonths >= 1)) {
        return setError("Temporary duration must be at least 1 month.");
      }
    } else if (input.category === "loan-emi") {
      if (!input.name.trim()) return setError("Enter a loan name.");
      if (!(input.loanAmount > 0)) return setError("Loan amount must be greater than ₹0.");
      if (input.downPayment < 0 || input.downPayment >= input.loanAmount) {
        return setError("Down payment must be less than the loan amount.");
      }
      if (input.interestRate < 0 || input.interestRate > 60) {
        return setError("Interest rate must be between 0% and 60%.");
      }
      if (!(input.durationMonths >= 1 && input.durationMonths <= 360)) {
        return setError("Loan duration must be between 1 and 360 months.");
      }
      if (input.processingFee < 0) return setError("Processing fee cannot be negative.");
    } else if (input.category === "custom") {
      if (!input.name.trim()) return setError("Enter a scenario name.");
      if (input.items.length === 0) {
        return setError("Add at least one financial change to simulate.");
      }
      for (const item of input.items) {
        if (!item.label.trim()) return setError("Every change item needs a label.");
        if ((item.kind === "purchase" || item.kind === "loan") && !((item.amount ?? 0) > 0)) {
          return setError(`"${item.label}" amount must be greater than ₹0.`);
        }
      }
    }

    onSubmit(input);
  };

  // Live preview metrics for the right-hand sage panel
  const estimatedEmi = (() => {
    if (input.category === "major-purchase" && input.paymentMethod === "emi") {
      return calculateEMI(
        Math.max(0, input.price - input.downPayment),
        input.interestRate,
        input.durationMonths
      );
    }
    if (input.category === "loan-emi") {
      return calculateEMI(
        Math.max(0, input.loanAmount - input.downPayment),
        input.interestRate,
        input.durationMonths
      );
    }
    return 0;
  })();

  const baselineSavings =
    snapshot.monthlyIncome -
    snapshot.monthlyExpenses -
    snapshot.monthlyEmis -
    snapshot.monthlyInvestments;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 text-sm text-neutral-400 hover:text-white"
          >
            ← Back to Simulation Lab
          </button>
          <h1 className="font-display text-2xl sm:text-3xl">
            {input.category === "major-purchase" && "Simulate Major Purchase"}
            {input.category === "income-change" && "Simulate Income Change"}
            {input.category === "lifestyle-change" && "Simulate Lifestyle Change"}
            {input.category === "loan-emi" && "Simulate Loan / EMI"}
            {input.category === "custom" && "Build Custom Scenario"}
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
          {/* A. MAJOR PURCHASE */}
          {input.category === "major-purchase" && (
            <>
              <div>
                <p className="heading">Choose purchase type</p>
                <div className="flex flex-wrap gap-2">
                  {purchasePresets.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...input,
                          preset: p.label,
                          name: p.label === "Custom purchase" ? "" : `New ${p.label}`,
                          price: p.defaultPrice,
                        } as MajorPurchaseInput)
                      }
                      className={`rounded-full px-4 py-2 text-sm ${
                        input.preset === p.label
                          ? "bg-white text-black"
                          : "bg-tile text-neutral-300 hover:text-white"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Purchase name
                  <input
                    className={`${darkField} mt-1`}
                    value={input.name}
                    placeholder="e.g. MacBook Pro"
                    onChange={(e) => onChange({ ...input, name: e.target.value })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Total purchase price (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.price || ""}
                    onChange={(e) => onChange({ ...input, price: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div>
                <p className="heading">Payment method</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onChange({ ...input, paymentMethod: "full" })}
                    className={`rounded-2xl border p-4 text-left ${
                      input.paymentMethod === "full"
                        ? "border-sage bg-sage text-black"
                        : "border-neutral-700 bg-panel text-neutral-300"
                    }`}
                  >
                    <p className="font-display text-sm">Full Payment</p>
                    <p className="mt-1 text-xs opacity-80">Pay upfront from savings</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...input, paymentMethod: "emi" })}
                    className={`rounded-2xl border p-4 text-left ${
                      input.paymentMethod === "emi"
                        ? "border-amber bg-amber text-black"
                        : "border-neutral-700 bg-panel text-neutral-300"
                    }`}
                  >
                    <p className="font-display text-sm">EMI / Financing</p>
                    <p className="mt-1 text-xs opacity-80">Split into monthly payments</p>
                  </button>
                </div>
              </div>

              {input.paymentMethod === "emi" && (
                <div className="grid gap-4 rounded-2xl bg-panel p-4 sm:grid-cols-3">
                  <label className="block text-sm text-neutral-300">
                    Down payment (₹)
                    <input
                      type="number"
                      min="0"
                      className={`${darkField} mt-1`}
                      value={input.downPayment || ""}
                      onChange={(e) =>
                        onChange({ ...input, downPayment: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label className="block text-sm text-neutral-300">
                    Interest rate (% p.a.)
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      className={`${darkField} mt-1`}
                      value={input.interestRate}
                      onChange={(e) =>
                        onChange({ ...input, interestRate: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label className="block text-sm text-neutral-300">
                    Loan duration (months)
                    <input
                      type="number"
                      min="1"
                      className={`${darkField} mt-1`}
                      value={input.durationMonths || ""}
                      onChange={(e) =>
                        onChange({ ...input, durationMonths: Number(e.target.value) })
                      }
                    />
                  </label>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Purchase date
                  <input
                    type="date"
                    className={`${darkField} mt-1`}
                    value={input.purchaseDate}
                    onChange={(e) => onChange({ ...input, purchaseDate: e.target.value })}
                  />
                </label>
                <div className="flex items-end">
                  <p className="text-xs text-neutral-400">
                    Starts {dateToMonthOffset(input.purchaseDate) === 0
                      ? "immediately (Month 0)"
                      : `in ${dateToMonthOffset(input.purchaseDate)} month(s)`}.
                    Change the date to simulate delaying this purchase.
                  </p>
                </div>
              </div>
            </>
          )}

          {/* B. INCOME CHANGE */}
          {input.category === "income-change" && (
            <>
              <div>
                <p className="heading">Income change type</p>
                <div className="flex flex-wrap gap-2">
                  {incomeTypes.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        let nextNew = input.newIncome;
                        if (t === "Temporary loss of income") nextNew = 0;
                        else if (t === "Salary increase")
                          nextNew = Math.round(input.currentIncome * 1.15);
                        else if (t === "Salary decrease")
                          nextNew = Math.round(input.currentIncome * 0.85);
                        else if (t === "New freelance income" || t === "Additional income source")
                          nextNew = input.currentIncome + 15000;
                        onChange({
                          ...input,
                          changeType: t,
                          description: t,
                          newIncome: nextNew,
                          isTemporary: t === "Temporary loss of income" ? true : input.isTemporary,
                        } as IncomeChangeInput);
                      }}
                      className={`rounded-full px-4 py-2 text-sm ${
                        input.changeType === t
                          ? "bg-white text-black"
                          : "bg-tile text-neutral-300 hover:text-white"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-sm text-neutral-300">
                Description
                <input
                  className={`${darkField} mt-1`}
                  value={input.description}
                  onChange={(e) => onChange({ ...input, description: e.target.value })}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Current monthly income (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.currentIncome}
                    onChange={(e) => onChange({ ...input, currentIncome: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  New monthly income (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.newIncome}
                    onChange={(e) => onChange({ ...input, newIncome: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Effective date
                  <input
                    type="date"
                    className={`${darkField} mt-1`}
                    value={input.effectiveDate}
                    onChange={(e) => onChange({ ...input, effectiveDate: e.target.value })}
                  />
                </label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 pt-6 text-sm text-neutral-200">
                    <input
                      type="checkbox"
                      checked={input.isTemporary}
                      onChange={(e) => onChange({ ...input, isTemporary: e.target.checked })}
                      className="h-4 w-4 accent-sage"
                    />
                    Temporary change
                  </label>
                  {input.isTemporary && (
                    <label className="block text-sm text-neutral-300">
                      Duration (months)
                      <input
                        type="number"
                        min="1"
                        className={`${darkField} mt-1`}
                        value={input.durationMonths || ""}
                        onChange={(e) =>
                          onChange({ ...input, durationMonths: Number(e.target.value) })
                        }
                      />
                    </label>
                  )}
                </div>
              </div>
            </>
          )}

          {/* C. LIFESTYLE CHANGE */}
          {input.category === "lifestyle-change" && (
            <>
              <div>
                <p className="heading">Lifestyle change type</p>
                <div className="flex flex-wrap gap-2">
                  {lifestyleTypes.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...input,
                          changeType: t,
                          description: t,
                        } as LifestyleChangeInput)
                      }
                      className={`rounded-full px-4 py-2 text-sm ${
                        input.changeType === t
                          ? "bg-white text-black"
                          : "bg-tile text-neutral-300 hover:text-white"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-sm text-neutral-300">
                Change description
                <input
                  className={`${darkField} mt-1`}
                  value={input.description}
                  onChange={(e) => onChange({ ...input, description: e.target.value })}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Current monthly expenses (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.currentExpense}
                    onChange={(e) =>
                      onChange({ ...input, currentExpense: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  New monthly expenses (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.newExpense}
                    onChange={(e) => onChange({ ...input, newExpense: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Effective date
                  <input
                    type="date"
                    className={`${darkField} mt-1`}
                    value={input.effectiveDate}
                    onChange={(e) => onChange({ ...input, effectiveDate: e.target.value })}
                  />
                </label>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 pt-6 text-sm text-neutral-200">
                    <input
                      type="checkbox"
                      checked={input.isTemporary}
                      onChange={(e) => onChange({ ...input, isTemporary: e.target.checked })}
                      className="h-4 w-4 accent-sage"
                    />
                    Temporary duration
                  </label>
                  {input.isTemporary && (
                    <label className="block text-sm text-neutral-300">
                      Duration (months)
                      <input
                        type="number"
                        min="1"
                        className={`${darkField} mt-1`}
                        value={input.durationMonths || ""}
                        onChange={(e) =>
                          onChange({ ...input, durationMonths: Number(e.target.value) })
                        }
                      />
                    </label>
                  )}
                </div>
              </div>
            </>
          )}

          {/* D. LOAN / EMI */}
          {input.category === "loan-emi" && (
            <>
              <div>
                <p className="heading">Loan type</p>
                <div className="flex flex-wrap gap-2">
                  {loanTypes.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...input,
                          loanType: t,
                          name: t,
                          interestRate: t === "Home loan" ? 8.7 : t === "Education loan" ? 9.5 : 12,
                        } as LoanEmiInput)
                      }
                      className={`rounded-full px-4 py-2 text-sm ${
                        input.loanType === t
                          ? "bg-white text-black"
                          : "bg-tile text-neutral-300 hover:text-white"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Loan name
                  <input
                    className={`${darkField} mt-1`}
                    value={input.name}
                    onChange={(e) => onChange({ ...input, name: e.target.value })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Total loan / asset amount (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1 font-display text-lg`}
                    value={input.loanAmount || ""}
                    onChange={(e) => onChange({ ...input, loanAmount: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block text-sm text-neutral-300">
                  Interest rate (% p.a.)
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    className={`${darkField} mt-1`}
                    value={input.interestRate}
                    onChange={(e) => onChange({ ...input, interestRate: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Duration (months)
                  <input
                    type="number"
                    min="1"
                    className={`${darkField} mt-1`}
                    value={input.durationMonths || ""}
                    onChange={(e) =>
                      onChange({ ...input, durationMonths: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Down payment (₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.downPayment || ""}
                    onChange={(e) => onChange({ ...input, downPayment: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-neutral-300">
                  Processing fees (optional, ₹)
                  <input
                    type="number"
                    min="0"
                    className={`${darkField} mt-1`}
                    value={input.processingFee || ""}
                    onChange={(e) => onChange({ ...input, processingFee: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm text-neutral-300">
                  Start date
                  <input
                    type="date"
                    className={`${darkField} mt-1`}
                    value={input.startDate}
                    onChange={(e) => onChange({ ...input, startDate: e.target.value })}
                  />
                </label>
              </div>
            </>
          )}

          {/* E. CUSTOM SCENARIO */}
          {input.category === "custom" && (
            <>
              <label className="block text-sm text-neutral-300">
                Scenario name
                <input
                  className={`${darkField} mt-1`}
                  value={input.name}
                  onChange={(e) => onChange({ ...input, name: e.target.value })}
                />
              </label>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="heading mb-0">Combined financial changes</p>
                  <div className="flex gap-2">
                    <select
                      aria-label="Change type to add"
                      className="rounded-xl border border-neutral-700 bg-panel px-3 py-2 text-sm text-white"
                      value={newItemKind}
                      onChange={(e) => setNewItemKind(e.target.value as CustomChangeItem["kind"])}
                    >
                      <option value="purchase">One-time / EMI Purchase</option>
                      <option value="income">Monthly Income Change</option>
                      <option value="expense">Monthly Expense Change</option>
                      <option value="loan">New Loan</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const nextItem: CustomChangeItem =
                          newItemKind === "purchase"
                            ? {
                                id: crypto.randomUUID(),
                                kind: "purchase",
                                label: "New purchase",
                                amount: 50000,
                                paymentMethod: "full",
                                startMonthOffset: 0,
                              }
                            : newItemKind === "loan"
                            ? {
                                id: crypto.randomUUID(),
                                kind: "loan",
                                label: "New loan",
                                amount: 200000,
                                interestRate: 12,
                                durationMonths: 24,
                                downPayment: 0,
                                startMonthOffset: 0,
                              }
                            : {
                                id: crypto.randomUUID(),
                                kind: newItemKind,
                                label:
                                  newItemKind === "income"
                                    ? "Income change"
                                    : "Expense change",
                                monthlyDelta: 5000,
                                startMonthOffset: 0,
                              };
                        onChange({
                          ...input,
                          items: [...input.items, nextItem],
                        } as CustomScenarioInput);
                      }}
                      className="rounded-xl bg-sage px-4 py-2 text-sm font-bold text-black"
                    >
                      + Add change
                    </button>
                  </div>
                </div>

                {input.items.map((item, idx) => (
                  <div key={item.id} className="space-y-3 rounded-2xl bg-panel p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-tile px-2.5 py-1 text-xs capitalize text-neutral-300">
                        {item.kind}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...input,
                            items: input.items.filter((_, i) => i !== idx),
                          })
                        }
                        className="rounded-lg bg-coral px-2.5 py-1 text-xs text-black"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-xs text-neutral-400">
                        Label
                        <input
                          className={`${darkField} mt-1 py-2 text-sm`}
                          value={item.label}
                          onChange={(e) => {
                            const next = [...input.items];
                            next[idx] = { ...item, label: e.target.value };
                            onChange({ ...input, items: next });
                          }}
                        />
                      </label>
                      {(item.kind === "purchase" || item.kind === "loan") && (
                        <label className="block text-xs text-neutral-400">
                          Amount (₹)
                          <input
                            type="number"
                            min="0"
                            className={`${darkField} mt-1 py-2 text-sm`}
                            value={item.amount ?? ""}
                            onChange={(e) => {
                              const next = [...input.items];
                              next[idx] = { ...item, amount: Number(e.target.value) };
                              onChange({ ...input, items: next });
                            }}
                          />
                        </label>
                      )}
                      {(item.kind === "income" || item.kind === "expense") && (
                        <label className="block text-xs text-neutral-400">
                          Monthly change (₹, +/-)
                          <input
                            type="number"
                            className={`${darkField} mt-1 py-2 text-sm`}
                            value={item.monthlyDelta ?? 0}
                            onChange={(e) => {
                              const next = [...input.items];
                              next[idx] = { ...item, monthlyDelta: Number(e.target.value) };
                              onChange({ ...input, items: next });
                            }}
                          />
                        </label>
                      )}
                      <label className="block text-xs text-neutral-400">
                        Starts in month (0 = now)
                        <input
                          type="number"
                          min="0"
                          className={`${darkField} mt-1 py-2 text-sm`}
                          value={item.startMonthOffset}
                          onChange={(e) => {
                            const next = [...input.items];
                            next[idx] = {
                              ...item,
                              startMonthOffset: Math.max(0, Number(e.target.value)),
                            };
                            onChange({ ...input, items: next });
                          }}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {error && (
            <p role="alert" className="rounded-2xl bg-coral p-3 text-sm font-bold text-black">
              {error}
            </p>
          )}
        </section>

        {/* Right-hand Live Preview & Action Panel (Sage card matching Module 1) */}
        <aside className="h-fit space-y-4 rounded-[2rem] bg-sage p-5 text-black">
          <h2 className="font-display text-xl">Simulation Setup</h2>
          <div className="space-y-2 rounded-2xl border border-black/40 p-4 text-sm">
            <div className="flex justify-between">
              <span>Baseline income</span>
              <span className="font-bold">{money(snapshot.monthlyIncome)}</span>
            </div>
            <div className="flex justify-between">
              <span>Baseline expenses</span>
              <span className="font-bold">{money(snapshot.monthlyExpenses)}</span>
            </div>
            <div className="flex justify-between">
              <span>Current savings</span>
              <span className="font-bold">{money(snapshot.liquidSavings)}</span>
            </div>
            <div className="flex justify-between border-t border-black/20 pt-2">
              <span>Monthly savings</span>
              <span className="font-display">{money(baselineSavings)}</span>
            </div>
          </div>

          {estimatedEmi > 0 && (
            <div className="rounded-2xl bg-amber p-4 text-black">
              <p className="text-xs font-semibold uppercase tracking-wide">Estimated Monthly EMI</p>
              <p className="mt-1 font-display text-2xl">{money(estimatedEmi)}</p>
              <p className="mt-1 text-xs">
                Reducing-balance calculation over{" "}
                {input.category === "major-purchase" || input.category === "loan-emi"
                  ? input.durationMonths
                  : 0}{" "}
                months
              </p>
            </div>
          )}

          <button type="submit" className="button w-full">
            Run Simulation
          </button>
          <p className="text-xs text-black/75">
            Compares your current financial baseline against this scenario across 6 months, 1 year,
            3 years, and 5 years.
          </p>
        </aside>
      </form>
    </div>
  );
}

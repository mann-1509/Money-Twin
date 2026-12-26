import type { Entry, Profile } from "./types";

const monthlyFactor: Record<string, number> = { Weekly: 52 / 12, Monthly: 1, Quarterly: 1 / 3, Yearly: 1 / 12, "One-time": 0 };

export const ESSENTIAL_CATEGORIES = new Set(["Housing", "Food", "Healthcare", "Utilities", "Education"]);

export const toMonthly = (entry: Entry) => {
  const amt = Number(entry?.amount);
  if (!Number.isFinite(amt) || amt < 0) return 0;
  return amt * (monthlyFactor[entry.frequency ?? "Monthly"] ?? 1);
};

const sum = (entries: Entry[] | undefined, value: (entry: Entry) => number) =>
  Array.isArray(entries)
    ? entries.reduce((total, entry) => {
        const v = value(entry);
        return total + (Number.isFinite(v) ? v : 0);
      }, 0)
    : 0;

export function summarize(profile: Partial<Profile> | null | undefined) {
  const income = Array.isArray(profile?.income) ? profile.income : [];
  const expenses = Array.isArray(profile?.expenses) ? profile.expenses : [];
  const assets = Array.isArray(profile?.assets) ? profile.assets : [];
  const liabilities = Array.isArray(profile?.liabilities) ? profile.liabilities : [];

  const totalAssets = sum(assets, (a) => a.amount);
  const totalLiabilities = sum(liabilities, (l) => l.amount);
  const monthlyIncome = sum(income, toMonthly);
  const monthlyExpenses = sum(expenses, toMonthly);
  const essentialExpenses = sum(expenses.filter((e) => ESSENTIAL_CATEGORIES.has(e.category)), toMonthly);
  const discretionaryExpenses = Math.max(0, monthlyExpenses - essentialExpenses);
  const emis = sum(liabilities, (l) => l.emi ?? 0);
  const investments = sum(assets, (a) => a.contribution ?? 0);
  const cashFlow = monthlyIncome - monthlyExpenses - emis;
  const savings = cashFlow - investments;
  const liquid = sum(assets.filter((a) => a.category === "Bank savings" || a.category === "Cash"), (a) => a.amount);
  const essentialOutflow = essentialExpenses + emis;

  return {
    totalAssets, totalLiabilities, monthlyIncome, monthlyExpenses, essentialExpenses, discretionaryExpenses, emis, investments, cashFlow, savings,
    netWorth: totalAssets - totalLiabilities,
    savingsRate: monthlyIncome ? (savings / monthlyIncome) * 100 : 0,
    emergencyMonths: essentialOutflow > 0 ? liquid / essentialOutflow : 0,
  };
}

export const byCategory = (expenses: Entry[]) =>
  Object.entries(expenses.reduce<Record<string, number>>((totals, e) => ({ ...totals, [e.category]: (totals[e.category] ?? 0) + toMonthly(e) }), {}))
    .map(([name, value]) => ({ name, value: Math.round(value) }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);

export const goalProgress = (goal: Entry) => (goal.amount ? Math.min(100, ((goal.saved ?? 0) / goal.amount) * 100) : 0);

let activeCurrency = "INR";

export function setDisplayCurrency(code: string) {
  activeCurrency = code || "INR";
}

export function getDisplayCurrency() {
  return activeCurrency;
}

export const money = (value: number) =>
  new Intl.NumberFormat(activeCurrency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency: activeCurrency,
    maximumFractionDigits: 0,
  }).format(value);

import type { Entry, Kind, Profile } from "./types";

const recurring = ["Monthly", "Weekly", "Quarterly", "Yearly", "One-time"];

export const schema: Record<Kind, { title: string; noun: string; categories: string[]; amountLabel: string; frequencies?: string[]; extras: { key: "emi" | "contribution" | "saved" | "date"; label: string }[] }> = {
  income: { title: "Income", noun: "income source", categories: ["Salary", "Freelance", "Business", "Investments", "Other"], amountLabel: "Amount", frequencies: recurring, extras: [] },
  expenses: { title: "Expenses", noun: "expense", categories: ["Housing", "Food", "Transport", "Shopping", "Education", "Healthcare", "Entertainment", "Utilities", "Other"], amountLabel: "Amount", frequencies: recurring, extras: [] },
  assets: { title: "Assets", noun: "asset", categories: ["Bank savings", "Cash", "Investments", "Property", "Other assets"], amountLabel: "Current value", extras: [{ key: "contribution", label: "Monthly investment" }] },
  liabilities: { title: "Liabilities", noun: "liability", categories: ["Personal loan", "Education loan", "Home loan", "Credit card debt", "Other"], amountLabel: "Outstanding balance", extras: [{ key: "emi", label: "Monthly EMI" }] },
  goals: { title: "Financial goals", noun: "goal", categories: ["Custom"], amountLabel: "Target amount", extras: [{ key: "saved", label: "Saved so far" }, { key: "date", label: "Target date" }] },
};

const entry = (id: string, name: string, category: string, amount: number, more: Partial<Entry> = {}): Entry => ({ id, name, category, amount, ...more });

export const sampleProfile: Profile = {
  income: [entry("i1", "Product designer salary", "Salary", 85000, { frequency: "Monthly" }), entry("i2", "Website projects", "Freelance", 18000, { frequency: "Monthly" })],
  expenses: [entry("e1", "Rent", "Housing", 22000, { frequency: "Monthly" }), entry("e2", "Groceries and dining", "Food", 12000, { frequency: "Monthly" }), entry("e3", "Fuel and cabs", "Transport", 5000, { frequency: "Monthly" }), entry("e4", "Electricity and internet", "Utilities", 4200, { frequency: "Monthly" }), entry("e5", "Online courses", "Education", 9000, { frequency: "Quarterly" })],
  assets: [entry("a1", "Savings account", "Bank savings", 240000), entry("a2", "Wallet cash", "Cash", 12000), entry("a3", "Index fund", "Investments", 320000, { contribution: 15000 })],
  liabilities: [entry("l1", "Study loan", "Education loan", 280000, { emi: 8500 }), entry("l2", "Credit card", "Credit card debt", 18000, { emi: 3000 })],
  goals: [entry("g1", "Emergency fund", "Custom", 300000, { saved: 240000, date: "2027-09-30" }), entry("g2", "New laptop", "Custom", 120000, { saved: 45000, date: "2027-06-30" })],
};

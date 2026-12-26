import { getDefaultDateString } from "./engine";
import type { ProfileSnapshot, SavedScenario } from "./types";

export const sampleDemoSnapshot: ProfileSnapshot = {
  capturedAt: "2026-12-26T00:00:00.000Z",
  label: "Sample Demo Profile",
  isSample: true,
  monthlyIncome: 60000,
  monthlyExpenses: 35000,
  monthlyEmis: 0,
  monthlyInvestments: 0,
  liquidSavings: 200000,
  investmentAssets: 0,
  otherAssets: 0,
  totalLiabilities: 0,
  goals: [
    {
      id: "sample-goal-1",
      name: "Save ₹5,00,000",
      category: "Custom",
      amount: 500000,
      saved: 200000,
      date: "2028-06-30",
    },
  ],
};

export const sampleLaptopOutright: SavedScenario = {
  id: "sample-laptop-outright",
  name: "Sample: Buy Laptop Outright (₹1,20,000)",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z",
  isSample: true,
  snapshot: sampleDemoSnapshot,
  input: {
    category: "major-purchase",
    preset: "Laptop",
    name: "Buy Laptop Outright",
    price: 120000,
    paymentMethod: "full",
    downPayment: 0,
    interestRate: 0,
    durationMonths: 12,
    purchaseDate: getDefaultDateString(0),
  },
};

export const sampleLaptopEmi: SavedScenario = {
  id: "sample-laptop-emi",
  name: "Sample: Buy Laptop on 12m EMI (₹1,20,000)",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z",
  isSample: true,
  snapshot: sampleDemoSnapshot,
  input: {
    category: "major-purchase",
    preset: "Laptop",
    name: "Buy Laptop on EMI",
    price: 120000,
    paymentMethod: "emi",
    downPayment: 20000,
    interestRate: 14,
    durationMonths: 12,
    purchaseDate: getDefaultDateString(0),
  },
};

export const sampleLaptopDelayed: SavedScenario = {
  id: "sample-laptop-delayed",
  name: "Sample: Delay Laptop Purchase by 6 Months",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z",
  isSample: true,
  snapshot: sampleDemoSnapshot,
  input: {
    category: "major-purchase",
    preset: "Laptop",
    name: "Delay Laptop by 6 Months",
    price: 120000,
    paymentMethod: "full",
    downPayment: 0,
    interestRate: 0,
    durationMonths: 12,
    purchaseDate: getDefaultDateString(6),
  },
};

export const sampleScenarios: SavedScenario[] = [
  sampleLaptopOutright,
  sampleLaptopEmi,
  sampleLaptopDelayed,
];

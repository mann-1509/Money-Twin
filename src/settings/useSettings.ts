import { useEffect, useState } from "react";
import { setDisplayCurrency } from "../finance";
import type { AppSettings } from "./types";

const SETTINGS_KEY = "moneytwin-settings";

export const defaultSettings: AppSettings = {
  profile: {
    fullName: "Demo User",
    email: "demo@moneytwin.local",
    avatarColor: "#8bbb8e",
    phone: "",
    country: "India",
    language: "English",
    timezone: "Asia/Kolkata (IST)",
    createdAt: "2026-12-26",
  },
  financial: {
    currency: "INR",
    emergencyFundMonths: 3,
    savingsPriority: "High",
    goalPriority: "Emergency First",
    monthlySavingsTarget: 25000,
    preferredHorizon: 36,
    reportingFrequency: "Monthly",
    riskPreference: "Balanced",
  },
  appearance: {
    theme: "dark",
    textSize: "standard",
    reducedMotion: false,
    improvedContrast: false,
  },
  notifications: {
    goalsMonthlyProgress: true,
    goalsMilestones: true,
    goalsDeadlines: true,
    goalsCompletion: true,
    activityMonthlySummary: true,
    activityHealthChanges: true,
    activityEmergencyProgress: true,
    activityEmiReminders: true,
    copilotRecommendations: true,
    copilotOptimizations: true,
    copilotSimInsights: false,
    frequency: "Daily digest",
  },
  copilot: {
    responseStyle: "Balanced",
    explanationStyle: "Simple explanations",
    moreCharts: true,
    permissions: {
      financialProfile: true,
      incomeAndExpenses: true,
      assetsAndLiabilities: true,
      financialGoals: true,
      savedSimulations: true,
      futureProjections: true,
      stressTestHistory: true,
    },
  },
  lastLocalBackupAt: null,
};

export function getStoredSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...defaultSettings,
      ...parsed,
      profile: { ...defaultSettings.profile, ...(parsed.profile ?? {}) },
      financial: { ...defaultSettings.financial, ...(parsed.financial ?? {}) },
      appearance: { ...defaultSettings.appearance, ...(parsed.appearance ?? {}) },
      notifications: {
        ...defaultSettings.notifications,
        ...(parsed.notifications ?? {}),
      },
      copilot: {
        ...defaultSettings.copilot,
        ...(parsed.copilot ?? {}),
        permissions: {
          ...defaultSettings.copilot.permissions,
          ...(parsed.copilot?.permissions ?? {}),
        },
      },
    };
  } catch {
    return defaultSettings;
  }
}

export function applyGlobalSettings(settings: AppSettings) {
  setDisplayCurrency(settings.financial.currency);

  if (typeof document === "undefined") return;
  const root = document.documentElement;

  // Theme
  const prefersLight =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: light)").matches;
  const isLight =
    settings.appearance.theme === "light" ||
    (settings.appearance.theme === "system" && prefersLight);
  root.classList.toggle("theme-light", isLight);

  // Accessibility
  root.classList.toggle("text-large", settings.appearance.textSize === "large");
  root.classList.toggle("reduced-motion", settings.appearance.reducedMotion);
  root.classList.toggle("high-contrast", settings.appearance.improvedContrast);
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => {
    const initial = getStoredSettings();
    applyGlobalSettings(initial);
    return initial;
  });

  useEffect(() => {
    applyGlobalSettings(settings);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      return;
    }
  }, [settings]);

  const updateSettings = (updater: (prev: AppSettings) => AppSettings) => {
    setSettings((prev) => updater(prev));
  };

  const resetPreferencesOnly = () => {
    setSettings(defaultSettings);
  };

  return {
    settings,
    updateSettings,
    resetPreferencesOnly,
  };
}

export type SettingsStore = ReturnType<typeof useSettings>;

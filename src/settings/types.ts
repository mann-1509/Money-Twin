import type { TimeHorizonMonths } from "../simulation/types";

export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP" | "JPY" | "CAD" | "AUD";
export type ThemeMode = "dark" | "light" | "system";
export type TextSizeMode = "standard" | "large";
export type RiskPreference = "Conservative" | "Balanced" | "Growth-oriented";
export type CopilotResponseStyle = "Concise" | "Balanced" | "Detailed";
export type CopilotExplanationStyle =
  | "Simple explanations"
  | "Detailed financial explanations"
  | "Step-by-step calculations";

export interface PersonalProfile {
  fullName: string;
  email: string;
  avatarColor: string;
  phone: string;
  country: string;
  language: string;
  timezone: string;
  createdAt: string;
}

export interface FinancialPreferences {
  currency: CurrencyCode;
  emergencyFundMonths: number;
  savingsPriority: "High" | "Medium" | "Low";
  goalPriority: "Emergency First" | "Balanced" | "Growth First";
  monthlySavingsTarget: number;
  preferredHorizon: TimeHorizonMonths;
  reportingFrequency: "Weekly" | "Monthly" | "Quarterly";
  riskPreference: RiskPreference;
}

export interface AppearanceSettings {
  theme: ThemeMode;
  textSize: TextSizeMode;
  reducedMotion: boolean;
  improvedContrast: boolean;
}

export interface NotificationSettings {
  goalsMonthlyProgress: boolean;
  goalsMilestones: boolean;
  goalsDeadlines: boolean;
  goalsCompletion: boolean;
  activityMonthlySummary: boolean;
  activityHealthChanges: boolean;
  activityEmergencyProgress: boolean;
  activityEmiReminders: boolean;
  copilotRecommendations: boolean;
  copilotOptimizations: boolean;
  copilotSimInsights: boolean;
  frequency: "Real-time (in-app)" | "Daily digest" | "Weekly summary";
}

export interface CopilotContextPermissions {
  financialProfile: boolean;
  incomeAndExpenses: boolean;
  assetsAndLiabilities: boolean;
  financialGoals: boolean;
  savedSimulations: boolean;
  futureProjections: boolean;
  stressTestHistory: boolean;
}

export interface CopilotPreferences {
  responseStyle: CopilotResponseStyle;
  explanationStyle: CopilotExplanationStyle;
  moreCharts: boolean;
  permissions: CopilotContextPermissions;
}

export interface AppSettings {
  profile: PersonalProfile;
  financial: FinancialPreferences;
  appearance: AppearanceSettings;
  notifications: NotificationSettings;
  copilot: CopilotPreferences;
  lastLocalBackupAt: string | null;
}

export type SettingsSectionId =
  | "dashboard"
  | "profile"
  | "financial"
  | "appearance"
  | "notifications"
  | "copilot"
  | "privacy"
  | "data"
  | "about";

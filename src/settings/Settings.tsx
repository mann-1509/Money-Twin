import { ChangeEvent, FormEvent, useState } from "react";
import coinLogo from "../assets/coin-logo.png";
import { sampleProfile } from "../schema";
import type { TimeHorizonMonths } from "../simulation/types";
import type { Kind } from "../types";
import { emptyProfile, type Store } from "../useProfile";
import {
  buildExportBundle,
  exportProfileToCSV,
  parseAndValidateImport,
  triggerFileDownload,
  type ImportValidationResult,
} from "./dataTransfer";
import type {
  CopilotExplanationStyle,
  CopilotResponseStyle,
  CurrencyCode,
  RiskPreference,
  SettingsSectionId,
} from "./types";
import type { SettingsStore } from "./useSettings";

const sections: {
  id: Exclude<SettingsSectionId, "dashboard">;
  title: string;
  desc: string;
  icon: string;
  tone: string;
}[] = [
  {
    id: "profile",
    title: "Personal Profile",
    desc: "Manage your demo account name, email, avatar, country, and timezone.",
    icon: "◔",
    tone: "bg-sage text-black",
  },
  {
    id: "financial",
    title: "Financial Preferences",
    desc: "Configure display currency, emergency target, savings target, and risk preference.",
    icon: "₹",
    tone: "bg-amber text-black",
  },
  {
    id: "appearance",
    title: "Appearance & Accessibility",
    desc: "Switch dark, light, or system theme, text size, contrast, and reduced motion.",
    icon: "◐",
    tone: "bg-violet text-white",
  },
  {
    id: "notifications",
    title: "Notifications",
    desc: "Control in-app goal, financial activity, and AI Copilot notification preferences.",
    icon: "◷",
    tone: "bg-coral text-black",
  },
  {
    id: "copilot",
    title: "AI Copilot Preferences",
    desc: "Customize response style, explanation depth, and data access permissions.",
    icon: "✦",
    tone: "bg-tile text-white",
  },
  {
    id: "privacy",
    title: "Privacy & Security",
    desc: "Review local storage scope, session API key status, and account data actions.",
    icon: "◈",
    tone: "bg-black text-white border border-neutral-800",
  },
  {
    id: "data",
    title: "Data Management",
    desc: "Export JSON/CSV, import validated files, backup locally, or reset demo data.",
    icon: "⇄",
    tone: "bg-sage text-black",
  },
  {
    id: "about",
    title: "About MoneyTwin",
    desc: "Product overview, version, terms, privacy summary, and acknowledgements.",
    icon: "ℹ",
    tone: "bg-black text-white border border-neutral-800",
  },
];

const darkField =
  "w-full rounded-2xl border border-neutral-700 bg-panel px-4 py-3 text-white outline-none focus:ring-2 focus:ring-white";

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-panel p-4">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-neutral-400">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`h-7 w-12 shrink-0 rounded-full p-1 transition ${
          checked ? "bg-sage" : "bg-neutral-700"
        }`}
      >
        <span
          className={`block h-5 w-5 rounded-full bg-black transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  );
}

interface Props {
  store: Store;
  settingsStore: SettingsStore;
}

export default function Settings({ store, settingsStore }: Props) {
  const { settings, updateSettings, resetPreferencesOnly } = settingsStore;
  const [section, setSection] = useState<SettingsSectionId>("dashboard");

  // Profile editing draft
  const [profileDraft, setProfileDraft] = useState(settings.profile);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileError, setProfileError] = useState("");

  // Import state
  const [importPreview, setImportPreview] = useState<ImportValidationResult | null>(null);
  const [importFilename, setImportFilename] = useState("");
  const [importStatus, setImportStatus] = useState("");

  // Confirmation modals
  const [confirmModal, setConfirmModal] = useState<
    null | "reset-demo" | "clear-prefs" | "delete-all"
  >(null);

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    setProfileError("");
    setProfileMsg("");
    if (!profileDraft.fullName.trim()) return setProfileError("Full name is required.");
    if (!profileDraft.email.includes("@")) return setProfileError("Enter a valid email address.");
    updateSettings((s) => ({ ...s, profile: profileDraft }));
    setProfileMsg("Profile changes saved.");
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus("");
    setImportFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const parsed = parseAndValidateImport(file.name, text, store.profile);
      setImportPreview(parsed);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const confirmImportRecords = () => {
    if (!importPreview) return;
    const toImport = importPreview.validRecords.filter((r) => !r.isDuplicate);
    toImport.forEach((rec) => store.save(rec.kind, rec.entry));
    setImportStatus(
      `Imported ${toImport.length} new record(s). Skipped ${importPreview.duplicateCount} duplicate(s).`
    );
    setImportPreview(null);
  };

  const handleExportJSON = () => {
    const bundle = buildExportBundle(store.profile, settings);
    triggerFileDownload(
      `moneytwin-export-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(bundle, null, 2),
      "application/json"
    );
    updateSettings((s) => ({ ...s, lastLocalBackupAt: new Date().toISOString() }));
  };

  const handleExportCSV = () => {
    const csv = exportProfileToCSV(store.profile);
    triggerFileDownload(
      `moneytwin-profile-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      "text/csv"
    );
  };

  const restoreDemoProfile = () => {
    const kinds: Kind[] = ["income", "expenses", "assets", "liabilities", "goals"];
    kinds.forEach((k) => {
      store.profile[k].forEach((e) => store.remove(k, e.id));
      sampleProfile[k].forEach((e) => store.save(k, { ...e }));
    });
    setConfirmModal(null);
  };

  const clearAllLocalRecords = () => {
    localStorage.removeItem("moneytwin-simulations");
    localStorage.removeItem("moneytwin-stress-scenarios");
    localStorage.removeItem("moneytwin-future-vision");
    localStorage.removeItem("moneytwin-copilot-threads");
    localStorage.removeItem("moneytwin-profile");
    sessionStorage.removeItem("moneytwin-gemini-key");
    store.replaceProfile(emptyProfile);
    resetPreferencesOnly();
    setConfirmModal(null);
  };

  const initials = settings.profile.fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {section !== "dashboard" && (
            <button
              type="button"
              onClick={() => setSection("dashboard")}
              className="mb-2 text-sm text-neutral-400 hover:text-white"
            >
              ← Back to Settings
            </button>
          )}
          <h1 className="font-display text-3xl sm:text-4xl">
            {section === "dashboard"
              ? "Settings & Personalization"
              : sections.find((s) => s.id === section)?.title}
          </h1>
          <p className="mt-1 text-sm text-neutral-300">
            Your financial twin. Your data. Your preferences.
          </p>
        </div>

        {/* Quick Section Pills when inside a sub-screen */}
        {section !== "dashboard" && (
          <div className="flex flex-wrap gap-1.5">
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`rounded-full px-3 py-1.5 text-xs ${
                  section === s.id ? "bg-white text-black font-bold" : "bg-black text-neutral-400"
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* DASHBOARD */}
      {section === "dashboard" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setProfileDraft(settings.profile);
                setProfileMsg("");
                setProfileError("");
                setSection(s.id);
              }}
              className={`flex flex-col justify-between rounded-3xl p-5 text-left transition hover:scale-[1.01] ${s.tone}`}
            >
              <div>
                <span className="inline-block text-2xl">{s.icon}</span>
                <h2 className="mt-3 font-display text-base">{s.title}</h2>
                <p className="mt-2 text-xs leading-relaxed opacity-85">{s.desc}</p>
              </div>
              <span className="mt-5 inline-block text-xs font-bold underline">
                Open →
              </span>
            </button>
          ))}
        </div>
      )}

      {/* 1. PERSONAL PROFILE */}
      {section === "profile" && (
        <form onSubmit={handleSaveProfile} className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <section className="space-y-4 rounded-3xl bg-black p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-lg bg-amber px-2.5 py-1 text-xs font-bold text-black">
                Local Demo Account
              </span>
              <span className="text-xs text-neutral-400">
                Created: {settings.profile.createdAt}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm text-neutral-300">
                Full name
                <input
                  className={`${darkField} mt-1`}
                  value={profileDraft.fullName}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, fullName: e.target.value })
                  }
                />
              </label>
              <label className="block text-sm text-neutral-300">
                Email address
                <input
                  type="email"
                  className={`${darkField} mt-1`}
                  value={profileDraft.email}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, email: e.target.value })
                  }
                />
              </label>
              <label className="block text-sm text-neutral-300">
                Phone number (optional)
                <input
                  className={`${darkField} mt-1`}
                  value={profileDraft.phone}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, phone: e.target.value })
                  }
                />
              </label>
              <label className="block text-sm text-neutral-300">
                Country
                <input
                  className={`${darkField} mt-1`}
                  value={profileDraft.country}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, country: e.target.value })
                  }
                />
              </label>
              <label className="block text-sm text-neutral-300">
                Preferred language
                <select
                  className={`${darkField} mt-1`}
                  value={profileDraft.language}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, language: e.target.value })
                  }
                >
                  <option>English</option>
                  <option>Hindi</option>
                </select>
              </label>
              <label className="block text-sm text-neutral-300">
                Time zone
                <input
                  className={`${darkField} mt-1`}
                  value={profileDraft.timezone}
                  onChange={(e) =>
                    setProfileDraft({ ...profileDraft, timezone: e.target.value })
                  }
                />
              </label>
            </div>

            {profileError && (
              <p className="rounded-2xl bg-coral p-3 text-xs font-bold text-black">
                {profileError}
              </p>
            )}
            {profileMsg && (
              <p className="rounded-2xl bg-leaf p-3 text-xs font-bold text-white">
                {profileMsg}
              </p>
            )}
          </section>

          <aside className="h-fit space-y-4 rounded-[2rem] bg-sage p-5 text-black">
            <div className="flex items-center gap-4">
              <div
                className="grid h-16 w-16 place-items-center rounded-2xl font-display text-xl text-black ring-2 ring-black/40"
                style={{ backgroundColor: profileDraft.avatarColor }}
              >
                {initials || "MT"}
              </div>
              <div>
                <p className="font-display text-base">{profileDraft.fullName || "Demo User"}</p>
                <p className="text-xs opacity-75">{profileDraft.email}</p>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold">Avatar color</p>
              <div className="flex gap-2">
                {["#8bbb8e", "#e2ac5b", "#e2805c", "#5347dc"].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Select avatar color ${c}`}
                    onClick={() => setProfileDraft({ ...profileDraft, avatarColor: c })}
                    className={`h-8 w-8 rounded-full border-2 ${
                      profileDraft.avatarColor === c ? "border-black" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <button type="submit" className="button w-full">
              Save Profile
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileDraft(settings.profile);
                setProfileError("");
                setProfileMsg("");
              }}
              className="w-full text-sm underline"
            >
              Cancel editing
            </button>
          </aside>
        </form>
      )}

      {/* 2. FINANCIAL PREFERENCES */}
      {section === "financial" && (
        <section className="space-y-5 rounded-3xl bg-black p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm text-neutral-300">
              Display currency (updates all modules)
              <select
                className={`${darkField} mt-1 font-display`}
                value={settings.financial.currency}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    financial: { ...s.financial, currency: e.target.value as CurrencyCode },
                  }))
                }
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="JPY">JPY (¥)</option>
                <option value="CAD">CAD ($)</option>
                <option value="AUD">AUD ($)</option>
              </select>
            </label>

            <label className="block text-sm text-neutral-300">
              Emergency fund target (months)
              <input
                type="number"
                min="1"
                max="24"
                className={`${darkField} mt-1`}
                value={settings.financial.emergencyFundMonths}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    financial: {
                      ...s.financial,
                      emergencyFundMonths: Math.max(1, Number(e.target.value)),
                    },
                  }))
                }
              />
            </label>

            <label className="block text-sm text-neutral-300">
              Monthly savings target
              <input
                type="number"
                min="0"
                className={`${darkField} mt-1`}
                value={settings.financial.monthlySavingsTarget}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    financial: {
                      ...s.financial,
                      monthlySavingsTarget: Math.max(0, Number(e.target.value)),
                    },
                  }))
                }
              />
            </label>

            <label className="block text-sm text-neutral-300">
              Preferred projection period
              <select
                className={`${darkField} mt-1`}
                value={settings.financial.preferredHorizon}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    financial: {
                      ...s.financial,
                      preferredHorizon: Number(e.target.value) as TimeHorizonMonths,
                    },
                  }))
                }
              >
                <option value={6}>6 months</option>
                <option value={12}>1 year</option>
                <option value={36}>3 years</option>
                <option value={60}>5 years</option>
              </select>
            </label>

            <label className="block text-sm text-neutral-300">
              Reporting frequency
              <select
                className={`${darkField} mt-1`}
                value={settings.financial.reportingFrequency}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    financial: {
                      ...s.financial,
                      reportingFrequency: e.target.value as "Weekly" | "Monthly" | "Quarterly",
                    },
                  }))
                }
              >
                <option>Weekly</option>
                <option>Monthly</option>
                <option>Quarterly</option>
              </select>
            </label>

            <label className="block text-sm text-neutral-300">
              Planning risk preference
              <select
                className={`${darkField} mt-1`}
                value={settings.financial.riskPreference}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    financial: {
                      ...s.financial,
                      riskPreference: e.target.value as RiskPreference,
                    },
                  }))
                }
              >
                <option>Conservative</option>
                <option>Balanced</option>
                <option>Growth-oriented</option>
              </select>
            </label>
          </div>

          <p className="rounded-2xl bg-panel p-4 text-xs text-neutral-400">
            Note: Currency changes update display formatting across all MoneyTwin modules without
            converting or altering your stored numerical amounts. Risk preference is a planning
            preference only, not a professional investment suitability assessment.
          </p>
        </section>
      )}

      {/* 3. APPEARANCE & ACCESSIBILITY */}
      {section === "appearance" && (
        <section className="space-y-4 rounded-3xl bg-black p-6">
          <div>
            <p className="heading">Theme</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["dark", "Dark Mode"],
                  ["light", "Light Mode"],
                  ["system", "System Default"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    updateSettings((s) => ({
                      ...s,
                      appearance: { ...s.appearance, theme: mode },
                    }))
                  }
                  className={`rounded-2xl px-5 py-3 text-sm font-semibold ${
                    settings.appearance.theme === mode
                      ? "bg-sage text-black"
                      : "bg-panel text-neutral-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="heading">Text Size</p>
            <div className="flex gap-2">
              {(
                [
                  ["standard", "Standard Text"],
                  ["large", "Larger Text"],
                ] as const
              ).map(([sz, label]) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() =>
                    updateSettings((s) => ({
                      ...s,
                      appearance: { ...s.appearance, textSize: sz },
                    }))
                  }
                  className={`rounded-2xl px-5 py-3 text-sm font-semibold ${
                    settings.appearance.textSize === sz
                      ? "bg-amber text-black"
                      : "bg-panel text-neutral-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Toggle
              label="Reduced motion"
              hint="Minimizes UI transitions and animations across all modules."
              checked={settings.appearance.reducedMotion}
              onChange={(v) =>
                updateSettings((s) => ({
                  ...s,
                  appearance: { ...s.appearance, reducedMotion: v },
                }))
              }
            />
            <Toggle
              label="Improved contrast"
              hint="Strengthens border and secondary text contrast."
              checked={settings.appearance.improvedContrast}
              onChange={(v) =>
                updateSettings((s) => ({
                  ...s,
                  appearance: { ...s.appearance, improvedContrast: v },
                }))
              }
            />
          </div>
        </section>
      )}

      {/* 4. NOTIFICATIONS */}
      {section === "notifications" && (
        <section className="space-y-4 rounded-3xl bg-black p-6">
          <div className="rounded-2xl bg-amber p-3 text-xs font-semibold text-black">
            Local Mode: Preferences are saved for in-app reminders. External email, push, and SMS
            delivery are not active without a connected notification backend.
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Toggle
              label="Goal monthly progress"
              checked={settings.notifications.goalsMonthlyProgress}
              onChange={(v) =>
                updateSettings((s) => ({
                  ...s,
                  notifications: { ...s.notifications, goalsMonthlyProgress: v },
                }))
              }
            />
            <Toggle
              label="Upcoming goal milestones"
              checked={settings.notifications.goalsMilestones}
              onChange={(v) =>
                updateSettings((s) => ({
                  ...s,
                  notifications: { ...s.notifications, goalsMilestones: v },
                }))
              }
            />
            <Toggle
              label="Monthly financial summary"
              checked={settings.notifications.activityMonthlySummary}
              onChange={(v) =>
                updateSettings((s) => ({
                  ...s,
                  notifications: { ...s.notifications, activityMonthlySummary: v },
                }))
              }
            />
            <Toggle
              label="Emergency fund & EMI alerts"
              checked={settings.notifications.activityEmiReminders}
              onChange={(v) =>
                updateSettings((s) => ({
                  ...s,
                  notifications: { ...s.notifications, activityEmiReminders: v },
                }))
              }
            />
            <Toggle
              label="AI Copilot recommendations"
              checked={settings.notifications.copilotRecommendations}
              onChange={(v) =>
                updateSettings((s) => ({
                  ...s,
                  notifications: { ...s.notifications, copilotRecommendations: v },
                }))
              }
            />
            <label className="block rounded-2xl bg-panel p-4 text-sm">
              Notification frequency
              <select
                className="mt-2 w-full rounded-xl border border-neutral-700 bg-black px-3 py-2 text-xs text-white"
                value={settings.notifications.frequency}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    notifications: {
                      ...s.notifications,
                      frequency: e.target.value as
                        | "Real-time (in-app)"
                        | "Daily digest"
                        | "Weekly summary",
                    },
                  }))
                }
              >
                <option>Real-time (in-app)</option>
                <option>Daily digest</option>
                <option>Weekly summary</option>
              </select>
            </label>
          </div>
        </section>
      )}

      {/* 5. AI COPILOT PREFERENCES & CONTEXT PERMISSIONS */}
      {section === "copilot" && (
        <section className="space-y-5 rounded-3xl bg-black p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-neutral-300">
              Response style
              <select
                className={`${darkField} mt-1`}
                value={settings.copilot.responseStyle}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    copilot: {
                      ...s.copilot,
                      responseStyle: e.target.value as CopilotResponseStyle,
                    },
                  }))
                }
              >
                <option>Concise</option>
                <option>Balanced</option>
                <option>Detailed</option>
              </select>
            </label>

            <label className="block text-sm text-neutral-300">
              Explanation style
              <select
                className={`${darkField} mt-1`}
                value={settings.copilot.explanationStyle}
                onChange={(e) =>
                  updateSettings((s) => ({
                    ...s,
                    copilot: {
                      ...s.copilot,
                      explanationStyle: e.target.value as CopilotExplanationStyle,
                    },
                  }))
                }
              >
                <option>Simple explanations</option>
                <option>Detailed financial explanations</option>
                <option>Step-by-step calculations</option>
              </select>
            </label>
          </div>

          <div>
            <h2 className="heading">Financial Context Permissions</h2>
            <p className="mb-3 text-xs text-neutral-400">
              Disabling a category prevents the AI Copilot from accessing or including that data in
              future requests.
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              {(
                [
                  ["financialProfile", "Financial profile"],
                  ["incomeAndExpenses", "Income and expenses"],
                  ["assetsAndLiabilities", "Assets and liabilities"],
                  ["financialGoals", "Financial goals"],
                  ["savedSimulations", "Saved simulations"],
                  ["futureProjections", "Future projections"],
                  ["stressTestHistory", "Stress-test history"],
                ] as const
              ).map(([key, label]) => (
                <Toggle
                  key={key}
                  label={label}
                  checked={settings.copilot.permissions[key]}
                  onChange={(v) =>
                    updateSettings((s) => ({
                      ...s,
                      copilot: {
                        ...s.copilot,
                        permissions: { ...s.copilot.permissions, [key]: v },
                      },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. PRIVACY & SECURITY */}
      {section === "privacy" && (
        <section className="space-y-4 rounded-3xl bg-black p-6">
          <div className="rounded-2xl bg-panel p-4 text-xs leading-relaxed text-neutral-300">
            <p className="font-bold text-white">Local Storage & Honest Security Notice</p>
            <p className="mt-1">
              MoneyTwin currently runs in local browser mode (<code className="text-sage">localStorage</code>{" "}
              for profile/preferences and <code className="text-sage">sessionStorage</code> for an
              optional Gemini API key). Client-side browser storage is not end-to-end encrypted.
              MoneyTwin never asks for banking passwords, UPI PINs, or OTPs.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportJSON}
              className="rounded-2xl bg-sage px-4 py-3 text-xs font-bold text-black"
            >
              Export Account Data (JSON)
            </button>
            <button
              type="button"
              onClick={() => setConfirmModal("delete-all")}
              className="rounded-2xl bg-coral px-4 py-3 text-xs font-bold text-black"
            >
              Delete Local Account Data
            </button>
          </div>
        </section>
      )}

      {/* 7. DATA MANAGEMENT */}
      {section === "data" && (
        <div className="space-y-5">
          {/* Export & Backup */}
          <section className="rounded-3xl bg-black p-6">
            <h2 className="heading">Export & Local Backup</h2>
            <p className="mb-4 text-xs text-neutral-400">
              Download your actual stored financial profile, goals, simulations, stress tests, and
              settings. Last local export backup:{" "}
              {settings.lastLocalBackupAt
                ? new Date(settings.lastLocalBackupAt).toLocaleString()
                : "Not yet created"}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportJSON}
                className="rounded-2xl bg-sage px-5 py-3 font-display text-xs text-black"
              >
                Export Full Backup (JSON)
              </button>
              <button
                type="button"
                onClick={handleExportCSV}
                className="rounded-2xl bg-amber px-5 py-3 font-display text-xs text-black"
              >
                Export Profile Records (CSV)
              </button>
            </div>
          </section>

          {/* Import */}
          <section className="rounded-3xl bg-black p-6">
            <h2 className="heading">Import Financial Data (CSV or JSON)</h2>
            <p className="mb-4 text-xs text-neutral-400">
              Files are validated and previewed before saving. Duplicate records are automatically
              flagged.
            </p>
            <input
              type="file"
              accept=".json,.csv"
              aria-label="Upload financial data file"
              onChange={handleFileUpload}
              className="block text-xs text-neutral-300 file:mr-4 file:rounded-xl file:border-0 file:bg-tile file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white"
            />

            {importStatus && (
              <p className="mt-3 rounded-2xl bg-leaf p-3 text-xs font-bold text-white">
                {importStatus}
              </p>
            )}

            {importPreview && (
              <div className="mt-4 space-y-3 rounded-2xl border border-neutral-800 bg-panel p-4">
                <p className="text-sm font-bold">Preview: {importFilename}</p>
                <p className="text-xs text-neutral-400">
                  Valid records: {importPreview.validRecords.length} · Duplicates skipped:{" "}
                  {importPreview.duplicateCount} · Errors: {importPreview.errors.length}
                </p>
                {importPreview.errors.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-xs text-coral">
                    {importPreview.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}
                {importPreview.validRecords.length > 0 && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={confirmImportRecords}
                      className="rounded-xl bg-sage px-4 py-2 text-xs font-bold text-black"
                    >
                      Confirm Import ({importPreview.validRecords.filter((r) => !r.isDuplicate).length} new)
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportPreview(null)}
                      className="rounded-xl bg-tile px-4 py-2 text-xs text-white"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Reset Demo Data & Clear Preferences */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl bg-black p-5">
              <h3 className="font-display text-base">Restore Sample Demo Data</h3>
              <p className="mt-1 text-xs text-neutral-400">
                Restores the built-in sample financial twin records. Export your real records
                first if you want to keep them.
              </p>
              <button
                type="button"
                onClick={() => setConfirmModal("reset-demo")}
                className="mt-4 rounded-xl bg-amber px-4 py-2 text-xs font-bold text-black"
              >
                Restore Sample Data
              </button>
            </div>
            <div className="rounded-3xl bg-black p-5">
              <h3 className="font-display text-base">Clear Preferences & Cache</h3>
              <p className="mt-1 text-xs text-neutral-400">
                Resets appearance, currency, and notification preferences to defaults without
                deleting your financial profile.
              </p>
              <button
                type="button"
                onClick={() => setConfirmModal("clear-prefs")}
                className="mt-4 rounded-xl bg-tile px-4 py-2 text-xs font-semibold text-white"
              >
                Reset Preferences
              </button>
            </div>
          </section>
        </div>
      )}

      {/* 8. ABOUT MONEYTWIN */}
      {section === "about" && (
        <section className="space-y-4 rounded-3xl bg-black p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-panel">
              <img
                src={coinLogo}
                alt="MoneyTwin logo"
                className="h-10 w-10 object-contain object-center"
                style={{ imageRendering: "pixelated" }}
              />
            </div>
            <div>
              <h2 className="font-display text-xl">MoneyTwin</h2>
              <p className="text-xs text-neutral-400">Version 1.0.0 · Your Financial Life. Simulated.</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-neutral-200">
            MoneyTwin is an AI-powered financial digital twin that helps users understand their
            current financial position, simulate financial decisions, explore possible futures, and
            build realistic financial plans.
          </p>
          <div className="grid gap-3 text-xs text-neutral-400 sm:grid-cols-2">
            <div className="rounded-2xl bg-panel p-4">
              <p className="font-bold text-white">Educational & Planning Notice</p>
              <p className="mt-1">
                All simulations, projections, and AI Copilot explanations are deterministic
                planning models for educational use—not certified financial or tax advice.
              </p>
            </div>
            <div className="rounded-2xl bg-panel p-4">
              <p className="font-bold text-white">Technology</p>
              <p className="mt-1">
                Built with React, TypeScript, Tailwind CSS, and Recharts.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-30 grid place-items-center bg-black/80 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-panel p-6">
            <h3 className="font-display text-lg">Confirm Action</h3>
            <p className="mt-2 text-sm text-neutral-300">
              {confirmModal === "reset-demo" &&
                "This will replace your current Module 1 profile records with the built-in sample demo data."}
              {confirmModal === "clear-prefs" &&
                "This will reset all theme, currency, and notification settings to defaults. Your financial records will stay intact."}
              {confirmModal === "delete-all" &&
                "This will clear all saved simulations, stress tests, Copilot history, and preferences from this browser."}
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                className="flex-1 rounded-2xl bg-coral py-3 text-sm font-bold text-black"
                onClick={() => {
                  if (confirmModal === "reset-demo") restoreDemoProfile();
                  else if (confirmModal === "clear-prefs") {
                    resetPreferencesOnly();
                    setConfirmModal(null);
                  } else clearAllLocalRecords();
                }}
              >
                Confirm
              </button>
              <button
                type="button"
                autoFocus
                className="button flex-1"
                onClick={() => setConfirmModal(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

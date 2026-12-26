import { useEffect, useState } from "react";
import { sampleProfile } from "./schema";
import type { Entry, Kind, Profile } from "./types";

export const PROFILE_STORAGE_KEY = "moneytwin-profile";

export const emptyProfile: Profile = {
  income: [],
  expenses: [],
  assets: [],
  liabilities: [],
  goals: [],
};

const KINDS: Kind[] = ["income", "expenses", "assets", "liabilities", "goals"];

const safeNonNeg = (val: unknown): number | undefined => {
  if (val === undefined || val === null || val === "") return undefined;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function sanitizeEntry(raw: unknown): Entry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === "string" ? obj.name.trim() : "";
  const amount = Number(obj.amount);
  if (!name || !Number.isFinite(amount) || amount < 0) return null;

  return {
    id: typeof obj.id === "string" && obj.id ? obj.id : crypto.randomUUID(),
    name,
    category: typeof obj.category === "string" && obj.category ? obj.category : "Other",
    amount,
    frequency: typeof obj.frequency === "string" ? obj.frequency : undefined,
    emi: safeNonNeg(obj.emi),
    contribution: safeNonNeg(obj.contribution),
    saved: safeNonNeg(obj.saved),
    date: typeof obj.date === "string" ? obj.date : undefined,
    priority:
      obj.priority === "Low" || obj.priority === "Medium" || obj.priority === "High"
        ? obj.priority
        : undefined,
    paused: typeof obj.paused === "boolean" ? obj.paused : undefined,
    completed: typeof obj.completed === "boolean" ? obj.completed : undefined,
    description: typeof obj.description === "string" ? obj.description : undefined,
    contributions: Array.isArray(obj.contributions) ? obj.contributions : undefined,
  };
}

export function parseAndNormalizeProfile(raw: string | null): Profile {
  if (raw === null) return sampleProfile;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return sampleProfile;
    }
    const obj = parsed as Record<string, unknown>;
    const normalized: Profile = {
      income: [],
      expenses: [],
      assets: [],
      liabilities: [],
      goals: [],
    };
    for (const kind of KINDS) {
      const list = obj[kind];
      if (Array.isArray(list)) {
        normalized[kind] = list
          .map(sanitizeEntry)
          .filter((e): e is Entry => e !== null);
      }
    }
    return normalized;
  } catch {
    return sampleProfile;
  }
}

const load = (): Profile => {
  try {
    return parseAndNormalizeProfile(localStorage.getItem(PROFILE_STORAGE_KEY));
  } catch {
    return sampleProfile;
  }
};

export function useProfile() {
  const [profile, setProfile] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      return;
    }
  }, [profile]);

  const save = (kind: Kind, entry: Entry) =>
    setProfile((current) => ({
      ...current,
      [kind]: current[kind].some((e) => e.id === entry.id)
        ? current[kind].map((e) => (e.id === entry.id ? entry : e))
        : [...current[kind], entry],
    }));

  const remove = (kind: Kind, id: string) =>
    setProfile((current) => ({
      ...current,
      [kind]: current[kind].filter((e) => e.id !== id),
    }));

  const replaceProfile = (next: Profile) => setProfile(next);

  return { profile, save, remove, replaceProfile };
}

export type Store = ReturnType<typeof useProfile>;

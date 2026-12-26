import { useEffect, useState } from "react";
import type { SavedStressScenario, StressInput, StressSnapshot } from "./types";

const STORAGE_KEY = "moneytwin-stress-scenarios";

function loadStressScenarios(): SavedStressScenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useStressScenarios() {
  const [scenarios, setScenarios] = useState<SavedStressScenario[]>(loadStressScenarios);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
    } catch {
      return;
    }
  }, [scenarios]);

  const saveScenario = (
    name: string,
    input: StressInput,
    snapshot: StressSnapshot,
    existingId?: string
  ): SavedStressScenario => {
    const now = new Date().toISOString();
    const existing = existingId ? scenarios.find((s) => s.id === existingId) : undefined;
    if (existing) {
      const updated: SavedStressScenario = {
        ...existing,
        name: name.trim() || existing.name,
        input,
        snapshot,
        updatedAt: now,
      };
      setScenarios((prev) =>
        prev.map((s) => (s.id === existingId ? updated : s))
      );
      return updated;
    }
    const created: SavedStressScenario = {
      id: crypto.randomUUID(),
      name: name.trim() || "Untitled Stress Test",
      createdAt: now,
      updatedAt: now,
      input,
      snapshot,
    };
    setScenarios((prev) => [created, ...prev]);
    return created;
  };

  const renameScenario = (id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setScenarios((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, name: trimmed, updatedAt: new Date().toISOString() } : s
      )
    );
  };

  const deleteScenario = (id: string) => {
    setScenarios((prev) => prev.filter((s) => s.id !== id));
  };

  const duplicateScenario = (id: string): SavedStressScenario | null => {
    const src = scenarios.find((s) => s.id === id);
    if (!src) return null;
    const now = new Date().toISOString();
    const copy: SavedStressScenario = {
      ...src,
      id: crypto.randomUUID(),
      name: `${src.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
      isSample: false,
    };
    setScenarios((prev) => [copy, ...prev]);
    return copy;
  };

  return {
    scenarios,
    saveScenario,
    renameScenario,
    deleteScenario,
    duplicateScenario,
  };
}

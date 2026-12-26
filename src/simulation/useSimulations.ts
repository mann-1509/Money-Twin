import { useEffect, useState } from "react";
import type { ProfileSnapshot, SavedScenario, SimulationInput } from "./types";

const STORAGE_KEY = "moneytwin-simulations";

const loadScenarios = (): SavedScenario[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export function useSimulations() {
  const [scenarios, setScenarios] = useState<SavedScenario[]>(loadScenarios);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
    } catch {
      return;
    }
  }, [scenarios]);

  const saveScenario = (
    name: string,
    input: SimulationInput,
    snapshot: ProfileSnapshot,
    existingId?: string
  ): SavedScenario => {
    const now = new Date().toISOString();
    const existing = existingId ? scenarios.find((s) => s.id === existingId) : undefined;
    if (existing) {
      const updatedItem: SavedScenario = {
        ...existing,
        name: name.trim() || existing.name,
        input,
        snapshot,
        updatedAt: now,
      };
      setScenarios((prev) =>
        prev.map((s) => (s.id === existingId ? updatedItem : s))
      );
      return updatedItem;
    }
    const created: SavedScenario = {
      id: crypto.randomUUID(),
      name: name.trim() || "Untitled Simulation",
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

  const duplicateScenario = (id: string): SavedScenario | null => {
    const source = scenarios.find((s) => s.id === id);
    if (!source) return null;
    const now = new Date().toISOString();
    const copy: SavedScenario = {
      ...source,
      id: crypto.randomUUID(),
      name: `${source.name} (Copy)`,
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

export type SimulationStore = ReturnType<typeof useSimulations>;

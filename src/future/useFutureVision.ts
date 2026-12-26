import { useEffect, useState } from "react";
import { getStoredSettings } from "../settings/useSettings";
import type { ProfileSnapshot, TimeHorizonMonths } from "../simulation/types";
import { createDefaultAssumptions } from "./engine";
import type {
  ForecastAssumptions,
  FutureVisionState,
  ScenarioPresetKey,
} from "./types";

const STORAGE_KEY = "moneytwin-future-vision";

function presetFromRisk(risk: string): ScenarioPresetKey {
  if (risk === "Conservative") return "conservative";
  if (risk === "Growth-oriented") return "optimistic";
  return "expected";
}

function loadInitialState(snapshot: ProfileSnapshot): FutureVisionState {
  const fin = getStoredSettings().financial;
  const defaults: FutureVisionState = {
    activePreset: presetFromRisk(fin.riskPreference),
    horizon: fin.preferredHorizon ?? 36,
    useSampleDemo: false,
    selectedSimulationId: null,
    extraGoalSavingsBoost: 0,
    assumptionsByPreset: createDefaultAssumptions(snapshot),
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<FutureVisionState>;
    return {
      ...defaults,
      ...parsed,
      assumptionsByPreset: {
        ...defaults.assumptionsByPreset,
        ...(parsed.assumptionsByPreset ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function useFutureVision(snapshot: ProfileSnapshot) {
  const [state, setState] = useState<FutureVisionState>(() => loadInitialState(snapshot));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      return;
    }
  }, [state]);

  const setActivePreset = (activePreset: ScenarioPresetKey) =>
    setState((s) => ({ ...s, activePreset }));

  const setHorizon = (horizon: TimeHorizonMonths) =>
    setState((s) => ({ ...s, horizon }));

  const setUseSampleDemo = (useSampleDemo: boolean) =>
    setState((s) => ({ ...s, useSampleDemo }));

  const setSelectedSimulationId = (selectedSimulationId: string | null) =>
    setState((s) => ({ ...s, selectedSimulationId }));

  const setExtraGoalSavingsBoost = (extraGoalSavingsBoost: number) =>
    setState((s) => ({ ...s, extraGoalSavingsBoost: Math.max(0, extraGoalSavingsBoost) }));

  const updatePresetAssumptions = (
    preset: ScenarioPresetKey,
    next: ForecastAssumptions
  ) =>
    setState((s) => ({
      ...s,
      assumptionsByPreset: {
        ...s.assumptionsByPreset,
        [preset]: next,
      },
    }));

  const restoreDefaultAssumptions = (targetSnapshot: ProfileSnapshot) =>
    setState((s) => ({
      ...s,
      assumptionsByPreset: createDefaultAssumptions(targetSnapshot),
    }));

  return {
    state,
    setActivePreset,
    setHorizon,
    setUseSampleDemo,
    setSelectedSimulationId,
    setExtraGoalSavingsBoost,
    updatePresetAssumptions,
    restoreDefaultAssumptions,
  };
}

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money } from "../finance";
import { extractBaselineSnapshot } from "../simulation/engine";
import MetricTooltip from "../simulation/MetricTooltip";
import { sampleDemoSnapshot, sampleScenarios } from "../simulation/sampleScenario";
import type { TimeHorizonMonths } from "../simulation/types";
import { useSimulations } from "../simulation/useSimulations";
import type { Store } from "../useProfile";
import { getPresetLabel, runFutureProjection } from "./engine";
import type { ForecastAssumptions, ScenarioPresetKey } from "./types";
import { useFutureVision } from "./useFutureVision";

type FutureTab = "overview" | "scenarios" | "goals" | "milestones";
type SeriesKey = "cashBalance" | "investmentBalance" | "totalAssets" | "totalLiabilities" | "netWorth";

const horizons: { label: string; months: TimeHorizonMonths }[] = [
  { label: "6 months", months: 6 },
  { label: "1 year", months: 12 },
  { label: "3 years", months: 36 },
  { label: "5 years", months: 60 },
];

const seriesMeta: { key: SeriesKey; label: string; color: string }[] = [
  { key: "cashBalance", label: "Savings", color: "#8bbb8e" },
  { key: "investmentBalance", label: "Investments", color: "#5347dc" },
  { key: "totalAssets", label: "Assets", color: "#ffffff" },
  { key: "totalLiabilities", label: "Liabilities", color: "#e2805c" },
  { key: "netWorth", label: "Net worth", color: "#e2ac5b" },
];

const presetOrder: ScenarioPresetKey[] = ["conservative", "expected", "optimistic"];

const formatAxis = (v: number) => {
  if (Math.abs(v) >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
  if (Math.abs(v) >= 1000) return `₹${(v / 1000).toFixed(0)}k`;
  return `₹${v}`;
};

const tooltipStyle = {
  background: "#e2ac5b",
  border: 0,
  borderRadius: 10,
  color: "#000",
};

interface Props {
  store: Store;
  onNavigate: (page: string) => void;
}

export default function FutureVision({ store, onNavigate }: Props) {
  const simStore = useSimulations();
  const realSnapshot = extractBaselineSnapshot(store.profile);
  const fv = useFutureVision(realSnapshot);
  const { state } = fv;

  const activeSnapshot = state.useSampleDemo ? sampleDemoSnapshot : realSnapshot;
  const allSimulations = [...simStore.scenarios, ...sampleScenarios];
  const appliedSim =
    allSimulations.find((s) => s.id === state.selectedSimulationId) ?? null;

  const [tab, setTab] = useState<FutureTab>("overview");
  const [visibleSeries, setVisibleSeries] = useState<SeriesKey[]>([
    "cashBalance",
    "investmentBalance",
    "netWorth",
  ]);

  // Editable draft assumptions for the active preset
  const activeAssumptions = state.assumptionsByPreset[state.activePreset];
  const [draftAssumptions, setDraftAssumptions] =
    useState<ForecastAssumptions>(activeAssumptions);

  useEffect(() => {
    setDraftAssumptions(state.assumptionsByPreset[state.activePreset]);
  }, [state.activePreset, state.assumptionsByPreset]);

  // Run primary projection (and baseline without Module 2 simulation if one is applied)
  const baselineProjection = runFutureProjection(
    activeSnapshot,
    state.activePreset,
    activeAssumptions,
    state.horizon,
    null,
    state.extraGoalSavingsBoost
  );

  const primaryProjection = appliedSim
    ? runFutureProjection(
        activeSnapshot,
        state.activePreset,
        activeAssumptions,
        state.horizon,
        appliedSim.input,
        state.extraGoalSavingsBoost
      )
    : baselineProjection;

  // Run all 3 scenarios for the Scenario Comparison view
  const threeScenarios = presetOrder.map((preset) =>
    runFutureProjection(
      activeSnapshot,
      preset,
      state.assumptionsByPreset[preset],
      state.horizon,
      appliedSim?.input ?? null,
      state.extraGoalSavingsBoost
    )
  );

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key]
    );
  };

  const currentPoint = primaryProjection.points[0];
  const endPoint = primaryProjection.endPoint;
  const nextGoal =
    primaryProjection.goals.find((g) => g.estimatedCompletionMonth !== 0) ??
    primaryProjection.goals[0] ??
    null;

  // Merged chart data for Baseline vs Simulated Net Worth overlay when a Simulation Lab scenario is active
  const mainChartData = primaryProjection.points.map((pt, idx) => ({
    ...pt,
    baselineNetWorth: baselineProjection.points[idx]?.netWorth ?? pt.netWorth,
  }));

  // Merged chart data for 3-Scenario Comparison
  const comparisonChartData = threeScenarios[0].points.map((pt, idx) => ({
    label: pt.label,
    conservative: threeScenarios[0].points[idx]?.netWorth ?? 0,
    expected: threeScenarios[1].points[idx]?.netWorth ?? 0,
    optimistic: threeScenarios[2].points[idx]?.netWorth ?? 0,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl sm:text-4xl">Future Vision</h1>
            {state.useSampleDemo && (
              <span className="rounded-lg bg-amber px-2.5 py-1 text-xs font-bold text-black">
                Sample Demo Data
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-300">
            See where your financial decisions could take you. Explore hypothetical 6-month to
            5-year futures based on explicit, editable assumptions.
          </p>
        </div>

        {/* Profile Source Toggle: Real Twin vs Sample Demo */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-black p-1.5">
          <button
            type="button"
            onClick={() => fv.setUseSampleDemo(false)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              !state.useSampleDemo ? "bg-sage text-black" : "text-neutral-400 hover:text-white"
            }`}
          >
            My Financial Twin
          </button>
          <button
            type="button"
            onClick={() => fv.setUseSampleDemo(true)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              state.useSampleDemo ? "bg-amber text-black" : "text-neutral-400 hover:text-white"
            }`}
          >
            Sample Demo (₹60k/mo)
          </button>
        </div>
      </div>

      {/* Controls Bar: Horizon, Scenario Preset, & Simulation Lab Overlay */}
      <div className="grid gap-3 rounded-3xl bg-black p-4 lg:grid-cols-[auto_1fr_auto] lg:items-center">
        {/* Time Horizon */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Forecast horizon">
          {horizons.map((h) => (
            <button
              key={h.months}
              type="button"
              onClick={() => fv.setHorizon(h.months)}
              className={`rounded-full px-3.5 py-1.5 text-xs ${
                state.horizon === h.months
                  ? "bg-white text-black font-bold"
                  : "bg-panel text-neutral-300 hover:text-white"
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>

        {/* Active Scenario Preset */}
        <div className="flex flex-wrap items-center gap-1.5 lg:justify-center">
          {presetOrder.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => fv.setActivePreset(p)}
              className={`rounded-full px-3.5 py-1.5 text-xs ${
                state.activePreset === p
                  ? p === "conservative"
                    ? "bg-coral text-black font-bold"
                    : p === "expected"
                    ? "bg-sage text-black font-bold"
                    : "bg-violet text-white font-bold"
                  : "bg-panel text-neutral-300 hover:text-white"
              }`}
            >
              {getPresetLabel(p)}
            </button>
          ))}
        </div>

        {/* Simulation Lab Integration */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Apply saved simulation"
            className="rounded-xl border border-neutral-700 bg-panel px-3 py-1.5 text-xs text-white outline-none focus:ring-2 focus:ring-white"
            value={state.selectedSimulationId ?? ""}
            onChange={(e) => fv.setSelectedSimulationId(e.target.value || null)}
          >
            <option value="">No Simulation Applied (Baseline)</option>
            {allSimulations.map((sim) => (
              <option key={sim.id} value={sim.id}>
                + {sim.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onNavigate("Simulation Lab")}
            className="rounded-xl bg-tile px-3 py-1.5 text-xs text-neutral-200 hover:bg-neutral-700"
          >
            Edit in Simulation Lab
          </button>
        </div>
      </div>

      {/* Sub-navigation Pill Tabs (matching Module 1) */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["overview", "Forecast Overview"],
            ["scenarios", "3-Scenario Comparison"],
            ["goals", "Goal Forecasting"],
            ["milestones", "Future Milestones"],
          ] as [FutureTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-5 py-2 text-sm ${
              tab === key ? "bg-white text-black font-semibold" : "bg-black text-neutral-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: FORECAST OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          {/* Top Summary Section */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <article className="rounded-3xl bg-black p-4">
              <p className="text-xs text-neutral-400">Current net worth</p>
              <p className="mt-2 font-display text-lg">{money(currentPoint.netWorth)}</p>
            </article>
            <article className="rounded-3xl bg-sage p-4 text-black">
              <p className="text-xs font-semibold">
                Projected net worth
                <MetricTooltip text="Estimated Assets minus Liabilities at the end of your selected horizon under the active scenario assumptions." />
              </p>
              <p className="mt-2 font-display text-xl">{money(endPoint.netWorth)}</p>
              <p className="mt-1 text-[11px] opacity-80">
                Real (inflation-adj.): {money(endPoint.realNetWorth)}
              </p>
            </article>
            <article className="rounded-3xl bg-black p-4">
              <p className="text-xs text-neutral-400">Projected cash savings</p>
              <p className="mt-2 font-display text-lg">{money(endPoint.cashBalance)}</p>
              <p className="mt-1 text-[11px] text-neutral-500">
                Investments: {money(endPoint.investmentBalance)}
              </p>
            </article>
            <article className="rounded-3xl bg-black p-4">
              <p className="text-xs text-neutral-400">Projected debt</p>
              <p className="mt-2 font-display text-lg">{money(endPoint.totalLiabilities)}</p>
              <p className="mt-1 text-[11px] text-neutral-500">
                From {money(currentPoint.totalLiabilities)} today
              </p>
            </article>
            <article className="rounded-3xl bg-black p-4">
              <p className="text-xs text-neutral-400">Next goal milestone</p>
              <p className="mt-2 font-bold text-sm truncate">
                {nextGoal ? nextGoal.goalName : "No goals set"}
              </p>
              <p className="mt-1 text-[11px] text-neutral-500">
                {nextGoal ? `${nextGoal.projectedProgressAtHorizon.toFixed(0)}% at horizon` : "Add in Financial Goals"}
              </p>
            </article>
            <article className="rounded-3xl bg-amber p-4 text-black">
              <p className="text-xs font-semibold">Est. goal completion</p>
              <p className="mt-2 font-display text-lg">
                {nextGoal ? nextGoal.estimatedCompletionDate : "—"}
              </p>
              <p className="mt-1 text-[11px] opacity-80">Hypothetical estimate</p>
            </article>
          </section>

          {/* Simulation Overlay Banner if active */}
          {appliedSim && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-violet p-4 text-white">
              <div>
                <p className="text-xs uppercase tracking-wide opacity-80">
                  Module 2 Simulation Active
                </p>
                <p className="font-display text-sm sm:text-base">
                  {appliedSim.name} · Net worth impact at {state.horizon}m:{" "}
                  {endPoint.netWorth - baselineProjection.endPoint.netWorth >= 0 ? "+" : "-"}
                  {money(Math.abs(endPoint.netWorth - baselineProjection.endPoint.netWorth))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => fv.setSelectedSimulationId(null)}
                className="rounded-xl bg-black/40 px-3 py-1.5 text-xs hover:bg-black/60"
              >
                Clear simulation
              </button>
            </div>
          )}

          {/* Main Financial Growth Chart + Assumptions Controls */}
          <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
            <section className="rounded-3xl bg-black p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="heading mb-0">
                    Projected Financial Growth ({getPresetLabel(state.activePreset)})
                  </h2>
                  <p className="mt-1 text-xs text-neutral-400">
                    Starts at your current position (“Now”) and projects month-by-month. Values
                    are illustrative, not guaranteed.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {seriesMeta.map((s) => {
                    const active = visibleSeries.includes(s.key);
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => toggleSeries(s.key)}
                        className={`rounded-full px-3 py-1 text-xs border ${
                          active
                            ? "border-white bg-panel text-white font-semibold"
                            : "border-neutral-800 bg-black text-neutral-500"
                        }`}
                      >
                        <span
                          className="mr-1.5 inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={mainChartData}>
                  <CartesianGrid stroke="#2a2a2a" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#888"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                  />
                  <YAxis
                    stroke="#888"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    tickFormatter={formatAxis}
                  />
                  <ReferenceLine
                    x="Now"
                    stroke="#555"
                    strokeDasharray="4 4"
                    label={{ value: "Current", fill: "#888", fontSize: 10, position: "top" }}
                  />
                  <Tooltip
                    formatter={(v: number) => money(v)}
                    labelFormatter={(label, payload) => {
                      const pt = payload?.[0]?.payload;
                      return pt ? `${label} (${pt.dateLabel})` : String(label);
                    }}
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: "#000" }}
                    labelStyle={{ color: "#000" }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {seriesMeta
                    .filter((s) => visibleSeries.includes(s.key))
                    .map((s) => (
                      <Line
                        key={s.key}
                        type="monotone"
                        dataKey={s.key}
                        name={s.label}
                        stroke={s.color}
                        strokeWidth={2.5}
                        dot={false}
                        isAnimationActive={false}
                      />
                    ))}
                  {appliedSim && (
                    <Line
                      type="monotone"
                      dataKey="baselineNetWorth"
                      name="Baseline Net Worth (No Sim)"
                      stroke="#888888"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </section>

            {/* Financial Forecast Controls (Editable Assumptions Panel) */}
            <aside className="h-fit space-y-3 rounded-[2rem] bg-sage p-5 text-black">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg">
                  {getPresetLabel(state.activePreset)} Assumptions
                </h2>
                <span className="rounded-lg bg-black/15 px-2 py-0.5 text-[10px] font-bold">
                  Editable
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="block">
                  Income growth (%/yr)
                  <input
                    type="number"
                    step="0.5"
                    className="field mt-1 py-2 text-sm font-bold"
                    value={draftAssumptions.annualIncomeGrowth}
                    onChange={(e) =>
                      setDraftAssumptions({
                        ...draftAssumptions,
                        annualIncomeGrowth: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="block">
                  Expense growth (%/yr)
                  <input
                    type="number"
                    step="0.5"
                    className="field mt-1 py-2 text-sm font-bold"
                    value={draftAssumptions.annualExpenseGrowth}
                    onChange={(e) =>
                      setDraftAssumptions({
                        ...draftAssumptions,
                        annualExpenseGrowth: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="block">
                  Invest. return (%/yr)
                  <input
                    type="number"
                    step="0.5"
                    className="field mt-1 py-2 text-sm font-bold"
                    value={draftAssumptions.annualInvestmentReturn}
                    onChange={(e) =>
                      setDraftAssumptions({
                        ...draftAssumptions,
                        annualInvestmentReturn: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="block">
                  Inflation rate (%/yr)
                  <input
                    type="number"
                    step="0.5"
                    className="field mt-1 py-2 text-sm font-bold"
                    value={draftAssumptions.inflationRate}
                    onChange={(e) =>
                      setDraftAssumptions({
                        ...draftAssumptions,
                        inflationRate: Number(e.target.value),
                      })
                    }
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="block">
                  Monthly invest. (₹)
                  <input
                    type="number"
                    min="0"
                    className="field mt-1 py-2 text-sm font-bold"
                    value={draftAssumptions.monthlyInvestmentContribution}
                    onChange={(e) =>
                      setDraftAssumptions({
                        ...draftAssumptions,
                        monthlyInvestmentContribution: Math.max(0, Number(e.target.value)),
                      })
                    }
                  />
                </label>
                <label className="block">
                  Extra income (₹/mo)
                  <input
                    type="number"
                    min="0"
                    className="field mt-1 py-2 text-sm font-bold"
                    value={draftAssumptions.additionalMonthlyIncome}
                    onChange={(e) =>
                      setDraftAssumptions({
                        ...draftAssumptions,
                        additionalMonthlyIncome: Math.max(0, Number(e.target.value)),
                      })
                    }
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="block">
                  Planned expense (₹)
                  <input
                    type="number"
                    min="0"
                    className="field mt-1 py-2 text-sm font-bold"
                    value={draftAssumptions.plannedMajorExpenseAmount}
                    onChange={(e) =>
                      setDraftAssumptions({
                        ...draftAssumptions,
                        plannedMajorExpenseAmount: Math.max(0, Number(e.target.value)),
                      })
                    }
                  />
                </label>
                <label className="block">
                  In month #
                  <input
                    type="number"
                    min="1"
                    max="60"
                    className="field mt-1 py-2 text-sm font-bold"
                    value={draftAssumptions.plannedMajorExpenseMonth}
                    onChange={(e) =>
                      setDraftAssumptions({
                        ...draftAssumptions,
                        plannedMajorExpenseMonth: Math.max(1, Number(e.target.value)),
                      })
                    }
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() =>
                  fv.updatePresetAssumptions(state.activePreset, draftAssumptions)
                }
                className="button w-full"
              >
                Apply Changes
              </button>
              <div className="flex justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setDraftAssumptions(activeAssumptions)}
                  className="underline"
                >
                  Reset edits
                </button>
                <button
                  type="button"
                  onClick={() => fv.restoreDefaultAssumptions(activeSnapshot)}
                  className="underline"
                >
                  Restore defaults
                </button>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* TAB 2: THREE FUTURE SCENARIOS COMPARISON */}
      {tab === "scenarios" && (
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-3">
            {threeScenarios.map((sc) => {
              const tone =
                sc.preset === "conservative"
                  ? "border-coral/60"
                  : sc.preset === "expected"
                  ? "border-sage/60"
                  : "border-violet/60";
              const badge =
                sc.preset === "conservative"
                  ? "bg-coral text-black"
                  : sc.preset === "expected"
                  ? "bg-sage text-black"
                  : "bg-violet text-white";
              const firstGoal = sc.goals[0];

              return (
                <article
                  key={sc.preset}
                  className={`rounded-3xl border bg-black p-5 ${tone}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`rounded-xl px-3 py-1 text-xs font-bold ${badge}`}>
                      {getPresetLabel(sc.preset)}
                    </span>
                    <span className="text-xs text-neutral-400">
                      +{sc.assumptions.annualIncomeGrowth}% inc / +{sc.assumptions.annualExpenseGrowth}% exp
                    </span>
                  </div>

                  <p className="mt-4 text-xs text-neutral-400">
                    Projected net worth ({state.horizon}m)
                  </p>
                  <p className="font-display text-2xl">{money(sc.endPoint.netWorth)}</p>

                  <dl className="mt-4 space-y-2 border-t border-neutral-800 pt-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-neutral-400">Cash savings</dt>
                      <dd className="font-bold">{money(sc.endPoint.cashBalance)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-neutral-400">Investments ({sc.assumptions.annualInvestmentReturn}%)</dt>
                      <dd className="font-bold">{money(sc.endPoint.investmentBalance)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-neutral-400">Outstanding debt</dt>
                      <dd className="font-bold">{money(sc.endPoint.totalLiabilities)}</dd>
                    </div>
                    {firstGoal && (
                      <div className="flex justify-between">
                        <dt className="text-neutral-400">{firstGoal.goalName}</dt>
                        <dd className="font-bold">{firstGoal.estimatedCompletionDate}</dd>
                      </div>
                    )}
                  </dl>
                </article>
              );
            })}
          </div>

          <section className="rounded-3xl bg-black p-5">
            <h2 className="heading">Conservative vs Expected vs Optimistic Net Worth</h2>
            <p className="mb-4 text-xs text-neutral-400">
              Hypothetical planning scenarios based on your configured growth rates — not guaranteed
              financial predictions.
            </p>
            <ResponsiveContainer width="100%" height={290}>
              <LineChart data={comparisonChartData}>
                <CartesianGrid stroke="#2a2a2a" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#888" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis
                  stroke="#888"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  tickFormatter={formatAxis}
                />
                <Tooltip
                  formatter={(v: number) => money(v)}
                  contentStyle={tooltipStyle}
                  itemStyle={{ color: "#000" }}
                  labelStyle={{ color: "#000" }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="conservative"
                  name="Conservative"
                  stroke="#e2805c"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="expected"
                  name="Expected"
                  stroke="#8bbb8e"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="optimistic"
                  name="Optimistic"
                  stroke="#5347dc"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </section>
        </div>
      )}

      {/* TAB 3: FINANCIAL GOAL FORECASTING */}
      {tab === "goals" && (
        <div className="space-y-6">
          {/* Interactive "What if I save ₹5,000 more every month?" Booster */}
          <section className="rounded-[2rem] bg-amber p-5 text-black">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl">
                  “What if I save more every month?”
                </h2>
                <p className="mt-1 text-xs">
                  Test increasing your monthly savings to see how much sooner your goals finish.
                  Available monthly savings are allocated sequentially across goals so the same
                  rupee is never double-counted.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[0, 5000, 10000, 15000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => fv.setExtraGoalSavingsBoost(amt)}
                    className={`rounded-2xl px-4 py-2 font-display text-xs ${
                      state.extraGoalSavingsBoost === amt
                        ? "bg-black text-white"
                        : "bg-black/15 text-black hover:bg-black/25"
                    }`}
                  >
                    {amt === 0 ? "Baseline (₹0)" : `+${money(amt)}/mo`}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {primaryProjection.goals.length === 0 ? (
            <div className="rounded-3xl bg-black p-8 text-center">
              <p className="font-display text-base text-neutral-300">No financial goals yet</p>
              <p className="mt-1 text-sm text-neutral-500">
                Add goals in Module 1 (Financial Goals) or switch to Sample Demo above to forecast
                goal completion dates.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("Financial Goals")}
                className="mt-4 rounded-2xl bg-sage px-4 py-2 text-xs font-bold text-black"
              >
                Go to Financial Goals
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {primaryProjection.goals.map((g) => (
                <article key={g.goalId} className="rounded-3xl bg-black p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg">{g.goalName}</h3>
                      <p className="text-xs text-neutral-400">
                        Target {money(g.targetAmount)} · Saved {money(g.savedSoFar)}
                      </p>
                    </div>
                    <span className="rounded-xl bg-sage px-3 py-1 text-xs font-bold text-black">
                      {g.estimatedCompletionDate}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-xs text-neutral-400">
                      <span>Current: {g.progressPercent.toFixed(0)}%</span>
                      <span>
                        Projected ({state.horizon}m): {g.projectedProgressAtHorizon.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-tile">
                      <div
                        className="h-2.5 rounded-full bg-sage"
                        style={{ width: `${g.projectedProgressAtHorizon}%` }}
                      />
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-panel p-3 text-xs">
                    <div>
                      <dt className="text-neutral-400">Remaining</dt>
                      <dd className="mt-0.5 font-display text-sm">{money(g.remainingAmount)}</dd>
                    </div>
                    <div>
                      <dt className="text-neutral-400">Allocated / mo</dt>
                      <dd className="mt-0.5 font-display text-sm">
                        {money(g.allocatedMonthlyContribution)}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: FUTURE MILESTONES */}
      {tab === "milestones" && (
        <section className="rounded-3xl bg-black p-5">
          <h2 className="heading">Projected Financial Milestones</h2>
          <p className="mb-5 text-xs text-neutral-400">
            Calculated directly from your {getPresetLabel(state.activePreset)} projection engine.
          </p>
          <ul className="space-y-3">
            {primaryProjection.milestones.map((ms) => {
              const statusBadge =
                ms.status === "achieved"
                  ? "bg-leaf text-white"
                  : ms.status === "projected"
                  ? "bg-sage text-black"
                  : "bg-tile text-neutral-300";
              const statusText =
                ms.status === "achieved"
                  ? "Achieved"
                  : ms.status === "projected"
                  ? `Within ${state.horizon}m`
                  : "Later / 10+ yrs";

              return (
                <li
                  key={ms.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-panel p-4"
                >
                  <div>
                    <p className="font-bold text-sm">{ms.name}</p>
                    <p className="mt-0.5 text-xs text-neutral-400">
                      Expected: {ms.expectedDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-sm">
                      {money(ms.projectedAmount)}
                    </span>
                    <span className={`rounded-xl px-3 py-1 text-xs font-bold ${statusBadge}`}>
                      {statusText}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

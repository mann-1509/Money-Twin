import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money } from "../finance";
import { getCategoryLabel, getScenarioTitle, simulateScenario } from "./engine";
import MetricTooltip from "./MetricTooltip";
import type { ProfileSnapshot, SimulationInput, TimeHorizonMonths } from "./types";

const horizons: { label: string; months: TimeHorizonMonths }[] = [
  { label: "6 months", months: 6 },
  { label: "1 year", months: 12 },
  { label: "3 years", months: 36 },
  { label: "5 years", months: 60 },
];

const tooltipStyle = {
  background: "#e2ac5b",
  border: 0,
  borderRadius: 10,
  color: "#000",
};

const formatAxis = (v: number) => {
  if (Math.abs(v) >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
  if (Math.abs(v) >= 1000) return `₹${(v / 1000).toFixed(0)}k`;
  return `₹${v}`;
};

const signedMoney = (v: number) => {
  if (v > 0) return `+${money(v)}`;
  if (v < 0) return `-${money(Math.abs(v))}`;
  return money(0);
};

interface Props {
  input: SimulationInput;
  snapshot: ProfileSnapshot;
  scenarioName: string;
  isSaved: boolean;
  onEditInputs: () => void;
  onSave: (name: string) => void;
  onOpenCompare: () => void;
  onBackToLab: () => void;
}

export default function SimulationResults({
  input,
  snapshot,
  scenarioName,
  isSaved,
  onEditInputs,
  onSave,
  onOpenCompare,
  onBackToLab,
}: Props) {
  const [horizon, setHorizon] = useState<TimeHorizonMonths>(12);
  const [saveName, setSaveName] = useState(scenarioName || getScenarioTitle(input));
  const [justSaved, setJustSaved] = useState(false);

  const result = simulateScenario(snapshot, input, horizon);
  const { baselineEnd, simulatedEnd, impact, goals } = result;

  // Merge baseline and simulated series for Recharts
  const chartSeries = result.baseline.map((b, idx) => {
    const s = result.simulated[idx];
    return {
      label: b.label,
      baselineSavings: b.cashBalance,
      simulatedSavings: s.cashBalance,
      baselineNetWorth: b.netWorth,
      simulatedNetWorth: s.netWorth,
    };
  });

  const cashFlowComparison = [
    {
      metric: "Income",
      Baseline: baselineEnd.income,
      Simulated: simulatedEnd.income,
    },
    {
      metric: "Expenses",
      Baseline: baselineEnd.expenses,
      Simulated: simulatedEnd.expenses,
    },
    {
      metric: "EMIs",
      Baseline: baselineEnd.emis,
      Simulated: simulatedEnd.emis,
    },
    {
      metric: "Monthly Savings",
      Baseline: baselineEnd.monthlySavings,
      Simulated: simulatedEnd.monthlySavings,
    },
  ];

  const handleSave = () => {
    onSave(saveName.trim() || getScenarioTitle(input));
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  const statusTone =
    impact.affordabilityStatus === "comfortable"
      ? "bg-leaf text-white"
      : impact.affordabilityStatus === "moderate"
      ? "bg-amber text-black"
      : "bg-coral text-black";

  const statusLabel =
    impact.affordabilityStatus === "comfortable"
      ? "Manageable under modeled assumptions"
      : impact.affordabilityStatus === "moderate"
      ? "Tighter cash buffer — review carefully"
      : "Cash shortfall risk under modeled assumptions";

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onBackToLab}
              className="text-neutral-400 hover:text-white"
            >
              ← Simulation Lab
            </button>
            <span className="text-neutral-600">/</span>
            <span className="rounded-lg bg-tile px-2.5 py-1 text-neutral-300">
              {getCategoryLabel(input.category)}
            </span>
            {snapshot.isSample && (
              <span className="rounded-lg bg-amber px-2.5 py-1 font-bold text-black">
                Sample Data
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl">{saveName}</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Baseline: <span className="text-neutral-200">{snapshot.label}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditInputs}
            className="rounded-2xl bg-tile px-4 py-2.5 text-sm text-white hover:bg-neutral-700"
          >
            Edit inputs
          </button>
          <button
            type="button"
            onClick={onOpenCompare}
            className="rounded-2xl bg-violet px-4 py-2.5 text-sm text-white hover:opacity-90"
          >
            Compare scenarios
          </button>
        </div>
      </div>

      {/* Save Bar & Time Horizon Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-black p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Simulation time horizon">
          {horizons.map((h) => (
            <button
              key={h.months}
              type="button"
              onClick={() => setHorizon(h.months)}
              className={`rounded-full px-4 py-2 text-sm ${
                horizon === h.months
                  ? "bg-white text-black font-semibold"
                  : "bg-panel text-neutral-300 hover:text-white"
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Scenario name"
            className="rounded-2xl border border-neutral-700 bg-panel px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-white"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Scenario name"
          />
          <button
            type="button"
            onClick={handleSave}
            className="rounded-2xl bg-sage px-4 py-2 font-display text-sm text-black hover:opacity-90"
          >
            {justSaved ? "Saved!" : isSaved ? "Update saved" : "Save scenario"}
          </button>
        </div>
      </div>

      {/* Key Financial Metrics: Baseline vs Simulated */}
      <section aria-label="Key Financial Metrics">
        <h2 className="heading">
          Baseline vs Simulated at {horizons.find((h) => h.months === horizon)?.label}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {/* 1. Projected Savings */}
          <article className="rounded-3xl bg-black p-5">
            <p className="text-sm text-neutral-400">
              Projected cash savings
              <MetricTooltip text="Total liquid cash savings at the end of the selected period, after monthly expenses, EMIs, investments, and any upfront purchase costs." />
            </p>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-neutral-500">Baseline</p>
                <p className="font-display text-lg text-neutral-300">
                  {money(baselineEnd.cashBalance)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-neutral-500">Simulated</p>
                <p className="font-display text-2xl text-white">
                  {money(simulatedEnd.cashBalance)}
                </p>
              </div>
            </div>
            <p
              className={`mt-3 text-xs font-semibold ${
                impact.savingsDeltaAtHorizon >= 0 ? "text-sage" : "text-coral"
              }`}
            >
              {signedMoney(impact.savingsDeltaAtHorizon)} vs baseline
            </p>
          </article>

          {/* 2. Monthly Cash Flow */}
          <article className="rounded-3xl bg-black p-5">
            <p className="text-sm text-neutral-400">
              Monthly cash flow
              <MetricTooltip text="Monthly income minus monthly expenses and EMIs. Positive cash flow funds investments and cash savings." />
            </p>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-neutral-500">Baseline</p>
                <p className="font-display text-lg text-neutral-300">
                  {money(baselineEnd.cashFlow)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-neutral-500">Simulated</p>
                <p className="font-display text-2xl text-white">
                  {money(simulatedEnd.cashFlow)}
                </p>
              </div>
            </div>
            <p
              className={`mt-3 text-xs font-semibold ${
                impact.monthlySavingsDelta >= 0 ? "text-sage" : "text-coral"
              }`}
            >
              {signedMoney(impact.monthlySavingsDelta)} / month impact
            </p>
          </article>

          {/* 3. Net Worth */}
          <article className="rounded-3xl bg-black p-5">
            <p className="text-sm text-neutral-400">
              Projected net worth
              <MetricTooltip text="Total assets (cash, investments, and property) minus total liabilities at the end of the selected period." />
            </p>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-neutral-500">Baseline</p>
                <p className="font-display text-lg text-neutral-300">
                  {money(baselineEnd.netWorth)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-neutral-500">Simulated</p>
                <p className="font-display text-2xl text-white">
                  {money(simulatedEnd.netWorth)}
                </p>
              </div>
            </div>
            <p
              className={`mt-3 text-xs font-semibold ${
                impact.netWorthDeltaAtHorizon >= 0 ? "text-sage" : "text-coral"
              }`}
            >
              {signedMoney(impact.netWorthDeltaAtHorizon)} vs baseline
            </p>
          </article>

          {/* 4. EMI Burden */}
          <article className="rounded-3xl bg-black p-5">
            <p className="text-sm text-neutral-400">
              Monthly EMI burden
              <MetricTooltip text="Total monthly loan repayments. Keeping EMIs manageable preserves flexibility for savings and emergencies." />
            </p>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-neutral-500">Baseline</p>
                <p className="font-display text-lg text-neutral-300">
                  {money(result.baseline[1]?.emis ?? baselineEnd.emis)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-neutral-500">Simulated</p>
                <p className="font-display text-2xl text-white">
                  {money(
                    (result.baseline[1]?.emis ?? baselineEnd.emis) + impact.newEmiAdded
                  )}
                </p>
              </div>
            </div>
            <p
              className={`mt-3 text-xs font-semibold ${
                impact.newEmiAdded === 0 ? "text-neutral-400" : "text-amber"
              }`}
            >
              {impact.newEmiAdded > 0
                ? `+${money(impact.newEmiAdded)} new monthly EMI`
                : "No new EMI added"}
            </p>
          </article>

          {/* 5. Emergency Fund Coverage */}
          <article className="rounded-3xl bg-black p-5">
            <p className="text-sm text-neutral-400">
              Emergency fund coverage
              <MetricTooltip text="How many months your liquid cash savings can cover your monthly expenses and EMIs. A common target is at least 3–6 months." />
            </p>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs text-neutral-500">Baseline</p>
                <p className="font-display text-lg text-neutral-300">
                  {impact.emergencyMonthsBaseline.toFixed(1)} mo
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-neutral-500">Simulated</p>
                <p className="font-display text-2xl text-white">
                  {impact.emergencyMonthsSimulated.toFixed(1)} mo
                </p>
              </div>
            </div>
            <p
              className={`mt-3 text-xs font-semibold ${
                impact.emergencyBelowTarget ? "text-coral" : "text-sage"
              }`}
            >
              {impact.emergencyBelowTarget
                ? `Dips below ${impact.emergencyTargetMonths}-month target during period`
                : `Stays above ${impact.emergencyTargetMonths}-month target`}
            </p>
          </article>

          {/* 6. Financial Goal Timeline */}
          <article className="rounded-3xl bg-black p-5">
            <p className="text-sm text-neutral-400">
              Goal completion timeline
              <MetricTooltip text="Estimated months needed for your net new cash savings to reach your primary financial goal." />
            </p>
            {goals.length === 0 ? (
              <p className="mt-3 text-sm text-neutral-400">
                No goals configured in Financial Goals yet.
              </p>
            ) : (
              <div className="mt-3">
                <p className="text-xs text-neutral-400">{goals[0].goalName}</p>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-display text-lg text-neutral-300">
                    {goals[0].baselineMonths !== null ? `${goals[0].baselineMonths} mo` : "120+ mo"}
                  </span>
                  <span className="text-xs text-neutral-500">→</span>
                  <span className="font-display text-2xl text-white">
                    {goals[0].simulatedMonths !== null
                      ? `${goals[0].simulatedMonths} mo`
                      : "120+ mo"}
                  </span>
                </div>
                <p
                  className={`mt-2 text-xs font-semibold ${
                    (goals[0].delayMonths ?? 0) > 0
                      ? "text-coral"
                      : (goals[0].delayMonths ?? 0) < 0
                      ? "text-sage"
                      : "text-neutral-400"
                  }`}
                >
                  {goals[0].delayMonths === null
                    ? "Beyond 10-year projection"
                    : goals[0].delayMonths > 0
                    ? `Delayed by ${goals[0].delayMonths} month(s)`
                    : goals[0].delayMonths < 0
                    ? `Reached ${Math.abs(goals[0].delayMonths)} month(s) sooner`
                    : "No change to goal timeline"}
                </p>
              </div>
            )}
          </article>
        </div>
      </section>

      {/* 4 Visualizations */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Chart 1: Baseline vs Simulated Savings */}
        <section className="rounded-3xl bg-black p-5">
          <h3 className="heading">Baseline vs Simulated Savings</h3>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={chartSeries}>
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
              <Area
                type="monotone"
                dataKey="baselineSavings"
                name="Baseline Savings"
                stroke="#8bbb8e"
                fill="#8bbb8e"
                fillOpacity={0.18}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="simulatedSavings"
                name="Simulated Savings"
                stroke="#e2805c"
                fill="#e2805c"
                fillOpacity={0.22}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </section>

        {/* Chart 2: Net Worth Comparison */}
        <section className="rounded-3xl bg-black p-5">
          <h3 className="heading">Net Worth Comparison</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={chartSeries}>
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
                dataKey="baselineNetWorth"
                name="Baseline Net Worth"
                stroke="#8bbb8e"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="simulatedNetWorth"
                name="Simulated Net Worth"
                stroke="#5347dc"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </section>

        {/* Chart 3: Monthly Cash Flow Comparison */}
        <section className="rounded-3xl bg-black p-5">
          <h3 className="heading">Monthly Cash Flow Breakdown</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={cashFlowComparison}>
              <CartesianGrid stroke="#2a2a2a" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="metric" stroke="#888" tickLine={false} axisLine={false} fontSize={12} />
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
              <Bar dataKey="Baseline" fill="#8bbb8e" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="Simulated" fill="#e2ac5b" radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </section>

        {/* Chart 4: Financial Goal Progress Comparison */}
        <section className="rounded-3xl bg-black p-5">
          <h3 className="heading">Financial Goal Progress ({horizons.find((h) => h.months === horizon)?.label})</h3>
          {goals.length === 0 ? (
            <p className="text-sm text-neutral-400">
              Add a goal in Financial Goals to track how decisions affect your timeline.
            </p>
          ) : (
            <div className="space-y-4">
              {goals.map((g) => (
                <div key={g.goalId} className="space-y-2 rounded-2xl bg-panel p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-bold">{g.goalName}</span>
                    <span className="text-xs text-neutral-400">Target {money(g.targetAmount)}</span>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-neutral-400">
                      <span>Baseline ({g.baselineMonths ?? "120+"} mo)</span>
                      <span>{g.baselineProgressAtHorizon.toFixed(0)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-tile">
                      <div
                        className="h-2 rounded-full bg-sage"
                        style={{ width: `${g.baselineProgressAtHorizon}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-neutral-400">
                      <span>Simulated ({g.simulatedMonths ?? "120+"} mo)</span>
                      <span>{g.simulatedProgressAtHorizon.toFixed(0)}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-tile">
                      <div
                        className="h-2 rounded-full bg-coral"
                        style={{ width: `${g.simulatedProgressAtHorizon}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Impact Analysis */}
      <section className="rounded-[2rem] bg-panel border border-neutral-800 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl">Impact Analysis</h2>
          <span className={`rounded-xl px-3 py-1.5 text-xs font-bold ${statusTone}`}>
            {statusLabel}
          </span>
        </div>

        <p className="mb-5 text-sm leading-relaxed text-neutral-200">
          {impact.affordabilitySummary}
        </p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl bg-black p-4">
            <p className="text-xs text-neutral-400">Total modeled cost</p>
            <p className="mt-1 font-display text-xl">{money(impact.totalDecisionCost)}</p>
            <p className="mt-1 text-xs text-neutral-500">
              {impact.totalInterestPaid > 0
                ? `Includes ${money(impact.totalInterestPaid)} interest`
                : "No loan interest"}
            </p>
          </div>
          <div className="rounded-2xl bg-black p-4">
            <p className="text-xs text-neutral-400">Upfront cash outflow</p>
            <p className="mt-1 font-display text-xl">{money(impact.upfrontOutflow)}</p>
            <p className="mt-1 text-xs text-neutral-500">Deducted from liquid savings</p>
          </div>
          <div className="rounded-2xl bg-black p-4">
            <p className="text-xs text-neutral-400">Monthly savings change</p>
            <p
              className={`mt-1 font-display text-xl ${
                impact.monthlySavingsDelta >= 0 ? "text-sage" : "text-coral"
              }`}
            >
              {signedMoney(impact.monthlySavingsDelta)}
            </p>
            <p className="mt-1 text-xs text-neutral-500">Per month while active</p>
          </div>
          <div className="rounded-2xl bg-black p-4">
            <p className="text-xs text-neutral-400">Emergency buffer check</p>
            <p className="mt-1 font-display text-xl">
              {impact.emergencyMonthsSimulated.toFixed(1)} mo
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Target: {impact.emergencyTargetMonths}+ months
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl bg-black p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
            Modeled Assumptions
          </p>
          <ul className="list-disc space-y-1 pl-5 text-xs text-neutral-400">
            {impact.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money } from "../finance";
import { formatProjectionDate } from "../future/engine";
import { getStoredSettings } from "../settings/useSettings";
import MetricTooltip from "../simulation/MetricTooltip";
import type { SimulationInput } from "../simulation/types";
import { getStressCategoryLabel, runStressTest } from "./engine";
import type { ReserveHealth, StressInput, StressSnapshot } from "./types";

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

const healthBadge: Record<ReserveHealth, { label: string; cls: string }> = {
  healthy: { label: "Healthy", cls: "bg-leaf text-white" },
  reduced: { label: "Reduced", cls: "bg-amber text-black" },
  critical: { label: "Critical", cls: "bg-coral text-black" },
  shortfall: { label: "Shortfall", cls: "bg-coral text-black ring-2 ring-white" },
};

interface Props {
  input: StressInput;
  snapshot: StressSnapshot;
  scenarioName: string;
  isSaved: boolean;
  overlaySimulation?: SimulationInput | null;
  overlaySimulationName?: string | null;
  onEditInputs: () => void;
  onSave: (name: string) => void;
  onOpenCompare: () => void;
  onBackToLab: () => void;
}

export default function StressResults({
  input,
  snapshot,
  scenarioName,
  isSaved,
  overlaySimulation,
  overlaySimulationName,
  onEditInputs,
  onSave,
  onOpenCompare,
  onBackToLab,
}: Props) {
  const [emergencyTarget, setEmergencyTarget] = useState<number>(
    () => getStoredSettings().financial.emergencyFundMonths || 3
  );
  const [saveName, setSaveName] = useState(scenarioName || input.name);
  const [justSaved, setJustSaved] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [timelineMonths, setTimelineMonths] = useState<12 | 24 | 36>(12);

  const result = runStressTest(snapshot, input, emergencyTarget, overlaySimulation);

  const chartData = result.normalPoints
    .slice(0, timelineMonths + 1)
    .map((n, idx) => {
      const s = result.stressedPoints[idx];
      return {
        label: n.label,
        dateLabel: n.dateLabel,
        normalSavings: n.endingSavings,
        stressedSavings: s.endingSavings,
        shortfall: s.fundingShortfall,
      };
    });

  const inspectedMonth =
    result.stressedPoints[selectedMonth] ?? result.stressedPoints[1];
  const normalAtInspected =
    result.normalPoints[selectedMonth] ?? result.normalPoints[1];

  const handleSave = () => {
    onSave(saveName.trim() || input.name);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onBackToLab}
              className="text-neutral-400 hover:text-white"
            >
              ← Stress Testing
            </button>
            <span className="text-neutral-600">/</span>
            <span className="rounded-lg bg-tile px-2.5 py-1 text-neutral-300">
              {getStressCategoryLabel(input.category)}
            </span>
            {snapshot.isSample && (
              <span className="rounded-lg bg-amber px-2.5 py-1 font-bold text-black">
                Sample Data
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl">{saveName}</h1>
          {overlaySimulationName && (
            <p className="mt-1 text-xs text-violet">
              Includes Module 2 Simulation: {overlaySimulationName}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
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
            Compare stress tests
          </button>
        </div>
      </div>

      {/* Save & Emergency Target Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-black p-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 text-neutral-300">
            Emergency target (months):
            <select
              className="rounded-xl border border-neutral-700 bg-panel px-2.5 py-1.5 text-white"
              value={emergencyTarget}
              onChange={(e) => setEmergencyTarget(Number(e.target.value))}
            >
              {[1, 2, 3, 6, 9, 12].map((m) => (
                <option key={m} value={m}>
                  {m} {m === 1 ? "month" : "months"}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-1.5">
            {([12, 24, 36] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTimelineMonths(m)}
                className={`rounded-full px-3 py-1.5 text-xs ${
                  timelineMonths === m
                    ? "bg-white text-black font-bold"
                    : "bg-panel text-neutral-300"
                }`}
              >
                {m}m view
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Stress scenario name"
            className="rounded-2xl border border-neutral-700 bg-panel px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-white"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
          />
          <button
            type="button"
            onClick={handleSave}
            className="rounded-2xl bg-sage px-4 py-2 font-display text-sm text-black hover:opacity-90"
          >
            {justSaved ? "Saved!" : isSaved ? "Update saved" : "Save stress test"}
          </button>
        </div>
      </div>

      {/* Key Metrics */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-3xl bg-black p-5">
          <p className="text-xs text-neutral-400">Starting liquid savings</p>
          <p className="mt-2 font-display text-2xl">{money(result.startingSavings)}</p>
          <p className="mt-1 text-xs text-neutral-500">
            Lowest point: {money(result.lowestSavings)}
          </p>
        </article>

        <article className="rounded-3xl bg-black p-5">
          <p className="text-xs text-neutral-400">
            {(input.category === "salary-reduction" && input.isPermanent) ||
            (input.category === "rent-increase" && input.isOngoing)
              ? `At M${result.stressDurationMonths} (ongoing)`
              : `After stress period (M${result.stressDurationMonths})`}
          </p>
          <p className="mt-2 font-display text-2xl">
            {money(result.remainingSavingsAtStressEnd)}
          </p>
          <p
            className={`mt-1 text-xs font-semibold ${
              result.totalShortfall > 0 ? "text-coral" : "text-sage"
            }`}
          >
            {result.totalShortfall > 0
              ? `Unfunded shortfall: ${money(result.totalShortfall)}`
              : "All obligations covered"}
          </p>
        </article>

        <article className="rounded-3xl bg-black p-5">
          <p className="text-xs text-neutral-400">
            Financial runway
            <MetricTooltip text="How many months your liquid savings can cover essential expenses and mandatory EMIs under this stress scenario." />
          </p>
          <p className="mt-2 font-display text-2xl">
            {result.financialRunwayMonths === null
              ? "Sustainable"
              : `${result.financialRunwayMonths} mo`}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {result.depletionMonth !== null
              ? `Depleted in ${formatProjectionDate(result.depletionMonth)}`
              : "Savings stay above ₹0"}
          </p>
        </article>

        <article className="rounded-3xl bg-sage p-5 text-black">
          <p className="text-xs font-semibold">
            Recovery time
            <MetricTooltip text="Months needed after the stress period ends for liquid savings to return to their pre-stress level." />
          </p>
          <p className="mt-2 font-display text-2xl">
            {result.recoveryMonth === null
              ? "10+ years"
              : result.monthsToRecoverAfterStress === 0
              ? "No depletion"
              : `${result.monthsToRecoverAfterStress} mo post-stress`}
          </p>
          <p className="mt-1 text-xs opacity-80">
            {result.recoveryMonth !== null
              ? `Pre-stress level by ${formatProjectionDate(result.recoveryMonth)}`
              : "Does not fully recover within 10 yrs"}
          </p>
        </article>
      </section>

      {/* Signature Feature: Financial Survival Timeline Chart + Inspector */}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <section className="rounded-3xl bg-black p-5">
          <h2 className="heading">
            Financial Survival Timeline (Normal vs Stressed)
          </h2>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={chartData}>
              <CartesianGrid stroke="#2a2a2a" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" stroke="#888" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis
                stroke="#888"
                tickLine={false}
                axisLine={false}
                fontSize={12}
                tickFormatter={formatAxis}
              />
              <ReferenceLine
                x={
                  result.stressDurationMonths <= timelineMonths
                    ? result.stressedPoints[result.stressDurationMonths]?.label
                    : undefined
                }
                stroke="#e2ac5b"
                strokeDasharray="4 4"
                label={{ value: "Stress ends", fill: "#e2ac5b", fontSize: 10, position: "top" }}
              />
              <Tooltip
                formatter={(v: number) => money(v)}
                labelFormatter={(l, payload) => {
                  const pt = payload?.[0]?.payload;
                  return pt ? `${l} (${pt.dateLabel})` : String(l);
                }}
                contentStyle={tooltipStyle}
                itemStyle={{ color: "#000" }}
                labelStyle={{ color: "#000" }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Area
                type="monotone"
                dataKey="normalSavings"
                name="Normal Savings"
                stroke="#8bbb8e"
                fill="#8bbb8e"
                fillOpacity={0.14}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="stressedSavings"
                name="Stressed Savings"
                stroke="#e2805c"
                fill="#e2805c"
                fillOpacity={0.25}
                strokeWidth={2.5}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </section>

        {/* Month Inspector */}
        <aside className="rounded-[2rem] bg-panel border border-neutral-800 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base">
              Inspect {inspectedMonth.label} ({inspectedMonth.dateLabel})
            </h2>
            <span
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                healthBadge[inspectedMonth.health].cls
              }`}
            >
              {healthBadge[inspectedMonth.health].label}
            </span>
          </div>

          <label className="mt-3 block text-xs text-neutral-400">
            Select month (M1 – M{timelineMonths})
            <input
              type="range"
              min="1"
              max={timelineMonths}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="mt-1 w-full accent-coral"
            />
          </label>

          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-neutral-400">Opening savings</dt>
              <dd className="font-bold">{money(inspectedMonth.openingSavings)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-400">Income (+reimbursement)</dt>
              <dd className="font-bold text-sage">
                {money(inspectedMonth.income + inspectedMonth.reimbursement)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-400">Essential expenses</dt>
              <dd>{money(inspectedMonth.essentialExpenses)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-400">Discretionary expenses</dt>
              <dd>{money(inspectedMonth.discretionaryExpenses)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-400">Mandatory EMIs</dt>
              <dd>{money(inspectedMonth.mandatoryEmis)}</dd>
            </div>
            {inspectedMonth.unexpectedOutflow > 0 && (
              <div className="flex justify-between text-coral">
                <dt>Unexpected outflow</dt>
                <dd className="font-bold">-{money(inspectedMonth.unexpectedOutflow)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-neutral-800 pt-2">
              <dt className="text-neutral-300 font-semibold">Ending savings</dt>
              <dd className="font-display text-sm">{money(inspectedMonth.endingSavings)}</dd>
            </div>
            <div className="flex justify-between text-neutral-400">
              <dt>Normal savings (same month)</dt>
              <dd>{money(normalAtInspected.endingSavings)}</dd>
            </div>
            {inspectedMonth.fundingShortfall > 0 && (
              <div className="flex justify-between rounded-xl bg-coral p-2 font-bold text-black">
                <dt>Unfunded shortfall</dt>
                <dd>{money(inspectedMonth.fundingShortfall)}</dd>
              </div>
            )}
          </dl>
        </aside>
      </div>

      {/* Month-by-Month Survival Table */}
      <section className="overflow-x-auto rounded-3xl bg-black p-5">
        <h2 className="heading">Month-by-Month Survival Breakdown</h2>
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead>
            <tr className="border-b border-neutral-800 text-neutral-400">
              <th className="pb-2.5 pr-3">Month</th>
              <th className="pb-2.5 pr-3 text-right">Income</th>
              <th className="pb-2.5 pr-3 text-right">Essential + EMI</th>
              <th className="pb-2.5 pr-3 text-right">Discretionary</th>
              <th className="pb-2.5 pr-3 text-right">Shock Outflow</th>
              <th className="pb-2.5 pr-3 text-right">Ending Savings</th>
              <th className="pb-2.5 pr-3 text-right">Shortfall</th>
              <th className="pb-2.5 text-right">Reserve Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/60">
            {result.stressedPoints.slice(1, timelineMonths + 1).map((pt) => (
              <tr
                key={pt.month}
                onClick={() => setSelectedMonth(pt.month)}
                className={`cursor-pointer hover:bg-panel/70 ${
                  selectedMonth === pt.month ? "bg-panel" : ""
                }`}
              >
                <td className="py-2.5 pr-3 font-bold">
                  {pt.label} <span className="font-normal text-neutral-500">({pt.dateLabel})</span>
                </td>
                <td className="py-2.5 pr-3 text-right">
                  {money(pt.income + pt.reimbursement)}
                </td>
                <td className="py-2.5 pr-3 text-right">
                  {money(pt.essentialExpenses + pt.mandatoryEmis)}
                </td>
                <td className="py-2.5 pr-3 text-right">{money(pt.discretionaryExpenses)}</td>
                <td className="py-2.5 pr-3 text-right text-coral">
                  {pt.unexpectedOutflow > 0 ? money(pt.unexpectedOutflow) : "—"}
                </td>
                <td className="py-2.5 pr-3 text-right font-display">
                  {money(pt.endingSavings)}
                </td>
                <td className="py-2.5 pr-3 text-right font-bold text-coral">
                  {pt.fundingShortfall > 0 ? money(pt.fundingShortfall) : "—"}
                </td>
                <td className="py-2.5 text-right">
                  <span
                    className={`inline-block rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                      healthBadge[pt.health].cls
                    }`}
                  >
                    {healthBadge[pt.health].label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Goal Impact & Recovery Analysis */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl bg-black p-5">
          <h2 className="heading">Impact on Financial Goals</h2>
          {result.goals.length === 0 ? (
            <p className="text-sm text-neutral-400">
              No financial goals configured in Module 1.
            </p>
          ) : (
            <div className="space-y-3">
              {result.goals.map((g) => (
                <div key={g.goalId} className="rounded-2xl bg-panel p-4 text-sm">
                  <div className="flex justify-between font-bold">
                    <span>{g.goalName}</span>
                    <span>{money(g.targetAmount)}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-neutral-400">
                    <div>
                      Normal target: <span className="text-sage font-bold">{g.normalCompletionDate}</span>
                    </div>
                    <div>
                      Stressed target: <span className="text-coral font-bold">{g.stressedCompletionDate}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-amber">
                    {g.delayMonths === null
                      ? "Completion pushed beyond 10-year projection"
                      : g.delayMonths > 0
                      ? `Delayed by ${g.delayMonths} month(s)`
                      : "No goal delay"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl bg-black p-5">
          <h2 className="heading">Recovery Analysis & Modeled Assumptions</h2>
          <p className="text-sm text-neutral-200 leading-relaxed">
            {result.recoveryMonth !== null
              ? `After the ${result.stressDurationMonths}-month stress period ends, your liquid savings are projected to return to your pre-stress level of ${money(result.startingSavings)} in ${formatProjectionDate(result.recoveryMonth)} (${result.monthsToRecoverAfterStress} month(s) of recovery).`
              : `Under current assumptions, liquid savings do not return to ${money(result.startingSavings)} within 10 years. Consider reducing discretionary spending or building a larger emergency buffer.`}
          </p>
          <ul className="mt-4 list-disc space-y-1.5 pl-5 text-xs text-neutral-400">
            {result.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

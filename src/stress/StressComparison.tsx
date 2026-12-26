import { useState } from "react";
import {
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
import { getStressCategoryLabel, runStressTest } from "./engine";
import { sampleStressScenarios } from "./sampleStress";
import type { SavedStressScenario } from "./types";

const lineColors = ["#e2805c", "#e2ac5b", "#8bbb8e", "#5347dc", "#ffffff"];

interface Props {
  savedScenarios: SavedStressScenario[];
  onOpenScenario: (scenario: SavedStressScenario) => void;
  onBack: () => void;
}

export default function StressComparison({
  savedScenarios,
  onOpenScenario,
  onBack,
}: Props) {
  const all = [...savedScenarios, ...sampleStressScenarios];
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    savedScenarios.length >= 2
      ? savedScenarios.slice(0, 3).map((s) => s.id)
      : sampleStressScenarios.slice(0, 4).map((s) => s.id)
  );

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : prev.length < 5
        ? [...prev, id]
        : prev
    );
  };

  const active = all.filter((s) => selectedIds.includes(s.id));
  const computed = active.map((s) => ({
    scenario: s,
    result: runStressTest(s.snapshot, s.input, 3),
  }));

  const chartData = Array.from({ length: 25 }, (_, m) => {
    const row: Record<string, string | number> = {
      label: m === 0 ? "Now" : m % 12 === 0 ? `Yr ${m / 12}` : `M${m}`,
    };
    computed.forEach(({ scenario, result }) => {
      row[scenario.id] = result.stressedPoints[m]?.endingSavings ?? 0;
    });
    return row;
  });

  return (
    <div className="space-y-6">
      <div>
        <button
          type="button"
          onClick={onBack}
          className="mb-2 text-sm text-neutral-400 hover:text-white"
        >
          ← Back to Stress Testing
        </button>
        <h1 className="font-display text-2xl sm:text-3xl">Compare Stress Scenarios</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Compare remaining savings, financial runway, shortfalls, goal delays, and recovery time.
        </p>
      </div>

      <section className="rounded-3xl bg-black p-5">
        <p className="heading">Select scenarios to compare ({selectedIds.length}/5)</p>
        <div className="flex flex-wrap gap-2">
          {all.map((s) => {
            const on = selectedIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => toggle(s.id)}
                className={`rounded-2xl border px-3.5 py-2 text-xs ${
                  on
                    ? "border-coral bg-coral text-black font-bold"
                    : "border-neutral-700 bg-panel text-neutral-300"
                }`}
              >
                {s.name}
              </button>
            );
          })}
        </div>
      </section>

      <section className="overflow-x-auto rounded-3xl bg-black p-5">
        <h2 className="heading">Stress Impact Comparison</h2>
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-800 text-xs text-neutral-400">
              <th className="pb-3 pr-4">Scenario</th>
              <th className="pb-3 pr-4">Type</th>
              <th className="pb-3 pr-4 text-right">Remaining Savings</th>
              <th className="pb-3 pr-4 text-right">Shortfall</th>
              <th className="pb-3 pr-4 text-right">Runway</th>
              <th className="pb-3 pr-4 text-right">Goal Delay</th>
              <th className="pb-3 text-right">Recovery Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/70">
            {computed.map(({ scenario, result }, idx) => {
              const firstGoalDelay = result.goals[0]?.delayMonths;
              return (
                <tr key={scenario.id} className="hover:bg-panel/60">
                  <td className="py-3.5 pr-4">
                    <button
                      type="button"
                      onClick={() => onOpenScenario(scenario)}
                      className="flex items-center gap-2 text-left font-bold hover:underline"
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: lineColors[idx % lineColors.length] }}
                      />
                      <span>{scenario.name}</span>
                    </button>
                  </td>
                  <td className="py-3.5 pr-4 text-xs text-neutral-400">
                    {getStressCategoryLabel(scenario.input.category)}
                  </td>
                  <td className="py-3.5 pr-4 text-right font-display">
                    {money(result.remainingSavingsAtStressEnd)}
                  </td>
                  <td
                    className={`py-3.5 pr-4 text-right font-bold ${
                      result.totalShortfall > 0 ? "text-coral" : "text-sage"
                    }`}
                  >
                    {result.totalShortfall > 0 ? money(result.totalShortfall) : "None"}
                  </td>
                  <td className="py-3.5 pr-4 text-right">
                    {result.financialRunwayMonths === null
                      ? "Sustainable"
                      : `${result.financialRunwayMonths} mo`}
                  </td>
                  <td className="py-3.5 pr-4 text-right">
                    {firstGoalDelay === undefined
                      ? "—"
                      : firstGoalDelay === null
                      ? "10+ yrs"
                      : `+${firstGoalDelay} mo`}
                  </td>
                  <td className="py-3.5 text-right">
                    {result.monthsToRecoverAfterStress === null
                      ? "10+ yrs"
                      : `${result.monthsToRecoverAfterStress} mo`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="rounded-3xl bg-black p-5">
        <h2 className="heading">24-Month Liquid Savings & Recovery Trajectory</h2>
        <ResponsiveContainer width="100%" height={270}>
          <LineChart data={chartData}>
            <CartesianGrid stroke="#2a2a2a" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" stroke="#888" tickLine={false} axisLine={false} fontSize={12} />
            <YAxis
              stroke="#888"
              tickLine={false}
              axisLine={false}
              fontSize={12}
              tickFormatter={(v: number) =>
                Math.abs(v) >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${(v / 1000).toFixed(0)}k`
              }
            />
            <Tooltip
              formatter={(v: number) => money(v)}
              contentStyle={{ background: "#e2ac5b", border: 0, borderRadius: 10, color: "#000" }}
              itemStyle={{ color: "#000" }}
              labelStyle={{ color: "#000" }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {computed.map(({ scenario }, idx) => (
              <Line
                key={scenario.id}
                type="monotone"
                dataKey={scenario.id}
                name={scenario.name}
                stroke={lineColors[idx % lineColors.length]}
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </section>
    </div>
  );
}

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
import { getCategoryLabel, simulateScenario } from "./engine";
import { sampleScenarios } from "./sampleScenario";
import type { SavedScenario, TimeHorizonMonths } from "./types";

const lineColors = ["#8bbb8e", "#e2805c", "#e2ac5b", "#5347dc", "#ffffff"];
const horizons: { label: string; months: TimeHorizonMonths }[] = [
  { label: "6 months", months: 6 },
  { label: "1 year", months: 12 },
  { label: "3 years", months: 36 },
  { label: "5 years", months: 60 },
];

interface Props {
  savedScenarios: SavedScenario[];
  onOpenScenario: (scenario: SavedScenario) => void;
  onBack: () => void;
}

export default function ScenarioComparison({
  savedScenarios,
  onOpenScenario,
  onBack,
}: Props) {
  const allScenarios = [...savedScenarios, ...sampleScenarios];
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (savedScenarios.length >= 2) {
      return savedScenarios.slice(0, 3).map((s) => s.id);
    }
    return sampleScenarios.map((s) => s.id);
  });
  const [horizon, setHorizon] = useState<TimeHorizonMonths>(12);

  const toggleId = (id: string) => {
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

  const activeScenarios = allScenarios.filter((s) => selectedIds.includes(s.id));
  const computed = activeScenarios.map((scenario) => ({
    scenario,
    result: simulateScenario(scenario.snapshot, scenario.input, horizon),
  }));

  // Build unified chart data keyed by month label
  const monthCount = computed[0]?.result.simulated.length ?? 0;
  const chartData = Array.from({ length: monthCount }, (_, idx) => {
    const row: Record<string, string | number> = {
      label: computed[0].result.simulated[idx].label,
    };
    computed.forEach(({ scenario, result }) => {
      row[scenario.id] = result.simulated[idx]?.cashBalance ?? 0;
    });
    return row;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 text-sm text-neutral-400 hover:text-white"
          >
            ← Back to Simulation Lab
          </button>
          <h1 className="font-display text-2xl sm:text-3xl">Compare Scenarios</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Select up to 5 scenarios to compare their projected savings, monthly cash flow, and goal impact.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {horizons.map((h) => (
            <button
              key={h.months}
              type="button"
              onClick={() => setHorizon(h.months)}
              className={`rounded-full px-4 py-2 text-sm ${
                horizon === h.months
                  ? "bg-white text-black font-semibold"
                  : "bg-black text-neutral-300 hover:text-white"
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scenario Selector Chips */}
      <section className="rounded-3xl bg-black p-5">
        <p className="heading">Choose scenarios to compare ({selectedIds.length}/5 selected)</p>
        <div className="flex flex-wrap gap-2">
          {allScenarios.map((s) => {
            const active = selectedIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => toggleId(s.id)}
                className={`rounded-2xl border px-3.5 py-2 text-left text-xs transition ${
                  active
                    ? "border-sage bg-sage text-black font-bold"
                    : "border-neutral-700 bg-panel text-neutral-300 hover:text-white"
                }`}
              >
                <span>{s.name}</span>
                {s.isSample && (
                  <span className="ml-2 rounded bg-black/20 px-1.5 py-0.5 text-[10px]">
                    Sample
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Comparison Table */}
      <section className="overflow-x-auto rounded-3xl bg-black p-5">
        <h2 className="heading">Side-by-Side Impact Summary</h2>
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-800 text-xs text-neutral-400">
              <th className="pb-3 pr-4">Scenario</th>
              <th className="pb-3 pr-4">Category</th>
              <th className="pb-3 pr-4 text-right">Monthly Impact</th>
              <th className="pb-3 pr-4 text-right">Upfront Outflow</th>
              <th className="pb-3 pr-4 text-right">Savings at {horizon}m</th>
              <th className="pb-3 pr-4 text-right">Net Worth at {horizon}m</th>
              <th className="pb-3 text-right">Emergency Cover</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/70">
            {computed.map(({ scenario, result }, idx) => (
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
                  {getCategoryLabel(scenario.input.category)}
                </td>
                <td
                  className={`py-3.5 pr-4 text-right font-display ${
                    result.impact.monthlySavingsDelta >= 0 ? "text-sage" : "text-coral"
                  }`}
                >
                  {result.impact.monthlySavingsDelta >= 0 ? "+" : "-"}
                  {money(Math.abs(result.impact.monthlySavingsDelta))}
                </td>
                <td className="py-3.5 pr-4 text-right">
                  {money(result.impact.upfrontOutflow)}
                </td>
                <td className="py-3.5 pr-4 text-right font-display">
                  {money(result.simulatedEnd.cashBalance)}
                </td>
                <td className="py-3.5 pr-4 text-right font-display">
                  {money(result.simulatedEnd.netWorth)}
                </td>
                <td className="py-3.5 text-right">
                  {result.impact.emergencyMonthsSimulated.toFixed(1)} mo
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Comparative Savings Chart */}
      {computed.length > 0 && (
        <section className="rounded-3xl bg-black p-5">
          <h2 className="heading">Projected Cash Savings Trajectory</h2>
          <ResponsiveContainer width="100%" height={280}>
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
      )}
    </div>
  );
}

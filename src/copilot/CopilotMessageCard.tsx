import { useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money } from "../finance";
import type { CopilotActionProposal, CopilotMessage } from "./types";

interface Props {
  message: CopilotMessage;
  onNavigate: (page: string) => void;
  onConfirmAction: (action: CopilotActionProposal) => void;
  onFollowUp: (question: string) => void;
}

export default function CopilotMessageCard({
  message,
  onNavigate,
  onConfirmAction,
  onFollowUp,
}: Props) {
  const [pendingAction, setPendingAction] =
    useState<CopilotActionProposal | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-xl rounded-3xl bg-sage px-5 py-3.5 text-sm font-semibold text-black">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-3xl bg-black p-5">
      {/* Header Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-xs text-coral">✦ MoneyTwin Copilot</span>
          {message.isSample && (
            <span className="rounded-lg bg-amber px-2 py-0.5 font-bold text-black">
              Sample Data
            </span>
          )}
        </div>
        {message.toolsUsed && message.toolsUsed.length > 0 && (
          <span className="text-neutral-500">
            Tools: {message.toolsUsed.join(", ")}
          </span>
        )}
      </div>

      {/* Main Explanation */}
      <p className="text-sm leading-relaxed text-neutral-100">{message.content}</p>

      {/* Structured Financial Blocks */}
      {message.blocks?.map((block, bIdx) => (
        <div
          key={bIdx}
          className="space-y-3 rounded-2xl border border-neutral-800 bg-panel p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm">{block.title}</h3>
            <span className="rounded-lg bg-tile px-2.5 py-0.5 text-[10px] font-semibold text-neutral-300">
              {block.dataTag}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {block.metrics.map((m) => (
              <div key={m.label} className="rounded-xl bg-black p-3">
                <p className="text-[11px] text-neutral-400">{m.label}</p>
                <p
                  className={`mt-1 font-display text-sm ${
                    m.tone === "positive"
                      ? "text-sage"
                      : m.tone === "negative"
                      ? "text-coral"
                      : m.tone === "warning"
                      ? "text-amber"
                      : "text-white"
                  }`}
                >
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {block.rows && block.rowHeaders && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-800 text-neutral-400">
                    <th className="pb-2 pr-3">{block.rowHeaders[0]}</th>
                    <th className="pb-2 pr-3">{block.rowHeaders[1]}</th>
                    <th className="pb-2 pr-3">{block.rowHeaders[2]}</th>
                    {block.rowHeaders[3] && <th className="pb-2">{block.rowHeaders[3]}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/60">
                  {block.rows.map((r) => (
                    <tr key={r.label}>
                      <td className="py-2 pr-3 font-semibold">{r.label}</td>
                      <td className="py-2 pr-3">{r.col1}</td>
                      <td className="py-2 pr-3 font-display">{r.col2}</td>
                      {r.col3 && <td className="py-2">{r.col3}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {block.chart && block.chart.points.length > 0 && (
            <div className="pt-1">
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={block.chart.points}>
                  <XAxis
                    dataKey="label"
                    stroke="#888"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                  />
                  <YAxis
                    stroke="#888"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    tickFormatter={(v: number) =>
                      Math.abs(v) >= 100000
                        ? `₹${(v / 100000).toFixed(1)}L`
                        : `₹${(v / 1000).toFixed(0)}k`
                    }
                  />
                  <Tooltip
                    formatter={(v: number) => money(v)}
                    contentStyle={{
                      background: "#e2ac5b",
                      border: 0,
                      borderRadius: 10,
                      color: "#000",
                    }}
                    itemStyle={{ color: "#000" }}
                    labelStyle={{ color: "#000" }}
                  />
                  {block.chart.secondaryName && (
                    <Area
                      type="monotone"
                      dataKey="secondary"
                      name={block.chart.secondaryName}
                      stroke="#8bbb8e"
                      fill="#8bbb8e"
                      fillOpacity={0.12}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="primary"
                    name={block.chart.primaryName}
                    stroke="#e2805c"
                    fill="#e2805c"
                    fillOpacity={0.22}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {block.assumptions && block.assumptions.length > 0 && (
            <p className="text-[11px] text-neutral-400">
              Assumptions: {block.assumptions.join(" ")}
            </p>
          )}
        </div>
      ))}

      {/* Interactive Actions */}
      {message.actions && message.actions.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {message.actions.map((act) => {
            const done = completedIds.includes(act.id);
            return (
              <button
                key={act.id}
                type="button"
                disabled={done}
                onClick={() => {
                  if (act.kind === "navigate" && act.targetPage) {
                    onNavigate(act.targetPage);
                  } else {
                    setPendingAction(act);
                  }
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                  act.kind === "navigate"
                    ? "bg-tile text-white hover:bg-neutral-700"
                    : done
                    ? "bg-leaf text-white"
                    : "bg-sage text-black hover:opacity-90"
                }`}
              >
                {done ? "Saved ✓" : act.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Follow-up Suggestions */}
      {message.followUpSuggestions && message.followUpSuggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {message.followUpSuggestions.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onFollowUp(f)}
              className="rounded-full border border-neutral-800 bg-panel px-3 py-1 text-[11px] text-neutral-300 hover:border-neutral-600 hover:text-white"
            >
              {f}
            </button>
          ))}
        </div>
      )}

      <p className="text-[10px] text-neutral-500">
        Educational planning estimate based on your modeled inputs — not certified financial advice.
      </p>

      {/* Confirmation Modal for Saving Scenarios */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-30 grid place-items-center bg-black/80 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-panel p-6">
            <h4 className="font-display text-lg">Confirm Action</h4>
            <p className="mt-2 text-sm text-neutral-300">
              Save “{pendingAction.simulationToSave?.name ?? pendingAction.stressToSave?.name}” to
              your saved scenarios? Your actual Module 1 financial profile will not be modified.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                className="flex-1 rounded-2xl bg-sage py-3 text-sm font-bold text-black"
                onClick={() => {
                  onConfirmAction(pendingAction);
                  setCompletedIds((prev) => [...prev, pendingAction.id]);
                  setPendingAction(null);
                }}
              >
                Confirm & Save
              </button>
              <button
                type="button"
                className="button flex-1"
                onClick={() => setPendingAction(null)}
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

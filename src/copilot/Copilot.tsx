import { FormEvent, useState } from "react";
import { money, summarize } from "../finance";
import { sampleDemoSnapshot } from "../simulation/sampleScenario";
import { useSimulations } from "../simulation/useSimulations";
import { useStressScenarios } from "../stress/useStressScenarios";
import type { Store } from "../useProfile";
import CopilotMessageCard from "./CopilotMessageCard";
import {
  enhanceWithGeminiIfKeyPresent,
  runDeterministicCopilot,
} from "./orchestrator";
import type { CopilotActionProposal, CopilotMessage } from "./types";
import { useCopilot } from "./useCopilot";

const suggestedGroups: { title: string; tone: string; questions: string[] }[] = [
  {
    title: "Affordability",
    tone: "bg-coral text-black",
    questions: [
      "Can I afford a ₹1 lakh laptop?",
      "Can I buy a car worth ₹8 lakh with my current savings?",
      "Can I afford ₹5,000 higher monthly rent?",
    ],
  },
  {
    title: "Future Planning",
    tone: "bg-sage text-black",
    questions: [
      "What could my net worth be in five years?",
      "When will I reach my savings goal?",
      "What if I increase my monthly investments by ₹3,000?",
    ],
  },
  {
    title: "Financial Risk",
    tone: "bg-amber text-black",
    questions: [
      "How long can I survive without income?",
      "What if I lose my job for three months?",
      "What if I face a ₹1 lakh medical emergency?",
    ],
  },
  {
    title: "Financial Optimization",
    tone: "bg-violet text-white",
    questions: [
      "How much do I save every month?",
      "What percentage of my income goes toward expenses?",
      "What if my salary increases by 20%?",
    ],
  },
];

interface Props {
  store: Store;
  onNavigate: (page: string) => void;
}

export default function Copilot({ store, onNavigate }: Props) {
  const copilot = useCopilot();
  const simStore = useSimulations();
  const stressStore = useStressScenarios();

  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [keyInput, setKeyInput] = useState(copilot.apiKey);

  const thread = copilot.activeThread;
  const realSummary = summarize(store.profile);
  const activeContextLabel = thread.useSampleDemo
    ? `Sample Demo (${money(sampleDemoSnapshot.monthlyIncome)}/mo)`
    : `My Financial Twin (${money(realSummary.monthlyIncome)}/mo · ${money(
        realSummary.netWorth
      )} net worth)`;

  const sendQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setDraft("");
    setLoading(true);

    const userMsg: CopilotMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
      isSample: thread.useSampleDemo,
    };

    const det = runDeterministicCopilot(
      trimmed,
      store.profile,
      thread.useSampleDemo,
      thread.context
    );

    const finalResult = copilot.apiKey
      ? await enhanceWithGeminiIfKeyPresent(copilot.apiKey, trimmed, det)
      : det;

    copilot.appendExchange(
      thread.id,
      userMsg,
      finalResult.message,
      finalResult.nextContext
    );
    setLoading(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuery(draft);
  };

  const handleConfirmAction = (action: CopilotActionProposal) => {
    if (action.kind === "save-simulation" && action.simulationToSave) {
      simStore.saveScenario(
        action.simulationToSave.name,
        action.simulationToSave.input,
        action.simulationToSave.snapshot
      );
    } else if (action.kind === "save-stress" && action.stressToSave) {
      stressStore.saveScenario(
        action.stressToSave.name,
        action.stressToSave.input,
        action.stressToSave.snapshot
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl">AI Copilot</h1>
          <p className="mt-1 text-sm text-neutral-300">
            Your financial twin understands your money. Just ask.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowKeyModal(true)}
            className={`rounded-2xl px-3.5 py-2 text-xs font-semibold ${
              copilot.apiKey
                ? "bg-leaf text-white"
                : "bg-tile text-neutral-300 hover:text-white"
            }`}
          >
            {copilot.apiKey ? "Live Gemini AI Connected" : "Local Deterministic Mode · Connect Key"}
          </button>
          <button
            type="button"
            onClick={() => copilot.loadSampleDemoConversation(store.profile)}
            className="rounded-2xl bg-amber px-3.5 py-2 text-xs font-bold text-black hover:opacity-90"
          >
            Load Sample Demo
          </button>
          <button
            type="button"
            onClick={() => copilot.newConversation(false)}
            className="rounded-2xl bg-sage px-4 py-2 font-display text-xs text-black hover:opacity-90"
          >
            + New Chat
          </button>
        </div>
      </div>

      {/* Main Layout: Conversation History Sidebar + Active Chat */}
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        {/* Conversation History & Context */}
        <aside className="space-y-4">
          <div className="rounded-3xl bg-black p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
              Financial Context
            </p>
            <p className="mt-1 text-xs font-bold text-sage">{activeContextLabel}</p>
            <div className="mt-3 flex gap-1.5">
              <button
                type="button"
                onClick={() => copilot.toggleSampleDemo(false)}
                className={`flex-1 rounded-xl px-2 py-1.5 text-[11px] ${
                  !thread.useSampleDemo ? "bg-white text-black font-bold" : "bg-panel text-neutral-400"
                }`}
              >
                My Twin
              </button>
              <button
                type="button"
                onClick={() => copilot.toggleSampleDemo(true)}
                className={`flex-1 rounded-xl px-2 py-1.5 text-[11px] ${
                  thread.useSampleDemo ? "bg-amber text-black font-bold" : "bg-panel text-neutral-400"
                }`}
              >
                Sample
              </button>
            </div>
          </div>

          <div className="rounded-3xl bg-black p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                History
              </p>
              {thread.messages.length > 0 && (
                <button
                  type="button"
                  onClick={copilot.clearActiveConversation}
                  className="text-[11px] text-coral underline"
                >
                  Clear chat
                </button>
              )}
            </div>
            <ul className="space-y-1.5">
              {copilot.threads.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => copilot.setActiveId(t.id)}
                    className={`w-full truncate rounded-xl px-3 py-2 text-left text-xs ${
                      t.id === thread.id
                        ? "bg-panel font-bold text-white"
                        : "text-neutral-400 hover:bg-panel/50 hover:text-neutral-200"
                    }`}
                  >
                    {t.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Active Chat Panel */}
        <section className="flex min-h-[540px] flex-col justify-between space-y-4 rounded-[2rem] bg-panel border border-neutral-800 p-4 sm:p-5">
          {/* Messages or Empty Suggested Questions */}
          <div className="max-h-[540px] flex-1 space-y-4 overflow-y-auto pr-1">
            {thread.messages.length === 0 ? (
              <div className="space-y-5 py-2">
                <div className="rounded-3xl bg-black p-5">
                  <h2 className="font-display text-lg">Ask anything about your finances</h2>
                  <p className="mt-1 text-xs text-neutral-400">
                    Every answer runs through MoneyTwin’s deterministic engines from Modules 1–4.
                    Click any suggestion below or type your own question.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {suggestedGroups.map((grp) => (
                    <div key={grp.title} className="rounded-3xl bg-black p-4">
                      <span
                        className={`inline-block rounded-lg px-2.5 py-1 text-[11px] font-bold ${grp.tone}`}
                      >
                        {grp.title}
                      </span>
                      <div className="mt-3 space-y-1.5">
                        {grp.questions.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => void sendQuery(q)}
                            className="block w-full rounded-xl bg-panel px-3 py-2 text-left text-xs text-neutral-200 hover:bg-tile"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {thread.messages.map((msg) => (
                  <CopilotMessageCard
                    key={msg.id}
                    message={msg}
                    onNavigate={onNavigate}
                    onConfirmAction={handleConfirmAction}
                    onFollowUp={(q) => void sendQuery(q)}
                  />
                ))}
                {loading && (
                  <div className="rounded-3xl bg-black p-4 text-xs text-neutral-400">
                    Running financial calculations…
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Chat Input Form */}
          <form onSubmit={handleSubmit} className="flex gap-2 pt-2">
            <input
              aria-label="Ask MoneyTwin AI Copilot"
              className="flex-1 rounded-2xl border border-neutral-700 bg-black px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-white"
              placeholder="Ask e.g. 'Can I afford a ₹1,20,000 laptop?' or 'What if I lose my job for 3 months?'"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button
              type="submit"
              disabled={loading || !draft.trim()}
              className="rounded-2xl bg-coral px-5 py-3 font-display text-sm text-black disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>
      </div>

      {/* Optional Runtime API Key Modal (sessionStorage only, never hardcoded) */}
      {showKeyModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-30 grid place-items-center bg-black/80 p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-panel p-6">
            <h2 className="font-display text-lg">Connect Gemini API Key (Optional)</h2>
            <p className="mt-2 text-xs leading-relaxed text-neutral-300">
              All financial math always runs locally through MoneyTwin’s deterministic engines.
              Connecting your own Gemini API key enhances natural-language explanations. Your key
              is stored only in this browser tab’s <code className="text-sage">sessionStorage</code>{" "}
              and is never saved to source code.
            </p>
            <input
              type="password"
              aria-label="Gemini API key"
              placeholder="AIza..."
              className="mt-4 w-full rounded-2xl border border-neutral-700 bg-black px-4 py-3 text-sm text-white outline-none focus:ring-2 focus:ring-white"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
            />
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  copilot.setApiKey(keyInput);
                  setShowKeyModal(false);
                }}
                className="flex-1 rounded-2xl bg-sage py-3 text-sm font-bold text-black"
              >
                Save for Session
              </button>
              {copilot.apiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setKeyInput("");
                    copilot.setApiKey("");
                    setShowKeyModal(false);
                  }}
                  className="rounded-2xl bg-coral px-4 py-3 text-sm font-bold text-black"
                >
                  Disconnect
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="button"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

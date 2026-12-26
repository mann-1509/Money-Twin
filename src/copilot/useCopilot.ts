import { useEffect, useState } from "react";
import type { Profile } from "../types";
import { runDeterministicCopilot } from "./orchestrator";
import type { CopilotMessage, CopilotThread } from "./types";

const THREADS_KEY = "moneytwin-copilot-threads";
const API_KEY_SESSION = "moneytwin-gemini-key";

function createEmptyThread(useSampleDemo = false): CopilotThread {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: useSampleDemo ? "Sample Demo Conversation" : "New Financial Chat",
    createdAt: now,
    updatedAt: now,
    useSampleDemo,
    context: {},
    messages: [],
  };
}

function loadThreads(): CopilotThread[] {
  try {
    const raw = localStorage.getItem(THREADS_KEY);
    if (!raw) return [createEmptyThread(false)];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : [createEmptyThread(false)];
  } catch {
    return [createEmptyThread(false)];
  }
}

export function useCopilot() {
  const [threads, setThreads] = useState<CopilotThread[]>(loadThreads);
  const [activeId, setActiveId] = useState<string>(() => threads[0].id);
  const [apiKey, setApiKeyState] = useState<string>(() => {
    try {
      return sessionStorage.getItem(API_KEY_SESSION) ?? "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(THREADS_KEY, JSON.stringify(threads));
    } catch {
      return;
    }
  }, [threads]);

  const setApiKey = (key: string) => {
    setApiKeyState(key);
    try {
      if (key.trim()) sessionStorage.setItem(API_KEY_SESSION, key.trim());
      else sessionStorage.removeItem(API_KEY_SESSION);
    } catch {
      return;
    }
  };

  const activeThread =
    threads.find((t) => t.id === activeId) ?? threads[0];

  const newConversation = (useSampleDemo = false) => {
    const next = createEmptyThread(useSampleDemo);
    setThreads((prev) => [next, ...prev]);
    setActiveId(next.id);
    return next.id;
  };

  const clearActiveConversation = () => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, messages: [], context: {}, updatedAt: new Date().toISOString() }
          : t
      )
    );
  };

  const toggleSampleDemo = (useSampleDemo: boolean) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, useSampleDemo, updatedAt: new Date().toISOString() }
          : t
      )
    );
  };

  const appendExchange = (
    threadId: string,
    userMessage: CopilotMessage,
    assistantMessage: CopilotMessage,
    nextContext: CopilotThread["context"]
  ) => {
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        const isFirst = t.messages.length === 0;
        return {
          ...t,
          title: isFirst
            ? userMessage.content.slice(0, 42) +
              (userMessage.content.length > 42 ? "…" : "")
            : t.title,
          updatedAt: new Date().toISOString(),
          context: nextContext,
          messages: [...t.messages, userMessage, assistantMessage],
        };
      })
    );
  };

  const loadSampleDemoConversation = (profile: Profile) => {
    const threadId = newConversation(true);
    const q1 = "Can I afford a ₹1,20,000 laptop?";
    const r1 = runDeterministicCopilot(q1, profile, true, {});
    const q2 = "Compare both.";
    const r2 = runDeterministicCopilot(q2, profile, true, r1.nextContext);
    const q3 = "What if I lose my job for three months after buying it?";
    const r3 = runDeterministicCopilot(q3, profile, true, r2.nextContext);

    const now = new Date().toISOString();
    const msgs: CopilotMessage[] = [
      { id: crypto.randomUUID(), role: "user", content: q1, createdAt: now, isSample: true },
      r1.message,
      { id: crypto.randomUUID(), role: "user", content: q2, createdAt: now, isSample: true },
      r2.message,
      { id: crypto.randomUUID(), role: "user", content: q3, createdAt: now, isSample: true },
      r3.message,
    ];

    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              title: "Sample: Laptop + 3m Job Loss",
              context: r3.nextContext,
              messages: msgs,
            }
          : t
      )
    );
  };

  return {
    threads,
    activeThread,
    setActiveId,
    apiKey,
    setApiKey,
    newConversation,
    clearActiveConversation,
    toggleSampleDemo,
    appendExchange,
    loadSampleDemoConversation,
  };
}

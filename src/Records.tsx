import { FormEvent, useState } from "react";
import { goalProgress, money, toMonthly } from "./finance";
import { schema } from "./schema";
import type { Entry, Kind } from "./types";
import type { Store } from "./useProfile";

export default function Records({ kind, store }: { kind: Kind; store: Store }) {
  const { title, noun, categories, amountLabel, frequencies, extras } = schema[kind];
  const blank = { name: "", category: categories[0], amount: "", frequency: "Monthly", emi: "", contribution: "", saved: "", date: "" };
  const [draft, setDraft] = useState<Record<string, string>>(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [error, setError] = useState("");
  const entries = store.profile[kind];
  const set = (key: string, value: string) => setDraft({ ...draft, [key]: value });
  const reset = () => { setDraft(blank); setEditing(null); setError(""); };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const numbers = { amount: Number(draft.amount), emi: Number(draft.emi), contribution: Number(draft.contribution), saved: Number(draft.saved) };
    if (!draft.name.trim()) return setError("Enter a description.");
    if (!(numbers.amount > 0)) return setError(`${amountLabel} must be more than 0.`);
    if ([numbers.emi, numbers.contribution, numbers.saved].some((n) => !(n >= 0))) return setError("Values cannot be negative.");
    if (kind === "goals" && !draft.date) return setError("Choose a target date.");
    store.save(kind, { id: editing ?? crypto.randomUUID(), name: draft.name.trim(), category: draft.category, frequency: frequencies ? draft.frequency : undefined, date: draft.date, ...numbers });
    reset();
  };

  const edit = (entry: Entry) => {
    setEditing(entry.id);
    setDraft(Object.fromEntries(Object.entries({ ...blank, ...entry }).map(([key, value]) => [key, String(value ?? "")])));
  };

  const total = entries.reduce((sum, e) => sum + (frequencies ? toMonthly(e) : e.amount), 0);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <section>
        <h1 className="heading">{title}</h1>
        <p className="mb-6 font-display text-4xl">{money(total)}<span className="ml-2 text-sm text-neutral-500">{frequencies ? "per month" : "total"}</span></p>
        {entries.length === 0 && <p className="rounded-3xl bg-black p-8 text-neutral-400">Nothing here yet. Add your first {noun} using the form.</p>}
        <ul className="space-y-3">
          {entries.map((e) => (
            <li key={e.id} className="rounded-3xl bg-black p-5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="mr-auto">
                  <p className="font-bold">{e.name}</p>
                  <p className="text-sm text-neutral-400">{kind === "goals" ? `Due ${e.date}` : [e.category, e.frequency].filter(Boolean).join(", ")}{e.emi ? `, EMI ${money(e.emi)}` : ""}{e.contribution ? `, invests ${money(e.contribution)} monthly` : ""}</p>
                </div>
                <p className="font-display">{money(e.amount)}</p>
                <button className="rounded-xl bg-tile px-3 py-2 text-sm" onClick={() => edit(e)}>Edit</button>
                <button className="rounded-xl bg-coral px-3 py-2 text-sm text-black" onClick={() => setDeleting(e)}>Delete</button>
              </div>
              {kind === "goals" && (
                <div className="mt-4">
                  <div className="h-2 rounded-full bg-tile"><div className="h-2 rounded-full bg-sage" style={{ width: `${goalProgress(e)}%` }} /></div>
                  <p className="mt-2 text-sm text-neutral-400">{money(e.saved ?? 0)} saved, {goalProgress(e).toFixed(0)}% complete</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
      <form onSubmit={submit} noValidate className="h-fit space-y-3 rounded-[2rem] bg-sage p-5 text-black">
        <h2 className="font-display text-xl">{editing ? "Edit" : "Add"} {noun}</h2>
        <label className="block text-sm">Description<input className="field" value={draft.name} onChange={(e) => set("name", e.target.value)} /></label>
        {categories.length > 1 && <label className="block text-sm">Category<select className="field" value={draft.category} onChange={(e) => set("category", e.target.value)}>{categories.map((c) => <option className="bg-panel text-white" key={c}>{c}</option>)}</select></label>}
        <label className="block text-sm">{amountLabel} (₹)<input type="number" min="0" className="field font-display text-xl" value={draft.amount} onChange={(e) => set("amount", e.target.value)} /></label>
        {frequencies && <label className="block text-sm">Frequency<select className="field" value={draft.frequency} onChange={(e) => set("frequency", e.target.value)}>{frequencies.map((f) => <option className="bg-panel text-white" key={f}>{f}</option>)}</select></label>}
        {extras.map(({ key, label }) => <label key={key} className="block text-sm">{label}<input type={key === "date" ? "date" : "number"} min="0" className="field" value={draft[key]} onChange={(e) => set(key, e.target.value)} /></label>)}
        {error && <p role="alert" className="font-bold">{error}</p>}
        <button className="button w-full">{editing ? "Save changes" : `Add ${noun}`}</button>
        {editing && <button type="button" className="w-full text-sm underline" onClick={reset}>Cancel</button>}
      </form>
      {deleting && (
        <div role="alertdialog" aria-modal="true" className="fixed inset-0 z-20 grid place-items-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-panel p-6">
            <p className="mb-5">Delete “{deleting.name}”? This cannot be undone.</p>
            <div className="flex gap-3">
              <button className="flex-1 rounded-2xl bg-coral py-3 text-black" onClick={() => { store.remove(kind, deleting.id); if (editing === deleting.id) reset(); setDeleting(null); }}>Delete</button>
              <button autoFocus className="button flex-1" onClick={() => setDeleting(null)}>Keep it</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { byCategory, goalProgress, money, summarize } from "./finance";
import type { Store } from "./useProfile";

const tones = ["bg-violet", "bg-amber text-black", "bg-coral text-black", "bg-black"];

export default function Overview({ store }: { store: Store }) {
  const { profile } = store;
  const s = summarize(profile);
  const categories = byCategory(profile.expenses);
  const flow = [
    { name: "Income", value: s.monthlyIncome, color: "#8bbb8e" },
    { name: "Expenses", value: s.monthlyExpenses, color: "#e2805c" },
    { name: "EMIs", value: s.emis, color: "#e2ac5b" },
    { name: "Invested", value: s.investments, color: "#5347dc" },
  ];
  const stack = [["Total assets", money(s.totalAssets), "bg-tile"], ["Total liabilities", money(s.totalLiabilities), "bg-neutral-700"]];
  const monthly = [["Monthly income", money(s.monthlyIncome)], ["Monthly expenses", money(s.monthlyExpenses)], ["Monthly savings", money(s.savings)], ["Savings rate", `${s.savingsRate.toFixed(1)}%`]];

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-6">
        <section>
          <h1 className="heading">Net worth</h1>
          <p className="font-display text-4xl tabular-nums sm:text-5xl">{money(s.netWorth)}</p>
          <span className="mt-3 inline-block rounded-lg bg-leaf px-3 py-1 text-sm">{s.emergencyMonths.toFixed(1)} months of emergency cover</span>
        </section>
        <section>
          <h2 className="heading">Where your money goes each month</h2>
          {categories.length === 0 && <p className="text-neutral-400">Add an expense to see the breakdown.</p>}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {categories.map((c, i) => (
              <article key={c.name} className={`rounded-3xl p-4 ${tones[i % tones.length]}`}>
                <p className="font-bold">{c.name}</p>
                <p className="my-4 font-display text-lg">{money(c.value)}</p>
                <p className="text-sm">{((c.value / s.monthlyExpenses) * 100).toFixed(0)}% of expenses</p>
              </article>
            ))}
          </div>
        </section>
        <div className="grid gap-3 lg:grid-cols-2">
          <section className="rounded-3xl bg-black p-5">
            <h2 className="heading">Income and outgoings</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={flow}>
                <XAxis dataKey="name" stroke="#888" tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip cursor={false} formatter={(v: number) => money(v)} contentStyle={{ background: "#e2ac5b", border: 0, borderRadius: 10 }} itemStyle={{ color: "#000" }} labelStyle={{ color: "#000" }} />
                <Bar dataKey="value" radius={10} isAnimationActive={false}>{flow.map((f) => <Cell key={f.name} fill={f.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </section>
          <section className="rounded-3xl bg-black p-5">
            <h2 className="heading">Goals</h2>
            {profile.goals.length === 0 && <p className="text-neutral-400">No goals yet. Add one under Financial Goals.</p>}
            {profile.goals.map((g) => (
              <div key={g.id} className="mb-4">
                <div className="mb-2 flex justify-between text-sm"><span>{g.name}</span><span>{goalProgress(g).toFixed(0)}%</span></div>
                <div className="h-2 rounded-full bg-tile"><div className="h-2 rounded-full bg-sage" style={{ width: `${goalProgress(g)}%` }} /></div>
              </div>
            ))}
          </section>
        </div>
      </div>
      <aside>
        {stack.map(([label, value, tone]) => <div key={label} className={`-mb-5 flex justify-between rounded-[2rem] px-5 pb-9 pt-5 text-neutral-300 ${tone}`}><span>{label}</span><span>{value}</span></div>)}
        <div className="relative rounded-[2rem] bg-coral p-5 text-black">
          <p>Monthly cash flow</p>
          <p className="mt-3 font-display text-3xl">{money(s.cashFlow)}</p>
        </div>
        <dl className="mt-3 rounded-[2rem] bg-sage p-3 text-black">
          {monthly.map(([label, value]) => <div key={label} className="mb-2 rounded-2xl border border-black/50 p-4 last:mb-0"><dt className="text-sm">{label}</dt><dd className="font-display text-2xl">{value}</dd></div>)}
        </dl>
      </aside>
    </div>
  );
}

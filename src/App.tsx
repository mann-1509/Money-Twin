import { useState } from "react";
import Copilot from "./copilot/Copilot";
import FutureVision from "./future/FutureVision";
import FinancialGoals from "./goals/FinancialGoals";
import MorphedNav from "./MorphedNav";
import Overview from "./Overview";
import Records from "./Records";
import Settings from "./settings/Settings";
import { useSettings } from "./settings/useSettings";
import SimulationLab from "./simulation/SimulationLab";
import StressTesting from "./stress/StressTesting";
import type { Kind } from "./types";
import { useProfile } from "./useProfile";

const pages = ["Overview", "My Financial Twin", "Simulation Lab", "Future Vision", "Stress Testing", "AI Copilot", "Financial Goals", "Settings"];
const icons = ["▦", "◔", "⚗", "◎", "⚡", "✦", "⚑", "⚙"];
const tabs: Kind[] = ["income", "expenses", "assets", "liabilities"];

export default function App() {
  const [page, setPage] = useState(pages[0]);
  const [tab, setTab] = useState<Kind>("income");
  const store = useProfile();
  const settingsStore = useSettings();

  return (
    <div className="min-h-screen p-2 sm:p-3 pb-24">
      <div className="mx-auto max-w-7xl">
        <main className="min-h-[calc(100vh-6rem)] rounded-[2rem] bg-panel p-4 sm:p-7">
          {page === "Overview" && <Overview store={store} />}
          {page === "My Financial Twin" && (
            <>
              <div className="mb-6 flex flex-wrap gap-2">
                {tabs.map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-full px-5 py-2 capitalize ${tab === t ? "bg-white text-black" : "bg-black"}`}>{t}</button>)}
              </div>
              <Records key={tab} kind={tab} store={store} />
            </>
          )}
          {page === "Simulation Lab" && <SimulationLab store={store} />}
          {page === "Future Vision" && <FutureVision store={store} onNavigate={setPage} />}
          {page === "Stress Testing" && <StressTesting store={store} />}
          {page === "AI Copilot" && <Copilot store={store} onNavigate={setPage} />}
          {page === "Financial Goals" && <FinancialGoals store={store} />}
          {page === "Settings" && <Settings store={store} settingsStore={settingsStore} />}
          {!["Overview", "My Financial Twin", "Simulation Lab", "Future Vision", "Stress Testing", "AI Copilot", "Financial Goals", "Settings"].includes(page) && (
            <section><h1 className="heading">{page}</h1><p className="text-neutral-400">This module is not built yet. It will arrive after the Financial Twin Engine.</p></section>
          )}
        </main>
      </div>
      <MorphedNav pages={pages} icons={icons} activePage={page} onSelect={setPage} />
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import coinLogo from "./assets/coin-logo.png";

interface Props {
  pages: string[];
  icons: string[];
  activePage: string;
  onSelect: (page: string) => void;
}

export default function MorphedNav({ pages, icons, activePage, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeIndex = Math.max(0, pages.indexOf(activePage));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  const handleSelect = (page: string) => {
    onSelect(page);
    setOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2"
    >
      {/* Morphed Floating Menu Container */}
      <nav
        aria-label="Primary navigation"
        className={`mx-auto overflow-hidden border border-neutral-800 bg-black shadow-2xl transition-all duration-300 ease-out ${
          open
            ? "w-full rounded-[2rem] p-3"
            : "w-fit min-w-[280px] max-w-full rounded-full px-2.5 py-2"
        }`}
      >
        {/* Expanded Morphed Grid */}
        <div
          className={`grid transition-all duration-300 ease-out ${
            open
              ? "mb-3 grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0 pointer-events-none"
          }`}
        >
          <div className="overflow-hidden">
            <div className="mb-2 flex items-center justify-between px-2 pt-1">
              <span className="font-display text-xs tracking-wider text-neutral-400">
                MONEYTWIN NAVIGATION
              </span>
              <span className="text-[11px] text-neutral-500">8 Modules</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {pages.map((p, i) => {
                const isActive = p === activePage;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handleSelect(p)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs transition-colors ${
                      isActive
                        ? "bg-sage font-bold text-black"
                        : "bg-panel text-neutral-300 hover:bg-tile hover:text-white"
                    }`}
                  >
                    <span className={`text-base ${isActive ? "text-black" : "text-coral"}`}>
                      {icons[i]}
                    </span>
                    <span className="truncate">{p}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Compact Bottom Pill Bar (Always visible, morphs with expanded panel) */}
        <div className="flex items-center justify-between gap-2">
          {/* Brand Coin Logo */}
          <button
            type="button"
            onClick={() => handleSelect(pages[0])}
            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-panel transition hover:scale-105"
            aria-label="Go to Overview"
          >
            <img
              src={coinLogo}
              alt="MoneyTwin logo"
              className="h-8 w-8 object-contain object-center"
              style={{ imageRendering: "pixelated" }}
            />
          </button>

          {/* Quick-access icon strip on wider screens when collapsed */}
          {!open && (
            <div className="hidden items-center gap-1 sm:flex">
              {pages.slice(0, 6).map((p, i) => {
                const isActive = p === activePage;
                return (
                  <button
                    key={p}
                    type="button"
                    title={p}
                    aria-label={p}
                    onClick={() => handleSelect(p)}
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-sm transition-colors ${
                      isActive
                        ? "bg-sage font-bold text-black"
                        : "text-neutral-400 hover:bg-panel hover:text-white"
                    }`}
                  >
                    {icons[i]}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Page Pill */}
          <div className="flex items-center gap-2 rounded-full bg-panel px-3.5 py-1.5 text-xs font-semibold text-white">
            <span className="text-coral">{icons[activeIndex]}</span>
            <span className="max-w-[140px] truncate">{activePage}</span>
          </div>

          {/* Morph Toggle Button */}
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setOpen((v) => !v)}
            className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 font-display text-xs transition-colors ${
              open
                ? "bg-coral text-black"
                : "bg-tile text-white hover:bg-neutral-700"
            }`}
          >
            <span>{open ? "Close" : "Menu"}</span>
            <span className="text-[10px]">{open ? "✕" : "▲"}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

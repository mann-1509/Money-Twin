import { useState } from "react";

export default function MetricTooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        aria-label="Metric explanation"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        className="ml-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full border border-current/40 text-[10px] font-bold opacity-75 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-white"
      >
        ?
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-30 mb-2 w-56 -translate-x-1/2 rounded-xl bg-amber p-3 text-left font-body text-xs font-normal leading-relaxed text-black shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}

"use client";

import { Lock } from "lucide-react";
import { UNIVERSES } from "@/content";
import type { MapPoint, Universe } from "@/content/types";
import { UniverseIcon } from "./ui";

interface UniverseMapProps {
  selectedId: string | null;
  onSelect: (id: string) => void;
  progressOf?: (universeId: string) => { done: number; total: number };
}

function Links({ pick, className }: { pick: (universe: Universe) => MapPoint; className: string }) {
  const lines = UNIVERSES.flatMap((universe) =>
    universe.links.map((targetId) => {
      const target = UNIVERSES.find((entry) => entry.id === targetId);
      return target ? { key: `${universe.id}-${targetId}`, from: pick(universe), to: pick(target), live: universe.status === "open" || target.status === "open", color: universe.accent } : null;
    }),
  ).filter((line) => line !== null);
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`absolute inset-0 h-full w-full ${className}`} aria-hidden>
      {lines.map((line) => (
        <line
          key={line.key}
          x1={line.from.x}
          y1={line.from.y}
          x2={line.to.x}
          y2={line.to.y}
          stroke={line.live ? line.color : "#323c53"}
          strokeOpacity={line.live ? 0.55 : 0.5}
          strokeWidth="1"
          strokeDasharray={line.live ? "5 7" : "2 6"}
          className={line.live ? "animate-dash" : ""}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

export function UniverseMap({ selectedId, onSelect, progressOf }: UniverseMapProps) {
  return (
    <div className="relative h-[780px] w-full overflow-hidden rounded-2xl border border-line bg-ink-900/40 md:aspect-[4/3] md:h-auto xl:aspect-[16/9]">
      <div className="starfield absolute inset-0 opacity-70" aria-hidden />
      <div className="grid-faint absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" aria-hidden />
      <Links pick={(universe) => universe.desktop} className="hidden md:block" />
      <Links pick={(universe) => universe.mobile} className="md:hidden" />
      <ul aria-label="Technology universes">
        {UNIVERSES.map((universe) => {
          const open = universe.status === "open";
          const selected = universe.id === selectedId;
          const progress = progressOf?.(universe.id);
          const size = open ? 76 : 56;
          return (
            <li
              key={universe.id}
              className="map-node absolute -translate-x-1/2 -translate-y-1/2"
              style={{ "--dx": universe.desktop.x, "--dy": universe.desktop.y, "--mx": universe.mobile.x, "--my": universe.mobile.y, "--accent": universe.accent } as React.CSSProperties}
            >
              <button type="button" onClick={() => onSelect(universe.id)} aria-pressed={selected} className="group flex flex-col items-center gap-2 rounded-xl p-1 outline-offset-4">
                <span className="relative grid place-items-center" style={{ width: size + 28, height: size + 28 }}>
                  {open && <span className="absolute inset-0 animate-pulse-soft rounded-full bg-[var(--accent)] opacity-30 blur-xl" aria-hidden />}
                  <span
                    className={`absolute inset-0 rounded-full border transition-all duration-300 ease-swift ${
                      selected ? "scale-100 border-[var(--accent)] opacity-90" : "scale-90 border-line-strong opacity-50 group-hover:scale-100 group-hover:opacity-90"
                    }`}
                    aria-hidden
                  />
                  {universe.territories.map((territory, index) => {
                    const angle = (index / universe.territories.length) * Math.PI * 2 - Math.PI / 2;
                    const radius = (size + 28) / 2;
                    return (
                      <span
                        key={territory.id}
                        aria-hidden
                        className={`absolute h-1.5 w-1.5 rounded-full ${territory.status === "open" ? "bg-[var(--accent)]" : "bg-line-strong"}`}
                        style={{ left: radius + Math.cos(angle) * radius - 3, top: radius + Math.sin(angle) * radius - 3 }}
                      />
                    );
                  })}
                  <span
                    className={`relative grid place-items-center rounded-full border transition-transform duration-300 ease-swift group-hover:scale-105 ${
                      open ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_16%,var(--color-ink-900))]" : "border-line-strong bg-ink-800"
                    }`}
                    style={{ width: size, height: size }}
                  >
                    <UniverseIcon name={universe.icon} className={`${open ? "h-7 w-7" : "h-5 w-5"} ${open || selected ? "text-[var(--accent)]" : "text-fg-dim group-hover:text-[var(--accent)]"}`} />
                    {!open && (
                      <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border border-line-strong bg-ink-900">
                        <Lock className="h-2.5 w-2.5 text-fg-dim" aria-hidden />
                      </span>
                    )}
                  </span>
                </span>
                <span className="max-w-[9.5rem] text-center">
                  <span className={`block text-[12px] font-medium leading-tight md:text-[13px] ${selected || open ? "text-fg" : "text-fg-muted group-hover:text-fg"}`}>{universe.name}</span>
                  <span className={`mt-0.5 font-mono text-[10px] uppercase tracking-wider text-fg-dim ${open ? "block" : "sr-only md:not-sr-only md:block"}`}>
                    {open ? (progress ? `${progress.done} of ${progress.total} missions` : "open") : "charted, not open yet"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

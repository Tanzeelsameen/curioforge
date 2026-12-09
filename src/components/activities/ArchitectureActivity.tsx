"use client";

import { X } from "lucide-react";
import { useState } from "react";
import type { ArchitectureActivity as ArchitectureConfig } from "@/content/types";
import type { ActivityProps } from "./shared";

const WIDTH = 1000;
const HEIGHT = 440;

export function ArchitectureActivity({ activity, onChange, result }: ActivityProps<ArchitectureConfig>) {
  const [edges, setEdges] = useState<[string, string][]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [checked, setChecked] = useState<{ result: typeof result; edges: [string, string][] }>({ result: null, edges: [] });
  if (result !== checked.result) setChecked({ result, edges });

  const node = (id: string) => activity.nodes.find((entry) => entry.id === id);
  const update = (next: [string, string][]) => {
    setEdges(next);
    onChange({ type: "architecture", edges: next });
  };
  const pick = (id: string) => {
    if (!source) return setSource(id);
    if (source === id) return setSource(null);
    const exists = edges.some(([a, b]) => a === source && b === id);
    update(exists ? edges.filter(([a, b]) => !(a === source && b === id)) : [...edges, [source, id]]);
    setSource(null);
  };
  const verdict = (from: string, to: string) => {
    const index = checked.edges.findIndex(([a, b]) => a === from && b === to);
    return index >= 0 ? checked.result?.checks[index] : undefined;
  };

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-fg-muted">
        {activity.prompt}{" "}
        <span className="text-fg">{source ? `Now pick where ${node(source)?.label} sends requests, or pick it again to cancel.` : "Pick a starting component."}</span>
      </p>
      <p className="text-[12px] text-fg-dim sm:hidden">Swipe the diagram sideways to see every component.</p>
      <div className="scroll-thin overflow-x-auto rounded-xl border border-line">
      <div className="relative min-w-[540px] bg-ink-900/50 grid-faint" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            {["#667089", "#5fd6a0", "#f2788a"].map((color, index) => (
              <marker key={color} id={`arrow-${index}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 10 5 0 10z" fill={color} />
              </marker>
            ))}
          </defs>
          {edges.map(([from, to]) => {
            const a = node(from);
            const b = node(to);
            if (!a || !b) return null;
            const check = verdict(from, to);
            const tone = check ? (check.passed ? 1 : 2) : 0;
            const color = ["#667089", "#5fd6a0", "#f2788a"][tone];
            const x1 = (a.x / 100) * WIDTH;
            const y1 = (a.y / 100) * HEIGHT;
            const x2 = (b.x / 100) * WIDTH;
            const y2 = (b.y / 100) * HEIGHT;
            const length = Math.hypot(x2 - x1, y2 - y1) || 1;
            const inset = 74;
            return (
              <line
                key={`${from}-${to}`}
                x1={x1 + ((x2 - x1) / length) * inset}
                y1={y1 + ((y2 - y1) / length) * 34}
                x2={x2 - ((x2 - x1) / length) * inset}
                y2={y2 - ((y2 - y1) / length) * 34}
                stroke={color}
                strokeWidth="2"
                strokeDasharray="6 6"
                className="animate-dash"
                markerEnd={`url(#arrow-${tone})`}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        {activity.nodes.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => pick(entry.id)}
            aria-pressed={source === entry.id}
            className={`absolute w-[104px] -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-ink-850 px-2 py-2 text-center transition-all duration-200 sm:w-[114px] ${
              source === entry.id ? "border-cyan shadow-[0_0_0_4px_rgb(99_210_238/0.15)]" : "border-line-strong hover:border-fg-dim"
            }`}
            style={{ left: `${entry.x}%`, top: `${entry.y}%` }}
          >
            <span className="block text-[12.5px] font-medium text-fg">{entry.label}</span>
            <span className="mt-0.5 block text-[10.5px] leading-tight text-fg-dim">{entry.role}</span>
          </button>
        ))}
      </div>
      </div>
      <div className="rounded-xl border border-line bg-ink-900/60 p-3">
        <p className="eyebrow mb-2">Connections ({edges.length})</p>
        {!edges.length && <p className="text-[13px] text-fg-dim">No connections yet.</p>}
        <ul className="space-y-1.5">
          {edges.map(([from, to]) => {
            const check = verdict(from, to);
            return (
              <li key={`${from}-${to}`} className="flex items-start gap-2 text-[13px]">
                <button type="button" onClick={() => update(edges.filter(([a, b]) => !(a === from && b === to)))} aria-label={`Remove connection from ${node(from)?.label} to ${node(to)?.label}`} className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border border-line text-fg-dim hover:border-rose/50 hover:text-rose">
                  <X className="h-3 w-3" aria-hidden />
                </button>
                <span>
                  <span className={`font-mono text-[12.5px] ${check ? (check.passed ? "text-green" : "text-rose") : "text-fg"}`}>
                    {node(from)?.label} {"->"} {node(to)?.label}
                  </span>
                  {check?.detail && <span className="block text-fg-muted">{check.detail}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

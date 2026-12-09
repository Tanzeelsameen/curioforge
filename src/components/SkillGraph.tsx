"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getSkill, getUniverse, missionsTeaching } from "@/content";
import type { Skill } from "@/content/types";
import { type Progress, type SkillState, skillReady, skillState } from "@/engine/progress";

const NODE_W = 172;
const NODE_H = 42;
const GAP_X = 54;
const GAP_Y = 14;

export const SKILL_STATE_STYLE: Record<SkillState | "charted", { label: string; stroke: string; fill: string; text: string }> = {
  charted: { label: "Charted, no missions yet", stroke: "#323c53", fill: "transparent", text: "#66718a" },
  undiscovered: { label: "Not discovered", stroke: "#323c53", fill: "#131824", text: "#9ba6bb" },
  discovered: { label: "Discovered", stroke: "#6a9bff", fill: "#131c30", text: "#e9edf5" },
  practiced: { label: "Practiced", stroke: "#63d2ee", fill: "#10232c", text: "#e9edf5" },
  mastered: { label: "Mastered", stroke: "#5fd6a0", fill: "#11261f", text: "#e9edf5" },
  revision: { label: "Needs revision", stroke: "#f2b45a", fill: "#2a2114", text: "#e9edf5" },
};

export function displayState(progress: Progress, skill: Skill, now: Date): SkillState | "charted" {
  return missionsTeaching(skill.id).length ? skillState(progress, skill.id, now) : "charted";
}

export function SkillGraph({ skills, progress, now }: { skills: Skill[]; progress: Progress; now: Date }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const layout = useMemo(() => {
    const ids = new Set(skills.map((skill) => skill.id));
    const depth = new Map<string, number>();
    const resolve = (skill: Skill): number => {
      const known = depth.get(skill.id);
      if (known !== undefined) return known;
      const inner = skill.prerequisites.filter((id) => ids.has(id)).map((id) => skills.find((entry) => entry.id === id)).filter((entry) => entry !== undefined);
      const value = inner.length ? Math.max(...inner.map(resolve)) + 1 : 0;
      depth.set(skill.id, value);
      return value;
    };
    skills.forEach(resolve);
    const columns: Skill[][] = [];
    for (const skill of skills) {
      const column = depth.get(skill.id) ?? 0;
      (columns[column] ??= []).push(skill);
    }
    const position = new Map<string, { x: number; y: number }>();
    const rows = Math.max(...columns.map((column) => column.length));
    columns.forEach((column, columnIndex) => {
      const offset = ((rows - column.length) * (NODE_H + GAP_Y)) / 2;
      column.forEach((skill, rowIndex) => position.set(skill.id, { x: columnIndex * (NODE_W + GAP_X) + 8, y: offset + rowIndex * (NODE_H + GAP_Y) + 8 }));
    });
    const edges = skills.flatMap((skill) => skill.prerequisites.filter((id) => ids.has(id)).map((id) => ({ from: id, to: skill.id })));
    return { position, edges, width: columns.length * (NODE_W + GAP_X) - GAP_X + 16, height: rows * (NODE_H + GAP_Y) - GAP_Y + 16 };
  }, [skills]);

  const selected = selectedId ? getSkill(selectedId) : undefined;
  const selectedState = selected ? displayState(progress, selected, now) : null;

  return (
    <div>
      <div className="scroll-thin overflow-x-auto rounded-xl border border-line bg-ink-900/40 p-3">
        <svg width={layout.width} height={layout.height} viewBox={`0 0 ${layout.width} ${layout.height}`} role="group" aria-label="Skill dependency graph">
          {layout.edges.map((edge) => {
            const a = layout.position.get(edge.from);
            const b = layout.position.get(edge.to);
            if (!a || !b) return null;
            const x1 = a.x + NODE_W;
            const y1 = a.y + NODE_H / 2;
            const x2 = b.x;
            const y2 = b.y + NODE_H / 2;
            const lit = Boolean(progress.skillPractice[edge.from]);
            const focused = selectedId === edge.from || selectedId === edge.to;
            return (
              <path
                key={`${edge.from}-${edge.to}`}
                d={`M${x1} ${y1} C${x1 + GAP_X / 2} ${y1}, ${x2 - GAP_X / 2} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={focused ? "#e9edf5" : lit ? "#63d2ee" : "#2a3347"}
                strokeOpacity={focused ? 0.9 : lit ? 0.6 : 1}
                strokeWidth={focused ? 1.6 : 1.1}
              />
            );
          })}
          {skills.map((skill) => {
            const point = layout.position.get(skill.id);
            if (!point) return null;
            const state = displayState(progress, skill, now);
            const style = SKILL_STATE_STYLE[state];
            const active = selectedId === skill.id;
            return (
              <g
                key={skill.id}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`${skill.name}: ${style.label}`}
                onClick={() => setSelectedId(active ? null : skill.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedId(active ? null : skill.id);
                  }
                }}
                className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-white"
              >
                <rect
                  x={point.x}
                  y={point.y}
                  width={NODE_W}
                  height={NODE_H}
                  rx={9}
                  fill={style.fill}
                  stroke={active ? "#e9edf5" : style.stroke}
                  strokeWidth={active ? 1.6 : 1.1}
                  strokeDasharray={state === "charted" ? "4 4" : undefined}
                  className="transition-colors duration-300"
                />
                <circle cx={point.x + 14} cy={point.y + NODE_H / 2} r={3.5} fill={state === "charted" || state === "undiscovered" ? "transparent" : style.stroke} stroke={style.stroke} />
                <text x={point.x + 26} y={point.y + NODE_H / 2 + 4} fontSize="12" fill={style.text} className="select-none font-sans">
                  {skill.name.length > 22 ? `${skill.name.slice(0, 21)}…` : skill.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5" aria-label="Legend">
        {(Object.keys(SKILL_STATE_STYLE) as (SkillState | "charted")[]).map((state) => (
          <li key={state} className="flex items-center gap-1.5 text-[11.5px] text-fg-dim">
            <span className="h-2.5 w-2.5 rounded-full border" style={{ borderColor: SKILL_STATE_STYLE[state].stroke, background: state === "charted" || state === "undiscovered" ? "transparent" : SKILL_STATE_STYLE[state].stroke }} aria-hidden />
            {SKILL_STATE_STYLE[state].label}
          </li>
        ))}
      </ul>
      {selected && selectedState ? (
        <div role="status" className="animate-rise mt-3 rounded-xl border border-line bg-ink-900/60 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold text-fg">{selected.name}</h3>
            <span className="rounded-full border px-2 py-0.5 font-mono text-[10.5px]" style={{ borderColor: SKILL_STATE_STYLE[selectedState].stroke, color: SKILL_STATE_STYLE[selectedState].stroke === "#323c53" ? "#9ba6bb" : SKILL_STATE_STYLE[selectedState].stroke }}>
              {SKILL_STATE_STYLE[selectedState].label}
            </span>
            <span className="font-mono text-[11px] text-fg-dim">{getUniverse(selected.universeId)?.name}</span>
          </div>
          <p className="mt-1.5 text-[13.5px] text-fg-muted">{selected.summary}</p>
          <dl className="mt-3 grid gap-3 text-[13px] sm:grid-cols-3">
            <div>
              <dt className="eyebrow mb-1">Builds on</dt>
              <dd className="text-fg-muted">
                {selected.prerequisites.length
                  ? selected.prerequisites.map((id) => `${getSkill(id)?.name}${progress.skillPractice[id] ? " (practiced)" : ""}`).join(", ")
                  : "Nothing. A starting point."}
                {selected.prerequisites.length > 0 && <span className="mt-1 block text-fg-dim">{skillReady(progress, selected.id) ? "Prerequisites met." : "Prerequisites not met yet."}</span>}
              </dd>
            </div>
            <div>
              <dt className="eyebrow mb-1">Related</dt>
              <dd className="text-fg-muted">{selected.related.length ? selected.related.map((id) => getSkill(id)?.name).join(", ") : "None listed"}</dd>
            </div>
            <div>
              <dt className="eyebrow mb-1">Practiced in</dt>
              <dd className="space-y-1">
                {missionsTeaching(selected.id).length ? (
                  missionsTeaching(selected.id).map((mission) => (
                    <Link key={mission.id} href={`/mission/${mission.id}`} className="block text-cyan underline-offset-2 hover:underline">
                      {mission.title}
                    </Link>
                  ))
                ) : (
                  <span className="text-fg-dim">No missions yet. This skill is charted for a future learning pack.</span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      ) : (
        <p className="mt-3 text-[12.5px] text-fg-dim">Select a skill to see what it builds on and where you can practice it.</p>
      )}
    </div>
  );
}

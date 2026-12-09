"use client";

import { ArrowRight, Lock } from "lucide-react";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useProgress } from "@/components/ProgressProvider";
import { Chip, LinkButton, Meter, UniverseIcon } from "@/components/ui";
import { UniverseMap } from "@/components/UniverseMap";
import { SKILLS, UNIVERSES, getSkill, getUniverse, missionsIn } from "@/content";
import { missionState, universeProgress } from "@/engine/progress";

export default function ExplorePage() {
  const { progress, ready } = useProgress();
  const [selectedId, setSelectedId] = useState("devops");
  const universe = getUniverse(selectedId) ?? UNIVERSES[0];
  const open = universe.status === "open";
  const missions = missionsIn(universe.id);
  const totals = universeProgress(progress, universe.id);
  const next = missions.find((mission) => ["available", "in_progress"].includes(missionState(progress, mission)));
  const bridges = SKILLS.filter((skill) => skill.universeId === universe.id)
    .flatMap((skill) => skill.prerequisites.map((id) => ({ skill, from: getSkill(id) })))
    .filter((bridge) => bridge.from && bridge.from.universeId !== universe.id);

  return (
    <AppShell>
      <div className="mb-6">
        <p className="eyebrow">Explore</p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">The CurioForge universe</h1>
        <p className="mt-2 max-w-2xl text-[14px] text-fg-muted">Eight worlds, connected by the skills they share. Select a world to see its territories. One is open today. The others are charted so you can see where each path leads.</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <UniverseMap selectedId={selectedId} onSelect={setSelectedId} progressOf={ready ? (id) => universeProgress(progress, id) : undefined} />
        <aside key={universe.id} aria-live="polite" className="panel animate-rise p-5" style={{ "--accent": universe.accent } as React.CSSProperties}>
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]">
              <UniverseIcon name={universe.icon} className="h-5 w-5 text-[var(--accent)]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[17px] font-semibold tracking-tight text-fg">{universe.name}</h2>
              <p className="text-[12.5px] text-fg-muted">{universe.tagline}</p>
            </div>
          </div>
          <p className="mt-4 text-[13.5px] leading-relaxed text-fg-muted">{universe.description}</p>

          {open ? (
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between font-mono text-[11px] text-fg-dim">
                <span>Progress</span>
                <span>
                  {totals.done} of {totals.total} missions
                </span>
              </div>
              <Meter value={totals.done} max={totals.total} label={`${universe.name} progress`} />
            </div>
          ) : (
            <p className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-ink-900/60 px-3 py-2.5 text-[12.5px] text-fg-muted">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fg-dim" aria-hidden />
              This world is charted but not open. Its territories and skills are mapped, and no missions exist for it yet.
            </p>
          )}

          <p className="eyebrow mb-2 mt-5">Territories</p>
          <ul className="space-y-1.5">
            {universe.territories.map((territory) => {
              const inTerritory = missionsIn(universe.id, territory.id);
              const done = inTerritory.filter((mission) => progress.missions[mission.id]?.completedAt).length;
              return (
                <li key={territory.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-ink-900/50 px-3 py-2">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${territory.status === "open" ? "bg-[var(--accent)]" : "bg-line-strong"}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13px] ${territory.status === "open" ? "text-fg" : "text-fg-muted"}`}>{territory.name}</span>
                    <span className="block truncate text-[11.5px] text-fg-dim">{territory.topics.join(", ")}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10.5px] text-fg-dim">{territory.status === "open" ? `${done}/${inTerritory.length}` : "charted"}</span>
                </li>
              );
            })}
          </ul>

          {bridges.length > 0 && (
            <>
              <p className="eyebrow mb-2 mt-5">Skills that carry over</p>
              <ul className="flex flex-wrap gap-1.5">
                {[...new Map(bridges.map((bridge) => [bridge.from?.id, bridge])).values()].slice(0, 6).map((bridge) => (
                  <li key={bridge.from?.id}>
                    <Chip tone={bridge.from && progress.skillPractice[bridge.from.id] ? "green" : "neutral"}>
                      {bridge.from?.name} {"->"} {bridge.skill.name}
                    </Chip>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            {open && next && (
              <LinkButton href={`/mission/${next.id}`} variant="primary">
                {progress.missions[next.id] ? "Continue" : "Start"}: {next.title}
              </LinkButton>
            )}
            <LinkButton href={`/world/${universe.id}`} variant={open && next ? "ghost" : "accent"}>
              {open ? "Enter this world" : "See what is charted"} <ArrowRight className="h-4 w-4" aria-hidden />
            </LinkButton>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

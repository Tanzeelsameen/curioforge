"use client";

import { ArrowLeft, Lock } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { MissionCard } from "@/components/MissionCard";
import { useProgress } from "@/components/ProgressProvider";
import { SkillGraph } from "@/components/SkillGraph";
import { Chip, LinkButton, Meter, SectionTitle, Skeleton, UniverseIcon } from "@/components/ui";
import { JOURNEYS, SKILLS, getUniverse, missionsIn } from "@/content";
import { missionState, stageProgress, universeProgress } from "@/engine/progress";

export default function WorldPage() {
  const { universeId } = useParams<{ universeId: string }>();
  const { progress, ready } = useProgress();
  const [now] = useState(() => new Date());
  const universe = getUniverse(universeId);

  if (!universe) {
    return (
      <AppShell>
        <div className="panel mx-auto max-w-lg p-8 text-center">
          <h1 className="text-lg font-semibold text-fg">This world is not on the map</h1>
          <LinkButton href="/explore" variant="primary" className="mt-5">
            Open the universe map
          </LinkButton>
        </div>
      </AppShell>
    );
  }

  const open = universe.status === "open";
  const totals = universeProgress(progress, universe.id);
  const skills = SKILLS.filter((skill) => skill.universeId === universe.id);
  const journeys = JOURNEYS.filter((journey) => journey.stages.some((stage) => stage.universeId === universe.id));

  return (
    <AppShell>
      <div style={{ "--accent": universe.accent } as React.CSSProperties}>
        <Link href="/explore" className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted hover:text-fg">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Universe map
        </Link>
        <header className="panel relative mt-4 overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-[var(--accent)] opacity-[0.09] blur-3xl" aria-hidden />
          <div className="starfield pointer-events-none absolute inset-0 opacity-40" aria-hidden />
          <div className="relative flex flex-wrap items-start gap-5">
            <span className="grid h-14 w-14 place-items-center rounded-2xl border border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]">
              <UniverseIcon name={universe.icon} className="h-7 w-7 text-[var(--accent)]" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{universe.name}</h1>
                {open ? <Chip tone="accent">open</Chip> : <Chip>charted, not open yet</Chip>}
              </div>
              <p className="mt-1 text-[14px] text-[var(--accent)]">{universe.tagline}</p>
              <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-fg-muted">{universe.description}</p>
              {open && (
                <div className="mt-5 max-w-sm">
                  <div className="mb-1.5 flex justify-between font-mono text-[11px] text-fg-dim">
                    <span>World progress</span>
                    <span>{ready ? `${totals.done} of ${totals.total} missions` : "..."}</span>
                  </div>
                  <Meter value={totals.done} max={totals.total} label="World progress" />
                </div>
              )}
            </div>
          </div>
        </header>

        {!open && (
          <p className="mt-5 flex items-start gap-2.5 rounded-xl border border-line bg-ink-900/60 px-4 py-3 text-[13.5px] text-fg-muted">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-fg-dim" aria-hidden />
            <span>
              Nothing here pretends to be a lesson. This world has a map and a skill outline, and missions will arrive as a learning pack. Until then, the skills it builds on are taught in <Link href="/world/devops" className="text-cyan underline-offset-2 hover:underline">DevOps &amp; Infrastructure</Link>.
            </span>
          </p>
        )}

        <section className="mt-10">
          <SectionTitle eyebrow="Territories" title={open ? "Your route through this world" : "What is charted"} />
          <ol className="space-y-4">
            {universe.territories.map((territory, index) => {
              const missions = missionsIn(universe.id, territory.id);
              const done = missions.filter((mission) => progress.missions[mission.id]?.completedAt).length;
              const live = territory.status === "open";
              return (
                <li key={territory.id} className="relative pl-9">
                  <span className={`absolute left-0 top-0.5 grid h-6 w-6 place-items-center rounded-full border font-mono text-[10.5px] ${live ? "border-[var(--accent)] text-[var(--accent)]" : "border-line-strong text-fg-dim"}`} aria-hidden>
                    {index + 1}
                  </span>
                  {index < universe.territories.length - 1 && <span className={`absolute bottom-[-1rem] left-[11px] top-8 w-px ${live ? "bg-[color-mix(in_srgb,var(--accent)_35%,transparent)]" : "bg-line"}`} aria-hidden />}
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 className={`text-[16px] font-semibold tracking-tight ${live ? "text-fg" : "text-fg-muted"}`}>{territory.name}</h3>
                    <span className="font-mono text-[11px] text-fg-dim">{live ? (ready ? `${done} of ${missions.length} complete` : "") : "charted"}</span>
                  </div>
                  <p className="mt-0.5 text-[13px] text-fg-muted">{territory.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {territory.topics.map((topic) => (
                      <Chip key={topic}>{topic}</Chip>
                    ))}
                  </div>
                  {live && !ready && <Skeleton className="mt-3 h-40" />}
                  {live && ready && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {missions.map((mission) => (
                        <MissionCard key={mission.id} mission={mission} state={missionState(progress, mission)} progress={progress} />
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <section className="mt-12">
          <SectionTitle eyebrow="Skill tree" title="How the concepts depend on each other" />
          <SkillGraph skills={skills} progress={progress} now={now} />
        </section>

        {journeys.length > 0 && (
          <section className="mt-12">
            <SectionTitle eyebrow="Learning paths" title="Paths that run through this world" />
            <div className="grid gap-3 md:grid-cols-2">
              {journeys.map((journey) => {
                const playable = journey.stages.filter((stage) => stage.missionIds.length);
                const done = playable.filter((stage) => {
                  const stage_ = stageProgress(progress, stage.missionIds);
                  return stage_.done === stage_.total;
                }).length;
                return (
                  <Link key={journey.id} href="/projects" className="panel block p-5 transition-colors hover:border-line-strong">
                    <h3 className="text-[15px] font-semibold text-fg">{journey.title}</h3>
                    <p className="mt-1 text-[13px] text-fg-muted">{journey.summary}</p>
                    <p className="mt-3 font-mono text-[11px] text-fg-dim">
                      {done} of {journey.stages.length} stages complete. {playable.length} stages are playable today.
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

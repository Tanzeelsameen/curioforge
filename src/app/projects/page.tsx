"use client";

import { Check, Lock } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useProgress } from "@/components/ProgressProvider";
import { Chip, Meter, SectionTitle } from "@/components/ui";
import { JOURNEYS, PROJECTS, getMission, getUniverse } from "@/content";
import type { JourneyStage } from "@/content/types";
import { type Progress, missionState, stageProgress } from "@/engine/progress";

function StageList({ stages, progress }: { stages: JourneyStage[]; progress: Progress }) {
  return (
    <ol className="mt-5 space-y-2">
      {stages.map((stage, index) => {
        const universe = getUniverse(stage.universeId);
        const { done, total } = stageProgress(progress, stage.missionIds);
        const complete = total > 0 && done === total;
        const next = stage.missionIds.map((id) => getMission(id)).find((mission) => mission && ["available", "in_progress"].includes(missionState(progress, mission)));
        return (
          <li key={stage.title} className={`flex items-start gap-3 rounded-xl border p-3.5 ${complete ? "border-green/30 bg-green/[0.04]" : "border-line bg-ink-850"}`} style={{ "--accent": universe?.accent } as React.CSSProperties}>
            <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border font-mono text-[10.5px] ${complete ? "border-green/40 text-green" : total ? "border-[var(--accent)] text-[var(--accent)]" : "border-line-strong text-fg-dim"}`}>
              {complete ? <Check className="h-3 w-3" aria-label="Complete" /> : total ? index + 1 : <Lock className="h-3 w-3" aria-label="Not open yet" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-[14px] font-medium ${total ? "text-fg" : "text-fg-muted"}`}>{stage.title}</p>
              <p className="text-[13px] text-fg-muted">{stage.detail}</p>
              <p className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-fg-dim">
                <span className="text-[var(--accent)]">{universe?.name}</span>
                {total ? (
                  <span>
                    {done} of {total} missions
                  </span>
                ) : (
                  <span>no missions exist for this stage yet</span>
                )}
              </p>
            </div>
            {next && (
              <Link href={`/mission/${next.id}`} className="shrink-0 self-center rounded-md border border-line px-2.5 py-1 text-[12px] text-fg-muted hover:border-line-strong hover:text-fg">
                {progress.missions[next.id] ? "Continue" : "Start"}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function summary(stages: JourneyStage[], progress: Progress) {
  const playable = stages.filter((stage) => stage.missionIds.length);
  const done = playable.filter((stage) => {
    const state = stageProgress(progress, stage.missionIds);
    return state.done === state.total;
  }).length;
  return { playable: playable.length, done, total: stages.length };
}

export default function ProjectsPage() {
  const { progress } = useProgress();
  return (
    <AppShell>
      <p className="eyebrow">Paths and projects</p>
      <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Where separate skills become one system</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-fg-muted">
        Finishing missions is not the goal. Building something real is. A project is a sequence of stages across several worlds, and each stage is completed by the missions that teach it. Stages in worlds that are not open yet are shown honestly as not available.
      </p>

      <section className="mt-10">
        <SectionTitle eyebrow="Cross-technology project" title="Projects" />
        <div className="grid gap-5">
          {PROJECTS.map((project) => {
            const totals = summary(project.stages, progress);
            return (
              <article key={project.id} className="panel p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-2xl">
                    <h2 className="text-[18px] font-semibold tracking-tight text-fg">{project.title}</h2>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted">{project.summary}</p>
                    <p className="mt-2 text-[13px] text-fg-dim">Outcome: {project.outcome}</p>
                  </div>
                  <Chip tone={totals.done === totals.total ? "green" : "neutral"}>
                    {totals.done} of {totals.total} stages
                  </Chip>
                </div>
                <div className="mt-4 max-w-md">
                  <Meter value={totals.done} max={totals.total} label={`${project.title} progress`} />
                  <p className="mt-2 font-mono text-[11px] text-fg-dim">
                    {totals.playable} of {totals.total} stages can be completed today. The project joins your portfolio when every stage is done.
                  </p>
                </div>
                <StageList stages={project.stages} progress={progress} />
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-12">
        <SectionTitle eyebrow="Learning paths" title="Journeys" />
        {JOURNEYS.map((journey) => {
          const totals = summary(journey.stages, progress);
          return (
            <article key={journey.id} className="panel p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[18px] font-semibold tracking-tight text-fg">{journey.title}</h2>
                  <p className="mt-1.5 text-[13.5px] text-fg-muted">{journey.summary}</p>
                </div>
                <Chip>
                  {totals.done} of {totals.total} stages
                </Chip>
              </div>
              <StageList stages={journey.stages} progress={progress} />
            </article>
          );
        })}
      </section>
    </AppShell>
  );
}

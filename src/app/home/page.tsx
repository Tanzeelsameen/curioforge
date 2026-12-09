"use client";

import { ArrowRight, CalendarCheck, Flame, Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { MissionCard } from "@/components/MissionCard";
import { useProgress } from "@/components/ProgressProvider";
import { SKILL_STATE_STYLE } from "@/components/SkillGraph";
import { Chip, LinkButton, Meter, SectionTitle, Skeleton, UniverseIcon } from "@/components/ui";
import { JOURNEYS, UNIVERSES, getMission, getSkill } from "@/content";
import {
  DAILY_BONUS,
  WEEKLY_BONUS,
  WEEKLY_TARGET,
  currentStreak,
  dayKey,
  levelInfo,
  missionState,
  recommendations,
  skillState,
  stageProgress,
  universeProgress,
  weekKey,
  weeklyCount,
} from "@/engine/progress";

export default function HomePage() {
  const { progress, ready } = useProgress();
  const [now] = useState(() => new Date());

  if (!ready) {
    return (
      <AppShell>
        <Skeleton className="h-40" />
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </AppShell>
    );
  }

  const level = levelInfo(progress.xp);
  const recommended = recommendations(progress, 4);
  const [current, ...others] = recommended;
  const started = Object.keys(progress.missions).length > 0;
  const dailyDone = progress.dailyClaims.includes(dayKey(now));
  const weekly = weeklyCount(progress, now);
  const weeklyDone = progress.weeklyClaims.includes(weekKey(now));
  const streak = currentStreak(progress.activeDays, now);
  const journey = JOURNEYS[0];
  const stageStates = journey.stages.map((stage) => ({ stage, ...stageProgress(progress, stage.missionIds) }));
  const activeStage = stageStates.find((entry) => entry.total > 0 && entry.done < entry.total);
  const recentSkills = Object.entries(progress.skillPractice)
    .sort((a, b) => b[1].last.localeCompare(a[1].last))
    .slice(0, 6)
    .map(([id]) => id);

  return (
    <AppShell>
      <section className="panel relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-cyan opacity-[0.07] blur-3xl" aria-hidden />
        <div className="relative grid gap-6 md:grid-cols-[1fr_300px] md:items-end">
          <div>
            <p className="eyebrow">{started ? "Welcome back" : "Welcome"}</p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{progress.profile.name ? `${progress.profile.name}, ready to explore?` : "Ready to explore?"}</h1>
            {current ? (
              <div className="mt-5">
                <p className="text-[13px] text-fg-muted">{progress.missions[current.id] ? "Continue where you left off" : started ? "Up next" : "Your first mission"}</p>
                <p className="mt-1 text-[18px] font-medium text-fg">{current.title}</p>
                <LinkButton href={`/mission/${current.id}`} variant="primary" size="lg" className="mt-4">
                  {progress.missions[current.id] ? "Continue mission" : "Start mission"} <ArrowRight className="h-4 w-4" aria-hidden />
                </LinkButton>
              </div>
            ) : (
              <p className="mt-4 max-w-md text-[14px] text-fg-muted">You have completed every mission that exists today, including the production incident. New learning packs will appear on the map.</p>
            )}
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-fg-muted">
                Level <span className="font-mono text-[22px] font-semibold text-fg">{level.level}</span>
              </span>
              <span className="font-mono text-[12px] text-fg-dim">
                {progress.xp} / {level.ceiling} XP
              </span>
            </div>
            <div className="mt-2">
              <Meter value={level.into} max={level.span} label={`Progress to level ${level.level + 1}`} />
            </div>
            <p className="mt-2 font-mono text-[11px] text-fg-dim">{level.ceiling - progress.xp} XP to level {level.level + 1}</p>
          </div>
        </div>
      </section>

      {!progress.profile.onboarded && (
        <p className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-ink-900/60 px-4 py-3 text-[13.5px] text-fg-muted">
          Tell us what you are curious about and we will suggest a starting path. It takes under a minute.
          <LinkButton href="/onboarding" size="sm" variant="accent">
            Personalise
          </LinkButton>
        </p>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <div className="panel p-5">
          <p className="eyebrow flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5" aria-hidden /> Daily quest
          </p>
          <p className="mt-2.5 text-[14.5px] font-medium text-fg">Solve one validated challenge today</p>
          <p className="mt-1 text-[13px] text-fg-muted">Any step of any mission counts, as long as your answer passes validation.</p>
          <p className="mt-3">{dailyDone ? <Chip tone="green">done today, +{DAILY_BONUS} XP earned</Chip> : <Chip>+{DAILY_BONUS} XP</Chip>}</p>
        </div>
        <div className="panel p-5">
          <p className="eyebrow flex items-center gap-1.5">
            <CalendarCheck className="h-3.5 w-3.5" aria-hidden /> Weekly challenge
          </p>
          <p className="mt-2.5 text-[14.5px] font-medium text-fg">Complete {WEEKLY_TARGET} missions this week</p>
          <div className="mt-3">
            <Meter value={Math.min(weekly, WEEKLY_TARGET)} max={WEEKLY_TARGET} label="Weekly challenge progress" />
          </div>
          <p className="mt-2 font-mono text-[11px] text-fg-dim">
            {Math.min(weekly, WEEKLY_TARGET)} of {WEEKLY_TARGET} · {weeklyDone ? `+${WEEKLY_BONUS} XP earned` : `+${WEEKLY_BONUS} XP on completion`}
          </p>
        </div>
        <div className="panel p-5">
          <p className="eyebrow flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5" aria-hidden /> Rhythm
          </p>
          <p className="mt-2.5 text-[14.5px] font-medium text-fg">
            {streak > 0 ? `${streak} day${streak === 1 ? "" : "s"} in a row` : `${progress.activeDays.length} learning day${progress.activeDays.length === 1 ? "" : "s"} so far`}
          </p>
          <p className="mt-1 text-[13px] text-fg-muted">A day counts when you solve something. Nothing is lost if you take a break.</p>
        </div>
      </div>

      <section className="mt-12">
        <SectionTitle eyebrow="Current journey" title={journey.title}>
          <Link href="/projects" className="text-[13px] text-fg-muted underline-offset-4 hover:text-fg hover:underline">
            All paths and projects
          </Link>
        </SectionTitle>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {stageStates.map(({ stage, done, total }, index) => {
            const complete = total > 0 && done === total;
            const active = activeStage?.stage === stage;
            return (
              <li key={stage.title} className={`rounded-xl border p-3.5 ${complete ? "border-green/30 bg-green/[0.04]" : active ? "border-cyan/50 bg-cyan/[0.05]" : "border-line bg-ink-850"}`}>
                <p className="font-mono text-[10.5px] text-fg-dim">
                  {String(index + 1).padStart(2, "0")} · {total ? `${done}/${total}` : "not open yet"}
                </p>
                <p className={`mt-1 text-[13px] font-medium leading-snug ${total ? "text-fg" : "text-fg-muted"}`}>{stage.title}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {others.length > 0 && (
        <section className="mt-12" style={{ "--accent": "#63d2ee" } as React.CSSProperties}>
          <SectionTitle eyebrow="Recommended" title="Also open to you now" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((mission) => (
              <MissionCard key={mission.id} mission={mission} state={missionState(progress, mission)} progress={progress} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-12 grid gap-5 lg:grid-cols-2">
        <div>
          <SectionTitle eyebrow="Skills" title="Recently practiced" />
          {recentSkills.length ? (
            <ul className="space-y-2">
              {recentSkills.map((id) => {
                const state = skillState(progress, id, now);
                return (
                  <li key={id} className="flex items-center gap-3 rounded-lg border border-line bg-ink-850 px-3.5 py-2.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: SKILL_STATE_STYLE[state].stroke }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] text-fg">{getSkill(id)?.name}</span>
                      <span className="block truncate text-[12px] text-fg-dim">{getSkill(id)?.summary}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10.5px] text-fg-dim">{SKILL_STATE_STYLE[state].label}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[13.5px] text-fg-dim">Skills appear here as soon as you solve your first step.</p>
          )}
        </div>
        <div>
          <SectionTitle eyebrow="Worlds" title="Progress and new territory" />
          <ul className="space-y-2">
            {UNIVERSES.map((universe) => {
              const totals = universeProgress(progress, universe.id);
              return (
                <li key={universe.id} style={{ "--accent": universe.accent } as React.CSSProperties}>
                  <Link href={`/world/${universe.id}`} className="flex items-center gap-3 rounded-lg border border-line bg-ink-850 px-3.5 py-2.5 transition-colors hover:border-line-strong">
                    <UniverseIcon name={universe.icon} className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] text-fg">{universe.name}</span>
                    {universe.status === "open" ? (
                      <span className="flex w-32 shrink-0 items-center gap-2">
                        <Meter value={totals.done} max={totals.total} label={`${universe.name} progress`} />
                        <span className="font-mono text-[10.5px] text-fg-dim">
                          {totals.done}/{totals.total}
                        </span>
                      </span>
                    ) : (
                      <span className="shrink-0 font-mono text-[10.5px] text-fg-dim">charted</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {Object.keys(progress.missions).some((id) => progress.missions[id].completedAt) && (
        <p className="mt-10 text-[12.5px] text-fg-dim">
          Last completed: {getMission(Object.entries(progress.missions).filter(([, record]) => record.completedAt).sort((a, b) => (b[1].completedAt ?? "").localeCompare(a[1].completedAt ?? ""))[0][0])?.title}.
        </p>
      )}
    </AppShell>
  );
}

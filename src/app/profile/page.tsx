"use client";

import { Award, HardDrive, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useProgress } from "@/components/ProgressProvider";
import { SKILL_STATE_STYLE, SkillGraph, displayState } from "@/components/SkillGraph";
import { Button, Chip, LinkButton, Meter, SectionTitle, Skeleton } from "@/components/ui";
import { ACHIEVEMENTS, MISSIONS, PROJECTS, SKILLS, UNIVERSES, getMission, getSkill, missionsIn } from "@/content";
import { currentStreak, levelInfo, stageProgress } from "@/engine/progress";

export default function ProfilePage() {
  const { progress, ready, saveProfile, reset, storageMode } = useProgress();
  const [now] = useState(() => new Date());
  const [universeId, setUniverseId] = useState("devops");
  const [confirming, setConfirming] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);

  if (!ready) {
    return (
      <AppShell>
        <Skeleton className="h-36" />
        <Skeleton className="mt-5 h-72" />
      </AppShell>
    );
  }

  const level = levelInfo(progress.xp);
  const completed = MISSIONS.filter((mission) => progress.missions[mission.id]?.completedAt).sort((a, b) =>
    (progress.missions[b.id].completedAt ?? "").localeCompare(progress.missions[a.id].completedAt ?? ""),
  );
  const states = SKILLS.map((skill) => ({ skill, state: displayState(progress, skill, now) }));
  const count = (state: string) => states.filter((entry) => entry.state === state).length;
  const revisit = states.filter((entry) => entry.state === "revision");
  const struggles = Object.entries(progress.missions).flatMap(([missionId, record]) =>
    Object.entries(record.stepsDone)
      .filter(([, step]) => step.revealed || step.attempts >= 4)
      .map(([stepId, step]) => ({ mission: getMission(missionId), step: getMission(missionId)?.steps.find((s) => s.id === stepId), revealed: step.revealed, attempts: step.attempts })),
  );
  const worlds = UNIVERSES.filter((universe) => {
    const missions = missionsIn(universe.id);
    return missions.length > 0 && missions.every((mission) => progress.missions[mission.id]?.completedAt);
  });
  const finishedProjects = PROJECTS.filter((project) => project.stages.every((stage) => stage.missionIds.length > 0 && stageProgress(progress, stage.missionIds).done === stage.missionIds.length));

  return (
    <AppShell>
      <section className="panel p-6 sm:p-8">
        <div className="flex flex-wrap items-start gap-6">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-cyan/40 bg-cyan/10 font-mono text-2xl font-semibold text-cyan" aria-label={`Level ${level.level}`}>
            {level.level}
          </div>
          <div className="min-w-0 flex-1">
            {draft === null ? (
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight text-fg">{progress.profile.name || "Explorer"}</h1>
                <button type="button" onClick={() => setDraft(progress.profile.name)} className="text-[12.5px] text-fg-dim underline-offset-4 hover:text-fg hover:underline">
                  Edit name
                </button>
              </div>
            ) : (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveProfile({ name: draft.trim() });
                  setDraft(null);
                }}
              >
                <input autoFocus value={draft} onChange={(event) => setDraft(event.target.value.slice(0, 40))} aria-label="Display name" className="h-10 rounded-lg border border-line bg-ink-900 px-3 text-[15px] text-fg" />
                <Button type="submit" variant="accent" size="sm">
                  Save
                </Button>
                <Button variant="quiet" size="sm" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
              </form>
            )}
            <p className="mt-1 text-[13px] text-fg-muted">
              Level {level.level} · {progress.xp} XP · {completed.length} of {MISSIONS.length} missions · {currentStreak(progress.activeDays, now)} day rhythm
            </p>
            <div className="mt-4 max-w-sm">
              <Meter value={level.into} max={level.span} label={`Progress to level ${level.level + 1}`} />
              <p className="mt-1.5 font-mono text-[11px] text-fg-dim">
                {level.ceiling - progress.xp} XP to level {level.level + 1}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-x-6 gap-y-1 text-center">
            {[
              ["Mastered", count("mastered")],
              ["Practiced", count("practiced")],
              ["Achievements", Object.keys(progress.achievements).length],
            ].map(([label, value]) => (
              <div key={label}>
                <dd className="font-mono text-2xl font-semibold text-fg">{value}</dd>
                <dt className="text-[11.5px] text-fg-dim">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mt-12">
        <SectionTitle eyebrow="Skill portfolio" title="Your skill graph">
          <label className="text-[12.5px] text-fg-muted">
            <span className="sr-only">World</span>
            <select value={universeId} onChange={(event) => setUniverseId(event.target.value)} className="h-9 rounded-lg border border-line bg-ink-900 px-2.5 text-[13px] text-fg">
              <option value="all">All worlds</option>
              {UNIVERSES.map((universe) => (
                <option key={universe.id} value={universe.id}>
                  {universe.name}
                </option>
              ))}
            </select>
          </label>
        </SectionTitle>
        <SkillGraph key={universeId} skills={universeId === "all" ? SKILLS : SKILLS.filter((skill) => skill.universeId === universeId)} progress={progress} now={now} />
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle eyebrow="Mastery" title="Skills by state" />
          {states.some((entry) => !["undiscovered", "charted"].includes(entry.state)) ? (
            <ul className="space-y-1.5">
              {states
                .filter((entry) => !["undiscovered", "charted"].includes(entry.state))
                .map(({ skill, state }) => (
                  <li key={skill.id} className="flex items-center gap-3 rounded-lg border border-line bg-ink-850 px-3.5 py-2">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: SKILL_STATE_STYLE[state].stroke }} aria-hidden />
                    <span className="flex-1 text-[13.5px] text-fg">{skill.name}</span>
                    <span className="font-mono text-[10.5px] text-fg-dim">
                      {SKILL_STATE_STYLE[state].label} · practiced {progress.skillPractice[skill.id]?.count ?? 0}x
                    </span>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[13.5px] text-fg-dim">No skills practiced yet. Your first mission takes about ten minutes.</p>
          )}
        </div>
        <div>
          <SectionTitle eyebrow="Areas for improvement" title="Worth another pass" />
          {revisit.length + struggles.length ? (
            <ul className="space-y-1.5">
              {revisit.map(({ skill }) => (
                <li key={skill.id} className="rounded-lg border border-amber/30 bg-amber/[0.04] px-3.5 py-2.5 text-[13px] text-fg-muted">
                  <span className="text-fg">{skill.name}</span> has not been practiced for more than three weeks.
                </li>
              ))}
              {struggles.map((entry) =>
                entry.mission && entry.step ? (
                  <li key={`${entry.mission.id}-${entry.step.id}`} className="rounded-lg border border-line bg-ink-850 px-3.5 py-2.5 text-[13px] text-fg-muted">
                    <Link href={`/mission/${entry.mission.id}`} className="text-cyan underline-offset-2 hover:underline">
                      {entry.mission.title}: {entry.step.title}
                    </Link>
                    <span className="block text-fg-dim">
                      {entry.revealed ? "Solved after seeing the solution." : `Solved after ${entry.attempts} attempts.`} Skills: {entry.step.skills.map((id) => getSkill(id)?.name).join(", ")}.
                    </span>
                  </li>
                ) : null,
              )}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[13.5px] text-fg-dim">Nothing flagged. Steps you solve only after seeing the solution, or after many attempts, are listed here so you can replay them.</p>
          )}
        </div>
      </section>

      <section className="mt-12">
        <SectionTitle eyebrow="Achievements" title={`${Object.keys(progress.achievements).length} of ${ACHIEVEMENTS.length} earned`} />
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENTS.map((achievement) => {
            const earned = progress.achievements[achievement.id];
            return (
              <li key={achievement.id} className={`flex items-start gap-3 rounded-xl border p-3.5 ${earned ? "border-amber/30 bg-amber/[0.04]" : "border-line bg-ink-850 opacity-60"}`}>
                <Award className={`mt-0.5 h-4 w-4 shrink-0 ${earned ? "text-amber" : "text-fg-dim"}`} aria-hidden />
                <span>
                  <span className="block text-[13.5px] font-medium text-fg">{achievement.name}</span>
                  <span className="block text-[12.5px] text-fg-muted">{achievement.description}</span>
                  <span className="mt-1 block font-mono text-[10.5px] text-fg-dim">{earned ? `Earned ${new Date(earned).toLocaleDateString()}` : "Not earned yet"}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-12 grid gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle eyebrow="History" title="Completed missions" />
          {completed.length ? (
            <ul className="space-y-1.5">
              {completed.map((mission) => {
                const record = progress.missions[mission.id];
                const steps = Object.values(record.stepsDone);
                return (
                  <li key={mission.id}>
                    <Link href={`/mission/${mission.id}`} className="flex items-center gap-3 rounded-lg border border-line bg-ink-850 px-3.5 py-2.5 transition-colors hover:border-line-strong">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] text-fg">{mission.title}</span>
                        <span className="block font-mono text-[10.5px] text-fg-dim">
                          {new Date(record.completedAt ?? "").toLocaleDateString()} · {steps.reduce((sum, step) => sum + step.hints, 0)} hints · {steps.some((step) => step.revealed) ? "solution seen" : "independent"}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[12px] text-green">+{steps.reduce((sum, step) => sum + step.xp, 0)} XP</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center">
              <p className="text-[13.5px] text-fg-dim">No missions completed yet.</p>
              <LinkButton href="/explore" variant="accent" size="sm" className="mt-3">
                Find a mission
              </LinkButton>
            </div>
          )}
        </div>
        <div>
          <SectionTitle eyebrow="Portfolio" title="Worlds and projects" />
          <div className="space-y-2">
            <div className="rounded-lg border border-line bg-ink-850 px-3.5 py-3">
              <p className="text-[13.5px] text-fg">Completed worlds</p>
              <p className="mt-1 text-[13px] text-fg-muted">{worlds.length ? worlds.map((universe) => universe.name).join(", ") : "None yet. A world is complete when every mission in it is done, including its boss challenge."}</p>
            </div>
            <div className="rounded-lg border border-line bg-ink-850 px-3.5 py-3">
              <p className="text-[13.5px] text-fg">Completed projects</p>
              <p className="mt-1 text-[13px] text-fg-muted">
                {finishedProjects.length ? finishedProjects.map((project) => project.title).join(", ") : "None yet. Some project stages belong to worlds that are not open, so no project can be fully completed today."}{" "}
                <Link href="/projects" className="text-cyan underline-offset-2 hover:underline">
                  See project stages
                </Link>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {progress.profile.interests.map((id) => (
                <Chip key={id}>{UNIVERSES.find((universe) => universe.id === id)?.name ?? id}</Chip>
              ))}
              <Link href="/onboarding" className="text-[12.5px] text-fg-dim underline-offset-4 hover:text-fg hover:underline">
                Update learning preferences
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-12 rounded-xl border border-line bg-ink-900/50 p-5">
        <p className="flex items-center gap-2 text-[13.5px] font-medium text-fg">
          <HardDrive className="h-4 w-4 text-fg-dim" aria-hidden /> Storage: {storageMode === "local" ? "this browser only" : "your account"}
        </p>
        <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-fg-muted">
          CurioForge is running in local mode. There are no accounts yet, so your progress, XP and skills are saved in this browser and do not sync to other devices. Clearing site data removes them.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {confirming ? (
            <>
              <span className="text-[13px] text-rose">This deletes all progress in this browser and cannot be undone.</span>
              <Button
                size="sm"
                onClick={() => {
                  reset();
                  setConfirming(false);
                }}
                className="!border-rose/50 !text-rose"
              >
                Yes, delete my progress
              </Button>
              <Button size="sm" variant="quiet" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => setConfirming(true)}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset progress
            </Button>
          )}
          <Link href="/studio" className="ml-auto text-[12.5px] text-fg-dim underline-offset-4 hover:text-fg hover:underline">
            Content studio
          </Link>
        </div>
      </section>
    </AppShell>
  );
}

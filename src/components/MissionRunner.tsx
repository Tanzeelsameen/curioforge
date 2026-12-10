"use client";

import { ArrowLeft, ArrowRight, Check, ChevronDown, Lightbulb, Loader2, RotateCcw, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ACHIEVEMENTS, getMission, getSkill, getUniverse, missionTotalXp } from "@/content";
import type { Mission, MissionStep, Submission, ValidationResult } from "@/content/types";
import { type Reward, completionBonus, levelInfo, recommendations, stepReward } from "@/engine/progress";
import { validateSubmission } from "@/engine/validate";
import { ActivityRenderer, defaultSubmission, describeActivity } from "./activities/registry";
import { ResultChecks } from "./activities/shared";
import { useProgress } from "./ProgressProvider";
import { Button, Chip, LinkButton } from "./ui";

type Mode = "live" | "preview";

function solutionLines(step: MissionStep): string[] {
  const { submission } = step.solution;
  const activity = step.activity;
  switch (submission.type) {
    case "terminal":
    case "docker-lab":
      return submission.commands.map((command) => `$ ${command}`);
    case "ordering":
      return activity.type === "ordering" ? submission.order.map((id, index) => `${index + 1}. ${activity.items.find((item) => item.id === id)?.label ?? id}`) : [];
    case "matching":
      return activity.type === "matching" ? activity.pairs.map((pair) => `${pair.left}  =  ${pair.right}`) : [];
    case "files":
      return Object.entries(submission.files).flatMap(([path, content]) => [`# ${path}`, ...content.trimEnd().split("\n"), ""]);
    case "network":
      return activity.type === "network"
        ? activity.knobs.map((knob) => `${knob.label}: ${knob.options.find((option) => option.value === submission.config[knob.id])?.label ?? submission.config[knob.id]}`)
        : [];
    case "architecture":
      return activity.type === "architecture" ? submission.edges.map(([from, to]) => `${activity.nodes.find((n) => n.id === from)?.label} -> ${activity.nodes.find((n) => n.id === to)?.label}`) : [];
  }
}

async function validateRemotely(missionId: string, stepId: string, submission: Submission): Promise<ValidationResult> {
  const response = await fetch("/api/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ missionId, stepId, submission }),
  });
  if (!response.ok) throw new Error(`Validator answered ${response.status}`);
  return (await response.json()) as ValidationResult;
}

interface StepWorkspaceProps {
  mission: Mission;
  step: MissionStep;
  mode: Mode;
  isLast: boolean;
  onContinue: (reward: Reward | null) => void;
}

function StepWorkspace({ mission, step, mode, isLast, onContinue }: StepWorkspaceProps) {
  const { progress, attempt, hint, reveal, finishStep } = useProgress();
  const record = mode === "live" ? progress.missions[mission.id] : undefined;
  const alreadyDone = Boolean(record?.stepsDone[step.id]);
  const [doneOnEntry] = useState(alreadyDone);
  const [hints, setHints] = useState(record?.hints[step.id] ?? 0);
  const [revealed, setRevealed] = useState(Boolean(record?.revealed[step.id]));
  const [resetKey, setResetKey] = useState(0);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [status, setStatus] = useState<"idle" | "checking" | "error">("idle");
  const [reward, setReward] = useState<Reward | null>(null);
  const [solved, setSolved] = useState(false);
  const submission = useRef<Submission | null>(null);
  const solvedRef = useRef<HTMLDivElement>(null);
  const definition = describeActivity(step.activity);
  const Icon = definition.icon;

  const onChange = useCallback((next: Submission) => {
    submission.current = next;
  }, []);

  useEffect(() => {
    if (solved) solvedRef.current?.focus();
  }, [solved]);

  const check = async () => {
    setStatus("checking");
    const answer = submission.current ?? defaultSubmission(step.activity);
    let outcome: ValidationResult;
    try {
      outcome = mode === "live" ? await validateRemotely(mission.id, step.id, answer) : validateSubmission(step.activity, answer);
    } catch {
      setStatus("error");
      return;
    }
    setStatus("idle");
    setResult(outcome);
    if (mode === "live") attempt(mission.id, step.id, outcome.passed);
    if (outcome.passed) {
      setSolved(true);
      if (mode === "live") setReward(finishStep(mission, step.id));
    }
  };

  const reset = () => {
    submission.current = null;
    setResult(null);
    setSolved(false);
    setStatus("idle");
    setResetKey((key) => key + 1);
  };

  const showHint = () => {
    const next = hints + 1;
    setHints(next);
    if (mode === "live" && !alreadyDone) hint(mission.id, step.id, next);
  };

  const showSolution = () => {
    setRevealed(true);
    if (mode === "live" && !alreadyDone) reveal(mission.id, step.id);
  };

  const potential = stepReward(step, hints, revealed);

  return (
    <section aria-label={`Activity: ${step.title}`} className="panel min-w-0 overflow-hidden">
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <Icon className="h-4 w-4 text-[var(--accent)]" aria-hidden />
        <span className="text-[13px] font-medium text-fg">{definition.label}</span>
        {definition.simulated && <Chip tone="amber">simulated environment</Chip>}
        <span className="ml-auto flex items-center gap-2">
          {mode === "live" && !doneOnEntry && !solved && <span className="font-mono text-[11px] text-fg-dim">worth {potential} XP</span>}
          {doneOnEntry && <Chip tone="green">completed earlier, replay earns no XP</Chip>}
          <Button variant="quiet" size="sm" onClick={reset} aria-label="Reset this activity">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset
          </Button>
        </span>
      </header>

      <div className="p-4">
        <ActivityRenderer key={resetKey} activity={step.activity} onChange={onChange} result={result} />
      </div>

      <footer className="space-y-4 border-t border-line p-4">
        {!solved && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={check} disabled={status === "checking"}>
              {status === "checking" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {definition.action}
            </Button>
            {hints < step.hints.length && (
              <Button onClick={showHint}>
                <Lightbulb className="h-4 w-4" aria-hidden /> Hint {hints + 1} of {step.hints.length}
              </Button>
            )}
            {hints >= step.hints.length && !revealed && (
              <Button onClick={showSolution}>Show the solution</Button>
            )}
            {mode === "live" && !doneOnEntry && (
              <span className="text-[12px] text-fg-dim">
                {hints < step.hints.length ? "Each hint lowers this step's XP by 15%." : !revealed ? "Seeing the solution lowers this step to 40% XP." : ""}
              </span>
            )}
          </div>
        )}

        {status === "error" && (
          <p role="alert" className="rounded-lg border border-rose/30 bg-rose/[0.06] px-3 py-2 text-[13px] text-rose">
            The validator could not be reached. Your work is still here. Check your connection and try again.
          </p>
        )}

        {hints > 0 && !solved && (
          <ol className="space-y-2">
            {step.hints.slice(0, hints).map((text, index) => (
              <li key={index} className="animate-rise flex gap-2.5 rounded-lg border border-amber/20 bg-amber/[0.05] px-3 py-2 text-[13px] text-fg-muted">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" aria-hidden />
                <span>
                  <span className="font-mono text-[11px] text-amber">Hint {index + 1}</span>
                  <span className="block">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        )}

        {revealed && !solved && (
          <div className="animate-rise rounded-lg border border-violet/25 bg-violet/[0.05] p-3">
            <p className="eyebrow mb-1.5 !text-violet">Solution</p>
            <p className="text-[13px] text-fg-muted">{step.solution.explanation}</p>
            <pre className="scroll-thin mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-md bg-ink-950 p-2.5 font-mono text-[12px] text-fg-muted">{solutionLines(step).join("\n")}</pre>
            <p className="mt-2 text-[12px] text-fg-dim">Reading it is not enough to pass. Apply it yourself and check again.</p>
          </div>
        )}

        {result && !solved && (
          <div role="status" className="animate-rise rounded-lg border border-line bg-ink-900/60 p-3">
            <p className="mb-2 text-[13px] font-medium text-fg">{result.summary}</p>
            {step.activity.type !== "network" && step.activity.type !== "architecture" && <ResultChecks checks={result.checks} />}
          </div>
        )}

        {solved && result && (
          <div ref={solvedRef} tabIndex={-1} role="status" className="animate-pop rounded-xl border border-green/30 bg-green/[0.05] p-4 outline-none">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-green/20">
                <Check className="h-4 w-4 text-green" aria-hidden />
              </span>
              <p className="text-[15px] font-semibold text-fg">{result.summary}</p>
              {reward && !reward.repeated && <span className="ml-auto font-mono text-[15px] font-semibold text-green">+{reward.xp} XP</span>}
            </div>
            {reward && !reward.repeated && (
              <ul className="mt-3 space-y-1">
                {reward.lines.map((line) => (
                  <li key={line.label} className="flex justify-between gap-4 font-mono text-[12px] text-fg-muted">
                    <span>{line.label}</span>
                    <span className="text-fg">+{line.xp}</span>
                  </li>
                ))}
              </ul>
            )}
            {reward && reward.levelAfter > reward.levelBefore && (
              <p className="mt-3 flex items-center gap-2 rounded-lg border border-cyan/30 bg-cyan/[0.07] px-3 py-2 text-[13px] text-cyan">
                <Sparkles className="h-4 w-4" aria-hidden /> Level {reward.levelAfter} reached.
              </p>
            )}
            <div className="mt-3 border-t border-green/15 pt-3">
              <p className="eyebrow mb-1">Why it works</p>
              <p className="text-[13.5px] leading-relaxed text-fg-muted">{step.solution.explanation}</p>
            </div>
            <div className="mt-4">
              <Button variant="primary" onClick={() => onContinue(reward)}>
                {isLast ? "Finish mission" : "Next step"} <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          </div>
        )}
      </footer>
    </section>
  );
}

function CompletionPanel({ mission, reward, mode }: { mission: Mission; reward: Reward | null; mode: Mode }) {
  const { progress } = useProgress();
  const record = progress.missions[mission.id];
  const stepEntries = record ? Object.values(record.stepsDone) : [];
  const stepXp = stepEntries.reduce((sum, entry) => sum + entry.xp, 0);
  const noReveal = stepEntries.every((entry) => !entry.revealed);
  const bonus = record?.completedAt ? completionBonus(mission, !noReveal) : 0;
  const next = recommendations(progress, 2).filter((entry) => entry.id !== mission.id);
  const unlocked = (reward?.achievements ?? []).map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter((a) => a !== undefined);
  const level = levelInfo(progress.xp);
  const skills = [...new Set(mission.steps.flatMap((step) => step.skills))];
  return (
    <section className="panel animate-pop relative overflow-hidden p-6 sm:p-8">
      <div className="pointer-events-none absolute -top-24 right-0 h-64 w-64 rounded-full bg-[var(--accent)] opacity-[0.08] blur-3xl" aria-hidden />
      <p className="eyebrow flex items-center gap-2 !text-[var(--accent)]">
        <Trophy className="h-3.5 w-3.5" aria-hidden /> {mission.kind === "boss" ? "Boss challenge cleared" : "Mission complete"}
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-fg">{mission.title}</h2>
      {mode === "preview" ? (
        <p className="mt-3 text-[14px] text-fg-muted">Preview finished. Nothing was saved to your progress.</p>
      ) : (
        <>
          <p className="mt-3 text-[14px] text-fg-muted">
            You earned <span className="font-mono text-fg">{stepXp + bonus} XP</span>: {stepXp} across {mission.steps.length} validated steps{record && noReveal ? ", without revealing a single solution" : ""}, plus a {bonus} XP completion bonus. You are level {level.level} with {progress.xp} XP.
          </p>
          {unlocked.length > 0 && (
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {unlocked.map((achievement) => (
                <li key={achievement.id} className="rounded-lg border border-amber/30 bg-amber/[0.05] px-3 py-2.5">
                  <p className="text-[13px] font-medium text-amber">Achievement: {achievement.name}</p>
                  <p className="text-[12px] text-fg-muted">{achievement.description}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <div className="mt-5">
        <p className="eyebrow mb-2">Skills practiced</p>
        <div className="flex flex-wrap gap-1.5">
          {skills.map((id) => (
            <Chip key={id} tone="accent">
              {getSkill(id)?.name ?? id}
            </Chip>
          ))}
        </div>
      </div>
      {mode === "preview" && getMission(mission.id) && (
        <div className="mt-7">
          <LinkButton href={`/mission/${mission.id}`} variant="primary">
            Play the full mission <ArrowRight className="h-4 w-4" aria-hidden />
          </LinkButton>
        </div>
      )}
      {mode === "live" && (
        <div className="mt-7 flex flex-wrap gap-2">
          {next[0] && (
            <LinkButton href={`/mission/${next[0].id}`} variant="primary">
              Next: {next[0].title} <ArrowRight className="h-4 w-4" aria-hidden />
            </LinkButton>
          )}
          <LinkButton href={`/world/${mission.universeId}`}>Back to the world map</LinkButton>
          <LinkButton href="/profile" variant="quiet">
            View skill portfolio
          </LinkButton>
        </div>
      )}
    </section>
  );
}

export function MissionRunner({ mission, mode, initialStep }: { mission: Mission; mode: Mode; initialStep: number }) {
  const { progress, begin } = useProgress();
  const [index, setIndex] = useState(initialStep);
  const [finished, setFinished] = useState<{ reward: Reward | null } | null>(null);
  const universe = getUniverse(mission.universeId);
  const territory = universe?.territories.find((t) => t.id === mission.territoryId);
  const step = mission.steps[index];
  const record = mode === "live" ? progress.missions[mission.id] : undefined;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mode === "live") begin(mission.id);
  }, [mode, mission.id, begin]);

  const advance = (reward: Reward | null) => {
    if (index + 1 < mission.steps.length) setIndex(index + 1);
    else setFinished({ reward });
    if (mode === "live") window.scrollTo({ top: 0, behavior: "smooth" });
    else root.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <div ref={root} className="scroll-mt-20" style={{ "--accent": universe?.accent ?? "#63d2ee" } as React.CSSProperties}>
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        {mode === "live" && (
          <Link href={`/world/${mission.universeId}`} className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted hover:text-fg">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> {territory?.name ?? universe?.name}
          </Link>
        )}
        <h1 className="text-lg font-semibold tracking-tight text-fg">{mission.title}</h1>
        {mission.kind === "boss" && <Chip tone="rose">boss challenge</Chip>}
        <Chip>{mission.difficulty}</Chip>
        <ol aria-label="Mission steps" className="ml-auto flex items-center gap-1.5">
          {mission.steps.map((entry, position) => {
            const done = Boolean(record?.stepsDone[entry.id]);
            const current = position === index && !finished;
            const reachable = mode === "preview" || done || position <= mission.steps.findIndex((s) => !record?.stepsDone[s.id]) || mission.steps.every((s) => record?.stepsDone[s.id]);
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => {
                    setFinished(null);
                    setIndex(position);
                  }}
                  aria-label={`Step ${position + 1}: ${entry.title}${done ? ", completed" : ""}`}
                  aria-current={current ? "step" : undefined}
                  className={`grid h-7 min-w-7 place-items-center rounded-full border px-2 font-mono text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    current ? "border-[var(--accent)] text-[var(--accent)]" : done ? "border-green/40 bg-green/10 text-green" : "border-line text-fg-dim"
                  }`}
                >
                  {done ? <Check className="h-3 w-3" aria-hidden /> : position + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {finished ? (
        <CompletionPanel mission={mission} reward={finished.reward} mode={mode} />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          <aside className="space-y-3 lg:sticky lg:top-20">
            <details className="panel group p-4" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between">
                <span className="eyebrow">Mission context</span>
                <ChevronDown className="h-4 w-4 text-fg-dim transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="mt-3 text-[13.5px] leading-relaxed text-fg-muted">{mission.story}</p>
              <p className="eyebrow mb-1.5 mt-4">You will be able to</p>
              <ul className="space-y-1.5">
                {mission.objectives.map((objective) => (
                  <li key={objective} className="flex gap-2 text-[13px] text-fg-muted">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden />
                    {objective}
                  </li>
                ))}
              </ul>
              <p className="mt-4 font-mono text-[11px] text-fg-dim">
                About {mission.estimatedMinutes} min. Up to {missionTotalXp(mission)} XP.
              </p>
            </details>
            <div className="panel p-4">
              <div className="flex items-center gap-2">
                <Chip tone="accent">{step.kind}</Chip>
                <span className="font-mono text-[11px] text-fg-dim">
                  Step {index + 1} of {mission.steps.length}
                </span>
              </div>
              <h2 className="mt-2.5 text-[17px] font-semibold tracking-tight text-fg">{step.title}</h2>
              <div className="mt-2.5 space-y-2.5">
                {step.concept.map((paragraph) => (
                  <p key={paragraph} className="text-[13.5px] leading-relaxed text-fg-muted">
                    {paragraph}
                  </p>
                ))}
              </div>
              <div className="mt-4 rounded-lg border border-[color-mix(in_srgb,var(--accent)_30%,transparent)] bg-[color-mix(in_srgb,var(--accent)_6%,transparent)] p-3">
                <p className="eyebrow mb-1 !text-[var(--accent)]">Your task</p>
                <p className="text-[13.5px] leading-relaxed text-fg">{step.instruction}</p>
              </div>
            </div>
          </aside>
          <StepWorkspace key={step.id} mission={mission} step={step} mode={mode} isLast={index === mission.steps.length - 1} onContinue={advance} />
        </div>
      )}
    </div>
  );
}

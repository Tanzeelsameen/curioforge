"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useProgress } from "@/components/ProgressProvider";
import { Button, Logo, UniverseIcon } from "@/components/ui";
import { MISSIONS, UNIVERSES } from "@/content";
import type { Experience } from "@/engine/progress";

const EXPERIENCE: { id: Experience; title: string; detail: string }[] = [
  { id: "new", title: "New to all of this", detail: "I have never used a terminal or written code." },
  { id: "some", title: "I have dabbled", detail: "I have followed tutorials or written some code." },
  { id: "working", title: "I work with technology", detail: "I build or run software and want to fill gaps." },
];

const GOALS = [
  "Understand how the systems I use actually work",
  "Build and ship a project of my own",
  "Prepare for an engineering role",
  "Become better at debugging",
  "I am just curious",
];

const STEPS = ["Interests", "Experience", "Goals", "Your path"];

export default function OnboardingPage() {
  const router = useRouter();
  const { progress, saveProfile } = useProgress();
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState<string[]>(progress.profile.interests);
  const [experience, setExperience] = useState<Experience | null>(progress.profile.experience);
  const [goals, setGoals] = useState<string[]>(progress.profile.goals);
  const [name, setName] = useState(progress.profile.name);

  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value]);
  const first = MISSIONS[0];
  const charted = UNIVERSES.filter((universe) => interests.includes(universe.id) && universe.status !== "open");

  const finish = (destination: string) => {
    saveProfile({ interests, experience, goals, name: name.trim(), onboarded: true });
    router.push(destination);
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-5 py-8">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="CurioForge start page">
          <Logo />
        </Link>
        <button type="button" onClick={() => finish("/explore")} className="text-[13px] text-fg-muted underline-offset-4 hover:text-fg hover:underline">
          Skip and explore
        </button>
      </header>

      <ol aria-label="Onboarding progress" className="mt-10 flex gap-2">
        {STEPS.map((label, index) => (
          <li key={label} className="flex-1">
            <span className={`block h-1 rounded-full transition-colors duration-300 ${index <= step ? "bg-cyan" : "bg-white/[0.08]"}`} />
            <span className={`mt-2 block font-mono text-[10.5px] uppercase tracking-wider ${index === step ? "text-fg" : "text-fg-dim"}`} aria-current={index === step ? "step" : undefined}>
              {label}
            </span>
          </li>
        ))}
      </ol>

      <main key={step} className="animate-rise mt-10 flex-1">
        {step === 0 && (
          <fieldset>
            <legend className="text-2xl font-semibold tracking-tight text-fg">What are you curious about?</legend>
            <p className="mt-2 text-[14px] text-fg-muted">Pick as many as you like. This shapes what we suggest, and never locks anything.</p>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {UNIVERSES.map((universe) => {
                const active = interests.includes(universe.id);
                return (
                  <button
                    key={universe.id}
                    type="button"
                    role="checkbox"
                    aria-checked={active}
                    onClick={() => setInterests(toggle(interests, universe.id))}
                    style={{ "--accent": universe.accent } as React.CSSProperties}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${active ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]" : "border-line bg-ink-850 hover:border-line-strong"}`}
                  >
                    <UniverseIcon name={universe.icon} className="h-5 w-5 shrink-0 text-[var(--accent)]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium text-fg">{universe.name}</span>
                      <span className="block truncate text-[12px] text-fg-dim">{universe.tagline}</span>
                    </span>
                    {active && <Check className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {step === 1 && (
          <fieldset>
            <legend className="text-2xl font-semibold tracking-tight text-fg">Where are you starting from?</legend>
            <p className="mt-2 text-[14px] text-fg-muted">There is no wrong answer. Every path begins with something you can do in ten minutes.</p>
            <div role="radiogroup" className="mt-6 space-y-2.5">
              {EXPERIENCE.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={experience === option.id}
                  onClick={() => setExperience(option.id)}
                  className={`block w-full rounded-xl border p-4 text-left transition-colors ${experience === option.id ? "border-cyan bg-cyan/[0.07]" : "border-line bg-ink-850 hover:border-line-strong"}`}
                >
                  <span className="block text-[14px] font-medium text-fg">{option.title}</span>
                  <span className="block text-[13px] text-fg-muted">{option.detail}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset>
            <legend className="text-2xl font-semibold tracking-tight text-fg">What would you like to get out of this?</legend>
            <div className="mt-6 space-y-2.5">
              {GOALS.map((goal) => {
                const active = goals.includes(goal);
                return (
                  <button
                    key={goal}
                    type="button"
                    role="checkbox"
                    aria-checked={active}
                    onClick={() => setGoals(toggle(goals, goal))}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left text-[14px] transition-colors ${active ? "border-cyan bg-cyan/[0.07] text-fg" : "border-line bg-ink-850 text-fg-muted hover:border-line-strong"}`}
                  >
                    <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${active ? "border-cyan bg-cyan" : "border-line-strong"}`}>{active && <Check className="h-3 w-3 text-ink-950" aria-hidden />}</span>
                    {goal}
                  </button>
                );
              })}
            </div>
            <label className="mt-7 block text-[13px] text-fg-muted">
              What should we call you? Optional.
              <input value={name} onChange={(event) => setName(event.target.value.slice(0, 40))} placeholder="Explorer" className="mt-1.5 h-11 w-full rounded-lg border border-line bg-ink-900 px-3 text-[14px] text-fg placeholder:text-fg-dim" />
            </label>
          </fieldset>
        )}

        {step === 3 && (
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{name.trim() ? `${name.trim()}, here is your first journey` : "Here is your first journey"}</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-fg-muted">
              {experience === "working"
                ? "You will move quickly through the early missions. They are short, hands-on, and they unlock the debugging challenges and the production incident at the end."
                : "You will start on a single Linux server, with a real problem to solve and a terminal to solve it in. No setup, no reading list."}
            </p>
            <div className="panel mt-6 p-5" style={{ "--accent": "#63d2ee" } as React.CSSProperties}>
              <p className="eyebrow !text-cyan">Become a Production Engineer · first mission</p>
              <h2 className="mt-2 text-[18px] font-semibold text-fg">{first.title}</h2>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted">{first.story}</p>
              <p className="mt-3 font-mono text-[11px] text-fg-dim">
                About {first.estimatedMinutes} minutes · {first.steps.length} interactive steps
              </p>
            </div>
            {charted.length > 0 && (
              <p className="mt-4 rounded-xl border border-line bg-ink-900/60 px-4 py-3 text-[13px] leading-relaxed text-fg-muted">
                You picked {charted.map((universe) => universe.name).join(", ")}. {charted.length === 1 ? "That world is" : "Those worlds are"} charted but not open yet, so there are no missions to start there today. The DevOps path teaches the skills they build on: the shell, networking, Git and containers.
              </p>
            )}
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Button variant="primary" size="lg" onClick={() => finish(`/mission/${first.id}`)}>
                Start the first mission <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
              <Button size="lg" onClick={() => finish("/explore")}>
                Look at the map first
              </Button>
            </div>
          </div>
        )}
      </main>

      {step < 3 && (
        <footer className="mt-8 flex items-center justify-between">
          <Button variant="quiet" onClick={() => setStep(step - 1)} disabled={step === 0}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back
          </Button>
          <Button variant="primary" onClick={() => setStep(step + 1)}>
            {step === 2 ? "See my path" : "Continue"} <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </footer>
      )}
      {step === 3 && (
        <footer className="mt-8">
          <Button variant="quiet" onClick={() => setStep(2)}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back
          </Button>
        </footer>
      )}
    </div>
  );
}

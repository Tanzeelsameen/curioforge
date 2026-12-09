"use client";

import { ArrowRight, Blocks, Bug, FlaskConical, Hammer, Route, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MissionRunner } from "@/components/MissionRunner";
import { useProgress } from "@/components/ProgressProvider";
import { Chip, LinkButton, Logo, SectionTitle, UniverseIcon } from "@/components/ui";
import { UniverseMap } from "@/components/UniverseMap";
import { JOURNEYS, MISSIONS, PROJECTS, SKILLS, UNIVERSES, getMission, getSkill, getUniverse } from "@/content";
import type { Mission } from "@/content/types";

const LOOP = [
  { icon: Sparkles, title: "Explore", text: "Wander a map of connected worlds. Each territory shows what it teaches and what it unlocks before you commit to it." },
  { icon: FlaskConical, title: "Experiment", text: "Type commands, break a config, trace a request. The simulator answers every action and explains the result." },
  { icon: Bug, title: "Diagnose", text: "Missions start from a story: a site is down, a container will not stay up. You find the cause yourself." },
  { icon: Hammer, title: "Create", text: "Finish with something that works: a deploy script, a merged branch, a service that survives a restart." },
];

const PRINCIPLES = [
  { icon: ShieldCheck, title: "Honest about what is simulated", text: "Terminals and containers here are simulators, labelled as such. Nothing claims to have run on real infrastructure." },
  { icon: Blocks, title: "Progress you earned", text: "XP comes only from validated work. Hints cost a little, revealed answers cost more, and replays earn nothing extra." },
  { icon: Route, title: "No pressure mechanics", text: "No countdown timers, no lost streak penalties, no paid shortcuts. Come back when you are curious." },
];

function previewMission(): Mission | null {
  const source = getMission("linux-first-shift");
  if (!source) return null;
  return { ...source, steps: source.steps.slice(0, 1) };
}

export default function LandingPage() {
  const { progress, ready } = useProgress();
  const [selectedId, setSelectedId] = useState("devops");
  const selected = getUniverse(selectedId) ?? UNIVERSES[0];
  const preview = useMemo(previewMission, []);
  const returning = ready && progress.profile.onboarded;
  const startHref = returning ? "/home" : "/onboarding";
  const openWorlds = UNIVERSES.filter((universe) => universe.status === "open");
  const bridges = useMemo(
    () =>
      SKILLS.flatMap((skill) => skill.prerequisites.map((id) => ({ to: skill, from: getSkill(id) })))
        .filter((bridge) => bridge.from && bridge.from.universeId !== bridge.to.universeId)
        .slice(0, 6),
    [],
  );
  const journey = JOURNEYS[0];
  const project = PROJECTS[0];

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-ink-950/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav aria-label="Main" className="flex items-center gap-1.5">
            <Link href="/explore" className="hidden rounded-md px-3 py-1.5 text-sm text-fg-muted transition-colors hover:text-fg sm:block">
              Worlds
            </Link>
            <Link href="/projects" className="hidden rounded-md px-3 py-1.5 text-sm text-fg-muted transition-colors hover:text-fg sm:block">
              Projects
            </Link>
            <LinkButton href={startHref} variant="primary" size="sm">
              {returning ? "Continue" : "Start exploring"}
            </LinkButton>
          </nav>
        </div>
      </header>

      <main>
        <section className="starfield relative overflow-hidden border-b border-line/60">
          <div className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
            <p className="eyebrow animate-rise">Explore. Experiment. Create.</p>
            <h1 className="animate-rise mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight text-fg sm:text-6xl">Your curiosity deserves a playground.</h1>
            <p className="animate-rise mt-5 max-w-2xl text-[16px] leading-relaxed text-fg-muted sm:text-[17px]">
              CurioForge turns technology into worlds you can walk into. Fix a server that is down, follow a request across a network, rescue a crashing container. You learn by doing the thing, in a safe simulator that explains every result.
            </p>
            <div className="animate-rise mt-8 flex flex-wrap gap-3">
              <LinkButton href={startHref} variant="primary" size="lg">
                {returning ? "Continue your journey" : "Start exploring"} <ArrowRight className="h-4 w-4" aria-hidden />
              </LinkButton>
              <LinkButton href="/explore" size="lg">
                Discover the worlds
              </LinkButton>
            </div>
            <dl className="mt-12 grid max-w-2xl grid-cols-3 gap-4 border-t border-line/70 pt-6">
              {[
                { label: "worlds charted", value: UNIVERSES.length },
                { label: `open today: ${openWorlds.map((universe) => universe.name).join(", ")}`, value: openWorlds.length },
                { label: "playable missions", value: MISSIONS.length },
              ].map((stat) => (
                <div key={stat.label}>
                  <dd className="font-mono text-2xl text-fg sm:text-3xl">{stat.value}</dd>
                  <dt className="mt-1 text-[12px] leading-snug text-fg-dim">{stat.label}</dt>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionTitle eyebrow="The universe" title="Eight worlds, joined by the skills they share" />
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <UniverseMap selectedId={selectedId} onSelect={setSelectedId} />
            <aside key={selected.id} aria-live="polite" className="panel animate-rise p-5" style={{ "--accent": selected.accent } as React.CSSProperties}>
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]">
                  <UniverseIcon name={selected.icon} className="h-5 w-5 text-[var(--accent)]" />
                </span>
                <div>
                  <h3 className="text-[17px] font-semibold tracking-tight text-fg">{selected.name}</h3>
                  <p className="text-[12.5px] text-fg-muted">{selected.tagline}</p>
                </div>
              </div>
              <p className="mt-4 text-[13.5px] leading-relaxed text-fg-muted">{selected.description}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {selected.territories.map((territory) => (
                  <Chip key={territory.id} tone={territory.status === "open" ? "accent" : "neutral"}>
                    {territory.name}
                  </Chip>
                ))}
              </div>
              <p className="mt-4 text-[12.5px] text-fg-dim">
                {selected.status === "open" ? "Open now. Highlighted territories have missions you can play today." : "Charted, not open. The map shows where it leads, and no missions exist for it yet."}
              </p>
              <div className="mt-4">
                <LinkButton href={selected.status === "open" ? `/world/${selected.id}` : "/explore"} variant={selected.status === "open" ? "primary" : "ghost"}>
                  {selected.status === "open" ? "Enter this world" : "See it on the map"} <ArrowRight className="h-4 w-4" aria-hidden />
                </LinkButton>
              </div>
            </aside>
          </div>
        </section>

        <section className="border-y border-line/60 bg-ink-900/40">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <SectionTitle eyebrow="How learning works" title="Every mission is a loop, not a lecture" />
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {LOOP.map((item, index) => (
                <li key={item.title} className="panel p-5">
                  <div className="flex items-center justify-between">
                    <item.icon className="h-5 w-5 text-cyan" aria-hidden />
                    <span className="font-mono text-[11px] text-fg-dim">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold text-fg">{item.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted">{item.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {preview && (
          <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <SectionTitle eyebrow="Try it now" title="This is a real mission step, not a screenshot">
              <p className="mt-2 max-w-2xl text-[14px] text-fg-muted">
                It is the opening of {preview.title}. Type in the simulated terminal and check your work. Nothing is saved from this preview. Start the full mission to earn XP.
              </p>
            </SectionTitle>
            <MissionRunner mission={preview} mode="preview" initialStep={0} />
          </section>
        )}

        <section className="border-y border-line/60 bg-ink-900/40">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
            <div>
              <SectionTitle eyebrow="Connected skills" title="What you learn in one world opens doors in another" />
              <ul className="space-y-2">
                {bridges.map((bridge) => {
                  const from = getUniverse(bridge.from?.universeId ?? "");
                  const to = getUniverse(bridge.to.universeId);
                  return (
                    <li key={`${bridge.from?.id}-${bridge.to.id}`} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-line bg-ink-850 px-3.5 py-2.5 text-[13px]">
                      <span className="text-fg">{bridge.from?.name}</span>
                      <span className="font-mono text-[11px] text-fg-dim">{from?.name}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-fg-dim" aria-label="leads to" />
                      <span className="text-fg">{bridge.to.name}</span>
                      <span className="font-mono text-[11px] text-fg-dim">{to?.name}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <SectionTitle eyebrow="Journeys and projects" title="Follow a path across worlds" />
              <div className="space-y-4">
                {[journey, project].map(
                  (item) =>
                    item && (
                      <article key={item.id} className="panel p-5">
                        <h3 className="text-[15px] font-semibold text-fg">{item.title}</h3>
                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted">{item.summary}</p>
                        <ol className="mt-3 flex flex-wrap gap-1.5">
                          {item.stages.map((stage) => (
                            <li key={stage.title}>
                              <Chip tone={stage.missionIds.length ? "green" : "neutral"}>{stage.title}</Chip>
                            </li>
                          ))}
                        </ol>
                      </article>
                    ),
                )}
                <p className="text-[12.5px] text-fg-dim">Green stages are playable today. Grey stages belong to worlds that are charted but not open.</p>
                <LinkButton href="/projects">
                  See journeys and projects <ArrowRight className="h-4 w-4" aria-hidden />
                </LinkButton>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionTitle eyebrow="Philosophy" title="Built for curiosity, not for compulsion" />
          <ul className="grid gap-4 md:grid-cols-3">
            {PRINCIPLES.map((item) => (
              <li key={item.title} className="panel p-5">
                <item.icon className="h-5 w-5 text-violet" aria-hidden />
                <h3 className="mt-4 text-[15px] font-semibold text-fg">{item.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-fg-muted">{item.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="starfield border-t border-line/60">
          <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
            <h2 className="text-3xl font-semibold tracking-tight text-fg sm:text-4xl">Pick a world. Break something. Fix it.</h2>
            <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-fg-muted">
              No account is needed. Your progress is kept in this browser, and you can reset it from your profile at any time.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <LinkButton href={startHref} variant="primary" size="lg">
                {returning ? "Continue your journey" : "Start exploring"} <ArrowRight className="h-4 w-4" aria-hidden />
              </LinkButton>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-[12.5px] text-fg-dim sm:px-6">
          <Logo compact />
          <nav aria-label="Footer" className="flex flex-wrap gap-4">
            <Link href="/explore" className="hover:text-fg">Worlds</Link>
            <Link href="/projects" className="hover:text-fg">Projects</Link>
            <Link href="/studio" className="hover:text-fg">Content studio</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

"use client";

import { AlertTriangle, CheckCircle2, CircleX } from "lucide-react";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { MissionRunner } from "@/components/MissionRunner";
import { ACTIVITY_REGISTRY } from "@/components/activities/registry";
import { Button, Chip, SectionTitle } from "@/components/ui";
import { ALL_MISSIONS, SKILLS, UNIVERSES, getUniverse, missionTotalXp } from "@/content";
import { type LintIssue, lintMission, parseMissionDraft } from "@/content/lint";
import type { Mission } from "@/content/types";

const CONTEXT = { universes: UNIVERSES, skills: SKILLS, missions: ALL_MISSIONS };

function template(): string {
  const source = ALL_MISSIONS[0];
  const draft: Mission = { ...source, id: "draft-my-mission", title: "My draft mission", publication: "draft", prerequisites: [], steps: [source.steps[2]] };
  return JSON.stringify(draft, null, 2);
}

export default function StudioPage() {
  const [text, setText] = useState(template);
  const [checked, setChecked] = useState<{ issues: LintIssue[]; mission: Mission | null } | null>(null);
  const [preview, setPreview] = useState<Mission | null>(null);
  const inventory = useMemo(() => ALL_MISSIONS.map((mission) => ({ mission, issues: lintMission(mission, CONTEXT) })), []);

  const runLint = () => {
    const parsed = parseMissionDraft(text);
    const issues = parsed.mission ? [...parsed.issues, ...lintMission(parsed.mission, CONTEXT)] : parsed.issues;
    const valid = parsed.mission && !issues.some((issue) => issue.level === "error") ? parsed.mission : null;
    setChecked({ issues, mission: valid });
    setPreview(null);
  };

  return (
    <AppShell wide>
      <p className="eyebrow">Content studio</p>
      <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-fg sm:text-3xl">Learning packs are data</h1>
      <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-fg-muted">
        Every mission is a typed document rendered by one engine. This studio is the authoring foundation: it lists what is installed, checks a draft against the content rules, proves that its stored solutions pass validation, and plays it in preview. Drafts are not saved or published from here. Publishing means adding the document to the content folder.
      </p>

      <section className="mt-10">
        <SectionTitle eyebrow="Registry" title="Activity types the engine can render" />
        <ul className="flex flex-wrap gap-2">
          {Object.entries(ACTIVITY_REGISTRY).map(([type, definition]) => {
            const Icon = definition.icon;
            return (
              <li key={type} className="inline-flex items-center gap-2 rounded-lg border border-line bg-ink-850 px-3 py-2 text-[13px] text-fg">
                <Icon className="h-4 w-4 text-cyan" aria-hidden /> {definition.label}
                <span className="font-mono text-[11px] text-fg-dim">{type}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-10">
        <SectionTitle eyebrow="Installed content" title={`${ALL_MISSIONS.length} missions in ${UNIVERSES.filter((universe) => universe.status === "open").length} open world`} />
        <div className="scroll-thin overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="border-b border-line bg-ink-900/60 font-mono text-[10.5px] uppercase tracking-wider text-fg-dim">
              <tr>
                {["Mission", "World / territory", "Version", "Status", "Steps", "XP", "Checks"].map((heading) => (
                  <th key={heading} scope="col" className="px-3.5 py-2.5 font-normal">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {inventory.map(({ mission, issues }) => {
                const errors = issues.filter((issue) => issue.level === "error").length;
                return (
                  <tr key={mission.id} className="border-b border-line/60 last:border-0">
                    <td className="px-3.5 py-2.5">
                      <span className="block text-fg">{mission.title}</span>
                      <span className="font-mono text-[11px] text-fg-dim">{mission.id}</span>
                    </td>
                    <td className="px-3.5 py-2.5 text-fg-muted">
                      {getUniverse(mission.universeId)?.name} / {mission.territoryId}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-fg-muted">v{mission.version}</td>
                    <td className="px-3.5 py-2.5">
                      <Chip tone={mission.publication === "published" ? "green" : "amber"}>{mission.publication}</Chip>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-fg-muted">{mission.steps.length}</td>
                    <td className="px-3.5 py-2.5 font-mono text-fg-muted">{missionTotalXp(mission)}</td>
                    <td className="px-3.5 py-2.5">
                      {errors ? <Chip tone="rose">{errors} errors</Chip> : <Chip tone="green">solutions pass</Chip>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle eyebrow="Draft" title="Check and preview a mission document" />
        <div className="grid gap-4 xl:grid-cols-2">
          <div>
            <label htmlFor="draft" className="mb-1.5 block text-[12.5px] text-fg-muted">
              Mission JSON. The template is one step of an installed mission.
            </label>
            <textarea
              id="draft"
              value={text}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
              className="scroll-thin h-[420px] w-full resize-y rounded-xl border border-line bg-[#07090d] p-3 font-mono text-[12px] leading-relaxed text-fg-muted"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="primary" onClick={runLint}>
                Check draft
              </Button>
              <Button disabled={!checked?.mission} onClick={() => setPreview(checked?.mission ?? null)}>
                Play in preview
              </Button>
              <Button variant="quiet" onClick={() => setText(template())}>
                Restore template
              </Button>
            </div>
          </div>
          <div role="status" className="rounded-xl border border-line bg-ink-900/50 p-4">
            <p className="eyebrow mb-3">Result</p>
            {!checked && <p className="text-[13.5px] text-fg-dim">Nothing checked yet. The check verifies structure, references to worlds, territories, skills and prerequisite missions, and runs each stored solution through the validator.</p>}
            {checked && !checked.issues.length && (
              <p className="flex items-center gap-2 text-[13.5px] text-green">
                <CheckCircle2 className="h-4 w-4" aria-hidden /> No issues. Every stored solution passes its own validation.
              </p>
            )}
            {checked && checked.issues.length > 0 && (
              <ul className="space-y-2">
                {checked.issues.map((issue, index) => (
                  <li key={index} className="flex items-start gap-2 text-[13px]">
                    {issue.level === "error" ? <CircleX className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose" aria-label="Error" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" aria-label="Warning" />}
                    <span>
                      <span className="font-mono text-[12px] text-fg">{issue.where}</span>
                      <span className="block text-fg-muted">{issue.message}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {preview && (
        <section className="mt-10">
          <SectionTitle eyebrow="Preview" title="Playing the draft. Nothing is saved to your progress." />
          <MissionRunner key={JSON.stringify(preview).length} mission={preview} mode="preview" initialStep={0} />
        </section>
      )}
    </AppShell>
  );
}

import { validateSubmission } from "@/engine/validate";
import type { Mission, Skill, Universe } from "./types";

export interface LintIssue {
  level: "error" | "warning";
  where: string;
  message: string;
}

const ACTIVITY_TYPES = ["terminal", "docker-lab", "ordering", "matching", "files", "network", "architecture"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseMissionDraft(text: string): { mission: Mission | null; issues: LintIssue[] } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    return { mission: null, issues: [{ level: "error", where: "JSON", message: error instanceof Error ? error.message : "Invalid JSON" }] };
  }
  const issues: LintIssue[] = [];
  if (!isRecord(raw)) return { mission: null, issues: [{ level: "error", where: "root", message: "A mission must be a JSON object." }] };
  for (const key of ["id", "universeId", "territoryId", "title", "story", "kind", "difficulty"]) {
    if (typeof raw[key] !== "string" || !raw[key]) issues.push({ level: "error", where: key, message: "Required text field is missing." });
  }
  for (const key of ["objectives", "prerequisites", "steps"]) {
    if (!Array.isArray(raw[key])) issues.push({ level: "error", where: key, message: "Required list is missing." });
  }
  if (Array.isArray(raw.steps)) {
    raw.steps.forEach((step: unknown, index: number) => {
      const where = `steps[${index}]`;
      if (!isRecord(step)) {
        issues.push({ level: "error", where, message: "A step must be an object." });
        return;
      }
      for (const key of ["id", "title", "instruction"]) {
        if (typeof step[key] !== "string") issues.push({ level: "error", where: `${where}.${key}`, message: "Required text field is missing." });
      }
      if (!Array.isArray(step.hints) || !Array.isArray(step.concept) || !Array.isArray(step.skills)) {
        issues.push({ level: "error", where, message: "concept, hints and skills must be lists." });
      }
      if (typeof step.xp !== "number") issues.push({ level: "error", where: `${where}.xp`, message: "xp must be a number." });
      if (!isRecord(step.activity) || !ACTIVITY_TYPES.includes(String(step.activity.type))) {
        issues.push({ level: "error", where: `${where}.activity`, message: `activity.type must be one of: ${ACTIVITY_TYPES.join(", ")}.` });
      }
      if (!isRecord(step.solution) || !isRecord(step.solution.submission) || typeof step.solution.explanation !== "string") {
        issues.push({ level: "error", where: `${where}.solution`, message: "A solution needs an explanation and a submission." });
      }
    });
  }
  if (issues.some((issue) => issue.level === "error")) return { mission: null, issues };
  return { mission: raw as unknown as Mission, issues };
}

export function lintMission(mission: Mission, context: { universes: Universe[]; skills: Skill[]; missions: Mission[] }): LintIssue[] {
  const issues: LintIssue[] = [];
  const universe = context.universes.find((u) => u.id === mission.universeId);
  if (!universe) issues.push({ level: "error", where: "universeId", message: `Unknown universe "${mission.universeId}".` });
  else if (!universe.territories.some((t) => t.id === mission.territoryId)) {
    issues.push({ level: "error", where: "territoryId", message: `Unknown territory "${mission.territoryId}" in ${universe.name}.` });
  }
  for (const id of mission.prerequisites) {
    if (!context.missions.some((m) => m.id === id)) issues.push({ level: "error", where: "prerequisites", message: `Unknown mission "${id}".` });
  }
  if (!mission.steps.length) issues.push({ level: "error", where: "steps", message: "A mission needs at least one step." });
  const seen = new Set<string>();
  for (const step of mission.steps) {
    const where = `step "${step.id}"`;
    if (seen.has(step.id)) issues.push({ level: "error", where, message: "Duplicate step id." });
    seen.add(step.id);
    for (const skillId of step.skills) {
      if (!context.skills.some((s) => s.id === skillId)) issues.push({ level: "error", where, message: `Unknown skill "${skillId}".` });
    }
    if (step.hints.length < 2) issues.push({ level: "warning", where, message: "Fewer than two hints. Hints should get progressively more specific." });
    if (!step.skills.length) issues.push({ level: "warning", where, message: "The step is not linked to any skill." });
    try {
      const result = validateSubmission(step.activity, step.solution.submission);
      if (!result.passed) issues.push({ level: "error", where, message: `The stored solution does not pass validation: ${result.summary}` });
    } catch (error) {
      issues.push({ level: "error", where, message: `Validation crashed: ${error instanceof Error ? error.message : "unknown error"}` });
    }
  }
  return issues;
}

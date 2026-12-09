import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, ALL_MISSIONS, JOURNEYS, MISSIONS, PROJECTS, SKILLS, UNIVERSES, getMission, getSkill, getUniverse } from "@/content";
import { lintMission } from "@/content/lint";
import type { Submission } from "@/content/types";
import { validateSubmission } from "@/engine/validate";

const EMPTY: Record<Submission["type"], Submission> = {
  terminal: { type: "terminal", commands: ["ls"] },
  "docker-lab": { type: "docker-lab", commands: ["docker ps"] },
  ordering: { type: "ordering", order: [] },
  matching: { type: "matching", matches: {} },
  files: { type: "files", files: {} },
  network: { type: "network", config: {} },
  architecture: { type: "architecture", edges: [] },
};

describe("content integrity", () => {
  it("has unique ids everywhere", () => {
    for (const list of [UNIVERSES, SKILLS, ALL_MISSIONS, ACHIEVEMENTS]) {
      const ids = list.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("links universes, territories and skills to things that exist", () => {
    for (const universe of UNIVERSES) {
      for (const link of universe.links) expect(getUniverse(link), `${universe.id} -> ${link}`).toBeDefined();
    }
    for (const skill of SKILLS) {
      const universe = getUniverse(skill.universeId);
      expect(universe?.territories.some((t) => t.id === skill.territoryId), skill.id).toBe(true);
      for (const id of [...skill.prerequisites, ...skill.related]) expect(getSkill(id), `${skill.id} -> ${id}`).toBeDefined();
    }
  });

  it("has no cycles in the skill graph", () => {
    const visiting = new Set<string>();
    const done = new Set<string>();
    const visit = (id: string) => {
      if (done.has(id)) return;
      expect(visiting.has(id), `cycle at ${id}`).toBe(false);
      visiting.add(id);
      for (const next of getSkill(id)?.prerequisites ?? []) visit(next);
      visiting.delete(id);
      done.add(id);
    };
    SKILLS.forEach((skill) => visit(skill.id));
  });

  it("passes the content linter with no errors", () => {
    for (const mission of ALL_MISSIONS) {
      const issues = lintMission(mission, { universes: UNIVERSES, skills: SKILLS, missions: ALL_MISSIONS });
      expect(issues.filter((issue) => issue.level === "error"), mission.id).toEqual([]);
    }
  });

  it("makes every mission reachable from a mission without prerequisites", () => {
    const completed = new Set<string>();
    let changed = true;
    while (changed) {
      changed = false;
      for (const mission of MISSIONS) {
        if (!completed.has(mission.id) && mission.prerequisites.every((id) => completed.has(id))) {
          completed.add(mission.id);
          changed = true;
        }
      }
    }
    expect(completed.size).toBe(MISSIONS.length);
  });

  it("only places missions in open territories of open universes", () => {
    for (const mission of MISSIONS) {
      const universe = getUniverse(mission.universeId);
      expect(universe?.status).toBe("open");
      expect(universe?.territories.find((t) => t.id === mission.territoryId)?.status).toBe("open");
    }
  });

  it("references real missions from journeys and projects", () => {
    for (const stage of [...JOURNEYS, ...PROJECTS].flatMap((item) => item.stages)) {
      expect(getUniverse(stage.universeId)).toBeDefined();
      for (const id of stage.missionIds) expect(getMission(id), id).toBeDefined();
    }
  });

  it("ships at least eight missions across the four starter territories plus a boss", () => {
    const starters = MISSIONS.filter((m) => m.kind === "mission");
    expect(starters.length).toBeGreaterThanOrEqual(8);
    for (const territory of ["linux-land", "network-nexus", "git-grove", "container-city"]) {
      expect(starters.filter((m) => m.territoryId === territory).length).toBeGreaterThanOrEqual(2);
    }
    expect(MISSIONS.some((m) => m.kind === "boss")).toBe(true);
  });
});

describe("validation", () => {
  it("accepts every stored solution and rejects an empty answer", () => {
    for (const mission of MISSIONS) {
      for (const step of mission.steps) {
        const label = `${mission.id}/${step.id}`;
        expect(validateSubmission(step.activity, step.solution.submission).passed, label).toBe(true);
        expect(validateSubmission(step.activity, EMPTY[step.activity.type]).passed, label).toBe(false);
      }
    }
  });

  it("rejects a submission of the wrong type", () => {
    const step = MISSIONS[0].steps[0];
    expect(validateSubmission(step.activity, { type: "ordering", order: [] }).passed).toBe(false);
  });

  it("does not let a network submission change settings the learner cannot reach", () => {
    const step = getMission("net-request-journey")?.steps.find((s) => s.id === "inside-out");
    expect(step).toBeDefined();
    if (!step) return;
    const result = validateSubmission(step.activity, { type: "network", config: { healthyTargets: "999", proxyUpstream: "3000", dbHost: "db.internal" } });
    expect(result.passed).toBe(false);
  });

  it("does not reveal remaining causes in debug mode", () => {
    const step = getMission("docker-crash-loop")?.steps.find((s) => s.id === "fix-compose");
    if (!step) throw new Error("missing step");
    const result = validateSubmission(step.activity, { type: "files", files: {} });
    expect(result.checks.every((check) => !check.label.includes("service name"))).toBe(true);
  });
});

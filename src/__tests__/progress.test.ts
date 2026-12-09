import { describe, expect, it } from "vitest";
import { MISSIONS, getMission } from "@/content";
import {
  completeStep,
  currentStreak,
  emptyProgress,
  levelInfo,
  missionState,
  recordHint,
  recordReveal,
  skillState,
  stepReward,
} from "@/engine/progress";

const NOW = new Date("2026-03-02T10:00:00Z");
const first = MISSIONS[0];

describe("progress and rewards", () => {
  it("locks missions until prerequisites are complete", () => {
    const progress = emptyProgress(NOW);
    expect(missionState(progress, first)).toBe("available");
    const second = MISSIONS.find((m) => m.prerequisites.includes(first.id));
    expect(second && missionState(progress, second)).toBe("locked");
  });

  it("grants xp once per step, never on replay", () => {
    let progress = emptyProgress(NOW);
    const one = completeStep(progress, first, first.steps[0].id, NOW);
    expect(one.reward.xp).toBeGreaterThan(0);
    progress = one.progress;
    const again = completeStep(progress, first, first.steps[0].id, NOW);
    expect(again.reward.repeated).toBe(true);
    expect(again.progress.xp).toBe(progress.xp);
  });

  it("pays less for hints and least for a revealed solution", () => {
    const step = first.steps[0];
    expect(stepReward(step, 0, false)).toBe(step.xp);
    expect(stepReward(step, 2, false)).toBeLessThan(step.xp);
    expect(stepReward(step, 0, true)).toBeLessThan(stepReward(step, 3, false));
    let progress = recordHint(emptyProgress(NOW), first.id, step.id, 2, NOW);
    progress = recordReveal(progress, first.id, step.id, NOW);
    const result = completeStep(progress, first, step.id, NOW);
    expect(result.reward.lines[0].xp).toBe(Math.round(step.xp * 0.4));
  });

  it("completes a mission, unlocks the next and awards achievements", () => {
    let progress = emptyProgress(NOW);
    let last = completeStep(progress, first, first.steps[0].id, NOW);
    for (const step of first.steps) {
      last = completeStep(progress, first, step.id, NOW);
      progress = last.progress;
    }
    expect(last.reward.missionCompleted).toBe(true);
    expect(missionState(progress, first)).toBe("completed");
    expect(progress.achievements["first-contact"]).toBeDefined();
    expect(progress.achievements["no-map-needed"]).toBeDefined();
    const second = MISSIONS.find((m) => m.prerequisites.length === 1 && m.prerequisites[0] === first.id);
    expect(second && missionState(progress, second)).toBe("available");
    expect(progress.dailyClaims).toHaveLength(1);
  });

  it("derives skill states from practice and marks stale skills for revision", () => {
    let progress = emptyProgress(NOW);
    expect(skillState(progress, "shell-navigation", NOW)).toBe("undiscovered");
    expect(skillState(progress, "k8s-pods", NOW)).toBe("undiscovered");
    progress = completeStep(progress, first, first.steps[0].id, NOW).progress;
    expect(skillState(progress, "shell-navigation", NOW)).toBe("practiced");
    expect(skillState(progress, "shell-navigation", new Date("2026-05-01T10:00:00Z"))).toBe("revision");
  });

  it("awards the weekly bonus once after three missions", () => {
    let progress = emptyProgress(NOW);
    const order = ["linux-first-shift", "linux-deploy-script", "net-request-journey", "git-save-point"];
    const bonuses: number[] = [];
    for (const id of order) {
      const mission = getMission(id);
      if (!mission) throw new Error(id);
      for (const step of mission.steps) {
        const result = completeStep(progress, mission, step.id, NOW);
        progress = result.progress;
        bonuses.push(result.reward.lines.filter((line) => line.label.startsWith("Weekly")).length);
      }
    }
    expect(bonuses.reduce((a, b) => a + b, 0)).toBe(1);
  });

  it("computes levels and streaks", () => {
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(100).level).toBe(2);
    expect(levelInfo(299).level).toBe(2);
    expect(levelInfo(300).level).toBe(3);
    expect(currentStreak(["2026-02-28", "2026-03-01", "2026-03-02"], NOW)).toBe(3);
    expect(currentStreak(["2026-02-27"], NOW)).toBe(0);
  });
});

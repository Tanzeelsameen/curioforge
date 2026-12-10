import { MISSIONS, getSkill, missionSkills, missionsIn, missionsTeaching } from "@/content";
import type { Mission, MissionStep } from "@/content/types";

export type Experience = "new" | "some" | "working";

export interface Profile {
  name: string;
  interests: string[];
  experience: Experience | null;
  goals: string[];
  onboarded: boolean;
  createdAt: string;
}

export interface StepRecord {
  xp: number;
  hints: number;
  revealed: boolean;
  attempts: number;
  at: string;
}

export interface MissionProgress {
  startedAt: string;
  completedAt: string | null;
  stepsDone: Record<string, StepRecord>;
  attempts: Record<string, number>;
  hints: Record<string, number>;
  revealed: Record<string, boolean>;
}

export interface Progress {
  version: 1;
  profile: Profile;
  xp: number;
  missions: Record<string, MissionProgress>;
  achievements: Record<string, string>;
  activeDays: string[];
  dailyClaims: string[];
  weeklyClaims: string[];
  skillPractice: Record<string, { count: number; last: string }>;
  attemptLog: { missionId: string; stepId: string; passed: boolean; at: string }[];
}

export type MissionState = "locked" | "available" | "in_progress" | "completed";
export type SkillState = "undiscovered" | "discovered" | "practiced" | "mastered" | "revision";

export interface Reward {
  xp: number;
  lines: { label: string; xp: number }[];
  missionCompleted: boolean;
  achievements: string[];
  skills: string[];
  levelBefore: number;
  levelAfter: number;
  repeated: boolean;
}

export const DAILY_BONUS = 15;
export const WEEKLY_BONUS = 60;
export const WEEKLY_TARGET = 3;
const REVISION_DAYS = 21;

export function emptyProgress(now: Date): Progress {
  return {
    version: 1,
    profile: { name: "", interests: [], experience: null, goals: [], onboarded: false, createdAt: now.toISOString() },
    xp: 0,
    missions: {},
    achievements: {},
    activeDays: [],
    dailyClaims: [],
    weeklyClaims: [],
    skillPractice: {},
    attemptLog: [],
  };
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function weekKey(date: Date): string {
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return dayKey(monday);
}

export function xpForLevel(level: number): number {
  return (100 * (level - 1) * level) / 2;
}

export function levelInfo(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  const floor = xpForLevel(level);
  const ceiling = xpForLevel(level + 1);
  return { level, floor, ceiling, into: xp - floor, span: ceiling - floor };
}

export function stepReward(step: MissionStep, hints: number, revealed: boolean): number {
  if (revealed) return Math.round(step.xp * 0.4);
  return Math.round(step.xp * Math.max(0.55, 1 - 0.15 * hints));
}

export function completionBonus(mission: Mission, anyReveal: boolean): number {
  return anyReveal ? Math.round(mission.completionXp / 2) : mission.completionXp;
}

export function missionState(progress: Progress, mission: Mission): MissionState {
  const record = progress.missions[mission.id];
  if (record?.completedAt) return "completed";
  const unlocked = mission.prerequisites.every((id) => progress.missions[id]?.completedAt);
  if (!unlocked) return "locked";
  return record ? "in_progress" : "available";
}

function blankMission(now: Date): MissionProgress {
  return { startedAt: now.toISOString(), completedAt: null, stepsDone: {}, attempts: {}, hints: {}, revealed: {} };
}

function touch(progress: Progress, missionId: string, now: Date, change: (record: MissionProgress) => MissionProgress): Progress {
  const record = progress.missions[missionId] ?? blankMission(now);
  return { ...progress, missions: { ...progress.missions, [missionId]: change(record) } };
}

export function startMission(progress: Progress, missionId: string, now: Date): Progress {
  if (progress.missions[missionId]) return progress;
  return touch(progress, missionId, now, (record) => record);
}

export function recordAttempt(progress: Progress, missionId: string, stepId: string, passed: boolean, now: Date): Progress {
  const next = touch(progress, missionId, now, (record) => ({
    ...record,
    attempts: { ...record.attempts, [stepId]: (record.attempts[stepId] ?? 0) + 1 },
  }));
  return { ...next, attemptLog: [...next.attemptLog, { missionId, stepId, passed, at: now.toISOString() }].slice(-200) };
}

export function recordHint(progress: Progress, missionId: string, stepId: string, count: number, now: Date): Progress {
  return touch(progress, missionId, now, (record) => ({
    ...record,
    hints: { ...record.hints, [stepId]: Math.max(record.hints[stepId] ?? 0, count) },
  }));
}

export function recordReveal(progress: Progress, missionId: string, stepId: string, now: Date): Progress {
  return touch(progress, missionId, now, (record) => ({ ...record, revealed: { ...record.revealed, [stepId]: true } }));
}

function territoryComplete(progress: Progress, universeId: string, territoryId: string): boolean {
  const missions = missionsIn(universeId, territoryId);
  return missions.length > 0 && missions.every((m) => progress.missions[m.id]?.completedAt);
}

export function completeStep(input: Progress, mission: Mission, stepId: string, now: Date): { progress: Progress; reward: Reward } {
  const step = mission.steps.find((s) => s.id === stepId);
  const levelBefore = levelInfo(input.xp).level;
  const none: Reward = { xp: 0, lines: [], missionCompleted: false, achievements: [], skills: [], levelBefore, levelAfter: levelBefore, repeated: true };
  if (!step) return { progress: input, reward: none };
  const existing = input.missions[mission.id];
  if (existing?.stepsDone[stepId]) return { progress: input, reward: none };

  const today = dayKey(now);
  const record = existing ?? blankMission(now);
  const hints = record.hints[stepId] ?? 0;
  const revealed = Boolean(record.revealed[stepId]);
  const lines: { label: string; xp: number }[] = [];
  const earned = stepReward(step, hints, revealed);
  lines.push({ label: revealed ? "Step solved with the solution shown" : hints ? `Step solved with ${hints} hint${hints === 1 ? "" : "s"}` : "Step solved independently", xp: earned });

  const stepsDone = { ...record.stepsDone, [stepId]: { xp: earned, hints, revealed, attempts: record.attempts[stepId] ?? 1, at: now.toISOString() } };
  const missionCompleted = mission.steps.every((s) => stepsDone[s.id]);
  const anyReveal = Object.values(stepsDone).some((s) => s.revealed);
  const anyHint = Object.values(stepsDone).some((s) => s.hints > 0);

  let progress: Progress = {
    ...input,
    missions: { ...input.missions, [mission.id]: { ...record, stepsDone, completedAt: missionCompleted ? now.toISOString() : null } },
    activeDays: input.activeDays.includes(today) ? input.activeDays : [...input.activeDays, today],
    skillPractice: { ...input.skillPractice },
  };
  for (const skillId of step.skills) {
    progress.skillPractice[skillId] = { count: (progress.skillPractice[skillId]?.count ?? 0) + 1, last: now.toISOString() };
  }

  if (!progress.dailyClaims.includes(today)) {
    progress = { ...progress, dailyClaims: [...progress.dailyClaims, today] };
    lines.push({ label: "Daily quest: one validated challenge today", xp: DAILY_BONUS });
  }
  if (missionCompleted) {
    const bonus = completionBonus(mission, anyReveal);
    lines.push({ label: anyReveal ? "Mission complete" : "Mission complete, no solutions revealed", xp: bonus });
    const week = weekKey(now);
    const doneThisWeek = MISSIONS.filter((m) => {
      const at = progress.missions[m.id]?.completedAt;
      return at && weekKey(new Date(at)) === week;
    }).length;
    if (doneThisWeek >= WEEKLY_TARGET && !progress.weeklyClaims.includes(week)) {
      progress = { ...progress, weeklyClaims: [...progress.weeklyClaims, week] };
      lines.push({ label: `Weekly challenge: ${WEEKLY_TARGET} missions this week`, xp: WEEKLY_BONUS });
    }
  }

  const unlocked: string[] = [];
  const grant = (id: string, condition: boolean) => {
    if (condition && !progress.achievements[id] && !unlocked.includes(id)) unlocked.push(id);
  };
  grant("root-cause", step.activity.type === "files" && step.activity.mode === "debug" && !revealed);
  grant("three-days", progress.activeDays.length >= 3);
  if (missionCompleted) {
    grant("first-contact", true);
    grant("own-two-hands", !anyReveal);
    grant("no-map-needed", !anyReveal && !anyHint);
    grant(mission.territoryId, mission.kind !== "boss" && territoryComplete(progress, mission.universeId, mission.territoryId));
    grant(mission.id, mission.kind === "boss");
  }
  const achievements = { ...progress.achievements };
  for (const id of unlocked) achievements[id] = now.toISOString();

  const xp = lines.reduce((sum, line) => sum + line.xp, 0);
  progress = { ...progress, achievements, xp: progress.xp + xp };
  return {
    progress,
    reward: {
      xp,
      lines,
      missionCompleted,
      achievements: unlocked,
      skills: missionCompleted ? missionSkills(mission) : step.skills,
      levelBefore,
      levelAfter: levelInfo(progress.xp).level,
      repeated: false,
    },
  };
}

export function skillState(progress: Progress, skillId: string, now: Date): SkillState {
  const teaching = missionsTeaching(skillId);
  if (!teaching.length) return "undiscovered";
  const practice = progress.skillPractice[skillId];
  if (!practice) return teaching.some((m) => progress.missions[m.id]) ? "discovered" : "undiscovered";
  const age = (now.getTime() - new Date(practice.last).getTime()) / 86_400_000;
  if (age > REVISION_DAYS) return "revision";
  return teaching.every((m) => progress.missions[m.id]?.completedAt) ? "mastered" : "practiced";
}

export function skillReady(progress: Progress, skillId: string): boolean {
  const skill = getSkill(skillId);
  return Boolean(skill) && (skill?.prerequisites ?? []).every((id) => Boolean(progress.skillPractice[id]));
}

export function recommendations(progress: Progress, limit: number): Mission[] {
  const open = MISSIONS.filter((mission) => {
    const state = missionState(progress, mission);
    return state === "available" || state === "in_progress";
  });
  const rank = (mission: Mission) => (missionState(progress, mission) === "in_progress" ? 0 : 1);
  return [...open].sort((a, b) => rank(a) - rank(b)).slice(0, limit);
}

export function currentStreak(activeDays: string[], now: Date): number {
  const days = new Set(activeDays);
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!days.has(dayKey(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function weeklyCount(progress: Progress, now: Date): number {
  const week = weekKey(now);
  return MISSIONS.filter((m) => {
    const at = progress.missions[m.id]?.completedAt;
    return at && weekKey(new Date(at)) === week;
  }).length;
}

export function universeProgress(progress: Progress, universeId: string) {
  const missions = missionsIn(universeId);
  const done = missions.filter((m) => progress.missions[m.id]?.completedAt).length;
  return { done, total: missions.length };
}

export function stageProgress(progress: Progress, missionIds: string[]) {
  const done = missionIds.filter((id) => progress.missions[id]?.completedAt).length;
  return { done, total: missionIds.length };
}

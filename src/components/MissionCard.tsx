import { Check, Clock, Lock, Play, Swords } from "lucide-react";
import Link from "next/link";
import { getMission, missionTotalXp } from "@/content";
import type { Mission } from "@/content/types";
import type { MissionState, Progress } from "@/engine/progress";

const STATE_LABEL: Record<MissionState, string> = {
  locked: "Locked",
  available: "Ready",
  in_progress: "In progress",
  completed: "Completed",
};

export function MissionCard({ mission, state, progress }: { mission: Mission; state: MissionState; progress: Progress }) {
  const record = progress.missions[mission.id];
  const stepsDone = record ? Object.keys(record.stepsDone).length : 0;
  const missing = mission.prerequisites.filter((id) => !progress.missions[id]?.completedAt).map((id) => getMission(id)?.title ?? id);
  const boss = mission.kind === "boss";
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border ${
            state === "completed" ? "border-green/40 bg-green/10 text-green" : state === "locked" ? "border-line text-fg-dim" : "border-[var(--accent)] text-[var(--accent)]"
          }`}
        >
          {state === "completed" ? <Check className="h-4 w-4" aria-hidden /> : state === "locked" ? <Lock className="h-3.5 w-3.5" aria-hidden /> : boss ? <Swords className="h-4 w-4" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
        </span>
        <span className="font-mono text-[10.5px] uppercase tracking-wider text-fg-dim">
          {boss ? "Boss challenge" : mission.difficulty} · {STATE_LABEL[state]}
        </span>
      </div>
      <h3 className={`mt-3 text-[15px] font-semibold tracking-tight ${state === "locked" ? "text-fg-muted" : "text-fg"}`}>{mission.title}</h3>
      <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-fg-muted">{mission.story}</p>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-fg-dim">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" aria-hidden /> {mission.estimatedMinutes} min
        </span>
        <span>{missionTotalXp(mission)} XP</span>
        <span>
          {state === "in_progress" || state === "completed" ? `${stepsDone} of ${mission.steps.length} steps` : `${mission.steps.length} steps`}
        </span>
      </p>
      {state === "locked" && <p className="mt-2 text-[12px] text-fg-dim">Requires: {missing.join(", ")}</p>}
    </>
  );
  const frame = `block h-full rounded-xl border p-4 transition-all duration-200 ease-swift ${
    boss ? "bg-[linear-gradient(135deg,rgb(242_120_138/0.08),transparent_60%)]" : "bg-ink-850"
  }`;
  if (state === "locked") {
    return (
      <div className={`${frame} border-line opacity-70`} aria-disabled>
        {body}
      </div>
    );
  }
  return (
    <Link href={`/mission/${mission.id}`} className={`${frame} border-line hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_55%,transparent)]`}>
      {body}
    </Link>
  );
}

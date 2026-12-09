"use client";

import { Lock } from "lucide-react";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { MissionRunner } from "@/components/MissionRunner";
import { useProgress } from "@/components/ProgressProvider";
import { LinkButton, Skeleton } from "@/components/ui";
import { getMission } from "@/content";
import { missionState } from "@/engine/progress";

export default function MissionPage() {
  const { missionId } = useParams<{ missionId: string }>();
  const { ready, progress } = useProgress();
  const mission = getMission(missionId);

  if (!mission || mission.publication !== "published") {
    return (
      <AppShell>
        <div className="panel mx-auto max-w-lg p-8 text-center">
          <h1 className="text-lg font-semibold text-fg">This mission does not exist</h1>
          <p className="mt-2 text-sm text-fg-muted">The link may be old, or the mission has not been published yet.</p>
          <LinkButton href="/explore" variant="primary" className="mt-5">
            Open the universe map
          </LinkButton>
        </div>
      </AppShell>
    );
  }

  if (!ready) {
    return (
      <AppShell wide>
        <Skeleton className="mb-5 h-8 w-72" />
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          <Skeleton className="h-96" />
          <Skeleton className="h-[520px]" />
        </div>
      </AppShell>
    );
  }

  if (missionState(progress, mission) === "locked") {
    const missing = mission.prerequisites.map((id) => getMission(id)).filter((m) => m !== undefined && !progress.missions[m.id]?.completedAt);
    return (
      <AppShell>
        <div className="panel mx-auto max-w-lg p-8">
          <Lock className="h-5 w-5 text-fg-dim" aria-hidden />
          <h1 className="mt-3 text-lg font-semibold text-fg">{mission.title} is still locked</h1>
          <p className="mt-2 text-sm text-fg-muted">It builds on skills from earlier missions. Complete these first:</p>
          <ul className="mt-4 space-y-2">
            {missing.map((entry) => entry && (
              <li key={entry.id}>
                <LinkButton href={`/mission/${entry.id}`} className="w-full justify-between">
                  {entry.title}
                  <span className="font-mono text-[11px] text-fg-dim">{entry.estimatedMinutes} min</span>
                </LinkButton>
              </li>
            ))}
          </ul>
        </div>
      </AppShell>
    );
  }

  const record = progress.missions[mission.id];
  const firstOpen = mission.steps.findIndex((step) => !record?.stepsDone[step.id]);
  return (
    <AppShell wide>
      <MissionRunner key={mission.id} mission={mission} mode="live" initialStep={firstOpen === -1 ? 0 : firstOpen} />
    </AppShell>
  );
}

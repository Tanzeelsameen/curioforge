"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Mission } from "@/content/types";
import {
  type Profile,
  type Progress,
  type Reward,
  completeStep,
  emptyProgress,
  recordAttempt,
  recordHint,
  recordReveal,
  startMission,
} from "@/engine/progress";
import { type ProgressStore, createProgressStore } from "@/engine/store";

interface ProgressContextValue {
  ready: boolean;
  progress: Progress;
  storageMode: ProgressStore["mode"];
  saveProfile: (profile: Partial<Profile>) => void;
  begin: (missionId: string) => void;
  attempt: (missionId: string, stepId: string, passed: boolean) => void;
  hint: (missionId: string, stepId: string, count: number) => void;
  reveal: (missionId: string, stepId: string) => void;
  finishStep: (mission: Mission, stepId: string) => Reward;
  reset: () => void;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const store = useMemo(() => createProgressStore(), []);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState<Progress>(() => emptyProgress(new Date(0)));
  const latest = useRef(progress);
  const loaded = useRef(false);

  const commit = useCallback(
    (next: Progress) => {
      if (!loaded.current) return;
      latest.current = next;
      setProgress(next);
      void store.save(next);
    },
    [store],
  );

  useEffect(() => {
    let cancelled = false;
    store.load().then((stored) => {
      if (cancelled) return;
      const initial = stored ?? emptyProgress(new Date());
      latest.current = initial;
      loaded.current = true;
      setProgress(initial);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [store]);

  const value = useMemo<ProgressContextValue>(
    () => ({
      ready,
      progress,
      storageMode: store.mode,
      saveProfile: (profile) => commit({ ...latest.current, profile: { ...latest.current.profile, ...profile } }),
      begin: (missionId) => {
        const next = startMission(latest.current, missionId, new Date());
        if (next !== latest.current) commit(next);
      },
      attempt: (missionId, stepId, passed) => commit(recordAttempt(latest.current, missionId, stepId, passed, new Date())),
      hint: (missionId, stepId, count) => commit(recordHint(latest.current, missionId, stepId, count, new Date())),
      reveal: (missionId, stepId) => commit(recordReveal(latest.current, missionId, stepId, new Date())),
      finishStep: (mission, stepId) => {
        const result = completeStep(latest.current, mission, stepId, new Date());
        if (result.progress !== latest.current) commit(result.progress);
        return result.reward;
      },
      reset: () => {
        void store.clear();
        const fresh = emptyProgress(new Date());
        latest.current = fresh;
        setProgress(fresh);
      },
    }),
    [ready, progress, store, commit],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const value = useContext(ProgressContext);
  if (!value) throw new Error("useProgress must be used inside ProgressProvider");
  return value;
}

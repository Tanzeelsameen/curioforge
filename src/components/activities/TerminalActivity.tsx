"use client";

import { useCallback, useMemo } from "react";
import type { TerminalActivity as TerminalActivityConfig } from "@/content/types";
import { runChecks } from "@/engine/validate";
import { type ActivityProps, GoalList } from "./shared";
import { TerminalView } from "./TerminalView";
import { useShell } from "./useShell";

export function TerminalActivity({ activity, onChange }: ActivityProps<TerminalActivityConfig>) {
  const report = useCallback((commands: string[]) => onChange({ type: "terminal", commands }), [onChange]);
  const { state, lines, run } = useShell(activity.env, report);
  const goals = useMemo(() => runChecks(state, activity.checks), [state, activity.checks]);
  return (
    <div className="grid gap-3 xl:grid-cols-[1fr_260px]">
      <TerminalView state={state} lines={lines} run={run} suggestions={activity.suggestions} />
      <GoalList checks={goals} />
    </div>
  );
}

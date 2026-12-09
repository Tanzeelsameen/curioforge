"use client";

import { useCallback, useRef, useState } from "react";
import type { ShellEnvSpec } from "@/content/types";
import { exec, initShell, promptOf } from "@/engine/shell/exec";
import type { ShellState } from "@/engine/shell/state";

export interface ShellLine {
  id: number;
  kind: "input" | "output" | "explain" | "note";
  text: string;
  prompt?: string;
}

export function useShell(env: ShellEnvSpec, onCommands?: (commands: string[]) => void) {
  const [state, setState] = useState<ShellState>(() => initShell(env));
  const [lines, setLines] = useState<ShellLine[]>([]);
  const current = useRef(state);
  const counter = useRef(0);

  const run = useCallback(
    (command: string) => {
      const trimmed = command.trim();
      if (!trimmed) return null;
      const before = current.current;
      const result = exec(before, trimmed);
      current.current = result.state;
      setState(result.state);
      const next: ShellLine[] = [{ id: (counter.current += 1), kind: "input", text: trimmed, prompt: promptOf(before) }];
      for (const text of result.output) next.push({ id: (counter.current += 1), kind: "output", text });
      if (result.explain) next.push({ id: (counter.current += 1), kind: "explain", text: result.explain });
      setLines((previous) => (result.clear ? [] : [...previous, ...next].slice(-400)));
      onCommands?.(result.state.history);
      return result;
    },
    [onCommands],
  );

  return { state, lines, run };
}

import type { ShellEnvSpec } from "@/content/types";
import { exec, initShell, promptOf } from "./shell/exec";
import type { ShellState } from "./shell/state";

export interface ExecutionResult {
  output: string[];
  explain: string | null;
  clear: boolean;
  prompt: string;
}

export interface SandboxLimits {
  cpuMillis: number;
  memoryMb: number;
  wallClockSeconds: number;
  networkPolicy: "none" | "allowlist";
  privileged: false;
}

export interface ExecutionBackend {
  readonly kind: "simulator" | "sandbox";
  readonly limits: SandboxLimits | null;
  start(env: ShellEnvSpec): Promise<{ prompt: string }>;
  run(command: string): Promise<ExecutionResult>;
  dispose(): Promise<void>;
}

export class SimulatorBackend implements ExecutionBackend {
  readonly kind = "simulator" as const;
  readonly limits = null;
  private state: ShellState | null = null;

  async start(env: ShellEnvSpec) {
    this.state = initShell(env);
    return { prompt: promptOf(this.state) };
  }

  async run(command: string): Promise<ExecutionResult> {
    if (!this.state) throw new Error("Session not started");
    const result = exec(this.state, command);
    this.state = result.state;
    return { output: result.output, explain: result.explain, clear: result.clear, prompt: promptOf(result.state) };
  }

  async dispose() {
    this.state = null;
  }
}

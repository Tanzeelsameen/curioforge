import type { Progress } from "./progress";

export interface ProgressStore {
  readonly mode: "local" | "remote";
  load(): Promise<Progress | null>;
  save(progress: Progress): Promise<void>;
  clear(): Promise<void>;
}

const KEY = "curioforge.progress.v1";

export class LocalProgressStore implements ProgressStore {
  readonly mode = "local" as const;

  async load(): Promise<Progress | null> {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null && (parsed as { version?: number }).version === 1) return parsed as Progress;
      return null;
    } catch {
      return null;
    }
  }

  async save(progress: Progress): Promise<void> {
    window.localStorage.setItem(KEY, JSON.stringify(progress));
  }

  async clear(): Promise<void> {
    window.localStorage.removeItem(KEY);
  }
}

export function createProgressStore(): ProgressStore {
  return new LocalProgressStore();
}

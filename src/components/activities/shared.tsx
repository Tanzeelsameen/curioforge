import { Check, Circle, X } from "lucide-react";
import type { Activity, CheckResult, Submission, ValidationResult } from "@/content/types";

export interface ActivityProps<A extends Activity = Activity> {
  activity: A;
  onChange: (submission: Submission) => void;
  result: ValidationResult | null;
}

export function GoalList({ checks, title = "Goals" }: { checks: CheckResult[]; title?: string }) {
  return (
    <div className="rounded-xl border border-line bg-ink-900/60 p-3">
      <p className="eyebrow mb-2">{title}</p>
      <ul className="space-y-1.5">
        {checks.map((check, index) => (
          <li key={`${check.label}-${index}`} className="flex items-start gap-2 text-[13px]">
            {check.passed ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green" aria-label="Done" /> : <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fg-dim" aria-label="Not done" />}
            <span className={check.passed ? "text-fg" : "text-fg-muted"}>{check.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ResultChecks({ checks }: { checks: CheckResult[] }) {
  if (!checks.length) return null;
  return (
    <ul className="space-y-2">
      {checks.map((check, index) => (
        <li key={`${check.label}-${index}`} className="flex items-start gap-2 text-[13px]">
          {check.passed ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green" aria-label="Passed" /> : <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose" aria-label="Not passed" />}
          <span>
            <span className={check.passed ? "text-fg" : "text-fg-muted"}>{check.label}</span>
            {check.detail && <span className="mt-0.5 block text-fg-dim">{check.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export const FIELD_CLASS =
  "h-9 w-full rounded-md border border-line bg-ink-900 px-2.5 font-mono text-[12.5px] text-fg placeholder:text-fg-dim focus:border-line-strong";

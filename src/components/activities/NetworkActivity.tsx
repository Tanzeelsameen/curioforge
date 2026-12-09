"use client";

import { ArrowRightLeft, BookOpenText, Database, Monitor, Server, ShieldCheck, Split, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { NetworkActivity as NetworkConfig, NetworkStage } from "@/content/types";
import { STAGE_LABELS, STAGE_ORDER, type Trace, traceRequest } from "@/engine/network";
import { effectiveConfig } from "@/engine/validate";
import { type ActivityProps, FIELD_CLASS } from "./shared";

const STAGE_ICONS: Record<NetworkStage, LucideIcon> = {
  browser: Monitor,
  dns: BookOpenText,
  firewall: ShieldCheck,
  loadbalancer: Split,
  proxy: ArrowRightLeft,
  app: Server,
  database: Database,
};

export function NetworkActivity({ activity, onChange, result }: ActivityProps<NetworkConfig>) {
  const [config, setConfig] = useState<Record<string, string>>(activity.initial);
  const [trace, setTrace] = useState<Trace | null>(null);
  const [revealed, setRevealed] = useState(0);
  const latest = useRef(config);

  const change = (id: string, value: string) => {
    const next = { ...config, [id]: value };
    latest.current = next;
    setConfig(next);
    onChange({ type: "network", config: next });
  };

  useEffect(() => {
    if (!result) return;
    const next = traceRequest(activity, effectiveConfig(activity, latest.current));
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTrace(next);
    setRevealed(instant ? next.hops.length : 1);
    if (instant) return;
    let count = 1;
    const timer = window.setInterval(() => {
      count += 1;
      setRevealed(count);
      if (count >= next.hops.length) window.clearInterval(timer);
    }, 420);
    return () => window.clearInterval(timer);
  }, [result, activity]);

  const shown = trace ? trace.hops.slice(0, revealed) : [];
  const finished = trace !== null && revealed >= trace.hops.length;
  const statusOf = (stage: NetworkStage) => {
    const hop = [...shown].reverse().find((entry) => entry.stage === stage);
    return hop ? (hop.ok ? "ok" : "fail") : "idle";
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-line bg-ink-900/50 p-3 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate font-mono text-[12px] text-fg-muted">GET https://{activity.domain}/</p>
          {finished && trace && (
            <span role="status" className={`animate-pop shrink-0 rounded-md border px-2.5 py-1 font-mono text-[12px] font-medium ${trace.ok ? "border-green/40 bg-green/[0.08] text-green" : "border-rose/40 bg-rose/[0.08] text-rose"}`}>
              {trace.status ? `${trace.status} ${trace.statusText}` : trace.statusText}
            </span>
          )}
        </div>
        <ol className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(138px,1fr))] gap-2">
          {STAGE_ORDER.map((stage, index) => {
            const Icon = STAGE_ICONS[stage];
            const status = statusOf(stage);
            const knobs = activity.knobs.filter((knob) => knob.stage === stage);
            return (
              <li key={stage} className="relative min-w-0">
                <div
                  className={`flex h-full flex-col rounded-lg border p-2.5 transition-colors duration-300 ${
                    status === "ok" ? "border-green/40 bg-green/[0.05]" : status === "fail" ? "border-rose/50 bg-rose/[0.07]" : "border-line bg-ink-900"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 shrink-0 ${status === "ok" ? "text-green" : status === "fail" ? "text-rose" : "text-fg-dim"}`} aria-hidden />
                    <span className="min-w-0 text-[12px] font-medium leading-tight text-fg">{STAGE_LABELS[stage]}</span>
                    <span className="ml-auto font-mono text-[10px] text-fg-dim">{index + 1}</span>
                  </div>
                  <p className="sr-only">{status === "ok" ? "reached" : status === "fail" ? "failed here" : "not reached yet"}</p>
                  {knobs.map((knob) => (
                    <label key={knob.id} className="mt-2 block text-[11px] text-fg-muted">
                      {knob.label}
                      <select value={config[knob.id] ?? ""} onChange={(event) => change(knob.id, event.target.value)} className={`${FIELD_CLASS} mt-1 h-8 w-full px-1.5 text-[11.5px]`}>
                        {knob.options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="rounded-xl border border-line bg-ink-900/60 p-3">
        <p className="eyebrow mb-2">Request trace</p>
        {!trace && <p className="text-[13px] text-fg-dim">Nothing sent yet. Press Send request to watch the request travel hop by hop.</p>}
        <ol className="space-y-2">
          {shown.map((hop, index) => (
            <li key={`${hop.stage}-${index}`} className="animate-rise flex gap-3 text-[13px]">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${hop.ok ? "bg-green" : "bg-rose"}`} aria-hidden />
              <span>
                <span className="font-mono text-[12px] text-fg-dim">{STAGE_LABELS[hop.stage]}</span>
                <span className={`ml-2 font-mono text-[12.5px] ${hop.ok ? "text-fg" : "text-rose"}`}>{hop.title}</span>
                <span className="mt-0.5 block text-fg-muted">{hop.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

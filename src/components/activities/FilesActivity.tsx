"use client";

import { AlertTriangle, FileCode2, Lock, RotateCcw } from "lucide-react";
import { useState } from "react";
import type { FilesActivity as FilesConfig } from "@/content/types";
import { CodeEditor } from "./CodeEditor";
import type { ActivityProps } from "./shared";

export function FilesActivity({ activity, onChange, result }: ActivityProps<FilesConfig>) {
  const [contents, setContents] = useState<Record<string, string>>(() => Object.fromEntries(activity.files.map((file) => [file.path, file.content])));
  const [active, setActive] = useState(activity.files[0].path);
  const [log, setLog] = useState(0);
  const file = activity.files.find((entry) => entry.path === active) ?? activity.files[0];
  const debug = activity.mode === "debug";

  const update = (path: string, value: string) => {
    const next = { ...contents, [path]: value };
    setContents(next);
    const editable = Object.fromEntries(activity.files.filter((entry) => entry.editable).map((entry) => [entry.path, next[entry.path]]));
    onChange({ type: "files", files: editable });
  };

  return (
    <div className="space-y-3">
      {debug && (
        <p className="flex items-start gap-2 rounded-lg border border-rose/30 bg-rose/[0.06] px-3 py-2 text-[13px] text-rose">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <span className="font-medium">Symptom.</span> {activity.symptom}
          </span>
        </p>
      )}
      <div className={`grid gap-3 ${debug ? "xl:grid-cols-2" : ""}`}>
        <div className="min-w-0 rounded-xl border border-line">
          <div className="flex items-center gap-1 overflow-x-auto border-b border-line px-2 py-1.5">
            <div role="tablist" aria-label="Files" className="flex gap-1">
              {activity.files.map((entry) => (
                <button
                  key={entry.path}
                  role="tab"
                  type="button"
                  aria-selected={entry.path === active}
                  onClick={() => setActive(entry.path)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 font-mono text-[11.5px] ${entry.path === active ? "bg-white/[0.07] text-fg" : "text-fg-muted hover:text-fg"}`}
                >
                  {entry.editable ? <FileCode2 className="h-3 w-3" aria-hidden /> : <Lock className="h-3 w-3" aria-hidden />}
                  {entry.path.split("/").pop()}
                </button>
              ))}
            </div>
            {file.editable && contents[file.path] !== file.content && (
              <button type="button" onClick={() => update(file.path, file.content)} className="ml-auto inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[11px] text-fg-dim hover:text-fg">
                <RotateCcw className="h-3 w-3" aria-hidden /> Restore file
              </button>
            )}
          </div>
          <CodeEditor key={file.path} value={contents[file.path]} onChange={(value) => update(file.path, value)} readOnly={!file.editable} label={file.path} />
        </div>
        {debug && activity.logs.length > 0 && (
          <div className="min-w-0 rounded-xl border border-line">
            <div role="tablist" aria-label="Evidence" className="flex gap-1 overflow-x-auto border-b border-line px-2 py-1.5">
              {activity.logs.map((entry, index) => (
                <button
                  key={entry.name}
                  role="tab"
                  type="button"
                  aria-selected={index === log}
                  onClick={() => setLog(index)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 font-mono text-[11.5px] ${index === log ? "bg-white/[0.07] text-fg" : "text-fg-muted hover:text-fg"}`}
                >
                  {entry.name}
                </button>
              ))}
            </div>
            <pre className="scroll-thin max-h-[420px] overflow-auto whitespace-pre-wrap break-all rounded-b-xl bg-[#07090d] p-3 font-mono text-[12px] leading-relaxed text-fg-muted">
              {activity.logs[log].lines.map((line, index) => (
                <span key={index} className={/error|refused|exited|failed|^-/i.test(line) ? "text-rose" : /^\+/.test(line) ? "text-green" : ""}>
                  {line}
                  {"\n"}
                </span>
              ))}
            </pre>
          </div>
        )}
      </div>
      {result && result.output.length > 0 && (
        <div className="rounded-xl border border-line">
          <p className="flex items-center justify-between border-b border-line px-3 py-1.5 font-mono text-[11px] text-fg-dim">
            Output after applying your change
            <span className="rounded border border-amber/30 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-amber">Simulated</span>
          </p>
          <pre role="status" className="animate-rise whitespace-pre-wrap break-all rounded-b-xl bg-[#07090d] p-3 font-mono text-[12px] leading-relaxed">
            {result.output.map((line, index) => (
              <span key={index} className={/error|refused|exited|failed|502|would/i.test(line) ? "text-rose" : /200 OK|successful|Started|Connected|listening|valid|reachable/i.test(line) ? "text-green" : "text-fg-muted"}>
                {line}
                {"\n"}
              </span>
            ))}
          </pre>
        </div>
      )}
    </div>
  );
}

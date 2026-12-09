"use client";

import { useEffect, useRef, useState } from "react";
import { complete, promptOf } from "@/engine/shell/exec";
import type { ShellState } from "@/engine/shell/state";
import type { ShellLine } from "./useShell";

interface TerminalViewProps {
  state: ShellState;
  lines: ShellLine[];
  run: (command: string) => unknown;
  suggestions?: string[];
  heightClass?: string;
  label?: string;
}

export function TerminalView({ state, lines, run, suggestions = [], heightClass = "h-[340px]", label = "Terminal" }: TerminalViewProps) {
  const [input, setInput] = useState("");
  const [cursor, setCursor] = useState<number | null>(null);
  const [options, setOptions] = useState<string[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lines, options]);

  const submit = (value: string) => {
    run(value);
    setInput("");
    setCursor(null);
    setOptions([]);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const history = state.history;
    if (event.key === "Enter") {
      event.preventDefault();
      submit(input);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!history.length) return;
      const next = cursor === null ? history.length - 1 : Math.max(0, cursor - 1);
      setCursor(next);
      setInput(history[next]);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (cursor === null) return;
      const next = cursor + 1;
      if (next >= history.length) {
        setCursor(null);
        setInput("");
      } else {
        setCursor(next);
        setInput(history[next]);
      }
    } else if (event.key === "Tab" && input.trim()) {
      event.preventDefault();
      const matches = complete(state, input);
      if (matches.length === 1) {
        const parts = input.split(" ");
        parts[parts.length - 1] = matches[0];
        setInput(parts.join(" ") + (matches[0].endsWith("/") ? "" : " "));
        setOptions([]);
      } else setOptions(matches.slice(0, 24));
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-[#07090d]">
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <span className="font-mono text-[11px] text-fg-dim">
          {label}: {state.user}@{state.host}
        </span>
        <span className="rounded border border-amber/30 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber" title="Commands are interpreted in your browser. Nothing runs on a real machine.">
          Simulator
        </span>
      </div>
      <div
        ref={scroller}
        role="log"
        aria-live="polite"
        aria-label={`${label} output`}
        onClick={() => field.current?.focus()}
        className={`scroll-thin cursor-text overflow-y-auto px-3 py-3 font-mono text-[12.5px] leading-relaxed ${heightClass}`}
      >
        {!lines.length && <p className="text-fg-dim">Type a command and press Enter. Try help to see what this simulator understands.</p>}
        {lines.map((line) =>
          line.kind === "input" ? (
            <p key={line.id} className="whitespace-pre-wrap break-all">
              <span className="text-green">{line.prompt}</span> <span className="text-fg">{line.text}</span>
            </p>
          ) : line.kind === "explain" ? (
            <p key={line.id} className="my-1 whitespace-pre-wrap rounded border-l-2 border-amber/60 bg-amber/[0.06] px-2 py-1 font-sans text-[12.5px] text-amber">
              {line.text}
            </p>
          ) : (
            <p key={line.id} className="min-h-[1.3em] whitespace-pre-wrap break-all text-fg-muted">
              {line.text}
            </p>
          ),
        )}
        {options.length > 0 && <p className="whitespace-pre-wrap text-fg-dim">{options.join("  ")}</p>}
        <label className="flex items-center gap-2">
          <span className="shrink-0 text-green">{promptOf(state)}</span>
          <input
            ref={field}
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setOptions([]);
            }}
            onKeyDown={onKeyDown}
            aria-label="Command input"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-fg caret-cyan outline-none"
          />
        </label>
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-3 py-2">
          <span className="mr-1 text-[11px] text-fg-dim">Try</span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => {
                setInput(suggestion);
                field.current?.focus();
              }}
              className="rounded border border-line px-2 py-0.5 font-mono text-[11px] text-fg-muted transition-colors hover:border-line-strong hover:text-fg"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

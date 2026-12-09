"use client";

import { Fragment, useMemo } from "react";

const TOKEN = /(#.*$)|("(?:[^"\\]|\\.)*"|'[^']*')|(\$\{?\w+\}?)|(^\s*[A-Z][A-Z_]+\b(?!:))|(^\s*-?\s*[\w./-]+(?=:(\s|$)))|(\b\d+\b)/g;
const CLASSES = ["text-fg-dim italic", "text-green", "text-amber", "text-violet", "text-cyan", "text-amber"];

function highlightLine(line: string, key: number) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of line.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(line.slice(last, index));
    const group = match.slice(1, 7).findIndex((value) => value !== undefined);
    parts.push(
      <span key={`${key}-${index}`} className={CLASSES[group] ?? ""}>
        {match[0]}
      </span>,
    );
    last = index + match[0].length;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
}

const TEXT_CLASS = "col-start-1 row-start-1 m-0 whitespace-pre-wrap break-all p-3 font-mono text-[12.5px] leading-[1.65]";

export function CodeEditor({ value, onChange, readOnly, label }: { value: string; onChange?: (value: string) => void; readOnly: boolean; label: string }) {
  const lines = useMemo(() => value.split("\n"), [value]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Tab" || event.shiftKey) return;
    event.preventDefault();
    const target = event.currentTarget;
    const { selectionStart, selectionEnd } = target;
    const next = `${value.slice(0, selectionStart)}  ${value.slice(selectionEnd)}`;
    onChange?.(next);
    requestAnimationFrame(() => target.setSelectionRange(selectionStart + 2, selectionStart + 2));
  };

  return (
    <div className="scroll-thin grid max-h-[420px] overflow-auto rounded-b-xl bg-[#07090d]">
      <pre aria-hidden className={`${TEXT_CLASS} pointer-events-none text-fg-muted`}>
        {lines.map((line, index) => (
          <Fragment key={index}>
            {highlightLine(line, index)}
            {"\n"}
          </Fragment>
        ))}
      </pre>
      {readOnly ? (
        <pre className={`${TEXT_CLASS} text-transparent`} tabIndex={0} aria-label={`${label}, read only`}>
          {value}
        </pre>
      ) : (
        <textarea
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label={`Edit ${label}`}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          className={`${TEXT_CLASS} h-full w-full resize-none overflow-hidden bg-transparent text-transparent caret-cyan outline-none selection:bg-cyan/25`}
        />
      )}
    </div>
  );
}

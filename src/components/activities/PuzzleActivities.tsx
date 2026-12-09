"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useMemo, useState } from "react";
import type { MatchingActivity as MatchingConfig, OrderingActivity as OrderingConfig } from "@/content/types";
import { shortId } from "@/engine/shell/state";
import type { ActivityProps } from "./shared";

export function OrderingActivity({ activity, onChange, result }: ActivityProps<OrderingConfig>) {
  const [order, setOrder] = useState<string[]>(() => activity.items.map((item) => item.id));
  const [dragging, setDragging] = useState<string | null>(null);
  const [checkedOrder, setCheckedOrder] = useState<{ result: typeof result; order: string[] }>({ result: null, order: [] });
  if (result !== checkedOrder.result) setCheckedOrder({ result, order });

  const update = (next: string[]) => {
    setOrder(next);
    onChange({ type: "ordering", order: next });
  };
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    update(next);
  };
  const dropOn = (targetId: string) => {
    if (!dragging || dragging === targetId) return;
    const next = order.filter((id) => id !== dragging);
    next.splice(next.indexOf(targetId), 0, dragging);
    update(next);
  };
  const fresh = result !== null && checkedOrder.order.join() === order.join();

  return (
    <div>
      <p className="mb-3 text-[13px] text-fg-muted">{activity.prompt} Drag the cards, or use the arrows.</p>
      <ol className="space-y-2">
        {order.map((id, index) => {
          const item = activity.items.find((entry) => entry.id === id);
          if (!item) return null;
          const verdict = fresh ? result?.checks[index]?.passed : undefined;
          return (
            <li
              key={id}
              draggable
              onDragStart={() => setDragging(id)}
              onDragEnd={() => setDragging(null)}
              onDragOver={(event) => {
                event.preventDefault();
                dropOn(id);
              }}
              className={`flex items-center gap-3 rounded-lg border bg-ink-900 px-3 py-2.5 transition-colors ${
                verdict === true ? "border-green/40" : verdict === false ? "border-rose/40" : "border-line"
              } ${dragging === id ? "opacity-50" : ""}`}
            >
              <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-fg-dim" aria-hidden />
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.06] font-mono text-[11px] text-fg-muted">{index + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] text-fg">{item.label}</span>
                <span className="block font-mono text-[11px] text-fg-dim">{item.detail}</span>
              </span>
              <span className="flex shrink-0 gap-1">
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move "${item.label}" up`} className="grid h-7 w-7 place-items-center rounded border border-line text-fg-muted hover:text-fg disabled:opacity-30">
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                </button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === order.length - 1} aria-label={`Move "${item.label}" down`} className="grid h-7 w-7 place-items-center rounded border border-line text-fg-muted hover:text-fg disabled:opacity-30">
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                </button>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const PAIR_COLORS = ["#63d2ee", "#a48cff", "#f2b45a", "#5fd6a0", "#f2788a", "#6a9bff"];

export function MatchingActivity({ activity, onChange, result }: ActivityProps<MatchingConfig>) {
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const rights = useMemo(() => [...activity.pairs].sort((a, b) => shortId(a.right).localeCompare(shortId(b.right))), [activity.pairs]);

  const update = (next: Record<string, string>) => {
    setMatches(next);
    onChange({ type: "matching", matches: next });
  };
  const pickLeft = (id: string) => {
    if (matches[id]) {
      const next = { ...matches };
      delete next[id];
      update(next);
      setSelected(id);
    } else setSelected(selected === id ? null : id);
  };
  const pickRight = (id: string) => {
    if (!selected) return;
    const next: Record<string, string> = {};
    for (const [left, right] of Object.entries(matches)) if (right !== id) next[left] = right;
    next[selected] = id;
    update(next);
    setSelected(null);
  };
  const colorOf = (leftId: string) => PAIR_COLORS[activity.pairs.findIndex((pair) => pair.id === leftId) % PAIR_COLORS.length];
  const ownerOf = (rightId: string) => Object.keys(matches).find((left) => matches[left] === rightId);

  return (
    <div>
      <p className="mb-3 text-[13px] text-fg-muted">
        {activity.prompt} {Object.keys(matches).length} of {activity.pairs.length} paired.
      </p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ul className="space-y-2">
          {activity.pairs.map((pair) => {
            const paired = Boolean(matches[pair.id]);
            return (
              <li key={pair.id}>
                <button
                  type="button"
                  onClick={() => pickLeft(pair.id)}
                  aria-pressed={selected === pair.id}
                  className={`flex w-full items-center gap-2.5 rounded-lg border bg-ink-900 px-3 py-2.5 text-left font-mono text-[12.5px] transition-colors ${
                    selected === pair.id ? "border-fg text-fg" : "border-line text-fg-muted hover:border-line-strong hover:text-fg"
                  }`}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-line-strong" style={paired ? { background: colorOf(pair.id), borderColor: colorOf(pair.id) } : undefined} aria-hidden />
                  {pair.left}
                  {paired && <span className="sr-only">, paired</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="space-y-2">
          {rights.map((pair) => {
            const owner = ownerOf(pair.id);
            return (
              <li key={pair.id}>
                <button
                  type="button"
                  onClick={() => pickRight(pair.id)}
                  disabled={!selected}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-ink-900 px-3 py-2.5 text-left text-[13px] text-fg-muted transition-colors enabled:hover:border-line-strong enabled:hover:text-fg disabled:cursor-default"
                  style={owner ? { borderColor: `${colorOf(owner)}80` } : undefined}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-line-strong" style={owner ? { background: colorOf(owner), borderColor: colorOf(owner) } : undefined} aria-hidden />
                  {pair.right}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {result?.passed && (
        <ul className="mt-4 space-y-1.5 border-t border-line pt-3">
          {activity.pairs.map((pair) => (
            <li key={pair.id} className="text-[12.5px] text-fg-muted">
              <span className="font-mono text-fg">{pair.left}</span>: {pair.explain}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

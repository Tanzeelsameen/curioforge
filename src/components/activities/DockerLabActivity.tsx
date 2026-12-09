"use client";

import { Box, Globe, HardDrive, Layers, Network, Play, Square, Trash2 } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import type { DockerLabActivity as DockerLabConfig } from "@/content/types";
import { probeLocalPort } from "@/engine/shell/docker";
import type { DockerContainer } from "@/engine/shell/state";
import { runChecks } from "@/engine/validate";
import { type ActivityProps, FIELD_CLASS, GoalList } from "./shared";
import { TerminalView } from "./TerminalView";
import { useShell } from "./useShell";

type Tab = "build" | "run" | "network";

function ContainerCard({ container, run }: { container: DockerContainer; run: (command: string) => unknown }) {
  const running = container.status === "running";
  return (
    <div className={`animate-pop rounded-lg border bg-ink-900 p-3 ${running ? "border-green/30" : "border-rose/30"}`}>
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${running ? "bg-green" : "bg-rose"}`} aria-hidden />
        <span className="font-mono text-[13px] font-medium text-fg">{container.name}</span>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-fg-dim">{running ? "running" : `exited (${container.exitCode})`}</span>
      </div>
      <p className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-fg-dim">
        <Layers className="h-3 w-3" aria-hidden /> {container.image}
      </p>
      <div className="mt-2 space-y-1 font-mono text-[11px]">
        {container.ports.length ? (
          container.ports.map((port) => (
            <p key={port.host} className={running ? "text-cyan" : "text-fg-dim"}>
              host :{port.host} <span aria-hidden>{"──▶"}</span>
              <span className="sr-only">maps to</span> container :{port.container}
            </p>
          ))
        ) : (
          <p className="text-fg-dim">no published ports</p>
        )}
        {container.volumes.map((volume) => (
          <p key={volume.target} className="flex items-center gap-1.5 text-violet">
            <HardDrive className="h-3 w-3" aria-hidden /> {volume.source} at {volume.target}
          </p>
        ))}
        {Object.keys(container.env).length > 0 && <p className="text-fg-dim">env: {Object.keys(container.env).join(", ")}</p>}
      </div>
      <div className="mt-2.5 flex gap-1.5">
        <button type="button" onClick={() => run(`docker logs ${container.name}`)} className="rounded border border-line px-2 py-1 text-[11px] text-fg-muted hover:border-line-strong hover:text-fg">
          Logs
        </button>
        <button
          type="button"
          onClick={() => run(`docker ${running ? "stop" : "start"} ${container.name}`)}
          className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[11px] text-fg-muted hover:border-line-strong hover:text-fg"
        >
          {running ? <Square className="h-3 w-3" aria-hidden /> : <Play className="h-3 w-3" aria-hidden />}
          {running ? "Stop" : "Start"}
        </button>
        <button
          type="button"
          onClick={() => run(`docker rm -f ${container.name}`)}
          className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 text-[11px] text-fg-muted hover:border-rose/50 hover:text-rose"
        >
          <Trash2 className="h-3 w-3" aria-hidden /> Remove
        </button>
      </div>
    </div>
  );
}

export function DockerLabActivity({ activity, onChange }: ActivityProps<DockerLabConfig>) {
  const report = useCallback((commands: string[]) => onChange({ type: "docker-lab", commands }), [onChange]);
  const { state, lines, run } = useShell(activity.env, report);
  const docker = state.docker;
  const canBuild = docker.builds.some((build) => build.context === state.cwd);
  const [tab, setTab] = useState<Tab>(canBuild && !docker.images.length ? "build" : "run");
  const [tag, setTag] = useState("");
  const [form, setForm] = useState({ image: "", name: "", hostPort: "", containerPort: "", network: "", volume: "", mount: "", env: "" });
  const [networkName, setNetworkName] = useState("");
  const [probe, setProbe] = useState<{ ok: boolean; text: string } | null>(null);

  const goals = useMemo(() => runChecks(state, activity.checks), [state, activity.checks]);
  const imageOptions = useMemo(
    () => [...new Set([...docker.images.map((image) => image.tag), ...Object.keys(docker.registry)])],
    [docker.images, docker.registry],
  );
  const lanes = useMemo(() => {
    const names = [...docker.networks.filter((n) => n !== "bridge"), "bridge"];
    return names.map((name) => ({ name, containers: docker.containers.filter((c) => c.networks.includes(name)) }));
  }, [docker.networks, docker.containers]);

  const runCommand = useMemo(() => {
    const parts = ["docker run -d"];
    if (form.name.trim()) parts.push(`--name ${form.name.trim()}`);
    if (form.network) parts.push(`--network ${form.network}`);
    if (form.hostPort.trim() && form.containerPort.trim()) parts.push(`-p ${form.hostPort.trim()}:${form.containerPort.trim()}`);
    if (form.volume.trim() && form.mount.trim()) parts.push(`-v ${form.volume.trim()}:${form.mount.trim()}`);
    for (const line of form.env.split("\n")) if (line.includes("=")) parts.push(`-e ${line.trim()}`);
    parts.push(form.image || "<image>");
    return parts.join(" ");
  }, [form]);

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((previous) => ({ ...previous, [key]: event.target.value }));

  const openBrowser = () => {
    run(`curl localhost:${activity.probePort}`);
    const result = probeLocalPort(state, activity.probePort);
    setProbe({ ok: result.ok, text: result.ok ? result.body : result.error.replace(/^curl: \(\d+\) /, "") });
  };

  const tabs: { id: Tab; label: string }[] = [...(canBuild ? [{ id: "build" as Tab, label: "Build image" }] : []), { id: "run", label: "Run container" }, { id: "network", label: "Create network" }];

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-line bg-ink-900/50 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="eyebrow">Host: {state.host}</span>
          <div className="ml-auto flex min-w-0 items-center gap-2 rounded-lg border border-line bg-ink-950 px-2.5 py-1.5">
            <Globe className="h-3.5 w-3.5 shrink-0 text-fg-dim" aria-hidden />
            <span className="truncate font-mono text-[12px] text-fg-muted">http://localhost:{activity.probePort}</span>
            <button type="button" onClick={openBrowser} className="rounded bg-white/[0.07] px-2 py-0.5 text-[11px] font-medium text-fg hover:bg-white/[0.12]">
              Open
            </button>
          </div>
        </div>
        {probe && (
          <p role="status" className={`mt-2 rounded-md border px-2.5 py-1.5 font-mono text-[12px] ${probe.ok ? "border-green/30 bg-green/[0.06] text-green" : "border-rose/30 bg-rose/[0.06] text-rose"}`}>
            {probe.ok ? `200 OK  ${probe.text}` : probe.text}
          </p>
        )}
        <div className="mt-3 rounded-lg border border-dashed border-line-strong p-3">
          <p className="eyebrow flex items-center gap-1.5">
            <Box className="h-3 w-3" aria-hidden /> Docker Engine (simulated)
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-fg-dim">Images</span>
            {docker.images.length ? (
              docker.images.map((image) => (
                <span key={image.tag} className="animate-pop inline-flex items-center gap-1.5 rounded border border-blue/30 bg-blue/[0.07] px-2 py-0.5 font-mono text-[11px] text-blue">
                  <Layers className="h-3 w-3" aria-hidden /> {image.tag}
                </span>
              ))
            ) : (
              <span className="font-mono text-[11px] text-fg-dim">none yet</span>
            )}
          </div>
          <div className="mt-3 grid gap-2.5 lg:grid-cols-2">
            {lanes.map((lane) => (
              <div key={lane.name} className={`rounded-lg border p-2.5 ${lane.name === "bridge" ? "border-line" : "border-cyan/30 bg-cyan/[0.03]"}`}>
                <p className="mb-2 flex items-center gap-1.5 font-mono text-[11px] text-fg-dim">
                  <Network className="h-3 w-3" aria-hidden />
                  {lane.name === "bridge" ? "bridge (default network, no name lookup)" : `${lane.name} (containers find each other by name)`}
                </p>
                {lane.containers.length ? (
                  <div className="grid gap-2">
                    {lane.containers.map((container) => (
                      <ContainerCard key={container.id} container={container} run={run} />
                    ))}
                  </div>
                ) : (
                  <p className="py-3 text-center text-[12px] text-fg-dim">No containers on this network</p>
                )}
              </div>
            ))}
          </div>
          {docker.volumes.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-fg-dim">Volumes</span>
              {docker.volumes.map((volume) => (
                <span key={volume} className="inline-flex items-center gap-1.5 rounded border border-violet/30 bg-violet/[0.07] px-2 py-0.5 font-mono text-[11px] text-violet">
                  <HardDrive className="h-3 w-3" aria-hidden /> {volume}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-xl border border-line bg-ink-900/60 p-3">
          <div role="tablist" aria-label="Docker actions" className="mb-3 flex gap-1">
            {tabs.map((item) => (
              <button
                key={item.id}
                role="tab"
                type="button"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-md px-2.5 py-1 text-[12px] ${tab === item.id ? "bg-white/[0.07] text-fg" : "text-fg-muted hover:text-fg"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {tab === "build" && (
            <div className="space-y-2.5">
              <label className="block text-[12px] text-fg-muted">
                Image tag
                <input value={tag} onChange={(event) => setTag(event.target.value)} placeholder="shop-api" className={`${FIELD_CLASS} mt-1`} />
              </label>
              <p className="rounded-md bg-ink-950 px-2.5 py-2 font-mono text-[11.5px] text-fg-muted">$ docker build -t {tag.trim() || "<tag>"} .</p>
              <button type="button" disabled={!tag.trim()} onClick={() => run(`docker build -t ${tag.trim()} .`)} className="h-9 rounded-md bg-white/[0.08] px-3 text-[12.5px] font-medium text-fg hover:bg-white/[0.13] disabled:opacity-40">
                Build image
              </button>
            </div>
          )}
          {tab === "run" && (
            <div className="space-y-2.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="block text-[12px] text-fg-muted">
                  Image
                  <select value={form.image} onChange={set("image")} className={`${FIELD_CLASS} mt-1`}>
                    <option value="">Choose an image</option>
                    {imageOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[12px] text-fg-muted">
                  Container name
                  <input value={form.name} onChange={set("name")} placeholder="web" className={`${FIELD_CLASS} mt-1`} />
                </label>
                <label className="block text-[12px] text-fg-muted">
                  Host port
                  <input value={form.hostPort} onChange={set("hostPort")} inputMode="numeric" placeholder="none" className={`${FIELD_CLASS} mt-1`} />
                </label>
                <label className="block text-[12px] text-fg-muted">
                  Container port
                  <input value={form.containerPort} onChange={set("containerPort")} inputMode="numeric" placeholder="none" className={`${FIELD_CLASS} mt-1`} />
                </label>
                <label className="block text-[12px] text-fg-muted">
                  Network
                  <select value={form.network} onChange={set("network")} className={`${FIELD_CLASS} mt-1`}>
                    <option value="">bridge (default)</option>
                    {docker.networks
                      .filter((n) => n !== "bridge")
                      .map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="block text-[12px] text-fg-muted">
                  Volume name
                  <input value={form.volume} onChange={set("volume")} placeholder="none" className={`${FIELD_CLASS} mt-1`} />
                </label>
              </div>
              <label className="block text-[12px] text-fg-muted">
                Mount path inside the container
                <input value={form.mount} onChange={set("mount")} placeholder="none" className={`${FIELD_CLASS} mt-1`} />
              </label>
              <label className="block text-[12px] text-fg-muted">
                Environment variables, one KEY=value per line
                <textarea value={form.env} onChange={set("env")} rows={2} spellCheck={false} className={`${FIELD_CLASS} mt-1 h-auto py-2`} />
              </label>
              <p className="break-all rounded-md bg-ink-950 px-2.5 py-2 font-mono text-[11.5px] text-fg-muted">$ {runCommand}</p>
              <button type="button" disabled={!form.image} onClick={() => run(runCommand)} className="h-9 rounded-md bg-white/[0.08] px-3 text-[12.5px] font-medium text-fg hover:bg-white/[0.13] disabled:opacity-40">
                Run container
              </button>
            </div>
          )}
          {tab === "network" && (
            <div className="space-y-2.5">
              <label className="block text-[12px] text-fg-muted">
                Network name
                <input value={networkName} onChange={(event) => setNetworkName(event.target.value)} placeholder="shopnet" className={`${FIELD_CLASS} mt-1`} />
              </label>
              <p className="rounded-md bg-ink-950 px-2.5 py-2 font-mono text-[11.5px] text-fg-muted">$ docker network create {networkName.trim() || "<name>"}</p>
              <button type="button" disabled={!networkName.trim()} onClick={() => run(`docker network create ${networkName.trim()}`)} className="h-9 rounded-md bg-white/[0.08] px-3 text-[12.5px] font-medium text-fg hover:bg-white/[0.13] disabled:opacity-40">
                Create network
              </button>
            </div>
          )}
        </div>
        <div className="space-y-3">
          <TerminalView state={state} lines={lines} run={run} heightClass="h-[220px]" label="Command log" suggestions={["docker ps -a", "docker images"]} />
          <GoalList checks={goals} />
        </div>
      </div>
    </div>
  );
}

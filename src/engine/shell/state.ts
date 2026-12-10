import type { ImageSpec, ShellEnvSpec } from "@/content/types";

export interface FsNode {
  type: "file" | "dir";
  content: string;
  mode: string;
}

export interface GitCommit {
  id: string;
  message: string;
  parents: string[];
  snapshot: Record<string, string>;
}

export interface GitState {
  root: string;
  branch: string;
  branches: Record<string, string | null>;
  commits: Record<string, GitCommit>;
  index: Record<string, string>;
  counter: number;
}

export interface DockerImage {
  tag: string;
  id: string;
  spec: ImageSpec;
}

export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  status: "running" | "exited";
  exitCode: number;
  ports: { host: number; container: number }[];
  env: Record<string, string>;
  networks: string[];
  volumes: { source: string; target: string }[];
  logs: string[];
}

export interface DockerState {
  registry: Record<string, ImageSpec>;
  builds: { context: string; spec: ImageSpec }[];
  images: DockerImage[];
  containers: DockerContainer[];
  networks: string[];
  volumes: string[];
  counter: number;
}

export interface NetState {
  dns: Record<string, string>;
  http: Record<string, { status: number; statusText: string; body: string }>;
  listening: { port: number; process: string; address: string }[];
}

export interface ShellState {
  user: string;
  host: string;
  home: string;
  cwd: string;
  fs: Record<string, FsNode>;
  git: GitState | null;
  docker: DockerState;
  net: NetState;
  history: string[];
  events: string[];
}

export interface ExecResult {
  state: ShellState;
  output: string[];
  explain: string | null;
  clear: boolean;
}

export const GENERIC_SPEC: ImageSpec = {
  port: null,
  requiredEnv: [],
  needsPeer: null,
  startLog: ["process started"],
  crashLog: [],
  response: "",
};

export function shortId(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0").slice(0, 7);
}

export function longId(short: string): string {
  let id = short;
  for (let round = 0; id.length < 64; round += 1) id += shortId(`${short}:${round}`);
  return id.slice(0, 64);
}

function ensureParents(fs: Record<string, FsNode>, path: string) {
  const parts = path.split("/").filter(Boolean);
  let current = "";
  for (let i = 0; i < parts.length - 1; i += 1) {
    current += `/${parts[i]}`;
    if (!fs[current]) fs[current] = { type: "dir", content: "", mode: "755" };
  }
}

export function createShellState(env: ShellEnvSpec): ShellState {
  const home = env.user === "root" ? "/root" : `/home/${env.user}`;
  const fs: Record<string, FsNode> = {
    "/": { type: "dir", content: "", mode: "755" },
  };
  const seeds = [{ path: home, type: "dir" as const }, ...env.fs];
  for (const seed of seeds) {
    ensureParents(fs, seed.path);
    fs[seed.path] = {
      type: seed.type,
      content: seed.content ?? "",
      mode: seed.mode ?? (seed.type === "dir" ? "755" : "644"),
    };
  }
  ensureParents(fs, `${env.cwd}/x`);
  const seed = env.docker;
  const registry = seed?.registry ?? {};
  const docker: DockerState = {
    registry,
    builds: seed?.builds ?? [],
    images: (seed?.images ?? []).map((tag) => ({
      tag,
      id: shortId(`image:${tag}`),
      spec: registry[tag] ?? GENERIC_SPEC,
    })),
    containers: (seed?.containers ?? []).map((c) => ({
      id: shortId(`container:${c.name}`),
      name: c.name,
      image: c.image,
      status: c.status,
      exitCode: c.status === "running" ? 0 : 1,
      ports: c.ports,
      env: c.env,
      networks: c.networks,
      volumes: c.volumes,
      logs: c.logs,
    })),
    networks: ["bridge", ...(seed?.networks ?? [])],
    volumes: seed?.volumes ?? [],
    counter: 0,
  };
  return {
    user: env.user,
    host: env.host,
    home,
    cwd: env.cwd,
    fs,
    git: null,
    docker,
    net: {
      dns: env.net?.dns ?? {},
      http: env.net?.http ?? {},
      listening: env.net?.listening ?? [],
    },
    history: [],
    events: [],
  };
}

export function resolvePath(state: ShellState, input: string): string {
  let raw = input;
  if (raw === "~" || raw.startsWith("~/")) raw = state.home + raw.slice(1);
  if (!raw.startsWith("/")) raw = `${state.cwd}/${raw}`;
  const out: string[] = [];
  for (const part of raw.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return `/${out.join("/")}`;
}

export function parentOf(path: string): string {
  const index = path.lastIndexOf("/");
  return index <= 0 ? "/" : path.slice(0, index);
}

export function baseName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function childrenOf(state: ShellState, dir: string): string[] {
  const prefix = dir === "/" ? "/" : `${dir}/`;
  return Object.keys(state.fs)
    .filter((p) => p !== dir && p.startsWith(prefix) && !p.slice(prefix.length).includes("/"))
    .sort();
}

export function filesUnder(state: ShellState, dir: string): string[] {
  const prefix = dir === "/" ? "/" : `${dir}/`;
  return Object.keys(state.fs)
    .filter((p) => p.startsWith(prefix) && state.fs[p].type === "file")
    .sort();
}

export function displayPath(state: ShellState, path: string): string {
  if (path === state.home) return "~";
  if (path.startsWith(`${state.home}/`)) return `~${path.slice(state.home.length)}`;
  return path;
}

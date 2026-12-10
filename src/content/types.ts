export type UniverseStatus = "open" | "preview";
export type PublicationStatus = "draft" | "published";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type TerritoryStatus = "open" | "charted";

export interface MapPoint {
  x: number;
  y: number;
}

export interface Territory {
  id: string;
  name: string;
  description: string;
  status: TerritoryStatus;
  topics: string[];
}

export interface Universe {
  id: string;
  name: string;
  tagline: string;
  description: string;
  status: UniverseStatus;
  accent: string;
  icon: string;
  desktop: MapPoint;
  mobile: MapPoint;
  links: string[];
  territories: Territory[];
  version: number;
  publication: PublicationStatus;
}

export interface Skill {
  id: string;
  universeId: string;
  territoryId: string;
  name: string;
  summary: string;
  prerequisites: string[];
  related: string[];
}

export interface FsSeed {
  path: string;
  type: "file" | "dir";
  content?: string;
  mode?: string;
}

export interface ImageSpec {
  port: number | null;
  requiredEnv: string[];
  needsPeer: string | null;
  startLog: string[];
  crashLog: string[];
  response: string;
}

export interface ContainerSeed {
  name: string;
  image: string;
  status: "running" | "exited";
  ports: { host: number; container: number }[];
  env: Record<string, string>;
  networks: string[];
  volumes: { source: string; target: string }[];
  logs: string[];
}

export interface DockerSeed {
  registry: Record<string, ImageSpec>;
  builds: { context: string; spec: ImageSpec }[];
  images: string[];
  containers: ContainerSeed[];
  networks: string[];
  volumes: string[];
}

export interface NetSeed {
  dns: Record<string, string>;
  http: Record<string, { status: number; statusText: string; body: string }>;
  listening: { port: number; process: string; address: string }[];
}

export interface ShellEnvSpec {
  user: string;
  host: string;
  cwd: string;
  fs: FsSeed[];
  docker?: DockerSeed;
  net?: NetSeed;
  setup?: string[];
}

export type StateCheck =
  | { kind: "cwd"; label: string; path: string }
  | { kind: "fs.exists"; label: string; path: string; type?: "file" | "dir" }
  | { kind: "fs.absent"; label: string; path: string }
  | { kind: "fs.contains"; label: string; path: string; text: string }
  | { kind: "fs.executable"; label: string; path: string }
  | { kind: "event"; label: string; name: string }
  | { kind: "git.repo"; label: string }
  | { kind: "git.commits"; label: string; min: number; branch?: string }
  | { kind: "git.branch"; label: string; name: string }
  | { kind: "git.current"; label: string; name: string }
  | { kind: "git.clean"; label: string }
  | { kind: "git.tracked"; label: string; path: string }
  | { kind: "git.untracked"; label: string; path: string }
  | { kind: "git.merged"; label: string; branch: string; into: string }
  | { kind: "docker.image"; label: string; tag: string }
  | { kind: "docker.network"; label: string; name: string }
  | {
      kind: "docker.container";
      label: string;
      name?: string;
      image?: string;
      status?: "running" | "exited";
      hostPort?: number;
      containerPort?: number;
      network?: string;
      volumeTarget?: string;
      envKey?: string;
    }
  | { kind: "docker.reachable"; label: string; port: number };

export interface TerminalActivity {
  type: "terminal";
  env: ShellEnvSpec;
  checks: StateCheck[];
  suggestions: string[];
}

export interface DockerLabActivity {
  type: "docker-lab";
  env: ShellEnvSpec;
  checks: StateCheck[];
  probePort: number;
}

export interface OrderingActivity {
  type: "ordering";
  prompt: string;
  items: { id: string; label: string; detail: string }[];
  solution: string[];
}

export interface MatchingActivity {
  type: "matching";
  prompt: string;
  pairs: { id: string; left: string; right: string; explain: string }[];
}

export interface FileSpec {
  path: string;
  language: "dockerfile" | "yaml" | "nginx" | "shell" | "json" | "text";
  content: string;
  editable: boolean;
}

export interface FileRule {
  id: string;
  file: string;
  label: string;
  mustMatch?: string;
  mustNotMatch?: string;
  syntax?: "nginx";
  failLog: string[];
}

export interface FilesActivity {
  type: "files";
  mode: "code" | "debug";
  symptom: string;
  files: FileSpec[];
  logs: { name: string; lines: string[] }[];
  rules: FileRule[];
  successLog: string[];
  successSummary?: string;
}

export interface NetworkKnob {
  id: "dnsRecord" | "firewall" | "healthyTargets" | "proxyUpstream" | "dbHost";
  label: string;
  stage: NetworkStage;
  options: { value: string; label: string }[];
}

export type NetworkStage =
  | "browser"
  | "dns"
  | "firewall"
  | "loadbalancer"
  | "proxy"
  | "app"
  | "database";

export interface NetworkActivity {
  type: "network";
  domain: string;
  truth: { lbIp: string; appPort: string; dbHost: string };
  knobs: NetworkKnob[];
  initial: Record<string, string>;
}

export interface ArchNode {
  id: string;
  label: string;
  role: string;
  x: number;
  y: number;
}

export interface ArchRule {
  from: string;
  to: string;
  why: string;
}

export interface ArchitectureActivity {
  type: "architecture";
  prompt: string;
  nodes: ArchNode[];
  required: ArchRule[];
  forbidden: ArchRule[];
}

export type Activity =
  | TerminalActivity
  | DockerLabActivity
  | OrderingActivity
  | MatchingActivity
  | FilesActivity
  | NetworkActivity
  | ArchitectureActivity;

export type ActivityType = Activity["type"];

export type Submission =
  | { type: "terminal"; commands: string[] }
  | { type: "docker-lab"; commands: string[] }
  | { type: "ordering"; order: string[] }
  | { type: "matching"; matches: Record<string, string> }
  | { type: "files"; files: Record<string, string> }
  | { type: "network"; config: Record<string, string> }
  | { type: "architecture"; edges: [string, string][] };

export interface MissionStep {
  id: string;
  title: string;
  kind: "discover" | "practice" | "challenge";
  concept: string[];
  instruction: string;
  activity: Activity;
  hints: string[];
  solution: { explanation: string; submission: Submission };
  xp: number;
  skills: string[];
}

export interface Mission {
  id: string;
  universeId: string;
  territoryId: string;
  title: string;
  kind: "mission" | "boss";
  story: string;
  objectives: string[];
  difficulty: Difficulty;
  estimatedMinutes: number;
  prerequisites: string[];
  steps: MissionStep[];
  completionXp: number;
  version: number;
  publication: PublicationStatus;
}

export interface JourneyStage {
  title: string;
  detail: string;
  universeId: string;
  missionIds: string[];
}

export interface Journey {
  id: string;
  title: string;
  summary: string;
  stages: JourneyStage[];
}

export interface Project {
  id: string;
  title: string;
  summary: string;
  outcome: string;
  stages: JourneyStage[];
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
}

export interface CheckResult {
  label: string;
  passed: boolean;
  detail?: string;
}

export interface ValidationResult {
  passed: boolean;
  summary: string;
  checks: CheckResult[];
  output: string[];
}

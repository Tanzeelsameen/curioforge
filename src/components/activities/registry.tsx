import { Boxes, Bug, FileCode2, ListOrdered, type LucideIcon, Route, Shapes, SquareTerminal, Waypoints } from "lucide-react";
import type { ComponentType } from "react";
import type { Activity, ActivityType, Submission } from "@/content/types";
import { ArchitectureActivity } from "./ArchitectureActivity";
import { DockerLabActivity } from "./DockerLabActivity";
import { FilesActivity } from "./FilesActivity";
import { NetworkActivity } from "./NetworkActivity";
import { MatchingActivity, OrderingActivity } from "./PuzzleActivities";
import type { ActivityProps } from "./shared";
import { TerminalActivity } from "./TerminalActivity";

export interface ActivityDefinition {
  label: string;
  icon: LucideIcon;
  action: string;
  simulated: boolean;
  component: ComponentType<ActivityProps<never>>;
}

export const ACTIVITY_REGISTRY: Record<ActivityType, ActivityDefinition> = {
  terminal: { label: "Terminal", icon: SquareTerminal, action: "Check goals", simulated: true, component: TerminalActivity },
  "docker-lab": { label: "Docker lab", icon: Boxes, action: "Check goals", simulated: true, component: DockerLabActivity },
  ordering: { label: "Sequence puzzle", icon: ListOrdered, action: "Check order", simulated: false, component: OrderingActivity },
  matching: { label: "Matching puzzle", icon: Shapes, action: "Check pairs", simulated: false, component: MatchingActivity },
  files: { label: "Code playground", icon: FileCode2, action: "Check file", simulated: true, component: FilesActivity },
  network: { label: "Network simulation", icon: Route, action: "Send request", simulated: true, component: NetworkActivity },
  architecture: { label: "Architecture builder", icon: Waypoints, action: "Check design", simulated: false, component: ArchitectureActivity },
};

export function describeActivity(activity: Activity): ActivityDefinition {
  const base = ACTIVITY_REGISTRY[activity.type];
  if (activity.type === "files" && activity.mode === "debug") return { ...base, label: "Debugging", icon: Bug, action: "Apply and restart" };
  return base;
}

export function defaultSubmission(activity: Activity): Submission {
  switch (activity.type) {
    case "terminal":
      return { type: "terminal", commands: [] };
    case "docker-lab":
      return { type: "docker-lab", commands: [] };
    case "ordering":
      return { type: "ordering", order: activity.items.map((item) => item.id) };
    case "matching":
      return { type: "matching", matches: {} };
    case "files":
      return { type: "files", files: {} };
    case "network":
      return { type: "network", config: activity.initial };
    case "architecture":
      return { type: "architecture", edges: [] };
  }
}

export function ActivityRenderer({ activity, onChange, result }: ActivityProps) {
  const Component = ACTIVITY_REGISTRY[activity.type].component as ComponentType<ActivityProps>;
  return <Component activity={activity} onChange={onChange} result={result} />;
}

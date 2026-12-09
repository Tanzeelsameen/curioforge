import { BOSS_MISSIONS } from "./missions/boss";
import { DOCKER_MISSIONS } from "./missions/docker";
import { GIT_MISSIONS } from "./missions/git";
import { LINUX_MISSIONS } from "./missions/linux";
import { NETWORK_MISSIONS } from "./missions/network";
import { SKILLS } from "./skills";
import type { Achievement, Journey, Mission, Project, Skill, Universe } from "./types";
import { UNIVERSES } from "./universes";

export { SKILLS, UNIVERSES };

export const ALL_MISSIONS: Mission[] = [...LINUX_MISSIONS, ...NETWORK_MISSIONS, ...GIT_MISSIONS, ...DOCKER_MISSIONS, ...BOSS_MISSIONS];

export const MISSIONS: Mission[] = ALL_MISSIONS.filter((mission) => mission.publication === "published");

export const JOURNEYS: Journey[] = [
  {
    id: "production-engineer",
    title: "Become a Production Engineer",
    summary: "Ten stages across four worlds, from your first shell to resolving a live incident.",
    stages: [
      { title: "Learn Linux", detail: "Navigate a server, manage files and permissions.", universeId: "devops", missionIds: ["linux-first-shift", "linux-deploy-script"] },
      { title: "Understand networking", detail: "Follow a request end to end and debug a proxy.", universeId: "devops", missionIds: ["net-request-journey", "net-502"] },
      { title: "Use Git", detail: "Commit, branch and merge with confidence.", universeId: "devops", missionIds: ["git-save-point", "git-feature-branch"] },
      { title: "Build a full-stack application", detail: "A frontend, an API and a database working together.", universeId: "fullstack", missionIds: [] },
      { title: "Containerize it with Docker", detail: "Images, containers, networks and volumes.", universeId: "devops", missionIds: ["docker-first-container", "docker-crash-loop", "docker-data-survives"] },
      { title: "Deploy it using Kubernetes", detail: "Let a cluster schedule, scale and heal it.", universeId: "devops", missionIds: [] },
      { title: "Provision infrastructure with Terraform", detail: "Describe servers and networks as code.", universeId: "cloud", missionIds: [] },
      { title: "Automate deployment through CI/CD", detail: "Every merge builds, tests and ships.", universeId: "devops", missionIds: [] },
      { title: "Configure observability", detail: "Metrics, dashboards and alerts.", universeId: "devops", missionIds: [] },
      { title: "Troubleshoot a production incident", detail: "Triage, fix, recover and verify under pressure.", universeId: "devops", missionIds: ["boss-production-down"] },
    ],
  },
];

export const PROJECTS: Project[] = [
  {
    id: "ai-powered-app",
    title: "Build and Deploy an AI-Powered Application",
    summary: "A support assistant that answers from your own documentation, built as a real product and run like one.",
    outcome: "A deployed application with a web interface, an API, a database, retrieval over your documents, containers, a pipeline and monitoring.",
    stages: [
      { title: "Frontend with React and Next.js", detail: "A chat interface that streams answers.", universeId: "fullstack", missionIds: [] },
      { title: "Backend API with Node.js", detail: "REST endpoints for conversations and documents.", universeId: "fullstack", missionIds: [] },
      { title: "Data in PostgreSQL", detail: "Users, conversations and document chunks.", universeId: "data", missionIds: [] },
      { title: "AI with an LLM API and retrieval", detail: "Embed documents, retrieve the relevant ones, ground the answer.", universeId: "ai", missionIds: [] },
      { title: "Version control", detail: "Every change on a branch, merged through review.", universeId: "devops", missionIds: ["git-save-point", "git-feature-branch"] },
      { title: "Containerize with Docker", detail: "One image per service, a network between them, a volume for data.", universeId: "devops", missionIds: ["docker-first-container", "docker-crash-loop", "docker-data-survives"] },
      { title: "Networking and the public path", detail: "DNS, TLS termination and a reverse proxy in front of the API.", universeId: "devops", missionIds: ["net-request-journey", "net-502"] },
      { title: "Cloud infrastructure", detail: "A private network, a managed database and a load balancer.", universeId: "cloud", missionIds: [] },
      { title: "CI/CD", detail: "Build, test and deploy on every merge.", universeId: "devops", missionIds: [] },
      { title: "Operate it", detail: "Handle the first incident without losing data.", universeId: "devops", missionIds: ["boss-production-down"] },
    ],
  },
];

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-contact", name: "First Contact", description: "Complete your first mission." },
  { id: "own-two-hands", name: "Own Two Hands", description: "Complete a mission without revealing a single solution." },
  { id: "no-map-needed", name: "No Map Needed", description: "Complete a mission without using any hint." },
  { id: "root-cause", name: "Root Cause", description: "Fix a broken system in a debugging challenge." },
  { id: "linux-land", name: "At Home in the Shell", description: "Complete every mission in Linux Land." },
  { id: "network-nexus", name: "Packet Tracer", description: "Complete every mission in Network Nexus." },
  { id: "git-grove", name: "Time Traveller", description: "Complete every mission in Git Grove." },
  { id: "container-city", name: "Harbour Master", description: "Complete every mission in Container City." },
  { id: "boss-production-down", name: "Incident Commander", description: "Bring production back in the Launch Bay." },
  { id: "three-days", name: "Returning Explorer", description: "Learn on three different days." },
];

const universeById = new Map(UNIVERSES.map((u) => [u.id, u]));
const missionById = new Map(ALL_MISSIONS.map((m) => [m.id, m]));
const skillById = new Map(SKILLS.map((s) => [s.id, s]));

export function getUniverse(id: string): Universe | undefined {
  return universeById.get(id);
}

export function getMission(id: string): Mission | undefined {
  return missionById.get(id);
}

export function getSkill(id: string): Skill | undefined {
  return skillById.get(id);
}

export function missionsIn(universeId: string, territoryId?: string): Mission[] {
  return MISSIONS.filter((m) => m.universeId === universeId && (!territoryId || m.territoryId === territoryId));
}

export function missionSkills(mission: Mission): string[] {
  return [...new Set(mission.steps.flatMap((step) => step.skills))];
}

export function missionTotalXp(mission: Mission): number {
  return mission.completionXp + mission.steps.reduce((sum, step) => sum + step.xp, 0);
}

export function missionsTeaching(skillId: string): Mission[] {
  return MISSIONS.filter((mission) => missionSkills(mission).includes(skillId));
}

import { NextResponse } from "next/server";
import { getMission } from "@/content";
import type { Submission } from "@/content/types";
import { validateSubmission } from "@/engine/validate";

const TYPES = new Set(["terminal", "docker-lab", "ordering", "matching", "files", "network", "architecture"]);
const MAX_BODY = 200_000;

function isSubmission(value: unknown): value is Submission {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.type !== "string" || !TYPES.has(candidate.type)) return false;
  switch (candidate.type) {
    case "terminal":
    case "docker-lab":
      return Array.isArray(candidate.commands) && candidate.commands.length <= 400 && candidate.commands.every((c) => typeof c === "string" && c.length <= 500);
    case "ordering":
      return Array.isArray(candidate.order) && candidate.order.every((id) => typeof id === "string");
    case "architecture":
      return Array.isArray(candidate.edges) && candidate.edges.length <= 100 && candidate.edges.every((e) => Array.isArray(e) && e.length === 2 && e.every((id) => typeof id === "string"));
    default: {
      const key = candidate.type === "matching" ? "matches" : candidate.type === "files" ? "files" : "config";
      const record = candidate[key];
      return typeof record === "object" && record !== null && !Array.isArray(record) && Object.values(record).every((v) => typeof v === "string");
    }
  }
}

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return NextResponse.json({ error: "Submission too large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { missionId, stepId, submission } = (body ?? {}) as Record<string, unknown>;
  if (typeof missionId !== "string" || typeof stepId !== "string" || !isSubmission(submission)) {
    return NextResponse.json({ error: "Malformed request" }, { status: 400 });
  }
  const step = getMission(missionId)?.steps.find((s) => s.id === stepId);
  if (!step) return NextResponse.json({ error: "Unknown mission step" }, { status: 404 });
  return NextResponse.json(validateSubmission(step.activity, submission));
}

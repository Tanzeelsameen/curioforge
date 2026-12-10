import type {
  Activity,
  ArchitectureActivity,
  NetworkActivity,
  CheckResult,
  FilesActivity,
  StateCheck,
  Submission,
  ValidationResult,
} from "@/content/types";
import { traceRequest } from "./network";
import { type NginxSyntaxError, nginxSyntaxError } from "./nginx";
import { probeLocalPort } from "./shell/docker";
import { initShell, replay } from "./shell/exec";
import { ancestors, commitCount, headSnapshot, isClean } from "./shell/git";
import type { ShellState } from "./shell/state";

export function runCheck(state: ShellState, check: StateCheck): boolean {
  switch (check.kind) {
    case "cwd":
      return state.cwd === check.path;
    case "fs.exists":
      return Boolean(state.fs[check.path]) && (!check.type || state.fs[check.path].type === check.type);
    case "fs.absent":
      return !state.fs[check.path];
    case "fs.contains":
      return state.fs[check.path]?.type === "file" && state.fs[check.path].content.includes(check.text);
    case "fs.executable":
      return state.fs[check.path]?.type === "file" && (Number(state.fs[check.path].mode[0]) & 1) === 1;
    case "event":
      return state.events.includes(check.name);
    case "git.repo":
      return state.git !== null;
    case "git.commits":
      return state.git !== null && commitCount(state.git, check.branch ?? state.git.branch) >= check.min;
    case "git.branch":
      return state.git !== null && check.name in state.git.branches;
    case "git.current":
      return state.git?.branch === check.name;
    case "git.clean":
      return isClean(state);
    case "git.tracked":
      return state.git !== null && check.path in headSnapshot(state.git);
    case "git.untracked":
      return state.git !== null && !Object.keys(headSnapshot(state.git)).some((key) => key === check.path || key.startsWith(`${check.path}/`));
    case "git.merged": {
      const git = state.git;
      if (!git) return false;
      const source = git.branches[check.branch];
      const target = git.branches[check.into];
      return Boolean(source && target) && ancestors(git, target ?? null).has(source as string);
    }
    case "docker.image":
      return state.docker.images.some((image) => image.tag === check.tag || image.tag === `${check.tag}:latest`);
    case "docker.network":
      return state.docker.networks.includes(check.name);
    case "docker.container":
      return state.docker.containers.some(
        (c) =>
          (!check.name || c.name === check.name) &&
          (!check.image || c.image === check.image || c.image === `${check.image}:latest`) &&
          (!check.status || c.status === check.status) &&
          (!check.hostPort || c.ports.some((p) => p.host === check.hostPort)) &&
          (!check.containerPort || c.ports.some((p) => p.container === check.containerPort)) &&
          (!check.network || c.networks.includes(check.network)) &&
          (!check.volumeTarget || c.volumes.some((v) => v.target === check.volumeTarget)) &&
          (!check.envKey || Boolean(c.env[check.envKey])),
      );
    case "docker.reachable":
      return probeLocalPort(state, check.port).ok;
  }
}

export function runChecks(state: ShellState, checks: StateCheck[]): CheckResult[] {
  return checks.map((check) => ({ label: check.label, passed: runCheck(state, check) }));
}

function summarize(checks: CheckResult[], success: string): ValidationResult {
  const passed = checks.every((check) => check.passed);
  const done = checks.filter((check) => check.passed).length;
  return {
    passed,
    checks,
    output: [],
    summary: passed ? success : `${done} of ${checks.length} goals met. Keep going.`,
  };
}

function nginxTestFailure(file: string, error: NginxSyntaxError): string[] {
  return ["$ nginx -t", `nginx: [emerg] ${error.message} in ${file}:${error.line}`, "nginx: configuration file test failed"];
}

export function evaluateFiles(activity: FilesActivity, files: Record<string, string>): ValidationResult {
  const debug = activity.mode === "debug";
  const results = activity.rules.map((rule) => {
    const content = files[rule.file] ?? activity.files.find((f) => f.path === rule.file)?.content ?? "";
    const matchOk = !rule.mustMatch || new RegExp(rule.mustMatch, "im").test(content);
    const absentOk = !rule.mustNotMatch || !new RegExp(rule.mustNotMatch, "im").test(content);
    const syntaxError = rule.syntax === "nginx" ? nginxSyntaxError(content) : null;
    return { rule, syntaxError, passed: matchOk && absentOk && !syntaxError };
  });
  const firstFail = results.find((r) => !r.passed);
  const checks: CheckResult[] = debug
    ? [
        ...results.filter((r) => r.passed).map((r) => ({ label: r.rule.label, passed: true })),
        ...(firstFail ? [{ label: "The system is still unhealthy. Read the new output for the next clue.", passed: false }] : []),
      ]
    : results.map((r) => ({ label: r.rule.label, passed: r.passed }));
  return {
    passed: !firstFail,
    checks,
    output: firstFail ? (firstFail.syntaxError ? nginxTestFailure(firstFail.rule.file, firstFail.syntaxError) : firstFail.rule.failLog) : activity.successLog,
    summary: firstFail
      ? debug
        ? "Not fixed yet."
        : "Some requirements are not met yet."
      : (activity.successSummary ?? (debug ? "Fixed. The system is healthy." : "Every requirement is met.")),
  };
}

export function evaluateArchitecture(activity: ArchitectureActivity, edges: [string, string][]): ValidationResult {
  const has = (from: string, to: string) => edges.some(([a, b]) => a === from && b === to);
  const label = (id: string) => activity.nodes.find((n) => n.id === id)?.label ?? id;
  const checks: CheckResult[] = [];
  for (const [from, to] of edges) {
    const forbidden = activity.forbidden.find((rule) => rule.from === from && rule.to === to);
    const required = activity.required.some((rule) => rule.from === from && rule.to === to);
    if (forbidden) checks.push({ label: `${label(from)} -> ${label(to)}`, passed: false, detail: forbidden.why });
    else if (required) {
      const rule = activity.required.find((r) => r.from === from && r.to === to);
      checks.push({ label: `${label(from)} -> ${label(to)}`, passed: true, detail: rule?.why });
    } else {
      const reversed = activity.required.some((rule) => rule.from === to && rule.to === from);
      checks.push({
        label: `${label(from)} -> ${label(to)}`,
        passed: false,
        detail: reversed ? "The direction is reversed. Draw the arrow from the component that starts the conversation." : "This connection is not needed. Each component should only talk to the next layer it depends on.",
      });
    }
  }
  const missing = activity.required.filter((rule) => !has(rule.from, rule.to)).length;
  if (missing) checks.push({ label: `${missing} required connection${missing === 1 ? " is" : "s are"} still missing`, passed: false });
  return summarize(checks, "The architecture holds together. Every component talks only to what it needs.");
}

export function effectiveConfig(activity: NetworkActivity, submitted: Record<string, string>): Record<string, string> {
  const config = { ...activity.initial };
  for (const knob of activity.knobs) {
    const value = submitted[knob.id];
    if (knob.options.some((option) => option.value === value)) config[knob.id] = value;
  }
  return config;
}

export function validateSubmission(activity: Activity, submission: Submission): ValidationResult {
  if (activity.type !== submission.type) {
    return { passed: false, summary: "This answer does not belong to this activity.", checks: [], output: [] };
  }
  switch (activity.type) {
    case "terminal":
    case "docker-lab": {
      const commands = (submission as { commands: string[] }).commands;
      const state = replay(initShell(activity.env), commands);
      return summarize(runChecks(state, activity.checks), "All goals met.");
    }
    case "ordering": {
      const order = (submission as { order: string[] }).order;
      const checks = activity.solution.map((id, index) => ({
        label: `Position ${index + 1}`,
        passed: order[index] === id,
      }));
      const right = checks.filter((c) => c.passed).length;
      return { ...summarize(checks, "Every step is in the right place."), summary: right === checks.length ? "Every step is in the right place." : `${right} of ${checks.length} positions are correct.` };
    }
    case "matching": {
      const matches = (submission as { matches: Record<string, string> }).matches;
      const checks = activity.pairs.map((pair) => ({
        label: pair.left,
        passed: matches[pair.id] === pair.id,
        detail: matches[pair.id] === pair.id ? pair.explain : undefined,
      }));
      return summarize(checks, "Every pair matches.");
    }
    case "files":
      return evaluateFiles(activity, (submission as { files: Record<string, string> }).files);
    case "network": {
      const trace = traceRequest(activity, effectiveConfig(activity, (submission as { config: Record<string, string> }).config));
      const checks = trace.hops.map((hop) => ({ label: hop.title, passed: hop.ok, detail: hop.detail }));
      return {
        passed: trace.ok,
        checks,
        output: [],
        summary: trace.ok ? "200 OK. The request made the full round trip." : `The request stops with ${trace.status || trace.statusText}.`,
      };
    }
    case "architecture":
      return evaluateArchitecture(activity, (submission as { edges: [string, string][] }).edges);
  }
}

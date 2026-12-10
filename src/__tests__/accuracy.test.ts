import { describe, expect, it } from "vitest";
import { MISSIONS } from "@/content";
import type { FilesActivity } from "@/content/types";
import { nginxSyntaxError } from "@/engine/nginx";
import { exec, initShell } from "@/engine/shell/exec";
import type { ShellState } from "@/engine/shell/state";
import { evaluateFiles } from "@/engine/validate";

function session() {
  let state: ShellState = initShell({ user: "dev", host: "box", cwd: "/home/dev", fs: [] });
  return (line: string) => {
    const result = exec(state, line);
    state = result.state;
    return result.output;
  };
}

function filesActivity(missionId: string, stepId: string): FilesActivity {
  const step = MISSIONS.find((m) => m.id === missionId)?.steps.find((s) => s.id === stepId);
  if (step?.activity.type !== "files") throw new Error(`${missionId}/${stepId} is not a files activity`);
  return step.activity;
}

const VALID = `server {
    listen 80;
    location / {
        proxy_pass http://127.0.0.1:3000;
    }
}
`;

describe("git log after a merge", () => {
  it("lists the commits brought in by the merged branch", () => {
    const run = session();
    run("git init");
    run("echo a > a.txt");
    run("git add .");
    run('git commit -m "first"');
    run("git checkout -b feature");
    run("echo b > b.txt");
    run("git add .");
    run('git commit -m "on feature"');
    run("git checkout main");
    run("echo c > c.txt");
    run("git add .");
    run('git commit -m "on main"');
    run("git merge feature");
    const log = run("git log --oneline").map((line) => line.slice(8));
    expect(log).toEqual(["Merge branch 'feature' into main", "on main", "on feature", "first"]);
  });
});

describe("docker ids", () => {
  it("prints a 64 character id that starts with the short id", () => {
    const run = session();
    const [network] = run("docker network create shopnet");
    expect(network).toMatch(/^[0-9a-f]{64}$/);
    expect(network.slice(0, 7)).not.toBe(network.slice(7, 14));
  });
});

describe("nginx syntax check", () => {
  it("accepts a valid config", () => {
    expect(nginxSyntaxError(VALID)).toBeNull();
  });

  it("rejects structural damage", () => {
    expect(nginxSyntaxError(VALID.replace("3000;", "3000"))?.message).toContain("not terminated");
    expect(nginxSyntaxError(VALID.slice(0, -2))?.message).toContain("unexpected end of file");
    expect(nginxSyntaxError(`${VALID}}`)?.message).toContain('unexpected "}"');
    expect(nginxSyntaxError(VALID.replace("location / {", `location / {\n${VALID}`))?.message).toContain('"server" directive is not allowed here');
    expect(nginxSyntaxError(VALID.replace("proxy_pass", "proxy_pass http://a:1;\n proxy_pass"))?.message).toContain("duplicate");
    expect(nginxSyntaxError("proxy_pass http://a:1;")?.message).toContain("not allowed here");
  });

  it("fails the 502 mission when the right line sits in a broken file", () => {
    const activity = filesActivity("net-502", "fix-proxy");
    const file = activity.files[0];
    const fixed = file.content.replace("8080", "3000");
    expect(evaluateFiles(activity, { [file.path]: fixed }).passed).toBe(true);
    const garbled = fixed.replace("location / {", `location / {\n${fixed}`);
    const result = evaluateFiles(activity, { [file.path]: garbled });
    expect(result.passed).toBe(false);
    expect(result.output.join("\n")).toContain("[emerg]");
  });
});

describe("boss root cause step", () => {
  it("does not call the system healthy while the container is stale", () => {
    const activity = filesActivity("boss-production-down", "root-cause");
    const files = Object.fromEntries(activity.files.map((f) => [f.path, f.content.replace("DB_URL", "DATABASE_URL").replace("8080", "3000")]));
    const result = evaluateFiles(activity, files);
    expect(result.passed).toBe(true);
    expect(result.summary).not.toContain("healthy");
  });
});

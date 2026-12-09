import { describe, expect, it } from "vitest";
import { exec, initShell } from "@/engine/shell/exec";
import type { ShellState } from "@/engine/shell/state";

function session(fs: { path: string; type: "file" | "dir"; content?: string; mode?: string }[] = []) {
  let state: ShellState = initShell({ user: "dev", host: "box", cwd: "/home/dev", fs });
  return {
    run(line: string) {
      const result = exec(state, line);
      state = result.state;
      return result;
    },
    get state() {
      return state;
    },
  };
}

describe("shell simulator", () => {
  it("navigates and reads files", () => {
    const s = session([{ path: "/home/dev/a.txt", type: "file", content: "one\ntwo\n" }]);
    expect(s.run("pwd").output).toEqual(["/home/dev"]);
    expect(s.run("cat a.txt").output).toEqual(["one", "two"]);
    expect(s.run("cd /nope").explain).toBeTruthy();
    s.run("cd ..");
    expect(s.state.cwd).toBe("/home");
  });

  it("supports pipes, redirects and chains", () => {
    const s = session([{ path: "/home/dev/log", type: "file", content: "INFO a\nERROR b\nERROR c\n" }]);
    expect(s.run("cat log | grep ERROR | wc -l").output).toEqual(["2"]);
    s.run("grep ERROR log > out.txt && echo done >> out.txt");
    expect(s.state.fs["/home/dev/out.txt"].content).toBe("ERROR b\nERROR c\ndone\n");
    expect(s.run("cat missing && echo never").output.join(" ")).not.toContain("never");
  });

  it("enforces the execute permission", () => {
    const s = session([{ path: "/home/dev/run.sh", type: "file", content: "echo hi\n", mode: "644" }]);
    expect(s.run("./run.sh").output[0]).toContain("Permission denied");
    s.run("chmod +x run.sh");
    expect(s.run("ls -l").output[0]).toContain("-rwxr-xr-x");
    expect(s.run("./run.sh").output).toEqual(["hi"]);
  });

  it("tracks git history across branches and merges", () => {
    const s = session([{ path: "/home/dev/a.txt", type: "file", content: "a\n" }]);
    expect(s.run("git status").output[0]).toContain("not a git repository");
    s.run("git init");
    s.run("git add .");
    s.run('git commit -m "first"');
    s.run("git checkout -b feature");
    s.run("echo b > b.txt");
    s.run("git add b.txt");
    s.run('git commit -m "second"');
    s.run("git checkout main");
    expect(s.state.fs["/home/dev/b.txt"]).toBeUndefined();
    expect(s.run("git merge feature").output).toContain("Fast-forward");
    expect(s.state.fs["/home/dev/b.txt"].content).toBe("b\n");
    expect(s.run("git log --oneline").output).toHaveLength(2);
  });

  it("honours .gitignore", () => {
    const s = session([{ path: "/home/dev/.env", type: "file", content: "SECRET=1\n" }]);
    s.run("git init");
    s.run("echo .env > .gitignore");
    s.run("git add .");
    s.run('git commit -m "init"');
    expect(Object.keys(s.state.git?.commits ?? {})).toHaveLength(1);
    expect(Object.values(s.state.git?.commits ?? {})[0].snapshot[".env"]).toBeUndefined();
  });

  it("models docker ports, names and crashes", () => {
    let state = initShell({
      user: "dev",
      host: "box",
      cwd: "/home/dev",
      fs: [],
      docker: {
        registry: {
          web: { port: 3000, requiredEnv: [], needsPeer: null, startLog: ["up"], crashLog: [], response: "ok" },
          api: { port: 3000, requiredEnv: ["TOKEN"], needsPeer: null, startLog: ["up"], crashLog: ["boot"], response: "ok" },
        },
        builds: [],
        images: [],
        containers: [],
        networks: [],
        volumes: [],
      },
    });
    const run = (line: string) => {
      const result = exec(state, line);
      state = result.state;
      return result;
    };
    run("docker run -d --name a web");
    expect(run("curl localhost:8080").output[0]).toContain("Connection refused");
    expect(run("docker run -d --name a web").output[0]).toContain("already in use");
    run("docker rm -f a");
    run("docker run -d --name a -p 8080:3000 web");
    expect(run("curl localhost:8080").output).toEqual(["ok"]);
    expect(run("docker run -d --name b -p 8080:3000 web").output[0]).toContain("port is already allocated");
    run("docker run -d --name c api");
    expect(state.docker.containers.find((c) => c.name === "c")?.status).toBe("exited");
    expect(run("docker logs c").output.join(" ")).toContain("TOKEN");
    run("docker rm c");
    run("docker run -d --name c -p 9000:9999 -e TOKEN=1 api");
    expect(run("curl localhost:9000").output[0]).toContain("reset by peer");
  });
  it("refuses to grow the simulated disk without bound", () => {
    const shell = session([{ path: "/home/dev/a.txt", type: "file", content: "x".repeat(400) }]);
    let rejected = false;
    for (let round = 0; round < 40 && !rejected; round += 1) {
      const result = shell.run("cat a.txt a.txt a.txt a.txt a.txt a.txt a.txt a.txt > b.txt && cat b.txt > a.txt");
      rejected = result.output.join("\n").includes("No space left on device");
    }
    expect(rejected).toBe(true);
    const node = shell.state.fs["/home/dev/a.txt"];
    expect(node.type === "file" ? node.content.length : 0).toBeLessThan(200_000);
  });
});

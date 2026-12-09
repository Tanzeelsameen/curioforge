import type { ShellEnvSpec } from "@/content/types";
import { probeLocalPort, runDocker } from "./docker";
import { runGit } from "./git";
import {
  type ExecResult,
  type ShellState,
  baseName,
  childrenOf,
  createShellState,
  displayPath,
  parentOf,
  resolvePath,
} from "./state";

interface StageResult {
  lines: string[];
  explain?: string;
  failed?: boolean;
  clear?: boolean;
}

type Handler = (state: ShellState, args: string[], stdin: string[] | null) => StageResult;

export function tokenize(line: string): { value: string; operator: boolean }[] {
  const tokens: { value: string; operator: boolean }[] = [];
  let current = "";
  let quote: string | null = null;
  let touched = false;
  const flush = () => {
    if (touched) tokens.push({ value: current, operator: false });
    current = "";
    touched = false;
  };
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quote) {
      if (char === quote) quote = null;
      else current += char;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      touched = true;
    } else if (char === " " || char === "\t") flush();
    else if (char === "|") {
      flush();
      tokens.push({ value: "|", operator: true });
    } else if (char === "&" && line[i + 1] === "&") {
      flush();
      tokens.push({ value: "&&", operator: true });
      i += 1;
    } else if (char === ">") {
      flush();
      if (line[i + 1] === ">") {
        tokens.push({ value: ">>", operator: true });
        i += 1;
      } else tokens.push({ value: ">", operator: true });
    } else {
      current += char;
      touched = true;
    }
  }
  flush();
  return tokens;
}

function fail(line: string, explain: string): StageResult {
  return { lines: [line], explain, failed: true };
}

function modeString(type: "file" | "dir", mode: string): string {
  const bits = mode
    .split("")
    .map((digit) => {
      const n = Number(digit);
      return `${n & 4 ? "r" : "-"}${n & 2 ? "w" : "-"}${n & 1 ? "x" : "-"}`;
    })
    .join("");
  return `${type === "dir" ? "d" : "-"}${bits}`;
}

function splitFlags(args: string[]) {
  const flags = args.filter((a) => a.startsWith("-") && a.length > 1).join("");
  const rest = args.filter((a) => !(a.startsWith("-") && a.length > 1));
  return { flags, rest };
}

function readFile(state: ShellState, name: string, command: string): { content: string; error?: StageResult; path: string } {
  const path = resolvePath(state, name);
  const node = state.fs[path];
  if (!node) {
    return { content: "", path, error: fail(`${command}: ${name}: No such file or directory`, "That path does not exist. Run ls to see what is in the current folder, or pwd to check where you are.") };
  }
  if (node.type === "dir") return { content: "", path, error: fail(`${command}: ${name}: Is a directory`, "That is a folder, not a file. Use ls to look inside it, or cd to move into it.") };
  return { content: node.content, path };
}

function toLines(content: string): string[] {
  const lines = content.split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function runScript(state: ShellState, path: string, label: string, needsExec: boolean): StageResult {
  const node = state.fs[path];
  if (!node || node.type !== "file") return fail(`bash: ${label}: No such file or directory`, "Check the script name and your current folder with ls.");
  if (needsExec && !(Number(node.mode[0]) & 1)) {
    return fail(`bash: ${label}: Permission denied`, "The file exists but is not marked executable. Look at its permissions with ls -l, then change them with chmod.");
  }
  state.events.push(`exec:${path}`);
  const lines: string[] = [];
  for (const raw of toLines(node.content)) {
    const line = raw.trim();
    if (!line.startsWith("echo ")) continue;
    lines.push(tokenize(line).slice(1).map((t) => t.value).join(" "));
  }
  return { lines };
}

function normalizeUrl(input: string) {
  const withProtocol = /^https?:\/\//.test(input) ? input : `http://${input}`;
  const trimmed = withProtocol.replace(/\/+$/, "");
  const match = /^(https?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/.exec(trimmed);
  return {
    url: trimmed,
    protocol: match?.[1] ?? "http",
    host: match?.[2] ?? "",
    port: match?.[3] ? Number(match[3]) : match?.[1] === "https" ? 443 : 80,
  };
}

const HANDLERS: Record<string, Handler> = {
  help: () => ({
    lines: [
      "CurioForge terminal simulator. Nothing here runs on a real machine.",
      "Files:    pwd ls cd cat mkdir touch rm cp mv echo chmod grep head tail wc sort",
      "Network:  curl ping nslookup dig ss netstat",
      "Tools:    git docker",
      "Session:  history clear whoami hostname help",
      "Also:     pipes (|), && chains, > and >> redirects, ./script.sh",
    ],
  }),
  pwd: (state) => ({ lines: [state.cwd] }),
  whoami: (state) => ({ lines: [state.user] }),
  hostname: (state) => ({ lines: [state.host] }),
  history: (state) => ({ lines: state.history.map((entry, index) => `${String(index + 1).padStart(4)}  ${entry}`) }),
  clear: () => ({ lines: [], clear: true }),
  cd: (state, args) => {
    const target = resolvePath(state, args[0] ?? "~");
    const node = state.fs[target];
    if (!node) return fail(`bash: cd: ${args[0]}: No such file or directory`, "That folder does not exist here. Run ls to see the folders you can move into.");
    if (node.type !== "dir") return fail(`bash: cd: ${args[0]}: Not a directory`, "cd only moves into folders. To read a file, use cat.");
    state.cwd = target;
    return { lines: [] };
  },
  ls: (state, args) => {
    const { flags, rest } = splitFlags(args);
    const targets = rest.length ? rest : ["."];
    const lines: string[] = [];
    for (const target of targets) {
      const path = resolvePath(state, target);
      const node = state.fs[path];
      if (!node) return fail(`ls: cannot access '${target}': No such file or directory`, "That path does not exist. Check the spelling, or run pwd to see where you are.");
      const entries = node.type === "file" ? [path] : childrenOf(state, path).filter((p) => flags.includes("a") || !baseName(p).startsWith("."));
      if (flags.includes("l")) {
        for (const entry of entries) {
          const item = state.fs[entry];
          lines.push(`${modeString(item.type, item.mode)}  ${state.user}  ${String(item.content.length).padStart(5)}  ${baseName(entry)}`);
        }
      } else if (entries.length) lines.push(entries.map((entry) => (state.fs[entry].type === "dir" ? `${baseName(entry)}/` : baseName(entry))).join("  "));
    }
    return { lines };
  },
  cat: (state, args, stdin) => {
    if (!args.length) return stdin ? { lines: stdin } : fail("cat: missing file name", "Tell cat which file to print, for example: cat notes.txt");
    const lines: string[] = [];
    for (const name of args) {
      const file = readFile(state, name, "cat");
      if (file.error) return file.error;
      state.events.push(`read:${file.path}`);
      lines.push(...toLines(file.content));
    }
    return { lines };
  },
  echo: (_state, args) => ({ lines: [args.join(" ")] }),
  mkdir: (state, args) => {
    const { flags, rest } = splitFlags(args);
    if (!rest.length) return fail("mkdir: missing operand", "Give the new folder a name: mkdir releases");
    for (const name of rest) {
      const path = resolvePath(state, name);
      if (state.fs[path]) {
        if (flags.includes("p")) continue;
        return fail(`mkdir: cannot create directory '${name}': File exists`, "Something with that name is already there.");
      }
      if (!state.fs[parentOf(path)] && !flags.includes("p")) {
        return fail(`mkdir: cannot create directory '${name}': No such file or directory`, "The parent folder is missing. Add -p to create every folder along the path.");
      }
      const parts = path.split("/").filter(Boolean);
      let current = "";
      for (const part of parts) {
        current += `/${part}`;
        if (!state.fs[current]) state.fs[current] = { type: "dir", content: "", mode: "755" };
      }
    }
    return { lines: [] };
  },
  touch: (state, args) => {
    for (const name of args) {
      const path = resolvePath(state, name);
      if (!state.fs[parentOf(path)]) return fail(`touch: cannot touch '${name}': No such file or directory`, "The folder you are writing into does not exist yet.");
      if (!state.fs[path]) state.fs[path] = { type: "file", content: "", mode: "644" };
    }
    return args.length ? { lines: [] } : fail("touch: missing file operand", "Give the file a name: touch notes.txt");
  },
  rm: (state, args) => {
    const { flags, rest } = splitFlags(args);
    if (!rest.length) return fail("rm: missing operand", "Tell rm what to delete. There is no recycle bin on a server, so be deliberate.");
    for (const name of rest) {
      const path = resolvePath(state, name);
      const node = state.fs[path];
      if (!node) {
        if (flags.includes("f")) continue;
        return fail(`rm: cannot remove '${name}': No such file or directory`, "Nothing with that name exists here.");
      }
      if (node.type === "dir" && !flags.toLowerCase().includes("r")) {
        return fail(`rm: cannot remove '${name}': Is a directory`, "Removing a folder needs the recursive flag: rm -r <folder>.");
      }
      for (const key of Object.keys(state.fs)) if (key === path || key.startsWith(`${path}/`)) delete state.fs[key];
    }
    return { lines: [] };
  },
  cp: (state, args) => {
    const { rest } = splitFlags(args);
    if (rest.length < 2) return fail("cp: missing destination file operand", "cp needs a source and a destination: cp app.conf app.conf.bak");
    const source = readFile(state, rest[0], "cp");
    if (source.error) return source.error;
    let target = resolvePath(state, rest[1]);
    if (state.fs[target]?.type === "dir") target = `${target}/${baseName(source.path)}`;
    if (!state.fs[parentOf(target)]) return fail(`cp: cannot create regular file '${rest[1]}': No such file or directory`, "The destination folder does not exist.");
    state.fs[target] = { ...state.fs[source.path] };
    return { lines: [] };
  },
  mv: (state, args) => {
    if (args.length < 2) return fail("mv: missing destination file operand", "mv needs a source and a destination. It both moves and renames.");
    const source = resolvePath(state, args[0]);
    if (!state.fs[source]) return fail(`mv: cannot stat '${args[0]}': No such file or directory`, "The thing you are trying to move does not exist here.");
    let target = resolvePath(state, args[1]);
    if (state.fs[target]?.type === "dir") target = `${target}/${baseName(source)}`;
    if (!state.fs[parentOf(target)]) return fail(`mv: cannot move '${args[0]}' to '${args[1]}': No such file or directory`, "The destination folder does not exist.");
    for (const key of Object.keys(state.fs)) {
      if (key === source || key.startsWith(`${source}/`)) {
        state.fs[target + key.slice(source.length)] = state.fs[key];
        delete state.fs[key];
      }
    }
    return { lines: [] };
  },
  chmod: (state, args) => {
    if (args.length < 2) return fail("chmod: missing operand", "chmod needs a mode and a file: chmod +x deploy.sh");
    const [spec, ...names] = args;
    for (const name of names) {
      const path = resolvePath(state, name);
      const node = state.fs[path];
      if (!node) return fail(`chmod: cannot access '${name}': No such file or directory`, "Check the file name with ls.");
      if (/^[0-7]{3}$/.test(spec)) node.mode = spec;
      else {
        const match = /^([ugoa]*)([+-])([rwx]+)$/.exec(spec);
        if (!match) return fail(`chmod: invalid mode: '${spec}'`, "Use a symbolic mode such as +x or u+x, or three digits such as 755.");
        const who = match[1] === "" || match[1].includes("a") ? "ugo" : match[1];
        const bit = match[3].split("").reduce((sum, c) => sum | (c === "r" ? 4 : c === "w" ? 2 : 1), 0);
        node.mode = node.mode
          .split("")
          .map((digit, index) => {
            if (!who.includes("ugo"[index])) return digit;
            const value = Number(digit);
            return String(match[2] === "+" ? value | bit : value & ~bit);
          })
          .join("");
      }
    }
    return { lines: [] };
  },
  grep: (state, args, stdin) => {
    const { flags, rest } = splitFlags(args);
    const [pattern, ...files] = rest;
    if (!pattern) return fail("grep: missing pattern", "grep needs something to search for: grep ERROR app.log");
    const needle = flags.includes("i") ? pattern.toLowerCase() : pattern;
    const matchLine = (line: string) => (flags.includes("i") ? line.toLowerCase() : line).includes(needle);
    const lines: string[] = [];
    if (!files.length) {
      if (!stdin) return fail("grep: no input", "Give grep a file to search, or pipe another command into it.");
      stdin.forEach((line, index) => matchLine(line) && lines.push(flags.includes("n") ? `${index + 1}:${line}` : line));
    }
    for (const name of files) {
      const file = readFile(state, name, "grep");
      if (file.error) return file.error;
      state.events.push(`read:${file.path}`);
      toLines(file.content).forEach((line, index) => {
        if (!matchLine(line)) return;
        const prefix = files.length > 1 ? `${name}:` : "";
        lines.push(`${prefix}${flags.includes("n") ? `${index + 1}:` : ""}${line}`);
      });
    }
    return flags.includes("c") ? { lines: [String(lines.length)] } : { lines };
  },
  head: (state, args, stdin) => slice(state, args, stdin, "head"),
  tail: (state, args, stdin) => slice(state, args, stdin, "tail"),
  wc: (state, args, stdin) => {
    const { rest } = splitFlags(args);
    if (!rest.length) return { lines: [String((stdin ?? []).length)] };
    const file = readFile(state, rest[0], "wc");
    if (file.error) return file.error;
    return { lines: [`${toLines(file.content).length} ${rest[0]}`] };
  },
  sort: (state, args, stdin) => {
    if (!args.length) return { lines: [...(stdin ?? [])].sort() };
    const file = readFile(state, args[0], "sort");
    return file.error ?? { lines: toLines(file.content).sort() };
  },
  bash: (state, args) => (args[0] ? runScript(state, resolvePath(state, args[0]), args[0], false) : fail("bash: interactive shells are not simulated", "Run a script by name: bash deploy.sh")),
  sh: (state, args) => (args[0] ? runScript(state, resolvePath(state, args[0]), args[0], false) : fail("sh: interactive shells are not simulated", "Run a script by name: sh deploy.sh")),
  git: (state, args) => {
    const result = runGit(state, args);
    return { ...result, failed: Boolean(result.explain) };
  },
  docker: (state, args) => {
    const result = runDocker(state, args);
    return { ...result, failed: Boolean(result.explain) };
  },
  curl: (state, args) => {
    const { flags, rest } = splitFlags(args);
    if (!rest[0]) return fail("curl: no URL specified", "Give curl an address: curl http://localhost:8080");
    const target = normalizeUrl(rest[0]);
    const entry = state.net.http[target.url];
    const headOnly = flags.includes("I");
    if (!entry && (target.host === "localhost" || target.host === "127.0.0.1")) {
      const probe = probeLocalPort(state, target.port);
      state.events.push(`curl:${target.url}:${probe.ok ? 200 : 0}`);
      if (!probe.ok) {
        return fail(
          probe.error,
          probe.error.includes("refused")
            ? "Nothing is listening on that port of your machine. A container port is only reachable from the host when it is published with -p."
            : "The port is published, but nothing inside the container listens on the port it was mapped to. Compare the mapping with the port the app really uses.",
        );
      }
      return { lines: headOnly ? ["HTTP/1.1 200 OK", "Content-Type: application/json"] : [probe.body] };
    }
    if (!entry) {
      if (!state.net.dns[target.host]) return fail(`curl: (6) Could not resolve host: ${target.host}`, "The name could not be turned into an IP address. Check it with nslookup.");
      return fail(`curl: (7) Failed to connect to ${target.host} port ${target.port}: Connection refused`, "The name resolves, but nothing accepts connections on that port.");
    }
    state.events.push(`curl:${target.url}:${entry.status}`);
    if (headOnly) return { lines: [`HTTP/1.1 ${entry.status} ${entry.statusText}`, "Server: nginx/1.25.3", "Content-Type: text/html"] };
    return { lines: toLines(entry.body) };
  },
  ping: (state, args) => {
    const host = splitFlags(args).rest.filter((a) => !/^\d+$/.test(a))[0];
    if (!host) return fail("ping: usage error: Destination address required", "Tell ping which host to reach.");
    const ip = host === "localhost" ? "127.0.0.1" : state.net.dns[host];
    state.events.push(`dns:${host}`);
    if (!ip) return fail(`ping: ${host}: Name or service not known`, "DNS has no record for that name, so there is no IP address to send packets to.");
    return {
      lines: [
        `PING ${host} (${ip}) 56(84) bytes of data.`,
        `64 bytes from ${ip}: icmp_seq=1 ttl=64 time=0.41 ms`,
        `64 bytes from ${ip}: icmp_seq=2 ttl=64 time=0.38 ms`,
        `64 bytes from ${ip}: icmp_seq=3 ttl=64 time=0.40 ms`,
        `--- ${host} ping statistics ---`,
        "3 packets transmitted, 3 received, 0% packet loss",
      ],
    };
  },
  nslookup: (state, args) => lookup(state, args[0], "nslookup"),
  dig: (state, args) => lookup(state, args.filter((a) => !a.startsWith("+"))[0], "dig"),
  ss: (state) => sockets(state),
  netstat: (state) => sockets(state),
};

function slice(state: ShellState, args: string[], stdin: string[] | null, command: "head" | "tail"): StageResult {
  let count = 10;
  const names: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "-n") count = Number(args[(i += 1)]) || 10;
    else if (/^-\d+$/.test(args[i])) count = Number(args[i].slice(1));
    else names.push(args[i]);
  }
  let lines = stdin ?? [];
  if (names.length) {
    const file = readFile(state, names[0], command);
    if (file.error) return file.error;
    state.events.push(`read:${file.path}`);
    lines = toLines(file.content);
  }
  return { lines: command === "head" ? lines.slice(0, count) : lines.slice(-count) };
}

function lookup(state: ShellState, host: string | undefined, command: string): StageResult {
  if (!host) return fail(`${command}: missing host name`, "Give a name to resolve.");
  state.events.push(`dns:${host}`);
  const ip = host === "localhost" ? "127.0.0.1" : state.net.dns[host];
  if (!ip) {
    return fail(`** server can't find ${host}: NXDOMAIN`, "NXDOMAIN means the DNS server has no record for this name. Either the name is wrong or the record was never created.");
  }
  return { lines: ["Server:   10.0.0.2", "Address:  10.0.0.2#53", "", `Name:     ${host}`, `Address:  ${ip}`] };
}

function sockets(state: ShellState): StageResult {
  state.events.push("ss");
  const rows = [...state.net.listening];
  for (const container of state.docker.containers) {
    if (container.status !== "running") continue;
    for (const port of container.ports) rows.push({ port: port.host, process: "docker-proxy", address: "0.0.0.0" });
  }
  const lines = ["State   Local Address:Port     Process"];
  rows.sort((a, b) => a.port - b.port).forEach((row) => lines.push(`LISTEN  ${`${row.address}:${row.port}`.padEnd(22)} ${row.process}`));
  return { lines };
}

export const COMMAND_NAMES = Object.keys(HANDLERS).sort();

function runStage(state: ShellState, words: string[], stdin: string[] | null): StageResult {
  let [name, ...args] = words;
  if (name === "sudo") {
    [name, ...args] = args;
    if (!name) return fail("usage: sudo <command>", "sudo runs another command with administrator rights.");
  }
  if (name.startsWith("./") || name.startsWith("/") || name.startsWith("~/")) {
    return runScript(state, resolvePath(state, name), name, true);
  }
  const handler = HANDLERS[name];
  if (!handler) {
    return fail(`bash: ${name}: command not found`, "This simulator supports a focused set of commands. Type help to see them.");
  }
  return handler(state, args, stdin);
}

const MAX_STORAGE = 200_000;
const MAX_ENTRIES = 600;
const MAX_OUTPUT_LINES = 2000;

function storageUsed(state: ShellState): number {
  let total = 0;
  for (const node of Object.values(state.fs)) if (node.type === "file") total += node.content.length;
  return total;
}

export function exec(previous: ShellState, line: string): ExecResult {
  const state: ShellState = structuredClone(previous);
  const trimmed = line.trim();
  if (!trimmed) return { state, output: [], explain: null, clear: false };
  state.history.push(trimmed);
  const tokens = tokenize(trimmed);
  const output: string[] = [];
  let explain: string | null = null;
  let clear = false;
  const segments: { value: string; operator: boolean }[][] = [[]];
  for (const token of tokens) {
    if (token.operator && token.value === "&&") segments.push([]);
    else segments[segments.length - 1].push(token);
  }
  for (const segment of segments) {
    let redirect: { path: string; append: boolean } | null = null;
    const stages: string[][] = [[]];
    for (let i = 0; i < segment.length; i += 1) {
      const token = segment[i];
      if (token.operator && token.value === "|") stages.push([]);
      else if (token.operator) {
        const next = segment[i + 1];
        if (next && !next.operator) redirect = { path: next.value, append: token.value === ">>" };
        i += 1;
      } else stages[stages.length - 1].push(token.value);
    }
    if (stages.some((stage) => !stage.length)) {
      output.push("bash: syntax error near unexpected token");
      explain = "A pipe or && needs a command on both sides.";
      break;
    }
    let stream: string[] | null = null;
    let failed = false;
    for (const stage of stages) {
      const result = runStage(state, stage, stream);
      stream = result.lines;
      if (result.clear) clear = true;
      if (result.explain) explain = result.explain;
      if (result.failed) {
        failed = true;
        break;
      }
    }
    if (redirect && !failed) {
      const path = resolvePath(state, redirect.path);
      if (!state.fs[parentOf(path)]) {
        output.push(`bash: ${redirect.path}: No such file or directory`);
        explain = "The folder you are redirecting into does not exist yet.";
        break;
      }
      const text = `${(stream ?? []).join("\n")}\n`;
      const existing = state.fs[path];
      state.fs[path] = {
        type: "file",
        content: redirect.append && existing ? existing.content + text : text,
        mode: existing?.mode ?? "644",
      };
    } else output.push(...(stream ?? []));
    if (failed) break;
  }
  if (storageUsed(state) > MAX_STORAGE || Object.keys(state.fs).length > MAX_ENTRIES) {
    const rejected: ShellState = structuredClone(previous);
    rejected.history.push(trimmed);
    return {
      state: rejected,
      output: ["bash: write error: No space left on device"],
      explain: "This simulated disk is small on purpose. The command was not applied. Remove a file or reset the activity.",
      clear: false,
    };
  }
  return { state, output: output.slice(0, MAX_OUTPUT_LINES), explain, clear };
}

export function replay(initial: ShellState, commands: string[]): ShellState {
  return commands.slice(0, 400).reduce((state, command) => exec(state, command).state, initial);
}

export function initShell(env: ShellEnvSpec): ShellState {
  const state = replay(createShellState(env), env.setup ?? []);
  return { ...state, history: [], events: [] };
}

export function promptOf(state: ShellState): string {
  return `${state.user}@${state.host}:${displayPath(state, state.cwd)}$`;
}

export function complete(state: ShellState, input: string): string[] {
  const parts = input.split(" ");
  const last = parts[parts.length - 1];
  if (parts.length === 1) return COMMAND_NAMES.filter((name) => name.startsWith(last));
  const slash = last.lastIndexOf("/");
  const dirPart = slash >= 0 ? last.slice(0, slash + 1) : "";
  const stem = slash >= 0 ? last.slice(slash + 1) : last;
  const dir = resolvePath(state, dirPart || ".");
  return childrenOf(state, dir)
    .filter((path) => baseName(path).startsWith(stem))
    .map((path) => `${dirPart}${baseName(path)}${state.fs[path].type === "dir" ? "/" : ""}`);
}

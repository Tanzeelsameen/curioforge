import {
  type GitState,
  type ShellState,
  filesUnder,
  resolvePath,
  shortId,
} from "./state";

export interface CommandOutput {
  lines: string[];
  explain?: string;
}

function workingTree(state: ShellState, git: GitState): Record<string, string> {
  const tree: Record<string, string> = {};
  const ignoreFile = state.fs[`${git.root}/.gitignore`];
  const patterns = (ignoreFile?.type === "file" ? ignoreFile.content : "")
    .split("\n")
    .map((line) => line.trim().replace(/\/+$/, ""))
    .filter((line) => line && !line.startsWith("#"));
  for (const path of filesUnder(state, git.root)) {
    const key = path.slice(git.root.length + 1);
    const ignored = patterns.some((pattern) => key === pattern || key.split("/").includes(pattern));
    if (ignored && !(key in git.index)) continue;
    tree[key] = state.fs[path].content;
  }
  return tree;
}

export function headSnapshot(git: GitState): Record<string, string> {
  const head = git.branches[git.branch];
  return head ? git.commits[head].snapshot : {};
}

function diffKeys(from: Record<string, string>, to: Record<string, string>) {
  const added: string[] = [];
  const modified: string[] = [];
  const deleted: string[] = [];
  for (const key of Object.keys(to)) {
    if (!(key in from)) added.push(key);
    else if (from[key] !== to[key]) modified.push(key);
  }
  for (const key of Object.keys(from)) if (!(key in to)) deleted.push(key);
  return { added, modified, deleted };
}

export function isClean(state: ShellState): boolean {
  const git = state.git;
  if (!git) return false;
  const head = headSnapshot(git);
  const staged = diffKeys(head, git.index);
  const unstaged = diffKeys(git.index, workingTree(state, git));
  return [staged.added, staged.modified, staged.deleted, unstaged.added, unstaged.modified, unstaged.deleted].every(
    (list) => list.length === 0,
  );
}

export function ancestors(git: GitState, start: string | null): Set<string> {
  const seen = new Set<string>();
  const queue = start ? [start] : [];
  while (queue.length) {
    const id = queue.pop() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    queue.push(...git.commits[id].parents);
  }
  return seen;
}

export function commitCount(git: GitState, branch: string): number {
  let count = 0;
  let cursor = git.branches[branch] ?? null;
  while (cursor) {
    count += 1;
    cursor = git.commits[cursor].parents[0] ?? null;
  }
  return count;
}

function writeSnapshot(state: ShellState, git: GitState, from: Record<string, string>, to: Record<string, string>) {
  for (const key of Object.keys(from)) delete state.fs[`${git.root}/${key}`];
  for (const [key, content] of Object.entries(to)) {
    const path = `${git.root}/${key}`;
    const parts = path.split("/").filter(Boolean);
    let current = "";
    for (let i = 0; i < parts.length - 1; i += 1) {
      current += `/${parts[i]}`;
      if (!state.fs[current]) state.fs[current] = { type: "dir", content: "", mode: "755" };
    }
    state.fs[path] = { type: "file", content, mode: state.fs[path]?.mode ?? "644" };
  }
  git.index = { ...to };
}

function makeCommit(git: GitState, message: string, parents: string[], snapshot: Record<string, string>): string {
  git.counter += 1;
  const id = shortId(`${git.counter}:${message}:${parents.join(",")}`);
  git.commits[id] = { id, message, parents, snapshot };
  git.branches[git.branch] = id;
  return id;
}

function status(state: ShellState, git: GitState): CommandOutput {
  const head = headSnapshot(git);
  const working = workingTree(state, git);
  const staged = diffKeys(head, git.index);
  const unstaged = diffKeys(git.index, working);
  const lines = [`On branch ${git.branch}`];
  if (!git.branches[git.branch]) lines.push("", "No commits yet");
  const stagedCount = staged.added.length + staged.modified.length + staged.deleted.length;
  if (stagedCount) {
    lines.push("", "Changes to be committed:");
    staged.added.forEach((f) => lines.push(`        new file:   ${f}`));
    staged.modified.forEach((f) => lines.push(`        modified:   ${f}`));
    staged.deleted.forEach((f) => lines.push(`        deleted:    ${f}`));
  }
  if (unstaged.modified.length + unstaged.deleted.length) {
    lines.push("", "Changes not staged for commit:");
    unstaged.modified.forEach((f) => lines.push(`        modified:   ${f}`));
    unstaged.deleted.forEach((f) => lines.push(`        deleted:    ${f}`));
  }
  if (unstaged.added.length) {
    lines.push("", "Untracked files:", '  (use "git add <file>..." to include in what will be committed)');
    unstaged.added.forEach((f) => lines.push(`        ${f}`));
  }
  if (!stagedCount && !unstaged.modified.length && !unstaged.deleted.length) {
    lines.push("", unstaged.added.length ? "nothing added to commit but untracked files present" : "nothing to commit, working tree clean");
  }
  return { lines };
}

function add(state: ShellState, git: GitState, targets: string[]): CommandOutput {
  if (!targets.length) {
    return { lines: ["Nothing specified, nothing added."], explain: "git add needs a path. Use a file name, or a dot to stage everything in this folder." };
  }
  const working = workingTree(state, git);
  for (const target of targets) {
    const all = target === "-A" || target === "--all";
    const abs = all ? git.root : resolvePath(state, target);
    if (abs !== git.root && !abs.startsWith(`${git.root}/`)) {
      return { lines: [`fatal: ${target}: '${target}' is outside repository`] };
    }
    const rel = abs === git.root ? "" : abs.slice(git.root.length + 1);
    const matches = (key: string) => rel === "" || key === rel || key.startsWith(`${rel}/`);
    const found = Object.keys(working).some(matches) || Object.keys(git.index).some(matches);
    if (!found) {
      return {
        lines: [`fatal: pathspec '${target}' did not match any files`],
        explain: "Git could not find that file. Check the name with ls, and remember paths are relative to where you are.",
      };
    }
    for (const key of Object.keys(git.index)) if (matches(key) && !(key in working)) delete git.index[key];
    for (const [key, content] of Object.entries(working)) if (matches(key)) git.index[key] = content;
  }
  return { lines: [] };
}

function commit(state: ShellState, git: GitState, args: string[]): CommandOutput {
  const flagIndex = args.findIndex((a) => a === "-m" || a === "-am");
  if (flagIndex === -1 || !args[flagIndex + 1]) {
    return {
      lines: ["error: this simulator needs a message: git commit -m \"your message\""],
      explain: "Real Git would open a text editor here. In this simulator, pass the message with -m.",
    };
  }
  if (args[flagIndex] === "-am") {
    const working = workingTree(state, git);
    for (const key of Object.keys(git.index)) {
      if (key in working) git.index[key] = working[key];
      else delete git.index[key];
    }
  }
  const head = headSnapshot(git);
  const staged = diffKeys(head, git.index);
  const total = staged.added.length + staged.modified.length + staged.deleted.length;
  if (!total) {
    const untracked = diffKeys(git.index, workingTree(state, git)).added.length > 0;
    return {
      lines: [`On branch ${git.branch}`, untracked ? "nothing added to commit but untracked files present" : "nothing to commit, working tree clean"],
      explain: "A commit only records what is staged. Stage your changes with git add first.",
    };
  }
  const parent = git.branches[git.branch];
  const message = args[flagIndex + 1];
  const id = makeCommit(git, message, parent ? [parent] : [], { ...git.index });
  const root = parent ? "" : "(root-commit) ";
  return { lines: [`[${git.branch} ${root}${id}] ${message}`, ` ${total} file${total === 1 ? "" : "s"} changed`] };
}

function log(git: GitState, args: string[]): CommandOutput {
  const head = git.branches[git.branch];
  if (!head) return { lines: [`fatal: your current branch '${git.branch}' does not have any commits yet`] };
  const oneline = args.includes("--oneline");
  const reachable = ancestors(git, head);
  const newestFirst: GitCommit[] = Object.values(git.commits).filter((entry) => reachable.has(entry.id)).reverse();
  const lines: string[] = [];
  for (const entry of newestFirst) {
    if (oneline) lines.push(`${entry.id} ${entry.message}`);
    else {
      lines.push(`commit ${entry.id}`);
      if (entry.parents.length > 1) lines.push(`Merge: ${entry.parents.join(" ")}`);
      lines.push("Author: you <you@curioforge.local>", "", `    ${entry.message}`, "");
    }
  }
  return { lines };
}

type GitCommit = GitState["commits"][string];

function switchBranch(state: ShellState, git: GitState, name: string, create: boolean): CommandOutput {
  if (create) {
    if (name in git.branches) return { lines: [`fatal: a branch named '${name}' already exists`] };
    git.branches[name] = git.branches[git.branch];
    git.branch = name;
    return { lines: [`Switched to a new branch '${name}'`] };
  }
  if (!(name in git.branches)) {
    return {
      lines: [`error: pathspec '${name}' did not match any file(s) known to git`],
      explain: "That branch does not exist yet. List branches with git branch, or create one with git checkout -b <name>.",
    };
  }
  if (name === git.branch) return { lines: [`Already on '${name}'`] };
  const working = workingTree(state, git);
  const head = headSnapshot(git);
  const dirty = Object.keys(head).some((key) => working[key] !== head[key]) || diffKeys(head, git.index).modified.length > 0;
  if (dirty) {
    return {
      lines: ["error: Your local changes to the following files would be overwritten by checkout:", "Please commit your changes before you switch branches.", "Aborting"],
      explain: "Git protects uncommitted work. Commit it on this branch first, then switch.",
    };
  }
  const target = git.branches[name];
  const snapshot = target ? git.commits[target].snapshot : {};
  writeSnapshot(state, git, head, snapshot);
  git.branch = name;
  return { lines: [`Switched to branch '${name}'`] };
}

function branch(git: GitState, args: string[]): CommandOutput {
  if (!args.length) {
    return { lines: Object.keys(git.branches).sort().map((b) => (b === git.branch ? `* ${b}` : `  ${b}`)) };
  }
  if (args[0] === "-d" || args[0] === "-D") {
    const name = args[1];
    if (!name || !(name in git.branches)) return { lines: [`error: branch '${name ?? ""}' not found`] };
    if (name === git.branch) return { lines: [`error: cannot delete branch '${name}' used by worktree`] };
    delete git.branches[name];
    return { lines: [`Deleted branch ${name}.`] };
  }
  if (args[0] in git.branches) return { lines: [`fatal: a branch named '${args[0]}' already exists`] };
  git.branches[args[0]] = git.branches[git.branch];
  return { lines: [] };
}

function merge(state: ShellState, git: GitState, name: string | undefined): CommandOutput {
  if (!name || !(name in git.branches)) {
    return { lines: [`merge: ${name ?? ""} - not something we can merge`], explain: "Name an existing branch to merge into the one you are on." };
  }
  const ours = git.branches[git.branch];
  const theirs = git.branches[name];
  if (!theirs) return { lines: ["Already up to date."] };
  const oursAncestors = ancestors(git, ours);
  if (oursAncestors.has(theirs)) return { lines: ["Already up to date."] };
  const head = headSnapshot(git);
  const theirSnapshot = git.commits[theirs].snapshot;
  const theirAncestors = ancestors(git, theirs);
  if (!ours || theirAncestors.has(ours)) {
    writeSnapshot(state, git, head, theirSnapshot);
    git.branches[git.branch] = theirs;
    const moved = diffKeys(head, theirSnapshot);
    const count = moved.added.length + moved.modified.length + moved.deleted.length;
    return { lines: [`Updating ${ours ?? "0000000"}..${theirs}`, "Fast-forward", ` ${count} file(s) changed`] };
  }
  const baseId = [...oursAncestors].find((id) => theirAncestors.has(id));
  const base = baseId ? git.commits[baseId].snapshot : {};
  const merged: Record<string, string> = { ...head };
  const change = diffKeys(base, theirSnapshot);
  for (const key of [...change.added, ...change.modified]) merged[key] = theirSnapshot[key];
  for (const key of change.deleted) delete merged[key];
  writeSnapshot(state, git, head, merged);
  const message = `Merge branch '${name}' into ${git.branch}`;
  makeCommit(git, message, [ours, theirs], merged);
  return { lines: ["Merge made by the 'ort' strategy.", ` ${change.added.length + change.modified.length + change.deleted.length} file(s) changed`] };
}

function diff(state: ShellState, git: GitState): CommandOutput {
  const working = workingTree(state, git);
  const lines: string[] = [];
  for (const key of diffKeys(git.index, working).modified) {
    lines.push(`diff --git a/${key} b/${key}`);
    const before = git.index[key].split("\n");
    const after = working[key].split("\n");
    before.filter((l) => !after.includes(l)).forEach((l) => lines.push(`-${l}`));
    after.filter((l) => !before.includes(l)).forEach((l) => lines.push(`+${l}`));
  }
  return { lines };
}

export function runGit(state: ShellState, args: string[]): CommandOutput {
  const [sub, ...rest] = args;
  if (!sub) return { lines: ["usage: git <command>", "Simulated commands: init, status, add, commit, log, branch, checkout, switch, merge, diff"] };
  if (sub === "init") {
    if (state.git && state.git.root === state.cwd) return { lines: [`Reinitialized existing Git repository in ${state.cwd}/.git/`] };
    if (state.git) return { lines: ["This simulator supports one repository per session."] };
    state.git = { root: state.cwd, branch: "main", branches: { main: null }, commits: {}, index: {}, counter: 0 };
    return { lines: [`Initialized empty Git repository in ${state.cwd}/.git/`] };
  }
  const git = state.git;
  if (!git || (state.cwd !== git.root && !state.cwd.startsWith(`${git.root}/`))) {
    return {
      lines: ["fatal: not a git repository (or any of the parent directories): .git"],
      explain: "Git commands only work inside a repository. Move into the project folder, or create a repository with git init.",
    };
  }
  switch (sub) {
    case "status":
      return status(state, git);
    case "add":
      return add(state, git, rest);
    case "commit":
      return commit(state, git, rest);
    case "log":
      return log(git, rest);
    case "branch":
      return branch(git, rest);
    case "checkout":
      if (rest[0] === "-b") return rest[1] ? switchBranch(state, git, rest[1], true) : { lines: ["error: switch `b' requires a value"] };
      return rest[0] ? switchBranch(state, git, rest[0], false) : { lines: ["error: you must specify a branch"] };
    case "switch":
      if (rest[0] === "-c") return rest[1] ? switchBranch(state, git, rest[1], true) : { lines: ["error: switch `c' requires a value"] };
      return rest[0] ? switchBranch(state, git, rest[0], false) : { lines: ["fatal: missing branch or commit argument"] };
    case "merge":
      return merge(state, git, rest[0]);
    case "diff":
      return diff(state, git);
    default:
      return {
        lines: [`git: '${sub}' is not available in this simulator.`],
        explain: "Simulated Git commands: init, status, add, commit, log, branch, checkout, switch, merge, diff.",
      };
  }
}

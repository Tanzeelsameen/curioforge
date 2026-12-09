import type { FsSeed, Mission } from "../types";

const API_FS: FsSeed[] = [
  { path: "/home/dev/shop-api/server.js", type: "file", content: "const app = require('./app')\napp.listen(3000)\n" },
  { path: "/home/dev/shop-api/package.json", type: "file", content: '{ "name": "shop-api", "version": "1.0.0" }\n' },
  { path: "/home/dev/shop-api/README.md", type: "file", content: "# shop-api\n" },
];

const CWD = "/home/dev/shop-api";

export const GIT_MISSIONS: Mission[] = [
  {
    id: "git-save-point",
    universeId: "devops",
    territoryId: "git-grove",
    title: "Save Point",
    kind: "mission",
    story:
      "The shop API lives in a folder on your laptop. Yesterday a teammate overwrote server.js and nobody can say what it looked like before. From today, every change gets recorded.",
    objectives: [
      "Explain the working directory, the staging area and history",
      "Create a repository and record a first commit",
      "Keep dependencies and secrets out of history",
    ],
    difficulty: "beginner",
    estimatedMinutes: 12,
    prerequisites: ["linux-deploy-script"],
    completionXp: 40,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "three-places",
        title: "Where a change lives",
        kind: "discover",
        concept: [
          "Git tracks a change through three places. You edit files in the working directory. git add copies the versions you choose into the staging area. git commit turns what is staged into a permanent snapshot with a message.",
          "The staging area is the reason a commit can contain exactly what you mean, even when you have other edits in progress.",
        ],
        instruction: "Put the life of a change in order, from the first edit to seeing it in history.",
        activity: {
          type: "ordering",
          prompt: "Arrange the steps from first to last.",
          items: [
            { id: "log", label: "git log shows the new snapshot", detail: "History" },
            { id: "add", label: "git add copies the change to the staging area", detail: "Staging area" },
            { id: "edit", label: "Edit a file in your project folder", detail: "Working directory" },
            { id: "commit", label: "git commit records what is staged, with a message", detail: "Repository" },
          ],
          solution: ["edit", "add", "commit", "log"],
        },
        hints: ["Nothing can be staged before it has been changed.", "A commit only contains what was staged before it."],
        solution: {
          explanation: "Edit, stage, commit, inspect. A commit only ever contains what was staged, which is why git add comes before git commit.",
          submission: { type: "ordering", order: ["edit", "add", "commit", "log"] },
        },
        xp: 15,
        skills: ["git-snapshots"],
      },
      {
        id: "first-commit",
        title: "The first snapshot",
        kind: "practice",
        concept: ["git init turns a folder into a repository. git status is the command to run whenever you are unsure: it shows what is untracked, what is staged, and what would be committed."],
        instruction: "Turn shop-api into a Git repository and record all three files in a first commit.",
        activity: {
          type: "terminal",
          env: { user: "dev", host: "laptop", cwd: CWD, fs: API_FS },
          suggestions: ["git status", "git init", "git add .", "git log --oneline"],
          checks: [
            { kind: "git.repo", label: "The folder is a Git repository" },
            { kind: "git.tracked", label: "server.js is recorded in a commit", path: "server.js" },
            { kind: "git.clean", label: "Nothing is left uncommitted" },
          ],
        },
        hints: [
          "Run git status first. Its error message tells you what is missing.",
          "After git init, git status lists the files as untracked. git add . stages everything in the folder.",
          "A commit needs a message: git commit -m \"Initial commit\"",
        ],
        solution: {
          explanation: "git init creates the repository, git add . stages every file, and git commit -m records the snapshot. git status then reports a clean working tree.",
          submission: { type: "terminal", commands: ["git init", "git add .", 'git commit -m "Initial commit"'] },
        },
        xp: 25,
        skills: ["git-snapshots"],
      },
      {
        id: "ignore",
        title: "What must never be committed",
        kind: "challenge",
        concept: [
          "Some files do not belong in history: node_modules can be reinstalled and weighs hundreds of megabytes, and .env holds passwords. A file named .gitignore lists paths Git should pretend not to see.",
        ],
        instruction:
          "The repository now has a node_modules folder and a .env file. Make Git ignore both, and commit that rule. Neither of them may end up in history.",
        activity: {
          type: "terminal",
          env: {
            user: "dev",
            host: "laptop",
            cwd: CWD,
            fs: API_FS,
            setup: [
              "git init",
              "git add .",
              'git commit -m "Initial commit"',
              "mkdir -p node_modules/express",
              "echo module.exports = {} > node_modules/express/index.js",
              "echo DATABASE_PASSWORD=hunter2 > .env",
            ],
          },
          suggestions: ["git status", "ls -a", "cat .gitignore"],
          checks: [
            { kind: "fs.contains", label: ".gitignore lists node_modules", path: `${CWD}/.gitignore`, text: "node_modules" },
            { kind: "fs.contains", label: ".gitignore lists .env", path: `${CWD}/.gitignore`, text: ".env" },
            { kind: "git.tracked", label: ".gitignore is committed", path: ".gitignore" },
            { kind: "git.untracked", label: "node_modules is not in history", path: "node_modules" },
            { kind: "git.untracked", label: ".env is not in history", path: ".env" },
            { kind: "git.clean", label: "git status reports a clean tree", },
          ],
        },
        hints: [
          "git status shows the two untracked entries. You want them to disappear from that list without committing them.",
          "Create the file with echo: echo node_modules > .gitignore. Use >> to append a second line without replacing the first.",
          "After echo .env >> .gitignore, stage and commit only the .gitignore file.",
        ],
        solution: {
          explanation:
            "Each line of .gitignore is a path Git skips. Once node_modules and .env are listed, git status stops reporting them, and committing .gitignore shares the rule with everyone who clones the project.",
          submission: {
            type: "terminal",
            commands: ["echo node_modules > .gitignore", "echo .env >> .gitignore", "git add .gitignore", 'git commit -m "Ignore dependencies and secrets"'],
          },
        },
        xp: 30,
        skills: ["git-snapshots"],
      },
    ],
  },
  {
    id: "git-feature-branch",
    universeId: "devops",
    territoryId: "git-grove",
    title: "A Feature Without Fear",
    kind: "mission",
    story:
      "The load balancer needs a health check endpoint before Friday. Main must stay deployable the whole time, because a hotfix could ship from it at any minute.",
    objectives: [
      "Create a branch and commit work on it",
      "Describe a safe feature workflow",
      "Merge a branch back when main has moved on",
    ],
    difficulty: "beginner",
    estimatedMinutes: 12,
    prerequisites: ["git-save-point"],
    completionXp: 40,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "branch-out",
        title: "Branch out",
        kind: "practice",
        concept: [
          "A branch is a movable label on a commit. Creating one costs nothing and changes no files. New commits move only the branch you are on, so main stays exactly where it was.",
        ],
        instruction: "Create a branch named feature/health-check, add a file called health.js on it, and commit.",
        activity: {
          type: "terminal",
          env: { user: "dev", host: "laptop", cwd: CWD, fs: API_FS, setup: ["git init", "git add .", 'git commit -m "Initial commit"'] },
          suggestions: ["git branch", "git checkout -b feature/health-check", "git status"],
          checks: [
            { kind: "git.branch", label: "Branch feature/health-check exists", name: "feature/health-check" },
            { kind: "git.commits", label: "The branch has a new commit", min: 2, branch: "feature/health-check" },
            { kind: "git.commits", label: "main has not moved", min: 1, branch: "main" },
            { kind: "fs.exists", label: "health.js exists", path: `${CWD}/health.js`, type: "file" },
          ],
        },
        hints: [
          "git checkout -b <name> creates a branch and switches to it in one step.",
          "Create the file with echo and a redirect, for example: echo \"module.exports = () => 'ok'\" > health.js",
          "Then git add health.js and git commit -m \"Add health check\".",
        ],
        solution: {
          explanation: "git checkout -b creates and switches to the branch. The commit lands on feature/health-check only; git log on main would still show a single commit.",
          submission: {
            type: "terminal",
            commands: ["git checkout -b feature/health-check", "echo \"module.exports = () => 'ok'\" > health.js", "git add health.js", 'git commit -m "Add health check"'],
          },
        },
        xp: 25,
        skills: ["git-branching"],
      },
      {
        id: "workflow",
        title: "The shape of a safe change",
        kind: "discover",
        concept: ["Teams repeat the same loop for every change, small or large. The order matters: main only ever receives work that is finished."],
        instruction: "Arrange the feature workflow from start to finish.",
        activity: {
          type: "ordering",
          prompt: "Arrange the steps from first to last.",
          items: [
            { id: "merge", label: "Merge the feature branch into main", detail: "git merge" },
            { id: "commit", label: "Commit the work on the feature branch", detail: "git commit" },
            { id: "delete", label: "Delete the merged feature branch", detail: "git branch -d" },
            { id: "branch", label: "Create a feature branch from main", detail: "git checkout -b" },
            { id: "switch", label: "Switch back to main", detail: "git checkout main" },
          ],
          solution: ["branch", "commit", "switch", "merge", "delete"],
        },
        hints: ["git merge brings another branch into the one you are standing on.", "A branch is only safe to delete after its commits are part of main."],
        solution: {
          explanation: "Branch, commit, switch to main, merge, clean up. Merge always pulls the named branch into the current one, which is why you switch to main first.",
          submission: { type: "ordering", order: ["branch", "commit", "switch", "merge", "delete"] },
        },
        xp: 15,
        skills: ["git-branching"],
      },
      {
        id: "merge-back",
        title: "Bring it home",
        kind: "challenge",
        concept: [
          "While you worked, a teammate committed to main. The two branches have diverged. Git can still combine them: it finds their common ancestor and creates a merge commit with two parents.",
        ],
        instruction: "The health check is committed on feature/health-check. Get it into main.",
        activity: {
          type: "terminal",
          env: {
            user: "dev",
            host: "laptop",
            cwd: CWD,
            fs: API_FS,
            setup: [
              "git init",
              "git add .",
              'git commit -m "Initial commit"',
              "git checkout -b feature/health-check",
              "echo \"module.exports = () => 'ok'\" > health.js",
              "git add health.js",
              'git commit -m "Add health check"',
              "git checkout main",
              "echo Deploy with ./deploy.sh >> README.md",
              'git commit -am "Document deploy"',
              "git checkout feature/health-check",
            ],
          },
          suggestions: ["git branch", "git log --oneline", "git status"],
          checks: [
            { kind: "git.current", label: "You are on main", name: "main" },
            { kind: "git.merged", label: "feature/health-check is merged into main", branch: "feature/health-check", into: "main" },
            { kind: "git.tracked", label: "health.js is part of main", path: "health.js" },
            { kind: "fs.contains", label: "The teammate's README change is still there", path: `${CWD}/README.md`, text: "Deploy with" },
          ],
        },
        hints: [
          "git branch shows which branch you are on. Merging happens into the branch you are standing on.",
          "Switch first: git checkout main.",
          "Then git merge feature/health-check. Look at git log --oneline afterwards.",
        ],
        solution: {
          explanation:
            "After switching to main, git merge feature/health-check creates a merge commit that has both histories as parents. main now contains the teammate's README change and your health check.",
          submission: { type: "terminal", commands: ["git checkout main", "git merge feature/health-check"] },
        },
        xp: 30,
        skills: ["git-branching"],
      },
    ],
  },
];

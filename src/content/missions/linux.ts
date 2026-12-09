import type { FsSeed, Mission, ShellEnvSpec } from "../types";

const APP_LOG = [
  "2025-03-14T01:58:02Z INFO  checkout started pid=4121 port=4000",
  "2025-03-14T01:58:03Z INFO  connected to orders-db",
  "2025-03-14T02:11:40Z INFO  POST /checkout 200 182ms",
  "2025-03-14T02:13:09Z WARN  payment-gateway slow response 3100ms",
  "2025-03-14T02:13:15Z ERROR payment-gateway timeout after 5000ms upstream=pay.internal:8443",
  "2025-03-14T02:13:15Z INFO  POST /checkout 504 5003ms",
  "2025-03-14T02:13:41Z ERROR payment-gateway timeout after 5000ms upstream=pay.internal:8443",
  "2025-03-14T02:13:41Z INFO  POST /checkout 504 5002ms",
  "2025-03-14T02:14:02Z INFO  GET /health 200 2ms",
  "2025-03-14T02:14:27Z ERROR payment-gateway timeout after 5000ms upstream=pay.internal:8443",
  "2025-03-14T02:14:27Z INFO  POST /checkout 504 5001ms",
].join("\n");

const WEB01_FS: FsSeed[] = [
  {
    path: "/home/dev/README.txt",
    type: "file",
    content:
      "Welcome to web-01.\n\nService logs live under /var/log/<service>.\nService config lives under /etc/<service>.\nThe checkout service is the one misbehaving tonight.\n",
  },
  { path: "/home/dev/notes", type: "dir" },
  { path: "/home/dev/notes/todo.txt", type: "file", content: "- rotate old logs\n- ask about on-call handbook\n" },
  { path: "/var/log/checkout", type: "dir" },
  { path: "/var/log/checkout/app.log", type: "file", content: `${APP_LOG}\n` },
  { path: "/var/log/checkout/app.log.1", type: "file", content: "2025-03-13T09:00:00Z INFO  checkout started pid=3310 port=4000\n" },
  { path: "/var/log/syslog", type: "file", content: "Mar 14 01:58:01 web-01 systemd[1]: Started checkout.service.\n" },
  { path: "/etc/checkout/config.env", type: "file", content: "PORT=4000\nPAYMENT_GATEWAY=pay.internal:8443\nPAYMENT_TIMEOUT_MS=5000\n" },
  { path: "/srv/checkout/server.js", type: "file", content: "require('./app').listen(process.env.PORT)\n" },
];

const web01 = (cwd: string): ShellEnvSpec => ({ user: "dev", host: "web-01", cwd, fs: WEB01_FS });

const SHOP_FS: FsSeed[] = [
  {
    path: "/srv/shop/deploy.sh",
    type: "file",
    mode: "644",
    content: "#!/bin/bash\necho Stopping shop service\necho Linking releases/v2 as current\necho Starting shop service\necho Deploy finished: v2 is live\n",
  },
  { path: "/srv/shop/app", type: "dir" },
  { path: "/srv/shop/app/server.js", type: "file", content: "const http = require('http')\nhttp.createServer((req, res) => res.end('shop v2')).listen(3000)\n" },
  { path: "/srv/shop/app/package.json", type: "file", content: '{ "name": "shop", "version": "2.0.0" }\n' },
  { path: "/srv/shop/releases", type: "dir" },
  { path: "/srv/shop/releases/v1", type: "dir" },
  { path: "/srv/shop/releases/v1/server.js", type: "file", content: "console.log('shop v1')\n" },
];

export const LINUX_MISSIONS: Mission[] = [
  {
    id: "linux-first-shift",
    universeId: "devops",
    territoryId: "linux-land",
    title: "First Shift on the Server",
    kind: "mission",
    story:
      "It is your first night on the platform team. A message arrives: checkout started failing an hour ago. You have a shell on web-01, a server you have never seen, and nobody is awake to show you around.",
    objectives: [
      "Find out where you are in a filesystem and move through it",
      "Read files from the command line",
      "Filter a noisy log down to the lines that matter",
    ],
    difficulty: "beginner",
    estimatedMinutes: 10,
    prerequisites: [],
    completionXp: 40,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "orient",
        title: "Find your bearings",
        kind: "discover",
        concept: [
          "A server has no desktop. You work by typing commands into a shell, and every command runs from a current folder, called the working directory.",
          "Three commands are enough to explore anything: pwd prints where you are, ls lists what is here, and cd moves somewhere else. cat prints a file.",
        ],
        instruction: "A teammate left a README in your home folder. Read it, then move into the folder that holds the checkout service logs.",
        activity: {
          type: "terminal",
          env: web01("/home/dev"),
          suggestions: ["pwd", "ls", "cat README.txt", "cd /var/log"],
          checks: [
            { kind: "event", label: "Read the README your teammate left", name: "read:/home/dev/README.txt" },
            { kind: "cwd", label: "Move into the checkout log folder", path: "/var/log/checkout" },
          ],
        },
        hints: [
          "Start by looking around. ls shows what is in your current folder.",
          "cat followed by a file name prints that file. The README says where service logs live.",
          "Paths that start with / are absolute: they work from anywhere. Try cd /var/log/checkout.",
        ],
        solution: {
          explanation:
            "cat README.txt prints the note, which says logs live under /var/log/<service>. cd /var/log/checkout moves there using an absolute path, so it works no matter where you started.",
          submission: { type: "terminal", commands: ["cat README.txt", "cd /var/log/checkout"] },
        },
        xp: 20,
        skills: ["shell-navigation"],
      },
      {
        id: "find-failure",
        title: "Find the failure",
        kind: "challenge",
        concept: [
          "Logs record everything, which means most of it is noise. grep prints only the lines that contain a pattern, and the > operator sends a command's output into a file instead of the screen.",
        ],
        instruction:
          "Something in app.log explains the failed checkouts. Save only the error lines into /home/dev/incident.txt so the morning team can see exactly what happened.",
        activity: {
          type: "terminal",
          env: web01("/var/log/checkout"),
          suggestions: ["ls -l", "cat app.log", "grep WARN app.log"],
          checks: [
            { kind: "event", label: "Look inside app.log", name: "read:/var/log/checkout/app.log" },
            { kind: "fs.contains", label: "incident.txt contains the error lines", path: "/home/dev/incident.txt", text: "ERROR payment-gateway timeout" },
          ],
        },
        hints: [
          "Print the log first and look at how each line is labelled. Which label marks a failure?",
          "grep ERROR app.log prints only lines containing ERROR.",
          "Add > and a path to write the output to a file: grep ERROR app.log > /home/dev/incident.txt",
        ],
        solution: {
          explanation:
            "grep ERROR app.log keeps the three timeout lines. Redirecting with > writes them to incident.txt. The cause is visible in the lines themselves: checkout is healthy, but the payment gateway it depends on stopped answering within 5 seconds.",
          submission: { type: "terminal", commands: ["grep ERROR app.log > /home/dev/incident.txt"] },
        },
        xp: 30,
        skills: ["reading-logs", "shell-navigation"],
      },
      {
        id: "command-recall",
        title: "Name your tools",
        kind: "practice",
        concept: ["You just used most of these. Connect each command to what it does."],
        instruction: "Match every command with its purpose.",
        activity: {
          type: "matching",
          prompt: "Pick a command, then pick what it does.",
          pairs: [
            { id: "pwd", left: "pwd", right: "Print the folder you are currently in", explain: "pwd stands for print working directory." },
            { id: "ls", left: "ls -l", right: "List a folder with permissions and sizes", explain: "The -l flag switches ls to the long format." },
            { id: "cd", left: "cd ..", right: "Move up to the parent folder", explain: "Two dots always mean the parent of the current folder." },
            { id: "cat", left: "cat file", right: "Print the contents of a file", explain: "cat is short for concatenate: it can print several files in a row." },
            { id: "grep", left: "grep text file", right: "Show only the lines that contain a pattern", explain: "grep is the fastest way to cut a log down to what matters." },
          ],
        },
        hints: ["One of them contains two dots, which is how every folder refers to its parent.", "The long listing is the one with a flag."],
        solution: {
          explanation: "pwd prints the working directory, ls -l lists with detail, cd .. goes up one level, cat prints a file, and grep filters lines.",
          submission: { type: "matching", matches: { pwd: "pwd", ls: "ls", cd: "cd", cat: "cat", grep: "grep" } },
        },
        xp: 15,
        skills: ["shell-navigation"],
      },
    ],
  },
  {
    id: "linux-deploy-script",
    universeId: "devops",
    territoryId: "linux-land",
    title: "The Script That Would Not Run",
    kind: "mission",
    story:
      "Version 2 of the shop is ready. The release checklist says: prepare a release folder, then run deploy.sh. The last engineer who tried got \"Permission denied\" and went home.",
    objectives: [
      "Create folders and copy files from the shell",
      "Read a permission string such as -rwxr-xr-x",
      "Make a script executable and run it",
    ],
    difficulty: "beginner",
    estimatedMinutes: 12,
    prerequisites: ["linux-first-shift"],
    completionXp: 40,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "release-folder",
        title: "Prepare the release",
        kind: "practice",
        concept: [
          "mkdir creates a folder and cp copies a file. Relative paths, the ones that do not start with /, are resolved from your working directory.",
          "By default mkdir refuses to create a folder whose parent is missing. The -p flag creates every folder along the path.",
        ],
        instruction: "You are in /srv/shop. Create the folder releases/v2 and copy app/server.js into it.",
        activity: {
          type: "terminal",
          env: { user: "dev", host: "web-01", cwd: "/srv/shop", fs: SHOP_FS },
          suggestions: ["ls", "ls releases", "mkdir releases/v2"],
          checks: [
            { kind: "fs.exists", label: "releases/v2 exists", path: "/srv/shop/releases/v2", type: "dir" },
            { kind: "fs.exists", label: "server.js is inside releases/v2", path: "/srv/shop/releases/v2/server.js", type: "file" },
          ],
        },
        hints: [
          "Look at what already exists with ls and ls releases.",
          "mkdir releases/v2 creates the folder. cp takes a source and then a destination.",
          "cp app/server.js releases/v2 copies the file into the new folder and keeps its name.",
        ],
        solution: {
          explanation: "mkdir -p releases/v2 creates the folder, and cp app/server.js releases/v2 copies the file. When the destination is a folder, cp keeps the original file name.",
          submission: { type: "terminal", commands: ["mkdir -p releases/v2", "cp app/server.js releases/v2"] },
        },
        xp: 20,
        skills: ["file-operations"],
      },
      {
        id: "permission-strings",
        title: "Read the permission string",
        kind: "discover",
        concept: [
          "ls -l starts every line with ten characters. The first says whether it is a file (-) or a directory (d). The next nine are three groups of rwx: read, write, execute, for the owner, the group, and everyone else.",
          "Each group is also a number: r is 4, w is 2, x is 1. So rwx is 7, r-x is 5 and rw- is 6. That is where modes like 755 and 644 come from.",
        ],
        instruction: "Match each permission string to what it allows.",
        activity: {
          type: "matching",
          prompt: "Pick a permission string, then pick its meaning.",
          pairs: [
            { id: "644", left: "-rw-r--r--", right: "644: the owner edits, everyone else can only read", explain: "The usual mode for ordinary files. Nobody can execute it." },
            { id: "755", left: "-rwxr-xr-x", right: "755: the owner has full control, everyone can read and run it", explain: "The usual mode for scripts and programs." },
            { id: "600", left: "-rw-------", right: "600: only the owner can read or write it", explain: "Required for private keys. SSH refuses keys that others can read." },
            { id: "dir", left: "drwxr-xr-x", right: "A directory that anyone may enter and list", explain: "On a directory, x means permission to enter it." },
          ],
        },
        hints: ["Add the numbers per group of three: r is 4, w is 2, x is 1.", "Only one of them starts with d."],
        solution: {
          explanation: "rw- r-- r-- is 6 4 4. rwx r-x r-x is 7 5 5. rw- --- --- is 6 0 0. A leading d marks a directory.",
          submission: { type: "matching", matches: { "644": "644", "755": "755", "600": "600", dir: "dir" } },
        },
        xp: 15,
        skills: ["permissions"],
      },
      {
        id: "make-it-run",
        title: "Make it run",
        kind: "challenge",
        concept: ["A file can hold a perfectly good script and still refuse to run. Linux only executes files that carry the execute permission."],
        instruction: "Run deploy.sh from /srv/shop. It will fail. Work out why from what the shell tells you, fix it, and complete the deploy.",
        activity: {
          type: "terminal",
          env: { user: "dev", host: "web-01", cwd: "/srv/shop", fs: SHOP_FS },
          suggestions: ["./deploy.sh", "ls -l", "cat deploy.sh"],
          checks: [
            { kind: "fs.executable", label: "deploy.sh is executable", path: "/srv/shop/deploy.sh" },
            { kind: "event", label: "The deploy script ran to completion", name: "exec:/srv/shop/deploy.sh" },
          ],
        },
        hints: [
          "Try to run it with ./deploy.sh and read the error. Then compare its permission string with ls -l.",
          "The string is -rw-r--r--. There is no x anywhere, so nobody may execute it.",
          "chmod +x deploy.sh adds the execute permission. Then run ./deploy.sh again.",
        ],
        solution: {
          explanation: "ls -l shows -rw-r--r--, so the file is not executable. chmod +x deploy.sh turns it into -rwxr-xr-x, and ./deploy.sh then runs.",
          submission: { type: "terminal", commands: ["chmod +x deploy.sh", "./deploy.sh"] },
        },
        xp: 30,
        skills: ["permissions", "file-operations"],
      },
    ],
  },
];

import type { ImageSpec, Mission } from "../types";
import { POSTGRES } from "./docker";

const SHOP_API_V3: ImageSpec = {
  port: 3000,
  requiredEnv: ["DATABASE_URL"],
  needsPeer: "db",
  startLog: ["> node server.js", "Connected to database at db:5432", "Server listening on port 3000"],
  crashLog: ["> node server.js", "Loading configuration from environment"],
  response: '{"status":"ok","service":"shop-api","version":"3.0.0"}',
};

const NGINX: ImageSpec = {
  port: 80,
  requiredEnv: [],
  needsPeer: null,
  startLog: ["nginx: start worker processes"],
  crashLog: [],
  response: "",
};

const COMPOSE_BROKEN = `services:
  proxy:
    image: nginx:1.25
    ports:
      - "80:80"
    volumes:
      - ./nginx.conf:/etc/nginx/conf.d/default.conf
    depends_on:
      - api

  api:
    image: shop-api:3
    depends_on:
      - db
    environment:
      DB_URL: postgres://shop:secret@db:5432/shop

  db:
    image: postgres:16
    volumes:
      - pgdata:/var/lib/postgresql/data
    environment:
      POSTGRES_PASSWORD: secret

volumes:
  pgdata:
`;

const NGINX_BROKEN = `server {
    listen 80;
    server_name shop.curio.test;

    location / {
        proxy_set_header Host $host;
        proxy_pass http://api:8080;
    }
}
`;

const LAST_DEPLOY = [
  "commit 4be19c2  (HEAD -> main)",
  "    Tidy config names before v3",
  "",
  " docker-compose.yml",
  "-      DATABASE_URL: postgres://shop:secret@db:5432/shop",
  "+      DB_URL: postgres://shop:secret@db:5432/shop",
  "",
  " nginx.conf",
  "-        proxy_pass http://api:3000;",
  "+        proxy_pass http://api:8080;",
  "",
  "commit 91a07fe",
  "    Release shop-api 3.0.0",
];

const API_CRASH = ["> node server.js", "Loading configuration from environment", "Error: missing required environment variable DATABASE_URL"];

export const BOSS_MISSIONS: Mission[] = [
  {
    id: "boss-production-down",
    universeId: "devops",
    territoryId: "launch-bay",
    title: "Production Is Down",
    kind: "boss",
    story:
      "Friday, 17:42. Version 3 of the shop went live twenty minutes ago and every customer now sees an error page. You are the engineer on call. Nobody will hand you the answer: investigate, fix it, bring the service back, prove it works from the outside, and make sure the fix ships properly.",
    objectives: [
      "Triage a live outage from a shell",
      "Find the cause across application and proxy configuration",
      "Redeploy a container with the right network, environment and ports",
      "Verify the full request path from the internet",
      "Ship the fix through a safe workflow",
    ],
    difficulty: "advanced",
    estimatedMinutes: 25,
    prerequisites: ["net-502", "git-feature-branch", "docker-data-survives"],
    completionXp: 150,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "triage",
        title: "Stage 1: Triage",
        kind: "challenge",
        concept: ["You know nothing yet except that customers see errors. Establish facts in this order: what do customers get, what is running, and what did the failing thing say."],
        instruction: "You are on prod-01. Confirm the symptom, find out which containers are up, and read the logs of whatever is not.",
        activity: {
          type: "terminal",
          env: {
            user: "oncall",
            host: "prod-01",
            cwd: "/srv/shop",
            fs: [
              { path: "/srv/shop/docker-compose.yml", type: "file", content: COMPOSE_BROKEN },
              { path: "/srv/shop/nginx.conf", type: "file", content: NGINX_BROKEN },
            ],
            net: {
              dns: { "shop.curio.test": "203.0.113.10" },
              http: { "http://shop.curio.test": { status: 502, statusText: "Bad Gateway", body: "<html><body><h1>502 Bad Gateway</h1></body></html>" } },
              listening: [{ port: 22, process: "sshd", address: "0.0.0.0" }],
            },
            docker: {
              registry: { "shop-api:3": SHOP_API_V3, "postgres:16": POSTGRES, "nginx:1.25": NGINX },
              builds: [],
              images: ["shop-api:3", "postgres:16", "nginx:1.25"],
              networks: ["shopnet"],
              volumes: ["pgdata"],
              containers: [
                { name: "proxy", image: "nginx:1.25", status: "running", ports: [{ host: 80, container: 80 }], env: {}, networks: ["shopnet"], volumes: [], logs: ['[error] connect() failed (111: Connection refused) while connecting to upstream, upstream: "http://api:8080/"'] },
                { name: "api", image: "shop-api:3", status: "exited", ports: [], env: { DB_URL: "postgres://shop:secret@db:5432/shop" }, networks: ["shopnet"], volumes: [], logs: API_CRASH },
                { name: "db", image: "postgres:16", status: "running", ports: [], env: { POSTGRES_PASSWORD: "secret" }, networks: ["shopnet"], volumes: [{ source: "pgdata", target: "/var/lib/postgresql/data" }], logs: POSTGRES.startLog },
              ],
            },
          },
          suggestions: ["curl -I shop.curio.test", "docker ps", "ls"],
          checks: [
            { kind: "event", label: "Confirm what customers receive", name: "curl:http://shop.curio.test:502" },
            { kind: "event", label: "List every container, running or not", name: "docker.ps.all" },
            { kind: "event", label: "Read the logs of the container that is down", name: "docker.logs:api" },
          ],
        },
        hints: [
          "Use the tools from earlier missions: curl for the symptom, docker for the state of the containers.",
          "docker ps hides stopped containers. Add the flag that shows all of them.",
          "The api container has exited. docker logs api shows its last words.",
        ],
        solution: {
          explanation: "curl shows a 502, which means the proxy is alive and its upstream is not. docker ps -a shows api Exited (1). Its logs say a required environment variable, DATABASE_URL, is missing.",
          submission: { type: "terminal", commands: ["curl -I shop.curio.test", "docker ps -a", "docker logs api"] },
        },
        xp: 40,
        skills: ["incident-response", "container-debugging"],
      },
      {
        id: "root-cause",
        title: "Stage 2: Root cause",
        kind: "challenge",
        concept: ["An outage right after a deploy is almost always the deploy. Compare what changed with what the logs complain about."],
        instruction: "Fix the configuration. Apply your change to restart the stack, and keep reading the output: the first fix may reveal a second problem.",
        activity: {
          type: "files",
          mode: "debug",
          symptom: "api exits immediately. Customers receive 502 Bad Gateway.",
          files: [
            { path: "docker-compose.yml", language: "yaml", content: COMPOSE_BROKEN, editable: true },
            { path: "nginx.conf", language: "nginx", content: NGINX_BROKEN, editable: true },
          ],
          logs: [
            { name: "docker logs api", lines: API_CRASH },
            { name: "git log -p (last deploy)", lines: LAST_DEPLOY },
            { name: "docker ps -a", lines: ["NAMES   IMAGE        STATUS", "proxy   nginx:1.25   Up 21 minutes   0.0.0.0:80->80/tcp", "api     shop-api:3   Exited (1) 20 minutes ago", "db      postgres:16  Up 3 days"] },
          ],
          rules: [
            {
              id: "env",
              file: "docker-compose.yml",
              label: "The api receives the variable it requires",
              mustMatch: "^\\s+DATABASE_URL:\\s*[\"']?postgres://shop:secret@db:5432/shop",
              failLog: ["$ docker compose up -d   (simulated)", "api  | Loading configuration from environment", "api  | Error: missing required environment variable DATABASE_URL", "api exited with code 1"],
            },
            {
              id: "proxy-syntax",
              file: "nginx.conf",
              label: "nginx.conf is still a valid configuration",
              syntax: "nginx",
              failLog: ["$ nginx -t", "nginx: configuration file test failed"],
            },
            {
              id: "upstream",
              file: "nginx.conf",
              label: "The proxy forwards to the port the api listens on",
              mustMatch: "proxy_pass\\s+http://api:3000/?\\s*;",
              failLog: [
                "$ docker compose up -d   (simulated)",
                "api  | Connected to database at db:5432",
                "api  | Server listening on port 3000",
                "$ curl -I http://shop.curio.test",
                "HTTP/1.1 502 Bad Gateway",
                'proxy  | [error] connect() failed (111: Connection refused) while connecting to upstream, upstream: "http://api:8080/"',
              ],
            },
          ],
          successLog: [
            "$ docker compose config   (simulated)",
            "configuration is valid",
            "api  | Connected to database at db:5432",
            "api  | Server listening on port 3000",
            "proxy  | upstream http://api:3000 reachable",
            "Configuration is fixed. The running api container still has the old environment: it must be recreated.",
          ],
          successSummary: "Configuration fixed. The api container still has to be recreated.",
        },
        hints: [
          "The log names the exact variable the application expects. Does the Compose file provide a variable with that name?",
          "Open the last deploy's diff. It renamed something the application still reads under the old name.",
          "The same commit touched nginx.conf. Compare its port with the one the api logs say it listens on.",
        ],
        solution: {
          explanation:
            "The cleanup commit renamed DATABASE_URL to DB_URL, but shop-api 3.0.0 still reads DATABASE_URL, so it exits at startup. The same commit changed the proxy's upstream from 3000 to 8080. Both lines must be restored.",
          submission: {
            type: "files",
            files: {
              "docker-compose.yml": COMPOSE_BROKEN.replace("DB_URL", "DATABASE_URL"),
              "nginx.conf": NGINX_BROKEN.replace("8080", "3000"),
            },
          },
        },
        xp: 50,
        skills: ["incident-response", "reverse-proxy"],
      },
      {
        id: "recover",
        title: "Stage 3: Recover",
        kind: "challenge",
        concept: ["Environment variables and ports are fixed when a container is created. A corrected config file changes nothing until the container is replaced."],
        instruction:
          "Bring the api back by hand: it must run on shopnet with a correct DATABASE_URL, and answer on http://localhost:8080 so you can test it before the proxy sends customers to it.",
        activity: {
          type: "docker-lab",
          env: {
            user: "oncall",
            host: "prod-01",
            cwd: "/srv/shop",
            fs: [],
            docker: {
              registry: { "shop-api:3": SHOP_API_V3, "postgres:16": POSTGRES, "nginx:1.25": NGINX },
              builds: [],
              images: ["shop-api:3", "postgres:16", "nginx:1.25"],
              networks: ["shopnet"],
              volumes: ["pgdata"],
              containers: [
                { name: "proxy", image: "nginx:1.25", status: "running", ports: [{ host: 80, container: 80 }], env: {}, networks: ["shopnet"], volumes: [], logs: NGINX.startLog },
                { name: "api", image: "shop-api:3", status: "exited", ports: [], env: { DB_URL: "postgres://shop:secret@db:5432/shop" }, networks: ["shopnet"], volumes: [], logs: API_CRASH },
                { name: "db", image: "postgres:16", status: "running", ports: [], env: { POSTGRES_PASSWORD: "secret" }, networks: ["shopnet"], volumes: [{ source: "pgdata", target: "/var/lib/postgresql/data" }], logs: POSTGRES.startLog },
              ],
            },
          },
          probePort: 8080,
          checks: [
            { kind: "docker.container", label: "api is running on shopnet", name: "api", status: "running", network: "shopnet" },
            { kind: "docker.container", label: "api has DATABASE_URL set", name: "api", envKey: "DATABASE_URL" },
            { kind: "docker.reachable", label: "http://localhost:8080 answers from the host", port: 8080 },
            { kind: "docker.container", label: "The database was left running", name: "db", status: "running" },
          ],
        },
        hints: [
          "Starting the old api container again will not help: it still carries the wrong variable name.",
          "A container name can only be used once. Remove the dead api container before creating its replacement.",
          "Run shop-api:3 as api on shopnet, publish 8080 to 3000, and set DATABASE_URL=postgres://shop:secret@db:5432/shop.",
        ],
        solution: {
          explanation:
            "The dead container is removed and a new one is created with the correct environment, on the same network as db so the name resolves, with port 3000 published on 8080 for a direct test. The database and its volume are never touched.",
          submission: {
            type: "docker-lab",
            commands: ["docker rm api", "docker run -d --name api --network shopnet -p 8080:3000 -e DATABASE_URL=postgres://shop:secret@db:5432/shop shop-api:3"],
          },
        },
        xp: 50,
        skills: ["incident-response", "docker-containers", "docker-networking"],
      },
      {
        id: "verify",
        title: "Stage 4: Verify from the outside",
        kind: "challenge",
        concept: ["A fix is not done when the container is green. It is done when a customer's request makes the whole round trip."],
        instruction: "During the outage, automation reacted to the failing service. Send a request as a customer would, and undo whatever still stands in its way.",
        activity: {
          type: "network",
          domain: "shop.curio.test",
          truth: { lbIp: "203.0.113.10", appPort: "3000", dbHost: "db.internal" },
          knobs: [
            {
              id: "dnsRecord",
              label: "A record for shop.curio.test",
              stage: "dns",
              options: [
                { value: "203.0.113.10", label: "203.0.113.10 (load balancer)" },
                { value: "198.51.100.99", label: "198.51.100.99 (static maintenance page)" },
              ],
            },
            {
              id: "firewall",
              label: "Inbound rule for port 443",
              stage: "firewall",
              options: [
                { value: "closed", label: "Deny (emergency lockdown)" },
                { value: "open", label: "Allow" },
              ],
            },
            {
              id: "healthyTargets",
              label: "Load balancer target pool",
              stage: "loadbalancer",
              options: [
                { value: "0", label: "prod-01 drained (0 healthy targets)" },
                { value: "1", label: "prod-01 in rotation (1 healthy target)" },
              ],
            },
          ],
          initial: { dnsRecord: "198.51.100.99", firewall: "closed", healthyTargets: "0", proxyUpstream: "3000", dbHost: "db.internal" },
        },
        hints: [
          "Send the request first. Three separate safety measures were applied during the outage.",
          "Work from the outside in: name resolution, then the firewall, then the load balancer.",
          "Point DNS back at the load balancer, allow 443, and put prod-01 back into rotation.",
        ],
        solution: {
          explanation: "The incident automation had moved DNS to a maintenance page, locked down port 443 and drained the server from the load balancer. Each has to be reversed before real traffic reaches the repaired service.",
          submission: { type: "network", config: { dnsRecord: "203.0.113.10", firewall: "open", healthyTargets: "1" } },
        },
        xp: 40,
        skills: ["incident-response", "dns", "ports-firewalls"],
      },
      {
        id: "ship-fix",
        title: "Stage 5: Make it stick",
        kind: "challenge",
        concept: ["You fixed production by hand. If the repository still holds the broken config, the next deploy breaks it again."],
        instruction: "Order the steps that turn a manual hotfix into a permanent one.",
        activity: {
          type: "ordering",
          prompt: "Arrange the steps from first to last.",
          items: [
            { id: "merge", label: "Merge into main after a teammate reviews it", detail: "Review" },
            { id: "deploy", label: "Deploy from main and watch health checks and logs", detail: "Release" },
            { id: "branch", label: "Create a branch named fix/restore-config", detail: "git checkout -b" },
            { id: "postmortem", label: "Write down what happened and how to prevent it", detail: "Postmortem" },
            { id: "commit", label: "Commit the corrected Compose file and nginx.conf", detail: "git commit" },
            { id: "ci", label: "The pipeline builds the image and runs the tests", detail: "CI" },
          ],
          solution: ["branch", "commit", "ci", "merge", "deploy", "postmortem"],
        },
        hints: ["It is the feature workflow from Git Grove, with automation in the middle.", "The pipeline runs on the branch before anything reaches main. Reflection comes after the system is stable."],
        solution: {
          explanation: "Branch, commit, let CI prove the change, merge after review, deploy from main while watching it, then write the postmortem so the same rename cannot slip through again.",
          submission: { type: "ordering", order: ["branch", "commit", "ci", "merge", "deploy", "postmortem"] },
        },
        xp: 30,
        skills: ["incident-response", "git-branching"],
      },
    ],
  },
];

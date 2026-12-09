import type { FsSeed, ImageSpec, Mission } from "../types";

export const SHOP_API_V1: ImageSpec = {
  port: 3000,
  requiredEnv: [],
  needsPeer: null,
  startLog: ["> shop-api@1.0.0 start", "> node server.js", "Server listening on port 3000"],
  crashLog: [],
  response: '{"status":"ok","service":"shop-api"}',
};

export const SHOP_API_DB: ImageSpec = {
  port: 3000,
  requiredEnv: ["DATABASE_URL"],
  needsPeer: "db",
  startLog: ["> node server.js", "Connected to database at db:5432", "Server listening on port 3000"],
  crashLog: ["> node server.js", "Connecting to database..."],
  response: '{"status":"ok","service":"shop-api","database":"connected"}',
};

export const POSTGRES: ImageSpec = {
  port: 5432,
  requiredEnv: ["POSTGRES_PASSWORD"],
  needsPeer: null,
  startLog: ["PostgreSQL init process complete; ready for start up.", "database system is ready to accept connections"],
  crashLog: ["Error: Database is uninitialized and superuser password is not specified."],
  response: "",
};

const SERVER_JS = `const http = require("http");

const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ status: "ok", service: "shop-api" }));
});

server.listen(3000, () => console.log("Server listening on port 3000"));
`;

const PACKAGE_JSON = `{
  "name": "shop-api",
  "version": "1.0.0",
  "scripts": { "start": "node server.js" },
  "dependencies": {}
}
`;

const DOCKERFILE_STARTER = `FROM
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE
CMD
`;

const DOCKERFILE_DONE = `FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
`;

const PROJECT = "/home/dev/shop-api";

const PROJECT_FS: FsSeed[] = [
  { path: `${PROJECT}/Dockerfile`, type: "file", content: DOCKERFILE_DONE },
  { path: `${PROJECT}/server.js`, type: "file", content: SERVER_JS },
  { path: `${PROJECT}/package.json`, type: "file", content: PACKAGE_JSON },
];

const COMPOSE_BROKEN = `services:
  api:
    image: shop-api:2
    restart: always
    ports:
      - "8080:3000"
    environment:
      DATABASE_URL: postgres://shop:secret@localhost:5432/shop

  db:
    image: postgres:16
    environment:
      POSTGRES_USER: shop
      POSTGRES_PASSWORD: secret
      POSTGRES_DB: shop
`;

const COMPOSE_FIXED = `services:
  api:
    image: shop-api:2
    restart: always
    depends_on:
      - db
    ports:
      - "8080:3000"
    environment:
      DATABASE_URL: postgres://shop:secret@db:5432/shop

  db:
    image: postgres:16
    environment:
      POSTGRES_USER: shop
      POSTGRES_PASSWORD: secret
      POSTGRES_DB: shop
`;

const CRASH_LOGS = [
  "api-1  | > node server.js",
  "api-1  | Connecting to postgres://shop:***@localhost:5432/shop",
  "api-1  | Error: connect ECONNREFUSED 127.0.0.1:5432",
  "api-1  |     at TCPConnectWrap.afterConnect [as oncomplete] (node:net:1595:16)",
  "api-1 exited with code 1",
  "api-1  | > node server.js",
  "api-1  | Connecting to postgres://shop:***@localhost:5432/shop",
  "api-1  | Error: connect ECONNREFUSED 127.0.0.1:5432",
  "api-1 exited with code 1",
];

export const DOCKER_MISSIONS: Mission[] = [
  {
    id: "docker-first-container",
    universeId: "devops",
    territoryId: "container-city",
    title: "Your First Docker Container",
    kind: "mission",
    story:
      "You have developed a Node.js application. It works on your laptop, but the production server has a different Node version and behaves differently. Your team needs a reliable way to package the app with everything it needs, and run it the same way everywhere.",
    objectives: [
      "Explain how a Dockerfile, an image and a container relate",
      "Write a Dockerfile for a Node.js service",
      "Build an image and run a container from it",
      "Publish a container port so the host can reach it",
    ],
    difficulty: "beginner",
    estimatedMinutes: 15,
    prerequisites: ["linux-deploy-script", "net-request-journey"],
    completionXp: 50,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "recipe-to-running",
        title: "From recipe to running process",
        kind: "discover",
        concept: [
          "An image is a read-only package: your code, its dependencies, and a small slice of an operating system. A container is a running process started from an image, isolated from everything else on the machine.",
          "One image can start many identical containers. That is why \"it works on my machine\" stops being a problem: the machine travels with the app.",
        ],
        instruction: "Arrange the path from source code to an app you can open in a browser.",
        activity: {
          type: "ordering",
          prompt: "Arrange the steps from first to last.",
          items: [
            { id: "run", label: "docker run starts a container from the image", detail: "A live, isolated process" },
            { id: "dockerfile", label: "Write a Dockerfile next to the source code", detail: "The recipe" },
            { id: "publish", label: "A published port lets the host reach the container", detail: "-p host:container" },
            { id: "build", label: "docker build executes the recipe", detail: "Produces layers" },
            { id: "image", label: "The result is stored as a tagged image", detail: "Read-only template" },
          ],
          solution: ["dockerfile", "build", "image", "run", "publish"],
        },
        hints: ["Build comes before run: you cannot start a container without an image.", "Publishing a port is part of running, so it comes last."],
        solution: {
          explanation: "A Dockerfile is built into an image, the image is stored under a tag, a container is started from it, and a published port connects it to the host.",
          submission: { type: "ordering", order: ["dockerfile", "build", "image", "run", "publish"] },
        },
        xp: 15,
        skills: ["docker-images"],
      },
      {
        id: "write-dockerfile",
        title: "Write the recipe",
        kind: "practice",
        concept: [
          "Each Dockerfile instruction creates a layer. FROM picks the base image, COPY adds files, RUN executes a command at build time, EXPOSE documents the port the app listens on, and CMD is the process the container starts.",
          "Docker caches layers. Copying package.json and installing dependencies before copying the rest means a code change does not reinstall everything.",
        ],
        instruction: "Three instructions are incomplete. Read server.js and package.json, then finish the Dockerfile.",
        activity: {
          type: "files",
          mode: "code",
          symptom: "",
          files: [
            { path: "Dockerfile", language: "dockerfile", content: DOCKERFILE_STARTER, editable: true },
            { path: "server.js", language: "text", content: SERVER_JS, editable: false },
            { path: "package.json", language: "json", content: PACKAGE_JSON, editable: false },
          ],
          logs: [],
          rules: [
            {
              id: "from",
              file: "Dockerfile",
              label: "FROM uses an official Node.js base image",
              mustMatch: "^FROM\\s+node(:[\\w.-]+)?\\s*$",
              failLog: ["ERROR: failed to solve: the base image must provide Node.js to run server.js"],
            },
            {
              id: "order",
              file: "Dockerfile",
              label: "Dependencies are installed before the source is copied",
              mustMatch: "COPY\\s+package[\\s\\S]*RUN\\s+npm\\s+(install|ci)[\\s\\S]*COPY\\s+\\.\\s+\\.",
              failLog: ["The build would work, but every code change would reinstall all dependencies."],
            },
            {
              id: "expose",
              file: "Dockerfile",
              label: "EXPOSE documents the port the server listens on",
              mustMatch: "^EXPOSE\\s+3000\\s*$",
              failLog: ["EXPOSE should name the port from server.listen(...) in server.js."],
            },
            {
              id: "cmd",
              file: "Dockerfile",
              label: "CMD starts the server",
              mustMatch: "^CMD\\s+(\\[\\s*\"node\"\\s*,\\s*\"server\\.js\"\\s*\\]|node\\s+server\\.js|\\[\\s*\"npm\"\\s*,\\s*\"start\"\\s*\\]|npm\\s+start)\\s*$",
              failLog: ["The container would start and exit immediately: CMD does not launch server.js."],
            },
          ],
          successLog: [
            "$ docker build -t shop-api .   (simulated)",
            " => [1/5] FROM node",
            " => [2/5] WORKDIR /app",
            " => [3/5] COPY package*.json ./",
            " => [4/5] RUN npm install",
            " => [5/5] COPY . .",
            " => naming to docker.io/library/shop-api",
          ],
        },
        hints: [
          "The app is JavaScript run by Node.js. Official images are named after the runtime, optionally with a version tag such as node:20-alpine.",
          "server.js calls server.listen with a port number. That is the port to EXPOSE.",
          "package.json already defines how to start: CMD [\"node\", \"server.js\"] or CMD [\"npm\", \"start\"].",
        ],
        solution: {
          explanation:
            "FROM node:20-alpine provides the runtime. EXPOSE 3000 matches server.listen(3000). CMD [\"node\", \"server.js\"] is the long-running process. Dependencies are installed before COPY . . so the cached layer survives code changes.",
          submission: { type: "files", files: { Dockerfile: DOCKERFILE_DONE } },
        },
        xp: 30,
        skills: ["dockerfile"],
      },
      {
        id: "build-and-run",
        title: "Build it, run it",
        kind: "practice",
        concept: [
          "docker build -t shop-api . reads the Dockerfile in the current folder and stores the result as an image tagged shop-api. docker run starts a container from an image; --name gives it a name you can refer to, and -d runs it in the background.",
        ],
        instruction: "Use the Docker lab to build an image tagged shop-api, then start a container named web from it.",
        activity: {
          type: "docker-lab",
          env: {
            user: "dev",
            host: "laptop",
            cwd: PROJECT,
            fs: PROJECT_FS,
            docker: { registry: {}, builds: [{ context: PROJECT, spec: SHOP_API_V1 }], images: [], containers: [], networks: [], volumes: [] },
          },
          probePort: 8080,
          checks: [
            { kind: "docker.image", label: "An image tagged shop-api exists", tag: "shop-api" },
            { kind: "docker.container", label: "A container named web is running from it", name: "web", image: "shop-api", status: "running" },
          ],
        },
        hints: [
          "Start with the Build panel. The tag is the name you will use to run the image.",
          "In the Run panel, pick the image you built and set the container name to web.",
          "The equivalent commands are docker build -t shop-api . and docker run -d --name web shop-api.",
        ],
        solution: {
          explanation: "Building produces the shop-api image. Running it creates a container: a live process with its own filesystem and network, started from that image.",
          submission: { type: "docker-lab", commands: ["docker build -t shop-api .", "docker run -d --name web shop-api"] },
        },
        xp: 25,
        skills: ["docker-images", "docker-containers"],
      },
      {
        id: "missing-port",
        title: "Running, but unreachable",
        kind: "challenge",
        concept: [
          "A container has its own network. Port 3000 inside the container is not port 3000 on your laptop. Until a port is published, nothing outside the container can connect to it.",
        ],
        instruction:
          "Your application is running internally, but your browser cannot access it at http://localhost:8080. Identify the missing configuration and fix it.",
        activity: {
          type: "docker-lab",
          env: {
            user: "dev",
            host: "laptop",
            cwd: PROJECT,
            fs: PROJECT_FS,
            docker: {
              registry: { "shop-api": SHOP_API_V1 },
              builds: [{ context: PROJECT, spec: SHOP_API_V1 }],
              images: ["shop-api"],
              containers: [{ name: "web", image: "shop-api", status: "running", ports: [], env: {}, networks: ["bridge"], volumes: [], logs: SHOP_API_V1.startLog }],
              networks: [],
              volumes: [],
            },
          },
          probePort: 8080,
          checks: [{ kind: "docker.reachable", label: "http://localhost:8080 answers from the host", port: 8080 }],
        },
        hints: [
          "Open the browser probe, then look at the diagram. Is there any line between the host and the container?",
          "Ports are chosen when a container is created. You cannot add one to a running container: remove it and run a new one.",
          "Publish host port 8080 to container port 3000. The command form is docker run -d --name web -p 8080:3000 shop-api.",
        ],
        solution: {
          explanation:
            "The container was started without -p, so its port 3000 was never connected to the host. Port mappings are fixed at creation, so the fix is to remove the container and run it again with -p 8080:3000: host port first, container port second.",
          submission: { type: "docker-lab", commands: ["docker rm -f web", "docker run -d --name web -p 8080:3000 shop-api"] },
        },
        xp: 35,
        skills: ["docker-containers"],
      },
    ],
  },
  {
    id: "docker-crash-loop",
    universeId: "devops",
    territoryId: "container-city",
    title: "The Container That Keeps Restarting",
    kind: "mission",
    story:
      "Version 2 of the API talks to a database. On your laptop, without Docker, it worked. In Docker Compose the api container starts, dies, and starts again, forever. The database container looks perfectly healthy.",
    objectives: [
      "Find stopped containers and read their logs",
      "Explain what localhost means inside a container",
      "Fix service-to-service configuration in a Compose file",
    ],
    difficulty: "intermediate",
    estimatedMinutes: 14,
    prerequisites: ["docker-first-container"],
    completionXp: 50,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "look",
        title: "Look before you touch",
        kind: "practice",
        concept: [
          "docker ps shows only running containers, which hides exactly the ones you care about during an outage. docker ps -a shows everything, with exit codes. docker logs prints what a container wrote before it died.",
        ],
        instruction: "Find the failing container and read what it said before it exited.",
        activity: {
          type: "terminal",
          env: {
            user: "dev",
            host: "laptop",
            cwd: "/home/dev/shop",
            fs: [{ path: "/home/dev/shop/docker-compose.yml", type: "file", content: COMPOSE_BROKEN }],
            docker: {
              registry: { "shop-api:2": SHOP_API_DB, "postgres:16": POSTGRES },
              builds: [],
              images: ["shop-api:2", "postgres:16"],
              networks: ["shop_default"],
              volumes: [],
              containers: [
                {
                  name: "shop-api-1",
                  image: "shop-api:2",
                  status: "exited",
                  ports: [{ host: 8080, container: 3000 }],
                  env: { DATABASE_URL: "postgres://shop:secret@localhost:5432/shop" },
                  networks: ["shop_default"],
                  volumes: [],
                  logs: ["> node server.js", "Connecting to postgres://shop:***@localhost:5432/shop", "Error: connect ECONNREFUSED 127.0.0.1:5432", "    at TCPConnectWrap.afterConnect [as oncomplete] (node:net:1595:16)"],
                },
                {
                  name: "shop-db-1",
                  image: "postgres:16",
                  status: "running",
                  ports: [],
                  env: { POSTGRES_PASSWORD: "secret" },
                  networks: ["shop_default"],
                  volumes: [],
                  logs: POSTGRES.startLog,
                },
              ],
            },
          },
          suggestions: ["docker ps", "docker ps -a", "cat docker-compose.yml"],
          checks: [
            { kind: "event", label: "List every container, including stopped ones", name: "docker.ps.all" },
            { kind: "event", label: "Read the logs of the failing container", name: "docker.logs:shop-api-1" },
          ],
        },
        hints: [
          "docker ps only shows one container. Where is the other one?",
          "docker ps -a includes stopped containers and their exit codes.",
          "docker logs takes a container name: docker logs shop-api-1.",
        ],
        solution: {
          explanation: "docker ps -a reveals shop-api-1 with Exited (1). Its logs end with ECONNREFUSED 127.0.0.1:5432: the app tried to reach a database on its own loopback address.",
          submission: { type: "terminal", commands: ["docker ps -a", "docker logs shop-api-1"] },
        },
        xp: 25,
        skills: ["container-debugging"],
      },
      {
        id: "fix-compose",
        title: "Fix the configuration",
        kind: "challenge",
        concept: [
          "Every container has its own localhost. Inside the api container, 127.0.0.1 is the api container, and no database runs there.",
          "Compose puts all services of a project on one network and gives each a DNS name equal to its service name.",
        ],
        instruction: "Edit docker-compose.yml until the api stays up. Apply your change to run the stack again and read the new output.",
        activity: {
          type: "files",
          mode: "debug",
          symptom: "docker compose ps shows api restarting every few seconds. db is Up.",
          files: [{ path: "docker-compose.yml", language: "yaml", content: COMPOSE_BROKEN, editable: true }],
          logs: [
            { name: "docker compose logs", lines: CRASH_LOGS },
            {
              name: "docker compose ps",
              lines: ["NAME          IMAGE         STATUS", "shop-api-1    shop-api:2    Restarting (1) 3 seconds ago", "shop-db-1     postgres:16   Up 4 minutes"],
            },
          ],
          rules: [
            {
              id: "host",
              file: "docker-compose.yml",
              label: "The api reaches the database by its service name",
              mustMatch: "DATABASE_URL:\\s*[\"']?postgres://shop:secret@db:5432/shop",
              failLog: [
                "$ docker compose up -d   (simulated)",
                "api-1  | Connecting to database...",
                "api-1  | Error: connect ECONNREFUSED or ENOTFOUND: no PostgreSQL server answered at the host in DATABASE_URL",
                "api-1 exited with code 1",
                "api-1  | Restarting (1)",
              ],
            },
            {
              id: "order",
              file: "docker-compose.yml",
              label: "The api starts after the database",
              mustMatch: "depends_on:\\s*(\\[\\s*db\\s*\\]|\\n\\s+-\\s*db\\b|\\n\\s+db:)",
              failLog: [
                "$ docker compose up -d   (simulated)",
                "api-1  | Connecting to postgres://shop:***@db:5432/shop",
                "api-1  | Error: connect ECONNREFUSED 172.18.0.2:5432",
                "api-1 exited with code 1",
                "db-1   | database system is ready to accept connections",
                "api-1  | Connected to database at db:5432 (after 2 restarts)",
                "The name resolves now, but api and db start at the same moment and api loses the race.",
                "It only recovers because restart: always retries. Tell Compose which service this one depends on.",
              ],
            },
          ],
          successLog: [
            "$ docker compose up -d   (simulated)",
            " Container shop-db-1   Started",
            " Container shop-api-1  Started",
            "api-1  | Connected to database at db:5432",
            "api-1  | Server listening on port 3000",
            "$ docker compose ps",
            "shop-api-1    shop-api:2    Up 12 seconds    0.0.0.0:8080->3000/tcp",
            "shop-db-1     postgres:16   Up 13 seconds",
          ],
        },
        hints: [
          "The log names the address the app tried: 127.0.0.1:5432. Whose 127.0.0.1 is that?",
          "On a Compose network, a service is reachable by its service name. The database service is called db.",
          "After the host is fixed, read the new output. Compose has a depends_on key that lists the services to start first.",
        ],
        solution: {
          explanation:
            "localhost inside the api container is the api container. The database is another container, reachable as db on the Compose network. Adding depends_on makes Compose start db first, so the api does not need a crash and a restart to connect.",
          submission: { type: "files", files: { "docker-compose.yml": COMPOSE_FIXED } },
        },
        xp: 40,
        skills: ["container-debugging", "docker-networking"],
      },
      {
        id: "symptoms",
        title: "Read the status column",
        kind: "practice",
        concept: ["The STATUS column of docker ps is a compressed diagnosis. Learn to read it and you often know the cause before opening a single log."],
        instruction: "Match each symptom to its most likely cause.",
        activity: {
          type: "matching",
          prompt: "Pick a symptom, then pick the cause.",
          pairs: [
            { id: "exit1", left: "Exited (1)", right: "The main process crashed with an error", explain: "A non-zero exit code means failure. The logs say why." },
            { id: "exit0", left: "Exited (0)", right: "The main process finished its work and stopped normally", explain: "Expected for one-off jobs. Wrong for a server, whose CMD should keep running." },
            { id: "exit137", left: "Exited (137)", right: "The process was killed, often for using too much memory", explain: "137 is 128 + 9: the process received SIGKILL." },
            { id: "restarting", left: "Restarting (1)", right: "A restart policy keeps relaunching a process that keeps crashing", explain: "The policy hides the crash but does not fix it." },
            { id: "noport", left: "Up, but the PORTS column is empty", right: "The app runs, but no port is published to the host", explain: "Published ports appear as 0.0.0.0:8080->3000/tcp." },
          ],
        },
        hints: ["Zero is the only exit code that means success.", "Codes above 128 mean the process was stopped by a signal."],
        solution: {
          explanation: "Exit 1 is a crash, exit 0 a normal finish, 137 a kill signal, Restarting a crash loop behind a restart policy, and an empty PORTS column an unpublished container.",
          submission: { type: "matching", matches: { exit1: "exit1", exit0: "exit0", exit137: "exit137", restarting: "restarting", noport: "noport" } },
        },
        xp: 15,
        skills: ["container-debugging"],
      },
    ],
  },
  {
    id: "docker-data-survives",
    universeId: "devops",
    territoryId: "container-city",
    title: "Data That Survives",
    kind: "mission",
    story:
      "Last week someone ran docker rm on the database container to \"clean up\". Every order placed that day vanished with it. You are rebuilding the stack by hand so that it can never happen again.",
    objectives: [
      "Design which components may talk to each other",
      "Connect containers with a user-defined network",
      "Keep database files in a named volume",
    ],
    difficulty: "intermediate",
    estimatedMinutes: 15,
    prerequisites: ["docker-crash-loop"],
    completionXp: 50,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "design",
        title: "Draw the boundaries",
        kind: "discover",
        concept: [
          "Good architecture is mostly about what is not connected. Each component should accept traffic only from the layer directly in front of it. Fewer paths means fewer things to secure and fewer things to break.",
        ],
        instruction: "Connect the components so a customer can use the shop. Click a component, then the component it sends requests to.",
        activity: {
          type: "architecture",
          prompt: "Draw each connection from the component that starts the conversation.",
          nodes: [
            { id: "browser", label: "Browser", role: "Customer on the internet", x: 10, y: 50 },
            { id: "proxy", label: "Reverse proxy", role: "nginx, the only public entry point", x: 36, y: 50 },
            { id: "api", label: "API", role: "shop-api container", x: 62, y: 50 },
            { id: "db", label: "PostgreSQL", role: "Orders and customers", x: 88, y: 24 },
            { id: "cache", label: "Redis", role: "Sessions and cached pages", x: 88, y: 76 },
          ],
          required: [
            { from: "browser", to: "proxy", why: "Customers enter through one public door that terminates TLS." },
            { from: "proxy", to: "api", why: "The proxy forwards requests to the application over the private network." },
            { from: "api", to: "db", why: "Only the application reads and writes business data." },
            { from: "api", to: "cache", why: "The application stores sessions and cached results." },
          ],
          forbidden: [
            { from: "browser", to: "db", why: "A database must never be reachable from the internet. Anyone could try passwords against it." },
            { from: "browser", to: "api", why: "Exposing the API directly bypasses the proxy, which is where TLS, rate limits and logging live." },
            { from: "browser", to: "cache", why: "Redis has no business being public. Exposed caches are a classic source of data leaks." },
            { from: "proxy", to: "db", why: "The proxy forwards HTTP. It does not speak to the database; only the application does." },
            { from: "proxy", to: "cache", why: "The proxy forwards HTTP to the application and nothing else." },
          ],
        },
        hints: [
          "The customer should be able to reach exactly one component.",
          "Follow one request: it enters at the proxy, is handled by the API, which asks other services for data.",
          "Four connections are enough: browser to proxy, proxy to API, API to PostgreSQL, API to Redis.",
        ],
        solution: {
          explanation: "One public entry point, one application layer, and data stores reachable only from the application.",
          submission: { type: "architecture", edges: [["browser", "proxy"], ["proxy", "api"], ["api", "db"], ["api", "cache"]] },
        },
        xp: 25,
        skills: ["docker-networking"],
      },
      {
        id: "build-stack",
        title: "Build the stack by hand",
        kind: "challenge",
        concept: [
          "Containers on the default bridge network cannot find each other by name. On a network you create yourself, Docker runs a DNS server: a container named db is reachable as db.",
          "A container's filesystem is deleted with the container. A named volume lives outside any container. Mount it where the database keeps its files, and the data outlives every replacement.",
        ],
        instruction:
          "Create a network named shopnet. Run PostgreSQL on it as db, with a volume mounted at /var/lib/postgresql/data. Then run shop-api:2 on the same network as api, reachable at http://localhost:8080.",
        activity: {
          type: "docker-lab",
          env: {
            user: "dev",
            host: "laptop",
            cwd: "/home/dev",
            fs: [],
            docker: {
              registry: { "shop-api:2": SHOP_API_DB, "postgres:16": POSTGRES },
              builds: [],
              images: ["shop-api:2"],
              containers: [],
              networks: [],
              volumes: [],
            },
          },
          probePort: 8080,
          checks: [
            { kind: "docker.network", label: "Network shopnet exists", name: "shopnet" },
            { kind: "docker.container", label: "db is running on shopnet", name: "db", status: "running", network: "shopnet" },
            { kind: "docker.container", label: "db keeps its data in a volume", name: "db", volumeTarget: "/var/lib/postgresql/data" },
            { kind: "docker.container", label: "api is running on shopnet", name: "api", status: "running", network: "shopnet" },
            { kind: "docker.reachable", label: "http://localhost:8080 answers from the host", port: 8080 },
          ],
        },
        hints: [
          "Order matters: the network first, then db, then api. If a container exits, open its logs. Each image says which environment variable it is missing.",
          "postgres:16 needs POSTGRES_PASSWORD. shop-api:2 needs DATABASE_URL and a running container named db on a shared network.",
          "For api: network shopnet, port 8080 to 3000, and DATABASE_URL=postgres://shop:secret@db:5432/shop.",
        ],
        solution: {
          explanation:
            "The user-defined network gives both containers DNS, so the api can use db as a host name. The volume pgdata holds PostgreSQL's data directory, so removing and recreating the db container keeps every row.",
          submission: {
            type: "docker-lab",
            commands: [
              "docker network create shopnet",
              "docker run -d --name db --network shopnet -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=secret postgres:16",
              "docker run -d --name api --network shopnet -p 8080:3000 -e DATABASE_URL=postgres://shop:secret@db:5432/shop shop-api:2",
            ],
          },
        },
        xp: 45,
        skills: ["docker-networking", "docker-volumes"],
      },
    ],
  },
];

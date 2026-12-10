import type { Mission, NetworkKnob } from "../types";

const TRUTH = { lbIp: "203.0.113.10", appPort: "3000", dbHost: "db.internal" };

const DNS_KNOB: NetworkKnob = {
  id: "dnsRecord",
  label: "A record for shop.curio.test",
  stage: "dns",
  options: [
    { value: "", label: "No record" },
    { value: "198.51.100.7", label: "198.51.100.7 (previous hosting provider)" },
    { value: "10.0.4.21", label: "10.0.4.21 (app server, private address)" },
    { value: "203.0.113.10", label: "203.0.113.10 (load balancer, public address)" },
  ],
};

const FIREWALL_KNOB: NetworkKnob = {
  id: "firewall",
  label: "Inbound rule for port 443",
  stage: "firewall",
  options: [
    { value: "closed", label: "Deny" },
    { value: "open", label: "Allow" },
  ],
};

const NGINX_BROKEN = `server {
    listen 80;
    server_name shop.curio.test;

    location / {
        proxy_set_header Host $host;
        proxy_pass http://127.0.0.1:8080;
    }
}
`;

const NGINX_ERROR_LOG = [
  '2025/03/21 03:02:11 [error] 912#912: *4417 connect() failed (111: Connection refused) while connecting to upstream, client: 198.51.100.23, server: shop.curio.test, request: "GET / HTTP/1.1", upstream: "http://127.0.0.1:8080/"',
  '2025/03/21 03:02:14 [error] 912#912: *4419 connect() failed (111: Connection refused) while connecting to upstream, client: 198.51.100.40, server: shop.curio.test, request: "GET /cart HTTP/1.1", upstream: "http://127.0.0.1:8080/cart"',
];

export const NETWORK_MISSIONS: Mission[] = [
  {
    id: "net-request-journey",
    universeId: "devops",
    territoryId: "network-nexus",
    title: "Where Did My Request Go?",
    kind: "mission",
    story:
      "The shop launches today at shop.curio.test. It works from inside the office network. From anywhere else, the page never loads. Somewhere between a customer's browser and your database, the request is getting lost.",
    objectives: [
      "Trace a request through DNS, firewall, load balancer, proxy, app and database",
      "Tell a timeout from a 502, a 503 and a 500",
      "Fix each hop by observing where the request stops",
    ],
    difficulty: "beginner",
    estimatedMinutes: 12,
    prerequisites: ["linux-first-shift"],
    completionXp: 40,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "outside-in",
        title: "Get the request to your door",
        kind: "discover",
        concept: [
          "Typing a name into a browser starts a chain. DNS turns the name into an IP address. The browser opens a connection to that address on a port: 443 for HTTPS. A firewall decides whether that connection is allowed in.",
          "If any link is missing, the browser never reaches your servers at all. There is no error page from you, because you never saw the request.",
        ],
        instruction: "Send a request and watch where it stops. Change one thing at a time until the request reaches the application.",
        activity: {
          type: "network",
          domain: "shop.curio.test",
          truth: TRUTH,
          knobs: [DNS_KNOB, FIREWALL_KNOB],
          initial: { dnsRecord: "", firewall: "closed", healthyTargets: "2", proxyUpstream: "3000", dbHost: "db.internal" },
        },
        hints: [
          "Press Send request before changing anything. The trace shows the first hop that fails.",
          "Customers on the internet can only reach public addresses. Addresses that start with 10. are private.",
          "Once DNS points at the load balancer, send again. The next failure is a different hop.",
        ],
        solution: {
          explanation:
            "The A record must point at the load balancer's public address, 203.0.113.10. The app server's 10.0.4.21 address is private and unreachable from the internet. Then the firewall must allow inbound 443, otherwise packets are dropped and the browser times out.",
          submission: { type: "network", config: { dnsRecord: "203.0.113.10", firewall: "open" } },
        },
        xp: 25,
        skills: ["dns", "ports-firewalls"],
      },
      {
        id: "status-codes",
        title: "What the server is telling you",
        kind: "practice",
        concept: [
          "Once a request reaches a server, the reply starts with a three-digit status code. The first digit is the category: 2 means success, 3 redirect, 4 the client asked for something wrong, 5 the server side failed.",
        ],
        instruction: "Match each status code to the situation that produces it.",
        activity: {
          type: "matching",
          prompt: "Pick a status code, then pick its meaning.",
          pairs: [
            { id: "200", left: "200 OK", right: "The request succeeded", explain: "The normal answer to a successful GET." },
            { id: "301", left: "301 Moved Permanently", right: "The resource lives at a new URL; go there instead", explain: "Used when moving from http to https, or to a new domain." },
            { id: "404", left: "404 Not Found", right: "The server is fine, but nothing exists at this path", explain: "A 4xx code: the request itself is the problem." },
            { id: "500", left: "500 Internal Server Error", right: "The application crashed while handling the request", explain: "The app received the request and failed, often on a bug or an unreachable dependency." },
            { id: "502", left: "502 Bad Gateway", right: "A proxy could not get a valid answer from the app behind it", explain: "The proxy is alive. The thing it forwards to is down or on the wrong port." },
            { id: "503", left: "503 Service Unavailable", right: "No healthy server is available to take the request right now", explain: "Common when every load balancer target fails its health check." },
          ],
        },
        hints: ["The 5xx codes differ by who failed: the app itself, the thing behind a proxy, or the whole pool.", "Gateway is another word for proxy."],
        solution: {
          explanation: "200 success, 301 permanent redirect, 404 missing path, 500 application error, 502 proxy got no valid upstream answer, 503 no healthy capacity.",
          submission: { type: "matching", matches: { "200": "200", "301": "301", "404": "404", "500": "500", "502": "502", "503": "503" } },
        },
        xp: 15,
        skills: ["http"],
      },
      {
        id: "inside-out",
        title: "Three failures deep",
        kind: "challenge",
        concept: ["Requests now reach your infrastructure, so failures come back as status codes. Each code points at a different layer."],
        instruction: "The site answers, but not with 200. Fix what the trace shows you, then send again. There is more than one problem.",
        activity: {
          type: "network",
          domain: "shop.curio.test",
          truth: TRUTH,
          knobs: [
            {
              id: "healthyTargets",
              label: "Load balancer health check",
              stage: "loadbalancer",
              options: [
                { value: "0", label: "GET /healthz on port 9000 (0 of 2 targets healthy)" },
                { value: "2", label: "GET /healthz on port 80 (2 of 2 targets healthy)" },
              ],
            },
            {
              id: "proxyUpstream",
              label: "Proxy forwards to 127.0.0.1 port",
              stage: "proxy",
              options: [
                { value: "8080", label: "8080" },
                { value: "5432", label: "5432" },
                { value: "3000", label: "3000" },
              ],
            },
            {
              id: "dbHost",
              label: "App DATABASE_HOST",
              stage: "database",
              options: [
                { value: "localhost", label: "localhost" },
                { value: "203.0.113.10", label: "203.0.113.10" },
                { value: "db.internal", label: "db.internal" },
              ],
            },
          ],
          initial: { dnsRecord: "203.0.113.10", firewall: "open", healthyTargets: "0", proxyUpstream: "8080", dbHost: "localhost" },
        },
        hints: [
          "Fix only the hop that fails, then send again. The next failure will have a different status code.",
          "A 502 names the port the proxy tried, and the port the app really listens on.",
          "The app and the database are on different machines. localhost on the app server is the app server itself.",
        ],
        solution: {
          explanation:
            "503: the health check probed a port nothing listens on, so the load balancer considered every target dead. 502: the proxy forwarded to 8080 while the app listens on 3000. 500: the app looked for the database on localhost, but it runs on db.internal.",
          submission: { type: "network", config: { healthyTargets: "2", proxyUpstream: "3000", dbHost: "db.internal" } },
        },
        xp: 35,
        skills: ["http", "ports-firewalls"],
      },
    ],
  },
  {
    id: "net-502",
    universeId: "devops",
    territoryId: "network-nexus",
    title: "The 502 at 3 a.m.",
    kind: "mission",
    story:
      "Your phone buzzes. The shop returns 502 Bad Gateway to every customer. Someone changed something yesterday afternoon, and the note in the handover channel only says \"small nginx cleanup\".",
    objectives: [
      "Reproduce an outage from the command line",
      "Find out which ports have a process listening",
      "Fix a reverse proxy that forwards to the wrong place",
    ],
    difficulty: "intermediate",
    estimatedMinutes: 12,
    prerequisites: ["net-request-journey", "linux-deploy-script"],
    completionXp: 50,
    version: 1,
    publication: "published",
    steps: [
      {
        id: "investigate",
        title: "Gather evidence",
        kind: "practice",
        concept: [
          "Before changing anything, collect facts. curl -I makes a request and prints only the status line and headers. ss -tlnp lists every TCP port with a process listening on it.",
          "A reverse proxy such as nginx keeps an error log. When it cannot reach the app, it writes down exactly which address it tried.",
        ],
        instruction: "You are on edge-01, the machine that runs both nginx and the app. Reproduce the error, find out what is listening, and read what nginx recorded.",
        activity: {
          type: "terminal",
          env: {
            user: "ops",
            host: "edge-01",
            cwd: "/home/ops",
            fs: [
              { path: "/etc/nginx/conf.d/shop.conf", type: "file", content: NGINX_BROKEN },
              { path: "/var/log/nginx/error.log", type: "file", content: `${NGINX_ERROR_LOG.join("\n")}\n` },
              { path: "/var/log/nginx/access.log", type: "file", content: '198.51.100.23 - - [21/Mar/2025:03:02:11 +0000] "GET / HTTP/1.1" 502 157\n' },
            ],
            net: {
              dns: { "shop.curio.test": "203.0.113.10" },
              http: { "http://shop.curio.test": { status: 502, statusText: "Bad Gateway", body: "<html><body><h1>502 Bad Gateway</h1></body></html>" } },
              listening: [
                { port: 22, process: "sshd", address: "0.0.0.0" },
                { port: 80, process: "nginx", address: "0.0.0.0" },
                { port: 3000, process: "node", address: "127.0.0.1" },
              ],
            },
          },
          suggestions: ["curl -I shop.curio.test", "ss -tlnp", "ls /var/log/nginx"],
          checks: [
            { kind: "event", label: "Reproduce the 502 with curl", name: "curl:http://shop.curio.test:502" },
            { kind: "event", label: "List the listening ports", name: "ss" },
            { kind: "event", label: "Read the nginx error log", name: "read:/var/log/nginx/error.log" },
          ],
        },
        hints: [
          "curl -I shop.curio.test shows the status line the customers are getting.",
          "ss -tlnp lists listening TCP ports with the process that owns each one.",
          "nginx logs live in /var/log/nginx. cat or tail the error log and look at the word upstream.",
        ],
        solution: {
          explanation: "curl confirms the 502. ss shows node listening on 3000. The error log shows nginx being refused on 127.0.0.1:8080. The proxy and the app disagree about the port.",
          submission: { type: "terminal", commands: ["curl -I shop.curio.test", "ss -tlnp", "cat /var/log/nginx/error.log"] },
        },
        xp: 30,
        skills: ["reverse-proxy", "reading-logs"],
      },
      {
        id: "fix-proxy",
        title: "Repair the proxy",
        kind: "challenge",
        concept: ["You have the evidence. Now make the smallest change that fixes the cause, and nothing else."],
        instruction: "Edit the nginx config so customers get the shop again. Apply the change to test it.",
        activity: {
          type: "files",
          mode: "debug",
          symptom: "curl -I http://shop.curio.test returns HTTP/1.1 502 Bad Gateway",
          files: [{ path: "/etc/nginx/conf.d/shop.conf", language: "nginx", content: NGINX_BROKEN, editable: true }],
          logs: [
            { name: "nginx error.log", lines: NGINX_ERROR_LOG },
            {
              name: "ss -tlnp",
              lines: [
                "State   Local Address:Port     Process",
                "LISTEN  0.0.0.0:22             sshd",
                "LISTEN  0.0.0.0:80             nginx",
                "LISTEN  127.0.0.1:3000         node",
              ],
            },
          ],
          rules: [
            {
              id: "syntax",
              file: "/etc/nginx/conf.d/shop.conf",
              label: "The config passes nginx -t",
              mustMatch: "proxy_pass\\s+\\S+\\s*;",
              syntax: "nginx",
              failLog: [
                "$ nginx -t",
                'nginx: [emerg] invalid number of arguments in "proxy_pass" directive in /etc/nginx/conf.d/shop.conf:7',
                "nginx: configuration file /etc/nginx/nginx.conf test failed",
              ],
            },
            {
              id: "upstream",
              file: "/etc/nginx/conf.d/shop.conf",
              label: "nginx forwards to the port the app listens on",
              mustMatch: "proxy_pass\\s+http://(127\\.0\\.0\\.1|localhost):3000/?\\s*;",
              failLog: [
                "$ nginx -t",
                "nginx: configuration file /etc/nginx/nginx.conf test is successful",
                "$ systemctl reload nginx",
                "$ curl -I http://shop.curio.test",
                "HTTP/1.1 502 Bad Gateway",
                "error.log: connect() failed (111: Connection refused) while connecting to upstream",
              ],
            },
          ],
          successLog: [
            "$ nginx -t",
            "nginx: configuration file /etc/nginx/nginx.conf test is successful",
            "$ systemctl reload nginx",
            "$ curl -I http://shop.curio.test",
            "HTTP/1.1 200 OK",
          ],
        },
        hints: [
          "Compare two facts you already have: the address in the error log, and the port node listens on.",
          "Only one line of the config mentions a port for the app.",
          "Change proxy_pass to http://127.0.0.1:3000; and keep the semicolon.",
        ],
        solution: {
          explanation:
            "The cleanup changed proxy_pass to port 8080, but the Node app listens on 3000. nginx was healthy and so was the app; they simply were not connected. Pointing proxy_pass back at 127.0.0.1:3000 restores the path.",
          submission: {
            type: "files",
            files: { "/etc/nginx/conf.d/shop.conf": NGINX_BROKEN.replace("8080", "3000") },
          },
        },
        xp: 40,
        skills: ["reverse-proxy", "http"],
      },
    ],
  },
];

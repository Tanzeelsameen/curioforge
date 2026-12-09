import type { NetworkActivity, NetworkStage } from "@/content/types";

export interface Hop {
  stage: NetworkStage;
  ok: boolean;
  title: string;
  detail: string;
}

export interface Trace {
  hops: Hop[];
  status: number;
  statusText: string;
  ok: boolean;
}

export const STAGE_LABELS: Record<NetworkStage, string> = {
  browser: "Browser",
  dns: "DNS resolver",
  firewall: "Firewall",
  loadbalancer: "Load balancer",
  proxy: "Reverse proxy",
  app: "App server",
  database: "Database",
};

export const STAGE_ORDER: NetworkStage[] = ["browser", "dns", "firewall", "loadbalancer", "proxy", "app", "database"];

function stop(hops: Hop[], status: number, statusText: string): Trace {
  return { hops, status, statusText, ok: false };
}

export function traceRequest(activity: NetworkActivity, config: Record<string, string>): Trace {
  const { domain, truth } = activity;
  const hops: Hop[] = [
    { stage: "browser", ok: true, title: `GET https://${domain}/`, detail: "The browser needs an IP address before it can open a connection, so it asks DNS first." },
  ];
  const record = config.dnsRecord ?? "";
  if (!record) {
    hops.push({ stage: "dns", ok: false, title: "NXDOMAIN", detail: `No A record exists for ${domain}. The browser has nowhere to connect and shows "This site can't be reached".` });
    return stop(hops, 0, "DNS_PROBE_FINISHED_NXDOMAIN");
  }
  hops.push({ stage: "dns", ok: true, title: `${domain} -> ${record}`, detail: "The resolver answers with the A record. The browser now opens a TCP connection to that address on port 443." });
  if (record !== truth.lbIp) {
    hops.push({ stage: "firewall", ok: false, title: "Connection timed out", detail: `${record} is not the load balancer. Packets go to a machine that never answers on port 443.` });
    return stop(hops, 0, "ERR_CONNECTION_TIMED_OUT");
  }
  if (config.firewall !== "open") {
    hops.push({ stage: "firewall", ok: false, title: "Port 443 blocked", detail: "The firewall silently drops inbound packets on 443. Nothing replies, so the browser waits until it times out." });
    return stop(hops, 0, "ERR_CONNECTION_TIMED_OUT");
  }
  hops.push({ stage: "firewall", ok: true, title: "443/tcp allowed", detail: "The inbound rule lets HTTPS through to the load balancer." });
  if (Number(config.healthyTargets ?? "0") < 1) {
    hops.push({ stage: "loadbalancer", ok: false, title: "503 Service Unavailable", detail: "The load balancer accepted the request but has no healthy target to forward it to." });
    return stop(hops, 503, "Service Unavailable");
  }
  hops.push({ stage: "loadbalancer", ok: true, title: `${config.healthyTargets} healthy target(s)`, detail: "The load balancer terminates TLS and picks a healthy server for this request." });
  if (config.proxyUpstream !== truth.appPort) {
    hops.push({ stage: "proxy", ok: false, title: "502 Bad Gateway", detail: `The proxy forwards to 127.0.0.1:${config.proxyUpstream}, but nothing listens there. The app listens on ${truth.appPort}.` });
    return stop(hops, 502, "Bad Gateway");
  }
  hops.push({ stage: "proxy", ok: true, title: `proxy_pass :${config.proxyUpstream}`, detail: "The reverse proxy hands the request to the application process on the same machine." });
  if (config.dbHost !== truth.dbHost) {
    hops.push({ stage: "app", ok: true, title: "Handler running", detail: "The app received the request and tries to load data." });
    hops.push({ stage: "database", ok: false, title: "500 Internal Server Error", detail: `The app cannot connect to "${config.dbHost}". From the app server, the database lives at ${truth.dbHost}.` });
    return stop(hops, 500, "Internal Server Error");
  }
  hops.push({ stage: "app", ok: true, title: "Handler running", detail: "The app received the request and queries the database." });
  hops.push({ stage: "database", ok: true, title: "Query returned 12 rows", detail: "The database answers, the app renders a response, and it travels back along the same path." });
  return { hops, status: 200, statusText: "OK", ok: true };
}

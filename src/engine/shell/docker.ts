import type { CommandOutput } from "./git";
import {
  type DockerContainer,
  type DockerState,
  type ShellState,
  GENERIC_SPEC,
  resolvePath,
  longId,
  shortId,
} from "./state";

function findImage(docker: DockerState, tag: string) {
  const wanted = tag.includes(":") ? tag : `${tag}:latest`;
  return docker.images.find((image) => (image.tag.includes(":") ? image.tag : `${image.tag}:latest`) === wanted);
}

function findRegistry(docker: DockerState, tag: string) {
  const bare = tag.endsWith(":latest") ? tag.slice(0, -7) : tag;
  return docker.registry[tag] ?? docker.registry[bare] ?? null;
}

function findContainer(docker: DockerState, ref: string) {
  return docker.containers.find((c) => c.name === ref || c.id.startsWith(ref));
}

function evaluate(docker: DockerState, container: DockerContainer) {
  const spec = findImage(docker, container.image)?.spec ?? GENERIC_SPEC;
  const missing = spec.requiredEnv.filter((key) => !container.env[key]);
  const userNetworks = container.networks.filter((n) => n !== "bridge");
  const peerOk =
    !spec.needsPeer ||
    docker.containers.some(
      (other) => other.name === spec.needsPeer && other.status === "running" && other.networks.some((n) => userNetworks.includes(n)),
    );
  if (missing.length) {
    container.status = "exited";
    container.exitCode = 1;
    container.logs = [...spec.crashLog, `Error: missing required environment variable ${missing[0]}`];
    return;
  }
  if (!peerOk) {
    container.status = "exited";
    container.exitCode = 1;
    container.logs = [...spec.crashLog, `Error: getaddrinfo ENOTFOUND ${spec.needsPeer}`];
    return;
  }
  container.status = "running";
  container.exitCode = 0;
  container.logs = [...spec.startLog];
}

export function probeLocalPort(state: ShellState, port: number): { ok: boolean; body: string; error: string } {
  for (const container of state.docker.containers) {
    if (container.status !== "running") continue;
    const mapping = container.ports.find((p) => p.host === port);
    if (!mapping) continue;
    const spec = findImage(state.docker, container.image)?.spec ?? GENERIC_SPEC;
    if (spec.port === mapping.container) return { ok: true, body: spec.response, error: "" };
    return { ok: false, body: "", error: `curl: (56) Recv failure: Connection reset by peer` };
  }
  return { ok: false, body: "", error: `curl: (7) Failed to connect to localhost port ${port}: Connection refused` };
}

function pad(value: string, width: number) {
  return value.length >= width ? `${value}  ` : value.padEnd(width);
}

function build(state: ShellState, args: string[]): CommandOutput {
  const tagIndex = args.findIndex((a) => a === "-t" || a === "--tag");
  const tag = tagIndex >= 0 ? args[tagIndex + 1] : undefined;
  const context = args.filter((a, i) => i !== tagIndex && i !== tagIndex + 1 && !a.startsWith("-"))[0];
  if (!tag || !context) {
    return { lines: ['"docker build" requires a tag and a build context: docker build -t <name> .'], explain: "The dot at the end is the build context: the folder Docker reads your Dockerfile and source from." };
  }
  const dir = resolvePath(state, context);
  const dockerfile = state.fs[`${dir}/Dockerfile`];
  if (!dockerfile) {
    return {
      lines: ["ERROR: failed to solve: failed to read dockerfile: open Dockerfile: no such file or directory"],
      explain: "Docker looks for a file named Dockerfile inside the build context. Move into the project folder first, or point at it.",
    };
  }
  if (!/^\s*FROM\s+\S+/im.test(dockerfile.content)) {
    return { lines: ["ERROR: failed to solve: file with no instructions"], explain: "Every Dockerfile starts from a base image with a FROM line." };
  }
  const known = state.docker.builds.find((b) => b.context === dir);
  const steps = dockerfile.content.split("\n").filter((line) => /^\s*[A-Z]+\s/.test(line));
  const lines = ["[+] Building (simulated)"];
  steps.forEach((step, index) => lines.push(` => [${index + 1}/${steps.length}] ${step.trim()}`));
  const existing = findImage(state.docker, tag);
  const image = { tag, id: shortId(`image:${tag}:${dockerfile.content}`), spec: known?.spec ?? GENERIC_SPEC };
  if (existing) Object.assign(existing, image);
  else state.docker.images.push(image);
  lines.push(` => naming to docker.io/library/${tag}`);
  return { lines };
}

function run(state: ShellState, args: string[]): CommandOutput {
  const docker = state.docker;
  let name = "";
  let detached = false;
  const ports: { host: number; container: number }[] = [];
  const env: Record<string, string> = {};
  const volumes: { source: string; target: string }[] = [];
  const networks: string[] = [];
  let image = "";
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (image) break;
    if (arg === "-d" || arg === "--detach") detached = true;
    else if (arg === "--rm" || arg === "-it" || arg === "-i" || arg === "-t") continue;
    else if (arg === "--name") name = args[(i += 1)] ?? "";
    else if (arg === "-p" || arg === "--publish") {
      const [host, container] = (args[(i += 1)] ?? "").split(":").map(Number);
      if (!host || !container) {
        return { lines: ["docker: invalid publish format. Use -p <host port>:<container port>"], explain: "The first number is the port on your machine, the second is the port the app listens on inside the container." };
      }
      ports.push({ host, container });
    } else if (arg === "-e" || arg === "--env") {
      const pair = args[(i += 1)] ?? "";
      const eq = pair.indexOf("=");
      if (eq > 0) env[pair.slice(0, eq)] = pair.slice(eq + 1);
    } else if (arg === "-v" || arg === "--volume") {
      const [source, target] = (args[(i += 1)] ?? "").split(":");
      if (source && target) volumes.push({ source, target });
    } else if (arg === "--network" || arg === "--net") networks.push(args[(i += 1)] ?? "");
    else if (arg.startsWith("-")) return { lines: [`unknown flag: ${arg}`, "Simulated flags: -d, --name, -p, -e, -v, --network"] };
    else image = arg;
  }
  if (!image) return { lines: ['"docker run" requires at least 1 argument: docker run [options] <image>'] };
  const lines: string[] = [];
  if (!findImage(docker, image)) {
    const spec = findRegistry(docker, image);
    if (!spec) {
      return {
        lines: [`Unable to find image '${image}' locally`, `docker: Error response from daemon: pull access denied for ${image}, repository does not exist`],
        explain: "Docker has no image by that name. Check docker images, or build it first with docker build -t <name> .",
      };
    }
    lines.push(`Unable to find image '${image}' locally`, `Pulling from library/${image} (simulated)`, "Status: Downloaded newer image");
    docker.images.push({ tag: image, id: shortId(`image:${image}`), spec });
  }
  for (const network of networks) {
    if (!docker.networks.includes(network)) {
      return { lines: [`docker: Error response from daemon: network ${network} not found`], explain: "Create the network first with docker network create <name>." };
    }
  }
  docker.counter += 1;
  const finalName = name || `container_${docker.counter}`;
  if (findContainer(docker, finalName)) {
    return {
      lines: [`docker: Error response from daemon: Conflict. The container name "/${finalName}" is already in use.`],
      explain: "A container with that name already exists, even if it is stopped. Remove it with docker rm <name>, or pick another name.",
    };
  }
  for (const port of ports) {
    const taken = docker.containers.some((c) => c.status === "running" && c.ports.some((p) => p.host === port.host));
    if (taken) {
      return {
        lines: [`docker: Error response from daemon: Bind for 0.0.0.0:${port.host} failed: port is already allocated.`],
        explain: "Only one process can listen on a host port. Stop the container using it, or choose another host port.",
      };
    }
  }
  for (const volume of volumes) {
    if (!volume.source.includes("/") && !docker.volumes.includes(volume.source)) docker.volumes.push(volume.source);
  }
  const container: DockerContainer = {
    id: shortId(`container:${finalName}:${docker.counter}`),
    name: finalName,
    image,
    status: "running",
    exitCode: 0,
    ports,
    env,
    networks: networks.length ? networks : ["bridge"],
    volumes,
    logs: [],
  };
  docker.containers.push(container);
  evaluate(docker, container);
  if (detached) lines.push(longId(container.id));
  else lines.push(...container.logs, container.status === "running" ? "(simulated: the container keeps running in the background)" : "");
  return { lines: lines.filter((line) => line !== "") };
}

function ps(state: ShellState, all: boolean): CommandOutput {
  state.events.push(all ? "docker.ps.all" : "docker.ps");
  const rows = state.docker.containers.filter((c) => all || c.status === "running");
  const lines = [`${pad("CONTAINER ID", 14)}${pad("IMAGE", 16)}${pad("STATUS", 20)}${pad("PORTS", 26)}NAMES`];
  for (const c of rows) {
    const status = c.status === "running" ? "Up 2 seconds" : `Exited (${c.exitCode})`;
    const ports = c.status === "running" ? c.ports.map((p) => `0.0.0.0:${p.host}->${p.container}/tcp`).join(", ") : "";
    lines.push(`${pad(c.id, 14)}${pad(c.image, 16)}${pad(status, 20)}${pad(ports, 26)}${c.name}`);
  }
  return { lines };
}

function each(state: ShellState, refs: string[], action: (c: DockerContainer) => string | null): CommandOutput {
  if (!refs.length) return { lines: ["requires at least 1 container name or id"] };
  const lines: string[] = [];
  for (const ref of refs) {
    const container = findContainer(state.docker, ref);
    if (!container) {
      lines.push(`Error response from daemon: No such container: ${ref}`);
      continue;
    }
    lines.push(action(container) ?? container.name);
  }
  const missing = lines.some((line) => line.startsWith("Error response"));
  return { lines, explain: missing ? "List every container, including stopped ones, with docker ps -a." : undefined };
}

export function runDocker(state: ShellState, args: string[]): CommandOutput {
  const docker = state.docker;
  const [sub, ...rest] = args;
  switch (sub) {
    case "build":
      return build(state, rest);
    case "run":
      return run(state, rest);
    case "pull": {
      const spec = rest[0] ? findRegistry(docker, rest[0]) : null;
      if (!rest[0] || !spec) return { lines: [`Error response from daemon: pull access denied for ${rest[0] ?? ""}, repository does not exist`] };
      if (!findImage(docker, rest[0])) docker.images.push({ tag: rest[0], id: shortId(`image:${rest[0]}`), spec });
      return { lines: [`Pulling from library/${rest[0]} (simulated)`, "Status: Downloaded newer image"] };
    }
    case "images":
      return {
        lines: [`${pad("REPOSITORY", 22)}${pad("TAG", 10)}IMAGE ID`, ...docker.images.map((i) => {
          const [repo, tag] = i.tag.split(":");
          return `${pad(repo, 22)}${pad(tag ?? "latest", 10)}${i.id}`;
        })],
      };
    case "ps":
      return ps(state, rest.includes("-a") || rest.includes("--all"));
    case "stop":
      return each(state, rest, (c) => {
        c.status = "exited";
        c.exitCode = 0;
        return null;
      });
    case "start":
      return each(state, rest, (c) => {
        const taken = docker.containers.some((o) => o !== c && o.status === "running" && o.ports.some((p) => c.ports.some((q) => q.host === p.host)));
        if (taken) return `Error response from daemon: port is already allocated`;
        evaluate(docker, c);
        return null;
      });
    case "restart":
      return each(state, rest, (c) => {
        evaluate(docker, c);
        return null;
      });
    case "rm": {
      const force = rest.includes("-f") || rest.includes("--force");
      const refs = rest.filter((r) => !r.startsWith("-"));
      let blocked = false;
      const result = each(state, refs, (c) => {
        if (c.status === "running" && !force) {
          blocked = true;
          return `Error response from daemon: cannot remove container "/${c.name}": container is running: stop the container before removing or force remove`;
        }
        docker.containers = docker.containers.filter((o) => o !== c);
        return null;
      });
      return blocked ? { ...result, explain: "Stop the container first with docker stop <name>, or force removal with docker rm -f <name>." } : result;
    }
    case "logs": {
      const ref = rest.filter((r) => !r.startsWith("-"))[0];
      const container = ref ? findContainer(docker, ref) : undefined;
      if (!container) return { lines: [`Error response from daemon: No such container: ${ref ?? ""}`], explain: "List every container, including stopped ones, with docker ps -a." };
      state.events.push(`docker.logs:${container.name}`);
      return { lines: container.logs.length ? container.logs : ["(no output)"] };
    }
    case "inspect": {
      const container = rest[0] ? findContainer(docker, rest[0]) : undefined;
      if (!container) return { lines: [`Error: No such object: ${rest[0] ?? ""}`] };
      const view = {
        Name: container.name,
        Image: container.image,
        State: { Status: container.status, ExitCode: container.exitCode },
        Env: Object.entries(container.env).map(([k, v]) => `${k}=${v}`),
        Ports: container.ports.map((p) => `${p.host}->${p.container}/tcp`),
        Networks: container.networks,
        Mounts: container.volumes.map((v) => `${v.source}:${v.target}`),
      };
      return { lines: JSON.stringify(view, null, 2).split("\n") };
    }
    case "network": {
      if (rest[0] === "ls") return { lines: [`${pad("NAME", 18)}DRIVER`, ...docker.networks.map((n) => `${pad(n, 18)}bridge`)] };
      if (rest[0] === "create" && rest[1]) {
        if (docker.networks.includes(rest[1])) return { lines: [`Error response from daemon: network with name ${rest[1]} already exists`] };
        docker.networks.push(rest[1]);
        return { lines: [longId(shortId(`network:${rest[1]}`))] };
      }
      return { lines: ["Usage: docker network create <name> | docker network ls"] };
    }
    case "volume": {
      if (rest[0] === "ls") return { lines: [`${pad("DRIVER", 10)}VOLUME NAME`, ...docker.volumes.map((v) => `${pad("local", 10)}${v}`)] };
      if (rest[0] === "create" && rest[1]) {
        if (!docker.volumes.includes(rest[1])) docker.volumes.push(rest[1]);
        return { lines: [rest[1]] };
      }
      return { lines: ["Usage: docker volume create <name> | docker volume ls"] };
    }
    default:
      return {
        lines: [sub ? `docker: '${sub}' is not available in this simulator.` : "Usage: docker <command>"],
        explain: "Simulated Docker commands: build, run, pull, images, ps, stop, start, restart, rm, logs, inspect, network, volume.",
      };
  }
}

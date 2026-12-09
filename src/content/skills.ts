import type { Skill } from "./types";

function skill(
  id: string,
  universeId: string,
  territoryId: string,
  name: string,
  summary: string,
  prerequisites: string[] = [],
  related: string[] = [],
): Skill {
  return { id, universeId, territoryId, name, summary, prerequisites, related };
}

export const SKILLS: Skill[] = [
  skill("shell-navigation", "devops", "linux-land", "Shell navigation", "Move around a filesystem and inspect it from the command line."),
  skill("reading-logs", "devops", "linux-land", "Reading logs", "Find the lines that matter in a noisy log file.", ["shell-navigation"]),
  skill("file-operations", "devops", "linux-land", "File operations", "Create, copy, move and remove files and folders.", ["shell-navigation"]),
  skill("permissions", "devops", "linux-land", "Permissions", "Read and change who may read, write and run a file.", ["file-operations"]),
  skill("dns", "devops", "network-nexus", "DNS", "How names become addresses.", [], ["tls"]),
  skill("ports-firewalls", "devops", "network-nexus", "Ports and firewalls", "Which doors a machine opens, and who may knock.", [], ["cloud-networking"]),
  skill("http", "devops", "network-nexus", "HTTP", "Requests, responses and the meaning of status codes.", ["dns"], ["rest-apis"]),
  skill("reverse-proxy", "devops", "network-nexus", "Reverse proxies", "One front door forwarding traffic to the right backend.", ["http", "ports-firewalls", "reading-logs"]),
  skill("git-snapshots", "devops", "git-grove", "Commits and staging", "Record deliberate snapshots of a project.", ["file-operations"]),
  skill("git-branching", "devops", "git-grove", "Branching and merging", "Work in parallel lines of history and bring them together.", ["git-snapshots"]),
  skill("docker-images", "devops", "container-city", "Images", "Read-only templates that package an app with everything it needs.", ["file-operations"]),
  skill("dockerfile", "devops", "container-city", "Dockerfiles", "The recipe that builds an image, layer by layer.", ["docker-images"]),
  skill("docker-containers", "devops", "container-city", "Running containers", "Start, stop, inspect and publish isolated processes.", ["docker-images", "ports-firewalls"]),
  skill("container-debugging", "devops", "container-city", "Container debugging", "Work from a symptom to a cause using status and logs.", ["docker-containers", "reading-logs"]),
  skill("docker-networking", "devops", "container-city", "Container networking", "How containers find and reach each other by name.", ["docker-containers", "dns"]),
  skill("docker-volumes", "devops", "container-city", "Volumes", "Keep data alive when containers are replaced.", ["docker-containers"]),
  skill("incident-response", "devops", "launch-bay", "Incident response", "Triage, fix and verify a failing production system.", ["container-debugging", "reverse-proxy", "docker-networking", "git-branching"]),
  skill("k8s-pods", "devops", "kubernetes-kingdom", "Pods and Deployments", "Declare what should run and let the cluster keep it running.", ["docker-containers"]),
  skill("k8s-services", "devops", "kubernetes-kingdom", "Services and Ingress", "Stable addresses for workloads that come and go.", ["k8s-pods", "docker-networking"]),
  skill("ci-pipelines", "devops", "pipeline-works", "CI/CD pipelines", "Build, test and release on every change.", ["git-branching", "dockerfile"]),
  skill("infrastructure-as-code", "devops", "terraform-terrace", "Infrastructure as code", "Describe servers and networks in reviewed, versioned files.", ["git-snapshots", "ports-firewalls"]),
  skill("observability", "devops", "the-observatory", "Observability", "Metrics, logs and alerts that explain a running system.", ["reading-logs", "docker-containers"]),

  skill("cloud-compute", "cloud", "cloud-foundations", "Cloud compute", "Virtual machines on demand.", ["shell-navigation"]),
  skill("cloud-networking", "cloud", "vpc-valley", "Cloud networking", "VPCs, subnets and load balancers.", ["ports-firewalls", "dns"]),
  skill("cloud-iam", "cloud", "identity-gate", "Cloud IAM", "Least-privilege access to cloud resources.", ["cloud-compute"]),
  skill("cloud-scaling", "cloud", "scale-summit", "Elastic scaling", "Capacity that follows demand.", ["cloud-networking", "k8s-services"]),

  skill("web-foundations", "fullstack", "frontend-fields", "HTML, CSS and JavaScript", "The three languages of the browser."),
  skill("react", "fullstack", "frontend-fields", "React", "Interfaces as composable components.", ["web-foundations"]),
  skill("rest-apis", "fullstack", "backend-basin", "REST APIs", "Design and consume HTTP interfaces.", ["http", "web-foundations"]),
  skill("app-databases", "fullstack", "storage-strata", "Application databases", "Persist and query application state.", ["rest-apis"], ["sql"]),
  skill("app-deployment", "fullstack", "ship-yard", "Application deployment", "Take an app from a laptop to the internet.", ["rest-apis", "docker-containers"]),

  skill("python", "ai", "ai-laboratory", "Python", "The working language of data and AI."),
  skill("machine-learning", "ai", "ai-laboratory", "Machine learning", "Models that learn patterns from examples.", ["python"]),
  skill("llms", "ai", "neural-ridge", "Language models", "Tokens, context and generation.", ["machine-learning"]),
  skill("embeddings", "ai", "retrieval-reef", "Embeddings", "Meaning represented as vectors.", ["machine-learning"]),
  skill("rag", "ai", "retrieval-reef", "Retrieval-augmented generation", "Ground a model's answers in your own data.", ["embeddings", "llms"]),
  skill("ai-agents", "ai", "agent-outpost", "AI agents", "Models that plan and call tools.", ["rag", "rest-apis"]),

  skill("sql", "data", "data-district", "SQL", "Ask precise questions of relational data."),
  skill("data-modeling", "data", "data-district", "Data modeling", "Shape data so it stays correct and fast.", ["sql"]),
  skill("data-pipelines", "data", "pipeline-plains", "Data pipelines", "Move and transform data on a schedule or as a stream.", ["sql", "python"]),
  skill("data-warehousing", "data", "warehouse-wharf", "Warehousing", "Store history for analysis.", ["data-modeling", "data-pipelines"]),

  skill("encryption", "security", "cipher-vault", "Encryption and hashing", "Keep data secret and detect tampering."),
  skill("tls", "security", "security-fortress", "TLS", "Encrypted, authenticated connections.", ["encryption", "dns"]),
  skill("auth", "security", "cipher-vault", "Authentication and tokens", "Prove identity with sessions, OAuth and JWT.", ["http", "encryption"]),
  skill("container-security", "security", "appsec-armory", "Container security", "Reduce what a compromised container can reach.", ["docker-containers", "permissions"]),

  skill("operating-systems", "cs", "core-caverns", "Operating systems", "Processes, memory and files underneath every program.", [], ["shell-navigation"]),
  skill("data-structures", "cs", "algorithm-atoll", "Data structures and algorithms", "Choose the right shape for information."),
  skill("caching", "cs", "algorithm-atoll", "Indexing and caching", "Trade memory for speed, safely.", ["data-structures"]),
  skill("distributed-systems", "cs", "architecture-universe", "Distributed systems", "Correctness and availability across many machines.", ["caching", "docker-networking"]),

  skill("blockchain", "emerging", "chain-canyon", "Blockchain", "Shared ledgers without a central owner.", ["encryption"]),
  skill("edge-computing", "emerging", "device-delta", "Edge computing", "Run code close to where data is produced.", ["docker-containers"]),
  skill("webassembly", "emerging", "runtime-rim", "WebAssembly", "Portable, near-native code in the browser and beyond.", ["web-foundations"]),
];

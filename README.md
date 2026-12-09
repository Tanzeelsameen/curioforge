# CurioForge

Explore. Experiment. Create.

CurioForge is a learning platform where technology is taught through explorable worlds, story-driven missions and hands-on simulators instead of video lessons and quizzes.

## Run it

```bash
npm install
npm run dev
```

Other scripts: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## What is in this build

- Landing page, onboarding (skippable), home dashboard, universe map, world detail, mission workspace, projects and journeys, profile with skill graph, content studio.
- One open world, DevOps, with 10 playable missions across Linux, networking, Git, Docker and a final integrated incident.
- Seven other worlds are charted on the map with their territories and skills. They have no missions and are labelled as not open.
- Seven activity types rendered by one engine: simulated terminal, container lab, ordering puzzle, matching puzzle, file editing and debugging, network trace, architecture builder.
- XP, levels, achievements, a daily bonus and a weekly goal. No timers, no streak penalties.

## How it is built

| Area | Location |
| --- | --- |
| Content types and learning packs | `src/content` |
| Shell, Git and container simulator | `src/engine/shell` |
| Answer validation | `src/engine/validate.ts` and `src/app/api/validate` |
| Progress and rewards | `src/engine/progress.ts` |
| Persistence interface | `src/engine/store.ts` |
| Execution backend interface | `src/engine/sandbox.ts` |
| Activity renderers | `src/components/activities` |

Missions are plain typed data. To add one, add a document to `src/content/missions` and export it from `src/content/index.ts`. The content tests fail if a mission references an unknown skill or if its stored solution does not pass its own validation. The studio page at `/studio` runs the same checks on a pasted draft and plays it in preview.

## Simulation, stated plainly

Every terminal and container in this build is a simulator that runs in the browser. It models a small file system, a subset of shell commands, a subset of Git and a subset of the Docker command line. No command typed by a learner is executed on any real machine, and the interface says so wherever a terminal appears.

Answers are checked on the server by replaying the submitted commands through the same deterministic simulator and inspecting the resulting state. That is state validation, not real execution.

`src/engine/sandbox.ts` defines the interface a real execution backend would implement. A real backend needs isolated, short-lived containers or microVMs per session, CPU, memory, process and time limits, no network by default, and must never run on the application server. None of that exists yet.

## Limits of this build

- No accounts or sign-in. There is one local profile per browser.
- Progress is stored in `localStorage` behind the `ProgressStore` interface. There is no database. XP is therefore held on the client and can be edited by the learner. A server store is required before XP means anything between users.
- No leaderboards or social features, because there are no other users.
- The code editor is a plain text area with line numbers, not a full editor component.
- Only the DevOps world has missions. Kubernetes, CI/CD and cloud territories are charted only.
- Cross-technology projects show their real stages. Stages in worlds that are not open cannot be played.
- The studio checks and previews drafts. It does not save or publish them.

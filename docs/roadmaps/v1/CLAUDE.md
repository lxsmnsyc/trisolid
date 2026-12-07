# Roadmap: v1

This folder is a parallel roadmap. `GOAL.md` has the outcome. Each node is a folder under `nodes/`.

Rules for agents working on a node:

- Work only on your own node. Edit files inside your brief's owned paths and your own `nodes/<id>/` folder.
- Do not edit other briefs, `status` fields, contracts or `GOAL.md`. The orchestrator owns them.
- If a contract is wrong, write `contracts/<name>.change-request.md` and adapt locally. Do not edit the contract.
- Keep notes in your `log.md`. Finish by writing `outcome.md` from the template.
- Read the outcomes of your direct dependencies. Do not read other nodes' logs.
- Solid 2.0 only. Check each Solid API against `packages/trisolid/node_modules/solid-js/types` and `@solidjs/signals` types, and follow the skills in `~/Documents/GitHub/solid-skills/skills` (reactivity, solid-library, testing). Never write Solid 1.x code from memory.
- Load the ts-style, plain-writing and changesets skills before writing code or commits.

Script: `python3 <skill>/scripts/plan.py docs/roadmaps/v1 context <id>` lists the files to load for a node.

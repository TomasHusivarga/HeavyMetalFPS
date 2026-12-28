# AI Game Lab

This is an independent workspace for developing a new game with Codex. The project name is provisional. The premise, art direction and engine are open. Prefer a workflow that lets Codex edit, launch, inspect, playtest and package the game with minimal manual editor work.

## Current task, constraints and next step

Start with the owner's premise and target platform. For a Windows game, the first candidate is [Summer Engine](https://docs.summerengine.com/quickstarts/coding-agent). Compare [ARP](https://github.com/arp-engine/arp) where engine source access matters and [Godot](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html) as the baseline. This shortlist comes from documentation research. No engine was selected, installed or connected during setup.

Keep engine settings and automation scoped to this workspace. Do not inherit any earlier project's instructions, connections or production tasks from the conversation. Follow the local AGENTS.md.

## Evidence, results and remaining risks

All 13 starter utility tests passed. For an engine trial, use [the playtest record](PLAYTEST.md) to check movement, one interaction, inventory feedback, save and reload, repeatable inputs, screenshots and a standalone build. Record manual interventions and verify the exported game independently. Check portability before relying on engine-specific features.

## Shared toolkit contributions and adopted revisions

Created from GameDevToolkit b44b8a2 with 22 local skills. See TOOLKIT_REVISION for the exact snapshot. Contribute reusable improvements to the shared source per AGENTS.md and keep adoption in other games separate.

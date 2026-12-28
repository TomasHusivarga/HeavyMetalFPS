---
name: game-fps-playtester
description: Playtest or audit first-person shooter levels, encounters, progression, unintended teleports, out-of-bounds movement, clipping, stuck spots, navigation, difficulty, exploits and performance. Preserve review-only scope.
---

# FPS Playtester

Start with an uninterrupted journey from the intended entry to the exit. Verify the local target, build, save isolation and controls first. Respect read-only scope. For a plan or missing build, trace risks on paper and label every runtime test pending. Never substitute a showcase or isolated duel for a campaign playthrough.

## Try to disprove the design

- Record build, route, difficulty, seed if relevant, input device, inventory and settings. On a first pass avoid hints and secrets. Note the first hesitation, unexpected hit and missed exit. Use a fresh player for claims about discovery. A reviewer who knows the solution can only check cues.
- Trace each branch, objective order and one-way transition. Try an early switch, missed lift, return after activation, retreat through a closing gate and revisit after completion. Check death, retry and supported save restores before, during and after a trigger. Look for lost keys, repeated rewards, duplicated enemies or stranded objectives.
- Rush, retreat, hold the doorway, circle both ways, climb props, fire through gaps and pull enemies across room boundaries. Try skipping optional fights. Distinguish clever shortcuts from broken progression. Lure the largest pursuer through the tightest corner. Leave a distant enemy alive and check exit behavior.
- Compare low supplies without secrets against a stocked run. Record first cue, first damage, target order, ammunition spent, pickups, time trapped and end inventory. Replay the weakest route into the next fight.
- Repeat fast turns and backward dodges in the dressed build. Check muted readability, then directional warnings with sound. Compare frame times in quiet and peak action, including the weakest supported settings. Watch the route in motion.

## Report evidence

For each failure give location, starting state, shortest input sequence, expected and actual outcome, frequency, impact and capture or log. Prioritize blocked progress, unavoidable damage and lost state. Route findings to layout, encounter or art owners. Retest the original failure, a neighboring route and the whole journey after changes. Separate observed results, design judgments and gaps.

For a gate that depends on a pursuer, sweep a grid of legal player positions plus corners, edges and secret returns. From each required spawn, let the actual steering and collision rules run until a valid attack or a bounded timeout. Report the spawn, destination, last position and waypoint for each stall. A smaller player can stand closer to a wall than the pursuer can travel. Verify an attack from a reachable approach instead of demanding the same center point. Repeat with the whole group to expose crowding, then finish the gate through normal player input.

## Check containment and continuity

Follow [level integrity QA](../astra-build-world/references/level-integrity.md) for movement and progression checks. Compare intended boundaries with the actual swept player body. Find the first invalid step before any rescue or respawn. Separate body motion, camera motion and authorized transitions. Record coverage and preserve a minimal reproducible case. A successful finish cannot clear an earlier escape.

## Evaluate the whole player journey

Use the [FPS evidence matrix](references/evidence.md) to choose tests by the affected decisions and failure modes. Check setup and downstream consequences. State the smallest observation that would overturn the recommendation before a comparison. Use fresh players for discovery and matched inputs for mechanics. A completed route, muted capture or passing script cannot establish comfort, perceived sound balance or comprehension.

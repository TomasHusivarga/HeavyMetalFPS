# 03 · Building single-player FPS levels

This chapter is for the proposed handcrafted campaign. It does not approve plot, layouts, enemy placements, traversal abilities, checkpoints, or campaign order. *Dead Air* remains a working pitch. Boss placement and the optional coffin reveal are still open.

## Give each level a job

A campaign map needs a destination the player can name, a spatial idea worth learning, and a final change that makes the trip matter. The destination can be a visible machine, a sealed door, a tower, or an exit beyond a fight. Show it early enough for the player to form a plan. The route may curve, fork, loop, and return, but the player should keep an idea of what they are trying to reach.

For each chapter, note the arrival, goal, new mechanic or enemy, strongest fight, quiet beat, optional discovery, exit, and intended player takeaway. A designer who worked on *DOOM* describes moving from gameplay and narrative goals through progression, flow, blockout, scripting, testing, and art, then testing again. That final pass can catch confusion introduced by dressing. See [Dorian Gorski’s DOOM level-design process](https://dorian-gorski.com/portfolio/doom/).

Build campaign rhythm from contrasting attention and movement. Alternate navigation, scouting, combat, changed landmarks, and recovery to suit the chapter. Quiet is an authored event. After a fight, give the player time to notice what changed or understand the next space instead of treating quiet as a corridor between arenas.

The campaign can stay mostly linear while maps offer local choices. The [Half-Life 2 postmortem](https://www.gamedeveloper.com/design/classic-postmortem-the-making-of-i-half-life-2-i-) describes using major story moments as keyframes while leaving intermediate gameplay flexible. The [BFI’s account of Half-Life 2](https://www.bfi.org.uk/features/half-life-2-20-years-valve-shooter) also shows how a playable space can carry story while the player stays in control.

## Worked route exercise for House Lights

This exercise borrows the pitch’s mixing desk, barricade, loading dock, gantry, switch, lift, and stage return. It is not an approved layout. It assumes no jump or particular speed. Use only traversal supported by the eventual controller.

```text
COMMON  [Mix desk] -> [Stage court, direct route blocked] -> [Fork]
DOCK    [Fork] -> [Loading dock] -> [Freight gallery] -> [Power room]
GANTRY  [Fork] -> [Gantry stair] -> [Lighting gantry, upper] -> [Fly tower] -> [Power room]
RETURN  [Power room] -> [Backstage return] -> [Stage court loop] -> [Lift switch] -> [Stage lift] -> [Pressing Plant]
SECRET  [Loading dock grille] -> [Maintenance loft] -> [Freight gallery]
```

The first view should show the destination and obstruction. The approaches can trade exposure, information, supplies, or time. For example, the dock could be close and tight while the gantry offers a longer view and more exposed angles. These are hypotheses. Choose a difference that the movement and enemy roster can support.

The branches converge at the power room. Activating the switch changes the lift and opens a stage return, so familiar ground gains a new meaning. If a switch opens a door the player has never seen, it feels like an errand. John Romero’s [SIGIL interview](https://bethesda.net/tr-TR/news/nods-to-mods-interview-john-romero) connects visible progression with frequent playtesting.

### Beat plan

| Beat | Player attention | Spatial cue | Pressure intent |
| --- | --- | --- | --- |
| Arrival | Identify the skull stage and lift | One strong view from the mixing desk | No required combat before the player can orient |
| Obstruction | Understand why the direct route fails | Barricade silhouette frames both alternate routes | Let the player choose before committing |
| First route | Learn the chosen route’s space | Dock machinery or gantry lights continue toward backstage | One readable threat or traversal problem, not both at once |
| Convergence | Confirm progress | Power hardware is physically tied to the lift by cable, light, or motion | A contained encounter may test movement already taught |
| Return | Re-read a familiar landmark | Stage visible from backstage, with the lift now changed | Recovery and observation after the fight |
| Descent | Connect switch to consequence | Brief crowd image, then handprints beneath the descending lift | No timed input, story clue remains readable with audio muted |

## Track the route as state, not just geometry

A floor plan does not show what switches, retreats, death, or interrupted animations do. Record important states and the legal continuation from each. This table is a design check, not a live specification.

| State | Visible condition | Routes still legal | Required continuation |
| --- | --- | --- | --- |
| Power off | Lift is visible and inactive | Either approach, return to the desk, optional loft if found | Reach the power room without the secret |
| Route entered | Chosen branch is active, other branch remains available if geometry allows | Forward, retreat, and any open loop | No one-way drop before the required switch unless clearly signaled and recoverable |
| Power restored | Lift responds, the return path is readable | Return through stage wing or an already legal route | Lift switch remains reachable after leaving the power room |
| Lift activated | Descent begins and the story image plays | Stay on safe ground or board only if boarding is intended | Player cannot be caught between moving geometry and a closed gate |
| Lower landing | Lift is stable, next threshold is visible | Return to lift or continue to the next chapter | Required exit remains reachable after every supported recovery path |

If checkpoints or save restore are added, define which state returns and test interrupted transitions. Do not rely on an animation finishing to record an objective. Re-entering a switch should not duplicate rewards, enemies, or transitions. A living player with no legal continuation is softlocked.

## Shape encounters around movement decisions

For each enemy, mark sightlines, approach, denied space, and the response it asks for. Plot the first two likely dodges, retreat, flanks, tempting pickups, and shots through entrances. Pressure should come from competing decisions, not simply more bodies.

The doorway failure appears when the entrance offers safer sightlines and retreat than the arena. Andrew Yoder’s [Door Problem analysis](https://www.gamedeveloper.com/design/the-door-problem-of-combat-design) shows how players can turn a moving encounter into a firing gallery. Draw player attack positions and enemy threat angles. A foothold of cover, an interior flank, divided sightlines, or another enemy approach can invite movement. A central pickup may trigger one push but does not make staying interesting. Preserve retreat when it belongs to the combat language.

Test each entrance with expected inventory. Hold the threshold, rush, retreat, circle both ways, and compare. If one position solves every test, the room may offer no real decision. If entry is required to avoid unavoidable damage, the arena coerces the player. Add an interior foothold, change a firing lane, or retime a threat. If a lock is necessary, define how it releases when an enemy is dead, stranded, or unable to path to the player.

Use loops for a changed attack angle, shortcut, new view, or recovery route. Gorski’s [DOOM examples](https://dorian-gorski.com/portfolio/doom/) show loops previewing areas and offering high ground during intense combat. A loop with the same sightline and threat arrangement adds walking, not a choice.

## Make height, landmarks, and secrets readable

Treat sight, traversal, and fire across each connection separately. A window can reveal a reward without providing a route. A balcony may be walkable but too steep to shoot from. Mark these distinctions. Do not require jumping, mantling, sprinting, or air control before the project measures those mechanics.

Give each district distinctive landmarks that survive a turn. Use shape, light, motion, and silhouette to separate them from decoration. Show destinations early and repeat a landmark from another angle on return. A [GDC level-design roundtable](https://www.gamedeveloper.com/design/gdc-2018-level-design-workshop-an-expert-roundtable-q-a) discusses landmarks and framing as navigation aids. Contrast should clarify the route without making every object a marker.

A secret should reward inference. Tease it with a partial view, repeated symbol, sound, or architectural detail. Make it findable without blind wall-hugging. Keep the main objective achievable without it and test both directions for accidental objective skips or blocked exits. Secrets add replay depth when a familiar map has another layer. Romero’s [interview on secrets and progression](https://www.shacknews.com/article/136450/becoming-doomguy-john-romero-on-his-memoir-and-a-life-in-games) notes the value of a visible lock that players can revisit.

Environmental storytelling should connect evidence to cause. Show what happened, relate it to the goal, then change a known space after the player acts. The pitch’s bloody lift and brief audience image could form such a chain. Keep it legible in silence and test whether a player can explain the change without narration. Critical instructions still need clear gameplay cues.

## Make replay come from authored alternatives

Replay should come from route choice, optional rooms, resources, enemy order, and better understanding of landmarks. The pitch calls for finite enemies and deliberate exits, not endless waves or random room order. A second run can reward players who recognize the lift, follow the cable, or take the skipped route.

Record why each branch matters. Compare time, exposure, supplies, information, and return. Do not make one path secretly mandatory or hide a basic weapon or essential clue. Check low-resource and well-stocked runs. Replay value should come from a different decision, not only a completion counter.

## Prove the whole level

Before dressing, map legal volumes, voids, solid boundaries, drops, moving surfaces, and transitions. For each connection record direction, required state, destination floor, and return. Mark spawns, lifts, switches, checkpoints, and relocations with arrival space and trigger behavior. A player can stay inside the map’s rectangle while crossing a wall, snapping floors, or getting wedged under an overhang.

Test the hardest join with the actual player body, both legal directions, and a forbidden crossing. Expand to adjacent rooms and the whole objective graph. Repeat critical probes after dressing because props, collision, animation, and moving platforms can alter a route. Compare the swept body between frames. A fast diagonal move can cross a thin wall while both sampled positions look legal.

Use failure tests like these. Record the start state, input, expected and actual result, and first bad step. Finishing does not erase an earlier teleport or escape.

| Failure test | Attempt | Expected result |
| --- | --- | --- |
| Thin seam | Strafe diagonally into each boundary at speed, reverse, and repeat under a long frame | The swept body stays on the legal side and can back away |
| Corner or doorway | Back into a corner, add enemy contact or knockback, turn, then escape | No oscillation, wall crossing, ejection, or permanent trap |
| Stacked floor | Walk below a balcony, approach its edge obliquely, and aim from above | Floor selection and overhead clearance remain consistent |
| Lift transition | Board late, straddle an edge, reverse during travel, pause, and restore if supported | Carry, block, fall, or crush follows the chosen rule and leaves a legal next route |
| Trigger re-entry | Enter, leave, and re-enter a switch or transition before and after activation | One authorized state change, no bounce loop, duplicate award, or stale velocity |
| Objective order | Complete optional branches in each supported order, skip the secret, and retreat early | Every nonterminal state has a reachable required continuation |
| Enemy-dependent gate | Leave the last enemy alive, lure it through the tightest join, then kill or strand it | The gate has a valid release path and does not depend on impossible AI movement |
| Recovery path | Die or restart at each supported point, including during a lift or story event | The restored state has a legal spawn and an available route to continue |

Instrument suspicious transitions with input, time step, prior and proposed positions, body and camera positions, floor, contacts, support, trigger, state changes, and recovery reason. For intentional relocation, verify source, destination, and normal movement afterward. If only the camera jumps, inspect camera collision and interpolation. Do not mask an unexplained snap with a clamp or rescue teleport.

First play uninterrupted from start to exit. Later cover branches, objective orders, retreat, secrets, restart, and low-resource routes. Check visual instruction muted, then listen for masked cues in the full mix. Use a fresh player to verify discovery. Familiarity can verify geometry, not communication.

Report the build, route, states and connections tested, inventory, settings, and gaps. Keep unexplained jumps, escapes, softlocks, and missing probes unresolved. Separate proposals, observations, and owner decisions. Finish only after the whole dressed journey has been checked.

---
name: game-fps-level-designer
description: Design, revise or critique first-person shooter maps, Doom-like campaigns, arenas, routes, secrets, vertical movement, gates, pacing and level integrity including out-of-bounds glitches. Skip weapon-only tuning.
---

# FPS Level Designer

Start with the intended player experience, the real movement controller and the campaign's carryover rules. Read the brief and current map before changing anything. Treat a fast single-player shooter as a sequence of places the player learns under pressure. Preserve deliberate exploration, quiet beats and optional fights. Do not assume jumping, free aim, sprinting, mandatory arena locks or replenishing waves.

## Design the journey

1. Give the map a destination the player can recognize, a spatial idea worth learning and a final change that pays it off. Sketch the first view and the return view. Let players glimpse where they will stand later. Vary that idea across the campaign.
2. Draw a directed route graph and a plan by elevation. Mark the start, objective, exit, overlooks, one-way drops, lifts, switches, locks, secrets, shortcuts and places where combat can spill between rooms. Distinguish seeing, walking and shooting across a connection. Trace each valid objective order with the current gate states.
3. Give branches different costs in exposure, supplies, time or information. Make the junction readable before commitment. A loop earns its space when it changes how the player uses known ground. Open a shortcut, reverse an attack angle or reveal the purpose of an earlier landmark.
4. Plot anticipation, first contact, escalation, relief and discovery along each likely route. Let players hear and see what changed after combat. Avoid pushing every branch through the same locked fight. For a boss, preview its movement space, test the largest attack and preserve the route out after death.

## Build at player speed

Use [the blockout field guide](references/blockout.md) for movement measurements, progression proofs and failure cases. Test a representative turn, height transition and fight before repeating any module. Work in plain geometry with actual collisions, camera, weapons and enemy bodies. Label provisional dimensions when no controller exists.

Pair with [combat encounters](../game-combat-encounter-designer/SKILL.md) to mark pressure, escape and resupply on the plan. Test movement both ways while aiming at a threat. Keep broad arcs for strafing, shorter risky cuts and a way to interrupt long fire lanes. Break a dominant orbit with a deliberate decision. Avoid snagging trims or arbitrary invisible blockers.

For a new design show the route sketch, key views, gate changes, combat beats and the riskiest playable test. For a revision identify where the decision fails and compare one change. Use [FPS playtesting](../game-fps-playtester/SKILL.md) before handing off clearance, landmarks, sightlines and approach timing to art. Repeat after dressing. Distinguish proposed geometry, observed play and owner approval.

## Verify the playable space

Apply [level integrity QA](../astra-build-world/references/level-integrity.md) during blockout, at each new connection and on the dressed build. Map allowed volumes and transitions per floor. Give every critical join a legal traversal and an attempted escape. Hand the route and state inventory to [FPS playtesting](../game-fps-playtester/SKILL.md). Keep approval open for unexplained position jumps, escapes, softlocks or missing critical checks. For plans, describe these tests without running them.

## Prove why a route matters

State the survival decision before drawing the arena. Crossing for supplies, airborne pursuit and grounded interception put different demands on cover, reach and overhead space. Use the actual [movement envelope](../game-fps-movement/SKILL.md). When a new ability shortens travel, remeasure first contact, pursuit and the usefulness of shortcuts.

For two routes give coordinates or dimensions, elevation, sightlines, exposure and the first useful reward. At 7 units/s, paths of 14 and 21 units differ by one second before turns. Plot the attack window against each arrival. If both miss the same opening, the geometric difference may buy nothing. Remove the pickup in a comparison run. Check whether a better angle alone still draws the player inside. Verify the return after objectives change in either order with [progression](../game-progression-balance/SKILL.md).

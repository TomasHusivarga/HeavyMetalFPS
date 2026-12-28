---
name: game-combat-impact
description: Design or diagnose hit confirmation, graze versus kill, stagger, armor breaks, directional wounds, destruction, embedding and physical death feedback. Skip raw damage tuning.
---

# Combat Impact

Begin with the result the player needs to recognize. Compare a miss, glancing hit, direct hit, armor break, stagger and kill with the same weapon and viewpoint. Respect the approved violence level. Confirm the authoritative result before adding spectacle.

## Build a response from contact

- Record shot identity, time, hit location, material, incoming direction, consumed armor, damage and state transition. Separate the hit event from secondary world contacts. Aggregate cosmetic pellet responses while preserving actual damage rules.
- Let a glancing strike affect the near region while support and momentum continue. For a heavy hit, show force travelling through connected parts. Define how reactions blend with locomotion, when attacks can be interrupted and whether repeated hits can lock a target indefinitely.
- For collapse, transfer the current pose and velocity once. Use [ragdoll](../game-ragdoll/SKILL.md) for physics. Attach a pin in the receiving surface's frame only after confirmed contact. With the surface removed, the body must fall freely and the secondary sound must disappear.
- Bind damage marks to the affected surface. Check armor loss, fragments, detached parts, blood or alternate residue from both sides. Keep decorative debris from obstructing movement or registering further combat hits.

Compare mirrored strikes, empty space versus a wall, a moving surface, rapid successive hits and retry. Repeat with [effects](../game-vfx-artist/SKILL.md) reduced. A player should distinguish the outcome and track the next attacker. Record confusion separately from simulation errors.

## Check shots against a moving weak point

Sample the exported mesh through approach, windup, contact, recovery and both attack sides. Measure the weak point relative to the root, including how far it leans forward. Compare rays through those posed vertices with the actual damage result from front and oblique views. Include a shot through the empty space the head just left, a torso hit, cover between shooter and target and a shot across a slope. A fixed height above the hips can reward empty air while a visible face is missed.

If collision uses a simplified shape, share the action clock with animation. Keep simulation independent of rendering speed. Retain the failing pose as a regression case and verify the rendered export after a rig or movement change.

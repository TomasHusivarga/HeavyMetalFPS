---
name: astra-build-world
description: Plan playable environments, modular construction, movement clearance, sightlines and boundary QA for collision seams, voids and unsafe transitions.
---

# Astra Build World

Trace the approach, destination, exit and alternate routes at the actual camera. Check clearance through turns using full swept geometry and separately test visibility from the camera. Reserve space for the largest supported configuration.

Test modular joints on a short straight placement and a longer turn. Preserve thickness at ends and corners. Use stable scatter seeds with surface, slope and exclusion controls. Check the full footprint and root contact on real terrain. Compare exported geometry with the source inventory. Inspect off-route views, moving zooms, lighting transitions and the whole journey in play.

Before repeating a playable module, use [level integrity QA](references/level-integrity.md) to check the collision shell, each connection and the spaces above and below it. Recheck after assembly and export. Treat unintended relocation or escape as a failed traversal even when recovery succeeds.

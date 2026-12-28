---
name: game-fps-camera
description: Design or review first-person camera work, mouse look, FOV, ADS, head bob, recoil shake, landings, view clipping, camera transitions, jitter and motion comfort. Skip weapon-only hand animation and third-person chase cameras.
---

# FPS Camera

Start with the intended player action and current gameplay view. Identify who owns body movement, look input, aim, eye height, viewmodel, cinematic overrides and listener position. Preserve existing control conventions. For a symptom capture a repeatable turn or traversal before changing tuning.

## Establish a stable view

- Verify the input path. Accumulate relative mouse displacement exactly once. Integrate rate-based stick input over elapsed time. Check sensitivity, inversion, pitch limits, frame pacing and focus transitions. Compare equal turns across frame rates. Clear stale movement on recapture without losing the next genuine input.
- Trace simulation pose, presentation interpolation, current look, eye offsets and cosmetic motion in order. Avoid smoothing look twice or applying the same rotation on both parent and child. Compare camera and body traces on moving surfaces. Reset interpolation history after authorized cuts and respawns.
- Declare horizontal or vertical field of view, aspect policy and separate weapon projection if used. Check narrow and wide layouts, hip fire, zoom and mid-blend reversal. Compare aim ray, reticle, sight and actual hit at near and far distances with [weapon animation](../game-fps-weapon-animation/SKILL.md).
- Keep bob, landing, recoil, damage and environment shake independently adjustable. Apply cosmetic offsets relative to the current base pose. Preserve live input and intentional gameplay kick. Avoid accumulating a permanent tilt or restoring an obsolete aim direction.
- Test the final eye and near plane at walls, stairs, ceilings, moving doors and ledges. Bound cosmetic translation against nearby solids. If the body also escapes, use [level integrity QA](../astra-build-world/references/level-integrity.md). Moving the camera alone cannot repair invalid body motion.

Use [the camera rehearsal](references/rehearsal.md) for action framing, transitions and comfort. Review in continuous first-person play at normal speed and with optional motion disabled. Follow the project's input and capture restrictions. Separate deterministic playback evidence from a player's judgment of latency and comfort.

## Check the relationship between projections

For a rectilinear camera, horizontal FOV is twice the arctangent of aspect ratio times the tangent of half the vertical angle. A 70 degree vertical view at 16:9 spans about 102.4 degrees horizontally. Compare equivalent projections before blaming sensitivity. Recheck the sight and near obstacle with independent weapon projection, during a rapid turn and after resize. Track where the next accepted shot lands with optional shake on and off. Compare input and body traces with [movement](../game-fps-movement/SKILL.md) before smoothing away a simulation hitch.

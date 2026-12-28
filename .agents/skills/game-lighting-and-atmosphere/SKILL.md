---
name: game-lighting-and-atmosphere
description: Design or troubleshoot game lighting, fog, smoke, shadows, exposure and atmosphere when routes or enemies disappear. Skip unrelated material edits.
---

# Lighting and Atmosphere

Start with a current player view and the intended mood. Mark the route, target silhouette, hazard, pickup and distant landmark that need separation. Check how early each must read at travel speed. Preserve the approved palette and the lighting direction of the [sky](../game-skybox-and-vistas/SKILL.md).

## Shape light in passes

1. Establish exposure and ambient range under neutral conditions. Add the main source and broad shadows. Check grayscale separation at gameplay size before relying on hue. Keep enemy outlines distinct against both bright openings and dark walls.
2. Place local lights where fixtures, openings or reflected light explain them. Lead the eye toward choices. Reserve the strongest changing contrast for meaningful actions. Check that shiny materials, emissive signs and bloom do not imitate pickups or attack cues.
3. Add distance fog for depth and local smoke for movement. Check near combat visibility, distant silhouettes, transparent edges and particles crossing sprites. Keep a readable route during blackouts and emergency cycles.
4. Bake stable lighting where supported. Reserve dynamic shadows for changing geometry or essential cues. Inspect light leaks, shadow bias, contact, cascade transitions and overlapping lights at peak action.

Run both directions through bright and dark transitions. Turn quickly, fire, trigger the densest effects and observe exposure recovery. Compare fixed exposure, base light, shadows, fog and post effects separately to isolate failures. Check quality fallbacks with effects disabled. Capture matching frames and motion with frame times. State which cue failed, from where and for how long.

When adding lights, check the per-material light limit on the enemy, weapon and environment. Compare a moving target at the same distance with fixtures off, fixtures on and a muzzle flash. Even a dim light can displace an important rim light when the renderer selects lights by list order. Filter unrelated fixtures before raising the limit. Check both the full and reduced effects paths.

## Check recognition at the worst instant

Compare the darkest attacking silhouette against its darkest reachable background and the brightest muzzle effect against an exit. Hold camera, pose and exposure constant while isolating fog, then release exposure during a rapid transition. Check the first recognizable attack frame against the actual dodge deadline. Retain the cue on lower settings. Review simultaneous flashes with [accessibility](../game-fps-accessibility/SKILL.md) before relying on player testing.

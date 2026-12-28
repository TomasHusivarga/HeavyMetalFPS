---
name: game-vfx-artist
description: Create or refine game particles, muzzle flashes, projectile trails, explosions, impact bursts, smoke, sparks, decals, shockwaves and effect performance. Skip authored lighting alone.
---

# Game VFX Artist

Start with a cue's gameplay purpose, owner event, world position, direction and required lifetime. Capture the unmodified shot. Define what must remain visible through the effect and which information must survive the lowest quality setting.

## Shape the effect

Block a dominant silhouette and motion arc before small particles. Sketch onset, peak, breakup and disappearance beside the action timeline. Match emission to the emitter's transform at the event. Keep attached glow in local space and released debris in world space where appropriate. Test sudden turns and pooled reuse.

For an explosion, separate the immediate contact, broad expansion, fragments, smoke and residue. Vary speed, size and opacity over life to explain energy loss. Check depth intersection and transparent ordering from both sides. For fast trails sample the travel path across slow frames and terminate at the actual hit. Clear history on relocation. Clip decals to the intended receiver and inspect moving objects, corners and thin walls.

## Protect play

Compare one instance with a synchronized crowd. Measure screen coverage, transparent overdraw, emitters, lights, live particles, frame times and memory after settling. Test a smaller render scale to isolate fill cost. Reduce overlapping smoke, decorative sparks and lingering marks before suppressing essential cues.

Review at normal speed and step through the brightest overlap with the [visual effects rubric](../game-visual-review/references/vfx.md). Check [flash reduction](../game-fps-accessibility/SKILL.md), peripheral visibility and muted recognition. Reject effects that hide the next dodge or leave debris after reset.

---
name: game-visual-review
description: Review composition, lighting, materials, shader quality, cameras and effects in a running game.
---

# Game Visual Review

Inspect the whole route before zooming in. Check landmarks and negative space in grayscale. Use [framing](references/follow-and-framing.md) to check movement and occlusion. Inspect objects against their background at the real camera angle. Confirm ground contact, directional wear and silhouette at the closest playable view.

Identify the active [renderer](references/renderers.md). Isolate light, normals, roughness, UVs and masks before changing [shaders](references/shaders.md). Inspect near and distant LODs through motion. Use [effects](references/effects.md) and [VFX](references/vfx.md) for timing, overlap and cost. Review fallback materials, optional effects disabled, reduced motion and target hardware. Finish on the original route with the full presentation enabled.

## Comparing a real-time asset with its source

Review the exported asset in the target renderer. Match pose, camera axes, projection, framing and scale across the full turn. Keep the source image independent of the model's textures. Check a free orbit between captured angles. Label the source and runtime sides and disclose lighting differences.

Count evaluated meshes and converted curves in the source. Validate exported tangents, joints and weights, then reimport. Compare silhouette masks without ground or shadows using intersection over union. Check the lowest-scoring view at full resolution. A close outline can still hide missing material detail. Inspect UV coverage, gloss, edges and grazing highlights independently. To measure compression, render the lossless and compressed exports with identical runtime settings. Record hardware, resolution, warmup and frame-time distribution. Keep single-model measurements distinct from gameplay performance.

For a first-person material pass, capture the same hip, aim, recoil and open reload poses before and after the edit. Follow a highlight across the moving metal and check nearby skin and fabric under the same light. Verify suspended props at both endpoints from the entry, reverse route and lowest playable angle. A connection hidden by a silhouette at spawn can separate through parallax.

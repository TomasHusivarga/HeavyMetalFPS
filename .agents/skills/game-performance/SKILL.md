---
name: game-performance
description: Profile player builds and investigate large imports, textures or frame spikes.
---

# Game Performance

Measure a repeatable path on the intended device in a representative build. Record hardware, resolution, settings, warmup and frame-time distribution. Separate CPU, GPU, allocation and I/O costs using [profiling](references/profiling-and-budgets.md). Compare one variable at a time and require a measurable improvement with acceptable visual impact.

Use a profiler or size report for the chosen runtime. Inspect actual build inclusion, compression overrides, mip levels and atlas membership before acting. A source scan only estimates risk. See [textures](references/gltf-textures.md) and [desktop deployment](references/platform-desktop-steam.md).

## Allocate detail at combat distance

Start with a visually convincing candidate and retain the independent reference under [visual review](../game-visual-review/SKILL.md). Compare camera-space size, silhouette, highlights and material transitions at the actual encounter distances. An asset with fewer triangles can preserve more visible detail through better normals and roughness. Measure the first downgrade that changes a readable cue. Check repeated actors together, including the cost of skinning, shadows, transparent effects, texture residency and draw calls. A single isolated render cannot establish a crowd budget.

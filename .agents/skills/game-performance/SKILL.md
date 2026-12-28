---
name: game-performance
description: Profile player builds and investigate large imports, textures or frame spikes.
---

# Game Performance

Measure a repeatable path on the intended device in a representative build. Record hardware, resolution, settings, warmup and frame-time distribution. Separate CPU, GPU, allocation and I/O costs using [profiling](references/profiling-and-budgets.md). Compare one variable at a time and require a measurable improvement with acceptable visual impact.

Use a profiler or size report for the chosen runtime. Inspect actual build inclusion, compression overrides, mip levels and atlas membership before acting. A source scan only estimates risk. See [textures](references/gltf-textures.md) and [desktop deployment](references/platform-desktop-steam.md).

# Review in play

## Match the question to the evidence

| Evidence available | What can be judged | What remains open |
|---|---|---|
| Brief or concept | Intent, design constraints, plausible techniques | Actual runtime appearance and cost |
| Screenshot | Read order, contrast, scale, contact, layout and obvious artifacts | Temporal stability, response, sound and offscreen behavior |
| Clip with audio | Motion, transitions, rhythm, masking and synchronization | Input latency without input timestamps, performance without telemetry |
| Scene or build | Reproducible states, asset bindings, renderer and player experience | Other hardware, inputs or states outside the sample |

## Compare fairly

Keep the source capture outside any overwritten output folder. Match build state, viewpoint, resolution, zoom, HUD, progression, exposure, light, weather and animation phase except the variable being changed. For stochastic effects compare representative sequences. Match playback levels for audio comparisons so louder does not automatically win.

1. **First glance.** At small size identify the subject, activity and route. Look again in grayscale for competing values and at native size for edges, clipping, texture seams and UI. A diagnostic view can reveal a problem. The final judgment belongs to the normal player view.
2. **During play.** Watch approach, onset, peak, release and recovery at normal speed. Track a single actor through occlusions. Scrub only to isolate a fault. Listen for early or late cues, missing transitions, repeated accents and tiring loops. Check whether critical information survives muted play.
3. **Under pressure.** Compare calm and crowded states, bright and dark backgrounds, rapid repetition, cancellation and re-entry as applicable. Inspect another location or asset that shares the changed material, rig, atlas, mixer or theme. Include supported accessibility settings.
4. **Cost.** If the change is expensive, compare CPU and GPU frame times, spikes and memory at the same workload on the target device. Separate warm-up from steady state. A target of 60 frames per second gives the whole frame about 16.7 ms. Measure the effect's incremental cost before changing quality tiers.

## Decide what to keep

Keep a change when it improves the intended read without undermining another required state. A prettier still that hides incoming passengers during play fails the route check. If two approaches read equally well, prefer the simpler one with lower measured cost. Pixel differences locate changes but cannot grade art. Use an independent first read when the creator already knows where to look and the decision will affect many assets.

Record the observation, cause if confirmed, correction, comparison and remaining uncertainty in the project's existing format. For example, “The sign now stays visible through the crowd because the moving flags sit behind the roofline. Checked at default zoom during two arrivals. The narrow layout still needs review.” Use observations from the current work only.

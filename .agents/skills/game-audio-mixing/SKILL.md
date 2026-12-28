---
name: game-audio-mixing
description: Mix game audio, fix masking, clipping, pumping or disappearing cues, tune EQ, compression, ducking, bus routing, loudness, reverb sends and playback priorities. Skip standalone voice processing.
---

# Game Audio Mixing

Define the cue the player must recognize in each state and the sounds allowed to recede. Inspect the existing graph, controls, platform, output format and reference mix. Preserve intentional contrast between quiet exploration and combat.

## Balance from source to output

1. Trace each source through its emitter, group, sends, returns, user volume and master. Look for duplicate dry paths, bypassed controls and effects audible after their group is muted. Keep authored gain, runtime automation and player preferences separate. Never overwrite user volume when a snapshot ends.
2. Establish a repeatable reference scene and listening level. Balance dry sources first. Anchor the most important cue, then add weapons, threats, world, interface, ambience and music as applicable. Preserve peak room for simultaneous events. Check individual groups and the final sum.
3. Diagnose a buried cue in order. Verify it fired and survived playback limits. Inspect distance, occlusion and channel routing. Find the competing event by muting one group at a time. Try spacing, arrangement, [source edits](../game-sound-effects/SKILL.md) and spectral separation before global gain changes.
4. Use compression for excessive level variation, targeted ducking for brief competition and a final limiter only for occasional peaks. Monitor gain reduction and compare at equal perceived level. Protect warning direction and attack edges. Coordinate score changes with [game sound](../game-sound/SKILL.md).
5. Assign concurrency limits from measured overlap. Preserve nearby threats and unique confirmations before distant repeats. Fade displaced tails. Test pool reuse, pause, restore, menu transitions and restart for leaked loops, doubled returns or stuck attenuation.

Follow [the mix review](references/mix-review.md). Record the build, scenario, routing change, before and after measurements, listening verdict and missing checks. Keep background playback muted. Meter readings alone cannot establish clarity.

## Protect the decision under load

Run identical inputs through a single threat, repeated shots, dense score and a sudden quiet interval. Record the warning event, emitter allocation, bus gain and final output. If a warning fails with the music muted, investigate timing and spatial routing before adding ducking. If it disappears only at peak density, compare a shorter competing tail against targeted attenuation. Verify the [warning window](../game-combat-audio/SKILL.md) and check that pausing during a duck or changing a user slider restores the intended mix.

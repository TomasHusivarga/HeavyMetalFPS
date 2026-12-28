---
name: game-sound-effects
description: Create, layer, edit or diagnose game sound effects, weapon reports, impacts, footsteps, machinery, explosions, spatial cues and environmental processing. Skip voice processing, score composition and mix-only changes.
---

# Game Sound Effects

Start with what the player must hear, where it comes from and what they should do next. Inspect the active build's event, existing sounds and [game sound](../game-sound/SKILL.md) conventions. For a revision compare a current capture with the requested change. Preserve source rights, editable layers and the project's approved generation workflow.

## Build one recognizable event

1. Identify the exact trigger, source position, material, intensity, start, stop and interruption. Separate local feedback from sounds emitted into the world. Schedule from the accepted event. A denied attempt should never produce the live effect.
2. Start dry. Shape the onset for recognition, the body for weight and the decay for material and scale. Remove layers that add level without changing character. Trim leading silence, preserve attacks and fade exposed edits. Check combined polarity, timing and mono playback before widening.
3. Process for a specific reason. Filter rumble that steals headroom, reduce a ringing resonance, or add controlled saturation to carry weight on small speakers. Level-match bypass. Delay or reverb should describe the space without smearing the next attack. Avoid stacking baked and runtime room tails by accident.
4. Build variations around a stable identifying cue. Choose takes by surface, force or action phase. Avoid immediate repeats when alternatives exist. Bound pitch and gain variation by gameplay recognition. Check how playback-rate changes affect length and synchronization.
5. Register positional emitters at contact, not at a moving actor's later location. Inspect distance falloff, obstruction, room changes and listener orientation. Test left, right, behind and above with the player rotating. Keep local mechanical cues stable. Coordinate [mix priorities](../game-audio-mixing/SKILL.md) for rapid repetition.

Use [the effects bench](references/effects.md) for weapons, collisions, footsteps and moving machines. Review a single action, sustained use and an abrupt stop. Compare event time against the rendered waveform and animation. Report source, processing, event timing, variation and listening evidence. Keep system audio muted during background work. Mark perception unverified without an approved private audition.

## Test recognition without a loudness advantage

Compare matched-level dry contacts on two materials. Play the shortest interval the weapon permits. If distinction vanishes when the tail overlaps the next shot, move material information into the onset or shorten a competing resonance. Test a moving source with a stationary listener, then reverse roles. Confirm a contact stays at its surface after the emitter leaves. Use [combat audio](../game-combat-audio/SKILL.md) when a correctly authored cue still arrives too late to act.

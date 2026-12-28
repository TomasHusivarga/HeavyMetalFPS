---
name: game-sound
description: Design interactive sound, ambience, cue priority, loop transitions and adaptive music.
---

# Game Sound

Map sound to real events and existing mixer routing. Test the quietest and busiest states, repeated rapid triggers, voice limits and transitions. Keep critical cues legible alongside music and provide visual equivalents. For [adaptive music](references/adaptive-music.md), separate rise and fall thresholds and align changes to the musical phrase.

Use cleared PCM16 WAV files under outputs/qa/audio. Run python -B scripts/audio/analyze_loop_seam.py outputs/qa/audio/input.wav. For a crossfade use python -B scripts/audio/crossfade_loop.py outputs/qa/audio/input.wav --output outputs/qa/audio/loop.wav. Check the shortened duration and event timing. Inspect a private capture through several repetitions. Keep the system muted and leave listening pending if private audition is unavailable.

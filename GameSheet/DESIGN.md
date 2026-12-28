# Game design

## Player experience and core loop

The working concept is a browser shooter with the fast movement and combat of classic DOOM, heavy metal monsters and an original metal soundtrack.

## World, characters and mechanics

## Art, camera, sound and interaction

Use [Factorio](https://factorio.com/blog/post/fff-19) as the reference for detailed, smoothly animated pre-rendered sprites. Model, rig and animate monsters in Blender. Keep the editable 3D source and render transparent frames from first-person viewing angles. Preserve smooth edges, subtle shading and material detail through export. Skip pixelation, palette reduction and deliberately choppy animation.

Trial one monster from eight directions. Pack the frames into sprite sheets with a fixed ground anchor. Pick the view from the player's position relative to the monster's facing. Preserve the current animation time as the player circles it, including through attack contact. Keep collision and damage independent of the displayed frame.

The score must respond to events during play. Use modern DOOM as a reference for responsiveness. The player can shoot, dodge and reload freely.

Proposed first encounter

- Start with amplifier hum and distant percussion. Give the first ambush an immediate accent, then bring the main riff in on the next beat.
- Build pressure from active threats and incoming attacks. A player dodging without scoring kills should still hear the fight escalate. Add double-kick drums and another guitar layer during sustained pressure.
- Hold the groove through short gaps between waves. Reserve the closing hit for a confirmed encounter clear, then let feedback decay into the room tone.
- Keep layers aligned to the audio clock. Change riffs at phrase boundaries and leave enemy attack cues audible over the loudest mix.

## First playable milestone and acceptance criteria

Circle the first monster during a charge and an attack. At the closest fighting distance, compare the browser sprite with the Blender render. Check that leather creases and metal highlights survive and that hair and chains follow the body smoothly. Watch for sudden angle changes, shimmering edges and visible flatness from stairs. Check foot placement, weapon reach and attack timing. Measure texture memory and frame times with a crowd before choosing the final resolution, frame rate and direction count.

Play the same encounter twice, once aggressively and once defensively. Check that the score follows both runs, avoids restarting between waves and resolves exactly once. Repeat after pause and browser tab switching. Listen for drift, gaps and masked attack warnings.

## Owner decisions and approved references

The tone is gritty, loud and aimed squarely at guys. Adult women with exaggerated pin-up curves, large busts, plunging necklines, deep cleavage and tight leather pants are part of the heavy metal fantasy.

For the first visual pitch, draw on airbrushed metal album covers and biker posters. Give black leather broad streaks of stage light and chipped chrome a few sharp glints. At sprite size, check that each character's stance, hair and weapon are recognizable against a smoky stage before adding studs and chains.

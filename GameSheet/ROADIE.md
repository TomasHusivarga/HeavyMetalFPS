# House Lights · Roadie

## Locked choices

- The builder is the band's roadie and a gifted backyard mechanic. 02A in outputs/concepts/power-armor is the approved art. His reclaimed stage hoist, taped hoses, flame-painted red pauldron, teeth on the welding shield and torn concert shirt distinguish him from a manufactured soldier. The back is inferred from the winch, drive and exhaust routing.
- The player stands 3 m in armor with a perceived mass of four tonnes. Aim remains responsive. The Jawbreaker keeps its six rounds, shot cycle, transfer timing and recoil. The player can pick off the charging Razor or let it commit and cross its attack. A forward shoulder check makes the environment a weapon.
- Maintain one full rig for cutscenes. At eye level remove camera-obstructing parts, expose the moving belt, legs and boots when looking down and adapt the wrist to the weapon. Share geometry between views. Keep the existing 01C dock and gantry, finite roster, secret and stage reveal.

## Build and verification order

1. Replay both routes on the previous build. Reproduce the old height, missing dodge and uncommitted attack. Change the fixed-step rules first and rerun combat, geometry, pursuit, inventory and route checks.
2. Build the sealed Blender character and inspect eight views, including back and both arms. Verify rig, materials, dimensions and exported file. Compare the game at rest, in motion, on both slopes and on the moving lift. A free-floating torso, a lens inside armor or a wrist disconnected during a shot fails the check.
3. Match the first-person arm to the reference, give the attack a readable lane and visibly interrupt it. Time body inertia, metal contacts, danger cues and adaptive score to game events. Compare normal, reduced effects and muted exercise.
4. Review the stage approach, heights and occlusion from the new camera. Keep the monster recognizable against stage lights and the central path open to fire. Test routes from spawn to the end panel plus restart and showcase.
5. Check the actual release zip, commit only the reviewed sources and use the project's Pages workflow. Confirm live entry, both exits and the showcase. Keep audio and model sources local. Record creative and native-input checks separately.

The field guide's Q01–Q14 are the test checklist. Human preference, native pointer lock and listening on the player's device require separate hands-on play.

## Rebuilding the character and display

The full model is in `outputs/roadie/Roadie-02A.blend`. Frame 0 is the neutral pose. Frames 1–128 at 24 fps contain the standby action. The weapon follows Grip on the right hand. The game loads the matching `Roadie.glb` once. The menu plays the whole action, then the first-person view selects the lower body and breastplate, solves the knees and attaches matching wrist guards to the guns. A separate loader hand takes over during the reload.

1. Keep the approved `outputs/concepts/power-armor/02A-roadie.png` and the original `outputs/roadie/roadie-atlas.png` locally. The hosted concept and texture artwork provide the hand-painted markings, bare steel, leather and concert graphic. Keep the previous `outputs/jawbreaker/jawbreaker.glb` for the whole character. The Blender scripts save into outputs/roadie. Preserve any manual revisions as separate sources before regenerating.
2. With the game root as working directory, use Blender 5.2 in background mode. Run `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P scripts/roadie/build.py` for the master and rigged GLB. Add `-- --hero --angles --beats` for visual QA when needed. Run `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P scripts/jawbreaker.py -- --roadie` for the articulated first-person revolver.
3. The original Stage Iron typeface is drawn in scripts/roadie/lettering.py. Install FontTools 4.69.1 and Brotli in the local Python environment and make FFmpeg available. Run `python -B scripts/roadie/lettering.py` to build stage-iron.woff2 and a compressed copy of the atlas for the HUD. The browser package embeds both. The lightning and skull are from the character's shirt. Text, cartridges, health and rush reflect game state.
4. The score and boot recordings are original Sound outputs. Run `python -B scripts/roadie/sound.py outputs/roadie/sound/music-50s-1de797e31a8a.wav outputs/roadie/sound/music-9s-41e5aaa9ac02.wav` to derive the browser clips. The mixer also uses the existing five game recordings in outputs/black-mass/motion/foley/source. A separate impact cue was unavailable. The score follows threat, breaker activation and the lift. Shots and attacks play immediately.
5. Follow [the playtest and release checklist](PLAYTEST.md). The user reviews the current build on Pages. Keep recordings for targeted diagnosis only and remove temporary review video once the check is complete.

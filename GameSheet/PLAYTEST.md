# First repeatable playtest

## Survival

Survival opens first in the [browser game](https://tomashusivarga.github.io/HeavyMetalFPS/) and the [offline build](../outputs/browser-demo/House-Lights.html). Start with Stud Driver on Loud. Move with WASD, turn with the mouse, fire with left click and aim with right click. Watch the rig fire on its own as you close in for a manual headshot. Collect crystals and pick an upgrade with 1, 2 or 3. Check that the arena pauses while you choose. Reload with R, swap to the shotgun with 2, jump over shockwaves and use Q to dodge a charge. Escape pauses the run.

Press Tab and pin Cinder Works. Sprint through the arch and bear left. Enter the Cutting Room, face the cracked panel behind the amp and rush with Q. Claim a reward, turn back to the amp, use E and stay inside its ring for ten seconds. Check the charge, incoming attacks, new circuit and return route. Pin another district or return to the Pit. Finish the Last Press and try an Encore. After a death or clear, fit an earned item in the Workshop and check that it survives a reload.

Open Tab, choose B-sides and pin a stage. Step onto its stamped disc and tap E. Check that the champion's name replaces the pin and that ordinary waves continue. At Drop Hammer, press Space to jump the expanding ring. At Split Rail, stand between the marked lanes and sidestep the next spread. Try F during a windup, then Q to interrupt the braced reply.

After winning, check the 25 scrap notice, map and pause summary. Jump into a pack with Stage Dive charged. Check the ring, the hit marker when only the first target dies and the three-second refill. With Fork Shot, look for the coils on both guns and shoot into a group near a wall. The two arcs should stop at cover. Keep both rewards for an Encore, then confirm a fresh start clears them.

### Reproduce a release

1. Install the root and model-review dependencies from their lockfiles. Use the approved local assets. After changing the lossless HD Razor export in `outputs/pit-razor-hd`, run `python -B scripts/model-review/compact.py --hd --combat` to make the smaller combat copy. The showcase still uses the separate `--hd` web export.
2. Run `node scripts/model-review/house/build.mjs`, then `node scripts/model-review/house/standby.mjs` in the muted background browser. Inspect both captures under `outputs/roadie/standby*.webp` for the whole Roadie, stage and clear menu area. Rebuild the legacy viewer with `node scripts/model-review/build-showcase.mjs`. Package the site with `python -B scripts/model-review/package_pages.py`.
3. Check the package with `python -B tests/encore-package.py`, `python -B tests/encore-textures.py`, `python -B tests/encore-skinpack.py` and `python -B tests/pages_workflow.py`. Use `node tests/encore-download.mjs` to check that the six enemy models share the same twelve downloaded finishes and that the Armory reuses them.
4. Run each browser check separately, in a muted background shell. Use `node tests/encore-browser.mjs --package` for first shot, support, map, pause and restart. Add one of the following options per run. Repeat with `--lite`. Replace `--package` with the canonical HTTPS root for a live check, or omit it to use the standalone game.

| Option | Route |
| --- | --- |
| `--double` | Draw the double barrel, fire each side, check ejection, one- and two-round loads, crouch and swap |
| `--switch` | Switch to House Lights while the last death cue is playing, check audio stops in the menu and resumes in combat |
| `--explore` | First vault, amp, death, scrap, new finish, suit mod and restart |
| `--circuits` | Breach all four vaults, hold every amp, return to the Pit and check gear and earnings |
| `--headliner` | Complete all four amps and vaults on Loud, kill the Last Press and equip All Access |
| `--hammer` or `--split` | Pin that stage, issue the challenge, check the tell, attack, reward and reset |
| `--festival` | Defeat both champions on Road Crew and trigger both powers |
| `--double-bill` | Complete both B-sides, all vaults and all amps in a fresh Loud run, then beat the Last Press and check all six finishes |
| `--full` | Play all twelve waves, choose upgrades, kill the Last Press, check the clear and restart |
| `--overtime` | Win the initial set and two two-minute encores, checking payouts and resets |

These routes use seed 123 with controlled frames. For real-time measurements run `node tests/encore-performance.mjs --size 1920x1080 --draws` for opening costs and `node tests/encore-stress.mjs --draws` for twelve seconds in the busiest stretch of the second encore. Record the renderer, drawing-buffer size, stalls and frame percentiles. Use `node tests/encore-world.mjs` for matched district and enemy views and `node tests/encore-sound.mjs` for a silent offline mix check.

To measure an entire set in real time, rebuild the archive, then run `node tests/encore-concert.mjs --draws`. Use `--seconds 20` for the opening or `--lite` for the lighter renderer. This check bundles the current game source with a pilot that reads the game state and sends ordinary input events to the windowless game. The archive supplies the media and page. Record per-wave frame intervals, stalls, hardware, seed and outcome. The pilot runs on the browser clock, so two plays of the same seed may diverge. Run the separate package routes to verify the exact release.

Run `node tests/encore-startup.mjs` for wide and standard loading screens, selecting a rig while downloading, interrupted transfers and retries. Run `node tests/encore-workshop.mjs --package` for progression and repeated preview rotation, `node tests/encore-options.mjs` and `node tests/encore-controls.mjs` for settings and key bindings, and `node tests/encore-capture.mjs` for mouse capture failure. Use `node tests/house-package.mjs` for the legacy bookmark, switching tracks, Armory and shared combat model. Confirm both House Lights routes and the model showcase separately.

## Roadie

On the title screen, check the whole welding shield, the hoist, the hanging hand cannon and both boots. Enter immediately and again after the full standby motion. Look down to check the waist, left fist, tabard and boots on the bridge. Turn, walk, strafe, crouch, jump and land. Repeat uphill, downhill and on the lift. The body should respond to the ground without moving the reticle.

Let the first Razor raise its cleaver, hold A or D and tap Q. Check that the swing misses along its original path and the blue meter refills. Shoot the exposed face, then retry with a shot to the chest during windup. Compare a forward Q in the open with one near solid cover. Check the different marks for a hit and a kill. Hold Shift and W and press C at speed to slide.

Run `node --test tests/roadie.mjs` for shoulder checks, evasion, face shots and movement. Then run the first_level sequence in profiles/game.yaml. Use `node tests/roadie-browser.mjs --stance` for the turn and `node tests/roadie-browser.mjs --lite --narrow` for the shorter weapon view. Check six display sizes with `node tests/house-hud.mjs`. Inspect the actual HTML with health at 12, 100 and 150, the last cartridge, two shells, cooldown, pickups and reload. The gear, objective and hit marker must remain readable with sound muted and reduced motion enabled.

## House Lights geometry

Run `node tests/house-integrity.mjs` for the bridge retreat, contact slides with player and enemy radii, firing across the shutter and gantry, ramp traversal and grounded lift boarding. Run `node tests/house-geometry.mjs` separately from the other browser checks. It builds the real hall without actors, probes the supports, both slopes and lift, and records twenty-four views in outputs/qa/level-integrity. Keep material.png in outputs/concepts/house-lights and ash-sky.png, panels.png, iron-arch.png and apparition.png in its rebuild-01 subdirectory. Inspect the fork at the desk, freight hoist, gantry return, breaker, pass behind the right stack and lift. Compare with full combat using the background checks below. Repeat with `node tests/house-browser.mjs --lite`.

## Background checks

After installing the project dependencies, run `npm run setup:browser` once per Playwright version. Run `npm run test:background` to verify virtual input, House Lights and the showcase serially. The tests use a muted headless shell and page-only input. Do not use the older scratch scripts that launch installed Chrome. Native permission prompts, Escape confinement and desktop focus require a separately agreed interactive test. Timing samples with a controlled browser clock are unsuitable for performance comparisons.

## House Lights

Fire once, pause with Esc and select Resume. Confirm five rounds remain. Pause again and select Restart level. Expect the bridge spawn, full health, Jawbreaker with 6 / 24, the breaker objective and a fresh encounter. Check the same action after death and completion. Restart must preserve the mute setting.

Jawbreaker starts equipped. Hold right mouse to aim while pointer lock is active. Fire once from the bridge, move while reloading and fire again. Press 2 for the shotgun and 1 to return. Check that each gun keeps its ammo. Ammo boxes give 12 rounds and six shells. Run `node tests/jawbreaker.mjs` to check cadence, damage, reloads and inventory. Use the [Roadie build notes](ROADIE.md) for the armored hand cannon.

Compare the bridge, breaker and lift in the default build and with `#lite` appended to the file URL. Reload after changing the hash. Lite retains distance fog and direct lights but skips dynamic shadows, volumetric scattering and screen-space ambient occlusion. Run `node tests/house-browser.mjs --lite` for separate captures in outputs/qa/house-lite.

Open the game in desktop Chrome, select House Lights and choose Enter the pit. Aim with the mouse, fire with left click, reload with R and bash with F. Move with WASD, sprint with Shift, jump with Space and crouch with C. Use E near the breaker and lift. M toggles sound. Esc pauses. If pointer capture is unavailable, choose drag mode and hold Aim to turn.

Start on the bridge over the gorge. A Pit Razor crosses the open floor. The center barricade blocks the direct approach. Loading on the left offers health. Rigging on the right offers ammunition. Both lanes turn inward before the speaker stacks. Throw the central breaker to open the barricade and draw the guards from both ends of the stage. Check that the bell swings and tolls. Clear the four guards, then step onto the green lift facing the bell and press E. Check for the crowd flash, final stats and replay. On the second run, try the other lane and investigate behind the road cases.

Build with `node scripts/model-review/house/build.mjs` after installing the root and model-review dependencies. The standalone build embeds the combat Pit Razor, five existing foley clips, the venue art listed above, the Roadie models, the HUD art and audio. For Pages, follow the Survival release steps above and verify the actual archive with `node tests/house-package.mjs`. The web level preloads the shared Razor once. The offline build stays self-contained. The browser test drives a timed mouse and keyboard sequence through the standalone file and saves captures in outputs/qa/house. A fresh player's time and route discovery remain unmeasured.

## First-person showcase

Open [Model showcase](https://tomashusivarga.github.io/HeavyMetalFPS/Dakka-Showcase.html) in desktop Chrome. Click to capture the mouse. Move with WASD, hold Shift to sprint or C to crouch and press Space to jump. Circle both models and try G near the boss to see the shroud and chains respond. Esc releases the pointer. Use 1, 2 and 3 to return to Pit Razor, Black Mass or both. H toggles the HUD and F toggles fullscreen.

Select Pit Razor (1) or Black Mass (2). Use the Idle, Walk and Run buttons or 4, 5 and 6. V cycles the follow camera through five angles. Each creature keeps its own speed. Click the ground to return to first person. The speed keys still affect the selected creature. The overview (3) returns control to Pit Razor.

Check the boss in profile. Look for continuous support while stalking, hind drive, suspension and staggered front catches at speed. Brake into idle and check all four feet, blade clearance, chain swing and cloth recovery. Press G for a gust. Switch back to Pit Razor and check knee compression, ankle contacts, trailing hair and loose leather. Run `node tests/mass-stride.mjs` and `node tests/stride.mjs` against the HD exports.

Install dependencies with `npm ci --ignore-scripts` at the root and `npm ci --ignore-scripts --prefix scripts/model-review`. Generate the two showcase variants from the same Blender sources as the model reviews. Append `-- --hd` to the Blender invocations of pit_razor_runtime.py and black_mass_runtime.py. Append `--hd` to compact.py and check_import.py with the existing boss flag where applicable. These variants use outputs/pit-razor-hd and outputs/black-mass-hd. Release the matching disposable markers after checking the GLBs.

Run `python -B tests/skull_atlas.py outputs/black-mass-hd/Black-Mass-web.glb` with NumPy and Pillow. Run `node tests/stride.mjs`, `node scripts/model-review/build-showcase.mjs`, then `node tests/showcase.mjs`. Pass the Pages URL as the first browser test argument to check the published version. The build writes the offline HTML and the four web files in outputs/showcase-pages.

Run tests/pit_bite.py with Blender on the forged Pit Razor before baking. Check the recessed throat and both sides of the lower gum in the exported model.

At a substantial playable milestone, follow the Survival release steps above for both pages and verify the resulting archive. Attach showcase.zip to a new showcase- prefixed GitHub release. Run Publish showcase from main with that tag and the archive SHA256. Check the deployment and run tests/showcase.mjs and tests/house-browser.mjs with their respective HTTPS URLs. The root should open Survival with House Lights available from its menu. Verify the Model showcase link, return to play, and the old House-Lights.html link with #lite. Run `node tests/house-package.mjs` with the HTTPS root to check the live redirect and the shared model. The previous tag and digest allow rollback.

## Pit Razor duel

Open [Pit-Razor.html](../outputs/browser-demo/Pit-Razor.html) in desktop Chrome. Press Enter. Wait about 0.8 seconds and fire twice with Space, about half a second apart. One centered hit should stagger him. The second should finish him. Press Enter for a rematch and let him swing. Check for 75 health, then pause with Escape. Repeat with a sidestep as he draws back his cleavers. A clean close hit during wind-up should interrupt the attack.

Verified the win, rematch, damage and pause in headless Chrome. Run `node tests/pit_razor.cjs` for the missed shot, reload, dodge, point-blank kill and restart checks. Physical mouse feel and audio balance need player review.

For development, install Node 24.12 or later, Python 3.14 and desktop Chrome. Run `npm ci --ignore-scripts` from the game root. With the 21 PNGs in `outputs/duel-sprites`, run `npm run check` for lint, type checks, direct gameplay and import tests, packaging and offline browser checks. Run `python -B -m unittest discover -s tests/asset_pipeline` for asset checks.

For a source-only test in PowerShell, set `$env:DUEL_FIXTURE='1'`, run `npm run check`, then clear it with `Remove-Item Env:DUEL_FIXTURE`. This uses a silent placeholder in a separate disposable directory. For a local comparison, preserve the pre-change HTML in `outputs/duel-baseline`, run `node tests/duel-browser.mjs --baseline` before editing, then `node tests/duel-browser.mjs --compare` after rebuilding with the same assets and Chrome version.

To regenerate missing sprites, run `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P scripts/pit_razor.py` with Blender 5.2.5, then `python -B scripts/build_duel.py`. The output is a standalone HTML file and ZIP. Generated assets stay local. The build embeds shot, iron, roar and crash WAVs from `outputs/black-mass/motion/foley/source` when available. Without recordings the sprite build runs silently.

Record one real player action from launch through visible feedback and recovery. Use the same scenario after each relevant change.

## Weapon feel

1. Start with a loaded weapon in a quiet room. Fire at steel, then at a monster. Compare the initial kick and report with the later impact. Repeat with the score at full intensity.
2. Fire at one target and flick to a second during recoil. Shoot again as soon as the weapon is ready. Check for input lag, aim pulled back toward the first target, blocked sightlines and a gap after the ready cue.
3. Empty the weapon, try firing dry and reload while strafing. Attempt to fire just before and just after the latch closes. Try switching weapons before and after ammo is seated. Check the visible state, ammo count and sounds agree, with no free rounds, duplicate shots or stuck reload.
4. Repeat with sustained nailgun fire. Listen for identical repeating samples, clipped tails and harsh peaks. Check the wall pin remains audible. Repeat muted and with camera shake disabled to check visual feedback alone.
5. Capture input, accepted shot, first visible kick, audio onset, impact and next available shot at normal and lower frame rates. Review at normal speed first. Compare one tuning change at a time at matched loudness. Finish with an uninterrupted fight and record which version felt better and why.

| Item | Recorded value |
| --- | --- |
| Revision, runtime and target device | |
| Launch command and entry point | |
| Initial state, disposable save and seed if relevant | |
| Input sequence and timing | |
| Expected state and visible response | |
| Invalid action and expected recovery | |
| Restart and repeat result | |
| Actual result and evidence paths | |
| Remaining checks | |

## Pit Razor real-time review

Open [Pit-Razor.html](../outputs/pit-razor-runtime/Pit-Razor.html) offline in Chrome. Step through all eight buttons or arrow keys. Drag the right side for free orbit. Reset to the matched pose. Zoom and drag the left image to compare the jaw, blindfold, cleavers, wrist edges, ribs and hem. Toggle wireframe and return. The lighting is renderer-specific. Only the left panel uses source images.

Rebuild from the game root with Blender 5.2.5 in factory background mode, auto-execution disabled and Python errors fatal. Use a single export job at a time. Open the unmodified forged pit-razor-model.blend and run scripts/pit_razor_runtime.py. On a fresh load of the same source run scripts/review_pit_razor.py with -- --masks. The regular reference PNGs come from running that review script without arguments. Run the following after root dependency setup and with FFmpeg on PATH.

```powershell
npm ci --prefix scripts/model-review --ignore-scripts
python -B scripts/model-review/compact.py
node scripts/model-review/capture.mjs --masks --benchmark
python -B scripts/model-review/sheets.py
```

For the lossless variant use --master on capture.mjs before running the default web capture. Check both imports in an empty Blender background process using scripts/model-review/check_import.py. Verify the resulting sheets and viewer, then release the .keep marker in outputs/disposable/razor-bake-v1. Keep generated binaries and media outside Git.

## Black Mass browser review

Run Blender 5.2.5 in background mode from the repo root on assets/bosses/black-mass-unbound/black-mass-crucible.blend twice, first with -P scripts/review_black_mass.py and then with -P scripts/black_mass_runtime.py. Keep the job marker until review is complete.

```
python -B scripts/model-review/compact.py --boss
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P scripts/model-review/check_import.py -- --boss
node scripts/model-review/capture.mjs --boss --master --masks
node scripts/model-review/capture.mjs --boss --masks --motion --benchmark
python -B scripts/model-review/sheets.py --boss
ffmpeg -framerate 30 -i outputs/disposable/black-mass-bake-v1/wind-%03d.jpg -c:v libx264 -pix_fmt yuv420p -crf 16 -movflags +faststart -an outputs/black-mass-runtime/Black-Mass-wind.mp4
```

Open outputs/black-mass-runtime/Black-Mass.html in Chrome. Use Rest pose for the eight matched views. Inspect both bent scythe arms for stretched faces. Switch to rear-left, trigger Gust and pause with Chains & cloth. Check attachment points and the lower strips as the links swing. Resume, then reset to rest. Release outputs/disposable/black-mass-bake-v1/.keep after saving and checking the clip and sheets.

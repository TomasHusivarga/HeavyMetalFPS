# First repeatable playtest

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

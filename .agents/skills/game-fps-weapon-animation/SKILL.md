---
name: game-fps-weapon-animation
description: Create, tune or review first-person weapon and hand animation, shooting feel, kick, aim, sway, firing cycles, reloads, draw, swaps and interrupts. Skip pure stat changes and third-person-only work.
---

# First-person weapon animation

Read the weapon brief, current input and simulation rules and a player-view reference. Identify the first moment that feels wrong. Preserve the requested scope and the existing handling rules. For a new weapon prove a short playable sequence from draw through fire, reload and a second shot before building variants.

## Author for the view through the camera

- Establish the camera, viewmodel projection, weapon pivot, dominant grip, support contacts, muzzle and moving parts. Mark where the player must see the target, reticle, incoming attacks and HUD. Compare hip and aimed poses at actual gameplay size.
- Block key poses in silhouette. Track the muzzle, both wrists and one mechanical landmark through the arcs. Use the [pose and contact guide](references/poses.md) for handoffs, aiming, locomotion, interactions and switches. Check grip, finger curl and sleeve deformation at the fastest reversal. Inspect the exported result.
- Pick a source of motion for each channel. Compose the base action, movement, kick and final contact correction in a stable order. Attenuate conflicting layers during precision contacts. Avoid driving a prop from a hand that is itself following that prop. Use [game animation](../game-animation/SKILL.md) for rig and blend diagnostics.

## Make the shot immediate

Start the kick, muzzle effect and [report](../game-sound/SKILL.md) from the same accepted shot. Keep impact feedback at actual contact. A denied input must not play a live shot. Separate mechanical cycling from the earliest legal next shot. Keep aiming responsive throughout. Preserve any designed gameplay recoil and apply cosmetic motion once.

Give the first shot a clear change in spacing. Drive the main mass back fast, offset muzzle rotation and secondary movement, then brake into a controlled recovery. Choose the balance for this weapon. Let a new shot interrupt from the current pose. Test single taps, the fastest allowed pair, held fire, trigger release and an empty attempt. Compare with flash, shake and sound disabled individually.

## Treat reloading as a playable action

Use [the timing and interruption guide](references/timing.md) to map visible contacts, ammo transfer, chamber state where modeled, latch, sound and permission to fire. Cover partially loaded and empty states, limited reserves and cancellation where supported. Preserve simulation ownership. Never change firing cadence to fit a clip without an explicit design decision.

## Judge the result

Use [FPS playtesting](../game-fps-playtester/SKILL.md) for an uninterrupted fight. First watch at normal speed with the whole screen visible. Then inspect adjacent frames around input, shot, grip transfer and recovery. Test a rapid retarget, moving reload, switch and retry with reduced motion and at low frame rate. Compare one variable at a time with the same input and loudness. Report timing, visible defects and player preference separately. For advice or unavailable builds give the proposed test and leave runtime results open.

## Separate weight from damage

Replay identical hits with fixed [weapon mechanics](../game-weapon-designer/SKILL.md). Compare weapon motion alone, then target reaction, then matched-level audio and finally the full view. Record the first visible kick, strongest displacement, contact and first legal follow-up. If a heavier return changes the hit point when tracking a second target, inspect aim ownership. If hits look weak only against a crowded background, check [combat impact](../game-combat-impact/SKILL.md) before extending recoil. Include an empty trigger and a swap at the exact transfer frame.

## Compare the projected kick

After a rig or framing change, measure visible muzzle displacement as a fraction of screen height and weapon size as a fraction of width at rest, initial rearward travel, peak and recovery. Identical joint angles can produce very different screen motion. Match the lens, posture, aim mode and aspect ratio to the comparison. Confirm the bracer stays connected and the original shot interval still works.

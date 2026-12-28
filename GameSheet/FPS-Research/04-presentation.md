# 04 · What the player sees, hears and feels

**Design question.** Can a player fire into a crowd, distinguish a graze from a kill, hear another attacker and make the next dodge without losing control? Use this sequence as the joint review for art, animation, audio and camera. Each department can produce an impressive solo result and still ruin this moment.

The cited material supplies design context. The production methods and tests below are recommendations for an original game.

## Give the player a visual vocabulary

Begin with a sentence for the place at peace and one for the same place under pressure. For a converted industrial venue, a possible pair is “Follow the cable to the stage” and “Keep the swinging steel between you and the attacker.” If every surface screams equally, neither sentence survives.

[The Level Design Book on lighting](https://book.leveldesignbook.com/process/lighting) recommends addressing readability early in blockout. Its [environment art chapter](https://book.leveldesignbook.com/process/env-art) covers modular construction. Use both together. Build a single bay with a threshold, a return view, a raised path and an enemy. Compare under work lights, emergency lights and the cheapest supported setting before repeating the kit.

| Layer | Decision | Break it deliberately |
| --- | --- | --- |
| Silhouette | Give the objective one outline and each enemy a visible attack-bearing feature. | Shrink the frame, remove color and hide the HUD. Ask which shape can hit you. |
| Value | Reserve a quiet backing area at likely enemy heights. | Put the darkest actor against the darkest walkable wall and the brightest flash behind it. |
| Material | Teach the difference between sealed metal, usable machinery, breakable plates and decoration. | Present a fresh prop with the same visual language. Watch the first interaction. |
| Motion | Reserve rapid high-contrast motion near the aiming area for actionable threats. | Run nearby sparks and steam at peak density during a wind-up. |
| Distance | Use actual geometry for nearby parallax, distant masses for scale and the sky for remote detail. | Strafe across a window, climb, then look straight up. Check seams, exposure, fog and horizon drift. |

Build scale from consistent doors, rails, steps and hand-sized details. Make industrial piping lead somewhere. Put wear where repeated use would reach. Vary broad structural rhythm before scattering props. Inspect undersides, reverse views and contact shadows. Compare collision to surfaces the player thinks they can stand on. A rail that appears shootable but blocks every pellet creates a combat defect.

## Camera and control

Trace the view from input to aim, simulated body, interpolated eye, cosmetic offsets, weapon projection and listener. One owner per transform. Maintain a debug comparison with decorations disabled. If a body stays inside the room but the camera sees the void through a corner, inspect the near-plane corners and offset clearance. If the body also jumped, preserve the movement trace before changing the view.

**Projection example.** For a rectilinear camera, horizontal FOV equals twice the arctangent of aspect ratio times the tangent of half the vertical FOV. A 70° vertical setting gives about 102.4° horizontally at 16:9. A slider reading “70” without an axis is ambiguous. Decide the invariant for resizing, label it and test both extremes. Check separate weapon FOV against aiming, sight centers and muzzle effects. Close to a wall the world collision must win over the apparent barrel position.

Build a repeatable comparison take. Track a small mark while crossing stairs, flick during recoil, reverse zoom halfway through a landing and enter a narrow doorway. Repeat with cosmetic movement off. A visual spring must settle relative to the new heading. Preserve any deliberate gameplay recoil. Compare the direction of the next accepted shot, not just the final picture. If the intended hit changes when cosmetic shake is disabled, inspect which ray is authoritative.

For a reveal, first test natural approach framing, contrast and motion. Let a player arrive facing backward or skip a flourish. A persistent change should carry crucial information. For an authored cut, validate both endpoints, the path between them, the current FOV and look input on return. Clear interpolation history on genuine discontinuities. Check the first playable frame after a skip, death or retry.

## Animate intent, contact and recovery

Design three reads for each attack. What is coming? When does it become committed? What can the player do afterward? Block those poses in silhouette. Anchor a planted foot while the hips turn. Track the tip of a long weapon across the interval between samples. Compare the visible arc against the time and space that can deal damage. At minimum and maximum player distance, a miss outside the visible reach should remain a miss. If the monster can turn until the last instant, learn whether moving early ever helps.

For first-person arms, mark the primary grip, supporting palm, fingertips, hinge or magazine rail and muzzle. Inspect the render view and a side view at release, transfer and regrip. Give each object one owner at a time. Make the eye follow the loaded part without hiding the next attacker. A heavy weapon can gain weight from a sharp change in spacing and a slower arrest of the main mass. Move that weight through wrists and forearms before enlarging camera shake.

**Reload test.** Separate insertion, ammunition transfer, closure and permission to fire. Those may be different events. For a break-action weapon show which chambers are occupied. For a magazine weapon inspect the old and new object during a swap. Fire and switch just before, at and after each meaningful event. Count rounds in reserve, in the weapon, fired and deliberately discarded. A loaded but temporarily blocked chamber can be legitimate. Free rounds, invisible reloads and a false ready sound are failures.

### One accepted shot, several consequences

| Moment | First-person view | World and sound | Evidence |
| --- | --- | --- | --- |
| Input rejected | Dry or blocked feedback if appropriate | No live report or damage | Compare empty and recovering states. |
| Accepted | First kick and flash respond immediately | Trigger the report and spend the intended round once | Record input, acceptance, first changed frame and audible onset separately. |
| Contact | Keep the target visible | Resolve surface, hit location, material cue and reaction | Compare a nearby instant hit and delayed projectile. |
| Secondary contact | Preserve sight of the next threat | Debris, a wall strike or a dropped part responds to actual contact | Remove the wall. Its sound and attachment should disappear. |
| Recovery | Allow immediate retargeting | Let the last tail finish and stop repeated mechanisms | Trigger the earliest legal follow-up during a turn. |

## Physical aftermath and VFX

Differentiate a miss, glancing hit, stagger and kill with direction and motion before adding screen effects. For a glancing strike rotate the struck region while the feet try to recover. For a committed fall start the physical pose at the current animated pose, preserve plausible velocity and transfer control only once. Check bone pivots and collision volumes on the exported model. Compare a left hit with a right hit, a wall with open space and a moving target with a stationary one.

For a proposed wall pin, save the contact in the receiving surface's frame. Inspect from both sides while the body sags. A moving receiver must carry the anchor. Reject a pin across a gap, through another obstacle or with no valid surface. If directional sprites are used, retain the anchor across angle changes and test from above. Pick the cheaper method only after these comparisons.

Allocate visual duration by purpose. A short flash marks the shot. A directional trace explains travel. A surface burst confirms impact. Residue describes history. Limit bright overlapping particles, transparent overdraw, persistent decals and active debris independently. Expire low-value effects first. Keep collision and required feedback independent of visual quality. Trigger the same encounter repeatedly and measure the peak, recovery and steady-state counts.

## Sound effects and space

Build a cue sheet with event, material, position, intensity, onset, variation, priority, stop rule and access alternative. Give the sound a recognizable attack, body and release. A steel hit may use a narrow contact tick, resonant plate and delayed falling fragment. Compare it with a dull impact at matched loudness. If the material distinction vanishes without the tail, sharpen the first contact so the information survives rapid fire.

[MDN's spatial audio guide](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Web_audio_spatialization_basics) describes source and listener positioning. Keep local mechanism sounds stable and place distant reports and contacts at their actual positions. Compare a stationary listener, rotating listener and moving source. Audit scale, up axis and handedness. An emitter attached to a departing projectile can drag the impact away from the wall. Test obstruction at a door edge, smooth abrupt filter changes and avoid applying room response twice.

Select variants without erasing identity. A foot landing on a metal stair should still sound metallic after several repetitions. Change playback rate sparingly when the tail has to match a visible latch. Give loops a start, sustained state and stop. Interrupt startup, leave audible range, resume and restart. Count live instances to catch duplicate motors or music after retry.

## Mix and adaptive score

[Mick Gordon's GDC session](https://www.gdcvault.com/play/1024068/-DOOM-Behind-the) covers interactive music and mixing in Doom. In a [SIFTER interview on Eternal](https://www.sifter.com.au/post/the-ingredients-of-doom-composer-mick-gordon-on-the-soundtrack-of-doom-eternal), he describes how ambient music helped distinguish settings. A useful experiment here is to give each location a recognizable quiet sound, then test how little of it must remain for the player to recognize the room after combat.

Group sounds by what the player needs to control and by what must compete. Trace player weapons, enemy warnings, impacts, ambience, UI and score through sends and returns to the master. Preserve separate user volume controls. When a warning disappears, first verify it actually played. Check playback limits and distance before EQ. Then isolate the masking group. Shorten a competing tail or briefly reduce only the competing band or group. Do a loudness-matched comparison. Repeated triggers must not pump the entire score or restore an obsolete slider value.

| State | Entry evidence | Music response | Exit or failure test |
| --- | --- | --- | --- |
| Explore | No active threat | Location texture and low activity | Idle for a while. Check repetitive seams. |
| Alert | Confirmed engagement | Immediate effect and a planned musical entry | Fire on the wrong beat. The shot must still respond immediately. |
| Pressure | Multiple reachable threats or incoming attacks | Add intensity on a compatible musical boundary | Dodge without kills. Pressure should still be audible. |
| Brief gap | Threat still active but hidden | Hold through short lulls | Round a corner twice. Avoid restarting the cue. |
| Clear | Encounter state confirms resolution | Resolve once and expose changed room tone | Retry, pause or interrupt the transition. No duplicate ending. |

Use an audio clock for synchronized layers. Test compatible loop lengths, phase at joins, reverb tails and resumption. Compare the densest fight at normal volume, low level, mono and with music absent. Measure peaks before and after the final output chain and across equivalent listening windows. Record the distinction between sample peaks, true peaks and perceived loudness. A muted run can verify triggers and timing. It cannot verify balance, excitement or localization. Require listening evidence before approving the mix.

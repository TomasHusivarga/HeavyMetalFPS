# Shot timing and reload interruptions

## Build a cue sheet from actual state

Record input, acceptance or rejection, ammo before and after, first rendered response, audio onset, moving-part contacts, hit time and next legal shot. Use one time origin and identify which times came from simulation, display or recorded sound. A shared event timestamp does not prove the cues reached the player together.

Sample poses using elapsed action time. Deliver one-shot cues once when their boundaries are crossed, even during a long frame. If multiple shots happen between renders, preserve their game events and phase while limiting visual displacement. Never replay a backlog of flashes on resume. Reconstruct the current pose after a restore without replaying old transfers or sounds.

## Two worked performances

**Heavy break-action.** Make the first backward movement easy to see before the peak of the rise. Let the support hand ride the barrels. The wrist absorbs the stop while the muzzle settles. On reload, present the breech without covering the threat for the entire action. Rotate about the hinge, show spent cases leave if the design ejects them, and let the loading hand bring fresh rounds into view. Show each seating contact and a distinct closing accent. Do not equate the first click with readiness. If the game transfers both rounds together, retain that single transfer. If it loads individually, preserve each committed round on interruption.

**Rapid piston-driven weapon.** Use a short reciprocating stroke with a stable grip and a smaller settling motion across the burst. At ten accepted shots per second there are only three display frames per cycle at 30 Hz. Test several trigger start phases so the stroke cannot vanish between samples. Stop accumulating kick when fire stops and let the last movement finish. Slide the magazine along its guide. Carry it in the palm until it seats, transfer it to the weapon without a pose jump and give the latch a separate spring response.

## Exercise every meaningful boundary

For each supported cancellation, fire or swap immediately before, exactly at and immediately after the boundary. Resolve simultaneous input according to the game's defined priority. If undecided, surface the choice before changing the rules.

| Boundary | Inspect |
| --- | --- |
| Removal or opening | Whether the old magazine or rounds are retained, returned or discarded. Only one visible owner per object. |
| Seating | Loaded count, reserve, displayed rounds and hand contact agree with the transfer rule. No duplication on retry. |
| Closing or cycling | A blocked shot stays blocked. A buffered press fires once only if buffering is supported. |
| Ready | The first legal shot has the right muzzle, sound, ammo and pose even while the support hand settles. |
| Switching back | Rebuild the correct open, empty, loaded or ready pose. Old clip callbacks cannot affect another weapon. |

Repeat with a full load, one round missing, empty, one spare and zero reserve. Include pause, focus loss, restart and rapid repeated input. Compare at low, normal and high supported frame rates and across a frame hitch. Verify ammo conservation accounting for shots, pickups and deliberate discards.

If a shot feels weak, compare initial displacement and braking with sound level matched. If it feels late, isolate input acceptance, presentation scheduling and pose spacing. If the player fights recovery, flick to another target during recoil and compare final aim with cosmetic motion off. For a floaty reload, hold contact briefly and sharpen the transition into it before shortening the whole action.

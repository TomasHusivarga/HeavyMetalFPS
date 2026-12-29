---
name: game-fps-movement
description: Design or diagnose first-person locomotion, acceleration, strafing, sprint, air control, steps, slopes, knockback and movement snags. Skip camera-only bob.
---

# FPS Movement

Define the movement decision under pressure. Which attack can the player evade, in which directions and at what cost? Measure the existing body, control scheme and collision rules before proposing speed changes. Use only supported actions.

## Calibrate travel and reversal

- Record radius, standing and lowered clearance, step limit, slope limit, acceleration, braking, turn response, air control, jump and landing rules. Mark world units and the source of each value. Distinguish intended momentum from input lag.
- Compare forward, diagonal, lateral and backward displacement for the same held interval. Check analog dead zones where applicable. Preserve deliberate direction multipliers. Test starting, releasing and reversing while aiming at a fixed point.
- Run a lane, slalom, inside corner, stair landing and slope transition. Repeat while firing, reloading and receiving knockback. Separate player velocity, moving support and impulse. Inspect tangential speed at glancing wall contacts and the first unexpected correction.
- For a dodge, measure from first perceptible warning through recognition, reversal and full-body clearance. At constant 7 units/s, 1.4 units takes 0.2 s. Starting in the opposite direction costs more. Compare measured time against the actual attack volume, including the second attack.

If only the slalom feels sluggish, test braking and turning clearance before raising top speed. If the view lags but the body reaches the mark, check [camera motion](../game-fps-camera/SKILL.md). After any mobility change retest room scale, enemy reach and pickup timing.

Replay equal timed inputs across frame rates, a hitch and focus loss. Verify declared travel tolerances, no stale presses and no unauthorized displacement with [level integrity QA](../astra-build-world/references/level-integrity.md). Keep a nearby legal route as a control.

## Check mass without slowing input

Measure foot contacts per second from distance travelled and stride length while walking, strafing, sprinting, braking and changing stance. Compare at the same actual speed across frame rates. Drive heel load, suit response and foot audio from the same contact. Watch the weapon, horizon and planted boots separately. Check that stabilizing the view preserves immediate control and that releasing movement does not leave a repeating step.

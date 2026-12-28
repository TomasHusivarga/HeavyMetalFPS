# Camera rehearsal

## Stage a reveal without fighting the player

Sketch the view before entry, at the reveal and on departure. Place the focal silhouette in the natural approach view. Use architecture, lighting and timed movement before taking over look control. Try the fastest approach, backing in and looking away. Preserve a discoverable consequence for anyone who misses a one-time event.

For an authored camera move, define entry pose, path, focus, cut or blend, control policy and exit pose. Check camera clearance along the path and during the blend. Avoid sweeping a camera through walls between valid endpoints. Reconcile yaw, pitch, FOV, listener and input on handback. Rehearse skip, pause, death and restart during the move. Confirm the player can immediately orient and act.

## Layer motion with a reason

- Drive gait from actual travel. Fade on a stop and suppress footsteps in air. Follow steps without delaying the player's ability to look. Use one landing response per contact. Check crouch reversal under low clearance.
- Keep weapon mass mostly in the hands. For an explosion use a brief directional impulse and decaying movement that reflects distance. Bound the total when several impulses overlap. Keep the horizon readable and avoid forcing roll for ordinary lateral movement.
- Test independently reduced bob, shake, roll, blur and dynamic FOV where supported. Preserve damage and direction cues through other channels. Keep the user's base FOV intact when sprint or zoom ends.

## Four comparison takes

1. **Look only.** Aim at a fixed mark, perform equal physical or replayed turns at different update rates and return. Compare final heading and first visible response. Separate capture jitter from frame timing.
2. **Track under fire.** Flick to a second mark during recoil while strafing. Compare final aim with cosmetic effects disabled. Check for reticle drift, doubled kick and recovery dragging the target.
3. **Move through geometry.** Sprint down stairs, reverse on a lift, hug a corner and look up under an overhang. Compare body, eye and near-plane corners. Repeat with the weapon hidden to isolate viewmodel clipping.
4. **Break the transition.** Reverse zoom during a landing, interrupt a reveal and retry after a cut. Check the first rendered frame, next accepted input and stable pose. No stale shake, duplicate listener or interpolated flight across the map should survive.

Record frame times, input source, camera settings, aspect ratio and matched footage. If a smaller movement fixes discomfort but loses the cue, try moving the emphasis into animation, sound or environment feedback.

Replay the same large turn as one outlier during steady aim and as a deliberate sequence of normal packets. Compare yaw, pitch and the next shot after capture and resume. Preserve ordinary movement across frame batching. Keep fault injection separate from the input splitter in scripted routes. Distinguish authored reveals from normal control and synthetic tests from native device evidence.

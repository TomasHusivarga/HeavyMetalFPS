# Feel, Motion, and Feedback

Use this reference to translate broad art-direction requests into observable audiovisual decisions. Keep the work asset-focused: these techniques shape how an existing action reads and feels; they do not prescribe or alter gameplay rules. Start by identifying the player’s intended perception, the moment that should carry emphasis, and the viewing or listening conditions. Make one controlled change at a time and judge it in context.

## Turn adjectives into diagnoses

When someone says “snappy,” ask what currently feels late: anticipation, input response, contact, sound, or recovery. Reduce dead time and sharpen the key event, but preserve enough wind-up and follow-through for weight. “Floaty” may mean low acceleration, long airtime, weak contact, or insufficient camera reference; address the observed cue rather than adding arbitrary shake. “Heavy” usually needs readable anticipation, forceful contact, and a settling phase, while “slow” may instead mean that the action lacks a clear onset or completion. “Juicy” is not a request for maximum particles: identify the event, add a small set of reinforcing cues, and retain contrast. “Polished” means consistent timing, hierarchy, transitions, and sound-to-motion alignment, not more decoration.

Distinguish responsiveness from animation duration. A command can register immediately while its visual response eases into a pose; conversely, a fast animation can still feel delayed if its first visible change arrives late. Diagnose the first perceptible response, the strongest moment, and the return to neutral separately. Record timing at the intended frame rate and test repeated actions, interruptions, and transitions where applicable.

## Animation and timing

Build motion around intent, anticipation, action, contact, and recovery. These are useful phases, not mandatory beats: a tiny UI tap may need only a quick press and release; a large impact benefits from a readable preparation and settling response. Favor clear silhouettes and a strong primary action. Secondary motion should follow the cause with a plausible delay and smaller amplitude. Offset linked parts to avoid mechanical simultaneity, but keep the main event legible at gameplay distance.

Use easing to convey acceleration and mass. Fast starts with controlled settling can feel responsive; gradual starts and abrupt stops can feel mechanical or resistant. Overshoot and squash can add elasticity, but excessive overshoot reduces precision and can look comic. Longer anticipation improves readability but costs time and can make controls feel sluggish. Longer recovery communicates weight but may obscure the next state. Check both isolated playback and the actual action cadence; loop seams, abrupt pose pops, foot sliding, penetrations, and inconsistent contact are acceptance failures.

For looping ambience or idle motion, avoid obvious synchronized repetition. Vary phase or use restrained, nonuniform motion while preserving a stable silhouette. Ensure the loop begins and ends with compatible position, velocity, lighting, and sound. Verify at normal speed and at the smallest expected on-screen size.

## Game feel and camera

Treat feel as the agreement among visible motion, sound, camera response, and timing. Strengthen only cues that support the action’s intended force, precision, or material. A brief camera impulse can sell a major impact, but it competes with aiming, reading, and accessibility; reserve it for salient moments, control amplitude, and avoid persistent oscillation. Screen-space flashes and hit pauses can clarify impact, yet can conceal detail or disrupt rhythm. Use small, short, localized changes before broad full-screen effects.

Separate player-caused movement from environmental motion. A character can feel forceful through pose and follow-through without moving the camera. When the scene already has strong motion, reduce added shake and particles. Evaluate with the HUD visible, against varied backgrounds, and during continuous play. Check that the effect does not hide important objects, text, or state changes. Provide reduced-motion options when the surrounding product supports them, and ensure the core event remains understandable without camera shake or flashes.

## Visual effects

Give each effect a readable source, direction, peak, and decay. Use shape, value, color, and motion together; do not rely on hue alone to communicate meaning. A few distinct layers—such as a compact contact burst, directional streak, and fading residue—often read better than a dense cloud. Match lifetime and scale to the event: dust lingers, sparks travel and fade quickly, and a glow should not wash out the subject. Make particles reveal scale or force rather than fill empty space.

Tradeoffs include clarity versus spectacle, density versus performance, and bright accents versus material readability. Validate over light and dark environments, at typical gameplay zoom, and during overlapping effects. Check clipping, sorting, abrupt spawn edges, excessive overdraw, screen-space obstruction, and whether the effect remains distinct from neighboring events. Effects should not imply mechanics or outcomes that the underlying game does not provide.

## Interface feedback

For each interface action, define the visible states and their transitions: resting, focused or hovered, pressed, pending, success, and failure as relevant. Keep response immediate and consistent; use motion to confirm hierarchy or state, not to delay access. A subtle scale or luminance change can confirm a press; a short transition can clarify a panel opening. Avoid making essential information depend on animation completion. Respect reduced-motion settings and allow rapid repeated navigation without queued or stuck transitions.

Acceptance checks: labels remain readable during motion; focus is visible; state changes are distinguishable without color alone; feedback works with mouse, keyboard, and supported touch input; and scaling or localization does not clip content. Sound and animation should confirm the same state. Do not add instructional or warning copy where a concise state indication is sufficient.

## Sound and music

Align transient sound with the perceived event, especially contact, activation, and release. A small timing offset can make a hit feel soft or disconnected. Use an attack, body, and tail appropriate to material and scale; shorten or brighten small interface cues, and give large objects a fuller low-mid body without muddying the mix. Layer sparingly: each layer should contribute a distinct transient, texture, or space. Repetition can become tiring, so vary pitch or sample choice modestly while keeping identity stable. Excessive variation weakens recognition.

Music should support energy and pacing while leaving room for effects and important speech or UI tones. Check loudness, frequency masking, loop transitions, and abrupt changes at actual output levels. A louder cue is not automatically clearer; test it against the full mix. Provide sensible ducking or mix controls where the product’s audio system supports them. Confirm mono compatibility and avoid relying on stereo placement for essential information.

## Review and acceptance

Compare before and after at the intended gameplay camera, speed, resolution, and mix. Ask a reviewer to describe what happened and where attention went; confusion reveals a hierarchy or synchronization issue. Inspect single events, sustained play, rapid repetition, interruption, and transitions into adjacent states. Confirm motion has clean curves and contacts, effects have controlled lifetimes, interface feedback remains usable, and sound reinforces rather than masks the event. Record the observed issue, chosen cue, tradeoff, and result. Accept when the intended action reads immediately, the layers agree in timing and emphasis, repetition remains comfortable, and no cue obscures another important signal.

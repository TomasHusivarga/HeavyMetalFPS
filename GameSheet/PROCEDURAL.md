# Procedural animation feasibility

Use code to generate locomotion, place feet, track targets and respond to hits. Give each creature a small set of authored poses for intent, contact and recovery. Let gameplay determine travel and attack timing. Keep physics responsible for loose material and bodies that have lost control. This is a proposal pending a moving test.

## What works today

Run `node tests/leg-targets.mjs` after the showcase dependency setup with both web GLBs available. It imports the actual files into right-handed Babylon.js scenes in Chrome. Each ankle targets a point 15 cm up and 10 cm forward from its bind position, with the original knee as the bend guide. Both Pit Razor legs and all four boss legs reached the target within 1 mm. This measures a joint position at one reachable target. It says nothing about sole rotation, skin quality, weight, balance or sliding over time.

The 17 and 20 bone exports have no embedded clips. The blade and scythe end bones have no length or child in the loaded rigs. Supply a measured tip or contact transform before applying a two-bone solver there. The boss has one Spine bone between Hips and Skull. Inspect flexion during a bound before splitting the torso. Both chains and shroud are weighted to Spine. Feed moving attachment transforms and acceleration into their solver, and handle resets separately from real impulses.

## First experiment

1. Use Pit Razor alone. Capture a planted stance, drive off one foot, run, brake, turn and settle. Start from authored compression, passing and extension poses. Advance the stride using actual travel. During stance, hold the sole fixed in world space. During swing, predict a reachable landing using velocity and turn rate. Move the hips before the leg reaches full stretch.
2. Compare the same sequence with foot placement on and off. Record both profiles, front, rear and player view at 30, 60 and 120 Hz. Track sole slip during stance, ground penetration, knee direction, blade clearance, footfall timing and frame cost. Aim for under 2 cm of planted slip on flat ground as a first review target. Inspect the silhouette even when that passes.
3. Repeat with a lateral shoulder hit during stance and swing. Keep the planted leg under load, twist the chest away from the impulse and let the next step recover balance. A stronger hit can cancel the stride and trigger a catch step or knockdown. Compare one actor with six before adopting a simulation budget.
4. On Black Mass, use distinct fore and hind contact timings and a suspension phase. Author the crouch, launch, extended flight and landing shapes. Use world velocity for flight. Carry linear and angular velocity into knockdown on a midair hit. Test both sides of the roll. Recover from the actual resting orientation, plant the supporting forelimbs and push the center of mass over them before straightening. Check accessories against the floor and body throughout.

## Sources

- [David Rosen's GDC demonstration](https://www.youtube.com/watch?v=LNidsMesxSE) shows how a few authored poses can drive responsive movement.
- [Trifox development notes](https://www.trifox-game.com/exploring-procedural-animation-in-trifox/) discuss variable speed, foot sliding and follow-through.
- [Gwen Frey's quadruped talk](https://www.youtube.com/watch?v=Bs046-TWMhA) covers different body structures and locomotion transitions.
- [Babylon.js bone controllers](https://doc.babylonjs.com/features/featuresDeepDive/mesh/bonesSkeletons#boneikcontroller) document the two-bone limit. [Ragdolls](https://doc.babylonjs.com/features/featuresDeepDive/physics/ragdolls) cover constrained bodies and the right-handed GLB requirement. The installed 9.40.0 ragdoll API has no dedicated get-up method. Recovery needs separate work.

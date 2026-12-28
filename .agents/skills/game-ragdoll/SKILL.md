---
name: game-ragdoll
description: Plan, prototype or diagnose real-time skeletal physics, directional hits, knockdowns, ragdoll deaths, wall pinning and recovery. Use for browser or native game physics even when described as weight or impact. Skip purely cosmetic edits.
---

# Game ragdoll

Separate exploration, rig work and runtime integration. Respect freezes on animation, art or engine selection. Start with an isolated proxy in the target runtime. Preserve the editable high-detail source, existing playable path and authored clips.

## Character contract

- Inspect the exported skeleton in the engine. Check scale in metres, handedness, bind pose, root count, parent links, joint pivots and nonuniform or negative scale. Draw axes and collision shapes over the whole character from front, back, both sides and obliques. Recheck at contact and full reach.
- Use a connected deformation rig and a small set of simple rigid shapes. Map each simulated segment to its bone and preserve the local offset. Assign mass by volume and role. Start with adjacent collision pairs disabled, verify rest overlaps and constrain joints in anatomical local axes. Test the most extreme limb before adding accessories.
- Bake procedural surfaces to runtime materials. Measure visible triangles, draw calls, skinning, texture memory, transfer size and frame time on the intended device. Include hair, clothing and weapons in silhouette review. Keep cosmetic motion separate from damage and locomotion.

## Control and impact

Give each bone one writer per physics step. Define ownership for locomotion, a localized hit, full collapse, rest, recovery and disposal. Separate the gameplay movement capsule from simulated body collision. Use a fixed physics step and bound catch-up. Transfer the evaluated pose and measured linear and angular velocities at takeover. Check the first dynamic step for snapping or a second hit.

Resolve weapon damage once. Transform hit position and direction into physics space. Apply a bounded impulse at the struck body and world contact point. Budget the total per weapon discharge across pellets. Check centre and glancing hits separately. For pinning, constrain the hit body to a verified surface anchor and define break, removal and cleanup conditions.

Keep normal locomotion authored. Test a one-way death first. Recovery needs an explicit path back to a safe floor position, face-up or face-down pose selection, root alignment, blend, input handback and clearance. Verify the engine supports that transition before promising it. A falling dummy alone proves no recovery or active muscle control.

## Verification

Run the same starting pose with zero, positive and negative impulses. Measure centre-of-mass travel before floor contact, then separately measure joint separation, settling, tunnelling and residual bodies after disposal. Compare at different display rates, on slopes, against corners, during a jump and after repeated resets. Review the weakest angle in real gameplay. Test simultaneous characters and sleeping or removal under load. Report proxy, rendered character and production results separately.

For Babylon.js see [ragdoll constraints and handedness](https://doc.babylonjs.com/features/featuresDeepDive/physics/ragdolls) and [Havok WebAssembly](https://doc.babylonjs.com/features/featuresDeepDive/physics/havokPlugin/). Use a right-handed scene for imported GLB ragdolls. Verify single-root requirements and bone link behavior against the installed version. Keep WASM local when offline launch matters.

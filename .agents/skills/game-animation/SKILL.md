---
name: game-animation
description: Inspect rigs, animation blending, prop contact, motion loops and transitions.
---

# Game Animation

Trace ownership of root displacement and animation timing. Compare distance per loop to actual travel speed. Check [blend trees, layers and IK](references/blend-trees-and-ik.md) against the current engine and rig type.

Inspect anticipation, contact, recovery and the loop seam at normal speed and consecutive frames. Measure both gaps and penetration at grips. Test the swept volume around the exported pivot, then check whether the moving silhouette hides important feedback. Vary background timing without losing a common action cue. Check pause, resume, time scale, reload, duplicate events and reduced motion.

## Check for a moving statue

For a flexible character that feels rigid, record an uninterrupted approach, turn, wait and departure at play speed. Stabilize a second view on the carrier's position and heading. Hide held objects, fringe, glow and particles for that diagnostic. Use a second angle if the bend travels toward camera. Follow the spacing and direction of at least four landmarks along the body. A change of intent should travel through the mass, even when the feet or root stay in place.

Run a negative control with the torso frozen and only travel and secondary effects active. If that still scores as fluid, refine the masks or measurements. Compare the active take with pause and reduced motion separately. Rigid translation, a uniform tilt or shifting highlights can all mislead a pixel difference test. Restore the complete ensemble, check each grip through the turn and replay the action at gameplay distance before judging it.

## Read the action at its intended size

When studying reference footage, separate the speaker's explanation from the movement visible in the shot. Compare normal playback with the frames before, during and after a turn. Mark a held drawing, rough test and final render separately. Derive a new action for the character from the timing.

For a relaxed idle, identify one change of attention. Compare the gaze, a deliberate action and the following rest with the background motion hidden. A regular pulse can pass a deformation test while obscuring the action. At normal camera size, judge silhouette, expression, contact and the transition back into the idle. Use detailed contact checks to diagnose a visible miss. Stop once the action reads comfortably without a distracting loop seam. Stress-test a reversal by following the trailing volume around its attachment. Moving the tip straight through the root can collapse the shape in profile.

## Carry a soft trail through a turn

For smoke, cloth light or a vapor tail attached to a moving body, preserve a short and a longer response to travel in world space. Convert them to the figure's current axes only when applying the pose. Use horizontal travel relative to the supporting surface when that surface moves. On a stop, the attachment should recover before the far end. Limit extension, freeze the pose through pause and clear travel history on a teleport, a motion preference change or a pooled rebind.

Test the body alone, then the combined silhouette on a contrasting background. Compare head-on, profile and rear views through acceleration, braking and a reversal. A trail disappearing behind an abrupt edge can be a translucent surface writing depth too early. Fine rays during a turn can be narrow sections seen edge-on. Try overlapping soft sections facing the camera along a three-dimensional path and sample one continuous field across them. Check overlap with the core, prop and scenery in the target renderer. Keep an anchored core readable when the trail is disabled.

Record the near and far displacement through the stop. Reject a rigid sign change, a frozen plume after resume, or a new instance inheriting a streak. Compare the same camera and pose with the effect hidden and visible in alternating order. A single actor's noisy timing cannot establish a crowd budget.

## Simulated attachments

Keep link identities and cloth connectivity across UV seams during export. Check the loaded mesh for missing IDs, duplicate seam motion and accidentally stitched tears. Move each metal link as a rigid unit. Pin both chain ends and the cloth attachment rows. Use a fixed physics step with bounded catch-up and a separate constraint budget for stiff chains.

Capture matched stills with the simulation reset. Apply a repeatable impulse in the target renderer and measure anchor drift, maximum spacing error, peak travel and settling separately for each material. Verify pause, resume and reset. Check both profiles for stretched triangles where thin strands cross a bend. Reduce whole strands or sample fewer rings if edge collapse creates flat bridges. Inspect clearance through the full action before claiming moving contact. A static rig test covers only the tested pose and a standalone mesh may require a separate runtime solver.

## Prove the stride on the exported mesh

Measure each limb from its actual bind transforms. A solver can reach the ankle target even when the knee pivot is outside the visible joint. Check the bend under compression from both sides. Correct the pivot and weights together on a separate export. Advance phase with distance, store planted goals in world space, predict landing along the curved path and finish any raised step when stopping. Include acceleration, braking and a full turn at several frame rates in the drift test. Measure the actual transformed foot over its whole stance. Review sole rotation and skin deformation visually as well.

For loose clothing, preserve an attachment ID and root-to-hem weight through reduction and export. Verify both on the loaded mesh, including which end is pinned. Compare the same action with secondary motion disabled. Inspect cloth on both sides through maximum knee lift and check that contact shadows and collision proxies travel with the character.

For a quadruped, chart four separate contact intervals. Verify continuous support in a stalk and a distinct suspension interval in a bound. Stagger the hind drive and the front catch, then check spine flexion in profile. Test starts and braking as well as steady travel. Sample the lowest equipped tips in their joint space through maximum compression and verify the actual silhouettes from both sides. A planted ankle alone cannot prove clearance.

## Prove the hardest contact first

Choose a short sequence with approach, full load and release. Mark support changes, pelvis travel and contact frames before polishing. Compare uninterrupted normal playback with an orbit around the worst frame. Inspect a second angle through the same interval for lost limb volume, twisted arms, broken seams, armor cutting through the body and sliding grips. Recheck both sides after a correction. Diagnose camera foreshortening separately from collapsed geometry.

Before retargeting any permitted motion, map axes, rest transforms, joint names, frame rate, scale and root motion. Confirm support timing during the transition as well as either loop. A human sample cannot validate another skeleton's joint limits, stride or number of supporting limbs. See [motion studies and asset sources](references/motion-studies.md) for tool limits.

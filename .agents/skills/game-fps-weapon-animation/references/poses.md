# Pose and contact guide

## Frame the action

Work from approved footage or a safe motion reference. Mark support, release, travel, contact, compression and settle. Sketch the path of a recognizable corner of the weapon in screen space. A return tracing the exact outbound path at uniform speed often reads as a sliding picture. Give the parts different constraints and let weight travel through the wrists.

For a 3D viewmodel, inspect the render camera and a side view. Place mechanical pivots at hinges and slides. Keep the primary hand registered to the grip while the other reaches. Use a stable elbow target and blend contact weights before a reach straightens fully. Track palm and fingertips against the moving surface through the whole hold. One planted wrist can hide fingers sliding through a magazine.

For drawn or pre-rendered frames, keep consistent grip, sight and muzzle landmarks across poses. Preserve foreshortening and draw the hidden side revealed by rotation. Check the composite with real frame holds, cropping and aspect changes. Use the same event timing as the gameplay model.

## Rehearse transitions

| Action | Motion to build | Failure to look for |
| --- | --- | --- |
| Draw and stow | Let the grip lead, rotate into a readable ready pose, then settle the support hand. Match the old exit and new entry at the swap. | Two props overlap, or the new weapon fires while the previous muzzle is still visible. |
| Idle, turn and strafe | Use small breathing shifts, bounded turn lag and travel-driven steps. Ease out on stopping. | A repeating wave continues while stationary, or a fast reversal flings the gun off screen. |
| Sprint, crouch, jump and land | Lower or cant only as allowed. Compress on landing and recover once. Blend by actual movement and ground contact. | Airborne footsteps, stacked landing jolts or a sprint exit that hides the first legal shot. |
| Aim down sights, if supported | Align rear and front references with the intended aim point. Blend projection and pose together. Reduce distracting lateral travel. | Sight jumps at the blend boundary or recoil steers back to an old heading. |
| Melee, throw or use | Free the required hand, show commitment, align contact or release to the game event, then reacquire the grip. | Damage before contact, an item remaining in the palm after release or a snap back to idle. |

Test only supported actions. Combine a turn, direction change and shot during each allowed transition. If the hands detach, inspect the base action first, then restore movement, recoil and final constraints one layer at a time.

## Check the camera boundary

Compare narrow and wide aspect ratios, supported fields of view and any handedness options. Look down at stairs, up under a ledge and close against a wall. Check near-plane cuts, forearm ends, optic occlusion and flash appearing beyond cover. If the weapon uses a separate projection, compare the rendered muzzle effect with the world shot path at near and far distances. Preserve collision and hit rules when fixing a cosmetic mismatch.

For reloads with rotating parts, repeat the reach after different shot counts, including a partial and empty reload. Compare wrist paths at the same action time. If the hand changes approach side with the index of the drum, attach the contact target to a guide that follows the opening movement independently of the spin. Verify contact and withdrawal in both the gameplay and side cameras.

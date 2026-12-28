# Level integrity QA

Use this guide when building or revising playable geometry, placing spawns and transitions, or evaluating reports of clipping, sudden relocation, falling through floors or getting stuck. Respect scope. For a design, give the planned probes. For a review, report findings without changing the level. Skill maintenance alone never starts a level investigation.

## Define legal space before detailing

Mark walkable areas by floor, forbidden voids, solid shells, deliberate drops, hazards and transitions on the route plan. Include the space between overlapping floors. A point inside the map rectangle may still be outside the room, below its floor or above its ceiling. Identify which controller dimensions, collision layers, slopes, steps, velocities and moving surfaces apply. Check the actual collision export against the intended plan independently of the movement solver.

For each connection record source, direction, required state, destination floor and return or exit. For each spawn, checkpoint, scripted relocation and moving-platform handoff specify the allowed arrival volume, stance, facing, velocity policy and trigger rearm rule. Separate deliberate falls and deaths from faults. Verify the entire body fits and can leave the destination with the current doors and lift positions.

## Test in construction order

1. **Module.** Exercise the hardest join before copying it. Inspect solid thickness, collision normals, gaps, duplicated faces, scale, pivots, step lips, overhead clearance and mismatches between visible and collision geometry.
2. **Connection.** Join two modules and traverse both directions where legal. Attempt the forbidden direction too. Test below and above stacked paths and on both sides of streaming or activation boundaries.
3. **Zone.** Cover every unique transition and changed boundary. Sweep the accessible perimeter, internal void edges, corners, narrow gaps and intersections. Revisit shared modules in rotated, mirrored and offset placements. Test with adjacent zones active.
4. **Whole map.** Trace reachable combinations of objective state, floor and route. Check that each nonterminal state has a legal continuation or intended recovery. Explore independent objective orders, early returns, skipped fights, retry and restore. Recheck changes to shared pieces everywhere they occur.
5. **Final build.** Repeat the critical probes after dressing, collision simplification, baking and packaging. Traverse from real spawn through the exit using ordinary inputs. Record what was actually tested in each build.

## Stress the edges

Use supported actions only. Start from known legal states. Pair each attempt to cross a forbidden edge with a nearby legal passage to detect accidental overblocking.

| Location | Probe | Expected behavior |
| --- | --- | --- |
| Exterior wall or thin seam | Hold diagonally into it at maximum speed, slide both ways, reverse, then repeat under a frame hitch | No crossing or unexplained displacement. Retreat remains possible. |
| Concave corner or crowded doorway | Backpedal into contact, add enemy pressure or knockback, rotate and escape | Collision correction stays on the legal side. No oscillation, persistent trap or ejection. |
| Stair, ramp or stacked walkway | Approach obliquely from both sides, land at the lip, move below the upper deck | Support follows reachable surfaces. No snapping through the ceiling or to another floor. |
| Lift, closing gate or moving bridge | Board late, straddle an edge, reverse mid-motion, pause and restore | Only intended carry, blocking, crush or fall behavior occurs. The next route remains valid. |
| Checkpoint or portal | Enter at speed, linger, backtrack, retrigger, restore with the destination obstructed | One relocation per authorized activation, correct floor, no bounce loop, stale velocity or invalid spawn. |

For complex levels use repeatable controller replays. Sample both sides of each clearance threshold, vary approach angles and start offsets, and add bounded seeded input sequences around high-risk joins. Choose sampling density from the smallest relevant feature and body dimensions. A coarse grid can miss a seam. Repeat at supported low and high frame rates, uneven updates and a long frame. Keep the failing seed and exact input timing. Distinguish injected starting states from routes reached by normal play.

## Detect the first bad step

Inspect each simulation substep and each position rewrite when instrumentation is available. Keep a short history of input, time step, previous and proposed transforms, resolved body and camera positions, velocity, floor, contacts, moving support, trigger IDs, state changes and recovery reason.

- Check finite coordinates and the swept body between poses. Both endpoints can be legal after tunneling through a thin wall. Check grounded support only when grounded. Include vertical clearance while airborne.
- Compare movement with the controller's permitted motion over the actual interval, including acceleration, step correction, platform travel and impulses. Account for each contribution once. Investigate unexplained jumps even inside bounds. A single global distance cutoff cannot distinguish a valid launch from a short wall crossing.
- Match intentional discontinuities to a specific authorized event, source state and destination. Validate arrival and the next controllable movement. Record emergency recovery as a failure of normal traversal even if the player is back in bounds by the next frame.
- If the body remains valid while the view jumps, inspect camera collision, interpolation history, origin shifts and render transforms separately. Compare positions in a common coordinate space.

Example: a player slides along a lift shaft, snaps onto an upper walkway for one tick and appears back at the checkpoint. A finish-only test passes. Preserve the last legal pose and locate the first change in floor selection, collision correction or trigger state. Replay just before that change with and without lift movement. Do not infer the cause from the final checkpoint.

## Acceptance and regression

Block approval for an unintended escape, invalid destination, unexplained teleport, pass through solid geometry, permanent trap or broken required route. A clamp, reset or invisible barrier that hides the symptom is insufficient evidence. During authorized fixes, reproduce first, retain the smallest failing replay or precise manual procedure, then retest that case, neighboring legal paths and the full journey. Test deliberate recovery separately.

Report the build, tested connections and states versus planned coverage, unsupported checks, seed or input trace, last valid and first invalid pose, expected result, observed event and replay outcome. Mark missing evidence as unverified. A completed route establishes only that route under those conditions.

Sample both directions along each reachable collider face at exact body-radius contact and just to either side. Press into the face while sliding past seams and corners. Repeat for each actor radius and barrier state. Log the first step where displacement exceeds input on either axis, including full precision coordinates. Rounding at contact can turn a slide into an ejection through the opposite face. Verify legal travel in both directions after repair.

For moving floors, measure actual rendered support height at rest and throughout travel, including near the edges. Compare against feet, camera, attached trim and persistent effects. Check the surrounding static floor for overlaps from crouch height.

On an inclined route, sweep a downward ray along the rendered walking surface through both joins, including tread edges and trim. Compare the nearest support with the movement height at every sample. Set a tolerance for cosmetic relief before testing. Rotating a thick slab about its centre moves the top edge horizontally and vertically. Check both landings without jumping, then test pursuit in both directions. Fire across the side from above and below to distinguish solid decking from an open guardrail. Verify hit regions relative to the target’s feet and check that marks lie on the slope.

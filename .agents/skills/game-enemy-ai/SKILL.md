---
name: game-enemy-ai
description: Design or diagnose enemy sensing, pursuit, navigation, crowding, flanking, attack scheduling, stuck enemies and unfair tracking. Skip placement-only work.
---

# Enemy AI

Define what the enemy knows, where it can stand and when it may attack. Begin from the [monster's role](../game-monster-designer/SKILL.md) and actual navigation data. Trace one stimulus through perception, suspicion, pursuit, positioning, commitment, recovery, interruption and death.

## Reason from imperfect information

Specify sight origin, facing, occluders, hearing path, alert sharing, last-known position and expiration. Turn or investigate toward evidence. Test a silent flank against a noisy approach and compare reacquisition after breaking sight. A creature that knows hidden coordinates needs an explicit rule the player can recognize.

Route to a valid attacking position. Account for full width, turning clearance, floors, doors, changing links and allies. Separate long-range path selection from local avoidance. Compare a lone pursuer with a group at a narrow passage. If the route exists but nobody advances, inspect competing approach slots, stale paths and oscillating steering. Replan on meaningful changes. Bound retries and retain a reproducible stall trace.

## Coordinate pressure

Record who may begin a damaging action, when its direction locks, and who releases the claim on interruption, death or loss of target. Let waiting actors reposition visibly. Check starvation, synchronized bursts and a stale claim after retry. Vary simultaneous commitments by the actual escape space and [encounter timeline](../game-combat-encounter-designer/SKILL.md).

Test both dodge directions at lock time, a blocked flank, separated floors and a player hugging an inaccessible corner. Verify a legal attack or a bounded fallback. Never count a teleport into reach as successful pursuit. Report the first divergent state, target evidence, path endpoint and decision reason.

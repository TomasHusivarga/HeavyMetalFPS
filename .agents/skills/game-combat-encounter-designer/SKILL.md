---
name: game-combat-encounter-designer
description: Design or rebalance fights, enemy placement, ambushes, boss phases, reinforcements, ammo and health. Use for dull arenas, doorway camping or unfair damage. Skip isolated weapon implementation.
---

# Combat Encounter Designer

Name the decision the fight should force. For example, rush the exposed gunner while the lane is clear or clear the pursuer first and lose that opening. Check the real roster, weapons, movement, difficulty and incoming inventory. Preserve the game's rules for finite placements, fleeing, bypassing and unlocking exits.

## Stage pressure in space and time

- On the [level plan](../game-fps-level-designer/SKILL.md), mark first contact from every entrance, fields of fire, sound propagation, wake triggers, target ranges, escape arcs and resupply. Draw the player's likely first dodge and where it leaves them. Check the next dodge too.
- Assign jobs by actual behavior. A closer spends the player's space, a slow projectile occupies a future lane, a direct shot punishes exposure and a heavy can hold a junction. Combine threats whose answers compete while leaving a feasible response. Remove one enemy and ask which decision disappeared.
- Check approach paths with full bodies, congestion at doors, ledges, line of fire through allies and friendly fire where supported. Test a noisy entrance and a silent one. Avoid waking the next room by accident or draining it into a queue.
- Introduce a new attack where its tell and response can be learned. Escalate by changing an angle, opening a connector or bringing a visible reserve into reach. Let the player read a flank before it deals unavoidable damage. Reserve quiet space for collecting supplies and noticing what opened.
- Put useful firepower or a flank inside the room. Test doorway retreat and constant circling before resorting to a lock. If a seal is deliberate, communicate it, define release conditions and handle a missing or stranded last enemy.

## Balance by observation

Use [the tuning worksheet](references/tuning.md) for timings, resource budgets, difficulty variants and a worked example. Test each approach with weak and strong plausible inventories. Avoid requiring secrets or perfect accuracy. In boss fights rehearse the widest attack, phase transitions, adds and safe recovery under the actual camera. Verify that damage bursts cannot skip a required exit event.

Compare target order, movement, damage sources, pickups and remaining inventory across aggressive and cautious runs with [FPS playtesting](../game-fps-playtester/SKILL.md). Change one cause at a time. Report the intended decision, what players actually did, the smallest justified revision and any untested entry state.

## Test the fight's central promise

Decide what the player should do under pressure. Study [forward aggression](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in), [mobility and enemy pressure](https://www.gamedeveloper.com/design/q-a-evolving-the-combat-design-of-id-software-s-i-doom-eternal-i-) and [grounded counters](https://slayersclub.bethesda.net/en-US/news/doom-the-dark-ages-developer-direct) as different approaches. Choose what fits this game. Count simultaneous decisions separately from required buttons.

Hold placement constant and test whether a player can explain the first threat before the second commits. Tie escalation to an observable event such as the first attack resolving or its owner dying. Test delayed engagement, early kills and retreat. If a promise to attack never clears, inspect [AI scheduling](../game-enemy-ai/SKILL.md). If a dominant tactic persists, change one cost, angle or reward and measure target order again.

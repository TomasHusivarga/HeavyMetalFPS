# 02 · Combat systems for a fast single-player browser FPS

## Scope and evidence

This chapter turns established FPS combat practice into a practical starting point for this project. The evidence links describe shipped games, developer talks, and technical references. They support methods and relationships, not universal tuning values. Every speed, damage value, attack budget, and roster behavior below is a worked proposal to measure in this game.

The current direction is a fast, handcrafted, single-player campaign with finite enemy placements and breathing room between fights. The approved regular concepts are Pit Razor with dual cleavers, The Snare with a hooked chain, and the larger Jawbreaker. The browser duel starts with one Pit Razor. The wider roster and campaign engine remain open.

## Make the fight a movement and target-order problem

A strong arena asks the player to choose where to move, which enemy to stop, and which weapon makes that answer economical. The choice should be visible before the player is hit. A close enemy can consume safe space and force a route. A ranged enemy can make a lane unsafe. A heavy can occupy an exit or punish a predictable dodge. If all enemies simply run to the same point and swing, the arena becomes a pile-up. If every enemy shoots from a distance, movement becomes aim correction with no spatial problem.

id Software's GDC talk on [push-forward combat in DOOM](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in) discusses a combat loop built around keeping the player active and asking for target choices. A technical breakdown of [DOOM's combat AI](https://www.gamedeveloper.com/design/cyber-demons-the-ai-of-doom-2016-) documents separated enemy spacing, distinct archetype behavior, and limited attack tokens. Borrow the underlying lesson, not the exact mechanics. For this campaign, a player should be able to break sight, cross an arena, and choose a new target without being forced into a single mandatory combo.

Before tuning an arena, write its decision in one sentence. For example, “cross the exposed floor to silence the hook creature before the heavy reaches the doorway, or retreat behind the speaker stack and spend more shells.” Then draw the first dodge and the next dodge. If both moves land in the same dead end, widen or reconnect the space. If removing one enemy changes no decision, its job is redundant.

## Locomotion and input

Movement is a combat tool. Acceleration, braking, air control, jump height, sprint, crouch, collision radius, and camera motion all affect whether a tell is actionable and whether a weapon can land. Tune the player's body before tuning enemy speed. A speed that feels fast in an empty corridor can feel sluggish when the player must turn around a central obstacle while tracking a target.

Use a test map with a straight lane, tight turn, doorway, low obstruction, and drop. Record crossing and reversal times, distance moved during a wind-up, and collision snags. A test proposal is a 0.35 m player radius, 7 m/s ground speed, and 9 m/s sprint, with one unit equal to one metre. A 7 m lane then takes one second to cross before acceleration or detours. If an attack lands in 0.6 seconds, the tell, projectile travel, or alternate escape must make the crossing answerable. These are test inputs, not approved values.

For browser mouse look, use relative pointer movement instead of cursor position. The [MDN Pointer Lock guide](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API) covers movement deltas, screen-edge freedom, and the required user gesture. Treat lock loss as a state change. Stop firing and pause or soften simulation in menus, provide a clear resume path, and retain fallback controls if lock is unavailable. Offer separate axis sensitivity and a camera-shake toggle. Check that returning from a menu does not make the first click fire accidentally.

Read held movement continuously and consume discrete actions once per accepted press or window. Aim should update immediately. Avoid hidden attack buffering. Keep reload, switch, fire, and melee precedence explicit. An interrupted reload preserves only rounds already inserted, and pausing freezes attack timers and projectiles.

Separate simulation from rendering so movement and attack timing do not change with frame rate. Glenn Fiedler's [timestep guide](https://gafferongames.com/post/fix_your_timestep/) explains how variable steps can change motion or let fast objects pass through collisions. Cap catch-up work after a stalled tab. Compare the same movement and shot timing at common refresh rates and after a background pause.

## Weapon mechanics and feedback

Every weapon needs a reliable job, a firing rhythm, a range profile, and a cost. A weapon is not distinct because its model is different. It should change the player's answer to an enemy or position. The current brief asks for a shotgun and nailgun with immediate trigger response, visible impact differences, and responsive aim during recoil. Use the shot sequence in chapter 04 and tests Q05 and Q06.

For each shot, align accepted input, muzzle response, hit resolution, target reaction, impact audio, and return to ready. Do not wait for a music beat or decorative animation. Recoil can move the weapon, not drag aim from a new target. Change ammo at visible insertion and align the ready cue with the first frame that can fire.

Use a damage worksheet before polishing. With 120 enemy health, 48 close-hit shotgun damage, and 75 percent average pellet coverage, expected damage is 36 per shot and the estimate is four shells, `ceil(120 / 36)`. A 20-damage nail takes six hits. At an independent 80 percent hit probability that is 7.5 shots on average. Eight nails are a rough budget, with only about an 80 percent chance of at least six hits. Test the unlucky cases too. Test actual damage at near, middle, and maximum range. Add armor, stagger, or weak points only after basic hit feedback reads clearly.

Choose hitscan or projectile per weapon. Hitscan is immediate but offers little post-shot dodge time. A projectile can create a lane-crossing decision if it is fast and collision is precise. One nailgun test could fire 10 nails per second at 20 damage each, a nominal 200 damage per second before misses and reload. If it permanently flinches a target, reduce interruption or add recovery before inflating health. Do not make sluggish aim the gun's main weakness.

Sound and image should identify the same event. Separate steel misses from flesh hits, add a second cue for a wall pin, and keep the next threat visible through effects. Test quiet and full score volume so the mix does not hide dodge cues.

## Health and ammunition economy

Estimate ammunition from likely target order and accuracy, then compare it with entry inventory and pickups. Normal completion must not require secrets or perfect aim. Optional caches should add flexibility, not repair a mandatory deficit.

If three 120-health enemies take about four shells each, a shotgun-only run needs 12 shells. With six placed and four on entry, the two-shell gap invites nailgun use, better aim, or a flank that improves shotgun efficiency. It is unfair if the alternate gun cannot finish the group. Recalculate for 30 percent misses and close-range aggressive play. Compare exit inventory as well as kill time.

Place pickups where reaching them creates a route choice but remains possible during combat. Mark visibility, travel distance, and enemy fire on the arena plan. If the route crosses a lethal attack, add another route or a readable escape.

Do not copy another game's regeneration loop without a design reason. DOOM Eternal's [combat economy](https://www.gamedeveloper.com/design/the-aggressive-resource-management-of-i-doom-eternal-i-) links enemy roles to resources and weapon choices. A finite authored campaign can instead use placed supplies, alternate routes, and weapon variety, with quiet intervals after fights.

Track starting health and ammo, damage by source, and exit inventory. Add time, target order, misses, pickups, and route when diagnosing a surprise. Empty guns with full health suggest weak pressure or interchangeable weapons. Deaths with abundant ammo point first to attacks, visibility, or movement space.

## Enemy behavior, perception, and pathing

Keep enemy logic legible. A compact state set is idle, suspicious, alerted, positioning, wind-up, attack, recovery, stagger, and death. Give each transition a visible or audible reason. Suspicion can follow a sound or glimpse, alert stores the last known position, and positioning chooses an attack lane. Recovery gives an opening. Stagger interrupts only attacks the weapon can interrupt.

Use understandable perception rules. Check sight against collision, apply range, and retain a short last-known position after sight breaks. Let gunfire wake enemies within a bounded radius. Do not track exact coordinates through walls without a communicated ability. Unity's [awareness overview](https://unity.com/blog/how-enemy-ai-works-video-games) notes that fairness depends on what players think an enemy can perceive. A callout or turn toward a sound can teach this better than a hidden meter.

Pathfinding should end at a useful attack position. An authored graph, navmesh, or A* route can guide creatures around architecture. [Red Blob Games' guide](https://www.redblobgames.com/pathfinding/a-star/introduction.html) shows how the graph shapes the path. Also test body width, turning room, reach, height, and crowding. Add approach slots, local separation, and bounded stuck recovery. Never teleport a stuck attacker into a hit.

For melee, aim the wind-up at the current lane, then commit to a sweep or lunge. Late homing can erase a dodge. Show a projectile's source, launch, and travel. For example, a 0.45 second charge and an 18 m/s projectile from 12 m provide about 1.12 seconds from cue to impact. A 1.2 m sidestep at 7 m/s takes 0.17 seconds after movement begins. Add recognition, acceleration, and obstacle time before accepting the test. [Telegraph guidance](https://www.gamedeveloper.com/design/enemy-attacks-and-telegraphing) and [Unity's fairness notes](https://unity.com/blog/how-enemy-ai-works-video-games) support consistent advance cues.

## Roster roles and attack concurrency

Start a roster with jobs, not hit points. The [Level Design Book](https://book.leveldesignbook.com/process/combat/enemy) describes near, far, swarmer, and heavy roles and how mixing ranges makes the environment matter. These are hypotheses for the approved concepts.

| Concept | Proposed combat job | Useful player response |
| --- | --- | --- |
| Pit Razor | Close distance and threaten a committed melee arc | Dodge the wind-up, interrupt with a close hit, or create space |
| The Snare | Control a lane or punish a predictable retreat with its hooked chain | Break line, cross the chain lane, or attack during recovery |
| Jawbreaker | Hold space with a slower, high-consequence strike | Keep a route open, read the heavy tell, and punish the recovery |

Silhouette should preview attack. Dual cleavers suggest a sweep, a hooked chain suggests lane control, and a larger heavy suggests slower reach. These remain proposals until first-person timing proves them. Add roster concepts only to fill a demonstrated missing job.

Limit overlap deliberately. Test one active melee commitment and one ranged attack while another melee enemy closes or repositions. A heavy can occupy the melee slot longer. This creates urgency without synchronized hits. The [DOOM AI breakdown](https://www.gamedeveloper.com/design/cyber-demons-the-ai-of-doom-2016-) reports attack tokens by type and difficulty. Tune this project's budget against room width, enemy speed, and escape arcs.

Show the active threat through pose, sound, projectile glow, or a chain entering the lane. Check every entry angle and while the player aims elsewhere. If attacks queue, leave a visible interval to move or break sight.

## Difficulty and bosses

Difficulty should adjust the pressure the player can perceive and answer. First experiment with attack-token counts, enemy aggression delay, health and ammo supplies, projectile speed, and damage separately. Avoid changing all of them at once. Inflating enemy health is a poor shortcut when it only adds repeated firing and increases ammo debt. A harder setting can add one pressure source or shorten a known recovery after the player has learned the attack, while keeping its tell consistent.

For a boss, teach a small set of attack families before combining them. Give each attack a distinct silhouette, sound, lane, and recovery. The first cycle should let the player learn, the next should combine a familiar move with a new constraint, and the final cycle can compress recovery or add one previously introduced support threat. The boss should test movement, aiming, target choice, and resource use already taught by regular enemies. Unity's [boss-design notes](https://unity.com/blog/how-enemy-ai-works-video-games) recommend escalating through combinations or timing while preserving readable attacks. This fits the project's approved Black Mass concept, whose combat animations and attack notes remain separate from finished first-person gameplay.

### Worked boss study · the hanging weight

This is an optional design exercise. The approved visual concept does not commit the game to any of these moves. Test the attack families independently before playing a full phase.

| Beat | What the player sees before danger | Decision | How to test fairness |
| --- | --- | --- | --- |
| Learn the sweep | A heavy mass drags outward, the torso turns and a short scrape marks commitment | Move behind the sweep or leave its radius | Strafe in both directions. Check the visible edge against the collision trace and verify the locked direction stays locked. |
| Exploit the stop | The weight strikes the floor and catches briefly | Fire from range or close for a stronger shot | Enter with an empty weapon. Confirm reloading can buy a later opening without guaranteeing free damage. |
| Change the room | A marked support falls away and opens a new path | Decide whether to cross early or keep the familiar loop | Interrupt the transition with high damage. Verify the path state and camera after a skip or retry. |
| Combine familiar rules | A second hazard closes one side before the sweep | Read which of two learned escapes still works | Plot the union of dangerous spaces over time. At least one response must be reachable from each intended starting lane. |

If standing at the rear defeats every move, make the next useful firing angle change. If the encounter is solved but drags, remove a repetition before raising damage. If the player dies while watching a forced transition, return control earlier or hold the attack until control is restored. Test access to supplies at phase entry and preserve the exit even if the body falls across it.

### Weapon timing worksheet

Use the number of intervals between shots when measuring time from the first accepted shot. For an illustrative four-hit kill with a 0.5 s firing interval, hits at 0, 0.5, 1.0 and 1.5 s give 1.5 s to kill before travel or interruptions. With a two-round capacity, suppose reloading replaces the normal gap after the second shot with a 1.2 s gap. Hits now arrive at 0, 0.5, 1.7 and 2.2 s. Adding the regular interval again would overstate the reload cost. If the weapon must recover before reloading, measure that rule separately.

Draw enemy commitment and safe movement windows below that timeline. A two-shot weapon can feel powerful even if the target survives both hits when the player can stagger, turn a corner or switch. Test the same sequence after missing the second shot. Measure how long a player is exposed, what escape remains and whether the next cue explains the failure.

## Experiments and quality checks

Keep entry, inventory, difficulty, and route fixed while changing one variable. Record player actions and system results. Start and finish with the full entry-to-exit journey. Label prototype or paper traces accurately.

Run these passes on each representative encounter.

1. **Movement.** Cross, reverse, circle, jump, crouch, and retreat through the tightest opening. Record snags and time to regain aim.
2. **Target order.** Try each first target, remove one enemy, and check that its intended decision disappears. Try doorway camping, both circle directions, and a safe corner.
3. **Resources.** Test low and stocked inventories without secrets. Record ammo, health, pickups, time, target order, and damage sources.
4. **Fairness.** Repeat muted and with the full mix. Look away during wind-ups. Check that cues, attack volumes, chain reach, and stagger match contact.
5. **Concurrency.** Put attacks on a timeline and verify a reachable response between commitments. Repeat from corners and behind cover.
6. **Input and frame rate.** Repeat firing, reloading, switching, pause, and pointer-lock loss at different rates. Resume after tab stalls and check hidden timers.
7. **Boss.** Test each move from close and wide positions and each phase transition through the actual camera. Check add overlap with the largest attack.

Choose experiments from symptoms. Damage during open sprints points to prediction, accuracy, or overlapping angles before player speed. Doorway camping points to rewards, flanks, or connectors. A sponge-like heavy needs a weapon opening or reaction before more health tuning. Missed cues need contrast, timing, mix, and origin checks. Bunching needs body-aware approach slots before a more complex pathfinder. If only one gun feels effective, compare expected damage and control at matched range and inventory.

Separate timing captures, deterministic browser checks, and player judgments about feel. Record build, settings, inventory, route, input, expected and actual result, and evidence for each failure. Tie the next tuning change to that cause.

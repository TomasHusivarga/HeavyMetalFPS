# Designing a fast single-player FPS

**A research and production guide for another chat**
Modern Doom case studies · original game design · desktop browser · practical QA

## Survival first · Dead Air

The Roadie fights a timed set in a continuous outdoor arena. Aim the hand cannon and choose automatic support gear. Read the opening threat, break out of a crowd, harvest drops and decide between another safe circuit and a run for a distant amplifier or sealed vault. Keep every biome recognizable by silhouette, illumination and the way its routes and rewards play. Retain the brutality, battered stage machinery and handmade armor. Leave the story campaign on hold.

Use only designated external references to judge visual execution. Keep them private and outside the game. Compare our own work as candidates at matched scale in neutral light and then in combat. Inspect side and rear views, the weapons in motion, material response and crowd readability. Keep the hero weapon responsive and the suit's footsteps deliberate. Check the same path with and without manual fire. Test every treasure, sealed entrance and restart from the player's side.

## House Lights · Roadie combat brief

The owner selected the fast, four-tonne gunslinger and armor 02A. Three metres from boots to helmet, eyes at 2.74 m. The builder works backstage and fabricates his own gear. Precise brass hydraulics sit inside salvaged red steel, hand-painted flames, battered studs and a welding mask with painted teeth. Keep the one-handed skull revolver legible against the wrist. Local reference in outputs/concepts/power-armor/02A-roadie.png.

**Opening decision.** Take the Jawbreaker headshot now or let the Razor commit, step across its line, then punish its exposed side. A clear windup fixes the attack direction. Impact must coincide with the blade passing through its lane. A body shot interrupts and redirects momentum. A missed rush leaves time for a return shot. Preserve both breaker approaches, finite guards and a grounded lift exit.

**Execution order and checks**

1. Set eye and crouch heights, then check the opening, ramps, cover, overhead cloth and lift. Verify that level fire can miss high. Keep the six-round cylinder, cadence and recoil.
2. Add a short grounded directional burst. Test wall contact, diagonal distance, cooldown, landing and reset. Use boot strikes and arm compression to sell weight while preserving mouse response.
3. Link pursuit, planted windup, lunge, hit and recovery to the same clock. Compare a stationary victim, lateral evade, interrupted attack and kill. Distinguish the enemy tell, armor strike and corpse landing by ear. Repeat muted.
4. Build the full Roadie for cutscenes. Check the edited first-person torso, belt, legs and planted boots by looking down in every stance. Fit the Roadie gauntlet and dress the approach with working stage hardware. Compare hip, aim, kick and reload in the actual game. Keep the center lane clear.
5. Run both routes, death, restart, weapon swaps and the showcase windowlessly. Publish the tested package, verify both URLs and record limits. Creative acceptance requires hands-on play.

Study [Witchfire weapon feedback](https://www.theastronauts.com/2025/06/creating-witchfire-weapons/) for hit response and [id's push-forward talk](https://www.youtube.com/watch?v=2KQNpQD8Ayo) for reasons to cross the lane. The test is whether the player can predict the attack and choose how to answer it.

## Start here

The central decision is **what should the player do when cornered?** My recommendation for this game is to read a monster's committed attack, cut across a dangerous lane and earn a better shot or access to supplies. Let the player retreat and regroup. Make the most interesting choice worth the risk. If standing at the door works better than engaging, the next task is to understand why.

This handbook covers a handcrafted single-player shooter from first input through campaign ending. The focus is playable design and production. Multiplayer networking, monetization and platform certification fall outside this project's scope. Nothing in this document authorizes changing a game, buying assets or publishing a build.

### Paste into the receiving chat

> Read the attached FPS guide as a research reference for an original game. Apply the current owner's decisions first. Separate developer evidence, design proposals, observed behavior and unknowns. Do not invent access to a build or claim to have played one. Start by stating the player decision your proposal improves and the main tradeoff. Use the smallest representative fight or route that can prove it. Draw the route, mark sightlines and resources, explain two viable approaches, give actual timings or label illustrative numbers, and identify what could break on retry. Name the relevant QA rows from chapter 07. End with what would make you reject the idea. If I ask for research or planning, stay in that scope. Only implement when I ask. Avoid copying any existing game's maps, characters or assets.

**Useful first request.** “Design one encounter for the first stage using existing enemies. Give me an aggressive route and a cautious route. Show how each can fail, how a player can recover and what to test before adding art. Keep new mechanics optional.”

### Reading paths

| Chapter | Use it to answer |
| --- | --- |
| 01 · Modern Doom | Which design ideas belong together, and which work against one another? |
| 02 · Combat | How do movement, guns, AI, economy, bosses and difficulty interact? |
| 03 · Levels | How do we build a place worth learning and prove it cannot strand the player? |
| 04 · Presentation | How should the world, camera, animation, impacts, sound and score communicate one event? |
| 05 · Interface | How will players learn, navigate, customize and read the game under pressure? |
| 06 · Production | What should be measured, preserved and tested before scaling up? |
| 07 · QA | How does another chat turn an idea into a falsifiable experiment and a decision? |

## Context that travels with this file

**Project direction.** A fast, original heavy-metal FPS for desktop browsers with keyboard and mouse. The campaign preference is finite enemy placements, memorable destinations, loops, secrets, quiet aftermaths and a definite ending. Enemies are nonhuman. The visual direction favors detailed modern surfaces, strong silhouettes and fluid movement. Start a shot immediately when accepted. Let the score respond to play without making the player wait for a beat.

**Recorded project state.** The workspace describes a small duel, a model showcase and a playable House Lights prototype. A hand cannon and shotgun appear in the prototype notes. The nailgun and its wall-pin behavior are design studies. Art concepts for the three melee creatures and the front view of a boss do not establish finished combat behavior. Verify current controls, weapon availability, renderer and saves against the build in hand before making a change. The receiving chat needs no repository access to use the examples.

**Working fiction.** Dead Air is a proposed story about a sound engineer, a missing audience and a sister caught in a catastrophe at a converted steel mill. A stage lift, a pressing plant, a heavy creature called The Black Mass Unbound and a transmitter connect the pitch. The room plans, plot order, tuning values and new mechanics in this guide are proposals. The title, final campaign engine, production budget, performance targets and player verdicts remain open.

## A decision sheet for this game

| Question | Starting recommendation | What could overturn it? |
| --- | --- | --- |
| How does the player survive? | Learn lateral movement and create openings. Keep retreat viable. | The readable space is too narrow or acceleration makes dodges unreliable. |
| What creates forward pressure? | A better angle, a shortcut or supplies at risk. | Players bypass every decision by waiting for melee enemies to queue. |
| How many verbs? | Prove movement, fire, switching, reload and interaction before adding mobility or counters. | Two distinct situations consistently lack a meaningful response. |
| How do we handle reloads? | Let the player choose when and where to reload while moving. | Reloading consistently forces hiding or produces unavoidable damage. |
| Where does difficulty come from? | Combine familiar decisions in new spaces. | Players cannot identify the threat or explain a loss. |
| What defines spectacle? | Change the use of a familiar place and let the player act through it. | A highlight looks good in footage but hides the next required action. |

## Keep the campaign coherent

Write a short promise for each location. For the venue, the player should recognize the stage even after taking a long detour. In the proposed pressing plant, two machines can be silenced in either order. The second shutdown should leave a perceptible absence. During the boss encounter, the environment can show what is about to be destroyed. At the end, reusing a familiar breaker gives the player a meaningful final action. Preserve room to hear the result.

Track what the player knows, what the world has changed and what the next action means. If an event can play off-screen, leave physical evidence. If a revelation depends on sound, pair it with a persistent visual change. Give important interactions a repeat-safe state. A skipped scene must leave the same viable objective as a watched one.

For optional progression, separate access, power and mastery. An optional find can reveal a route, improve a familiar tool or offer a challenge. Check the next fight both with and without the reward. A mandatory counter hidden in a secret creates a progression defect. A permanent damage upgrade can invalidate the next monster's teaching window. Record the expected inventory range at every chapter boundary and test continuous play as well as chapter starts.

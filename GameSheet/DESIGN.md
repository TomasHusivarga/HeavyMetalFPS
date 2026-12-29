# Game design

## Player experience and core loop

The working concept is a browser shooter with the fast movement and combat of classic DOOM, heavy metal monsters and an original metal soundtrack.

Survival is the current production priority. Fight a timed set as the Roadie in first person. Aim and fire the Jawbreaker manually while automatic support weapons cover other lanes. Pursue treasure, level up, build combinations and decide when to risk a detour for a stronger loadout. Give each district a landmark, a threat, a reward, an enterable building and a secret. Build an original heavy metal world that holds up close, in motion and under a full crowd.

The demo stays free. Pause campaign production until the assets and combat are ready. Keep House Lights playable. Preserve the plan for a handcrafted campaign with a brutal story, looping routes, finite encounters, secrets and a deliberate ending.

Only owner-designated external quality references set the visual standard. They remain private, for inspection alone. Compare our designs as candidates and use prior versions for regression checks. Never ship or repurpose the reference files, their designs or extracted parts.

### B-sides

Two optional champions turn the far corners into a wager. The set clock and regular waves keep running. The player can commit early while the champion is weaker, arrive with a better rig or skip both fights and head for the Last Press.

- **Drop Hammer, northwest.** Jump the expanding ring and sidestep the hook. Winning grants Stage Dive. Land a jump to strike exposed enemies within 8.5 metres. The boots need three seconds to recharge.
- **Split Rail, southeast.** Hold the gap between the twin lanes, then dodge the spread. Winning grants Fork Shot. The first enemy hit by a gunshot throws lightning at up to two other exposed enemies less than nine metres away.

Each win pays 25 scrap and grants the power immediately. Both powers carry into Encores and reset with a fresh run. The player can abandon a fight by getting more than 68 metres from the champion. Returning starts the fight over. Only one champion can be challenged at a time. When the Last Press arrives it interrupts active windups and blocks new challenges. Beating the Press dismisses surviving escorts without awarding their prizes.

### The Roadie

You built a three-metre suit out of a stage hoist, salvaged steel and your own hydraulics. The welding shield has teeth painted on it. The left shoulder still carries the yellow winch. See [the approved 02A design and combat brief](ROADIE.md).

Play like a four-tonne gunslinger. Stand tall for a shot over the barricade or drop low and slide out of reach. Let a Razor commit to the swing, rush across its path and turn back for the kill. If its back is to a wall, drive it into the steel. A fast wrist and a heavy foot have different jobs. Never delay aim or a trigger pull to sell the suit's weight.

Use the whole rig for the title scene and cutscenes. In play, looking down should reveal the same studs, hoses, belt, concert shirt and plated boots. Keep the armored forearms attached to the weapons through recoil and reloads.

### Campaign pitch — Dead Air

Working story only. You ran sound for your sister's band. At a sold-out show in a converted steel mill, she screamed at you to kill the power. You threw the breaker. When the emergency lights came on, the crowd was gone. The applause kept going.

1. **House Lights.** Start at the mixing desk with the skull stage in sight. The direct route is blocked by a crushed barricade. Take the loading dock or the lighting gantry to restore power to the stage lift. Both routes bring you behind the barricade. Hit the lift switch and the empty floor fills with people for half a second. Every one of them is screaming. The lift descends with bloody handprints on its underside.
2. **The Pressing Plant.** Below the mill, a living press stamps the crowd's last second into hot iron discs. Each playback kills them again. Trace the speaker cables through the cooling galleries to silence the playback decks in either order. The applause thins until you can hear your sister counting you in. Through the fire door's narrow window you see her fighting the brake wheel on the master disc. If the needle reaches the final groove, the massacre goes out live to every venue on the tour.
3. **The Black Mass.** Follow the master drive chains back up through the stage. The Black Mass Unbound is hauling the needle toward the broadcast groove. Killing it buys your sister time. Its weight tears the stage open and exposes the transmission shaft. Boss placement and the optional coffin reveal are still open.
4. **Dead Air.** Descend through the shaft, fight through the transmitter and reverse its feed. Your sister gives you the count again. Throw the same breaker from the opening to drive the whole recording back through the creature inside the press. The machine bursts, the crowd returns and the PA goes dead. Walk back into the hall to find your sister tapping four beats on the other side of the buckled fire door. Pry it open yourself. Roll credits.

Test the first map without narration. The player should recognize the stage on the return route and connect the lift switch to the missing crowd. If they only see a random flash, hold the silhouettes longer and match them to the abandoned shoes on the floor. Keep the clue readable with audio muted. No timed input is required.

## World, characters and mechanics

All enemies must be nonhuman. Design original creatures whose anatomy suggests their attack, even in silhouette. The [Metal Beast](https://www.doublefine.com/news/nice) and [Hate Cage studies](https://www.doublefine.com/games/brutal-legend/making) are references for exaggerated proportions and movement.

The owner rejected Concept 02's literal animal and instrument combinations. Concept 03's chained reliquary led to the hybrid in Concept 04. Concept 05 is the approved front design for [The Black Mass Unbound](../assets/bosses/black-mass-unbound/README.md), tagged **BOSSFIGHT**. A transformation from the reliquary remains a proposal.

### Regular melee enemies

The approved standard variants are [Pit Razor](../outputs/concepts/melee/06-pit-razor.png) with dual cleavers and [The Snare](../outputs/concepts/melee/07-the-snare.png) with a hooked chain. [Jawbreaker](../outputs/concepts/melee/08-jawbreaker.png) is a larger, tougher regular enemy. Focus the browser demo on one opponent at a time, starting with Pit Razor.

### Weapon impact

Shooting and killing monsters is the first thing to prove. Each weapon should leave unmistakable evidence of how the fight went. Keep movement and aim responsive through recoil and every kill. Trigger the shot immediately, regardless of the musical beat.

- **Shotgun.** A close, centered killing blast tears a monster apart. Throw chunks and broken armor along the blast direction, fan blood across the wall behind it and let heavy pieces hit the floor after the roar. A grazing hit snaps the struck shoulder back and leaves a narrower spray. Let the player see the difference through the smoke.
- **Nailgun.** Give each shot a hard mechanical punch. A killing nail drives the monster backward along its flight path. If it reaches a nearby solid wall, punctuate contact with a second, distinct clang. The body catches on the nail, swings and sags while blood runs down the wall. In open space it tumbles to the ground.

Keep blood on the surfaces it hits and leave the next target visible. For pinned sprites, test a fixed world-space attachment at the nail. Align each rendered view to that point through the slump so strafing cannot pull the body off the wall.

### From trigger pull to the next shot

The gun should feel satisfying even when fired into an empty room. Judge the full cycle by hand before expanding the arsenal. The following timings and actions are design proposals to tune in play.

- **Trigger.** Start muzzle flash, weapon kick and the sharp attack of the sound from the same accepted shot. Follow the crack with a deep report and a room tail. Keep the impact at the target, timed to contact. A miss against steel should ring, while a hit on flesh should land with a heavy thud.
- **Recoil.** Give the shotgun a hard backward kick, muzzle rise and a weighted return. Keep the nailgun tight with short piston strokes that stay distinct through a burst. Put most of the movement in the gun and hands. Keep mouse input live throughout recovery. The return must never drag the aim away from a new target.
- **Reload.** For a break-action shotgun, let the barrels drop, spent shells spring free, fresh shells seat with separate clicks and the breech snap shut. Let the player hear the difference between shells seated and ready to fire. Give the nailgun a sliding magazine and a spring-loaded latch. Tie ammo changes to the visible loading action and the final ready cue to the instant firing becomes possible.
- **Rhythm.** Vary mechanical detail between shots while keeping each weapon's attack recognizable. Let the last report decay naturally when the trigger lifts. Test the first shot after silence and sustained fire under the heaviest music. Keep the reload latch and incoming attacks audible.

## Real-time enemy feasibility

House Lights uses skinned 3D characters and real-time motion in Babylon.js. Pit Razor has directional reactions and impacts against scenery. Nailgun pins and a fully simulated ragdoll remain proposals. The earlier sprite duel stays available for comparison.

First candidate is TypeScript, Babylon.js and Havok WebAssembly. Retain the detailed Blender source, build a lighter single-root [GLB](https://doc.babylonjs.com/preparingArtForBabylon/dccToGltf), and bake surface detail. Use a right-handed scene for [imported ragdolls](https://doc.babylonjs.com/features/featuresDeepDive/physics/ragdolls). Verify skin, distance, grip and scale before simulating. Compare a rendered enemy against the eight views and measure load time and frame times. Test one-way collapse first. Partial reactions, pin constraints and controlled recovery require separate tests.

Run the optional isolated physics probe after the root setup using `npm ci --prefix tests/physics-lab --ignore-scripts` and `node tests/physics-lab/check.mjs`. It uses local WASM in Chrome with a null renderer. Equal masses and opposite impulses should yield opposite horizontal centre-of-mass travel before floor contact. Final resting positions can vary as the chain tips.

## Art, camera, sound and interaction

Use [Factorio](https://factorio.com/blog/post/fff-19) as the reference for detailed, smoothly animated pre-rendered sprites. Model, rig and animate monsters in Blender. Keep the editable 3D source and render transparent frames from first-person viewing angles. Preserve smooth edges, subtle shading and material detail through export. Skip pixelation, palette reduction and deliberately choppy animation.

Trial one monster from eight directions. Pack the frames into sprite sheets with a fixed ground anchor. Pick the view from the player's position relative to the monster's facing. Preserve the current animation time as the player circles it, including through attack contact. Keep collision and damage independent of the displayed frame.

The score must respond to events during play. Use modern DOOM as a reference for responsiveness. The player can shoot, dodge and reload freely.

Proposed first encounter

- Start with amplifier hum and distant percussion. Give the first ambush an immediate accent, then bring the main riff in on the next beat.
- Build pressure from active threats and incoming attacks. A player dodging without scoring kills should still hear the fight escalate. Add double-kick drums and another guitar layer during sustained pressure.
- Hold the groove through short gaps between waves. Reserve the closing hit for a confirmed encounter clear, then let feedback decay into the room tone.
- Keep layers aligned to the audio clock. Change riffs at phrase boundaries and leave enemy attack cues audible over the loudest mix.

## First playable milestone and acceptance criteria

Run the [weapon playtest](PLAYTEST.md) before approving either weapon. Record the player's verdict on weight, control and rhythm separately from timing measurements.

Fight the same monster in open space and beside a wall. Compare a miss, a glancing hit and a close kill. Strafe past a pinned body and check the nail stays seated from both sides. Repeat in a crowd with the full score, then muted. Check that the player can identify the hit, track the next attacker and keep moving through the aftermath. Measure browser frame times as blood and debris accumulate.

Circle the first monster during a charge and an attack. At the closest fighting distance, compare the browser sprite with the Blender render. Check that leather creases and metal highlights survive and that hair and chains follow the body smoothly. Watch for sudden angle changes, shimmering edges and visible flatness from stairs. Check foot placement, weapon reach and attack timing. Measure texture memory and frame times with a crowd before choosing the final resolution, frame rate and direction count.

Play the same encounter twice, once aggressively and once defensively. Check that the score follows both runs, avoids restarting between waves and resolves exactly once. Repeat after pause and browser tab switching. Listen for drift, gaps and masked attack warnings.

## Owner decisions and approved references

The tone is gritty, loud and aimed squarely at guys. Adult women with exaggerated pin-up curves, large busts, plunging necklines, deep cleavage and tight leather pants are part of the heavy metal fantasy.

For the first visual pitch, draw on airbrushed metal album covers and biker posters. Give black leather broad streaks of stage light and chipped chrome a few sharp glints. At sprite size, check that each character's stance, hair and weapon are recognizable against a smoky stage before adding studs and chains.

## Duel engineering decisions

Keep combat state, timing and tuning in the simulation. It has no browser APIs. The entry point owns input and time, and passes results to canvas rendering and audio. Keep the offline single-file launch. The current review limits are 32 KiB of bundled code and 6 MiB for the whole HTML. Revisit these project limits with measurements when adding content.

Use [strict TypeScript](https://www.typescriptlang.org/tsconfig/strict.html) and [browser checks of player-visible behavior](https://playwright.dev/docs/best-practices). Follow [GitHub Actions guidance](https://docs.github.com/en/actions/reference/security/secure-use) for read-only access and pinned actions. [Codex skills](https://developers.openai.com/codex/skills/) and [repository instructions](https://developers.openai.com/codex/guides/agents-md/) guide implementation and review.

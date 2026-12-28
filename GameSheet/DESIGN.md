# Game design

## Player experience and core loop

The working concept is a browser shooter with the fast movement and combat of classic DOOM, heavy metal monsters and an original metal soundtrack.

## World, characters and mechanics

All enemies must be nonhuman. Design original creatures whose anatomy suggests their attack, even in silhouette. The [Metal Beast](https://www.doublefine.com/news/nice) and [Hate Cage studies](https://www.doublefine.com/games/brutal-legend/making) are references for exaggerated proportions and movement.

The owner rejected Concept 02's literal animal and instrument combinations. Concept 03's chained reliquary led to the hybrid in Concept 04. Concept 05 is the approved front design for [The Black Mass Unbound](../assets/bosses/black-mass-unbound/README.md), tagged **BOSSFIGHT**. A transformation from the reliquary remains a proposal.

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

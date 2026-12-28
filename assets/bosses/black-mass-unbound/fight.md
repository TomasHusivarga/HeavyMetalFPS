# The Black Mass Unbound

The player reads the blades first, then the chest. Keep both hooks visible before a committed strike. Leave room to strafe with a shotgun. Aim and fire stay live throughout. These are encounter proposals for the browser shooter.

## What informs the fight

- [Manus](https://darksouls.wikidot.com/manus-father-of-the-abyss) uses one oversized hand for lateral and overhead attacks. Give the same weapon visibly different starting poses. Show a raised point for a slam and a low, outward elbow for a sweep.
- [Sif](https://darksouls.wikidot.com/sif-the-great-grey-wolf) can slash away and charge back in. Make a change of distance predict the next decision. A retreat with both coffins rocking forward warns of a rush.
- [Gaping Dragon](https://darksouls.wikidot.com/gaping-dragon) changes available attacks with its posture and crawls in a fairly straight line. Let the player bait the beast into committing to a lane.

These are written move descriptions. All timings below are original tuning targets. Test them with actual strafe speed, arena width and shotgun cycling time.

## Proposed moves

| Move | What the player sees | Response | Opening |
| --- | --- | --- | --- |
| Bellbreaker | Both hooks rise high and the head stops tracking. The far hook drops first, then the near one. | Strafe outside the pair before the first hit. Stay clear of the second point. | Both blades lodge. Shoot through the glowing ribs while the head lifts. |
| Rake | One elbow flares and its blade turns flat at floor level for 0.6 seconds. | Back out of the arc. A raised opposite elbow promises one return cut. | After the last cut the loaded shoulder turns toward the player for 0.65 seconds. |
| Coffin Run | At range the beast hops back, lowers its skull between the coffins and digs its talons in for 0.9 seconds. | Move sideways once the skull locks on. Keep the rush straight. | It skids broadside for 1.1 seconds. Aim for the exposed shoulder. |
| Chain Reversal | When flanked, the nearer coffin lifts and pulls its chain taut for 0.75 seconds. | Leave that flank or move toward the opposite shoulder. | The turning beast drags the chain back for 0.8 seconds. |

Start with single moves. Below half health, allow Coffin Run to lead into Rake only when the elbow visibly flares during the skid. Keep Bellbreaker's opening intact. Never schedule an unseen follow-up behind the player. Reserve the central lane for the rush and keep escape routes on both sides.

## Bellbreaker motion study

At 24 fps the six-second loop starts with the beast watching its target. It braces at frame 25, raises both arms from 35, locks its aim at 55 and drops from 60. The two floor strikes occur at 67 and 71. Frames 75–94 give about 0.83 seconds to shoot the chest. The beast pulls free at 95 and resets from 127. Only the descending blade paths should deal impact damage. The extraction is safe.

This is a stationary animation study. Test the first-person view against a wall and in open space before setting damage volumes. Check that the player can see both warnings, sidestep both blades without a dodge roll, return one shotgun blast and escape. Tie impact sounds and score accents to actual contact during integration.

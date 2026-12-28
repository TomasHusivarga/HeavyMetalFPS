# The Black Mass Unbound

**BOSSFIGHT** · Front concept approved · Material and blood motion study pending review

[Full run with sound](../../../outputs/black-mass/motion/full-run.mp4) · [Blender](black-mass-full-run.blend) · [Pose viewer](bellbreaker.html?full)

The [combined scene](../../../scripts/black_mass_full_run.py) carries the running jump through the shot, shoulder impact and two-handed recovery. The [mix script](../../../scripts/mix_black_mass_full_run.py) adds the Counterroll riff and retimed effects to the rendered frames. Sound is in the MP4. The viewer starts muted.

[Brace](../../../outputs/black-mass/motion/brace.mp4) · [Side view](../../../outputs/black-mass/motion/brace-side.mp4) · [Blender](black-mass-brace.blend) · [Pose viewer](bellbreaker.html?brace)

The [silent recovery study](../../../scripts/black_mass_brace.py) starts on the back at frame 76. The near scythe catches at frame 94 and the far one at 119. Both hold while the chest drops at 126, strains at 136 and clears the floor at 146. The feet take over before the blades lift in sequence. Pause and switch between Brace and Brace · Side to compare the same pose.

[Counterroll](../../../outputs/black-mass/motion/recoil.mp4) · [Blender](black-mass-counterroll.blend) · [Pose viewer](bellbreaker.html?recoil) · [Stereo mix](../../../outputs/black-mass/motion/recoil.wav)

The [alternate take](../../../scripts/black_mass_recoil.py) starts from Maul Hunt. The legs kick against the roll, then the hips turn the body over and the feet take the load in sequence. The blades fold forward with the shoulders. The [Blender check](../../../scripts/check_black_mass_recoil.py) tests the distal arms against the body and legs, and checks for foot drift after the catch. The [new score and effects mix](../../../scripts/mix_black_mass_recoil.py) runs six seconds.

[Derailment + Rise](../../../outputs/black-mass/motion/derailment-rise.mp4) · [Blender](black-mass-rise.blend) · [Pose viewer](bellbreaker.html?rise) · [Recovery loop](../../../outputs/black-mass/motion/rise.gif) · [Stereo mix](../../../outputs/black-mass/motion/derailment-rise.wav)

[Rise](../../../scripts/black_mass_rise.py) continues the overturned pose at frame 96. The hooks strike at 109 and 127 and hold through 149. Both blades dig deeper before tearing loose. The [mix](../../../scripts/mix_black_mass_rise.py) uses the original cut followed by four seconds of extended score and retimed effects. Enable sound in the viewer to hear the mix.

[Derailment with music and effects](../../../outputs/black-mass/motion/derailment-full.mp4) · [Stereo mix](../../../outputs/black-mass/motion/derailment-full.wav) · [MP3](../../../outputs/black-mass/motion/derailment-full.mp3)

The [mix script](../../../scripts/mix_derailment.py) places the shotgun at frame 30, the shoulder impact at 36 and scraping steel at 40. It uses the original stereo cue and five local Sound recordings in `outputs/black-mass/motion/foley/source`. The picture is unchanged.

[Derailment with music](../../../outputs/black-mass/motion/derailment-metal.mp4) · [Stereo cue](../../../outputs/black-mass/motion/music/derailment-metal.wav) · [MP3](../../../outputs/black-mass/motion/music/derailment-metal.mp3)

The music edit keeps frames 10–96 intact. The pickup cuts out around frame 30. The breakdown hits the shoulder collision on frame 36, sample 52,000 at 48 kHz. The local Sound source was trimmed by 525 samples at the head, cut before sample 171,360, multiplied by 1.28, faded from 3.36 to 3.54 seconds and padded to 174,000 stereo frames.

Sound prompt

> Original instrumental heavy metal breakdown for a vicious boss knockdown, 120 BPM with double-time kick runs. Real high-gain guitar amps, huge wide double-tracked low tuned rhythm guitars, snarling picked bass, punchy acoustic metal drums. Open with a fast ascending muted guitar gallop and a snare pickup. Abrupt dead stop. At 1.08 seconds the entire band slams into a gigantic low grinding power chord, bass, kick and crashing china together. Follow with vicious tightly gated syncopated chugs, a squealing harmonic and a rapid double kick burst, ending in a heavy ringing stab. Modern brutal groove metal production, thick and clear low mids, unmistakable stop and drop. No vocals, no orchestral or electronic backing, no sound effects.

[Derailment motion review](bellbreaker.html?derailment) · [Full speed](../../../outputs/black-mass/motion/derailment.mp4) · [Half speed](../../../outputs/black-mass/motion/derailment-slow.mp4) · [Blender scene](black-mass-derailment.blend)

The [reaction builder](../../../scripts/black_mass_derailment.py) starts from the revised hunting pounce. Review Cold Steel frames 10–96. The shoulder hit at 30 interrupts the normal landing. The coffin hits at 36, the halo scrapes at 40 and the beast rolls past vertical before rocking back. The [saved scene check](../../../scripts/check_black_mass_derailment.py) measures travel, rotation and stage contact. The take ends in the exposed position. Weapon, sound, recovery and playable combat are outside this pass.

[Maul motion review](bellbreaker.html?maul) · [Hunting pounce](../../../outputs/black-mass/motion/maul-hunt.mp4) · [Hunting scene](black-mass-maul-hunt.blend) · [Proposed moves](fight.md)

[Original Maul](../../../outputs/black-mass/motion/maul.mp4) · [Original scene](black-mass-maul.blend) · [Half-speed comparison, original on left](../../../outputs/black-mass/motion/maul-compare.mp4)

The [Maul builder](../../../scripts/black_mass_maul.py) starts from the Bellbreaker controls, adds independent leg movement and replaces the stationary action. The [motion check](../../../scripts/check_black_mass_maul.py) evaluates the saved scene. The camera follows a single forward attack. Replaying cuts back to the start.

[Bellbreaker taunt](bellbreaker.html) · [MP4](../../../outputs/black-mass/motion/bellbreaker.mp4) · [Animation scene](black-mass-bellbreaker.blend)

The [motion study](../../../scripts/black_mass_bellbreaker.py) starts from [Crucible](black-mass-crucible.blend). Review the Cold Steel timeline at 24 fps. The [contact check](../../../scripts/check_black_mass_bellbreaker.py) evaluates the saved scene in Blender. The pose controls and weighted deformations are specific to this stationary strike. Falling droplets are hidden for this take because their original paths assume stationary tips.

[Lighting comparison](black-mass-lighting.blend) · [01 Cold Steel](../../../outputs/black-mass/lighting/steel-portrait.png) · [02 Furnace](../../../outputs/black-mass/lighting/furnace-portrait.png)

Switch scenes in Blender to compare lighting on the same boss. Cold Steel opens first. Both share the model, corrected basalt floor and cameras. The [lighting builder](../../../scripts/black_mass_lighting.py) starts from the talon scene. Lighting selection remains open.

[Talon study](black-mass-talons.blend) · [Feet](../../../outputs/black-mass/talons/detail.png) · [Front](../../../outputs/black-mass/talons/front.png) · [Profile](../../../outputs/black-mass/talons/profile.png) · [Rear](../../../outputs/black-mass/talons/rear.png) · [Three-quarter](../../../outputs/black-mass/talons/portrait.png)

The [foot pass](../../../scripts/black_mass_talons.py) starts from the [muscle study](black-mass-fibers.blend). Three splayed front toes, a rear digit and a raised ankle spur replace each original foot. The new anatomy supersedes the reference toe layout. Keep the four toe soles planted in the rest pose. Check the rear hooks during lift and the leading tips during planted turns when rigging.

The [muscle pass](../../../scripts/black_mass_fibers.py) runs on the [scarred scene](black-mass-scarred.blend). Compare the shoulder [before](../../../outputs/black-mass/fibers/before.png) and [after](../../../outputs/black-mass/fibers/after.png) under identical lighting. Keep the Bundle and Rest attributes when rigging. Bind the raised fascia curves to their host muscles and check for sliding on a full swing.

The [damage pass](../../../scripts/black_mass_damage.py) starts from the [blood study](black-mass-blood.blend). The scythe notches and coffin punctures are mesh cuts. The Battle damage collection holds the brow fracture, stapled shoulder, impact rims and embedded nails. Bind these details with their host surfaces during rigging. The [drip preview](../../../outputs/black-mass/blood/drip.mp4) predates the scars.

Play frames 1–72 at 24 fps. The blood collection contains anchored strands, falling beads, torn tissue and floor spatter. Hide it to inspect the underlying material stains. The motion is keyed for this stance. Attach emission points to the rig and check clearance during attacks before exporting sprites. Keep floor spatter separate from moving sprites.

The [surface pass](../../../scripts/black_mass_blood.py) runs in Blender with the [scythe study](black-mass-axilla.blend) open and the game root as working directory. It saves a new scene and refuses to replace the finished file. Muscle, mane and fang shaders read the Strand attribute from the original mesh rings. Rebuild that attribute after topology changes.

Keep one coffin on the outside of each shoulder. The front and rear expose muscle and spikes. This direction supersedes the reference plates. The [original study](black-mass.blend) is retained for comparison.

The scene faces negative Y. Collections separate the anatomy, armor and studio. Keep the editable scene and recovery copy locally. The [builder](../../../scripts/black_mass.py) recreates the revised scythe study from the project root in a fresh Blender session and refuses to overwrite an existing model. Later manual changes need their own file backup.

The scythe arms attach beside the ribs under the shoulders. Keep both walking legs clear of the sockets. The [previous arm layout](black-mass-worn.blend) is retained for comparison.

The scythes sit at matching depths and overlap in profile. The jaw, arm bends, plate seams and chain attachments need a sculpt and clearance pass before rigging. Materials are procedural. The geometry contains overlapping shells and has no UV unwrap or weights.

| View | Blender reference |
| --- | --- |
| [Front](../../../outputs/references/bosses/black-mass-unbound/front.png) | Concept 05. Use for silhouette, proportions, claw layout and symmetry. |
| [Side](../../../outputs/references/bosses/black-mass-unbound/side.png) | Facing left. Use for skull length, shoulder depth and the slope of the spine. |
| [Rear](../../../outputs/references/bosses/black-mass-unbound/rear.png) | Use for the proposed overlapping plates and halo placement. |

All three images are 1536 × 1024. The side and rear are hosted GPT image studies based on Concepts 05 and 04. They infer hidden surfaces. Align the floor and top spike first, then compare shoulders and feet. Preserve four walking legs and two separate scythes. Resolve the side view's offset far blade, chain anchors and toe differences against the front before rigging. Check an orthographic render from each camera against the references before approving geometry.

Keep editable Blender sources here, retained views in the linked reference folder and temporary passes under the project's disposable outputs.

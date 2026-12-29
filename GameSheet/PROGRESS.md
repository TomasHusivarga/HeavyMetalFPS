# AI Game Lab

## B-Sides release · 2026-12-29

[B-Sides](https://tomashusivarga.github.io/HeavyMetalFPS/) went live in place from `c9029b0` via [Pages run 52485069501](https://github.com/TomasHusivarga/HeavyMetalFPS/actions/runs/52485069501). The retained archive `outputs/releases/showcase-c9029b0.zip` matches release asset 963926540 by SHA-256 `1b2c9246ffbdae4d1f1ce68a9b9b00b52f7cfdba2ed32fd3b73f5ecae41e87b5`. All 63 files on the website matched the package, 188,605,448 bytes uncompressed. All 14 muted live checks passed.

Drop Hammer and Split Rail are optional fights in the northwest and southeast. Open the map with Tab, pin a B-side and press E on its stamped disc. Drop Hammer awards Stage Dive on landing. Split Rail awards Fork Shot on a gun hit. Each pays 25 scrap. The set clock and regular waves keep running. Both powers persist through Encores and clear on a new run.

The seeded Loud route started with Stud Driver and no patch. It cleared both champions, all four amps and vaults and the Last Press in 490.72 seconds with 1,219 kills, 244 by hand, a 262-kill chain, 12 cases and 1,763 banked scrap. All six finishes were available. The CPU route, local Standard and Lite and live Standard agreed at level 28 with 167 HP. See `outputs/qa/encore/package-play-double-bill` and `package-lite-double-bill` and `live-play-double-bill`. The two-champion Road Crew check took 92.38 seconds and verified Fork Shot and Stage Dive.

On this RTX 5070 in a muted browser at 1920 × 1080 the local opening averaged 60.01 FPS over 15 seconds after warmup. The 95th percentile frame took 18.2 ms and the slowest 29.2 ms. During the second Encore a real-time 12-second stretch from 2,320 to 2,405 kills averaged 59.92 FPS with p95 16.8 ms, worst 33.4 ms, 769.34 draws on average and a peak of 3,109,871 submitted triangles. The live opening averaged 60 FPS over 15 seconds after warmup, with p95 18.1 ms and a worst frame of 27.9 ms.

The Snare and heavy Jawbreaker have new sculpts and attack poses. The Snare now drives its hook forwards instead of below the floor behind its body. The full 69 non-Razor slots now submit 2,307,354 body triangles, down 123,366. Their contact shadows share one batch. In matched crowd scenes Standard fell from 918 draws to 850 and Lite from 552 to 484 for that shadow change alone. See `outputs/qa/encore/cast-verified` and `contact-a`.

Route planning now respects the body width of each enemy. Split Rail follows a northward retreat around the tank that previously blocked it. The boss entrance interrupts a champion's windup and clears its attack before a new warning. The kill mark survives a multi-target landing or a second hit in the same tick. The Workshop keeps controls reachable at narrow sizes and short heights.

The candidate passed 339 simulation and geometry checks across 95 files, the six packaged glTF checks with zero errors and warnings, source asset tests, the portable build and the actual Pages archive extraction. The 44 release checks cover both graphics modes, two Encores, saves, Workshop, controls, mouse capture recovery, an interrupted download, sound events, House Lights, the Pit Razor duel and model showcase. Listening, hands-on feel, native capture and other hardware remain unverified.

## All Access release · 2026-12-29

[All Access](https://tomashusivarga.github.io/HeavyMetalFPS/) went live in place from `2c39391` via [Pages run 52474201376](https://github.com/TomasHusivarga/HeavyMetalFPS/actions/runs/52474201376). The retained archive `outputs/releases/showcase-2c39391.zip` matches release asset 963583357 by SHA-256 `2a2acee65e9fd9c8a51007099a77a0fc7c666c77cc649b550c3bd1e9f6a50654`. All 63 files on the website matched the package, 189,833,057 bytes uncompressed.

All 38 release checks and ten checks on the live site passed. The Loud route with Stud Driver on seed 123 powered all four circuits, looted all four vaults and beat the Last Press at 489.94 seconds, level 27, 140 HP and 1,230 kills, 265 by hand. The CPU route, packaged Standard and Lite and live Standard agreed. See `outputs/qa/encore/live-play-headliner`.

On the RTX 5070 at 1920 × 1080 the 15-second live opening sample averaged 60.01 FPS. The 95th percentile frame took 19.1 ms, the worst 33.9 ms. A separate local 12-second real-time sample during the second Encore recorded 60 FPS, p95 and worst frame 16.8 ms, 776 draws on average and a peak of 3,236,526 submitted triangles. These samples use a muted background browser on this machine. Listening, hands-on feel and other hardware remain unverified.

Power all four district amps and beat the Last Press to earn All Access. Result swatches equip the finish for the next run. Four glowing gun inlays respond to those circuits and briefly flare when the cylinder fires. A partial reload now ejects only spent rounds. A dry trigger leaves the muzzle still. See the close views under `outputs/qa/encore/brass-final` and `access-inlay1`. The Workshop waits for the current model before revealing its finish, including when you change selections during loading.

The Pump House has four gauges that follow the amp. Smoke follows the wind from 28 open stacks. Stage trailers carry the repair hoist and spinning generator, with rebuilt wheels and hubs. Pickup silhouettes, XP crystal facets and ground reflections make it easier to follow a route across the Pit. Standard traces short reflections in wet metal, ice and puddles. Lite skips that pass and starts with shadows disabled. See `outputs/qa/encore/details-m3`, `deck-final`, `lite-headliner` and `package-play-headliner`.

The moving fabric and mane on an active Razor now transfer 327,156 bytes per update instead of 1,363,764. GPU readback matched the CPU pose in Standard and Lite. Rigid Snare and Razorwing parts share transforms, with matching draw counts and only two pixels changing by one channel step in 20 matched views. Reusing the packed stage texture reduced the delay when opening the first upgrade on this machine. A player hit twice by mortars gets a longer Rush prompt until they evade a shell.

There were 291 passing checks across 81 game and geometry test files. All six packed enemy models passed the glTF validator with zero errors and warnings. Verification also covered the two Encore sets, controls, interrupted startup, Workshop, hand-cannon alignment, Lite and Standard shotgun handling, House Lights, the original duel and the model showcase. The 63-file package passed the actual Pages extraction step and byte comparison.

## Forged in the Pit release · 2026-12-29

[Forged in the Pit](https://tomashusivarga.github.io/HeavyMetalFPS/) went live in place from `35a6ce9` via [Pages run 52464382245](https://github.com/TomasHusivarga/HeavyMetalFPS/actions/runs/52464382245). The retained archive `outputs/releases/showcase-35a6ce9.zip` matches release asset 963275005 by SHA-256 `f0ade4541b55cd5737abcdb74812f6ad1fc8a27b540694fbb319a1b5dddea8c8`. All 63 files on the website matched the package, 189,825,077 bytes uncompressed.

All nine muted website checks passed, including the first encounter and restart, old bookmark and Armory, House Lights, model showcase, shotgun, exploration, four Lite vaults and amps, a 12-wave run and a performance sample. On Loud, seed 123 with Stud Driver, the browser cleared in 59,352 ticks with 1,182 kills, 370 by hand, 131 HP and level 24. Local Standard and Lite runs matched. Local checks also exercised two Encores, startup interruptions, bindings, sound events, suit and Workshop, the Pit Razor duel and mouse capture recovery.

At 1920 × 1080 on this RTX 5070 the live opening sample averaged 59.87 FPS over 15 seconds, p95 18.6 ms and one 61 ms upgrade frame. A separate local 12-second real-time sample during the second Encore recorded 60 FPS, p95 and worst frame 16.8 ms, 769.5 draws and 1.80 million submitted triangles on average. These are automated samples on one machine. Hands-on control, listening and broader hardware coverage remain open. See `outputs/qa/encore/live-play`, `live-lite-circuits` and `live-play-double`.

## Forged in the Pit candidate · 2026-12-29

The Pit has a cast iron arch with heated vents, moving speaker cones and pennants. District machinery turns under power. The amp grilles and dials track progress and each vault has its own working lights. Normal, elite and boss entrances open from the floor and fold back as the enemies become vulnerable. Beating the Last Press drops the escorts, stops attacks and leaves its burnt-out body on the ground through the results screen. See `outputs/qa/encore/charges`, `molten3`, `bossfall3` and `package-play-double` for standard and lightweight checks. Reduced motion can be enabled during a set.

Choose a loadout during the stage download. The opening uses actual Roadie frames from the game at two aspect ratios. The six packed enemy models share 12 matching textures. The package check re-read all six with zero GLTF warnings or errors. A local HTTP test saw 35 requests for 93,840,018 bytes through startup and one transfer for each shared texture after visiting the Armory. The portable game stays self-contained. See `GameSheet/PLAYTEST.md` for rebuild order.

Combat checks cover off-axis hits against solid cover, point-blank bash interrupts, clear hit and kill signals, recharging just inside the 8 m amp boundary and both vault orders. Only a tap starts the amp. A late Encore now adds 1% damage per Gain Stage after the first 40 stacks. The loadout map scrolls with the keyboard on short displays.

A second real-time development run at 1920 × 1080 on the RTX 5070 cleared the set at 493.02 s, with 1,182 kills, 327 manual, 109 HP and level 24. Mean 59.94 FPS, p95 16.7 ms and p99 16.8 ms, four stalls over 50 ms, worst 200 ms. That pass predates the shared textures, arrival effects and final hit and amp fixes. All reported runs used automated play in a muted windowless browser. Native pointer lock, hands-on feel and listening are still open.

Local candidate `f0ade4541b55cd5737abcdb74812f6ad1fc8a27b540694fbb319a1b5dddea8c8`, 63 files and 129,017,314 bytes compressed. All 284 simulation and geometry checks passed. The archive passed interrupted startup, shotgun in both graphics modes, mode switching and the standard 12-wave Loud clear at level 24, 1,182 kills and 131 HP. Recheck the remaining browser routes and live deployment before replacing the previous release record.

## Survival road, weapon and impact pass · 2026-12-29

Local source through `e67c61d`. The shipped archive below remains on the website. The painted lanes and map now wind through each hall. The vaults have district machinery, gateposts and fired-up equipment, with new fans, cracked stone and ribbed reliquaries outside. Ground highlights respect grime, frost, water and rubber. See `outputs/qa/encore/slurry` for standard and Lite views. A Meathook can contest a looted Pump House amp using a scheduled Snare slot.

The Roadie uses the engraved double barrel in both modes. Hammers, hands, fired hulls and individual reload sounds follow the real chambers. Powder drifts from the muzzle. Close kills throw armor that bounces off cover. The Driver pins enemies to supported surfaces and leaves a stud behind. Pickups cast colored light onto the ground. Reward cases unlatch, swing open, reveal their contents and empty on the game clock. Compare `package-play-double`, `force7` and `pillaged` under `outputs/qa/encore`. Offline signal tests separate the Press's arrival, charge, salvo and phase change and preserve the breach cue after another impact. Listening still needs a human.

In the first full-speed development run the pilot cleared Loud in 492.33 game seconds at level 24, 1,179 kills, 367 by hand, both guns firing. The RTX 5070 averaged 59.88 FPS at 1920 × 1080 with p95 16.7 ms and p99 16.8 ms. Four frames exceeded 50 ms, the longest 483.2 ms. A repeat trace at the two-minute mark recorded 248.5 ms in Chromium’s GPU information collector. These numbers include stalls. Opening-frame costs are separate and under investigation. The run predates the final casing and terrain edits. A sustained real-time sample complements the fixed-step release checks.

The Workshop lost its gun preview when alternating tabs. The reproducer now verifies a functioning context and actual rotation without a reload. Source, focused browser and collision checks are complete for that pass. Rebuild and recheck the full package, House Lights, legacy page and live game before reporting a release. No toolkit changes.

## Dead Air Survival live · 2026-12-29

[Play the game](https://tomashusivarga.github.io/HeavyMetalFPS/). The Roadie now fights twelve waves, faces the Last Press and can risk repeat two-minute encores. The Workshop carries earned finishes and a starting mod across runs. Tab opens the festival map, with pins for cases and district amps. Settings include rebinding, separate music and effects levels, reduced motion and a drag option when mouse capture fails. House Lights and the model showcase remain accessible.

Source `c05da04` shipped as `showcase-c05da04` via [Pages run 52443407936](https://github.com/TomasHusivarga/HeavyMetalFPS/actions/runs/52443407936). Archive SHA-256 `54c94dfeb43c621e94f654af72b1a91835711f2877251ed8f56cce59f7d5551b`. All 51 files on the live site matched the reviewed archive, 198,031,293 bytes in total. The local copy is `outputs/releases/showcase-c05da04.zip`.

Live, Loud, Stud Driver, seed 123. The 120 Hz scripted route beat the Last Press after 495 seconds with 1,182 kills, 370 by hand, and 131 HP. A separate Lite route opened four vaults and powered all four districts in 159 seconds. The older link, loadout, Armory, House Lights exit, northern detour and showcase passed. The local package cleared two extra encores and finished with 2,480 kills. Evidence is under `outputs/qa/encore`.

In a separate 15-second real-time stationary sample on the live site at 1920 × 1080, the RTX 5070 averaged 59.67 FPS. The 95th percentile frame took 18.2 ms and two frames exceeded 50 ms. Investigate those spikes. All browser checks ran muted with a virtual pointer. Listening, physical mouse feel, fullscreen and lower-end hardware remain unverified. Campaign work stays paused. No new toolkit revision was adopted.

## Survival integration · 2026-12-29

The local game opens on Survival. The Roadie can run the whole 320 m field, pick a starter and difficulty, use guns and five automatic rigs, collect gear, breach four vaults, hold district amps, read the map and fight the Last Press. The Armory and House Lights are available from the same menu. Old House Lights bookmarks return to that track at the canonical game address. Draft campaign levels remain out of the build.

The real browser loop reached victory on Loud with Stud Driver, seed 123, 25 choices, level 24, 1,184 kills and 33 HP left. A second route entered the Cutting Room, broke the vault, earned both rewards and returned to the Pit with 100 HP. Both House Lights approaches cleared. Captures are under `outputs/qa/encore`. These were muted scripted runs with a virtual pointer. Live delivery and human assessment of aim, motion and sound remain separate.

The first 1080p wave-nine sample on the RTX 5070 averaged 45.44 FPS. Reusing the depth buffer, culling shadow casters and skipping unseen poses brought the same starting checkpoint to 58.09 FPS, with the 95th percentile frame time down from 33.4 to 16.8 ms. The two 12-second samples used the browser clock after a deterministic lead-in. Later lighting and combat changes need their own measurements.

Continue reviewing attack readability and the remaining workload on large crowds. The website still needs the final verified archive. No new toolkit revision was adopted in this pass.

## Survival handoff · 2026-12-29

The next milestone is a complete first-person survival run with the Roadie, manual fire, automatic support, exploration, treasure, upgrades and a final battle. Campaign work remains paused. Release a substantial, tested build through the existing game address. There has been no survival deployment.

The current working tree contains the unfinished survival integration. Keep the local work under scripts/model-review/house, survival, tour, scripts/arsenal and tests. The arena, enemies and combat simulation have been tested separately. The live game entry still needs the survival scene, pickups, attack effects, progression screens, audio and full browser verification. Use the existing House Lights and model showcase as regression targets.

Latest focused checks passed TypeScript and 44 tests, including a complete simulated run. The simulation does not establish that the mode is playable from the menu. Start by reproducing the upgraded saw wrap, spent pyro target, parallel vault dash and queued level reward sound. Confirm the full browser journey with background input before release.

Verified eight native workers active together, with the selected model and reasoning confirmed individually. Verified a scoped file write and independent readback. The owner allows more where workload and machine resources permit. GameDevToolkit 2f6b34e adds the reusable overnight checks, mirrored in the local skill. Verified 24 asset tests, two starter tests and 50 skills after export. The toolkit has no configured remote.

## Export and release checks · 2026-12-29

Shared toolkit 18b205c and both local skills cover selecting Blender export color layers, keeping authored emissive maps, locating degenerate faces and testing the actual Pages archive filter against a fixture. The fresh starter passed 24 asset tests, two starter tests and all 50 skill checks. The toolkit has no remote. Its local commit and the game copy are separate. No reference media accompanies either change.

## Character turntables · 2026-12-29

GameDevToolkit 6fb997b and this project's three corresponding skills now cover eight views of a single original design, a second face turn where useful, a local comparison grid and tests for contact and volume through movement. Verified 24 asset tests, two starter tests and 50 skills after export. Kept each project's existing additions. The toolkit commit is local. No service was connected or third-party assets bundled.

The private first pass covers six original candidates at 45-degree intervals. A matched pair of Snare turns also verified the HTML grid, blend and 16 image loads in a muted browser. The jaw in profile and the heavy's rear surfaces need more definition. Lighting checks provide technical evidence only.

## Independent model benchmarks · 2026-12-29

Only the owner's designated external examples set the quality bar. The private library has 12 verified entries and 11 unique files. The extra entry was byte-identical. Isolated Babylon reviews keep external standards separate from six workshop candidates. Inspect how material response and detail survive at play distance. Triangle totals alone tell little about the result. Private inputs, inventories and captures remain outside version control and release packaging.

GameDevToolkit 2ce0c1f added the independent GLB audit, tests and ten skill updates. Mirrored the reviewed changes here without replacing the pinned snapshot. Verified 23 tests and 50 skills in the toolkit and a new trial game. The shared repository has no configured remote. Other games stay untouched.

Survival takes priority. The campaign is on hold. The field guide and design brief reflect the original metal setting, manual aim, automatic support, exploration, treasure and the decision to keep the demo free.

## House Lights · Roadie · 2026-12-29

The [Roadie pass](ROADIE.md) builds on 1274896 and the approved 02A. Updated the working field guide and tracked opening brief. The original 3 m suit has an 18-bone rig, 77,496 triangles and a standby performance for the title scene. The first-person version shares the armor, solves foot contacts on both slopes and follows the lift. Eyes are 2.74 m standing and 1.94 m crouched. The rear machinery was inferred from the concept. This is a cutscene-ready character with one performance. Story cutscenes are still open.

Q rushes in the movement direction. A forward hit staggers a Razor or crushes it into nearby cover. A lateral dodge exposes the face during recovery. The swing, hit location, knockback, floor contact, sparks, blood and sound share gameplay events. The original Jawbreaker timing stays intact. The dock has health and the gantry has ammunition. Updated the breaker, stage, foundry, lighting, pickups and music. The HUD uses the suit's skull, steel and lightning, original lettering and live cartridge counts.

[Checks](PLAYTEST.md) include GLB reimport, eight views, animated skull and cleaver contact, continuous movement on the exported rig, two full route replays per quality setting, death, retry, pause, weapon changes, virtual pointer capture, audio muting, six viewport sizes, archive preloading and Proving Ground. The smallest measured overhead clearance was 3.90 m against a 3.69 m jump. Running these checks does not prove physical mouse feel, comfort, long-session frame times or creative acceptance. Native pointer capture is deliberately untested. Keep the user's desktop undisturbed.

GameDevToolkit commits f199ad2 and 04990aa add visible-body contact checks, real browser input, moving weak points and instrument layout QA. Both passed local verification and starter export. Mirrored the specific checklists here while keeping the pinned base. The toolkit has no configured remote.

## House Lights concept review

The owner selected [01C and sheets 02–06](HOUSE-LIGHTS-ROUND-01.md). The rebuilt venue has a sheltered cargo lane with health, an elevated ammo route with a walkable descent, a wired breaker and lift, and a view back into the vanished audience. Keep the low shutter for over-cover shots. The raised walkway uses continuous slopes with shallow tread strips. The stage face is a textured relief and the brief audience is a transparent layer in the scene. The runtime art stays local in outputs and travels inside the browser package.

Shared incline and sightline checks verified in GameDevToolkit 233f92c. The first gantry geometry test exceeded the 35 mm trim tolerance. After correcting deck placement and tread height, 81 samples along the ramp and landing measured a maximum difference below 19 mm. The route and pursuit tests cover movement, alternate approaches and guards. Both browser scripts exercise standard inventory and skip the optional pass. Separate checks cover the pass and empty-ammo melee. Full low-resource playthroughs, user comfort, real hardware performance and creative acceptance remain open.

## House Lights level integrity

Baseline 2d4a4cf. Pressing diagonally into the rear bridge rail near (2.61, 29.6) could push the player across the rail to x = -5.4. Axis sweeps now preserve contact and clamp forward travel. Corrected cover rays, bridge support, mounted signs and fixtures, supply placement and the moving lift opening. The stage, trim, contact shadows, fallen actors and floor marks follow the descent. Boarding requires grounded feet within the platform.

The focused geometry and movement tests are in GameSheet/PLAYTEST.md. Both browser routes reached Track clear. Static views exclude actors, and the playthrough samples combat poses. Body parts spanning the moving platform edge still use the actor origin for support. Shared contact and moving-floor QA guidance verified in toolkit 7afebcd and mirrored in the local level integrity reference.

The working premise is a browser-based heavy metal shooter. [Design](DESIGN.md) records the adaptive score requirement and proposed first encounter. Prefer a workflow that lets Codex edit, launch, inspect, playtest and package the game with minimal manual editor work.

## Current task, constraints and next step

Background QA uses the dedicated Playwright headless shell with virtual pointer lock and muted audio. Both level routes, restart, resume and the showcase passed locally. The showcase now samples the jump at 270 ms of controlled time. Real mouse confinement requires separate interactive testing. Reusable testing guidance mirrored from local toolkit commit cc1e756. Restart level is available on pause, death and completion. It resets the encounter, impact effects and audio playback in place.

[House Lights](https://tomashusivarga.github.io/HeavyMetalFPS/) opens first. [Proving Ground](https://tomashusivarga.github.io/HeavyMetalFPS/Dakka-Showcase.html) is linked from the menu. The old level URL forwards the query and quality setting. The release archive maps the standalone level to index.html. The showcase build folder alone is insufficient for release.

Weapon and stage review against d3a8928 covered the cylinder, shroud, shotgun, hand materials, driver cones, suspension, bridge lighting, fossil shading, Pit Razor contrast and impact geometry. No combat tuning or layout changes. Reference frames live in outputs/qa/house-baseline-d3a8928. Shared visual review guidance bc6719a was verified in the starter and mirrored locally. Remaining art priorities include more natural finger joints, a sculpted shotgun grip, varied cloth folds on the stage banners and close-range hit reactions.

Opening sample in headless Chrome at 1280×720 on RTX 5070, 30 warmup frames and 120 sampled per run. Six-sided speaker trim measured 20.4 and 15.6 ms median, 34.4 and 26.2 ms p95. The dense trim measured 15.7 and 46.8 ms median in opposite launch orders. High variance prevents claiming a speedup. Inspect sustained combat separately.

Pit Razor's convex throat obscured the teeth and the skull pierced the left jaw plate. The cheek now clears the plate at nine sampled points. The forged model now has a recessed lining, jaw-bound tongue and a continuous lower gum. Blender checks tooth seating, clearance and cavity depth in tests/pit_bite.py. Shared character guidance bfdda0c was verified in GameDevToolkit and mirrored here. Publish House Lights and Proving Ground on GitHub Pages after each finished feature per owner instruction.

[Jawbreaker 02](HAND-CANNON.md) is the default in the local House Lights build. The shotgun is on 2. Reviewed the reimported Blender model, side render, hip fire, aim, recoil and reload in the browser. The first reload inherited drum rotation and sent the hand across the wrong side. Shared toolkit 8b3a880 documents the check, verified in the starter and mirrored locally. Art and handling await player feedback.

House Lights now uses a shadowed sunset, depth-based ambient occlusion, drifting embers and volumetric light through the haze. Compare the [old lift](../outputs/qa/house-before-light/trip280.jpg) with the [powered lift](../outputs/qa/house/trip280.jpg). Both routes, retry and pause passed in desktop Chrome with full and reduced effects. A short 1280×720 opening sample measured 7.0 ms median frame interval and 13.7 ms at the 95th percentile. Lower-end hardware and sustained combat performance remain unmeasured. Local toolkit commit 63d8548 adds the actor light budget check to both lighting guides. Starter verification passed.

The owner chose [01 and 03](HOUSE-LIGHTS-CONCEPTS.md). The local [House Lights build](../outputs/browser-demo/House-Lights.html) combines the jaw stage with the foundry bell. Both routes reached the finish in automated desktop Chrome play. Pursuit, death, replay and the nine root tests passed. Review the [approach](../outputs/qa/house/game.jpg) and [lift](../outputs/qa/house/bell.jpg) against the [original](../outputs/browser-demo/House-Lights-original.html). The set pieces are prototype geometry. Fresh player feedback is pending. The public showcase is unchanged.

Shared toolkit 3173707 adds the unobstructed panorama orientation check, verified in the starter and applied here without changing the pinned snapshot.

The owner favors a finite, story-driven FPS campaign. [Dead Air](DESIGN.md#campaign-pitch--dead-air) is a working pitch. Plot, locations and boss order are open. Check for narrative skills before expanding it. The current snapshot includes environmental storytelling in game-art-director, with no dedicated campaign-writing skill found.

Prove weapon feel on one monster with the shotgun and nailgun before expanding the roster. The effects and wall attachment described in the design are untested.

The duel uses Canvas 2D and TypeScript. Check live input, audio balance and enemy load before selecting a campaign engine.

Keep engine settings and automation scoped to this workspace. Do not inherit any earlier project's instructions, connections or production tasks from the conversation. Follow the local AGENTS.md.

## Evidence, results and remaining risks

House Lights is a separate offline Babylon.js level. It tests a finite seven-Razor encounter, two lanes around cover, a power shortcut, a guarded lift, a supply secret and replay. The double barrel uses a single spread-tolerant hit test, a timed reload and a butt strike. The gun and concert hall are prototype geometry. Death uses knockback and a driven fall. Music changes gain with active enemies using a short loop of the existing original score. No save, boss or campaign transition is included.

The pursuit sweep reproduced 16 failures near corners. The revised approach allows for different body radii and more space behind cases. The guard checks now pass. GameDevToolkit d3ccb84 and the local playtesting skill record the procedure. Browser captures are local under outputs/qa/house. The public model showcase remains separate. Next, check aim, pace and reload feel with an unassisted player.

Black Mass now breathes, stalks at 1.65 m/s and bounds at 7.6 m/s on its own curved demo path. The chain and shroud solver responds to speed, turns and landing phase. The browser test uses the exported skeleton at 30, 60 and 120 fps. Planted ankle drift stayed below 1 mm, the walk retained support and estimated blade tips stayed clear. Tip markers and circular player obstacles approximate the geometry. Review the gallop and braking from both sides before extending this to combat or terrain. The local animation skill and GameDevToolkit commit a2e4ec2 record the four-paw contact and clearance checks.

The HD showcase has procedural idle, walk and run on Pit Razor. The loop travels at 1.56 or 5.25 m/s. A separate export places the left knee closer to the mesh bend and redistributes the nearby skin weights. The 120 Hz solver held planted ankle drift below 1 mm during the tested sequence at 30, 60 and 120 Hz. The mane uses 48 spring groups. Another 26 groups cover the blindfold, loose panels, leg cuffs and other clothing. Fitted layers move less. These are guided deformations without full self-collision. The follow view isolates Pit Razor. Original Blender sources, model reviews and sprite duel remain separate.

Both HD models have 6144 px color and 4096 px normal and surface maps. The boss skull received extra UV space. From the low frontal test view, nearly black visible brow samples fell from 15 of 487 to zero. Both HD web GLBs passed validation and Blender reimport. Combined model size is about 71.3 MB. Desktop Chrome is the tested target. Toolkit 73d5305 and the local skill record the gait and clothing checks.

The [public build](https://tomashusivarga.github.io/HeavyMetalFPS/) passed the first-person Chrome test with both assets loaded. Deployment tag `showcase-e25c7c1`. The host's default favicon URL returned 404. See [procedural animation feasibility](PROCEDURAL.md) for the separate browser rig test. The published models remain in their standing poses.

[First-person showcase](../outputs/browser-demo/Dakka-Showcase.html) uses Babylon.js to display both web GLBs on one steel floor with a standing eye height of 1.7 m. The mouse locks on click. Sprint, jump and crouch are enabled. Simple circular collision boundaries approximate the standing creatures. Only chain and fabric motion runs. No combat, AI, level or save state. The original sprite duel remains separate. GitHub Pages uses a manually selected release build to keep large files out of source history.

[The Black Mass Unbound](../outputs/black-mass-runtime/Black-Mass.html) pairs the standing Crucible scene with the web GLB. See [main angles](../outputs/black-mass-runtime/Primary.jpg), [diagonals](../outputs/black-mass-runtime/Diagonal.jpg) and [wind test](../outputs/black-mass-runtime/Black-Mass-wind.mp4). The source has 971,408 triangles including curves. Both exports have 137,534 triangles, 20 bones and three meshes. The web file is 21,778,796 bytes and the PNG master is 28,080,624 bytes. Both passed glTF validation and Blender reimport. Eight rest poses had 98.70–99.12% silhouette intersection over union. The web model has brighter worn metal, less rim light and fewer raised fibers. Falling drops are omitted.

The viewer simulates 148 rigid links and 2,088 cloth points across ten panels. A repeatable gust gave 0.255 m link travel, 0.644 m cloth travel, zero pin drift and 1.47% peak spacing stretch. Single boss orbit with a physics step per frame in headless Chrome on RTX 5070 at 1200×900 gave median 9.7 ms and p95 11.9 ms over 180 frames after 60 warmup frames. The solver runs in JavaScript. A flank limit approximates body contact. Cloth and links can cross. Test animated anchors, armor and blade contact through the leap and roll before gameplay use. No attack, ragdoll or demo changes.

Shared animation checks in toolkit 7d9e688 were also applied locally. The shared mesh export code reproduced the Pit Razor master byte for byte and its eight browser mask checks passed.

[Compare the real-time Pit Razor](../outputs/pit-razor-runtime/Pit-Razor.html) in desktop Chrome. [Main views](../outputs/pit-razor-runtime/Primary.jpg) and [diagonals](../outputs/pit-razor-runtime/Diagonal.jpg) pair Cycles on the left with Babylon.js on the right. Source count including swept curves is 1,336,364 triangles. Both GLBs have 79,388 triangles, two meshes and a 17-bone hierarchy rooted at Hips. The crouched pose is the bind pose, scaled to 2.135 m including hair. Parent links follow the existing rig labels. The frozen source was left intact. No animation, ragdoll or demo integration.

Blender 5.2.5 reopened both models and checked weights and bounds. Khronos validation returned zero errors and warnings, with an informational 3072px non-power-of-two color atlas. Normal and occlusion/roughness/metal maps use 2048px. The web GLB uses 4:4:4 JPEG textures (17,071,540 bytes). The PNG variant is 25,123,688 bytes. Mean absolute RGB channel error on the character between the two runtime exports was 1.11 to 1.30 out of 255 by angle. Hair wisps, chipped metal, shadow softness and muscle sheen differ visibly from Cycles. Check close-ups and distant mip levels in game lighting before production.

Eight matched 1080px mask comparisons against Cycles gave 97.17 to 98.00 percent silhouette intersection over union, weakest at front-right. Single static model orbit in headless Chrome on RTX 5070 via ANGLE D3D11 with shadows and 1080 square canvas gave median 10.8 ms and p95 13.8 ms between animation frames over 180 samples after 60 warmup frames. No crowd, physics, mobile, game-level or deformation benchmark yet.

[Revised Pit Razor](../outputs/pit-razor-forged/pit-razor-model.blend) and matched [primary](../outputs/pit-razor-forged/four-views.jpg) and [diagonal](../outputs/pit-razor-forged/diagonals.jpg) views are for model review. From the charge file run scripts/forge_pit_razor.py with -- --save in background Blender, then scripts/review_pit_razor.py on the saved copy. Original keys preserved. No fall correction in this version. Expect floor intersections during the old fall, especially leather and cheek hardware. Animation changes are paused pending a technology decision.

The source has 1,472 visible character mesh objects and 705,692 evaluated mesh triangles at frame 1, excluding unconverted curves. Its 17 unparented bones need a separate single-root game skeleton. The headless Chrome physics proxy passed neutral and opposed impulse trials, bounded span and disposal. No rendered character, frame budget, pin or recovery has been validated.

The typed duel matched the original at 13 deterministic offline Chrome checkpoints for canvas pixels, HUD text and sound triggers. Eight simulation tests cover combat and recovery. The import test rejects cycles and simulation dependencies on the view. Automated cue checks do not measure perceived mix or physical mouse feel.

[Pit Razor charge](../outputs/pit-razor-rush/pit-razor-rush.mp4) is a continuous 156-frame motion study at 24 fps. The [Blender shot](../outputs/pit-razor-rush/pit-razor-charge.blend) has a 17-bone rig, timeline markers and packed project foley. He watches, loads up, runs, takes the blast at frame 100 and falls. The cleavers make contact at 119 and 123. Hair, leather and the blindfold use keyed motion in this shot. This is a camera-specific performance. It has no looping actions or demo integration.

Run `scripts/pit_razor_rush.py` from the material study in Blender with `-- --save --render` for fresh output and `python -B scripts/mix_pit_razor_rush.py --encode` to mux. Run `scripts/check_pit_razor_rush.py` on the saved shot. Reviewed the run and impact, tested seven foot plants and sampled evaluated mesh heights at every frame. This does not rule out self-intersections or subframe contact errors.

[Pit Razor material study](../outputs/pit-razor-materials/pit-razor-materials.blend) starts from the bloodied scene. Run `scripts/pit_razor_materials.py` in background Blender with that source and either `-- --save` for a new scene or `-- --clip` for the pinned blindfold test. The [comparison](../outputs/pit-razor-materials/comparison.png) uses frame 8. Reopened and checked meshes, shader links and profile. The [cloth test](../outputs/pit-razor-materials/cloth.mp4) isolates gravity with a stationary character. Waist leather is posed. Check the moving rig separately before sprite production. The existing boss and duel remain unchanged.

The [bloodied Pit Razor](../outputs/pit-razor-bloodied/pit-razor-bloodied.blend) revises the original study with directional muscle grain, torn membranes, stained teeth and blood on the cleavers. Run `scripts/pit_razor_bloodied.py` in Blender with the original study open in background mode and `-- --save --turn` for a fresh output. Reopened and validated the meshes. Reviewed the [concept comparison](../outputs/pit-razor-bloodied/comparison.png), [arm detail](../outputs/pit-razor-bloodied/muscle-detail.png) and [angles](../outputs/pit-razor-bloodied/angles.png). Surface curves follow the static pose and will need binding before animation. The rear remains less detailed. No demo changes.

Pit Razor has a separate [posed Blender study](../outputs/pit-razor-study/pit-razor-study.blend) built with `scripts/pit_razor_study.py --save --turn` in a fresh Blender 5.2.5 scene. Reopened the file and reviewed the [concept 06 comparison](../outputs/pit-razor-study/comparison.png) and [three other angles](../outputs/pit-razor-study/angles.png). The stance and blade placement track the concept closely. Muscle transitions, cloth wear and the less detailed back need review before rigging. The browser prototype still uses the original poses.

All three regular enemies are approved at concept level. Work one at a time. [Pit Razor](../outputs/browser-demo/Pit-Razor.html) is the first playable duel, built with plain Canvas and 21 front-facing Blender poses. This is a prototype for combat timing. The detailed look, directional views and final engine remain open. The Snare and Jawbreaker are deferred.

[Full run](../outputs/black-mass/motion/full-run.mp4) joins Counterroll frames 1–75 to Brace frames 76–183. The camera moves into the recovery angle over frames 53–75. Verified the combined rig against both Blender sources, inspected the joins, listened to the encoded mix and tested all nine viewer entries in headless Chrome. Both streams run 7.625 seconds at 24 fps and 48 kHz stereo. The fixed mix measures −11.9 LUFS and −2.1 dBTP. Review the flow in real time before gameplay integration.

[Brace](../outputs/black-mass/motion/brace.mp4) isolates the recovery from Counterroll in a [new Blender scene](../assets/bosses/black-mass-unbound/black-mass-brace.blend) with a [side view](../outputs/black-mass/motion/brace-side.mp4). Both silent clips run 108 frames at 24 fps. Checked the near scythe at frames 94–156 and far scythe at 119–151 for drift, tested the chest dip and stall, and checked distal arms against selected body meshes at each frame. The check excludes the shoulder roots and subframes. Headless Chrome passed all eight clips, pose controls and paused angle switching. Weight is keyframed and pending owner review. Keep audio and effects out of the study.

[Counterroll](../outputs/black-mass/motion/recoil.mp4) replaces the fixed scythe pull in a separate six-second take. It reuses the Maul Hunt charge, adds a failed kick, hip-led rotation and staggered foot plants, and pairs a new Sound instrumental with retimed effects. Fixed a talon crossing the forearm at frame 35 and an opening camera framing error. Checked the saved [Blender scene](../assets/bosses/black-mass-unbound/black-mass-counterroll.blend) at every frame for distal arm intersections with selected body meshes, blade framing and floor clearance. The test excludes the joined shoulder roots and does not measure between frames. Verified all six moves and pose controls in headless Chrome. Decoded and reviewed the final cut at 24 fps with 48 kHz stereo, −11.6 LUFS and −1.7 dBTP. Creative approval and engine playback remain open.

[Derailment + Rise](../outputs/black-mass/motion/derailment-rise.mp4) extends the roll with a two-hook recovery, strained pull, bellow and low fighting stance. The [Blender source](../assets/bosses/black-mass-unbound/black-mass-rise.blend) holds the evaluated tips at their contacts from frames 109 and 127 through 149. The raised hook briefly leaves the top of frame on the backswing. Verified the first 87 decoded frames and original PCM prefix, inspected the join, auditioned the extended score and effects, and checked all five moves and frame controls in headless Chrome. Both streams run 7.625 seconds. The mix measures −11.5 LUFS and −1.7 dBTP. Creative review and in-game playback remain open.

The [Derailment effects cut](../outputs/black-mass/motion/derailment-full.mp4) adds the creature roar, shotgun, ground collision, scraping blade and chains to the metal cue. Sound blocked the separate bone fracture effect. Auditioned the encoded stereo track, verified matching 3.625-second streams and confirmed an identical video stream hash. The fixed mix measures −11.5 LUFS integrated and −1.8 dBTP. In-game mixing remains untested.

[Derailment metal edit](../outputs/black-mass/motion/derailment-metal.mp4) pairs the unchanged animation with an original instrumental cue. The owner's Riff-Ascension reference informed the guitar tone, bass and double kicks. Verified the drop at frame 36 in the decoded stereo mix and matched the original video stream hash. This is a fixed preview. Live score transitions and gameplay sound effects remain open.

[Derailment](../assets/bosses/black-mass-unbound/black-mass-derailment.blend) branches from Maul in midair. [Review the monster alone](../assets/bosses/black-mass-unbound/bellbreaker.html?derailment) from frame 10 through 96 at 24 fps. No weapon or audio in this pass. The shoulder hit at 30 leads into the coffin catch at 36 and the halo scrape at 40. The body rolls past upside down and rocks back with the ribs exposed. Checked the saved take for ground clearance, slide, rotation and rest. This is a keyed reaction. The get-up, game collision and counter timing remain untested.

The [boss fight proposal](../assets/bosses/black-mass-unbound/fight.md) lists eight attacks and hit reactions by movement and target. The proposed counter runs from the final push through frame 33 of revised Maul. Other reactions and the impact mix remain design notes.

The [revised Maul pounce](../assets/bosses/black-mass-unbound/black-mass-maul-hunt.blend) uses the [lioness hunt and cat biomechanics references](../assets/bosses/black-mass-unbound/fight.md#maul). The original is on the left in the [half-speed comparison](../outputs/black-mass/motion/maul-compare.mp4). The hips gather and extend, the head reaches forward and the shoulders compress before the rear feet catch. Checked both saved versions. The revision clears the ground on frames 26–34 and rises 1.3 units over 11 forward. The lead blade strikes at 34. Front and rear contact start at 35 and 40. Delaying the toe rotation fixed a ground intersection on the far hind foot. Review timing and lower leg deformation before first-person integration.

The owner read Bellbreaker as a taunt and wants a fast, heavy predator. [Maul](../assets/bosses/black-mass-unbound/bellbreaker.html?maul) opens with a running rake and a forward pounce. The [saved take](../assets/bosses/black-mass-unbound/black-mass-maul.blend) runs 60 frames at 24 fps. Checked foot plants, airborne frames 26–38, forward displacement, blade clearance and framing in Blender. The first blade contacts at 38 and the forefoot at 39. The preview cuts back to the start. Review lower leg stretching at full extension and test the approach from player height before gameplay integration.

[Bellbreaker](../assets/bosses/black-mass-unbound/bellbreaker.html) is a six-second, 24 fps stationary attack study based on Crucible. The [fight notes](../assets/bosses/black-mass-unbound/fight.md) propose four moves using written Dark Souls boss guides. Only Bellbreaker is animated. The two hooks land on frames 67 and 71. Review the chest opening at 75–94. The [Blender check](../scripts/check_black_mass_bellbreaker.py) measures tip contact, planted toes, articulation and loop closure. A frozen head and jaw failed the articulation check as expected. The owner deferred the plastic surface finish. Free-falling beads are hidden during the strike. First-person visibility, strafe timing, hit volumes and sound are untested.

The [comparison viewer](../assets/bosses/black-mass-unbound/comparison.html) pairs Cold Steel, the [generated repaint](../assets/bosses/black-mass-unbound/repaint.md) and [Crucible](../assets/bosses/black-mass-unbound/black-mass-crucible.blend). The repaint shifts the jaw and blades slightly. The separate Blender study fuses the skull plates, carves sockets, stains the teeth and recesses the heat behind the ribs. Reopened both lighting scenes and inspected four static Cold Steel views. All three viewer pairs passed the browser check. Review the eye sockets and tooth spacing next. No rig or gameplay test yet.

The [lighting study](../assets/bosses/black-mass-unbound/black-mass-lighting.blend) corrects a nearly white floor shader and compares Cold Steel and Furnace with matched front and three-quarter views. Both scenes survived reopening and share the same 536 non-light objects. Awaiting owner choice. No in-game lighting test yet.

The [talon study](../assets/bosses/black-mass-unbound/black-mass-talons.blend) replaces the round feet with four scaled, vulture-inspired feet. All 16 toe soles contact the floor and all hooks clear it in the static pose. Walking and turning checks await rigging.

The [muscle study](../assets/bosses/black-mass-unbound/black-mass-fibers.blend) adds directional grain, varied wetness and a separate collection of raised fibers. Checked four views and matched shoulder close-ups. The 354 existing meshes retain their vertex positions and topology. The 18 drops still loop. Motion of the added fibers awaits rigging.

The [battle damage study](../assets/bosses/black-mass-unbound/black-mass-scarred.blend) adds persistent wounds and weapon strikes. Checked four Cycles views and the existing 18 animated drops. Only one blade, its rim and one coffin changed among the original meshes. The added details still need rig attachment.

The [blood and texture study](../assets/bosses/black-mass-unbound/black-mass-blood.blend) adds material-specific wear and animated blood in a separate collection. The 72-frame loop uses 18 staggered drops at 24 fps. Each strand stays anchored during stretching and each bead reaches the floor. The boss itself remains unrigged. Test moving attachments and sprite readability after rigging.

The [revised scythe study](../assets/bosses/black-mass-unbound/black-mass-axilla.blend) mounts both arms under the shoulders beside the ribs. Blender mesh intersection checks found the arms clear of the forelegs and coffins in the resting pose. Both blade tips retain their previous coordinates. Reviewed four Cycles views. The roots overlap the torso and ribs at the attachment. Check deformation there when rigging.

[The Black Mass Unbound](../assets/bosses/black-mass-unbound/README.md) is tagged BOSSFIGHT. The front concept is approved. Side and rear are inferred modeling references pending review.

Built and reopened the static Blender study. Checked mesh validation, foot height and four Cycles views. Review the skull, claw shapes and scythe clearance before sculpting and rigging. No motion or in-game sprite test yet. The working roster target is six regular enemy types plus bosses.

Windows task `AI Game Lab - disposable files` runs daily at 03:00 local time under the signed-in user. The first run returned 0. Only `outputs/disposable` and `.runtime/disposable` are eligible. See AGENTS.md for retention and active job markers. This is a soft limit on disposable files only. Disable the task before relocating this checkout.

All 13 starter utility tests passed. For an engine trial, use [the playtest record](PLAYTEST.md) to check movement, one interaction, inventory feedback, save and reload, repeatable inputs, screenshots and a standalone build. Record manual interventions and verify the exported game independently. Check portability before relying on engine-specific features.

## Shared toolkit contributions and adopted revisions

Adopted GameDevToolkit `ae29249` for sound effects, audio mixing and first-person camera work. The three guides and practical references match the shared files, with automatic selection in this workspace. Verified metadata, links and starter export. The base pin is unchanged. No shared contribution is pending. Listening, camera comfort and gameplay are outside this skill update.

Selectively adopted GameDevToolkit `ce54d68` for automatic first-person weapon animation guidance. The guide and its pose and timing references match the shared files. The base pin is unchanged and no shared contribution is pending. Verified skill metadata, local routing and the fresh starter export. Apply the [weapon feel playtest](PLAYTEST.md#weapon-feel) to shotgun retargeting and nailgun bursts, including a moving reload and a switch across the ammo transfer. The skill adds guidance only. Weapon animation and player approval remain pending.

Selectively adopted GameDevToolkit `bb628c1` for FPS level design, combat encounters, environment art, skyboxes and vistas, lighting and atmosphere, and FPS playtesting. Full shooter maps use all six automatically. Narrow revisions use the relevant guides. The files match the shared source and the base snapshot stays pinned. No shared contribution is pending.

Verified the starter export, local routing and implicit invocation settings, skill metadata and the existing duel checks. For the first playable map, time both approaches at actual movement speed, try clearing fights from the doorway and test the return without narration. Campaign play remains unverified.

Adopted real-time source comparison checks from 2e05676. The asset converter and browser review tools are local.

Adopted the whole-character review section from 92edda4 and game-ragdoll with its automatic routing from aeaed82. The engine experiment stays local to this game.

Selectively adopted a272e62 (five engineering skills and coding instructions) and a9622c2 (portable asset test) on the original toolkit snapshot. The duel check command and its limits are local. A fresh Codex routing probe chose all five skills for a reload change. Nested shell provisioning blocked a separate file-read probe.

GameDevToolkit local commit `6101f5e` includes the shared Blender surface helper, graph checks and review guidance. This study uses the matching `scripts/blender_surfaces.py`. The fitted cloth and muscle coordinates are local to the character. Verified the four graphs in Blender 5.2.5 and ran toolkit verification before and after the commit. The project snapshot pin remains unchanged.

Toolkit 7894260 shares the disposable folder convention, script and regression checks. Scheduling is local to this game.

Shared directional sprite guidance and visual checks in toolkit commit 15c52ba. The working design records the Blender-first requirement. The eight-view trial and browser measurements are pending.

Created from GameDevToolkit b44b8a2 with 22 local skills. See TOOLKIT_REVISION for the exact snapshot. Contribute reusable improvements to the shared source per AGENTS.md and keep adoption in other games separate.

### Mouse look spikes

An injected 1337 × 720 mouse event spoiled the first shot on the previous build. House Lights and Proving Ground now ignore individual reports exceeding 45 degrees while retaining normal sensitivity. A very large coalesced flick can be dropped. Native device cause unconfirmed. Both windowless level routes passed in normal and lite builds with the spike check and scripted multi-event turns. The stage lift still turns the view deliberately. Camera QA lesson mirrored from GameDevToolkit 8ac3d33.

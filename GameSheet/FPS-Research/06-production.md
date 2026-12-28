# 06 · Engineering and production for a browser FPS

**Success condition.** A first-time player can load a release build, learn to move, finish a fight, die, retry and continue without an input surprise, lost progress or a steadily worsening frame rate. Treat the browser as a target with its own constraints. The same design tests transfer to a native game, but its storage, input and rendering APIs will differ.

## Choose a stack by its hardest scene

Before committing a campaign to an engine, put the same short encounter on the weakest intended device. Include a moving player, a nearby articulated enemy, several distant threats, a translucent effect, a moving light, UI, sound, a checkpoint and a return trip. Compare engineering effort, visual result and timings at equal resolution. A model viewer says little about a combat load. A tiny duel cannot establish how a whole level streams. Prefer keeping an existing viable stack when another one only wins an isolated benchmark.

Define actual target hardware, display resolution, acceptable load time, frame-rate goal, input devices, supported browsers and an offline policy. When these are unknown, label the test configuration as a reference machine. Do not silently turn its results into minimum specifications.

## Keep the rules observable

Give simulation ownership of movement, damage, ammunition, enemy decisions, progression and transitions. Give presentation ownership of interpolation, sound, particles and visible poses. A useful trace contains a monotonic tick, action ID, source, target, acceptance, resource deltas and cause. Test a miss, rejected command and retry before assuming a successful hit proves the path.

[Glenn Fiedler's timestep analysis](https://gafferongames.com/post/fix_your_timestep/) explains why large time steps and unbounded catch-up both cause trouble. [MDN documents that animation callbacks typically follow the display and may pause when a tab is hidden](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame). A practical design is a bounded simulation step with presentation interpolation, a deliberate overload policy and an explicit pause on focus loss. A short hitch and a return from a hidden tab deserve different policies.

- Replay the same timed inputs at different presentation rates and under one injected hitch. Compare shot counts, inventory, actual positions within a declared tolerance, state transitions and damage. Do not assume unrelated physics engines produce bit-identical results.
- Test the interval between samples. A projectile moving 90 world units per second travels 1.5 units per 60 Hz tick. A thin barrier can sit entirely between its two legal endpoints. Use an appropriate sweep or continuous collision method. Resolve earliest contact, filtering and any remaining motion deliberately.
- Capture the first bad substep before a positional correction or rescue hides it. Keep the route before the fault, the exact build and a replay seed when randomness matters. A successful finish never excuses an unexplained escape.

### Input and audio lifecycle

[Pointer Lock](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API) supplies relative movement for continuous look. Handle successful capture, denial, release and reacquisition separately. Test pressing Escape while firing, releasing a key off-tab and returning with the pointer unlocked. Prevent the click used to resume from spending ammunition unless that is the declared behavior. Clear held state reliably. A synthetic pointer test cannot prove actual mouse confinement or hand feel.

[Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) describe starting or resuming audio from user interaction. Exercise a fresh browser session, blocked start, muted start, suspended context and repeated resume. Keep a single owner of audio transitions. Destroy or stop obsolete emitters when returning to the menu. A repeated level start must not double the mix.

## Spend the frame where it helps the player

At 60 frames per second the display interval is approximately 16.67 ms. At 120 it is 8.33 ms. These are arithmetic examples. Pick the actual target first. CPU and GPU work can overlap. Adding every subsystem's reported duration can double count work. Compare frame intervals, simulation time, GPU time when available, input response and missed frames across the same route. Report median, 95th and 99th percentiles, the worst visible hitch and the capture duration. A smooth average can hide the first explosion freezing.

| Suspected cost | Controlled comparison | Preserve while reducing cost |
| --- | --- | --- |
| AI and physics | Same crowd with decision updates separately instrumented and decorative bodies asleep | Attack timing, collision and pursuit through gates |
| Draw calls and shadows | Compare grouped static meshes, fewer shadow casters and the same camera path | Moving threats and contact at feet |
| Transparent particles and fog | Reduce internal resolution, then disable one effect at a time | Damage direction, projectile position and scene depth |
| Compilation or loading | Compare cold first use with a warmed repeat | First meaningful input and feedback |
| Long fights | Repeat a fixed fight and restart several times. Track live resources after settling. | Bounded emitters, debris, listeners, timers and assets |

[MDN's WebGL performance guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) discusses budgeting graphics memory, reducing unnecessary work and avoiding synchronization stalls. As a scale example, one 2048-square RGBA8 surface occupies 16 MiB for the base level, about 21.3 MiB including a full mip chain. Six such cube faces approach 128 MiB before additional copies. A small compressed download can still expand dramatically in memory. Compare the actual resident format and device capabilities.

### Content pipeline

Maintain editable sources, runtime exports and generated previews separately. Record units, handedness, forward axis, pivots, collision layers, material conventions, skin weights and import settings. Validate one representative asset after reimport. A good editor pose cannot certify the reduced model. Preserve animation names, event timing and attachment points through compression.

For sprites, measure frame count times direction count times frame area and account for atlas padding and transparent waste. For skinned models, measure animated silhouettes, draw calls, bones, skinning, shadows and physics in a crowd. Compare close turns, stairs and damage transitions at the same camera size. Use a hybrid only when the transition is hard to notice and the maintenance cost is justified.

## Save, recover and ship

[Browser storage can be quota-limited or evicted](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). Version the save format. Preserve the last known good checkpoint until a replacement is valid. Store durable state such as map version, objective flags, player inventory and consumed pickups. Rebuild transient effects according to explicit rules. Decide whether enemies reset, persist or resume. Never promise durable recovery before testing storage failure.

Restore into the correct room and floor with the actual doors and lifts in their saved states. Check for obstruction and a legal continuation. Test an earlier save version, interrupted writes, missing optional data, two restarts, exhausted storage and a failed restore. Make failure visible without silently overwriting the player's progress.

Test the exported package from a clean environment. Check entry links, asset paths, version mismatches, compressed delivery, missing files, cold start, graphics context loss and expected offline behavior. Record the exact revision and package identifier. Preserve a known working release and a rollback path. Changes to live saves, publication and deployment require their own authorization.

## Scale production by evidence

1. **Mechanics room.** Demonstrate aim, movement, damage, a readable enemy, reload and retry. Reject weapon variants that differ only by a number.
2. **Representative encounter.** Add competing threats, alternate routes, pickups and a quiet aftermath. Verify the risky route and the defensive route with real inputs.
3. **Vertical slice.** Finish one short route at intended art, animation, audio and interaction quality. Measure creation time, performance, memory and repeatability. Establish a cost per room before sizing the campaign.
4. **Campaign production.** Maintain a ledger of encounter ideas, reused modules, new assets and progression states. Re-test every instance affected by a shared change. Remove a redundant fight before diluting the entire campaign.
5. **Release candidate.** Freeze new mechanics, run the journey from fresh start to ending and replay on representative hardware. Record unresolved defects by player consequence. Ship only after explicit release approval.

# Game workspace

Work from the root of this game's own Git repository. Read profiles/game.yaml, GameSheet/DESIGN.md and GameSheet/PROGRESS.md first. A blank field means undecided. Current owner instructions and this game's approved direction govern the work. Never import another game's briefs, approvals, schedule, partner roles, contacts or pending tasks.

## Parallel production in this project

The owner authorizes the lead to use as many fresh native GPT-6.3 Astra Medium agents as useful for independent game work. This game overrides the general eight-worker guideline and the earlier test-only read restriction. There is no fixed project headcount. Fifty or more are allowed when the work and machine can support them. Judge success by integrated, tested work.

An implementation assignment grants its worker permission to read and edit the named files, add relevant tests within its scope and run the applicable checks. No extra sign-off is needed for routine work in that assignment. Give each area one writer. Use isolated worktrees when they help. Keep review-only requests read-only. The lead owns shared integration, repository backups and the single live release. Workers report changes, evidence and unresolved issues to the lead.

Check available memory, CPU, GPU and disk pressure before scaling up. Add independent assignments in batches while the computer remains responsive. Refill finished slots when useful. Reduce concurrency under pressure and keep one owner per shared browser, renderer, GPU job, Blender scene or live service. Respect other active workloads, user stop instructions and configured permissions.

## FPS Design Field Guide

Before every task in this project, including follow-ups, check the [FPS Design Field Guide](outputs/FPS-Design-Field-Guide.md) alongside the project files above. Read the opening decision sheet and the sections relevant to the task before planning, generating concepts, editing or testing. Use the applicable chapter 07 checks when evaluating work. The guide contains research and proposals. Current owner decisions and approved designs take priority.

The combined guide lives in an ignored output folder. If it is missing, read the same guide in [GameSheet/FPS-Research](GameSheet/FPS-Research/), starting with 00-start.md and following the numbered chapters.

## Shared improvements

Whenever the owner adds or improves a skill, tool, technique, workflow or recurring fix, check D:\GameDevToolkit for the shared source. In the same task, update that source and its relevant checks with the reusable part, even when a local skill also needs an update. Follow the toolkit's AGENTS.md, test the change and commit it separately. Keep game content, creative choices, private data, paths and bindings local. If access or verification fails, record the pending contribution and report it. Never propagate updates into another game automatically.

Use the local snapshot recorded in TOOLKIT_REVISION for production. Review incoming improvements separately with the owner and test them here before adoption. Keep project-specific overrides in this guide or the profile. Record the shared commit, any local adaptations and unresolved contributions in GameSheet/PROGRESS.md.

## Isolation

Put reproducible render passes, temporary exports and cache payloads in outputs/disposable or .runtime/disposable. Give each job its own folder and create a .keep file there before starting. Remove the marker only after the job has closed and all valuable results are saved elsewhere. Never put sources, references, saves, releases or unique work in either bin. Review storage after large jobs and flag unexpected growth outside the bins. Run python -B scripts/clean_disposable.py to preview cleanup. With --apply it removes files older than seven days and the oldest files over one day old if eligible storage exceeds 10 GiB. Scheduling is per project.

Verify the current Git root, branch, remote and working changes before writing. Each target must resolve inside this game except for the explicit shared toolkit contribution above. Keep caches in .runtime and captures and generated files under outputs. Do not copy service settings, global defaults, secrets, engine caches, saves or source assets from other games. No engine connection is preconfigured.

Before launching or controlling any runtime, verify the project directory, save path, process and active scene or browser tab belong here. Check the Blender file and export destination independently. Use a project-specific endpoint and a separate local knowledge index if configured. If a tool points elsewhere or its target is unknown, stop that operation. Never use a default connection to another game. Build and save identifiers must be unique before the first run.

## Automatic coding skills

For every programming task, including ordinary follow-ups, bug fixes, code generation, scripts and refactors, automatically open the local SKILL.md files below without waiting for skill names. Apply them proportionately to the change. Skip this route for purely creative or content-only edits.

- Start with [game-development](.agents/skills/game-development/SKILL.md) and [game-architecture](.agents/skills/game-architecture/SKILL.md) to identify ownership and boundaries.
- Use [game-code-quality](.agents/skills/game-code-quality/SKILL.md) and [game-testing](.agents/skills/game-testing/SKILL.md) before editing and while implementing.
- Use [game-build-pipeline](.agents/skills/game-build-pipeline/SKILL.md) for verification and [game-code-review](.agents/skills/game-code-review/SKILL.md) on the final diff. Run the project's documented verification command when applicable. State checks skipped and why.
- For review-only requests use game-code-review and the relevant specialist guides. Preserve read-only scope.

For the Pit Razor duel run `npm run check` from the game root. See GameSheet/PLAYTEST.md for the real asset and source-only checks. Keep release builds separate from fixtures.

## Automatic level and environment skills

Infer the job from the current game and previous turn, including short follow-ups. Open the matching local guides automatically before work. For a full FPS level ("build the next map"), use all six, with layout and encounters leading. Prove the blockout before dressing it. For narrow requests use only relevant specialists. Keep reviews read-only and proposals unbuilt unless implementation was requested.

- [FPS level designer](.agents/skills/game-fps-level-designer/SKILL.md) owns shooter routes, geometry, progression and secrets. Pair with [combat encounter designer](.agents/skills/game-combat-encounter-designer/SKILL.md) for combat spaces, including "make this arena more interesting". Use encounters alone for placement within fixed geometry. For behavior and campaign economy use the specialists below.
- Use [environment artist](.agents/skills/game-environment-artist/SKILL.md) for architecture, props and scenery, [skybox and vistas](.agents/skills/game-skybox-and-vistas/SKILL.md) for skies and distant scenery, and [lighting and atmosphere](.agents/skills/game-lighting-and-atmosphere/SKILL.md) for light, fog and visibility. These also apply outside shooters.
- Use [FPS playtester](.agents/skills/game-fps-playtester/SKILL.md) for shooter level reviews and to verify affected routes and fights after changes. For plans, specify the test without claiming a playthrough.

## Automatic first-person animation

Open [FPS weapon animation](.agents/skills/game-fps-weapon-animation/SKILL.md) automatically for player-view hands, gun handling, shooting feel, recoil, aiming, locomotion sway, equip, swaps, reloads and interruptions. Infer follow-ups such as "give it more punch" from the active weapon. Use it alongside game-animation for rigs and blends, game-sound for timed cues and FPS playtesting for in-game verification. Skip pure damage or ammo arithmetic, enemy-only animation and unrelated map work.

## Background testing

Use tests/background-page.mjs for every browser playtest and one-off game capture, including live checks. Use backgroundPage and openGame before any game input. Run one muted, windowless test at a time. Never use desktop input, focus a window, or run native mouse capture during background work. If the shell is missing, use npm run setup:browser. Do not fall back to normal Chrome. Only perform native pointer lock or fullscreen checks during an explicitly approved interactive session.

## Automatic sound and FPS camera skills

Open the matching guides automatically, including follow-ups like "make it punchier" when the active task identifies the cue or view. Keep advice and skill maintenance separate from game changes.

- Use [sound effects](.agents/skills/game-sound-effects/SKILL.md) for individual sounds and spatial behavior. Use [audio mixing](.agents/skills/game-audio-mixing/SKILL.md) for competing sounds, routing, dynamics and output levels. Pair them when an effect loses its identity in context. Keep game-sound for adaptive score and event integration.
- Use [FPS camera](.agents/skills/game-fps-camera/SKILL.md) for first-person look, framing, motion, shake and comfort. Pair with FPS weapon animation when sights or recoil affect the view, and FPS playtesting for in-game verification.

## Automatic FPS specialists

For FPS work infer the active problem from the request and previous turn. Open the relevant local guides automatically, including short follow-ups. Combine specialists when the problem crosses boundaries. Preserve advice, review or skills-only scope. For a plan describe evidence needed without claiming gameplay results.

- Use [movement](.agents/skills/game-fps-movement/SKILL.md) for body control and collisions, [weapon design](.agents/skills/game-weapon-designer/SKILL.md) for gun rules and damage, and [progression](.agents/skills/game-progression-balance/SKILL.md) for resource and power curves across fights.
- Use [monster design](.agents/skills/game-monster-designer/SKILL.md) for enemy roles and tells, [enemy AI](.agents/skills/game-enemy-ai/SKILL.md) for decisions and pursuit, and [boss design](.agents/skills/game-boss-designer/SKILL.md) for phases and victory. Pair with encounter design for placement.
- Use [combat impact](.agents/skills/game-combat-impact/SKILL.md) for hit consequences, [VFX](.agents/skills/game-vfx-artist/SKILL.md) for visible effects and [combat audio](.agents/skills/game-combat-audio/SKILL.md) for timed and directional cues. For ambiguous feedback such as “the hit feels weak”, isolate damage, motion, audio and target response before tuning.
- Use [FPS HUD](.agents/skills/game-fps-hud/SKILL.md) for combat information, [accessibility](.agents/skills/game-fps-accessibility/SKILL.md) for control, sensory and comfort barriers, and [narrative direction](.agents/skills/game-narrative-director/SKILL.md) for story, onboarding through play and campaign payoffs.
- For broad FPS work start with the player decision and end with applicable checks from [FPS playtesting](.agents/skills/game-fps-playtester/SKILL.md). Keep specialist work proportional. A narrow edit does not require the entire set.

## Production

Batch browser game releases into substantial, tested, player-visible milestones. The owner authorizes publishing those milestones to this project's GitHub Pages. Keep routine local verification and source backups separate from website releases. Always update the existing game at https://tomashusivarga.github.io/HeavyMetalFPS/ in place. Integrate new levels, assets and previews through the game and its own menu. Never create an additional website, page or alternate link for new work. Rebuild and test the game and legacy showcase, publish the reviewed package, then verify the new work from the canonical game address. Preserve old bookmarks for compatibility. This standing approval is specific to this game's browser build.

Open the relevant local .agents/skills entry before work. Use game-development for stack selection and programming. Prefer text sources, reviewed commands, automated checks and a real playthrough. Use GameSheet/PLAYTEST.md to reproduce the first interaction. Use astra-write-brief for scope, astra-plan-then-goal for acceptance, astra-build-world for environments and game-art-director for creative work. Use [game-ragdoll](.agents/skills/game-ragdoll/SKILL.md) for skeletal physics, knockdowns and physical hit reactions. Apply blender-character-workflow, game-visual-review, game-animation, game-interface, game-sound, game-performance and game-social-edit as applicable. Read local references as needed. Verify examples against the actual engine and approved brief.

For new visual directions show numbered concepts and wait for owner selection. For revisions use a current gameplay reference. Use hosted GPT image generation for concepts and save outputs here. Include the following in image prompts.

> Remove the AI-generated look from this image so it looks natural — for a photographic image, like it was taken with an iPhone 12 camera.

Inspect real subject references and approved art before modeling. Verify rights before reusing assets. Prove one representative example before repetition. Preserve existing behavior and metadata. Start and finish QA with the whole player journey. Compare matched views in muted play, inspect motion and relevant fallbacks and record limitations. Distinguish technical checks from creative acceptance.

Keep scope, decisions, evidence and next steps in GameSheet. Reproduce nontrivial bugs with a failing test where practical. Run affected tests, review the diff and commit only task-owned files. Preserve other work. Keep publishing and paid actions subject to explicit approval.

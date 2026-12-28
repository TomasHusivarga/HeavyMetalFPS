---
name: game-development
description: Choose a game stack, build and test gameplay from code, reproduce a bug or set up repeatable playtests.
---

# Game development

## Choose a stack

Start with the actual game loop, target devices, 2D or 3D needs, distribution and team experience. Prefer editable text scenes, source-controlled data, a scriptable build, fast local restarts and a way to capture real gameplay. Compare the smallest working route through the hardest mechanic before committing to an expensive integration. Keep the engine undecided until the premise exists.

For desktop 2D or 3D, evaluate Godot with typed GDScript and text scenes. Check the installed version and [command line](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html). Use an explicit project path. For a 2D browser game consider TypeScript with Phaser and an automated browser playthrough. Weigh packaging, physics, accessibility, input, editor and team needs. Record the choice and working commands in profiles/game.yaml. Never execute strings from a profile without reviewing the target and effects.

## Build a playable change

1. Define one visible outcome, the starting state, input sequence and a failure that would look plausible. Preserve the existing working path and saved data.
2. Keep rules and tunable data easy to inspect. Use a small test around the mechanic where practical. Inject a seed or controlled clock only where repeatability needs it. Integrate with real input and scene events early.
3. Run the focused check and then the real launch path. Use a disposable save and a fixed starting scenario. Verify the outcome, one invalid transition, restart and repeat. Check for duplicate listeners, persistent state and frame-rate dependence.
4. Capture the playable view before input, during the change and after recovery. Inspect the sequence at normal speed and nearby frames. Compare state assertions with visible feedback. Headless checks cannot establish layout, responsiveness, motion or sound quality.
5. Record the runtime version, commands actually run, scenario, input, expected and observed result, logs and remaining gaps. Update shared methods when a lesson applies across games.

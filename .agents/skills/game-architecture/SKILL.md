---
name: game-architecture
description: Design or change game code, refactor a feature, plan a subsystem or review dependencies and ownership. Skip content-only edits.
---

# Game Architecture

Trace one player action through input, state changes, effects and rendering before moving code. Identify the owner of time, mutable state, entities and resource lifetimes. Record the current observable behavior and any persistent or network contract.

Keep simulation independent of browser, device and engine presentation APIs where the stack permits. Pass actions and elapsed time in. Return state or expose a read-only view plus one-shot cues. Let the composition root connect adapters. Avoid cycles, global mutable state and hidden subscriptions. Prefer plain functions and composition. Introduce a new layer only for a real boundary or independent variation. Keep tuning values in one typed location when shared by simulation and presentation.

For structural moves, migrate one behavior at a time behind an existing interface. Check dependency direction with the compiler or import graph and prove the check rejects a forbidden edge. Preserve timing, input order and projected coordinates. Record consequential choices, alternatives, tradeoffs and reversal conditions in the project's design notes. Keep a prototype small.

See [Game Programming Patterns on components](https://gameprogrammingpatterns.com/component.html) and [time stepping](https://gafferongames.com/post/fix_your_timestep/).

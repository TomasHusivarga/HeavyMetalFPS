---
name: game-testing
description: Test or change game behavior, fix bugs, refactor code or verify regression safety, including ordinary feature requests.
---

# Game Testing

First characterize what must remain true using public operations. For a bug, reproduce the unwanted result before fixing it. For a refactor, save the baseline outside tracked source. Control time, inputs and randomness independently. Bound every simulation loop. Assert visible outcomes and important intermediate transitions, including rejection, timing boundaries, restart and isolation of a second session.

Exercise the real input path and packaged build with a repeatable scenario. Compare different update cadences at equal game time within justified tolerances. Test missing optional media, pause and recovery, and old saves when relevant. Compare pre/post observations with the same renderer, seed and clock. Do not test by slicing source or exposing a production-only debug API.

Run the smallest failing test first, then affected suites and a real playthrough. Retain regression cases. Report environment, evidence and untested behavior. Separate engine fixtures from shipping assets and subjective acceptance. See [Playwright testing practices](https://playwright.dev/docs/best-practices).

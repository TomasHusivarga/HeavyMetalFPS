---
name: game-code-review
description: Review game code or a diff and self-review coding tasks before handoff. For read-only reviews report findings without editing.
---

# Game Code Review

Read the focused diff, its callers and affected tests. Walk a successful action, an invalid action and restart. Check state ownership, dependency direction, input reentry, listener cleanup, failure handling, save compatibility and per-frame work. Check whether a test would still catch the old failure and whether release packaging includes unintended assets or secrets.

Prioritize reproducible regressions and data loss. For each finding identify the location, trigger, player consequence and smallest useful remedy. Separate measured risks from hypotheses. Fix in-scope findings on implementation tasks and rerun checks. During a review lead with findings or explicitly report none, then name residual test gaps. Record accepted technical debt with impact and a concrete revisit trigger. Avoid speculative future systems and style-only churn. See [Google's review guidance](https://google.github.io/eng-practices/review/reviewer/looking-for.html).

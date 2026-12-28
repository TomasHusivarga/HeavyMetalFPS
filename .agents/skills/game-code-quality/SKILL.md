---
name: game-code-quality
description: Write or modify gameplay, scripts, tools, adapters or tests, including small bug fixes and refactors. Skip art-only requests.
---

# Game Code Quality

Inspect the existing style, language, toolchain and callers. Preserve unrelated work. Prefer the narrowest typed interface and descriptive domain terms. Express legal states explicitly. Validate external data where it enters the system. Keep an existing save or public interface compatible unless migrating deliberately.

Separate decisions from side effects. Keep units visible and keep one owner for each rule. Remove duplication that represents the same decision. Do not combine independent behavior because it looks similar. Review complex branches, mutation, cleanup and repeated allocation in hot paths. Extract cohesive functions before introducing reusable frameworks.

Use the project's formatter, linter and type checker. Prefer [strict TypeScript](https://www.typescriptlang.org/tsconfig/strict.html) for new browser code. Check touched paths without mass reformatting unrelated files. Review [complexity](https://eslint.org/docs/latest/rules/complexity) as a signal and choose enforceable limits against project evidence. Fix the underlying issue before suppressing diagnostics.

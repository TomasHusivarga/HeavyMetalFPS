---
name: game-build-pipeline
description: Build, package or verify game code, including dependency changes, CI, browser bundles and release smoke tests. Skip unrelated publishing.
---

# Game Build Pipeline

Inspect project commands, runtime versions and package ownership before execution. Use locked dependencies and a clean install in an isolated checkout. For npm use [npm ci](https://docs.npmjs.com/cli/commands/npm-ci/). Review new transitive dependencies, scripts and audit results. Separate runtime and development tools. Never rely on a workstation-global bundler.

Provide one local verification command mirrored in CI. Include formatting, lint, type and boundary checks, tests, build and launch smoke tests where supported. Fail on missing required assets before replacing a good package. Keep irreplaceable inputs outside cleanup bins. Validate archive entries, offline requests and size against a measured baseline. Test actual target performance with game-performance when the hot path changes.

Use least privilege and immutable action revisions in [GitHub Actions](https://docs.github.com/en/actions/reference/security/secure-use). Avoid secrets in untrusted builds. When CI lacks licensed or generated media, exercise deterministic fixtures in isolation and separately verify the real local package. Never publish from a verification job. Distinguish local checks from hosted status.

## Keep evidence out of player builds

Publish from an explicit runtime manifest. Keep private reference collections, source archives, QA captures and authoring masters outside it. Check the packed files and network requests for unlisted payloads. Validate embedded bytes against each approved export before replacing them with content-versioned asset paths. Test cold load, a revisited asset, a failed optional request, old bookmarks and the owner's actual entry point after a release. Respect the owner's chosen publication destination.

Exercise the release workflow's actual unpack commands on a local fixture. Include representative runtime media and deliberately excluded QA or authoring files. Parse the workflow, check the shell script and assert the resulting file set. Keep upload and deployment out of the fixture. Source backup and live release can have different cadences.

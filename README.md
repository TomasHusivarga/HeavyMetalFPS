# New game workspace

Open this folder as its own Codex project. Start by describing the game idea. Record the agreed direction in [Design](GameSheet/DESIGN.md), technical choices in [the profile](profiles/game.yaml) and current work in [Progress](GameSheet/PROGRESS.md).

The starter includes local skills, a [repeatable playtest](GameSheet/PLAYTEST.md), audio and image checks. Run python -B -m unittest discover -s tests/asset_pipeline from this root. An engine project, remote, live tool connections and game content are intentionally unconfigured.

For another game run python -B D:\GameDevToolkit\new_game.py MyGame with an unused name. Each new game receives the latest committed shared methods and an independent Git history.

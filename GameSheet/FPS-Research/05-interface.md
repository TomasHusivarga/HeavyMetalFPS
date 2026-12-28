# 05 · Interface, readability and accessibility

This chapter applies to a fast, single-player first-person shooter targeting desktop browsers with keyboard and mouse. The campaign direction favors readable combat, quiet spaces and finite encounters. The opening story reveal should work without a timed interaction. Keep the HUD spare enough to leave the stage and enemies visible while making danger and the next useful action unmistakable.

Sections marked **Guidelines** summarize established references. **Project proposals** are design choices to evaluate in this FPS. Xbox Accessibility Guidelines are game-specific best practices. Game Accessibility Guidelines are a practical developer reference. WCAG is a web-content standard, so apply its text and flashing criteria to browser menus and overlays, not as a complete test of real-time combat. [Xbox Accessibility Guidelines](https://learn.microsoft.com/en-us/gaming/accessibility/guidelines), [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/), and [WCAG 2.2](https://www.w3.org/TR/WCAG22/) are useful starting points.

## HUD and combat feedback

**Guidelines.** Important information should not depend on color or a single sensory channel. Pair color with a shape, icon, pattern or label, and represent gameplay-critical audio cues visually as well. Text must remain legible against changing backgrounds. WCAG gives browser UI a useful baseline of 4.5 to 1 contrast for standard text and 3 to 1 for large text, and supports resizing to 200 percent without loss of content or function. [Xbox text display guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101), [Xbox contrast guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102), [Xbox cue guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103), and [WCAG text contrast](https://www.w3.org/TR/WCAG22/#contrast-minimum) and [text resizing](https://www.w3.org/TR/WCAG22/#resize-text).

**Project proposal.** Keep persistent HUD content to health, selected-weapon ammunition and a compact current objective. Put temporary confirmations such as a weapon pickup in one reserved area, hold them long enough to read, and let players reopen the objective. Make HUD size, scale and contrast adjustable. Keep the crosshair distinct from enemy outlines and pickup markers. Never let a prompt cover an enemy attack animation.

Give distinct signals for three combat questions. A hit on the player needs to show that damage happened and where it came from. A successful shot must differ from a miss. A kill must confirm that the threat has ended. For example, an incoming strike from the left could produce a left-edge wedge with an impact icon and a short directional sound. A close shotgun hit could use a brief impact shape on the enemy and a different sound from a steel miss. A kill could use a compact skull mark or a clear enemy-state change. Do not make a red screen wash the sole damage cue, or rely on sound that disappears when audio is muted.

Enemies should read through silhouette, motion and attack timing before the player needs fine surface detail. A hooked chain winding back should remain distinguishable from the body in smoke. If enemy types use colored outlines, give each type a different icon or border pattern too. Pickups need a recognizable silhouette and short label when targeted. If interaction is required, show the current binding and item name together, such as a key glyph followed by “Take shells.”

**Checks.** Review 1280 by 720 and 1920 by 1080 captures with normal and enlarged text over bright, busy backgrounds. Mute audio and confirm the player notices damage, a pickup, a hit and a kill. Hide the HUD and check whether attacks remain readable from animation and world-space cues. Repeat in grayscale and color-vision simulations. Record missed cues.

## Menus and maps

**Guidelines.** Menus need a clear reading order, visible focus, and consistent confirm and back actions. Keyboard navigation must reach actions needed to start, play and exit. A map should not be the only way to find an important objective. [Xbox menu navigation guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112) and [Xbox objective clarity guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109).

**Project proposal.** Keep the pause menu to a stable set such as Resume, Objectives, Map, Settings and Restart. Show focus with an outline or shape change as well as color. Back should return focus to the control that opened a sub-menu. A map should show the player, current goal, explored routes and locked or completed routes with labels or symbols as well as color. Offer a matching short objective list. For House Lights, label the loading dock and lighting gantry as the two routes to restore power, then identify the lift switch as the next action.

**Checks.** Use keyboard only to change a setting, pause play and return to the same selection. Navigate the route map without color, then use the objective list with the map closed. Confirm focus stays visible over overlays.

## Tutorials and controls

**Guidelines.** Tutorials should let players practice each mechanic, be available again later and use current control mappings. A static key list is a reference, not a tutorial. Players should be able to remap controls, and critical instructions should not depend on recalling a long sequence. [Xbox tutorial and objective guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/109), [Xbox control remapping guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107), and [Game Accessibility Guidelines on controls and tutorials](https://gameaccessibilityguidelines.com/full-list/).

**Project proposal.** Teach one action at a time in a low-pressure space. Let players fire, move, reload and interact before combining actions in a fight. Put a short instruction beside the relevant object, accept its current binding, and allow retry or dismissal. Keep a Controls and Basics reference in pause. Build prompts from action names so remapping reload updates the HUD and tutorial. Support toggle and hold alternatives for sustained presses. Expose mouse sensitivity and separate horizontal and vertical settings. If controller support is added, include stick sensitivity and individual axis inversion.

**Checks.** Start fresh and try each action without a manual. Remap fire, reload and interact, then replay the tutorial and inspect every prompt. Test keyboard-only access. Ask a new player what each prompt means and watch whether they can perform it without coaching.

## Accessibility and comfort settings

**Guidelines.** Accessibility choices should persist and apply to menus and gameplay. Consider text size, contrast, captions, control remapping, sensitivity and alternate forms of critical cues. Game Accessibility Guidelines recommend adjustable control speed and sensitivity, in-game accessibility details and player feedback. AbleGamers APX reviews barriers to receiving information, giving input and meeting game challenges. [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/) and [AbleGamers Accessible Player Experiences](https://ablegamers.org/our-programs/accessibility-unlocked/apx/).

**Project proposal.** Group settings under plain labels such as Display, Controls, Audio and Challenge. Let players preview text and crosshair changes in the menu. Caption speech and meaningful sound cues, including speaker and direction when those details matter. Allow independent control of dialogue, effects and music. If the soundtrack masks enemy warnings, provide an option to lower music during danger. Save choices between sessions and provide a clear reset for each group.

Offer a tested field-of-view range, adjustable mouse sensitivity, and separate controls for camera shake, weapon movement, head bob and motion blur. Do not assume one FOV or camera motion level suits everyone. Let players disable automatic camera movement. Keep defaults usable without strong blur or repeated involuntary jolts. [Xbox visual distractions and motion guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117).

**Checks.** Change options while paused and confirm immediate effects and persistence after reopening. Increase text to its largest scale. Disable sound, captions, shake and blur individually and together. Confirm settings do not hide the crosshair or blur combat cues.

## Photosensitivity

**Guidelines.** Xbox guidance says to avoid visual experiences that may cause seizures or migraine episodes. It describes luminance, red-flash and spatial-pattern failure conditions, including flashes above roughly three per second and flashes covering roughly a fifth of the screen. It also notes that lower-intensity flashing can be problematic if prolonged. WCAG has a three-flashes-or-below-threshold criterion for web content, but passing a numeric screen does not by itself establish that a game is safe for every player. [Xbox photosensitivity guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118) and [WCAG three-flashes criterion](https://www.w3.org/TR/WCAG22/#three-flashes-or-below-threshold).

**Project proposal.** Avoid full-screen white or saturated-red damage flashes, rapid high-contrast patterns and long repeated flashes. Prefer a brief localized cue, static tint or shape change. Add options to reduce flashes and camera shake. Run photosensitivity analysis over muzzle flashes, lightning, death effects, pause transitions and the most visually intense encounter.

## Difficulty and assists

**Guidelines.** Difficulty comes from the interaction between a player and the barriers a game presents. Xbox recommends a range of choices and consultation with user-research partners and the gaming and disability community. Game Accessibility Guidelines recommend wide difficulty choices and optional assists such as auto-aim. [Xbox difficulty options](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/108) and [Game Accessibility Guidelines on difficulty and assists](https://gameaccessibilityguidelines.com/full-list/).

**Project proposal.** Describe presets by the experience they offer, not by judging the player. Keep the campaign and story intact across presets. Consider separate optional assists for aim slowdown or wider aim forgiveness, reduced incoming damage, slower enemy windups, more ammunition, extra checkpoints and longer interaction windows. Let players change them in single-player without restarting. Keep combat feedback clear when an assist changes enemy timing or damage.

**Checks.** Ask players what challenge they expect from each preset before choosing. Verify each preset changes the intended values and preserves progression. Toggle assists during a test campaign and confirm save data, objectives and combat state remain valid.

## Localization and text handling

**Guidelines.** Internationalization is more than translating visible strings. W3C recommends separating localizable text, supporting Unicode and considering right-to-left direction across the whole layout. Xbox text guidance includes gameplay prompts as well as menu labels. [W3C internationalization guidance](https://www.w3.org/International/i18n-drafts/nav/about) and [Xbox text display guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101).

**Project proposal.** Store UI text separately from code and do not build game logic around English strings. Keep text and action glyphs separate so translated prompts can expand without swallowing key bindings. Use flexible containers, allow wrapping and avoid baking words into icons or map art. Plan for right-to-left layout and mixed-direction strings. Preserve UTF-8 characters and choose a font that includes the scripts the game will ship with.

**Checks.** Run pseudo-localized, expanded strings. Review the longest translated menu labels, pickup names, objectives and tutorial prompts. Inspect an Arabic or Hebrew layout if those locales are in scope. Check a remapped key inside a longer prompt and confirm text scaling still fits. Do not call localization-ready based on English-only screenshots.

## Player studies and acceptance checks

Automated checks can find clipping, color-only signaling and broken focus. They cannot establish whether a player notices an attack, understands a prompt or stays comfortable through an encounter. Include players with varied access needs in playtests and invite feedback directly. Game Accessibility Guidelines recommend involving impaired players in testing, and AbleGamers APX is based on reported player barriers. [Game Accessibility Guidelines on playtesting](https://gameaccessibilityguidelines.com/why-and-how/) and [soliciting accessibility feedback](https://gameaccessibilityguidelines.com/solicit-accessibility-feedback/).

Give participants the same short tasks. Start a game, use a pickup, identify a directional attack, open the map, change a setting, remap a control and return to play. Ask what they expect, observe without coaching and record pauses, misreads, misses and recovery. Ask about fatigue after a sustained fight. Report individual barriers without claiming a small sample represents every player.

Before a feature is accepted, verify the opening journey from title screen to combat and back to pause. Check keyboard navigation, enlarged text, muted play, color-independent combat cues, control remapping, comfort options and the longest supported strings. Record technical pass or fail separately from player feedback and remaining design questions.

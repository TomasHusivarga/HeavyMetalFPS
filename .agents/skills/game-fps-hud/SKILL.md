---
name: game-fps-hud
description: Design or review shooter crosshairs, hit markers, damage direction, ammo, weapon selection, pickups, objectives and automap in combat. Skip general menu layout.
---

# FPS HUD

Start with what the player must know while tracking a target. List the decisions made at a glance, between attacks and during a deliberate pause. Keep immediate state stable, transient events brief and detailed planning in an appropriate view. Inspect current layout, safe areas, input ownership and [interface conventions](../game-interface/SKILL.md).

## Verify meaning against gameplay

- Check reticle, zoom and shot path at close cover and at range. If spread is shown, tie it to the actual firing model. Distinguish hit, armor damage, kill and blocked input. Avoid a kill marker from predicted damage.
- For directional danger, define whether the cue represents the attacker or impact and whether it follows the source during a turn. Test a rear strike during a fast reversal, multiple hits and an environmental hazard.
- Trace loaded and reserve counts through insertion, latch, cancellation, swap and empty fire. Keep availability and readiness distinct. Confirm pickup feedback reflects the amount accepted at capacity.
- Show a route objective without hiding the destination. On an automap distinguish elevation, unexplored connections and locked returns. Check orientation after a lift and focus after closing the map.

Test a busy fight with the brightest flash, longest translation, enlarged text, narrow and wide aspect ratios and reduced motion. Ask what hit the player, what is ready and where to go. Repeat with sound muted and color cues removed. Compare [accessibility](../game-fps-accessibility/SKILL.md) findings with the HUD hidden to isolate occlusion.

## Check a finished combat display

Carry one recognizable feature from the character or world into the display. Keep the digits, counters and progress fills separate from the artwork so the underlying game can drive them. Use a different silhouette for a hit and a kill. Check both on a light and dark background.

Load the packaged typeface before measuring actual text bounds. Test the narrowest window, low height, target resolution and ultrawide. Compare neighboring labels, gauges and icons for overlap. Check the center of the sight against the actual aim point. Run empty, partially loaded, full, bonus capacity, cooldown, weapon swap, objective change and restart states. Count the visible rounds against inventory. Recheck with the weapon raised and the body visible. Passing layout tests cannot establish legibility during play.

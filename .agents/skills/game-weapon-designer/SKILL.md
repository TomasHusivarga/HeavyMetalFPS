---
name: game-weapon-designer
description: Design FPS gun mechanics, damage, spread, projectile travel, hit detection, fire cadence, reload rules, switching and arsenal roles. Skip purely visual gun animation.
---

# Weapon Designer

Give each weapon a reason to be selected and a situation where another choice wins. Compare roles by range, exposure time, precision, crowd control, interruption and cost. Preserve established exceptions and identify unmeasured tuning proposals.

## Trace a shot

Document press or hold, buffering, acceptance, cost, shot interval, spread, projectile or instant hit, damage, stagger, recovery, switch and reload rules. Test rejected input and a miss. A hit on a close obstacle must respect the intended line from the weapon even when the reticle sees past cover. For fast projectiles check swept contact between updates. For blast, penetration or ricochet define occlusion, falloff, repeat-hit policy and termination.

Estimate useful damage by range from landed pellets, armor and weak points. Check distributions as well as mean output. A 120-health target needing six 20-damage hits at independent 80% accuracy takes 7.5 attempts on average. Eight rounds still fail about one attempt in five. Retest with real aim and partial magazines.

Four hits at 0.5 s intervals take 1.5 s from first shot. If the second gap is replaced by a 1.2 s reload, the total is 2.2 s. Distinguish replacement from additional recovery. Plot actual exposure against enemy commitments.

## Prove the rules

Interrupt just before, at and after ammo transfer and readiness. Verify reserve, loaded, spent, collected and deliberately discarded rounds. Retry after switching and holding fire. Test fastest legal follow-up, permanent stagger and a burst crossing a frame hitch. Compare [animation](../game-fps-weapon-animation/SKILL.md) and [impact](../game-combat-impact/SKILL.md) with damage unchanged before buffing an unclear hit.

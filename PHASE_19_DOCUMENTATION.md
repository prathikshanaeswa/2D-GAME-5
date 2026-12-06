# Phase 19: Advanced Enemy AI and Environmental Interaction

## Objective

Improve the existing enemy AI so it can respond to solid geometry, closed
doors, hazards, and moving platforms without replacing the existing enemy,
player-combat, or boss systems.

## Features implemented

- Enemies now use static level surfaces together with current moving-platform
  and closed-door surfaces for movement and line-of-sight checks.
- Swept movement checks prevent enemies from crossing thin solid obstacles
  between updates. Ground enemies reverse at blocked paths and unsupported
  platform edges rather than repeatedly pushing forward or walking off.
- Enemies standing on moving platforms or elevators are carried with their
  supporting surface. Patrol movement stays within the support surface and
  configured patrol/world bounds.
- Patrol and chase movement avoid active and warning hazards when practical.
  Armed falling hazards are treated as potential drop zones.
- Player detection and enemy attacks require a clear line of sight. Player
  melee attacks also cannot damage enemies through solid geometry.
- Pursuit abandons a blocked route temporarily, then retries or reacquires
  when the player moves. No complex pathfinding or enemy-stat rebalance was
  introduced.
- Existing attack cooldowns, heavy-enemy telegraphing, enemy damage/death,
  player damage routing, and boss-specific behavior remain in their existing
  systems.

## Enemy types and boss compatibility

Walker, Fast, Heavy, and Flyer configurations remain in
`src/entities/enemyConfig.js` and retain their prior health, speed, detection,
and attack tuning. Browser checks exercised patrol and chase movement for all
four types, as well as Heavy wind-up timing.

The Grain Warden remains in the separate boss system. No boss implementation
or Level 10 data was changed; the Level 10 encounter was configured and its
introduction was advanced to the idle phase during browser validation.

## Files inspected

- `PHASE_12_DOCUMENTATION.md`
- `PHASE_13_DOCUMENTATION.md`
- `PHASE_18_DOCUMENTATION.md`
- `src/core/game.js`
- `src/core/levelData.js`
- `src/entities/enemies.js`
- `src/entities/enemyConfig.js`
- `src/entities/player.js`
- `src/entities/hazards.js`
- `src/entities/movingPlatforms.js`
- `src/entities/interactiveEnvironment.js`
- `src/entities/boss.js`
- `src/environment/world.js`

## Files created and modified

**Created**

- `PHASE_19_DOCUMENTATION.md`

**Modified**

- `src/entities/enemies.js` — environmental collision context, platform
  support/carrying, hazard avoidance, blocked-route recovery, and line-of-sight
  checks.
- `src/core/game.js` — supplies moving-platform surfaces, closed-door
  surfaces, and current hazard states to the enemy system.

## Testing performed

Browser runtime checks were run against the local game and its ES modules:

- Loaded and simulated all 10 level configurations for 300 update frames each,
  using each level's actual moving platforms, doors, and hazard state. Enemy
  positions remained within their world and patrol bounds.
- Verified health, movement tuning, patrol, and chase for Walker, Fast, Heavy,
  and Flyer enemies.
- Verified wall and closed-door blocking, no enemy attacks through an
  obstruction, and no player melee damage through a wall.
- Verified avoidance of active, warning, and armed falling hazards.
- Verified horizontal moving-platform and vertical elevator carrying.
- Verified one player swing damages only once, lethal damage triggers one
  death event, dead enemies stop colliding and are removed, attack cooldowns
  prevent repeated attacks, and Heavy attacks wait for their telegraph.
- Configured the Level 10 boss and advanced its introduction to idle.
- Started the game in the browser; it rendered its canvas with no page or
  console errors.
- `git diff --check` passed.

No package manifest or automated test runner was present, and Node.js and
Python were unavailable in the environment. Validation was performed in the
browser. A complete manual playthrough of the 10-level campaign was not
performed.

## Known limitations

- Ground enemies do not jump or solve routes requiring vertical platforming.
  They patrol their supported surface and give up a blocked chase temporarily.
- Hazard awareness affects enemy movement only; it does not add a separate
  hazard-damage system for enemies.
- The campaign was not played through manually from start to finish.

## Git commit details

- Feature: `68bb1fb3aa3713b2031c97ca916b02907ffe6cbd`
  (`feat: improve enemy AI and environmental awareness`)
- Documentation: `8c51fdd78c47add17e404c42945578c718425a30`
  (`docs: add phase 19 implementation and testing documentation`), recorded
  by the follow-up documentation hash-recording commit.

# Phase 17: Power-Ups and Player Abilities

## Objective

Add reusable, temporary player abilities and collectible power-ups to the existing ten-level campaign without replacing the player health, score, collision, audio, or progression systems.

## Features Implemented

- Added five data-driven pickups: Speed Boost, Jump Boost, Shield, Health Restore, and Score Multiplier.
- Added one-time collection, floating pickup visuals, a collection burst, and a canvas HUD for active ability names, durations, shield status, score multiplier, and pickup notifications.
- Added independent ability timers. Recollecting an active ability refreshes its timer up to the configured duration; effects do not stack.
- Added reversible speed and jump modifiers to the existing player. Expiration, restart, and level changes restore the base movement values.
- Added capped health restoration to the existing three-point player health system. A health pickup remains available while health is full.
- Added a six-second shield that blocks incoming damage while active. It uses the game's shared damage route and respects existing player invulnerability frames.
- Applied the score multiplier to coin, gem, and bonus collectible points only. Boss reward points remain unchanged.
- Added power-up activation and shield-block cues through the existing audio manager.
- Added placements throughout the campaign. The pickup configurator validates world bounds and rejects placements inside platforms, hazard areas, or enemy patrol envelopes.

## Configuration and Behavior

Configuration is centralized in `src/entities/powerUpConfig.js`:

| Power-Up | Effect | Duration |
| --- | --- | --- |
| Speed Boost | 1.4× movement speed | 8 seconds |
| Jump Boost | 1.35× jump strength | 8 seconds |
| Shield | Blocks damage while active | 6 seconds |
| Health Restore | Restores 1 health, up to 3 | Instant |
| Score Multiplier | 2× collectible points | 10 seconds |

Pickups are defined per level in `src/core/levelData.js`. Levels 1–5 introduce one type at a time; later levels reuse abilities and provide some levels with multiple pickups. Pickups reset on level restart. Temporary abilities do not persist across level changes or reloads.

## Files Created and Modified

Created:

- `src/core/abilityManager.js`
- `src/entities/powerUpConfig.js`
- `src/entities/powerUps.js`
- `PHASE_17_DOCUMENTATION.md`

Modified:

- `src/core/audioManager.js`
- `src/core/game.js`
- `src/core/levelData.js`
- `src/core/score.js`
- `src/entities/collectibles.js`
- `src/entities/player.js`
- `src/ui/screens.js`
- `index.html`
- `README.md`

## Testing Performed

- Browser module assertions covered all five pickup types, collection and duplicate prevention, full-health pickup handling, health cap, simultaneous abilities, same-type refresh behavior, speed/jump restoration, score multiplier behavior, shield expiration, and level reset cleanup.
- Configured all ten levels with the existing player, collectible, enemy, hazard, and boss systems. Confirmed Level 10 still configures The Grain Warden.
- Exercised shield interception against existing enemy and hazard collision results, including the player's existing invulnerability frames.
- Verified collectible points are multiplied while fixed boss reward points are not.
- Started Level 1 in the browser, collected the Speed Boost, and confirmed the active ability and notification text appeared in the HUD.
- Browser page and console error checks reported no errors after the final reload.
- `git diff --check` passed before the feature commit.
- No complete campaign playthrough was performed.

The repository has no package manifest or automated test runner; behavioral checks were run as browser-side module assertions.

## Known Limitations

- Power-ups and temporary abilities are intentionally not saved to localStorage.
- Health Restore is not collected while health is full; the pickup remains in the level until health is lost.
- Score Multiplier affects collectible points only, not boss rewards or other direct score awards.
- A complete ten-level campaign playthrough was not performed.

## Git Commit Hashes

- Feature: `57f00ccd2daf1a9244814212c0dde5961d2c7d90`
- Documentation: to be recorded after this documentation commit.

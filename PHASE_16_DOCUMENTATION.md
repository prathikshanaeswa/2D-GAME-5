# Phase 16: Environmental Hazards & Trap System

## Features implemented

- Added a reusable, data-driven hazard system with validated IDs, bounds, patrol settings, warning/active timings, and level-reset behavior.
- Implemented five hazard behaviors:
  - **Static:** always-active, visible spike obstacles.
  - **Moving:** horizontal obstacles that patrol configured bounds.
  - **Falling:** obstacles that trigger when the player passes below, warn before dropping, land on solid world platforms, show an impact effect, then reset after a cooldown.
  - **Floor:** spike strips that cycle through warning, active, and cooldown states.
  - **Timed:** environmental vents that cycle through warning, active, and cooldown states.
- Added blinking countdown indicators, distinct active/inactive visuals, and warning/activation cues through the existing audio manager.
- Routed hazard contacts through the existing `damagePlayer` and `player.takeDamage` path. Per-hazard contact latches prevent repeat damage while a player remains in the same continuous collision; leaving and re-entering creates a new contact. Existing invulnerability behavior remains authoritative.
- Hazards update, render in world coordinates with the existing camera transform, and reset when a level is configured or restarted.
- Hazards are damage areas, not additional physics solids, so they do not block platform movement or level goals.

## Level integration

Hazards are defined on each existing level without changing its platforms, collectibles, goals, or boss placement. Configurations remain at least 200 world units horizontally from the player spawn.

| Level | Hazard configuration |
|---|---|
| 1 | Static spikes |
| 2 | Timed vent |
| 3 | Moving obstacle |
| 4 | Temporary floor spikes |
| 5 | Triggered falling obstacle |
| 6 | Moving obstacle and timed vent |
| 7 | Static spikes and temporary floor spikes |
| 8 | Falling obstacle and timed vent |
| 9 | Moving obstacle and timed vent |
| 10 | Timed vent before the boss arena |

Level 10's boss definition, encounter trigger, and attack system remain unchanged. The hazard simulation pauses along with gameplay during the boss introduction and reward states.

## Files created and modified

Created:

- `src/entities/hazards.js` — reusable hazard validation, state machines, collision contacts, reset logic, and canvas rendering.
- `PHASE_16_DOCUMENTATION.md` — this implementation and test record.

Modified:

- `src/core/game.js` — creates and updates the hazard system, draws hazards, routes new contacts through existing damage handling, and resets hazards with level state.
- `src/core/levelData.js` — adds 14 uniquely identified, level-specific hazards across the 10 existing levels.
- `src/core/audioManager.js` — adds warning and activation cues to the existing sound-effect manager.
- `index.html` — updates the visible phase label.
- `README.md` — summarizes the new gameplay and links to this document.

## Testing performed and results

The project has no package manifest or automated test runner. Validation used browser automation and direct browser-module assertions against the local game; no complete campaign playthrough is claimed.

- Configured hazards on all 10 levels; all 14 hazard IDs were unique, all five types were present, and every configuration rendered to a canvas without throwing.
- Configured the existing enemy system across all 10 levels and the existing boss system alongside hazards, including Level 10: passed.
- Exercised static collision, one-contact latching, leaving/re-entering, and player health/invulnerability through the existing player damage method: passed.
- Verified moving hazards stay within their patrol bounds.
- Verified timed and floor hazards display warnings, activate, collide, and deactivate; warning and activation callbacks fired.
- Verified falling hazards warn, descend, land on ground or a solid platform, show impact state, cool down, and return to their start position.
- Rendered warning indicators and confirmed their countdown labels are drawn.
- Exercised warning and activation sounds through the existing audio manager using a mocked Web Audio context: both effects dispatched.
- Rechecked existing enemy attacks, player combat and enemy death, collectible scoring, camera clamping, version-1 save migration, sequential unlocking, and final campaign completion: passed.
- Started the live game, moved through the Level 1 static hazard, confirmed the player took damage and gameplay continued, then checked for browser page/console errors: none observed.
- Resized the live game to a 390-pixel viewport; the canvas retained its 16:9 aspect ratio and gameplay remained visible.
- Ran `git diff --check` before commit preparation; it is rerun during final verification.

## Known limitations

- Hazards apply damage and visual feedback but do not physically push or block the player beyond the existing damage knockback.
- Hazard art and sounds are procedural and use the existing canvas and audio systems; no external assets were added.
- A complete manual playthrough of all ten levels was not performed. Hazard behavior, level configurations, progression, boss compatibility, and the live Level 1 encounter were tested separately in the browser.

## Git commits

- Feature — `feat(phase-16): add environmental hazards and trap system`: `0436907941b217cd18843c65613b3b34d172e4f0`.
- Documentation — `docs(phase-16): add implementation and testing documentation`: `6797971c7e24f703d3743e72c480af0d7bffe731`.

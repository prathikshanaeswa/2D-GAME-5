# Phase 18: Advanced Level Design and Interactive Environment

## Features implemented

- Added a reusable moving-platform system with validated IDs, dimensions, world bounds, speeds, and endpoints.
- Added horizontal and vertical travel with predictable endpoint handling, collision surfaces, and player carry while grounded.
- Added interactive switches, linked locked doors, call-operated elevators, and automatic checkpoints.
- Added an E-key interaction prompt, visual states for platforms and environment objects, and audio feedback using the existing audio manager.
- Added an optional Game Over action to restart at the active checkpoint. A checkpoint restart restores player health and resets the current level's enemies, hazards, collectibles, power-ups, switches, and elevators without changing campaign progression or saved progress.
- Kept moving platforms and interactive objects in world coordinates so they share the existing camera transform.

## Level integration

- Level 2: Ridge switch and linked gate.
- Level 3: Horizontal moving platform.
- Level 5: Crystal checkpoint.
- Level 6: Two-stop vertical elevator.
- Level 8: Horizontal moving platform.
- Levels 1, 4, 7, 9, and 10 retain their existing layouts and configuration. Level 10's boss data and behavior are unchanged.

## Files created

- `src/entities/movingPlatforms.js` — moving-platform and elevator motion, reset, rendering, and collision surfaces.
- `src/entities/interactiveEnvironment.js` — switch, door, checkpoint, interaction prompt, and environment rendering logic.

## Files modified

- `src/core/game.js` — initializes and updates the systems, draws them in the camera-transformed world, handles E-key interaction, and wires checkpoint restart.
- `src/core/levelData.js` — adds level-specific platform and interactive-object configuration.
- `src/entities/player.js` — resolves collisions against runtime surfaces, carries grounded players, and supports checkpoint respawn.
- `src/ui/screens.js` — documents E-key interaction and adds the conditional checkpoint restart action.
- `src/core/audioManager.js` — adds switch, door, elevator, and checkpoint effects.

## Testing performed

Browser-based Playwright checks were run against the local game:

- Configured all 10 level definitions and rendered each level's scene and new environment objects; verified moving surfaces stayed within world bounds.
- Verified horizontal and vertical endpoint travel, player landing and carry, elevator activation, elevator travel with a rider, and lower-stop ground clearance.
- Verified the switch prompt, initially locked door, switch-controlled opening, collision while locked, and reset to a locked state.
- Verified checkpoint activation, player respawn position and health restoration, and the Game Over checkpoint button callback.
- Started the game in the browser and observed no JavaScript page errors or console errors.
- Ran `git diff --check` successfully before committing.

The repository does not provide a dedicated automated test runner. A complete campaign playthrough was not performed.

## Known limitations

- Checkpoints are runtime-only and do not persist across reloads; the existing campaign save format remains unchanged.
- New interactive objects are integrated in selected levels only. All other levels retain their previous layouts.
- Level 10 was configuration- and rendering-checked, but the boss encounter was not played through as part of this phase.

## Git commits

- Feature: `745d5eda6cd8b4c3ea82c2a63f049c829219201a` — `feat: add moving platforms and interactive environment system`
- Documentation: `53727e0b23fe12051720b1f5f89d3470d9b51c56` — `docs: add phase 18 implementation and testing documentation`

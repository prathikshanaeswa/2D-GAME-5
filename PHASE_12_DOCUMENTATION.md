# Phase 12: Enemy AI and Behaviour System

## Features implemented

- Walking and flying enemies retain their level-defined patrol paths.
- Enemies detect the player within a configurable radius (240 world units by default), pursue them, and return to patrol after losing the target.
- Enemies attack within 54 units by default, with a 1.15-second attack cooldown.
- Press **J** or **X** to perform a short directional player attack. Enemies have two health points by default, show hit feedback and a health bar when injured, and play a brief defeat animation before removal.
- Enemy movement stays within the level world and configured patrol bounds, and horizontal movement respects solid platform collision.
- Enemy body/player overlap continues to use axis-aligned bounds. Player health, knockback, invulnerability, and game-over behavior remain in the existing player/game systems.
- Enemy positions remain in world coordinates; the existing camera transform renders them in the scrolled viewport.
- Added attack, hit, and defeat sound effects, and updated the visible control hints.

## Enemy AI

Each enemy moves through `patrol`, `chase`, `attack`, and `dead` behaviours. Detection and attack ranges and cooldowns can be overridden on an enemy's level-data entry; existing level definitions use the defaults. Walkers pursue horizontally, while flyers also adjust their height toward the player within a bounded band around their patrol altitude. Attacks are delivered through the existing player damage/invulnerability path. Player strikes use a short forward hitbox and each attack can damage an enemy only once. Dead enemies stop colliding immediately and are removed after the defeat animation.

## Files changed

- `src/entities/enemies.js` — reusable enemy movement, detection, attacks, damage, collision, animation, and removal.
- `src/entities/player.js` — J/X attack input, cooldown, attack animation, and reset behavior.
- `src/core/game.js` — updates enemies with player state and routes enemy attacks through player damage handling.
- `src/core/audioManager.js` — attack, enemy-hit, and enemy-defeat effects.
- `src/ui/screens.js` — correct movement, jump, and attack instructions.
- `index.html` — Phase 12 footer label.
- `README.md` — current enemy feature summary and Phase 12 documentation link.
- `PHASE_12_DOCUMENTATION.md` — implementation and validation notes.

## Testing results

Browser checks on the local game verified:

- Patrol movement with the player outside detection range.
- Player detection, chase movement, and close-range enemy attacks.
- Player attacks damage enemies, lethal damage triggers the dead state, dead enemies stop colliding, and defeated enemies are removed.
- Enemy attacks reduce player health through the existing damage path, and repeated hits are blocked during player invulnerability.
- Enemies remain within configured patrol/world bounds across all 10 levels; solid platforms stop horizontal enemy movement.
- Existing camera scrolling/clamping and player damage, invulnerability, and health reset behavior.
- The game starts and enters the playable screen without browser console or page errors.

The browser/runtime checks passed. A complete manual playthrough of all ten levels was not performed.

## Git commit details

- Primary commit message: `feat(phase-12): implement enemy AI and behaviour system`
- Primary commit hash: recorded after the Phase 12 implementation commit.

# Phase 21 – Save System & Player Progress Persistence

## Features implemented

- Preserved the existing progress and audio `localStorage` keys.
- Migrated progress to schema version 3, retaining valid version 1 and 2 progression, best scores, and reward records.
- Persisted campaign score, coins, and gems at campaign level-completion checkpoints and restored them when continuing.
- Validated level unlock/completion consistency, score values, reward records, campaign totals, and audio preferences.
- Preserved rejected progress data in a verified `.invalid-backup` key and blocked writes when preservation was unsafe.
- Added accessible, non-blocking notices for successful progress saves and progress/settings load or save failures.
- Kept audio settings in their existing version 1 format and made storage failures visible without interrupting play.

## Initial inspection

The project already used `silo-heliostat.progress.v1` for version 2 progress and `silo-heliostat.audio.v1` for version 1 audio settings. Progress already included unlocked/completed levels, best scores, campaign completion, and one-time rewards. Settings already persisted when changed. The implementation extends these systems rather than adding a second persistence layer.

## Files created and modified

Created:

- `PHASE_21_DOCUMENTATION.md`

Modified:

- `src/core/progressManager.js`
- `src/core/audioManager.js`
- `src/core/game.js`
- `css/ui.css`

## Save-data structure and migration

Progress remains under `silo-heliostat.progress.v1`. Current version 3 stores:

- `highestUnlockedLevel`, `completedLevelIds`, and `campaignCompleted`
- `bestScores` and `earnedRewards`
- `campaignScore`, `campaignCoins`, and `campaignGems`

Version 1 and 2 saves are validated and migrated in place. Existing progression, best scores, and rewards are retained; campaign totals default to zero because older formats did not store them. Version 1 saves without a reward ledger migrate with an empty ledger. A malformed or inconsistent save is not silently replaced: its original serialized value is copied to `silo-heliostat.progress.v1.invalid-backup` and read back for verification. If the backup cannot be safely written, subsequent progress writes are blocked and a warning is shown. Explicit progress reset removes both progress keys.

Audio settings remain version 1 under `silo-heliostat.audio.v1`; invalid values fall back to the existing defaults. Volume values are constrained to the supported range.

## Testing performed

Tests were run in a browser against an isolated local origin (`127.0.0.1:8001`), not against the user's existing browser storage.

- **Passed:** Fresh application startup and first-time defaults; no Continue option without saved progress.
- **Passed:** Browser reload migrated a valid version 2 save to version 3, retained its unlocked level and best score, and exposed Continue.
- **Passed:** Continue loaded the saved level and rendered restored campaign score, coin, and gem totals in the HUD.
- **Passed:** Audio settings survived reload and appeared correctly in the settings controls.
- **Passed:** Empty/corrupt progress and audio values produced visible warnings; the corrupt progress value was backed up unchanged and the game remained usable.
- **Passed:** Conflicting backup data and simulated storage quota failures preserved existing data and showed warnings without a success notice.
- **Passed:** Module-level checks covered defaults, progress save/reload, v1/v2 migration, invalid progression rejection, campaign completion through all ten levels, and all ten level configurations, including the Level 10 boss configuration.
- **Passed:** No browser page errors during the application tests.
- **Passed:** `git diff --check`.
- **Expected test output:** Browser console warnings occurred only for deliberately malformed test saves and simulated storage failures.

No full campaign playthrough was performed. The repository has no package manifest or configured test runner; testing was performed using the browser-loaded ES modules and application UI.

## Compatibility and known limitations

- Existing ten-level progression, best scores, reward records, and audio preferences remain compatible.
- Campaign totals are snapshotted at level completion. Continuing resumes at the highest unlocked campaign level; the exact in-level player position, checkpoint, enemies, collectibles, and temporary ability state are not persisted.
- Storage is browser-local. Clearing site data or using another browser profile/device does not transfer saves; there is no cloud synchronization.
- The browser validation used an isolated origin and did not modify the user's existing local storage.

## Git commits

- Feature implementation: `8584f0759548e79d40d65106062f7c79bd81f3f6`
- Documentation commit: recorded by the follow-up documentation hash-recording commit.

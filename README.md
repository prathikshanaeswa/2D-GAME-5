# Silo-Chute Heliostat

A responsive HTML5 Canvas foundation for a 2D light-routing puzzle game. The build includes the illustrated title screen, movement training screen, and an animated player character.

## Run locally

Browser ES modules should be served over HTTP rather than opened directly as a `file://` URL. From this project root, run:

```powershell
py -m http.server 8000
```

If the Python launcher is unavailable, try:

```powershell
python -m http.server 8000
```

Then open <http://localhost:8000> in a browser. Stop the local server with `Ctrl+C`.

No package manager, framework, or external runtime dependency is required.

## Current foundation

- Logical Canvas resolution: 960 × 540.
- Responsive 16:9 display scaling with high-DPI backing-store support.
- Vanilla JavaScript ES modules.
- Title screen with accessible start button and control reference.
- Start button transitions to the playable movement training screen.
- Player movement uses A/D or arrow keys, with Space for jumping.
- Player animations include idle, running, facing direction, and jump poses.
- Environment includes a grass-and-soil ground, stone and wooden platforms, steel ledges, hills, clouds, and trees.
- The camera smoothly follows the player across a 1920-pixel world with bounded scrolling and parallax scenery.
- Gold coins, blue gems, and purple bonus gems can be collected for score while the fixed HUD tracks progress.
- Walker, fast, heavy, and flying enemies use distinct patrol/chase speeds, health, visuals, and attack timing across ten progressive difficulty levels. Press J or X to strike enemies; the player retains health, invulnerability, knockback, and a game-over state.
- Ten levels introduce static, moving, falling, and timed floor/environmental hazards. Traps warn before activation, damage through the existing player health and invulnerability system, and reset on level changes.
- Speed, jump, shield, health-restoration, and score-multiplier pickups appear throughout the campaign. Temporary abilities use independent timers, reset on level transitions, and display their status in the HUD.
- A 10-level campaign provides distinct layouts, environments, enemies, collectibles, goals, and final victory progression. Level 10 ends with a telegraphed boss battle and a one-time point reward.
- Level selection and versioned localStorage progress preserve unlocked and completed levels, campaign status, best scores, and claimed boss rewards.
- Procedural background music, sound effects, volume controls, mute, and persistent versioned audio preferences are included.

See [PHASE_01_DOCUMENTATION.md](./PHASE_01_DOCUMENTATION.md) for the architecture and planned development roadmap.
See [PHASE_12_DOCUMENTATION.md](./PHASE_12_DOCUMENTATION.md) for enemy AI behavior and validation notes.
See [PHASE_13_DOCUMENTATION.md](./PHASE_13_DOCUMENTATION.md) for enemy types and difficulty tuning.
See [PHASE_15_DOCUMENTATION.md](./PHASE_15_DOCUMENTATION.md) for the final boss, rewards, and progression.
See [PHASE_16_DOCUMENTATION.md](./PHASE_16_DOCUMENTATION.md) for environmental hazards and trap validation.
See [PHASE_17_DOCUMENTATION.md](./PHASE_17_DOCUMENTATION.md) for power-ups and temporary player abilities.

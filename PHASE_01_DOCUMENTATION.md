# Silo-Chute Heliostat

## Phase 01: Game Architecture and Requirements

**Status:** Planning complete  
**Scope:** Architecture and design documentation only. This phase does not implement the game.

## 1. Game concept

Silo-Chute Heliostat is a single-screen, turn-based 2D stealth puzzle game set inside terraced grain elevators. The player rotates heliostat mirror mounts to route sunlight to moving solar collectors. Each committed action advances the daylight simulation, so players must plan mirror angles, collector timing, and safe routes around clogged auger hopper hazards.

The central challenge is to keep the required collectors illuminated before the day ends while working within a strict move budget. A move is refunded only when the player creates an exact mirror-to-collector alignment.

### Design principles

- Keep the light paths, targets, hazards, and objectives legible on one screen.
- Make simulation outcomes deterministic and rules-based rather than dependent on rendering frame rate.
- Make move costs, refunds, time progression, and failure reasons explicit in the HUD.
- Introduce mechanics progressively across ten levels while retaining the light-routing puzzle identity.
- Use beginner-friendly HTML, CSS, and vanilla JavaScript with no unnecessary framework.
- Keep level layouts in data and separate simulation rules from rendering and input.

## 2. Technical requirements

- HTML5 Canvas for the game world.
- HTML and CSS3 for the page, HUD, menus, and responsive layout.
- Vanilla JavaScript using browser ES modules.
- A single-screen 2D play area that scales to desktop and smaller screens.
- Keyboard and mouse controls.
- Custom, explicit game-state management.
- Deterministic collision and ray-blocking rules.
- HUD feedback for moves, daylight, selected mirror, objectives, hazards, and game results.
- Ten playable levels, campaign progression, win/loss states, and instant restart.

## 3. Core gameplay loop

1. Start a level and review its objective, move budget, and daylight limit.
2. Inspect the sun direction, mirror orientations, moving collectors, and hopper cycle.
3. Select a heliostat and rotate it, or spend a move waiting for a better timing window.
4. Resolve the committed action: charge its move cost, apply it, advance daylight and moving objects by one beat, and trace the light.
5. Update illumination and objective progress. Refund a move only if the action created a new exact alignment.
6. Continue planning and acting until the level objective is met or a failure condition occurs.
7. On success, advance to the next level. On failure, offer an immediate restart.

Gameplay advances on committed actions, not on idle rendering frames. The renderer may animate between turns, but the game outcome must not depend on frame rate.

## 4. Architecture

Use small ES modules with clear ownership. Keep the simulation independent from the Canvas renderer so its rules can be verified without drawing a frame.

### Module responsibilities

- **Entry/orchestration:** Initialize the canvas, UI, input handlers, level, and game state; route state transitions.
- **Game state:** Own the current screen state, campaign index, and active level simulation.
- **Action resolver:** Validate actions and apply move costs, world advancement, refunds, objectives, and end conditions in one deterministic order.
- **Level data/manager:** Load level definitions and move between levels without duplicating rule logic.
- **Simulation:** Advance collectors and hazards, trace sunlight, and resolve ray intersections and blocking.
- **Rendering:** Draw the world and visual effects without mutating game rules or state.
- **Input:** Translate keyboard and pointer events into validated player actions.
- **UI/HUD:** Display controls, selected mount, moves, daylight, objective progress, and results.
- **Persistence (optional):** Store settings and unlocked campaign progress using `localStorage`.

### Deterministic action-resolution order

For each valid gameplay action:

1. Check that the action is legal and that the required move is available.
2. Deduct the action's move cost.
3. Apply the action, such as rotating the selected mirror.
4. Advance the daylight beat, collector positions, and hopper cycles.
5. Recalculate sunlight paths and collisions.
6. Update collector illumination and objective counters.
7. Apply an eligible exact-match refund.
8. Check level win and loss conditions.
9. Refresh the HUD and transition screens if needed.

Invalid actions do not consume a move or advance the simulation. Restart restores the complete initial state for the current level.

## 5. Game states

- `boot`: Initialize modules and load level data.
- `title`: Show title and start options.
- `levelIntro`: Explain the current level objective and relevant control hints.
- `playing`: Accept and resolve gameplay actions.
- `paused`: Freeze gameplay and show resume/restart options.
- `levelComplete`: Show results and offer next level or replay.
- `campaignComplete`: Show the final campaign result.
- `failed`: Freeze gameplay, show the failure reason, and offer retry.

Keep the top-level screen state separate from simulation data such as mirror angles, daylight beat, collector positions, and move count.

## 6. Player actions and controls

### Keyboard

- **Left / Right:** Select the previous or next heliostat.
- **Q / E:** Rotate the selected heliostat counterclockwise or clockwise by one allowed step.
- **Space:** Wait one daylight beat; costs one move.
- **Escape:** Pause or resume.
- **R:** Instantly restart the current level.
- **Enter:** Confirm the primary action on title and result screens.

### Mouse

- Click a heliostat to select it.
- Click its clockwise or counterclockwise control to rotate one step.
- Use visible controls for pause, restart, and level-result actions.

Gameplay keys should trigger once per key press rather than repeating while held. Provide visible selection feedback and keyboard-focusable HTML controls. Ignore unrelated keystrokes while a text input or non-game UI control has focus.

## 7. Game systems and rules

### Sunlight and light-ray simulation

- Each level defines one or more sunlight sources, their direction or daylight schedule, and the allowed ray directions.
- Use a discrete grid and deterministic ray stepping. Mirrors redirect incoming rays according to their orientation.
- A ray stops at the first blocking object or level boundary, or when it reaches its defined range.
- Recalculate rays after every committed action and daylight beat.
- Draw active, blocked, and non-target rays distinctly.
- Use grid-based target checks so exact alignment does not depend on pixel tolerances or visual approximation.

### Heliostat mirrors

- Mirrors are mounted at fixed level positions and rotate in discrete steps.
- Each mount has an identity, grid position, and orientation.
- A rotation changes the selected mount by one allowed step and costs one move.
- Incoming and outgoing ray geometry determines whether a mirror can route a beam to a target.
- The selected mount and its current orientation must be visually clear.

### Moving solar collectors

- Each collector follows a deterministic path or cycle defined in level data.
- Collector positions advance once per committed action, including a wait action.
- A collector registers illumination only when a valid ray reaches its active capture cell.
- A level defines the required illuminated beats, including whether illumination must be consecutive.
- Losing illumination resets a consecutive-light counter. Show collector state and progress in the world and HUD.

### Clogged auger hopper hazards

- Hoppers occupy defined hazard cells and follow deterministic active/clogged cycles.
- A clogged hopper blocks sunlight that intersects its cell; blocked rays cannot illuminate targets beyond it.
- Hopper state advances on the same daylight beat as collectors.
- The player avoids the hazard by routing around it or timing an action for a safe window.
- In the initial design, hoppers threaten light paths rather than moving or colliding with a player avatar.
- Level data specifies each hopper's cycle length, starting state, and any level-specific effects.

### Collision and ray blocking

- Resolve ray collisions against level boundaries, hopper cells, and other explicitly blocking objects.
- The first applicable blocker terminates a ray.
- Use the same collision result for simulation and rendering so displayed rays match gameplay.
- Keep interaction selection separate from physical ray collision.

### Move budget and daylight

- A valid mirror rotation costs one move.
- Waiting costs one move.
- Each committed action advances the world by one daylight beat, even if an exact-match refund is awarded.
- Idle time and render frames do not consume moves or advance gameplay.
- Each level defines its starting budget and daylight deadline.
- The HUD continuously displays remaining moves, current daylight beat, and objective progress.

### Exact-match movement refunds

- Deduct the move for a valid action before evaluating a potential refund.
- Only a mirror-rotation action that creates an exact route to its designated collector's active capture cell can earn a refund.
- An exact match means the discretized ray enters the collector's designated grid capture cell after the action and world update. Near misses do not qualify.
- Waiting, invalid actions, passive alignment, and illumination that does not constitute a newly created exact match never earn a refund.
- A refund restores one move, up to the level's starting move cap.
- Award a given mirror–collector pair's refund at most once per level to prevent repeatedly breaking and restoring a route to farm moves.
- Record refund eligibility in level state and communicate each award in the HUD.

## 8. Win and lose conditions

### Win

A level is won when all required collectors meet that level's illumination objective before the daylight deadline. On success, stop accepting gameplay actions and transition to `levelComplete`. Winning the tenth level transitions to `campaignComplete`.

### Lose

A level is failed when any of the following occurs:

- The daylight deadline expires while the objective is incomplete.
- The move budget reaches zero while the objective is incomplete.
- A level-specific hazard condition is reached.

Freeze the simulation on failure, explain why the level was lost, and offer immediate retry. Restart resets moves, daylight, mirror orientations, collector positions, hopper cycles, objective counters, and refund eligibility.

## 9. Ten-level progression

| Level | Name | Focus and introduced challenge |
|---|---|---|
| 1 | **First Reflection** | Tutorial room with one source, one mirror, and one slow collector. No active hopper cycling. Teach rotation, rays, exact-match refunds, and illumination. |
| 2 | **Split Lanes** | Two sunlight lanes and two moving collectors. Introduce tighter timing and a limited budget; teach planning multiple routes. |
| 3 | **The First Auger** | Introduce one cycling hopper that blocks a useful route when clogged. Teach hazard timing and alternate paths. |
| 4 | **Terrace Steps** | Add elevated or offset mirror positions and longer routes. Teach that direction and intervening geometry both matter. |
| 5 | **Cross-Feed** | Give two collectors overlapping route options and different movement cycles. Teach prioritization under a shared budget. |
| 6 | **Silo Shadow** | Add a changing daylight direction or source phase. Teach adaptation as the sun angle shifts. |
| 7 | **Clog Window** | Use multiple cycling hoppers with staggered phases. Require planning around brief safe windows. |
| 8 | **Long Day** | Increase required sustained illumination and route length. Combine moving targets, changing sun angle, and hazards. |
| 9 | **Reserve Chute** | Introduce a multi-stage objective: serve collectors in a defined sequence or within a shared daylight window. |
| 10 | **Heliostat Array** | Campaign finale combining multiple sources, collectors, moving cycles, and hopper hazards without introducing unrelated mechanics. |

Budgets, beat lengths, collector speeds, and objective thresholds are tuning values to validate through playtesting, not fixed production balance.

## 10. Proposed project structure

```text
silo-chute-heliostat/
├── index.html
├── README.md
├── PHASE_01_DOCUMENTATION.md
├── assets/
│   ├── images/
│   ├── audio/
│   └── fonts/
├── css/
│   ├── main.css
│   ├── layout.css
│   └── ui.css
├── src/
│   ├── main.js
│   ├── config.js
│   ├── core/
│   │   ├── game.js
│   │   ├── gameState.js
│   │   ├── levelManager.js
│   │   └── actionResolver.js
│   ├── input/
│   │   ├── keyboard.js
│   │   └── pointer.js
│   ├── simulation/
│   │   ├── raycaster.js
│   │   ├── mirror.js
│   │   ├── collector.js
│   │   ├── hopper.js
│   │   └── collision.js
│   ├── rendering/
│   │   ├── canvas.js
│   │   ├── worldRenderer.js
│   │   └── effects.js
│   ├── ui/
│   │   ├── hud.js
│   │   ├── screens.js
│   │   └── controls.js
│   ├── levels/
│   │   ├── index.js
│   │   ├── level01.js
│   │   └── ...
│   └── storage/
│       └── progress.js
└── tests/
    ├── raycaster.test.js
    ├── actionResolver.test.js
    └── levelRules.test.js
```

This is a target structure, not a requirement to create every file at once. Begin with the smallest set of modules that have clear responsibilities. Keep level layouts in data and do not duplicate simulation logic per level.

## 11. Twenty-five-phase development roadmap

1. **Architecture and requirements** — Define gameplay, rules, level progression, project structure, and acceptance criteria.
2. **Project shell** — Create the HTML entry point, responsive page layout, and Canvas shell.
3. **Canvas coordinate system** — Establish logical game dimensions, scaling, and resize handling.
4. **Static scene rendering** — Draw the elevator room, grid, and basic level geometry.
5. **Level data format** — Define and validate data for sources, mounts, collectors, hazards, and objectives.
6. **Game state foundation** — Implement top-level states and transitions.
7. **HUD and menus** — Add title, level intro, move count, daylight, pause, and result screens.
8. **Input handling** — Support keyboard and mouse selection and actions.
9. **Mirror interaction** — Implement selection, discrete rotation, and visual orientation.
10. **Sun and ray tracing** — Implement deterministic sunlight routing and rendering.
11. **Collision and blocking** — Handle boundaries, mirrors, and ray-blocking objects.
12. **Collector motion** — Add deterministic movement paths and active capture cells.
13. **Hopper cycles** — Add clog timing and ray occlusion.
14. **Action resolution** — Apply costs, update turns, and make action order deterministic.
15. **Exact-match refunds** — Implement eligibility, once-per-pair tracking, and HUD feedback.
16. **Objectives and failure rules** — Add sustained illumination, deadlines, and clear loss reasons.
17. **Level 1 tutorial** — Build and playtest the introductory room.
18. **Level 2 challenge** — Implement the two-lane, two-collector design.
19. **Levels 3–5** — Add the first hazard and progressively more complex routing.
20. **Levels 6–8** — Add changing sunlight, hazard windows, and longer objectives.
21. **Levels 9–10** — Build the multi-stage challenge and campaign finale.
22. **Progression and restart** — Connect level completion, campaign completion, and instant retry.
23. **Responsive and accessibility pass** — Verify scaling, contrast, keyboard focus, and readable status feedback.
24. **Testing and balancing** — Test rules, edge cases, level solvability, and budgets.
25. **Release readiness** — Document controls, check browser behavior, and prepare the initial release.

## 12. Planned GitHub commit sequence

These are planned development commits; no commits are created during Phase 01.

1. `docs: define game architecture and phase roadmap`
2. `chore: add initial browser game project structure`
3. `feat: add responsive canvas game shell`
4. `feat: scale canvas to logical game dimensions`
5. `feat: render elevator room and grid`
6. `feat: define data-driven level format`
7. `feat: add game state transitions`
8. `feat: add title and level intro screens`
9. `feat: add gameplay hud`
10. `feat: support keyboard mirror selection`
11. `feat: support mouse mirror selection`
12. `feat: rotate heliostat mounts in discrete steps`
13. `feat: trace sunlight through the level grid`
14. `feat: render active and blocked light paths`
15. `feat: add deterministic collector movement`
16. `feat: add cycling auger hopper hazards`
17. `feat: resolve player actions by daylight beat`
18. `feat: enforce move budgets and wait action`
19. `feat: refund moves for exact alignments`
20. `test: cover ray tracing and exact alignment rules`
21. `feat: track collector illumination objectives`
22. `feat: add level deadline and failure screens`
23. `feat: add level one tutorial puzzle`
24. `feat: add dual-target level two`
25. `feat: add levels three through five`
26. `feat: add levels six through eight`
27. `feat: add final campaign levels`
28. `feat: add level progression and instant restart`
29. `test: cover level completion and restart behavior`
30. `fix: improve responsive controls and hud feedback`
31. `test: verify all level rules and progression`
32. `docs: document controls and browser playtesting`

## 13. Phase 01 completion and next phase

Phase 01 is complete when this document defines the concept, technical requirements, architecture, states, controls, core systems, refund rules, objectives, ten-level progression, folder structure, 25 development phases, and 32 planned commits.

**Next development phase:** Phase 02 — establish the HTML entry point, responsive page layout, and Canvas shell after inspecting the project before adding files.

**Suggested Phase 01 commit message:** `docs: define Silo-Chute Heliostat architecture and roadmap`

# Silo-Chute Heliostat

A responsive HTML5 Canvas foundation for a 2D light-routing puzzle game. The current build contains an illustrated title screen and a placeholder screen; gameplay mechanics are not implemented yet.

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
- Start button transitions to a non-interactive placeholder screen.

See [PHASE_01_DOCUMENTATION.md](./PHASE_01_DOCUMENTATION.md) for the architecture and planned development roadmap.

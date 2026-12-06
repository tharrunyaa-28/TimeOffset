# Time Offset

**G0525 — Puzzle**

Time Offset is a desktop-browser puzzle game concept about objects that operate
on independent timelines. The planned experience will challenge players to
adjust object timing to coordinate movement and activation across five
progressively harder levels.

## Current implementation

Phase 01 established the responsive Canvas application shell, title screen, and
instructions panel. Phase 02 added the game loop and title/playing state
architecture. Phase 03 adds reusable Canvas drawing tools and a temporary test
arena. The arena is not a playable level or the final environment. There is no
time-offset mechanic, player movement, score, timer, pause, win, or lose logic yet.

## Objective and planned mechanics

The planned objective is to solve single-screen puzzles by changing when
time-controlled objects move or activate. Each such object's offset will affect
its effective simulation time relative to the shared game clock; it will not
be a cosmetic clock or a countdown. These mechanics will be implemented in a
later phase.

## Controls

- **Start Game** — switches from the title screen to the temporary Phase 03 test arena.
- **Instructions** — opens the concept and phase-scope panel.
- **Back to Title** — returns from the instructions panel or test arena.
- All actions use native buttons and are keyboard accessible.

The configured future gameplay keys are A / Left Arrow (move left), D / Right
Arrow (move right), W / Up Arrow / Space (jump), and E (interact). These actions
are not wired to gameplay yet. Controls for time adjustment will be documented
before implementing that mechanic.

## Technology

- HTML5 and CSS3
- Canvas 2D, with a logical resolution of 1280 × 720 and responsive 16:9 scaling
- Vanilla JavaScript ES modules
- Node.js built-in test runner; no package dependencies or build tool

## Run locally

Use a modern desktop browser and serve this directory with a static HTTP server.
For example, with Python installed:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000/`. The project has no dependency-install step.

## Project structure

- `index.html`, `style.css` — accessible title screen and responsive layout
- `src/main.js` — DOM validation and application initialization
- `src/game.js` — game orchestration, state wiring, and lifecycle cleanup
- `src/config.js` — logical Canvas dimensions, controls, loop and visual configuration
- `src/core/` — delta-time animation loop, keyboard/pointer input, responsive
  Canvas renderer and drawing helpers, state transitions, and cached image/audio loading
- `src/states/` — title and playing screen states
- `tests/` — automated Node.js core architecture tests
- `package.json` — ES module configuration and built-in test command
- `PHASE_PROGRESS.md` — implementation checklist by phase

## Validation

Run the Node.js test suite from this directory:

```powershell
npm test
```

Browser checks should confirm that the title screen loads, Start Game switches
to the test arena and back, Instructions opens and closes, the 1280 × 720 Canvas
keeps its 16:9 ratio through resize, pointer positions map to logical coordinates,
and there are no console errors.

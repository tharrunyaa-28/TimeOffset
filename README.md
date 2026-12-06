# Time Offset

**G0525 — Puzzle**

Time Offset is a desktop-browser puzzle game concept about objects that operate
on independent timelines. The planned experience will challenge players to
adjust object timing to coordinate movement and activation across five
progressively harder levels.

## Current implementation

Phases 01–04 established the responsive Canvas application, title and
instructions screens, core game loop, reusable rendering tools, and futuristic
temporal research facility. Phase 05 adds a player character with left/right
movement, jumping, falling, and floor landing, plus visible feedback when E is
pressed near the cyan time-control device.

The facility preview includes synchronized, delayed, and advanced platforms;
a master clock; a time-control device; a switch; a static hazard marking; and a
clearly marked exit. Cyan, orange, purple, red, and green distinguish object
types and locations. The player can currently walk and jump on the arena floor;
raised platforms, switches, hazards, and exits remain visual scenery. The
time-device interaction confirms proximity only and does not change object
timing. The five playable levels, time-offset mechanic, score, timer, pause,
win, and lose states have not been implemented.

## Objective and planned mechanics

The planned objective is to solve single-screen puzzles by changing when
time-controlled objects move or activate. Each such object's offset will affect
its effective simulation time relative to the shared game clock; it will not
be a cosmetic clock or a countdown. These mechanics will be implemented in a
later phase.

## Controls

- **Start Game** — opens the temporal research facility and player training area.
- **Instructions** — opens the concept and phase-scope panel.
- **Back to Title** — returns from the instructions panel or training area.
- **A / Left Arrow**, **D / Right Arrow** — move left and right.
- **W / Up Arrow / Space** — jump; holding jump does not trigger repeated jumps.
- **E** — show proximity feedback for the cyan time-control device. This does
  not alter object timing in Phase 05.
- Menu actions use native buttons and are keyboard accessible.

Controls for changing time offsets will be documented before that mechanic is
implemented.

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
- `src/entities/` — the player character, movement, jumping, and rendering
- `src/systems/` — reusable Canvas rendering for the temporal facility environment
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
to the player training area and back, Instructions opens and closes, movement,
jumping, landing, device feedback, the 1280 × 720 Canvas and its 16:9 resize
behavior, and that there are no console errors.

# Time Offset

**G0525 — Puzzle**

Time Offset is a desktop-browser puzzle game concept about objects that operate
on independent timelines. The planned experience will challenge players to
adjust object timing to coordinate movement and activation across five
progressively harder levels.

## Phase 01 scope

Phase 01 establishes the responsive Canvas application shell, title screen,
and instructions panel only. The Start Game button reports that playable levels
will arrive in a later phase. There is no time-offset mechanic, playable level,
score, timer, pause, win, or lose logic in this phase.

## Objective and planned mechanics

The planned objective is to solve single-screen puzzles by changing when
time-controlled objects move or activate. Each such object's offset will affect
its effective simulation time relative to the shared game clock; it will not
be a cosmetic clock or a countdown. These mechanics will be implemented in a
later phase.

## Controls

- **Start Game** — acknowledges that gameplay is planned for a later phase.
- **Instructions** — opens the concept and phase-scope panel.
- **Back to Title** — returns from the instructions panel.
- All actions use native buttons and are keyboard accessible.

No movement, time-adjustment, pause, or restart gameplay controls are active in
Phase 01. Controls for the playable game will be documented before implementing
the time-offset mechanic.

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
- `src/game.js` — title-screen Canvas rendering and UI interactions
- `src/config.js` — logical Canvas dimensions and visual configuration
- `PHASE_PROGRESS.md` — implementation checklist by phase

## Validation

Run available Node.js tests from this directory:

```powershell
node --test
```

Phase 01 browser checks should confirm that the title screen loads, the canvas
keeps its 16:9 ratio at different viewport sizes, Start Game shows its
phase-appropriate message, and Instructions opens and closes using mouse and
keyboard without browser console errors.

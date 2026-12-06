# Time Offset

**G0525 — Puzzle**

Time Offset is a desktop-browser puzzle game concept about objects that operate
on independent timelines. The planned experience will challenge players to
adjust object timing to coordinate movement and activation across five
progressively harder levels.

## Current implementation

Phases 01–04 established the responsive Canvas application, title and
instructions screens, core game loop, reusable rendering tools, and futuristic
temporal research facility. Phase 05 added the player and basic movement.
Phase 06 added accelerated movement, friction, jump/landing physics, solid
platform and barrier collisions, and safe respawn after falling out of bounds.
Phase 07 adds the reusable `TimeOffsetSystem` and a visible three-stream timing
demonstration; time offsets are not yet connected to puzzle objects or player
controls.

The facility preview includes synchronized, delayed, and advanced platforms;
a master clock; a time-control device; a switch; a static hazard marking; and a
clearly marked exit. Cyan, orange, purple, red, and green distinguish object
types and locations. A separate panel above the facility clock shows three
independently timed streams at offsets of -2, 0, and +2 seconds, with smoothly
moving markers and state labels. The player can land on the platforms and
collides with their supports and the closed exit door. Moving-platform
collision is supported by the physics system when a collider supplies its
previous and current positions; no moving platform is active yet. Switches,
hazards, puzzle objects, and player-facing time controls remain inactive, and
pressing E only gives proximity feedback. The five playable levels, score,
timer, pause, win, and lose states have not been implemented.

## Objective and planned mechanics

The planned objective is to solve single-screen puzzles by changing when
time-controlled objects move or activate. The engine tracks each object's
base timeline, offset, speed, pause state, and effective local simulation time.
Its model is:

```text
localTime = anchorLocalTime + (globalTime - anchorGlobalTime) * timeSpeed
effectiveTime = localTime + timeOffset
```

With the default base timeline and speed, this reduces to
`effectiveTime = globalTime + timeOffset`. Changing one object's offset does
not change global time or any other object's timeline. Offset changes transition
smoothly by default; callers can specify a duration or request an immediate
change. Paused objects keep their local time fixed and queue offset changes
until resumed. Reset restores the object's original offset and speed while
preserving continuity. Synchronization aligns the selected objects' current
effective times; objects with different speeds can drift apart afterward.
These engine behaviors are currently demonstrated visually only and are not
yet used to solve puzzles.

## Controls

- **Start Game** — opens the temporal research facility and player training area.
- **Instructions** — opens the concept and phase-scope panel.
- **Back to Title** — returns from the instructions panel or training area.
- **A / Left Arrow**, **D / Right Arrow** — move left and right.
- **W / Up Arrow / Space** — jump; holding jump does not trigger repeated jumps.
- **E** — show proximity feedback for the cyan time-control device. This does
  not alter object timing in Phase 07.
- Menu actions use native buttons and are keyboard accessible.

### Planned time-offset controls (not active yet)

- **E** — select or interact with a nearby time-controlled object.
- **Mouse click** — select a visible time-controlled object.
- **Left / Right Arrow** or **A / D** — adjust the selected object's offset
  while its time-control interface is active; movement input is suspended in
  that mode.
- **Space** — confirm the selected offset and leave adjustment mode.
- **R** — reset the selected object's offset when the time-control interface
  is active. A dedicated on-screen reset control will be used if this conflicts
  with a global restart shortcut.

These are planned rules only. The engine and demo panel do not currently read
player input or modify facility objects.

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
- `src/config.js` — logical Canvas dimensions, controls, loop, time-transition,
  and visual configuration
- `src/core/` — delta-time animation loop, keyboard/pointer input, responsive
  Canvas renderer and drawing helpers, state transitions, and cached image/audio loading
- `src/entities/` — the player character, movement, jumping, and rendering
- `src/systems/` — facility collision layout, reusable AABB collision helpers,
  delta-time physics, time-offset timelines, and Canvas rendering for the
  environment and timing demo
- `src/states/` — title and playing screen states
- `tests/` — automated Node.js core architecture and time-offset tests
- `package.json` — ES module configuration and built-in test command
- `PHASE_PROGRESS.md` — implementation checklist by phase

## Validation

Run the Node.js test suite from this directory:

```powershell
npm test
```

Browser checks should confirm that the title screen loads, Start Game switches
to the player training area and back, Instructions opens and closes, movement,
jumping, platform landing and underside/side collisions, door and boundary
blocking, safe fall respawn, device feedback, the 1280 × 720 Canvas and its
16:9 resize behavior, and that there are no console errors.

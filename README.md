# Time Offset

**G0525 — Puzzle**

Time Offset is a desktop-browser puzzle game about objects that operate on
independent timelines. Adjust their timing to coordinate movement and
activation across five progressively harder levels.

## Current implementation

Phases 01–04 established the responsive Canvas application, title and
instructions screens, core game loop, reusable rendering tools, and futuristic
temporal research facility. Phase 05 added the player and basic movement.
Phase 06 added accelerated movement, friction, jump/landing physics, solid
platform and barrier collisions, and safe respawn after falling out of bounds.
Phase 07 adds the reusable `TimeOffsetSystem` and a visible three-stream timing
demonstration. Phase 08 adds reusable time-driven platforms, a timed door,
moving obstacle, switch, and light indicator, all with independent local
timelines and derived visual states.
Phase 09 adds mouse/nearby keyboard selection, bounded offset adjustment, and
a live object-control panel. Phase 10 adds reusable manual and pressure
switches, proximity and delayed-activation triggers, connected object actions,
and a dual-condition objective trigger in the test bay.
Phase 11 adds reusable puzzle-objective validation, a synchronized
platform-and-door test puzzle, configurable timing tolerance, progress
feedback, and an exit gate that stays solid until the objectives are complete.
Phase 12 adds a predictable, independently time-controlled sweeping hazard,
an amber warning window, collision-based safe respawn, and recovery that resets
the puzzle circuit without ending the game.

The test bay uses three independently offset vertical platforms, a cycling
open/closed exit door, a moving solid obstacle, a timed switch, and a cycling
light indicator. Their labels and colors show each object's current time
state. Platform and obstacle colliders follow their rendered positions, and
the platforms carry a grounded player. The upper-right panel demonstrates
three offset timing streams. Click a timed object or press E near one to open
its control panel; the panel shows its current offset, configured range,
effective time, and time state. Press E near the manual switch to activate the
delayed platform; after a delay, the facility indicator activates. Standing on
the pressure plate pauses the delayed platform, and leaving resumes it only if
the manual switch is active. Platform activation aligns its local clock with
the shared game clock, so the puzzle remains solvable even if the player waits
before using the switch. Adjust the platform so it reaches its upper
position while its effective time matches the door's independently scheduled
open window. The door's 1.1-second window repeats with the platform cycle; the
effective times must match within 0.25 seconds. The exit remains blocked until both puzzle
objectives are complete. Activating both switches also completes the separate
test-bay circuit objective.
The sweeping time hazard moves on its own timeline and displays an amber
warning before its red active window. Jump clear or adjust its timing to avoid
contact. A hit recalls the player to the safe spawn, resets the puzzle switches,
platform, door offset, indicator, and objective progress, and provides a short
recovery window. Other facility timelines continue independently; hazard
contact does not trigger a Game Over screen.

Phase 13 adds a DOM-based live gameplay HUD below the Canvas. It shows the
current test-bay name, elapsed time, score, player status, selected object and
offset, objective progress, and synchronization readiness. The HUD stays
separate from world rendering and adapts to narrow screens. Its Restart control
restores the test-bay baseline and clears the timer and score; Pause freezes
simulation and elapsed time while keeping the HUD responsive. The test bay uses
an elapsed timer rather than a failure countdown. Scoring awards 250 points per
objective, a 500-point completion bonus, and 5 points per second under the
configured 180-second par; hazard contact does not deduct points.

Phase 14 adds **Time Basics**, the first playable guided level. Start Level 1
from the title screen to follow ten sequential objectives covering movement,
jumping, platform approach and selection, both offset directions, platform
timing, the switch, synchronization, gate unlock, and reaching the exit. The
level has one independently timed moving platform, one switch, and one timed
exit door; its gap must be crossed using the platform. Hazard machinery is
omitted from this calm tutorial. Completing the puzzle opens the exit, and
reaching the far side displays a completion screen with working replay and
title-navigation actions. Free Play remains available from the title screen
and continues to open the existing synchronization test bay.

Phase 15 adds **Synchronization**, a second playable level available from the
title screen. It has two independently offset moving platforms, a timed exit
door, and a predictable sweeping hazard with visible warning and danger states.
Power Platform A with the nearby switch, synchronize it with the door during
its upper-position window, then synchronize Platform B with Platform A. Both
conditions must be completed before the gate opens. Hazard contact safely
respawns the player and resets the level's puzzle timing for another attempt.
The level has a short introduction, progress-sensitive hints, and its own
completion and replay flow; Time Basics and test-bay Free Play remain separate.

Phase 16 adds three distinct challenge levels. **Chronological Sequence Vault**
(Level 3) has three independently timed bridges, three numbered switches with
delayed reactions, and an ordered activation objective before the bridges can
be synchronized with the exit. **Temporal Hazard Foundry** (Level 4) has two
separate timed routes, relay and exit doors, and independently timed floor and
vertical hazards; each route must be synchronized separately. **Master
Chronology Core** (Level 5) combines three ordered switches, delayed bridge
activation, a relay-door objective, a final all-stream synchronization, and
two independent hazards. Each level has its own layout, palette, timing
configuration, objective sequence, restart behavior, and completion screen.
All five levels and Free Play can be opened from the title screen.

Phase 17 adds centralized navigation states and persistent level unlocks.
The title screen provides Main Menu, Level Select, Instructions, and an
explicit Game Over screen. Level Select disables levels that have not been
unlocked yet. Completing a level unlocks the next level and saves progress in
browser local storage; completed levels remain replayable. Pause stops
simulation, HUD timers, and timeline updates, and provides resume, restart,
and main-menu actions. Completing Level 5 opens the final Game Complete state.
The Game Over state is available through its menu button and does not fire
automatically.

Phase 18 adds optional Web Audio cues and ambience, unlocked only after a
browser user gesture. The HUD includes an accessible MUTE/UNMUTE control.
Short synthesized cues cover jumps, interactions, switches, offset changes,
objectives, hazards, wins, and failures. A bounded particle system provides
clock, offset-state, dust, success, and hazard feedback without retaining
unbounded animation objects. Level entry uses a brief visual transition, while
pause, menu navigation, and existing gameplay remain unchanged.

## Objective and time mechanic

Solve single-screen puzzles by changing when time-controlled objects move or
activate. The engine tracks each object's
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
The shared simulation clock pauses outside the playing state.
These behaviors drive the time-controlled objects and player-facing offset
controls. In the Phase 11 test-bay puzzle, synchronization compares the
objects' effective local times against a configurable tolerance and validates
the platform's target position and the door's scheduled active window. Puzzle
objective validation is handled separately from Canvas rendering. Phase 13
keeps the gameplay HUD in accessible HTML outside the Canvas and updates its
status from the playing state.

## Controls

- **Start Level 1** — opens the guided Time Basics tutorial.
- **Start Level 2 / Synchronization** — opens the two-platform challenge.
- **Start Level 3 / Three Time Streams** — activate three switches in order,
  then align the bridges with the exit.
- **Start Level 4 / Temporal Hazards** — synchronize both routes while avoiding
  independent hazards.
- **Start Level 5 / Master of Time** — complete the ordered sequence, relay,
  and final synchronization objectives.
- **Free Play / Test Bay** — opens the existing synchronization test bay.
- **Instructions** — opens the concept and phase-scope panel.
- **Back to Title** — returns from the instructions panel or training area.
- **A / Left Arrow**, **D / Right Arrow** — move left and right.
- **W / Up Arrow / Space** — jump; holding jump does not trigger repeated jumps.
- **E** — select the nearest time-controlled object within interaction range.
  If a manual switch is closer, E toggles it instead; if the cyan time-control
  device is closer, E retains its proximity feedback.
- **Manual switch** — activate/deactivate the delayed platform and schedule or
  cancel the delayed facility indicator.
- **Pressure plate** — stand on the marked plate to pause its linked platform;
  step off to resume it only if the manual switch is active.
- **Sweeping hazard** — avoid its amber warning and red active window. Contact
  safely recalls the player and resets the active puzzle for another attempt.
- **Pause / Resume** — freeze or resume simulation with the HUD button.
- **Level Select** — choose an unlocked level or replay a completed level.
- **Pause menu** — resume, restart, or return to the Main Menu.
- **Game Over** — open the nonautomatic recovery screen, retry the last playing
  state, or return to the Main Menu.
- **Restart** — reset the player, puzzle objects, objectives, elapsed timer,
  and score with the HUD button.
- **Level completion** — reach the marked exit after completing all objectives
  for the active level. Choose Replay Level or Back to Title.
- **Level-specific switches** — press E near a switch; numbered switches in
  Levels 3 and 5 must be activated in the displayed order.
- **Hazards** — Level 4 and Level 5 hazards have independent warning and active
  windows. Avoid contact; a hit safely respawns the player and resets the
  current puzzle.
- **Mouse click** — select any visible time-controlled object.
- **A / Left Arrow**, **D / Right Arrow** — adjust the selected offset by
  0.25 seconds per key press while the object-control panel is active. Player
  movement is suspended during adjustment.
- **Space** — confirm the offset and leave adjustment mode.
- **R** — restore the selected object's original offset while adjustment mode
  is active.
- Menu actions use native buttons and are keyboard accessible.

Offsets are bounded to -5 through +5 seconds in this test bay. Changes use the
engine's smooth transitions; reset restores each object's original configured
offset. The selected object's panel remains visible after confirmation, and
pressing E nearby or clicking another object resumes adjustment.
The panel uses cyan for normal, purple for advanced, orange for delayed, grey
for paused, and green for synchronized time states.
The manual switch has a brief activation cooldown. Its delayed indicator
activation is cancelled if the switch is turned off before the delay completes.
For the Phase 11 puzzle, the delayed platform must be active and at its upper
position while its effective time is within 0.25 seconds of the door's active
local time. Its local clock re-anchors to the shared clock when activated;
offset transitions remain smooth, and the matching cycles provide a repeatable
safe window. Adjust the platform offset to correct a failed synchronization.
The exit gate stays collidable until all configured puzzle objectives are
complete.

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

- `index.html`, `style.css` — accessible title screen, DOM gameplay HUD, and responsive layout
- `src/main.js` — DOM validation and application initialization
- `src/game.js` — game orchestration, state wiring, and lifecycle cleanup
- `src/config.js` — logical Canvas dimensions, controls, loop, time-transition,
  and visual configuration
- `src/core/` — delta-time animation loop, keyboard/pointer input, responsive
  Canvas renderer and drawing helpers, state transitions, progress persistence,
  and cached image/audio loading
- `src/entities/` — the player, interactive manual/pressure switches, and
  reusable time-controlled platforms, doors, obstacles, hazards, switches, and
  indicators
- `src/systems/` — facility collision layout, reusable AABB collision helpers,
  delta-time physics, deterministic trigger dispatch, time-offset timelines,
  and Canvas rendering for the environment and timing demo
- `src/systems/time-basics-environment.js` — the focused single-platform
  training-lane renderer
- `src/systems/synchronization-environment.js` — the dual-platform Level 2
  arena renderer
- `src/systems/advanced-level-environment.js` — configuration-driven renderer
  for the distinct Level 3–5 arenas
- `src/systems/switch-sequence.js` — reusable ordered-switch validation for
  multi-step puzzles
- `src/systems/trigger-system.js` — reusable event connections, proximity,
  timed activation, and multi-condition objective triggers
- `src/systems/puzzle-system.js` — reusable puzzle objectives, tolerance
  comparisons, synchronization checks, and aggregate progress
- `src/utils/time-patterns.js` — repeatable movement and activation cycles
- `src/states/` — title and reusable playing-state logic for all five levels,
  plus test-bay free play
- `src/ui/time-control-panel.js`, `src/ui/puzzle-status.js`, `src/ui/game-hud.js` —
  accessible live offset/time-state display, Canvas puzzle feedback, and DOM
  gameplay HUD
- `tests/` — automated Node.js architecture, timeline, timed-object, offset-control,
  switch, trigger, HUD, scoring, pause/restart, and test-bay integration coverage
- `package.json` — ES module configuration and built-in test command
- `PHASE_PROGRESS.md` — implementation checklist by phase

## Validation

Run the Node.js test suite from this directory:

```powershell
npm test
```

Browser checks should confirm that the title screen loads, Start Game switches
to the facility test bay and back, Instructions opens and closes, movement,
jumping, platform landing and underside/side collisions, timed door blocking,
moving-platform carry and obstacle collision, safe fall respawn, device
feedback, the 1280 × 720 Canvas and its 16:9 resize behavior, and that there
are no console errors. Phase 09 also requires E and mouse selection, offset
step/clamp/reset/confirm behavior, state colors, independent object timing,
and suspended movement while adjusting. Phase 10 also requires manual-switch
cooldown and platform activation, pressure-switch platform pause/resume,
proximity prompts, delayed activation and cancellation, and objective-condition
dispatch.
Phase 11 also requires platform activation, independent pressure/manual pause
behavior, synchronization tolerance and position checks, recoverable failed
alignment, objective progress, and locked-exit collision/unlock behavior.
Phase 12 also requires independent hazard timing and movement, visible warning
and active states, collision response, safe respawn, puzzle reset, and a
recovery window that prevents immediate repeat hits. Phase 13 also requires
live DOM HUD values, objective and score updates, pause/resume with frozen
simulation and timer, restart-to-baseline behavior, responsive layout, and
working HUD controls with no browser-console errors.
Phase 14 also requires sequential tutorial gating, safe movement and jump
lessons, independent offset changes, visible platform motion, switch toggling,
platform/door synchronization, locked-exit gating, gap traversal, completion,
restart/title navigation, and continued test-bay free play.
Phase 15 also requires independent control of both platforms, the two distinct
synchronization conditions, timed-door windows, predictable hazard warnings
and recovery, locked-exit gating until both objectives complete, Level 2
completion/restart, and continued Level 1 and Free Play behavior.
Phase 16 automated tests cover the ordered switch sequence, delayed platform
activation, dependent puzzle objectives, all-stream synchronization, the two
independent Level 4 routes and hazards, Level 5's staged relay/final-gate
unlock, restart behavior, and completion conditions. Browser smoke checks
confirm that all five levels launch and that restart, pause/resume, title
navigation, and Free Play remain available. These checks do not constitute a
hands-on manual traversal of every level.

## Phase 19 quality assurance

The automated suite covers core timelines, player physics, collision,
switches, triggers, doors, platforms, hazards, objectives, HUD/timer scoring,
all five level configurations, navigation/progress persistence, and audio and
particle fallbacks. Browser QA confirms initialization, title and level
navigation, pause/resume, restart controls, and the 16:9 application shell.
The hands-on traversal of every level remains a manual verification item.

## Release status

The v1.0.0 release contains all five playable levels, the reusable time-offset
engine, player physics and collision, puzzle and hazard systems, persistent
level unlock navigation, DOM gameplay HUD, synthesized Web Audio, and bounded
Canvas effects. External image and audio assets are not required.

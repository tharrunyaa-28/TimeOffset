import assert from "node:assert/strict";
import test from "node:test";
import { AudioManager } from "../src/core/audio-manager.js";
import { EffectsManager } from "../src/core/effects-manager.js";

test("AudioManager toggles mute and rejects unavailable browser audio safely", () => {
  const audio = new AudioManager({
    contextFactory: () => null,
  });
  assert.equal(audio.toggleMute(), true);
  assert.equal(audio.muted, true);
  assert.equal(audio.playCue("jump"), false);
  assert.equal(audio.toggleMute(), false);
});

test("EffectsManager emits bounded particles and updates them", () => {
  const effects = new EffectsManager({ maxParticles: 3 });
  effects.emit(100, 100, "clock", 8);
  assert.equal(effects.particles.length, 3);
  effects.update(0.1);
  assert.equal(effects.particles.length, 3);
  effects.clear();
  assert.equal(effects.particles.length, 0);
});

test("EffectsManager renders success effects without unsafe alpha input", () => {
  const calls = [];
  const effects = new EffectsManager();
  effects.emit(20, 30, "success", 2);
  effects.render({
    drawCircle: (...args) => calls.push(args),
  });
  assert.equal(calls.length, 2);
});

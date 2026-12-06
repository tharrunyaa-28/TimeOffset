export class AudioManager {
  constructor({ contextFactory = () => new globalThis.AudioContext() } = {}) {
    this.contextFactory = contextFactory;
    this.context = null;
    this.master = null;
    this.ambience = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return false;
    if (!this.context) {
      const AudioContextClass =
        globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioContextClass) return false;
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") {
      this.context.resume().catch(() => {});
    }
    return true;
  }

  setMuted(muted) {
    if (typeof muted !== "boolean") throw new TypeError("Mute state must be boolean.");
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.16;
    if (muted) this.stopAmbience();
    else if (this.context) this.startAmbience();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playTone(frequency, duration = 0.08, type = "sine", volume = 0.12) {
    if (this.muted || !this.unlock()) return false;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration);
    return true;
  }

  playCue(cue) {
    const cues = {
      jump: [220, 0.08, "triangle", 0.08],
      interact: [390, 0.12, "sine", 0.1],
      switch: [520, 0.1, "square", 0.07],
      offset: [660, 0.06, "sine", 0.07],
      objective: [760, 0.18, "triangle", 0.12],
      hazard: [110, 0.25, "sawtooth", 0.14],
      complete: [880, 0.35, "triangle", 0.12],
      fail: [95, 0.3, "sawtooth", 0.12],
    };
    const cueValues = cues[cue];
    return cueValues ? this.playTone(...cueValues) : false;
  }

  startAmbience() {
    if (this.muted || !this.context || this.ambience) return false;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 55;
    gain.gain.value = 0.018;
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    this.ambience = { oscillator, gain };
    return true;
  }

  stopAmbience() {
    if (!this.ambience) return false;
    try {
      this.ambience.oscillator.stop();
    } catch {}
    this.ambience = null;
    return true;
  }
}

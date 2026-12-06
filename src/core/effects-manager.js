export class EffectsManager {
  constructor({ maxParticles = 120 } = {}) {
    this.maxParticles = maxParticles;
    this.particles = [];
    this.flashTime = 0;
  }

  update(deltaTime) {
    if (!Number.isFinite(deltaTime) || deltaTime < 0) {
      throw new RangeError("Effects delta time must be finite and non-negative.");
    }
    this.flashTime = Math.max(0, this.flashTime - deltaTime);
    for (const particle of this.particles) {
      particle.life -= deltaTime;
      particle.x += particle.velocityX * deltaTime;
      particle.y += particle.velocityY * deltaTime;
      particle.velocityY += particle.gravity * deltaTime;
    }
    this.particles = this.particles.filter(({ life }) => life > 0);
  }

  emit(x, y, type = "clock", count = 6) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new TypeError("Effect position must be finite.");
    }
    const palette = {
      clock: "#75e6dc",
      delayed: "#ff9f56",
      advanced: "#ac8cff",
      success: "#81e6a3",
      hazard: "#fa6474",
      dust: "#a9bbc8",
    };
    for (let index = 0; index < count; index += 1) {
      if (this.particles.length >= this.maxParticles) this.particles.shift();
      const angle = (Math.PI * 2 * index) / count + Math.random() * 0.35;
      const speed = type === "success" ? 50 : 28;
      this.particles.push({
        x,
        y,
        velocityX: Math.cos(angle) * speed,
        velocityY: Math.sin(angle) * speed - 18,
        gravity: type === "dust" ? 40 : 8,
        life: type === "success" ? 0.8 : 0.55,
        maxLife: type === "success" ? 0.8 : 0.55,
        radius: type === "dust" ? 3 : 2,
        color: palette[type] ?? palette.clock,
      });
    }
  }

  flash(duration = 0.12) {
    this.flashTime = Math.max(this.flashTime, duration);
  }

  render(renderer) {
    for (const particle of this.particles) {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      renderer.drawCircle(
        particle.x,
        particle.y,
        particle.radius,
        this.withAlpha(particle.color, alpha),
      );
    }
  }

  withAlpha(hex, alpha) {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  clear() {
    this.particles.length = 0;
    this.flashTime = 0;
  }
}

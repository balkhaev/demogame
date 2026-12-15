import { INITIAL_X, clamp } from './config';
import { ellipse, polygon } from './drawing';
import { COURSE } from './engine';
import { Backdrop, drawRoadside, drawTerrain } from './scenery';
import type { View } from './scenery';
import { terrainHeight } from './terrain';
import type { Controls, GameEvent, Phase, Run } from './types';
import { drawObstacle, drawVehicle, obstacleColor } from './vehicle';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  duration: number;
  color: string;
  size: number;
  kind: 'dust' | 'chip' | 'spark';
}

interface Popup {
  x: number;
  y: number;
  amount: number;
  life: number;
}

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private backdrop = new Backdrop();
  private width = 0;
  private height = 0;
  private pixelRatio = 1;
  private cameraX = INITIAL_X;
  private cameraY = 0;
  private cameraScale = 0;
  private clock = 0;
  private rearDust = 0;
  private frontDust = 0;
  private particles: Particle[] = [];
  private popups: Popup[] = [];

  constructor(private canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
    this.ctx = context;
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.width = width;
    this.height = height;
    this.pixelRatio = Math.min(pixelRatio, 2);
    this.canvas.width = Math.max(1, Math.round(width * this.pixelRatio));
    this.canvas.height = Math.max(1, Math.round(height * this.pixelRatio));
  }

  reset(run: Run): void {
    this.cameraX = run.car.x;
    this.cameraY = terrainHeight(run.car.x);
    this.cameraScale = 0;
    this.rearDust = 0;
    this.frontDust = 0;
    this.particles = [];
    this.popups = [];
  }

  draw(run: Run, phase: Phase, input: Controls, events: readonly GameEvent[], dt: number): void {
    const { ctx, width, height } = this;
    if (!width || !height) return;
    this.clock += dt;
    for (const event of events) {
      if (event.type === 'hit') this.impact(event);
      else if (event.type === 'landing') this.landing(event);
    }
    this.updateParticles(run, phase === 'driving', dt);

    const portrait = width < 600 && height > width * 1.05;
    const compact = height < 455;
    const parked = phase === 'start';
    const speedFactor = parked ? 0 : clamp((run.car.vx - 10) / 28, 0, 1);
    const baseScale = parked ? clamp(height / (portrait ? 20 : 13.4), 16, 52)
      : clamp(Math.min(width / (portrait ? 24 : 38), height / 19), 12, 35);
    const targetScale = baseScale * (1 - .10 * speedFactor);
    this.cameraScale += this.cameraScale ? (targetScale - this.cameraScale) * (1 - Math.exp(-dt * 7)) : targetScale;
    const scale = this.cameraScale;
    const anchorX = width * (parked ? (portrait ? .62 : .742) : (portrait ? .32 : .29));
    const baseline = height * (parked ? (portrait ? .84 : .746) : (compact ? .66 : .76));
    const targetX = run.car.x + speedFactor * 5.2;
    this.cameraX += (targetX - this.cameraX) * (1 - Math.exp(-dt * 13));
    const targetY = terrainHeight(run.car.x) + Math.max(0, run.car.y - terrainHeight(run.car.x) - 1.5) * .55;
    this.cameraY += (targetY - this.cameraY) * (1 - Math.exp(-dt * 4.7));
    const x = (wx: number) => anchorX + (wx - this.cameraX) * scale;
    const y = (wy: number) => baseline - (wy - this.cameraY) * scale;
    const view: View = {
      width, height, scale, baseline, camera: this.cameraX,
      left: this.cameraX - anchorX / scale, right: this.cameraX + (width - anchorX) / scale, x, y,
    };
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    this.backdrop.sky(ctx, view, this.clock);
    drawTerrain(ctx, view);
    drawRoadside(ctx, view, this.clock);
    for (const obstacle of COURSE) {
      if (obstacle.x < view.left - 3 || obstacle.x > view.right + 3 || run.broken.has(obstacle.id)) continue;
      ctx.save();
      ctx.translate(x(obstacle.x), y(terrainHeight(obstacle.x)));
      ctx.scale(scale, scale);
      drawObstacle(ctx, obstacle);
      ctx.restore();
    }

    const car = run.car;
    const carGround = terrainHeight(car.x);
    const gap = Math.max(0, car.y - carGround - 1);
    ctx.save();
    ctx.globalAlpha = Math.max(.17, .6 - gap * .12);
    ellipse(ctx, x(car.x), y(carGround) + scale * .06, scale * (2.47 + gap * .29), scale * .25, '#30232b');
    ctx.restore();
    this.drawParticles(view, true);
    ctx.save();
    ctx.translate(x(car.x), y(car.y));
    ctx.scale(scale, scale);
    drawVehicle(ctx, car, run.levels, run.boosting, input.throttle && run.fuel > 0, this.clock);
    ctx.restore();
    this.drawParticles(view, false);
    this.backdrop.grain(ctx, view);
    this.drawPopups(view);
  }

  private impact(event: Extract<GameEvent, { type: 'hit' }>): void {
    const { obstacle, intensity } = event;
    const y = terrainHeight(obstacle.x);
    this.popups.push({ x: obstacle.x, y: y + obstacle.height + 1.1, amount: obstacle.scrap, life: 1.35 });
    const count = Math.round(6 + 22 * intensity);
    for (let index = 0; index < count; index++) {
      const kind = index < count * .52 ? 'chip' : 'spark';
      const duration = .35 + Math.random() * .63;
      this.particles.push({
        x: obstacle.x + (Math.random() - .5) * obstacle.width,
        y: y + .15 + Math.random() * obstacle.height,
        vx: (-5 + Math.random() * 18) * (.4 + .6 * intensity), vy: 2 + Math.random() * 11 * intensity,
        life: duration, duration, color: kind === 'chip' ? obstacleColor[obstacle.kind] : '#ffe5a0',
        size: .05 + Math.random() * (kind === 'chip' ? .26 : .13), kind,
      });
    }
  }

  private landing({ x, y, intensity }: Extract<GameEvent, { type: 'landing' }>): void {
    const count = Math.round(20 * intensity);
    for (let index = 0; index < count; index++) {
      const duration = .25 + Math.random() * .28;
      this.particles.push({
        x: x + (Math.random() - .5) * .8, y: y + .14,
        vx: (Math.random() - .55) * 9 * intensity, vy: .8 + Math.random() * 5 * intensity,
        life: duration, duration, color: '#e9b483', size: .06 + intensity * .13, kind: 'chip',
      });
    }
  }

  private emitDust(wheel: Run['car']['rear'], budget: number): number {
    while (budget >= 1) {
      budget--;
      const duration = .62 + Math.random() * .57;
      this.particles.push({
        x: wheel.x - .38, y: wheel.y - .36 + Math.random() * .24,
        vx: -.8 - Math.random() * 4.3, vy: .25 + Math.random() * 1.1,
        life: duration, duration, color: Math.random() > .5 ? '#d58e61' : '#ebb078',
        size: .13 + Math.random() * .22, kind: 'dust',
      });
    }
    return budget;
  }

  private updateParticles(run: Run, active: boolean, dt: number): void {
    const { car } = run;
    if (active && (car.vx > 1 || run.boosting)) {
      const budget = dt * (10 + car.vx * 1.65);
      this.rearDust = car.rear.contact ? this.emitDust(car.rear, this.rearDust + budget * .65) : 0;
      this.frontDust = car.front.contact ? this.emitDust(car.front, this.frontDust + budget * .35) : 0;
    }
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.kind !== 'dust') particle.vy -= 17 * dt;
      particle.life -= dt;
    }
    this.particles = this.particles.filter(particle => particle.life > 0 && particle.y >= terrainHeight(particle.x) - .1);
    for (const popup of this.popups) {
      popup.y += dt * 1.35;
      popup.life -= dt;
    }
    this.popups = this.popups.filter(popup => popup.life > 0);
  }

  private drawParticles({ x, y, scale }: View, dust: boolean): void {
    const { ctx } = this;
    ctx.save();
    for (const particle of this.particles) {
      if ((particle.kind === 'dust') !== dust) continue;
      const progress = particle.life / particle.duration;
      const px = x(particle.x);
      const py = y(particle.y);
      ctx.globalAlpha = dust ? progress * .38 : Math.min(1, progress * 2.3);
      if (dust) {
        const radius = scale * (particle.size + (1 - progress) * .68);
        ellipse(ctx, px, py, radius * 1.55, radius * .62, particle.color);
      } else {
        const radius = scale * particle.size;
        polygon(ctx, [[px - radius, py], [px - radius * .12, py - radius], [px + radius, py - radius * .37], [px + radius * .28, py + radius]], particle.color);
      }
    }
    ctx.restore();
  }

  private drawPopups({ x, y }: View): void {
    const { ctx } = this;
    ctx.save();
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#563629';
    ctx.fillStyle = '#ffe3a3';
    for (const popup of this.popups) {
      ctx.globalAlpha = Math.min(1, popup.life * 2.5);
      const label = '+' + popup.amount + ' лом';
      ctx.strokeText(label, x(popup.x), y(popup.y));
      ctx.fillText(label, x(popup.x), y(popup.y));
    }
    ctx.restore();
  }
}

import { FINISH, INITIAL_X, MAX_FRAME_TIME, STEP, clamp, upgradeValue } from './config';
import { createCar, stepCar } from './physics';
import { generateObstacles, terrainHeight } from './terrain';
import type { Controls, Levels, Obstacle, Readout, Run, RunResult } from './types';

export const COURSE = generateObstacles();

export function createRun(levels: Levels): Run {
  const fuel = upgradeValue(levels, 'tank');
  const nitro = upgradeValue(levels, 'nitro');
  return {
    car: createCar(), fuel, maxFuel: fuel, nitro, maxNitro: nitro, boosting: false, levels: { ...levels },
    distance: 0, elapsed: 0, stalledFor: 0, lowFuel: false, broken: new Set(),
    hitScrap: 0, events: [], result: null,
  };
}

export function calculateReward(distance: number, hitScrap: number, hits: number, time: number, won: boolean): RunResult {
  const meters = Math.floor(clamp(distance, 0, FINISH));
  const routeScrap = Math.floor(meters * 0.18);
  const finishBonus = won ? 120 : 0;
  return { distance: meters, routeScrap, hitScrap, finishBonus, earned: routeScrap + hitScrap + finishBonus, hits, time, won };
}

function collide(run: Run, previousX: number, obstacles: readonly Obstacle[]): void {
  for (const obstacle of obstacles) {
    if (run.broken.has(obstacle.id)) continue;
    const frontReach = 2.2 + obstacle.width / 2;
    if (previousX > obstacle.x + frontReach || run.car.x < obstacle.x - frontReach) continue;
    const noseHeight = run.car.y + Math.sin(run.car.pitch) * 1.75;
    if (noseHeight - 0.52 > terrainHeight(obstacle.x) + obstacle.height || run.car.vx < 0.2) continue;
    run.broken.add(obstacle.id);
    run.hitScrap += obstacle.scrap;
    const protection = upgradeValue(run.levels, 'bumper') / 100;
    const speedLoss = run.car.vx * (0.25 + 0.025 * obstacle.height) * (1 - protection);
    const intensity = clamp(speedLoss / 8, .03, 1);
    run.car.vx -= speedLoss;
    run.car.angularVelocity += .45 * intensity;
    run.events.push({ type: 'hit', obstacle, intensity });
  }
}

export function stepRun(run: Run, input: Controls, dt = STEP, obstacles: readonly Obstacle[] = COURSE): void {
  if (run.result) return;
  const previousX = run.car.x;
  run.elapsed += dt;
  run.boosting = input.boost && run.fuel > 0 && run.nitro > 0;
  stepCar(run, input, dt);
  if (input.throttle || run.boosting) run.fuel = Math.max(0, run.fuel - dt * (run.boosting ? 1.45 : 1));
  if (run.boosting) run.nitro = Math.max(0, run.nitro - dt);

  if (!run.lowFuel && run.fuel < run.maxFuel * 0.2) {
    run.lowFuel = true;
    run.events.push({ type: 'low-fuel' });
  }

  // The starting line and the finish gate share the same route coordinates as the odometer.
  run.distance = clamp(run.car.x - INITIAL_X, 0, FINISH);
  collide(run, previousX, obstacles);
  run.stalledFor = run.fuel === 0 && run.car.vx < 0.55 ? run.stalledFor + dt : 0;
  const won = run.distance >= FINISH;
  if (won || run.stalledFor > 0.85) {
    run.result = calculateReward(run.distance, run.hitScrap, run.broken.size, run.elapsed, won);
    run.boosting = false;
    if (won) run.events.push({ type: 'finish' });
  }
}

export function createClock() {
  let remainder = 0;
  return {
    reset() { remainder = 0; },
    advance(frameTime: number, step: (dt: number) => void) {
      remainder += clamp(frameTime, 0, MAX_FRAME_TIME);
      while (remainder >= STEP) {
        step(STEP);
        remainder -= STEP;
      }
    },
  };
}

export function readout(run: Run): Readout {
  return {
    fuel: run.fuel / run.maxFuel, nitro: run.maxNitro ? run.nitro / run.maxNitro : 0,
    distance: Math.floor(run.distance), speed: Math.round(run.car.vx * 3.6), hitScrap: run.hitScrap, lowFuel: run.lowFuel,
  };
}

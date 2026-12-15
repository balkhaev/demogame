import { describe, expect, it } from 'vitest';
import { EMPTY_CONTROLS, FINISH, STEP, WHEEL_RADIUS } from './config';
import { calculateReward, createClock, createRun, stepRun } from './engine';
import { bankResult, buyUpgrade, freshProgress } from './storage';
import { generateObstacles, terrainHeight, terrainSlope } from './terrain';
import type { Controls, Levels, Obstacle } from './types';

const gas = { ...EMPTY_CONTROLS, throttle: true };

function simulate(levels: Levels, input: Controls = gas) {
  const run = createRun(levels);
  for (let frame = 0; frame < 60 / STEP && !run.result; frame++) {
    stepRun(run, input);
  }
  if (!run.result) throw new Error('The run did not settle');
  return run.result;
}

describe('canyon route', () => {
  it('is deterministic with flat endpoints, continuous slopes and four obstacle types', () => {
    const obstacles = generateObstacles();
    expect(obstacles).toEqual(generateObstacles());
    expect(new Set(obstacles.map(o => o.kind)).size).toBe(4);
    expect(terrainHeight(0)).toBe(0);
    expect(terrainHeight(FINISH + 4)).toBe(0);
    expect(terrainHeight(79)).toBeGreaterThan(5);
    expect(Math.abs(terrainSlope(54.001) - terrainSlope(53.999))).toBeLessThan(0.01);
    expect(obstacles.every((item, index) => item.x > (obstacles[index - 1]?.x ?? 0) && item.x < FINISH)).toBe(true);
  });

  it('clamps a long frame and keeps wheels above the surface across the full course', () => {
    const clock = createClock();
    let steps = 0;
    clock.advance(5, () => steps++);
    expect(steps).toBe(12);
    const run = createRun({ ...freshProgress().levels, tank: 2, engine: 2 });
    let aired = false;
    for (let frame = 0; frame < 60 / STEP && !run.result; frame++) {
      stepRun(run, gas);
      const { car } = run;
      for (const wheel of [car.front, car.rear]) {
        if (wheel.y < terrainHeight(wheel.x) + WHEEL_RADIUS - 0.00001) throw new Error('Wheel crossed the surface');
      }
      aired ||= !car.front.contact && !car.rear.contact;
    }
    expect(aired).toBe(true);
    expect(run.result?.won).toBe(true);
  });
});

describe('run economy', () => {
  it('burns fuel only under power, coasts at zero and pays once when stopped', () => {
    const run = createRun(freshProgress().levels);
    stepRun(run, EMPTY_CONTROLS);
    expect(run.fuel).toBe(run.maxFuel);
    stepRun(run, gas);
    expect(run.fuel).toBeLessThan(run.maxFuel);
    run.fuel = 0;
    run.car.vx = 9;
    stepRun(run, gas);
    expect(run.car.vx).toBeGreaterThan(0);
    expect(run.result).toBeNull();
    for (let frame = 0; frame < 1200 && !run.result; frame++) stepRun(run, gas);
    expect(run.result?.won).toBe(false);
    const result = run.result;
    stepRun(run, gas);
    expect(run.result).toBe(result);
    expect(run.fuel).toBe(0);
    expect(run.events.filter(event => event.type === 'low-fuel')).toHaveLength(1);
  });

  it('awards each obstacle once and retains more impact speed with a ram', () => {
    const crate: Obstacle = { id: 20, x: 7.5, kind: 'crate', width: 3, height: 2, scrap: 12 };
    const base = createRun(freshProgress().levels);
    const ram = createRun({ ...base.levels, bumper: 1 });
    for (const run of [base, ram]) {
      run.car.vx = 12;
      stepRun(run, gas, STEP, [crate]);
      expect(run.hitScrap).toBe(12);
      expect(run.events).toEqual([{ type: 'hit', obstacle: crate, intensity: expect.any(Number) }]);
    }
    expect(ram.car.vx).toBeGreaterThan(base.car.vx);
    expect(ram.events[0]).toMatchObject({ intensity: expect.any(Number) });
    const [baseHit] = base.events;
    const [ramHit] = ram.events;
    if (baseHit.type !== 'hit' || ramHit.type !== 'hit') throw new Error('Expected obstacle hits');
    expect(ramHit.intensity).toBeLessThan(baseHit.intensity);
    stepRun(base, gas, STEP, [crate]);
    expect(base.hitScrap).toBe(12);
  });

  it('uses the same fixed-step trajectory and peak height at 30, 60 and 120 Hz', () => {
    const runAt = (hz: number) => {
      const run = createRun({ ...freshProgress().levels, tank: 2, engine: 2, nitro: 2 });
      const clock = createClock();
      const sequence = [gas, { ...gas, boost: true }, EMPTY_CONTROLS,
        { ...EMPTY_CONTROLS, brake: true, tiltForward: true }, gas];
      let step = 0;
      let peak = run.car.y;
      const checkpoints: Array<{ distance: number; vx: number; y: number; peak: number }> = [];
      for (let frame = 1; frame <= hz * 10; frame++) {
        clock.advance(1 / hz, dt => {
          stepRun(run, sequence[Math.floor(step / 240)], dt);
          step++;
          peak = Math.max(peak, run.car.y);
        });
        if (frame % (hz * 2) === 0) checkpoints.push({ distance: run.distance, vx: run.car.vx, y: run.car.y, peak });
      }
      expect(step).toBe(1200);
      return checkpoints;
    };
    const at60 = runAt(60);
    expect(runAt(30)).toEqual(at60);
    expect(runAt(120)).toEqual(at60);
  });

  it.each(['crate', 'barrel', 'scrap', 'drone'] as const)('awards a %s once and ignores an overhead pass', kind => {
    const prototype = generateObstacles().find(obstacle => obstacle.kind === kind)!;
    const obstacle = { ...prototype, x: 6.3 };
    const approach = (vx: number, height: number) => {
      const run = createRun(freshProgress().levels);
      run.car.vx = vx;
      run.car.y += height;
      for (let step = 0; step < 15; step++) stepRun(run, gas, STEP, [obstacle]);
      return run;
    };
    const slow = approach(5, 0);
    const fast = approach(25, 0);
    const above = approach(25, 7);
    for (const run of [slow, fast]) {
      expect(run.hitScrap).toBe(obstacle.scrap);
      expect(run.events.filter(event => event.type === 'hit')).toHaveLength(1);
    }
    const [slowHit] = slow.events;
    const [fastHit] = fast.events;
    if (slowHit.type !== 'hit' || fastHit.type !== 'hit') throw new Error('Expected obstacle hits');
    expect(fastHit.intensity).toBeGreaterThan(slowHit.intensity);
    expect(above.hitScrap).toBe(0);
    expect(above.events.filter(event => event.type === 'hit')).toHaveLength(0);
  });

  it('uses the upgrade charge and extra fuel while boosting', () => {
    const run = createRun({ ...freshProgress().levels, nitro: 1 });
    stepRun(run, { ...gas, boost: true });
    expect(run.boosting).toBe(true);
    expect(run.nitro).toBeCloseTo(run.maxNitro - STEP);
    expect(run.fuel).toBeCloseTo(run.maxFuel - 1.45 * STEP);
  });

  it('lets the player stop and resume while there is fuel', () => {
    const run = createRun(freshProgress().levels);
    for (let frame = 0; frame < 160; frame++) stepRun(run, gas);
    const fuel = run.fuel;
    for (let frame = 0; frame < 1800; frame++) stepRun(run, { ...EMPTY_CONTROLS, brake: true });
    expect(run.result).toBeNull();
    expect(run.fuel).toBe(fuel);
    stepRun(run, gas);
    expect(run.car.vx).toBeGreaterThan(0);
  });

  it('itemizes distance, salvage and the finish bonus', () => {
    expect(calculateReward(1208, 24, 2, 39, true)).toEqual({
      distance: 1200, routeScrap: 216, hitScrap: 24, finishBonus: 120, earned: 360, hits: 2, time: 39, won: true,
    });
  });

  it('funds two purchases after the first run and reaches the gate in three runs', () => {
    const start = freshProgress();
    const first = simulate(start.levels);
    expect(first.won).toBe(false);
    expect(first.distance).toBeGreaterThanOrEqual(350);
    expect(first.distance).toBeLessThanOrEqual(550);
    expect(first.hits).toBeGreaterThan(3);
    expect(first.earned).toBeGreaterThanOrEqual(155);
    expect(first.earned).toBeLessThanOrEqual(220);

    const mid = buyUpgrade(buyUpgrade(bankResult(start, first), 'tank')!, 'engine')!;
    const second = simulate(mid.levels);
    expect(second.distance).toBeGreaterThan(first.distance + 220);
    const final = buyUpgrade(buyUpgrade(bankResult(mid, second), 'tank')!, 'engine')!;
    const third = simulate(final.levels);
    expect(third.won).toBe(true);
    expect(third.distance).toBe(FINISH);
  });
});

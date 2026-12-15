import { afterEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_CONTROLS as neutral, STEP, SUSPENSION_TRAVEL, WHEEL_RADIUS } from './config';
import { COURSE, createRun, stepRun } from './engine';
import { Renderer } from './renderer';
import { freshProgress } from './storage';
import { terrainHeight } from './terrain';
import type { Car, Controls, Run, Wheel } from './types';

const fixture = vi.hoisted(() => ({ height: undefined as ((x: number) => number) | undefined }));
vi.mock('./terrain', async importOriginal => {
  const actual = await importOriginal<typeof import('./terrain')>();
  return {
    ...actual,
    terrainHeight: (x: number) => fixture.height?.(x) ?? actual.terrainHeight(x),
    terrainSlope: (x: number) => fixture.height
      ? (fixture.height(x + .1) - fixture.height(x - .1)) / .2 : actual.terrainSlope(x),
  };
});

const gas = { ...neutral, throttle: true };
const brake = { ...neutral, brake: true };
const flat = () => 0;

afterEach(() => { fixture.height = undefined; });

function advance(run: Run, input: Controls, seconds: number, observe: (car: Car) => void = () => {}) {
  for (let tick = 0; tick < Math.round(seconds / STEP); tick++) {
    stepRun(run, input, STEP, []);
    observe(run.car);
  }
  return run;
}

function seed(vx: number, lift = 0, vy = 0): Run {
  const run = advance(createRun(freshProgress().levels), neutral, 2);
  run.car.vx = vx;
  run.car.vy = vy;
  run.car.y += lift;
  if (lift) {
    for (const wheel of [run.car.front, run.car.rear]) {
      wheel.contact = false;
      wheel.y += lift;
    }
  }
  return run;
}

function airborne(car: Car): boolean {
  return !car.rear.contact && !car.front.contact;
}

function circleGap(wheel: Wheel): number {
  let gap = Infinity;
  for (let i = -32; i <= 32; i++) {
    const dx = i * WHEEL_RADIUS / 32;
    const dy = Math.sqrt(Math.max(0, WHEEL_RADIUS ** 2 - dx ** 2));
    gap = Math.min(gap, wheel.y - dy - terrainHeight(wheel.x + dx));
  }
  return gap;
}

function courseFeature(profile: (x: number) => number) {
  fixture.height = profile;
  const run = seed(18);
  let minGap = Infinity;
  let bottomOut = 0;
  const flights: number[] = [];
  let flight = 0;
  let crossedWithIndependentTravel = false;
  let jumpPose: Run | undefined;
  advance(run, neutral, 3, car => {
    minGap = Math.min(minGap, circleGap(car.rear), circleGap(car.front));
    if (Math.max(car.rear.compression, car.front.compression) >= SUSPENSION_TRAVEL - 1e-8) bottomOut++;
    if (Math.abs(car.front.compression - car.rear.compression) > .05) crossedWithIndependentTravel = true;
    if (airborne(car)) {
      if (!flight && car.x >= 26) jumpPose = structuredClone(run);
      flight++;
    } else if (flight) {
      flights.push(flight);
      flight = 0;
    }
  });
  if (flight) flights.push(flight);
  return { minGap, bottomOut, flights, crossedWithIndependentTravel, jumpPose };
}

describe('buggy load and traction', () => {
  it('accelerates off the line and lifts the nose under power', () => {
    fixture.height = flat;
    const launch = advance(seed(0), gas, 2);
    expect(launch.car.vx).toBeGreaterThanOrEqual(12);
    expect(launch.car.vx).toBeLessThanOrEqual(16);
    const run = seed(10);
    const coasting = advance(structuredClone(run), neutral, .5);
    const driven = advance(run, gas, .5);
    const pitchDegrees = (driven.car.pitch - coasting.car.pitch) * 180 / Math.PI;
    expect(pitchDegrees).toBeGreaterThanOrEqual(1);
    expect(pitchDegrees).toBeLessThanOrEqual(5);
    expect(coasting.car.vx).toBeLessThan(10);
  });

  it('dives under braking, keeps the front tire planted and stops within 2–3.5 m', () => {
    fixture.height = flat;
    const run = seed(10);
    const startX = run.car.x;
    const coast = advance(structuredClone(run), neutral, .5);
    const checkFront = (car: Car) => expect(car.front.contact).toBe(true);
    advance(run, brake, .5, checkFront);
    const pitchDegrees = (run.car.pitch - coast.car.pitch) * 180 / Math.PI;
    expect(pitchDegrees).toBeGreaterThanOrEqual(-6);
    expect(pitchDegrees).toBeLessThanOrEqual(-1);
    advance(run, brake, .5, checkFront);
    expect(run.car.vx).toBe(0);
    expect(run.car.x - startX).toBeGreaterThanOrEqual(2);
    expect(run.car.x - startX).toBeLessThanOrEqual(3.5);
  });

  it('limits drive with a single contact and limits gas and nitro in the air', () => {
    fixture.height = flat;
    const driveGain = (rear: boolean, front: boolean, withBoost: boolean) => {
      const run = seed(10, rear || front ? 0 : 5);
      run.car.rear.contact = rear;
      run.car.front.contact = front;
      run.nitro = run.maxNitro = 6;
      const coast = advance(structuredClone(run), neutral, STEP);
      advance(run, { ...gas, boost: withBoost }, STEP);
      return (run.car.vx - coast.car.vx) / STEP;
    };
    const grounded = driveGain(true, true, false);
    for (const traction of [driveGain(true, false, false), driveGain(false, true, false)]) {
      expect(traction / grounded).toBeGreaterThanOrEqual(.25);
      expect(traction / grounded).toBeLessThanOrEqual(.85);
    }
    expect(driveGain(false, false, false) / grounded).toBeLessThanOrEqual(.10);
    const groundedBoost = driveGain(true, true, true);
    expect(groundedBoost).toBeGreaterThan(grounded);
    expect(driveGain(false, false, true) / groundedBoost).toBeLessThanOrEqual(.15);
  });

  it('pulls uphill while keeping at least 3 m/s² of acceleration difference across opposite grades', () => {
    const accelerate = (grade: number) => {
      fixture.height = x => grade * (x - 4);
      const run = seed(10);
      advance(run, gas, STEP);
      return (run.car.vx - 10) / STEP;
    };
    const uphill = accelerate(.35);
    const downhill = accelerate(-.35);
    expect(uphill).toBeGreaterThan(0);
    expect(downhill - uphill).toBeGreaterThanOrEqual(3);
  });
});

describe('contact presentation', () => {
  function makeRenderer(run: Run) {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    const noop = () => {};
    const context = new Proxy({}, {
      get: (_, property) => typeof property === 'string' && property.startsWith('create')
        ? () => ({ addColorStop: noop }) : noop,
    }) as CanvasRenderingContext2D;
    const renderer = new Renderer({} as HTMLCanvasElement, context);
    renderer.resize(1280, 720, 1);
    renderer.reset(run);
    return renderer;
  }

  afterEach(() => vi.unstubAllGlobals());

  it('widens the view at speed and neither shakes at rest nor drifts after an impact', () => {
    fixture.height = flat;
    const dt = 1 / 60;
    const run = seed(0);
    const renderer = makeRenderer(run);
    const draw = () => renderer.draw(run, 'driving', neutral, [], dt);
    const x = () => Number(Reflect.get(renderer, 'cameraX'));
    const y = () => Number(Reflect.get(renderer, 'cameraY'));
    const scale = () => Number(Reflect.get(renderer, 'cameraScale'));
    const initialX = x();
    for (let frame = 0; frame < 60; frame++) draw();
    expect(Math.hypot(x() - initialX, y()) * scale()).toBeLessThanOrEqual(.25);
    run.car.x += 10;
    run.car.y = 5.5;
    for (let frame = 1; frame <= 30; frame++) {
      draw();
      if (frame === 15) expect(x() - initialX).toBeGreaterThanOrEqual(9);
    }
    expect(y()).toBeGreaterThanOrEqual(.90 * (5.5 - 1.5) * .55);
    const visibleAhead = (vx: number) => {
      run.car.vx = vx;
      for (let frame = 0; frame < 120; frame++) {
        run.car.x += vx * dt;
        draw();
      }
      return { distance: 1280 * .71 / scale() + x() - run.car.x, pxPerMeter: scale() };
    };
    const slow = visibleAhead(10);
    const fast = visibleAhead(38);
    expect(fast.distance).toBeGreaterThanOrEqual(29);
    expect(fast.distance - slow.distance).toBeGreaterThanOrEqual(3);
    expect(fast.pxPerMeter / slow.pxPerMeter).toBeGreaterThanOrEqual(.85);
    expect(fast.pxPerMeter / slow.pxPerMeter).toBeLessThanOrEqual(.95);
    const control = makeRenderer(run);
    renderer.reset(run);
    renderer.draw(run, 'driving', neutral, [{ type: 'hit', obstacle: COURSE[0], intensity: 1 }], dt);
    control.draw(run, 'driving', neutral, [], dt);
    expect(x()).toBe(Reflect.get(control, 'cameraX'));
    expect(y()).toBe(Reflect.get(control, 'cameraY'));
  });

  it('emits front-wheel dust only with contact and scales obstacle and landing bursts', () => {
    fixture.height = flat;
    const run = seed(20);
    const renderer = makeRenderer(run);
    const particles = () => Reflect.get(renderer, 'particles') as Array<{ kind: string }>;
    run.car.rear.contact = false;
    for (let frame = 0; frame < 60; frame++) renderer.draw(run, 'driving', neutral, [], 1 / 60);
    expect(particles().some(particle => particle.kind === 'dust')).toBe(true);
    renderer.reset(run);
    run.car.front.contact = false;
    for (let frame = 0; frame < 60; frame++) renderer.draw(run, 'driving', neutral, [], 1 / 60);
    expect(particles()).toHaveLength(0);
    const hit = (intensity: number) => {
      renderer.reset(run);
      renderer.draw(run, 'driving', neutral, [{ type: 'hit', obstacle: COURSE[0], intensity }], 0);
      return particles().length;
    };
    const land = (intensity: number) => {
      renderer.reset(run);
      renderer.draw(run, 'driving', neutral, [{ type: 'landing', x: run.car.x, y: 0, intensity }], 0);
      return particles().length;
    };
    expect(hit(.92)).toBeGreaterThanOrEqual(1.5 * hit(.18));
    expect(land(.85)).toBeGreaterThanOrEqual(2 * land(.25));
  });
});

describe('suspension, jumping and landings', () => {
  it('tracks a raised seam with independent travel and without launching the chassis', () => {
    const seam = courseFeature(x => x >= 20 ? .18 : 0);
    expect(seam.minGap).toBeGreaterThanOrEqual(-.05);
    expect(seam.flights.reduce((sum, steps) => sum + steps, 0)).toBeLessThanOrEqual(1);
    expect(seam.crossedWithIndependentTravel).toBe(true);
  });

  it('holds a rounded bump to a single brief float and a limited stroke', () => {
    const bump = courseFeature(x => x >= 20 && x <= 24 ? .225 * (1 - Math.cos((x - 20) * Math.PI / 2)) : 0);
    expect(bump.minGap).toBeGreaterThanOrEqual(-.03);
    expect(bump.flights).toHaveLength(1);
    expect(bump.flights[0] * STEP).toBeLessThanOrEqual(.18);
    expect(bump.bottomOut).toBeLessThanOrEqual(3);
  });

  it('keeps real track contacts within the tire envelope and finishes upright', () => {
    const run = createRun({ ...freshProgress().levels, tank: 2, engine: 2 });
    const violations = { front: 0, rear: 0 };
    let steps = 0;
    let clip = 0;
    let consecutiveAtStop = 0;
    let longestAtStop = 0;
    while (!run.result && steps < 60 / STEP) {
      stepRun(run, gas);
      steps++;
      for (const axle of ['rear', 'front'] as const) {
        const wheel = run.car[axle];
        const gap = circleGap(wheel);
        clip = Math.max(clip, -gap);
        if (wheel.contact && gap > .03) violations[axle]++;
      }
      const { front, rear } = run.car;
      consecutiveAtStop = Math.max(front.compression, rear.compression) >= SUSPENSION_TRAVEL - 1e-8
        ? consecutiveAtStop + 1 : 0;
      longestAtStop = Math.max(longestAtStop, consecutiveAtStop);
      if (Math.abs(run.car.pitch) > Math.PI / 3) throw new Error('Chassis exceeded 60 degrees');
    }
    expect(clip).toBeLessThanOrEqual(.03);
    expect(violations.front / steps).toBeLessThanOrEqual(.01);
    expect(violations.rear / steps).toBeLessThanOrEqual(.01);
    expect(longestAtStop * STEP).toBeLessThanOrEqual(.17);
    expect(run.result?.won).toBe(true);
  });

  it('jumps past the crest and responds in opposite directions to Q and E', () => {
    const ramp = courseFeature(x => x < 20 ? 0 : x < 26 ? .5 * (x - 20) : x < 36 ? 3 - .3 * (x - 26) : 0);
    const duration = Math.max(...ramp.flights) * STEP;
    expect(duration).toBeGreaterThanOrEqual(.30);
    expect(duration).toBeLessThanOrEqual(.75);
    if (!ramp.jumpPose) throw new Error('Expected a jump beyond the crest');
    const baseline = advance(structuredClone(ramp.jumpPose), neutral, .2);
    const back = advance(structuredClone(ramp.jumpPose), { ...neutral, tiltBack: true }, .2);
    const forward = advance(ramp.jumpPose, { ...neutral, tiltForward: true }, .2);
    expect(airborne(baseline.car)).toBe(true);
    for (const radians of [back.car.pitch - baseline.car.pitch, baseline.car.pitch - forward.car.pitch]) {
      const degrees = radians * 180 / Math.PI;
      expect(degrees).toBeGreaterThanOrEqual(3);
      expect(degrees).toBeLessThanOrEqual(10);
    }
  });

  it('preserves momentum on a soft landing and absorbs a hard landing without another flight', () => {
    fixture.height = flat;
    const land = (vy: number) => {
      const run = seed(15, .55, vy);
      let beforeVx = 0;
      for (let tries = 0; tries < 120 && airborne(run.car); tries++) {
        beforeVx = run.car.vx;
        advance(run, neutral, STEP);
      }
      expect(airborne(run.car)).toBe(false);
      let peakChange = 0;
      let bottomOut = 0;
      for (let i = 0; i < 30; i++) {
        const previousVy = run.car.vy;
        advance(run, neutral, STEP);
        peakChange = Math.max(peakChange, Math.abs(run.car.vy - previousVy));
        if (Math.max(run.car.rear.compression, run.car.front.compression) >= SUSPENSION_TRAVEL - 1e-8) bottomOut++;
        expect(airborne(run.car)).toBe(false);
      }
      const events = run.events.filter(event => event.type === 'landing');
      expect(events).toHaveLength(1);
      return { speedRatio: run.car.vx / beforeVx, peakChange, bottomOut, intensity: events[0].intensity };
    };
    const soft = land(-.5);
    const hard = land(-12);
    expect(soft.speedRatio).toBeGreaterThanOrEqual(.94);
    expect(soft.bottomOut).toBe(0);
    expect(hard.speedRatio).toBeGreaterThanOrEqual(.84);
    expect(hard.speedRatio).toBeLessThanOrEqual(.92);
    expect(hard.peakChange).toBeLessThanOrEqual(6);
    expect(hard.intensity).toBeGreaterThanOrEqual(2 * soft.intensity);
  });
});

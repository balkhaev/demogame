import { AXLE_OFFSET, INITIAL_X, SUSPENSION_TRAVEL, WHEEL_BASE, WHEEL_RADIUS, clamp, upgradeValue } from './config';
import { terrainHeight, terrainSlope } from './terrain';
import type { Car, Controls, Run, Wheel } from './types';

const GRAVITY = 23;
const HALF_BASE = WHEEL_BASE / 2;
const SPRING_RATE = 170;
const COMPRESSION_DAMPING = 9;
const REBOUND_DAMPING = 26;
const MAX_SUPPORT_ACCELERATION = 690;
const CONTACT_TOLERANCE = .012;
const SUSPENSION_DROOP = .11;

// The hub must clear the highest point under the full tire, including at a ledge.
const tireContour = Array.from({ length: 33 }, (_, i) => {
  const x = (i - 16) * WHEEL_RADIUS / 16;
  return { x, depth: Math.sqrt(Math.max(0, WHEEL_RADIUS ** 2 - x ** 2)) };
});

interface Axle {
  x: number;
  y: number;
  floor: number;
  compression: number;
  lever: number;
}

function axleAt(car: Pick<Car, 'x' | 'y' | 'pitch'>, offset: number): Axle {
  const sin = Math.sin(car.pitch);
  const cos = Math.cos(car.pitch);
  const lever = offset * cos + AXLE_OFFSET * sin;
  const x = car.x + lever;
  const y = car.y + offset * sin - AXLE_OFFSET * cos;
  let floor = -Infinity;
  for (const point of tireContour) floor = Math.max(floor, terrainHeight(x + point.x) + point.depth);
  return { x, y, floor, compression: floor - y, lever };
}

function wheelAt(axle: Axle): Wheel {
  const y = Math.max(axle.floor, axle.y - SUSPENSION_DROOP);
  return {
    x: axle.x,
    y,
    contact: y - axle.floor <= CONTACT_TOLERANCE,
    compression: clamp(axle.compression, -SUSPENSION_DROOP, SUSPENSION_TRAVEL),
  };
}

function support(axle: Axle, car: Car, roadVelocity: number): number {
  if (axle.compression <= 0) return 0;
  const axleVelocity = car.vy + car.angularVelocity * axle.lever;
  const closingSpeed = roadVelocity - axleVelocity;
  const bumpStop = Math.max(0, axle.compression - SUSPENSION_TRAVEL * .78);
  const damping = closingSpeed >= 0 ? COMPRESSION_DAMPING : REBOUND_DAMPING;
  // Limit rebound tension as the wheel unloads.
  return Math.max(-35, axle.compression * SPRING_RATE + bumpStop * 1400 + closingSpeed * damping);
}

export function createCar(): Car {
  const x = INITIAL_X;
  const pitch = Math.atan(terrainSlope(x));
  const pose = { x, y: terrainHeight(x) + WHEEL_RADIUS + AXLE_OFFSET, pitch };
  return {
    ...pose, vx: 0, vy: 0, angularVelocity: 0, rotation: 0,
    rear: wheelAt(axleAt(pose, -HALF_BASE)), front: wheelAt(axleAt(pose, HALF_BASE)),
  };
}

export function stepCar(run: Run, input: Controls, dt: number): void {
  const { car } = run;
  const grip = Math.min(1, .74 * Number(car.rear.contact) + .74 * Number(car.front.contact));
  const grounded = grip > 0;
  const slope = terrainSlope(car.x);
  const throttle = Number(input.throttle && run.fuel > 0);
  const boost = Number(run.boosting);
  const topSpeed = upgradeValue(run.levels, 'engine');
  const thrust = 9.5 + run.levels.engine * 3.75;
  const drive = throttle * thrust * (grounded ? grip : .075) + boost * 15 * (grounded ? grip : .10);
  const brake = input.brake && grounded ? 16 : 0;
  const friction = grounded ? 1.65 + Math.min(car.vx, 15) * .095 : .42 + car.vx * .029;
  const grade = grounded && (car.vx > .1 || throttle) ? -6.2 * slope : 0;
  const acceleration = drive + grade - brake - friction;
  const speedLimit = topSpeed + 11 * boost;
  car.vx = clamp(car.vx + (car.vx > speedLimit ? Math.min(-friction, acceleration) : acceleration) * dt,
    0, Math.max(car.vx, speedLimit));
  car.x += car.vx * dt;
  car.rotation += car.vx * dt / WHEEL_RADIUS;

  const rear = axleAt(car, -HALF_BASE);
  const front = axleAt(car, HALF_BASE);
  const rearSlope = terrainSlope(rear.x);
  const frontSlope = terrainSlope(front.x);
  // Follow the shared grade while limiting the damping response to a local edge.
  const sharedSlope = rearSlope > 0 && frontSlope > 0 ? Math.min(rearSlope, frontSlope)
    : rearSlope < 0 && frontSlope < 0 ? Math.max(rearSlope, frontSlope) : 0;
  const sharedRoadSpeed = car.vx * sharedSlope;
  const rearRoadSpeed = sharedRoadSpeed + clamp(car.vx * (rearSlope - sharedSlope), -8, 8) * .40;
  const frontRoadSpeed = sharedRoadSpeed + clamp(car.vx * (frontSlope - sharedSlope), -8, 8) * .40;
  const rearSupport = support(rear, car, rearRoadSpeed);
  const frontSupport = support(front, car, frontRoadSpeed);
  const groundAngle = Math.atan2(front.floor - rear.floor, WHEEL_BASE);
  const tilt = Number(input.tiltBack) - Number(input.tiltForward);
  if (grounded) {
    const weightTransfer = clamp((drive - brake) * .006, -.105, .09);
    const targetPitch = groundAngle + weightTransfer + tilt * .075;
    const axleTorque = clamp((frontSupport - rearSupport) * .055, -7, 7);
    car.angularVelocity += ((targetPitch - car.pitch) * 64 - car.angularVelocity * 12 + axleTorque) * dt;
  } else {
    const airTilt = Number(input.tiltBack || input.brake) - Number(input.tiltForward);
    car.angularVelocity += (airTilt * 3.8 - car.pitch * 2.4 - car.angularVelocity * 2.25) * dt;
  }
  car.pitch = clamp(car.pitch + car.angularVelocity * dt, -.91, .91);

  const incomingVy = car.vy;
  car.vy += (Math.min(MAX_SUPPORT_ACCELERATION, rearSupport + frontSupport) - GRAVITY) * dt;
  car.y += car.vy * dt;
  const nextRear = axleAt(car, -HALF_BASE);
  const nextFront = axleAt(car, HALF_BASE);
  // Correct travel at the stop without adding an instantaneous velocity kick.
  const correction = Math.max(0, nextRear.compression - SUSPENSION_TRAVEL, nextFront.compression - SUSPENSION_TRAVEL);
  car.y += correction;
  for (const axle of [nextRear, nextFront]) {
    axle.y += correction;
    axle.compression -= correction;
  }
  car.rear = wheelAt(nextRear);
  car.front = wheelAt(nextFront);

  if (!grounded && (car.rear.contact || car.front.contact)) {
    const activeAxle = nextFront.compression >= nextRear.compression ? nextFront : nextRear;
    const roadVelocity = car.vx * terrainSlope(activeAxle.x);
    const impactSpeed = roadVelocity - incomingVy - car.angularVelocity * activeAxle.lever;
    if (impactSpeed > 1.4) {
      car.vx *= 1 - clamp((impactSpeed - 5) * .0105, 0, .15);
      run.events.push({
        type: 'landing', x: activeAxle.x, y: activeAxle.floor - WHEEL_RADIUS,
        intensity: clamp(impactSpeed / 14, .06, 1),
      });
    }
  }
}

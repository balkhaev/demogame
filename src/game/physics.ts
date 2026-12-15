import { AXLE_OFFSET, INITIAL_X, SUSPENSION_TRAVEL, WHEEL_BASE, WHEEL_RADIUS, clamp, upgradeValue } from './config';
import { terrainHeight, terrainSlope } from './terrain';
import type { Car, Controls, Run, Wheel } from './types';

const GRAVITY = 23;
const HALF_BASE = WHEEL_BASE / 2;

function wheelAt(car: Pick<Car, 'x' | 'y' | 'pitch'>, offset: number): Wheel {
  const x = car.x + offset * Math.cos(car.pitch) + AXLE_OFFSET * Math.sin(car.pitch);
  const restY = car.y + offset * Math.sin(car.pitch) - AXLE_OFFSET * Math.cos(car.pitch);
  const floor = terrainHeight(x) + WHEEL_RADIUS;
  return { x, y: Math.max(floor, restY), contact: restY <= floor + 0.075 };
}

export function createCar(): Car {
  const x = INITIAL_X;
  const pitch = Math.atan(terrainSlope(x));
  const pose = { x, y: terrainHeight(x) + WHEEL_RADIUS + AXLE_OFFSET, pitch };
  return {
    ...pose, vx: 0, vy: 0, angularVelocity: 0, rotation: 0,
    rear: wheelAt(pose, -HALF_BASE), front: wheelAt(pose, HALF_BASE),
  };
}

function suspensionGap(car: Car, offset: number): number {
  const x = car.x + offset * Math.cos(car.pitch) + AXLE_OFFSET * Math.sin(car.pitch);
  const restY = car.y + offset * Math.sin(car.pitch) - AXLE_OFFSET * Math.cos(car.pitch);
  return terrainHeight(x) + WHEEL_RADIUS - restY;
}

export function stepCar(run: Run, input: Controls, dt: number): void {
  const { car } = run;
  const grounded = car.rear.contact || car.front.contact;
  const slope = terrainSlope(car.x);
  const throttle = Number(input.throttle && run.fuel > 0);
  const boost = Number(run.boosting);
  const topSpeed = upgradeValue(run.levels, 'engine');
  const traction = grounded ? 1 : 0.34;
  const thrust = 9.5 + run.levels.engine * 2.2;
  const brake = input.brake && grounded ? 16 : 0;
  const friction = (grounded ? 1.65 : 0.42) + car.vx * (grounded ? 0.095 : 0.029);
  const grade = grounded && (car.vx > 0.1 || throttle) ? -6.2 * slope : 0;
  const acceleration = traction * (throttle * thrust + boost * 15) + grade - brake - friction;
  const speedLimit = topSpeed + 11 * boost;
  car.vx = clamp(car.vx + (car.vx > speedLimit ? Math.min(-friction, acceleration) : acceleration) * dt,
    0, Math.max(car.vx, speedLimit));
  car.x += car.vx * dt;
  car.rotation += car.vx * dt / WHEEL_RADIUS;

  const back = input.tiltBack || input.brake;
  const forward = input.tiltForward;
  const tilt = Number(back) - Number(forward);
  const groundAngle = Math.atan2(terrainHeight(car.x + HALF_BASE) - terrainHeight(car.x - HALF_BASE), WHEEL_BASE);
  if (grounded) {
    car.angularVelocity += ((groundAngle + 0.1 * tilt - car.pitch) * 55 - car.angularVelocity * 10) * dt;
  } else {
    car.angularVelocity += (tilt * 3.2 - car.pitch * 2.4 - car.angularVelocity * 2.25) * dt;
  }
  car.pitch = clamp(car.pitch + car.angularVelocity * dt, -0.91, 0.91);

  const compression = Math.max(0, suspensionGap(car, -HALF_BASE), suspensionGap(car, HALF_BASE));
  const roadVelocity = car.vx * slope;
  const spring = compression > 0 ? Math.max(0, compression * 235 - (car.vy - roadVelocity) * 17) : 0;
  car.vy += (spring - GRAVITY) * dt;
  car.y += car.vy * dt;

  const penetration = Math.max(suspensionGap(car, -HALF_BASE), suspensionGap(car, HALF_BASE));
  if (penetration > SUSPENSION_TRAVEL) {
    car.y += penetration - SUSPENSION_TRAVEL;
    car.vy = Math.max(car.vy, roadVelocity - 1.3);
  }

  car.rear = wheelAt(car, -HALF_BASE);
  car.front = wheelAt(car, HALF_BASE);
}

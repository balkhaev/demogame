export type UpgradeKey = 'tank' | 'engine' | 'bumper' | 'nitro';
export type Levels = Record<UpgradeKey, number>;

export interface Progress {
  scrap: number;
  best: number;
  runs: number;
  wins: number;
  muted: boolean;
  levels: Levels;
}

export type ObstacleKind = 'crate' | 'barrel' | 'scrap' | 'drone';

export interface Obstacle {
  id: number;
  x: number;
  kind: ObstacleKind;
  width: number;
  height: number;
  scrap: number;
}

export interface Controls {
  throttle: boolean;
  brake: boolean;
  tiltBack: boolean;
  tiltForward: boolean;
  boost: boolean;
}

export interface Wheel {
  x: number;
  y: number;
  contact: boolean;
  compression: number;
}

export interface Car {
  x: number;
  y: number;
  vx: number;
  vy: number;
  pitch: number;
  angularVelocity: number;
  rear: Wheel;
  front: Wheel;
  rotation: number;
}

export interface RunResult {
  distance: number;
  routeScrap: number;
  hitScrap: number;
  finishBonus: number;
  earned: number;
  hits: number;
  time: number;
  won: boolean;
}

export type Phase = 'start' | 'driving' | 'summary' | 'garage' | 'victory';
export type GameEvent =
  | { type: 'hit'; obstacle: Obstacle; intensity: number }
  | { type: 'landing'; x: number; y: number; intensity: number }
  | { type: 'low-fuel' }
  | { type: 'finish' };

export interface Run {
  car: Car;
  fuel: number;
  maxFuel: number;
  nitro: number;
  maxNitro: number;
  boosting: boolean;
  levels: Levels;
  distance: number;
  elapsed: number;
  stalledFor: number;
  lowFuel: boolean;
  broken: Set<number>;
  hitScrap: number;
  events: GameEvent[];
  result: RunResult | null;
}

export interface Readout {
  fuel: number;
  nitro: number;
  distance: number;
  speed: number;
  hitScrap: number;
  lowFuel: boolean;
}

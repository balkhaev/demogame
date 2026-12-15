import type { Controls, Levels, UpgradeKey } from './types';

export const FINISH = 1200;
export const STEP = 1 / 120;
export const MAX_FRAME_TIME = 0.1;
export const WHEEL_BASE = 3.25;
export const WHEEL_RADIUS = 0.58;
export const AXLE_OFFSET = 0.47;
export const SUSPENSION_TRAVEL = 0.28;
export const INITIAL_X = 4;
export const EMPTY_CONTROLS: Controls = {
  throttle: false, brake: false, tiltBack: false, tiltForward: false, boost: false,
};

export const UPGRADES = [
  { key: 'tank', name: 'Бак топлива', detail: 'Больше топлива на каждый выезд.', costs: [85, 145], values: [16, 25, 38], unit: ' с тяги' },
  { key: 'engine', name: 'Двигатель', detail: 'Больше тяги на подъёмах и выше скорость.', costs: [70, 130], values: [28, 33, 38], unit: ' м/с' },
  { key: 'bumper', name: 'Таран', detail: 'Меньше потерь скорости при ударах.', costs: [60, 110], values: [0, 38, 65], unit: '%' },
  { key: 'nitro', name: 'Нитро', detail: 'Короткий рывок по кнопке Boost.', costs: [65, 120], values: [0, 3.5, 6], unit: ' с' },
] as const satisfies readonly {
  key: UpgradeKey; name: string; detail: string; costs: readonly number[]; values: readonly number[]; unit: string;
}[];

export function upgradeFor(key: UpgradeKey) {
  return UPGRADES.find(upgrade => upgrade.key === key)!;
}

export function upgradeValue(levels: Levels, key: UpgradeKey): number {
  return upgradeFor(key).values[levels[key]];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

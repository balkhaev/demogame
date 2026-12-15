import { FINISH } from './config';
import type { Obstacle, ObstacleKind } from './types';

interface Rise {
  center: number;
  radius: number;
  height: number;
}

const rises: Rise[] = [
  { center: 79, radius: 25, height: 6 },
  { center: 194, radius: 21, height: 7 },
  { center: 315, radius: 28, height: 9 },
  { center: 443, radius: 20, height: 6 },
  { center: 558, radius: 30, height: 11 },
  { center: 699, radius: 21, height: 7 },
  { center: 796, radius: 23, height: 8 },
  { center: 913, radius: 33, height: 11 },
  { center: 1014, radius: 24, height: 8 },
  { center: 1107, radius: 28, height: 9 },
];

export function terrainHeight(x: number): number {
  const edge = Math.min(1, Math.max(0, x) / 22, Math.max(0, FINISH - x) / 36);
  const ease = edge * edge * (3 - 2 * edge);
  let y = ease * (3.4 * Math.sin(x / 31) + 1.8 * Math.sin(x / 13) + 0.42 * Math.sin(x / 5.6));
  for (const rise of rises) {
    const delta = Math.abs(x - rise.center) / rise.radius;
    if (delta < 1) y += rise.height * (1 + Math.cos(Math.PI * delta)) / 2;
  }
  return y;
}

export function terrainSlope(x: number): number {
  return (terrainHeight(x + 0.1) - terrainHeight(x - 0.1)) / 0.2;
}

export function noise(seed: number): number {
  const value = Math.sin(seed * 127.1 + 31.7) * 43758.5453;
  return value - Math.floor(value);
}

const prototypes: Record<ObstacleKind, Omit<Obstacle, 'id' | 'x' | 'kind'>> = {
  crate: { width: 1.8, height: 1.75, scrap: 12 },
  barrel: { width: 1.25, height: 1.85, scrap: 15 },
  scrap: { width: 2.4, height: 2.1, scrap: 21 },
  drone: { width: 2.8, height: 1.35, scrap: 18 },
};

export function generateObstacles(): Obstacle[] {
  const kinds: ObstacleKind[] = ['crate', 'barrel', 'scrap', 'drone', 'barrel', 'crate', 'drone', 'scrap'];
  const spots = [22, 56, 103, 148, 181, 227, 269, 299, 358, 402, 425, 480, 519, 592, 631, 660,
    730, 767, 837, 864, 889, 945, 971, 1047, 1070, 1143, 1172];
  return spots.map((x, id) => {
    const kind = kinds[id % kinds.length];
    return { id, x, kind, ...prototypes[kind] };
  });
}

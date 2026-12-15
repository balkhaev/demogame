import { FINISH, UPGRADES, clamp, upgradeFor } from './config';
import type { Progress, RunResult, UpgradeKey } from './types';

export const STORAGE_KEY = 'rust-runner-v1';

type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function freshProgress(muted = false): Progress {
  return { scrap: 0, best: 0, runs: 0, wins: 0, muted, levels: { tank: 0, engine: 0, bumper: 0, nitro: 0 } };
}

function browserStorage(): StoragePort | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function counter(value: unknown, limit = Number.MAX_SAFE_INTEGER): number {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(Math.floor(value), 0, limit) : 0;
}

export function loadProgress(storage = browserStorage()): Progress {
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return freshProgress();
    const progress = freshProgress(saved.muted === true);
    for (const upgrade of UPGRADES) {
      progress.levels[upgrade.key] = counter(saved.levels?.[upgrade.key], upgrade.costs.length);
    }
    return {
      ...progress,
      scrap: counter(saved.scrap),
      best: counter(saved.best, FINISH),
      runs: counter(saved.runs),
      wins: counter(saved.wins),
    };
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress: Progress, storage = browserStorage()): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // The current session can still keep playing when storage is disabled.
  }
}

export function resetProgress(storage = browserStorage()): Progress {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // The caller still receives a fresh in-memory profile.
  }
  return freshProgress();
}

export function buyUpgrade(progress: Progress, key: UpgradeKey): Progress | null {
  const costs: readonly number[] = upgradeFor(key).costs;
  const level = progress.levels[key];
  const price = costs[level];
  if (price === undefined || progress.scrap < price) return null;
  return { ...progress, scrap: progress.scrap - price, levels: { ...progress.levels, [key]: level + 1 } };
}

export function bankResult(progress: Progress, result: RunResult): Progress {
  return {
    ...progress,
    scrap: progress.scrap + result.earned,
    best: Math.max(progress.best, result.distance),
    wins: progress.wins + Number(result.won),
  };
}

import { describe, expect, it } from 'vitest';
import { STORAGE_KEY, buyUpgrade, freshProgress, loadProgress, resetProgress, saveProgress } from './storage';

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const data = new Map<string, string>();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
    removeItem: key => { data.delete(key); },
  };
}

describe('garage and persistence', () => {
  it('rejects unaffordable upgrades and buys immutably up to the cap', () => {
    expect(buyUpgrade(freshProgress(), 'tank')).toBeNull();
    const original = { ...freshProgress(), scrap: 500 };
    const first = buyUpgrade(original, 'tank')!;
    const second = buyUpgrade(first, 'tank')!;
    expect(original.levels.tank).toBe(0);
    expect(first.scrap).toBe(415);
    expect(second.scrap).toBe(270);
    expect(second.levels.tank).toBe(2);
    expect(buyUpgrade(second, 'tank')).toBeNull();
  });

  it('round-trips an upgraded profile and removes it on reset', () => {
    const storage = memoryStorage();
    const progress = { ...freshProgress(true), scrap: 490, runs: 2, best: 783 };
    const upgraded = buyUpgrade(progress, 'nitro')!;
    saveProgress(upgraded, storage);
    expect(loadProgress(storage)).toEqual(upgraded);
    expect(resetProgress(storage)).toEqual(freshProgress());
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles malformed, old and unavailable storage', () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, '{ broken');
    expect(loadProgress(storage)).toEqual(freshProgress());
    storage.setItem(STORAGE_KEY, JSON.stringify({ scrap: -5, best: 2000, levels: { tank: 8, engine: 1.9 } }));
    expect(loadProgress(storage)).toEqual({ ...freshProgress(), best: 1200, levels: { tank: 2, engine: 1, bumper: 0, nitro: 0 } });
    expect(loadProgress()).toEqual(freshProgress());
  });
});

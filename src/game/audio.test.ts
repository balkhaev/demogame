import { describe, expect, it, vi } from 'vitest';
import { GameAudio } from './audio';

describe('procedural audio', () => {
  it('keeps every game event safe without Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined);
    try {
      expect(() => {
        const audio = new GameAudio();
        audio.unlock();
        audio.drive(20, true, true);
        audio.hit();
        audio.buy();
        audio.lowFuel();
        audio.finish();
        audio.setMuted(true);
        audio.close();
      }).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

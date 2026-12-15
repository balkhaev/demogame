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
        audio.hit(.7);
        audio.land(.8);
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

  it('scales obstacle and landing envelopes with their contact strength', () => {
    const peaks: number[] = [];
    const createNode = () => ({
      gain: {
        value: 0,
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: (value: number) => { if (value > .001) peaks.push(value); },
      },
      frequency: { value: 0 },
      connect: <T>(next: T) => next,
      start: vi.fn(),
      stop: vi.fn(),
    });
    vi.stubGlobal('AudioContext', class {
      state = 'running';
      currentTime = 0;
      sampleRate = 48000;
      destination = {};
      createGain = createNode;
      createBiquadFilter = createNode;
      createOscillator = createNode;
      createBufferSource = createNode;
      createBuffer = (_channels: number, size: number) => ({ getChannelData: () => new Float32Array(size) });
      close = () => Promise.resolve();
    });
    try {
      const audio = new GameAudio();
      audio.unlock();
      audio.hit(.18);
      audio.hit(.92);
      audio.land(.25);
      audio.land(.85);
      const [slow, fast, soft, hard] = peaks;
      expect(peaks).toHaveLength(4);
      expect(fast).toBeGreaterThanOrEqual(1.5 * slow);
      expect(hard).toBeGreaterThanOrEqual(2 * soft);
      audio.close();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

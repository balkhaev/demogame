import { GameAudio } from './audio';
import { EMPTY_CONTROLS } from './config';
import { createClock, createRun, readout, stepRun } from './engine';
import { bankResult, buyUpgrade, loadProgress, resetProgress, saveProgress } from './storage';
import type { Controls, GameEvent, Phase, Progress, Readout, RunResult, UpgradeKey } from './types';

const KEY_CONTROLS: Partial<Record<string, readonly (keyof Controls)[]>> = {
  KeyD: ['throttle'], KeyW: ['throttle'], ArrowUp: ['throttle'], ArrowRight: ['throttle', 'tiltForward'],
  KeyA: ['brake'], ArrowLeft: ['brake'], KeyQ: ['tiltBack'], KeyE: ['tiltForward'],
  Space: ['boost'], ShiftLeft: ['boost'], ShiftRight: ['boost'],
};

interface Snapshot {
  phase: Phase;
  progress: Progress;
  meter: Readout;
  result: RunResult | null;
}

export class GameSession {
  private audio = new GameAudio();
  private clock = createClock();
  private keys = new Set<string>();
  private pointers = new Map<number, keyof Controls>();
  private listeners = new Set<() => void>();
  private refreshIn = 0;
  private returningTo: 'start' | 'summary' = 'start';
  private progress = loadProgress();
  private state: Snapshot;
  phase: Phase = 'start';
  run = createRun(this.progress.levels);
  input = { ...EMPTY_CONTROLS };

  constructor() {
    this.audio.setMuted(this.progress.muted);
    this.state = { phase: this.phase, progress: this.progress, meter: readout(this.run), result: null };
  }

  getSnapshot = (): Snapshot => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private publish(): void {
    this.state = { phase: this.phase, progress: this.progress, meter: readout(this.run), result: this.run.result };
    for (const listener of this.listeners) listener();
  }

  private persist(progress: Progress): void {
    this.progress = progress;
    saveProgress(progress);
    this.publish();
  }

  private gatherInput(): void {
    const input = { ...EMPTY_CONTROLS };
    for (const key of this.keys) {
      for (const action of KEY_CONTROLS[key] ?? []) input[action] = true;
    }
    for (const action of this.pointers.values()) input[action] = true;
    this.input = input;
  }

  clearInput = (): void => {
    this.keys.clear();
    this.pointers.clear();
    this.gatherInput();
  };

  keyDown = (event: KeyboardEvent): void => {
    if (this.phase !== 'driving' || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.code === 'KeyR' && !event.repeat) {
      event.preventDefault();
      this.start();
      return;
    }
    if (!KEY_CONTROLS[event.code]) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return;
    event.preventDefault();
    this.keys.add(event.code);
    this.gatherInput();
  };

  keyUp = (event: KeyboardEvent): void => {
    if (this.keys.delete(event.code)) this.gatherInput();
  };

  pointerDown = (action: keyof Controls, pointer: number): void => {
    if (this.phase !== 'driving') return;
    this.audio.unlock();
    this.pointers.set(pointer, action);
    this.gatherInput();
  };

  pointerUp = (pointer: number): void => {
    if (this.pointers.delete(pointer)) this.gatherInput();
  };

  start = (): void => {
    this.audio.unlock();
    this.clearInput();
    this.clock.reset();
    this.run = createRun(this.progress.levels);
    this.phase = 'driving';
    this.persist({ ...this.progress, runs: this.progress.runs + 1 });
  };

  toggleMute = (): void => {
    const muted = !this.progress.muted;
    this.audio.setMuted(muted);
    if (!muted) this.audio.unlock();
    this.persist({ ...this.progress, muted });
  };

  openGarage = (): void => {
    this.audio.unlock();
    this.returningTo = this.phase === 'summary' ? 'summary' : 'start';
    if (this.returningTo === 'start') this.run = createRun(this.progress.levels);
    this.phase = 'garage';
    this.publish();
  };

  closeGarage = (): void => {
    this.phase = this.returningTo;
    if (this.phase === 'start') this.run = createRun(this.progress.levels);
    this.publish();
  };

  buy = (key: UpgradeKey): void => {
    this.audio.unlock();
    const upgraded = buyUpgrade(this.progress, key);
    if (!upgraded) return;
    this.audio.buy();
    this.run.levels = { ...upgraded.levels };
    this.persist(upgraded);
  };

  reset = (): void => {
    this.clearInput();
    this.clock.reset();
    this.progress = resetProgress();
    this.audio.setMuted(this.progress.muted);
    this.run = createRun(this.progress.levels);
    this.phase = 'start';
    this.publish();
  };

  frame(frameTime: number): GameEvent[] {
    if (this.phase !== 'driving') return [];
    this.clock.advance(frameTime, dt => stepRun(this.run, this.input, dt));
    const events = this.run.events.splice(0);
    for (const event of events) {
      if (event.type === 'hit') this.audio.hit(event.intensity);
      else if (event.type === 'landing') this.audio.land(event.intensity);
      else if (event.type === 'low-fuel') this.audio.lowFuel();
      else this.audio.finish();
    }

    if (this.run.result) {
      this.phase = this.run.result.won ? 'victory' : 'summary';
      this.audio.drive(0, false, false);
      this.clearInput();
      this.persist(bankResult(this.progress, this.run.result));
    } else {
      this.audio.drive(this.run.car.vx, this.input.throttle && this.run.fuel > 0, true, this.run.boosting);
      this.refreshIn -= frameTime;
      if (this.refreshIn <= 0) {
        this.refreshIn = .065;
        this.publish();
      }
    }
    return events;
  }

  dispose(): void {
    this.audio.close();
  }
}

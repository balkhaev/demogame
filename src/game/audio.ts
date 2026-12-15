export class GameAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private motor?: OscillatorNode;
  private motorGain?: GainNode;
  private muted = false;

  unlock(): void {
    try {
      if (!this.context) {
        if (typeof AudioContext === 'undefined') return;
        const context = new AudioContext();
        const master = context.createGain();
        const motor = context.createOscillator();
        const filter = context.createBiquadFilter();
        const motorGain = context.createGain();
        master.gain.value = this.muted ? 0 : 0.55;
        motorGain.gain.value = 0;
        motor.type = 'triangle';
        motor.frequency.value = 43;
        filter.type = 'lowpass';
        filter.frequency.value = 215;
        motor.connect(filter).connect(motorGain).connect(master).connect(context.destination);
        motor.start();
        this.context = context;
        this.master = master;
        this.motor = motor;
        this.motorGain = motorGain;
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
    } catch {
      // The game remains playable when the browser cannot initialize audio.
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.context.currentTime, 0.035);
    }
  }

  drive(speed: number, throttle: boolean, active: boolean, boost = false): void {
    if (!this.context || !this.motor || !this.motorGain) return;
    const time = this.context.currentTime;
    this.motor.frequency.setTargetAtTime(38 + speed * 2.45 + Number(throttle) * 12 + Number(boost) * 25, time, 0.07);
    this.motorGain.gain.setTargetAtTime(active ? 0.062 + Number(throttle) * 0.042 : 0, time, 0.11);
  }

  hit(intensity: number): void {
    this.contactSound(intensity, 1050, 72, .04 + .22 * intensity);
  }

  land(intensity: number): void {
    this.contactSound(intensity, 430, 54, .20 * intensity);
  }

  private contactSound(intensity: number, cutoff: number, frequency: number, volume: number): void {
    const context = this.context;
    if (!context || !this.master) return;
    const size = Math.floor(context.sampleRate * 0.2);
    const buffer = context.createBuffer(1, size, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < size; index++) samples[index] = (Math.random() * 2 - 1) * (1 - index / size) ** 2;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.value = .52 * intensity;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    this.note(frequency, 0, .15, volume, 'triangle');
  }

  buy(): void {
    this.note(440, 0, 0.16, 0.15);
    this.note(659, 0.08, 0.26, 0.16);
  }

  lowFuel(): void {
    this.note(294, 0, 0.15, 0.13, 'triangle');
    this.note(220, 0.19, 0.27, 0.15, 'triangle');
  }

  finish(): void {
    [330, 440, 554, 660, 880].forEach((frequency, index) => this.note(frequency, index * 0.115, 0.4, 0.13, 'triangle'));
  }

  close(): void {
    if (this.context) void this.context.close().catch(() => undefined);
  }

  private note(frequency: number, delay: number, duration: number, volume: number, type: OscillatorType = 'sine'): void {
    const context = this.context;
    if (!context || !this.master) return;
    const time = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(time);
    oscillator.stop(time + duration);
  }
}

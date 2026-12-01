// Comet Courier — all sound is synthesised with WebAudio, no audio files.
// One job: every blip, boom and the quiet bass loop, built from oscillators
// and filtered noise, with one master mute switch.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicOn = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  // Called from the first user gesture; browsers block audio before that.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone({ freq = 440, end = null, dur = 0.15, type = 'sine', vol = 0.25, delay = 0 }) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.3, vol = 0.3, cutoff = 1200, delay = 0 }) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, cutoff * 0.2), t0 + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  // Pickup pitch climbs with the combo, so a chain sounds like a ladder.
  pickup(combo) {
    const base = 520 + Math.min(combo, 9) * 55;
    this.tone({ freq: base, end: base * 1.5, dur: 0.12, type: 'square', vol: 0.16 });
    this.tone({ freq: base * 2, dur: 0.08, type: 'sine', vol: 0.1, delay: 0.02 });
  }

  gold() {
    [880, 1174.7, 1568].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.16, type: 'triangle', vol: 0.2, delay: i * 0.07 }));
  }

  smash() {
    this.noise({ dur: 0.16, vol: 0.3, cutoff: 2400 });
    this.tone({ freq: 200, end: 70, dur: 0.14, type: 'sawtooth', vol: 0.18 });
  }

  boom() {
    this.noise({ dur: 0.55, vol: 0.45, cutoff: 900 });
    this.tone({ freq: 110, end: 32, dur: 0.5, type: 'sine', vol: 0.4 });
  }

  dash() {
    this.noise({ dur: 0.18, vol: 0.16, cutoff: 3200 });
  }

  waveClear() {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.18, type: 'triangle', vol: 0.2, delay: i * 0.09 }));
  }

  gameOver() {
    [392, 329.6, 261.6, 196].forEach((f, i) =>
      this.tone({ freq: f, dur: 0.32, type: 'triangle', vol: 0.22, delay: i * 0.16 }));
  }

  click() {
    this.tone({ freq: 660, end: 880, dur: 0.07, type: 'sine', vol: 0.14 });
  }

  // A quiet 8-step bass pulse in A minor, scheduled ahead so it never
  // stutters. It starts on the first flight and stops at game over.
  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.musicStep = 0;
    const bass = [110, 0, 110, 0, 130.8, 0, 164.8, 196];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.muted) {
        this.musicStep = (this.musicStep + 1) % bass.length;
        return;
      }
      const f = bass[this.musicStep % bass.length];
      if (f) this.tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.06 });
      this.musicStep = (this.musicStep + 1) % bass.length;
    }, 240);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

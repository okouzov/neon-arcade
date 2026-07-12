'use strict';

/* Synthesized retro sound engine — Web Audio, no assets. */
class AudioFX {
  constructor() {
    this.on = localStorage.getItem('na_sound') !== '0';
    this.ctx = null;
    this.master = null;
  }

  ensure() {
    if (!this.on) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  toggle() {
    this.on = !this.on;
    localStorage.setItem('na_sound', this.on ? '1' : '0');
    if (this.on) this.play('coin');
    return this.on;
  }

  tone(freq, dur = 0.1, type = 'square', vol = 0.5, slideTo = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, freq), t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.3, vol = 0.4, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(g); g.connect(this.master);
    src.start(t0);
  }

  play(name) {
    const S = {
      click:   () => this.tone(600, 0.05, 'square', 0.25),
      move:    () => this.tone(220, 0.04, 'square', 0.18),
      rotate:  () => this.tone(330, 0.05, 'square', 0.22),
      drop:    () => this.tone(140, 0.09, 'square', 0.35),
      line:    () => { this.tone(500, 0.09, 'square', 0.4); this.tone(750, 0.09, 'square', 0.4, null, 0.09); this.tone(1000, 0.15, 'square', 0.4, null, 0.18); },
      eat:     () => this.tone(880, 0.05, 'square', 0.28, 640),
      power:   () => { this.tone(300, 0.1, 'sawtooth', 0.3, 620); this.tone(620, 0.16, 'sawtooth', 0.28, 950, 0.1); },
      bounce:  () => this.tone(420, 0.045, 'triangle', 0.42),
      wall:    () => this.tone(160, 0.05, 'square', 0.3),
      hit:     () => this.tone(190, 0.11, 'sawtooth', 0.4, 90),
      break:   () => this.tone(540, 0.05, 'square', 0.3, 760),
      shoot:   () => this.tone(920, 0.09, 'sawtooth', 0.22, 180),
      explode: () => { this.noise(0.35, 0.5); this.tone(120, 0.3, 'sawtooth', 0.3, 40); },
      bigExplode: () => { this.noise(0.6, 0.6); this.tone(90, 0.5, 'sawtooth', 0.4, 28); },
      flap:    () => this.tone(480, 0.08, 'triangle', 0.35, 760),
      jump:    () => this.tone(300, 0.11, 'square', 0.28, 610),
      splash:  () => { this.noise(0.25, 0.35); this.tone(320, 0.22, 'sine', 0.3, 70); },
      coin:    () => { this.tone(988, 0.07, 'square', 0.32); this.tone(1319, 0.2, 'square', 0.32, null, 0.07); },
      score:   () => { this.tone(660, 0.08, 'square', 0.3); this.tone(880, 0.12, 'square', 0.3, null, 0.08); },
      merge:   () => this.tone(520, 0.07, 'triangle', 0.35, 700),
      flag:    () => this.tone(760, 0.05, 'triangle', 0.3),
      reveal:  () => this.tone(340, 0.04, 'sine', 0.25, 420),
      ghost:   () => this.tone(200, 0.28, 'sawtooth', 0.32, 820),
      death:   () => this.tone(620, 0.55, 'sawtooth', 0.38, 55),
      tick:    () => this.tone(1000, 0.03, 'square', 0.14),
      buzz:    () => { this.tone(110, 0.4, 'sawtooth', 0.45); this.tone(104, 0.4, 'sawtooth', 0.35); },
      over:    () => { this.tone(392, 0.16, 'sawtooth', 0.35, 300); this.tone(294, 0.16, 'sawtooth', 0.35, 220, 0.16); this.tone(196, 0.45, 'sawtooth', 0.35, 75, 0.32); },
      win:     () => { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.13, 'square', 0.32, null, i * 0.12)); },
      levelup: () => { [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.09, 'triangle', 0.32, null, i * 0.08)); },
    };
    (S[name] || (() => {}))();
  }
}

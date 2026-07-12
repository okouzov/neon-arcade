'use strict';
(() => {

const CX = 480, CY = 330, R_OUT = 250, R_IN = 92;
const PADS = [
  { a0: -Math.PI, a1: -Math.PI / 2, color: '#3dff9a', lit: '#b8ffdc', freq: 329.6 }, // top-left
  { a0: -Math.PI / 2, a1: 0, color: '#ff4d6d', lit: '#ffc2ce', freq: 392.0 },        // top-right
  { a0: Math.PI / 2, a1: Math.PI, color: '#ffd23f', lit: '#ffedb3', freq: 261.6 },   // bottom-left
  { a0: 0, a1: Math.PI / 2, color: '#33a1ff', lit: '#bfe0ff', freq: 523.3 },         // bottom-right
];

class Simon {
  constructor(shell) {
    this.s = shell;
    this.seq = [];
    this.inputIdx = 0;
    this.state = 'show'; // show | input | dead
    this.showIdx = 0;
    this.timer = 0.8;
    this.lit = -1;
    this.round = 0;
    this.inputTimeout = 0;
    this.pushStats();
  }

  pushStats() { this.s.setStats({ Round: Math.max(1, this.round), 'Best run': this.seq.length ? this.seq.length - 1 : 0 }); }

  padSpeed() { return Math.max(0.28, 0.62 - this.seq.length * 0.02); }

  playPad(i, dur) {
    this.lit = i;
    this.litT = dur;
    this.s.audio.tone(PADS[i].freq, dur * 0.95, 'triangle', 0.5);
  }

  padAt(p) {
    const dx = p.x - CX, dy = p.y - CY;
    const d = Math.hypot(dx, dy);
    if (d < R_IN + 12 || d > R_OUT) return -1;
    const top = dy < 0, left = dx < 0;
    if (top && left) return 0;
    if (top && !left) return 1;
    if (!top && left) return 2;
    return 3;
  }

  mouseDown(p, button) {
    if (button !== 0 || this.state !== 'input') return;
    const i = this.padAt(p);
    if (i < 0) return;
    this.playPad(i, 0.32);
    this.inputTimeout = 6;

    if (i === this.seq[this.inputIdx]) {
      this.inputIdx++;
      if (this.inputIdx >= this.seq.length) {
        this.s.addScore(this.seq.length * 100);
        this.state = 'show';
        this.timer = 0.9;
        this.pushStats();
      }
    } else {
      this.fail();
    }
  }

  mouseMove(p) { this.hover = this.state === 'input' ? this.padAt(p) : -1; }

  fail() {
    this.state = 'dead';
    this.s.audio.play('buzz');
    setTimeout(() => {
      this.s.gameOver(this.s.getScore(), { sub: `You memorized a sequence of ${this.seq.length - 1}.` });
    }, 700);
  }

  update(dt) {
    if (this.litT > 0) { this.litT -= dt; if (this.litT <= 0) this.lit = -1; }

    if (this.state === 'show') {
      this.timer -= dt;
      if (this.timer <= 0) {
        if (this.showIdx === 0 && this.seq.length === this.round) {
          // extend sequence for the new round
          this.seq.push(Math.floor(Math.random() * 4));
          this.round++;
          this.pushStats();
        }
        if (this.showIdx < this.seq.length) {
          this.playPad(this.seq[this.showIdx], this.padSpeed() * 0.8);
          this.showIdx++;
          this.timer = this.padSpeed();
        } else {
          this.state = 'input';
          this.showIdx = 0;
          this.inputIdx = 0;
          this.inputTimeout = 6;
        }
      }
    } else if (this.state === 'input') {
      this.inputTimeout -= dt;
      if (this.inputTimeout <= 0) this.fail();
    }
  }

  draw(ctx) {
    GFX.bg(ctx);

    for (let i = 0; i < 4; i++) {
      const pad = PADS[i];
      const isLit = this.lit === i;
      const hovered = this.hover === i && this.state === 'input';
      ctx.beginPath();
      ctx.arc(CX, CY, R_OUT - 6, pad.a0 + 0.035, pad.a1 - 0.035);
      ctx.arc(CX, CY, R_IN + 12, pad.a1 - 0.09, pad.a0 + 0.09, true);
      ctx.closePath();
      ctx.fillStyle = isLit ? pad.lit : hovered ? pad.color : this.shade(pad.color);
      GFX.glow(ctx, pad.color, isLit ? 40 : hovered ? 18 : 8);
      ctx.fill();
      GFX.noGlow(ctx);
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // hub
    ctx.beginPath(); ctx.arc(CX, CY, R_IN, 0, 7);
    ctx.fillStyle = '#0a0e1c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.14)';
    ctx.lineWidth = 3;
    ctx.stroke();

    GFX.pixelText(ctx, 'SIMON', CX, CY - 26, 15, '#e8ecf8');
    GFX.pixelText(ctx, 'ROUND', CX, CY + 6, 8, '#8a93ad');
    GFX.pixelText(ctx, String(Math.max(1, this.round)), CX, CY + 34, 22, '#33e6ff');

    const label = this.state === 'show' ? '● WATCH THE SEQUENCE ●'
      : this.state === 'input' ? `YOUR TURN — ${this.seq.length - this.inputIdx} TO GO`
      : 'WRONG!';
    GFX.pixelText(ctx, label, CX, 620, 12, this.state === 'input' ? '#3dff9a' : this.state === 'dead' ? '#ff4d6d' : '#ffd23f');

    if (this.state === 'input') {
      // input timeout arc
      ctx.strokeStyle = 'rgba(255,255,255,.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(CX, CY, R_IN - 12, -Math.PI / 2, -Math.PI / 2 + (this.inputTimeout / 6) * Math.PI * 2);
      ctx.stroke();
    }
  }

  shade(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) * 0.45 | 0, g = ((n >> 8) & 255) * 0.45 | 0, b = (n & 255) * 0.45 | 0;
    return `rgb(${r},${g},${b})`;
  }
}

Arcade.register({
  id: 'simon',
  name: 'SIMON',
  year: '1978',
  color: '#3dff9a',
  tagline: 'Watch, remember, repeat. The sequence grows until your memory breaks.',
  controls: [
    ['LEFT CLICK', 'Press a pad'],
    ['P / ESC', 'Pause'],
  ],
  instructions: [
    'Simon plays a sequence of colors and tones.',
    'Repeat it by clicking the pads in order.',
    'Each round adds one new step — and gets faster.',
    'Completing a round scores 100 × its length.',
    'You have 6 seconds per press. Trust your ears.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h);
    const cx = w / 2, cy = h / 2, ro = 66, ri = 26;
    PADS.forEach((pad, i) => {
      ctx.beginPath();
      ctx.arc(cx, cy, ro, pad.a0 + 0.05, pad.a1 - 0.05);
      ctx.arc(cx, cy, ri + 4, pad.a1 - 0.14, pad.a0 + 0.14, true);
      ctx.closePath();
      ctx.fillStyle = i === 1 ? pad.lit : pad.color;
      GFX.glow(ctx, pad.color, i === 1 ? 22 : 8);
      ctx.fill();
      GFX.noGlow(ctx);
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    ctx.beginPath(); ctx.arc(cx, cy, ri, 0, 7);
    ctx.fillStyle = '#0a0e1c'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.stroke();
  },
  create: s => new Simon(s),
});

})();

'use strict';
(() => {

const COLS = 30, ROWS = 20, T = 32;

class Snake {
  constructor(shell) {
    this.s = shell;
    this.snake = [{ x: 15, y: 10 }, { x: 14, y: 10 }, { x: 13, y: 10 }];
    this.dir = { x: 1, y: 0 };
    this.pending = [];
    this.food = this.placeFood();
    this.stepTime = 0.13;
    this.acc = 0;
    this.eatenCount = 0;
    this.over = false;
    this.flash = 0;
    this.s.setStats({ Length: this.snake.length, Speed: '1×' });
  }

  placeFood() {
    while (true) {
      const f = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      if (!this.snake.some(s => s.x === f.x && s.y === f.y)) return f;
    }
  }

  keyDown(e) {
    const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
    const d = map[e.code];
    if (!d) return;
    const last = this.pending.length ? this.pending[this.pending.length - 1] : this.dir;
    if (d[0] === -last.x && d[1] === -last.y) return;
    if (d[0] === last.x && d[1] === last.y) return;
    if (this.pending.length < 3) this.pending.push({ x: d[0], y: d[1] });
  }

  update(dt) {
    if (this.over) return;
    this.flash = Math.max(0, this.flash - dt);
    this.acc += dt;
    if (this.acc < this.stepTime) return;
    this.acc -= this.stepTime;

    if (this.pending.length) this.dir = this.pending.shift();
    const head = { x: this.snake[0].x + this.dir.x, y: this.snake[0].y + this.dir.y };

    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS ||
        this.snake.some((s, i) => i < this.snake.length - 1 && s.x === head.x && s.y === head.y)) {
      this.over = true;
      this.s.audio.play('over');
      this.s.gameOver(this.s.getScore(), { sub: `Your snake grew to ${this.snake.length} segments.` });
      return;
    }

    this.snake.unshift(head);
    if (head.x === this.food.x && head.y === this.food.y) {
      this.eatenCount++;
      const speedLvl = 1 + Math.floor(this.eatenCount / 5);
      this.s.addScore(10 * speedLvl);
      this.s.audio.play('eat');
      this.flash = 0.25;
      this.food = this.placeFood();
      this.stepTime = Math.max(0.055, 0.13 - (speedLvl - 1) * 0.009);
      this.s.setStats({ Length: this.snake.length, Speed: speedLvl + '×' });
      if (this.eatenCount % 5 === 0) this.s.audio.play('levelup');
    } else {
      this.snake.pop();
    }
  }

  draw(ctx) {
    GFX.bg(ctx, 960, 640, '#08121a', '#04080c');

    // checker field
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,.018)';
          ctx.fillRect(x * T, y * T, T, T);
        }
    // border
    ctx.strokeStyle = 'rgba(57,255,106,.35)';
    ctx.lineWidth = 3;
    GFX.glow(ctx, '#39ff6a', 10);
    ctx.strokeRect(1.5, 1.5, 957, 637);
    GFX.noGlow(ctx);

    // food
    const fx = this.food.x * T + T / 2, fy = this.food.y * T + T / 2;
    const pulse = 8 + Math.sin(performance.now() / 150) * 2;
    GFX.glow(ctx, '#ff4d6d', 18);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(fx, fy, pulse, 0, 7); ctx.fill();
    GFX.noGlow(ctx);
    ctx.fillStyle = '#3dff9a';
    ctx.fillRect(fx - 1.5, fy - pulse - 5, 3, 6);

    // snake
    const n = this.snake.length;
    for (let i = n - 1; i >= 0; i--) {
      const seg = this.snake[i];
      const t = i / Math.max(1, n - 1);
      const light = 62 - t * 30;
      const color = `hsl(136, 95%, ${light}%)`;
      const inset = 2 + t * 3;
      GFX.rr(ctx, seg.x * T + inset, seg.y * T + inset, T - inset * 2, T - inset * 2, 8);
      ctx.fillStyle = color;
      if (i === 0) GFX.glow(ctx, '#39ff6a', this.flash > 0 ? 26 : 14);
      ctx.fill();
      GFX.noGlow(ctx);
    }
    // eyes on head
    const h = this.snake[0];
    const cx = h.x * T + T / 2, cy = h.y * T + T / 2;
    ctx.fillStyle = '#052';
    const ex = this.dir.y !== 0 ? 6 : 0, ey = this.dir.x !== 0 ? 6 : 0;
    ctx.beginPath();
    ctx.arc(cx + this.dir.x * 6 - ex, cy + this.dir.y * 6 - ey, 3.2, 0, 7);
    ctx.arc(cx + this.dir.x * 6 + ex, cy + this.dir.y * 6 + ey, 3.2, 0, 7);
    ctx.fill();
  }
}

Arcade.register({
  id: 'snake',
  name: 'SNAKE',
  year: '1976',
  color: '#39ff6a',
  tagline: 'Eat, grow, and don’t bite yourself. Speed climbs as you feast.',
  controls: [
    ['← ↑ ↓ →', 'Steer (WASD works too)'],
    ['P / ESC', 'Pause'],
  ],
  instructions: [
    'Guide the snake to the glowing fruit.',
    'Every fruit makes you longer — and worth more points at higher speed.',
    'Every 5 fruits the game speeds up.',
    'Hitting a wall or your own tail ends the run.',
    'Turns are buffered: quick double-taps are safe.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h, '#08121a', '#04080c');
    const path = [[3, 6], [4, 6], [5, 6], [6, 6], [6, 5], [6, 4], [7, 4], [8, 4], [9, 4], [9, 5]];
    const c = 22;
    path.forEach(([x, y], i) => {
      const t = 1 - i / path.length;
      GFX.rr(ctx, x * c + 24, y * c + 8, c - 4, c - 4, 6);
      ctx.fillStyle = `hsl(136,95%,${32 + t * 30}%)`;
      GFX.glow(ctx, '#39ff6a', 8);
      ctx.fill();
      GFX.noGlow(ctx);
    });
    GFX.glow(ctx, '#ff4d6d', 14);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(9 * c + 34, 7 * c + 18, 9, 0, 7); ctx.fill();
    GFX.noGlow(ctx);
  },
  create: s => new Snake(s),
});

})();

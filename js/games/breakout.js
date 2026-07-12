'use strict';
(() => {

const ROWS = 7, COLS = 13, BW = 66, BH = 24, TOP = 78;
const OX = (960 - COLS * (BW + 4)) / 2 + 2;
const ROW_COLORS = ['#ff4d6d', '#ff9a3d', '#ffd23f', '#3dff9a', '#33e6ff', '#4d7bff', '#b45cff'];

class Breakout {
  constructor(shell) {
    this.s = shell;
    this.level = 1;
    this.lives = 3;
    this.paddleW = 130;
    this.px = 480;
    this.newLevel();
    this.pushStats();
  }

  newLevel() {
    this.bricks = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const hp = this.level >= 2 && r < 2 ? 2 : 1;
        this.bricks.push({ x: OX + c * (BW + 4), y: TOP + r * (BH + 5), r, hp });
      }
    this.resetBall();
    this.particles = [];
  }

  resetBall() {
    this.ball = { x: this.px, y: 560, vx: 0, vy: 0, r: 9 };
    this.stuck = true;
  }

  launch() {
    if (!this.stuck) return;
    this.stuck = false;
    const sp = 400 + (this.level - 1) * 35;
    const a = -Math.PI / 2 + (Math.random() * 0.6 - 0.3);
    this.ball.vx = Math.cos(a) * sp;
    this.ball.vy = Math.sin(a) * sp;
    this.s.audio.play('bounce');
  }

  pushStats() { this.s.setStats({ Lives: '❤'.repeat(this.lives) || '—', Level: this.level }); }

  mouseMove(p) { this.px = Math.max(this.paddleW / 2, Math.min(960 - this.paddleW / 2, p.x)); }
  mouseDown() { this.launch(); }
  keyDown(e) { if (e.code === 'Space') this.launch(); }

  boom(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * 7, sp = 60 + Math.random() * 160;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0.5, color });
    }
  }

  update(dt) {
    // keyboard paddle
    const spd = 640 * dt;
    if (this.s.keys.has('ArrowLeft') || this.s.keys.has('KeyA')) this.px -= spd;
    if (this.s.keys.has('ArrowRight') || this.s.keys.has('KeyD')) this.px += spd;
    this.px = Math.max(this.paddleW / 2, Math.min(960 - this.paddleW / 2, this.px));

    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }
    this.particles = this.particles.filter(p => p.t > 0);

    const b = this.ball;
    if (this.stuck) { b.x = this.px; b.y = 560; return; }

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // walls
    if (b.x < b.r) { b.x = b.r; b.vx *= -1; this.s.audio.play('wall'); }
    if (b.x > 960 - b.r) { b.x = 960 - b.r; b.vx *= -1; this.s.audio.play('wall'); }
    if (b.y < b.r + 40) { b.y = b.r + 40; b.vy *= -1; this.s.audio.play('wall'); }

    // paddle
    const py = 580;
    if (b.vy > 0 && b.y + b.r >= py && b.y + b.r <= py + 22 &&
        b.x >= this.px - this.paddleW / 2 - b.r && b.x <= this.px + this.paddleW / 2 + b.r) {
      const rel = (b.x - this.px) / (this.paddleW / 2);
      const sp = Math.hypot(b.vx, b.vy) * 1.015;
      const a = -Math.PI / 2 + rel * 1.05;
      b.vx = Math.cos(a) * sp;
      b.vy = Math.sin(a) * sp;
      b.y = py - b.r;
      this.s.audio.play('bounce');
    }

    // bricks
    for (const br of this.bricks) {
      if (b.x + b.r < br.x || b.x - b.r > br.x + BW || b.y + b.r < br.y || b.y - b.r > br.y + BH) continue;
      const overX = Math.min(b.x + b.r - br.x, br.x + BW - (b.x - b.r));
      const overY = Math.min(b.y + b.r - br.y, br.y + BH - (b.y - b.r));
      if (overX < overY) b.vx *= -1; else b.vy *= -1;
      br.hp--;
      if (br.hp <= 0) {
        this.bricks.splice(this.bricks.indexOf(br), 1);
        this.s.addScore((ROWS - br.r) * 10 * this.level);
        this.boom(br.x + BW / 2, br.y + BH / 2, ROW_COLORS[br.r]);
        this.s.audio.play('break');
      } else {
        this.s.audio.play('wall');
      }
      break;
    }

    if (!this.bricks.length) {
      this.level++;
      this.s.addScore(500);
      this.s.audio.play('levelup');
      this.paddleW = Math.max(90, this.paddleW - 10);
      this.newLevel();
      this.pushStats();
      return;
    }

    // fell
    if (b.y > 660) {
      this.lives--;
      this.pushStats();
      this.s.audio.play('hit');
      if (this.lives <= 0) {
        this.s.audio.play('over');
        this.s.gameOver(this.s.getScore(), { sub: `You reached level ${this.level}.` });
      } else this.resetBall();
    }
  }

  draw(ctx) {
    GFX.bg(ctx);

    // ceiling line
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fillRect(0, 38, 960, 2);

    for (const br of this.bricks) {
      const color = ROW_COLORS[br.r];
      GFX.rr(ctx, br.x, br.y, BW, BH, 6);
      const g = ctx.createLinearGradient(br.x, br.y, br.x, br.y + BH);
      g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,.4)');
      ctx.fillStyle = g;
      GFX.glow(ctx, color, br.hp > 1 ? 4 : 9);
      ctx.fill();
      GFX.noGlow(ctx);
      if (br.hp > 1) {
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.lineWidth = 2;
        GFX.rr(ctx, br.x + 3, br.y + 3, BW - 6, BH - 6, 4);
        ctx.stroke();
      }
    }

    for (const p of this.particles) {
      ctx.globalAlpha = p.t * 2;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
      ctx.globalAlpha = 1;
    }

    // paddle
    GFX.rr(ctx, this.px - this.paddleW / 2, 580, this.paddleW, 18, 9);
    const pg = ctx.createLinearGradient(0, 580, 0, 598);
    pg.addColorStop(0, '#ff5c8a'); pg.addColorStop(1, '#a02050');
    ctx.fillStyle = pg;
    GFX.glow(ctx, '#ff5c8a', 16);
    ctx.fill();
    GFX.noGlow(ctx);

    // ball
    GFX.glow(ctx, '#fff', 16);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, 7); ctx.fill();
    GFX.noGlow(ctx);

    if (this.stuck) GFX.pixelText(ctx, 'SPACE / CLICK TO LAUNCH', 480, 470, 13, '#8a93ad');
  }
}

Arcade.register({
  id: 'breakout',
  name: 'BREAKOUT',
  year: '1976',
  color: '#ff5c8a',
  tagline: 'Smash the neon wall — control the angle with your paddle.',
  controls: [
    ['MOUSE', 'Move paddle'],
    ['← →', 'Move paddle (keys)'],
    ['SPACE / CLICK', 'Launch ball'],
  ],
  instructions: [
    'Destroy every brick to advance a level.',
    'Higher rows are worth more points.',
    'Where the ball hits the paddle decides its angle.',
    'From level 2, top rows need two hits.',
    'Each level: faster ball, smaller paddle. 3 lives.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h);
    const colors = ['#ff4d6d', '#ff9a3d', '#ffd23f', '#3dff9a', '#33e6ff'];
    colors.forEach((c, r) => {
      for (let i = 0; i < 7; i++) {
        if (r === 2 && (i === 3 || i === 4)) continue;
        if (r === 3 && i === 3) continue;
        GFX.rr(ctx, 24 + i * 34, 16 + r * 15, 30, 11, 3);
        ctx.fillStyle = c;
        GFX.glow(ctx, c, 6);
        ctx.fill();
        GFX.noGlow(ctx);
      }
    });
    GFX.glow(ctx, '#fff', 10);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(140, 108, 6, 0, 7); ctx.fill();
    GFX.noGlow(ctx);
    GFX.rr(ctx, 105, 140, 70, 10, 5);
    ctx.fillStyle = '#ff5c8a';
    GFX.glow(ctx, '#ff5c8a', 10);
    ctx.fill();
    GFX.noGlow(ctx);
  },
  create: s => new Breakout(s),
});

})();

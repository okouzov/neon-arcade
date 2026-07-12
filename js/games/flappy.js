'use strict';
(() => {

const W = 960, H = 640, GROUND = 580;

class Flappy {
  constructor(shell) {
    this.s = shell;
    this.bird = { y: 300, vy: 0, rot: 0, wing: 0 };
    this.pipes = [];
    this.spawnT = 0;
    this.groundX = 0;
    this.score = 0;
    this.started = false;
    this.over = false;
    this.clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 200 + Math.random() * 100, y: 60 + Math.random() * 180, s: 0.6 + Math.random() * 0.8 }));
    this.s.setStats({ Pipes: 0 });
  }

  flap() {
    if (this.over) return;
    this.started = true;
    this.bird.vy = -400;
    this.bird.wing = 0.25;
    this.s.audio.play('flap');
  }

  keyDown(e) { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') this.flap(); }
  mouseDown() { this.flap(); }

  update(dt) {
    this.groundX = (this.groundX + 170 * dt) % 48;
    for (const c of this.clouds) { c.x -= 18 * c.s * dt; if (c.x < -120) c.x = W + 80; }

    const b = this.bird;
    b.wing = Math.max(0, b.wing - dt);
    if (!this.started) {
      b.y = 300 + Math.sin(performance.now() / 300) * 14;
      return;
    }
    if (this.over) return;

    b.vy += 1350 * dt;
    b.y += b.vy * dt;
    b.rot = Math.max(-0.5, Math.min(1.25, b.vy / 500));

    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 1.55;
      const gap = Math.max(140, 185 - this.score * 2.2);
      const cy = 130 + Math.random() * (GROUND - 260);
      this.pipes.push({ x: W + 40, cy, gap, passed: false });
    }
    for (const p of this.pipes) p.x -= 170 * dt;
    this.pipes = this.pipes.filter(p => p.x > -80);

    const bx = 280, r = 16;
    for (const p of this.pipes) {
      if (!p.passed && p.x + 36 < bx) {
        p.passed = true;
        this.score++;
        this.s.addScore(10);
        this.s.setStats({ Pipes: this.score });
        this.s.audio.play('coin');
      }
      if (bx + r > p.x && bx - r < p.x + 72) {
        if (b.y - r < p.cy - p.gap / 2 || b.y + r > p.cy + p.gap / 2) return this.die();
      }
    }
    if (b.y + r > GROUND || b.y < -30) this.die();
  }

  die() {
    if (this.over) return;
    this.over = true;
    this.s.audio.play('hit');
    this.s.audio.play('over');
    this.s.gameOver(this.s.getScore(), { sub: `You cleared ${this.score} pipe${this.score === 1 ? '' : 's'}.` });
  }

  draw(ctx) {
    // sky
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0e2150'); g.addColorStop(0.7, '#1b3a7a'); g.addColorStop(1, '#2b2a66');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // moon
    GFX.glow(ctx, '#fff8d8', 40);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(820, 90, 38, 0, 7); ctx.fill();
    GFX.noGlow(ctx);

    // clouds
    ctx.fillStyle = 'rgba(255,255,255,.09)';
    for (const c of this.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 60 * c.s, 20 * c.s, 0, 0, 7);
      ctx.ellipse(c.x + 40 * c.s, c.y + 6 * c.s, 40 * c.s, 15 * c.s, 0, 0, 7);
      ctx.fill();
    }

    // pipes
    for (const p of this.pipes) {
      const top = p.cy - p.gap / 2, bot = p.cy + p.gap / 2;
      const pg = ctx.createLinearGradient(p.x, 0, p.x + 72, 0);
      pg.addColorStop(0, '#2fbf71'); pg.addColorStop(0.5, '#5ef29a'); pg.addColorStop(1, '#1a7a46');
      ctx.fillStyle = pg;
      GFX.glow(ctx, '#3dff9a', 8);
      ctx.fillRect(p.x, 0, 72, top - 26);
      ctx.fillRect(p.x - 5, top - 26, 82, 26);
      ctx.fillRect(p.x, bot + 26, 72, GROUND - bot - 26);
      ctx.fillRect(p.x - 5, bot, 82, 26);
      GFX.noGlow(ctx);
    }

    // ground
    ctx.fillStyle = '#12351f';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#3dff9a';
    ctx.fillRect(0, GROUND, W, 4);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    for (let x = -this.groundX; x < W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND + 4); ctx.lineTo(x + 24, GROUND + 4); ctx.lineTo(x, H); ctx.lineTo(x - 24, H);
      ctx.closePath(); ctx.fill();
    }

    // bird
    const b = this.bird, bx = 280;
    ctx.save();
    ctx.translate(bx, b.y);
    ctx.rotate(b.rot);
    GFX.glow(ctx, '#ffd23f', 14);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 14, 0, 0, 7); ctx.fill();
    GFX.noGlow(ctx);
    // wing
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.ellipse(-4, b.wing > 0 ? -4 : 4, 9, 6, b.wing > 0 ? -0.6 : 0.4, 0, 7);
    ctx.fill();
    // eye & beak
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(7, -5, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(8.5, -5, 2.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(24, 3); ctx.lineTo(14, 7); ctx.closePath(); ctx.fill();
    ctx.restore();

    // big score
    if (this.started) GFX.pixelText(ctx, this.score, W / 2, 80, 40, 'rgba(255,255,255,.92)');
    else GFX.pixelText(ctx, 'TAP SPACE TO FLY', W / 2, 200, 15, 'rgba(255,255,255,.75)');
  }
}

Arcade.register({
  id: 'flappy',
  name: 'FLAPPY BIRD',
  year: '2013',
  color: '#ffd23f',
  tagline: 'One button. Infinite frustration. How far can you flap?',
  controls: [
    ['SPACE / ↑', 'Flap'],
    ['CLICK', 'Flap'],
  ],
  instructions: [
    'Tap to flap; gravity does the rest.',
    'Slip through the pipe gaps — 10 points each.',
    'Gaps shrink slowly as your score grows.',
    'Touching a pipe, the ground or the sky ends the run.',
    'Rhythm beats panic. Small taps.',
  ],
  thumb(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0e2150'); g.addColorStop(1, '#2b2a66');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2fbf71';
    GFX.glow(ctx, '#3dff9a', 8);
    ctx.fillRect(180, 0, 34, 50); ctx.fillRect(175, 50, 44, 12);
    ctx.fillRect(180, 118, 34, 42); ctx.fillRect(175, 106, 44, 12);
    ctx.fillRect(60, 0, 34, 26); ctx.fillRect(55, 26, 44, 12);
    ctx.fillRect(60, 96, 34, 64); ctx.fillRect(55, 84, 44, 12);
    GFX.noGlow(ctx);
    GFX.glow(ctx, '#ffd23f', 12);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.ellipse(130, 80, 15, 12, 0.15, 0, 7); ctx.fill();
    GFX.noGlow(ctx);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(136, 76, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(137, 76, 1.8, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.moveTo(142, 80); ctx.lineTo(150, 82); ctx.lineTo(142, 85); ctx.fill();
  },
  create: s => new Flappy(s),
});

})();

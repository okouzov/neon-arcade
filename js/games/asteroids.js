'use strict';
(() => {

const W = 960, H = 640;
const SIZES = { 3: { r: 46, pts: 20 }, 2: { r: 26, pts: 50 }, 1: { r: 14, pts: 100 } };

function wrap(o) {
  if (o.x < -50) o.x += W + 100; if (o.x > W + 50) o.x -= W + 100;
  if (o.y < -50) o.y += H + 100; if (o.y > H + 50) o.y -= H + 100;
}

class Asteroids {
  constructor(shell) {
    this.s = shell;
    this.wave = 1;
    this.lives = 3;
    this.ship = null;
    this.bullets = [];
    this.rocks = [];
    this.particles = [];
    this.respawnT = 0;
    this.spawnShip(true);
    this.newWave();
    this.pushStats();
  }

  pushStats() { this.s.setStats({ Lives: '▲'.repeat(this.lives) || '—', Wave: this.wave }); }

  newWave() {
    for (let i = 0; i < 2 + this.wave; i++) {
      // spawn away from center
      let x, y;
      do { x = Math.random() * W; y = Math.random() * H; }
      while (Math.hypot(x - W / 2, y - H / 2) < 220);
      this.rocks.push(this.makeRock(x, y, 3));
    }
  }

  makeRock(x, y, size) {
    const verts = [];
    const n = 10 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) verts.push(0.72 + Math.random() * 0.4);
    const a = Math.random() * 7;
    const sp = (36 + Math.random() * 50) * (1 + (this.wave - 1) * 0.12) * (4 - size) * 0.55;
    return { x, y, size, verts, rot: Math.random() * 7, vrot: (Math.random() - 0.5) * 1.6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp };
  }

  spawnShip(instant) {
    this.ship = { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, inv: instant ? 2 : 2.6, thrust: false };
  }

  keyDown(e) {
    if (e.code === 'Space' && !e.repeat && this.ship && this.bullets.length < 4) {
      const s = this.ship;
      this.bullets.push({
        x: s.x + Math.cos(s.a) * 16, y: s.y + Math.sin(s.a) * 16,
        vx: Math.cos(s.a) * 520 + s.vx, vy: Math.sin(s.a) * 520 + s.vy, t: 1.1,
      });
      this.s.audio.play('shoot');
    }
  }

  boom(x, y, color, n = 16, sp = 180) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, v = 40 + Math.random() * sp;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.4 + Math.random() * 0.4, color });
    }
  }

  update(dt) {
    const k = this.s.keys;

    if (this.ship) {
      const s = this.ship;
      if (k.has('ArrowLeft') || k.has('KeyA')) s.a -= 4.4 * dt;
      if (k.has('ArrowRight') || k.has('KeyD')) s.a += 4.4 * dt;
      s.thrust = k.has('ArrowUp') || k.has('KeyW');
      if (s.thrust) {
        s.vx += Math.cos(s.a) * 300 * dt;
        s.vy += Math.sin(s.a) * 300 * dt;
        if (Math.random() < 0.5) this.particles.push({
          x: s.x - Math.cos(s.a) * 14, y: s.y - Math.sin(s.a) * 14,
          vx: -Math.cos(s.a) * 120 + (Math.random() - 0.5) * 60,
          vy: -Math.sin(s.a) * 120 + (Math.random() - 0.5) * 60,
          t: 0.25, color: '#ff9a3d',
        });
      }
      const damp = Math.pow(0.45, dt);
      s.vx *= damp; s.vy *= damp;
      s.x += s.vx * dt; s.y += s.vy * dt;
      wrap(s);
      s.inv = Math.max(0, s.inv - dt);
    } else {
      this.respawnT -= dt;
      if (this.respawnT <= 0 && this.lives > 0) {
        // wait until center is clear
        if (!this.rocks.some(r => Math.hypot(r.x - W / 2, r.y - H / 2) < 150)) this.spawnShip(false);
      }
    }

    for (const r of this.rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vrot * dt; wrap(r); }
    for (const b of this.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; wrap(b); }
    this.bullets = this.bullets.filter(b => b.t > 0);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }
    this.particles = this.particles.filter(p => p.t > 0);

    // bullet vs rock
    outer:
    for (const b of this.bullets.slice()) {
      for (const r of this.rocks.slice()) {
        if (Math.hypot(b.x - r.x, b.y - r.y) < SIZES[r.size].r) {
          this.bullets.splice(this.bullets.indexOf(b), 1);
          this.splitRock(r);
          continue outer;
        }
      }
    }

    // ship vs rock
    if (this.ship && this.ship.inv <= 0) {
      for (const r of this.rocks) {
        if (Math.hypot(this.ship.x - r.x, this.ship.y - r.y) < SIZES[r.size].r + 10) {
          this.boom(this.ship.x, this.ship.y, '#cfd6ff', 26, 240);
          this.s.audio.play('bigExplode');
          this.ship = null;
          this.lives--;
          this.pushStats();
          this.respawnT = 1.4;
          if (this.lives <= 0) {
            this.s.audio.play('over');
            this.s.gameOver(this.s.getScore(), { sub: `You cleared ${this.wave - 1} wave${this.wave === 2 ? '' : 's'}.` });
          }
          break;
        }
      }
    }

    if (!this.rocks.length) {
      this.wave++;
      this.s.addScore(150);
      this.s.audio.play('levelup');
      this.newWave();
      this.pushStats();
    }
  }

  splitRock(r) {
    this.rocks.splice(this.rocks.indexOf(r), 1);
    this.s.addScore(SIZES[r.size].pts);
    this.boom(r.x, r.y, '#cfd6ff', 10 + r.size * 4, 120);
    this.s.audio.play(r.size === 3 ? 'bigExplode' : 'explode');
    if (r.size > 1) {
      this.rocks.push(this.makeRock(r.x, r.y, r.size - 1));
      this.rocks.push(this.makeRock(r.x, r.y, r.size - 1));
    }
  }

  draw(ctx) {
    GFX.bg(ctx, W, H, '#05070f', '#02030a');

    // rocks — vector outlines
    ctx.lineWidth = 2.2;
    for (const r of this.rocks) {
      const rad = SIZES[r.size].r;
      ctx.strokeStyle = '#cfd6ff';
      GFX.glow(ctx, '#8ea0ff', 10);
      ctx.beginPath();
      r.verts.forEach((v, i) => {
        const a = r.rot + (i / r.verts.length) * Math.PI * 2;
        const x = r.x + Math.cos(a) * rad * v, y = r.y + Math.sin(a) * rad * v;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.closePath();
      ctx.stroke();
      GFX.noGlow(ctx);
    }

    // bullets
    ctx.fillStyle = '#fff';
    GFX.glow(ctx, '#fff', 8);
    for (const b of this.bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 2.6, 0, 7); ctx.fill(); }
    GFX.noGlow(ctx);

    // particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.t * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      ctx.globalAlpha = 1;
    }

    // ship
    if (this.ship) {
      const s = this.ship;
      if (s.inv <= 0 || Math.floor(s.inv * 10) % 2 === 0) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2.4;
        GFX.glow(ctx, '#33e6ff', 14);
        ctx.beginPath();
        const nose = [s.x + Math.cos(s.a) * 18, s.y + Math.sin(s.a) * 18];
        const l = [s.x + Math.cos(s.a + 2.5) * 15, s.y + Math.sin(s.a + 2.5) * 15];
        const r2 = [s.x + Math.cos(s.a - 2.5) * 15, s.y + Math.sin(s.a - 2.5) * 15];
        const back = [s.x - Math.cos(s.a) * 8, s.y - Math.sin(s.a) * 8];
        ctx.moveTo(...nose); ctx.lineTo(...l); ctx.lineTo(...back); ctx.lineTo(...r2); ctx.closePath();
        ctx.stroke();
        if (s.thrust && Math.random() < 0.7) {
          ctx.strokeStyle = '#ff9a3d';
          ctx.beginPath();
          ctx.moveTo(...l);
          ctx.lineTo(s.x - Math.cos(s.a) * (20 + Math.random() * 8), s.y - Math.sin(s.a) * (20 + Math.random() * 8));
          ctx.lineTo(...r2);
          ctx.stroke();
        }
        GFX.noGlow(ctx);
      }
    }
  }
}

Arcade.register({
  id: 'asteroids',
  name: 'ASTEROIDS',
  year: '1979',
  color: '#cfd6ff',
  tagline: 'Pure vector space combat — thrust, drift and blast the rocks apart.',
  controls: [
    ['← →', 'Rotate ship'],
    ['↑', 'Thrust'],
    ['SPACE', 'Fire (max 4 shots)'],
  ],
  instructions: [
    'Destroy all asteroids to clear the wave.',
    'Big rocks split into two medium, medium into two small.',
    'Small rocks are fast — and worth 100 points.',
    'The screen wraps: leave one side, enter the other.',
    'Momentum is real — thrust gently.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h, '#05070f', '#02030a');
    ctx.strokeStyle = '#cfd6ff';
    ctx.lineWidth = 2;
    GFX.glow(ctx, '#8ea0ff', 8);
    const rock = (cx, cy, r) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const v = 0.72 + ((i * 37) % 10) / 22;
        const x = cx + Math.cos(a) * r * v, y = cy + Math.sin(a) * r * v;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath(); ctx.stroke();
    };
    rock(70, 50, 34); rock(210, 100, 24); rock(150, 35, 14);
    ctx.strokeStyle = '#fff';
    GFX.glow(ctx, '#33e6ff', 12);
    ctx.beginPath();
    ctx.moveTo(120, 110); ctx.lineTo(104, 138); ctx.lineTo(112, 130); ctx.lineTo(126, 136); ctx.closePath();
    ctx.stroke();
    GFX.noGlow(ctx);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(150, 80, 2.5, 0, 7); ctx.fill();
  },
  create: s => new Asteroids(s),
});

})();

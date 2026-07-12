'use strict';
(() => {

/* pixel sprites: 2 animation frames per alien type */
const SPRITES = {
  squid: [
    ['0011100', '0111110', '1101011', '1111111', '0100010', '1011101', '0100010'],
    ['0011100', '0111110', '1101011', '1111111', '1011101', '0100010', '1000001'],
  ],
  crab: [
    ['0100010', '1011101', '1111111', '1101011', '1111111', '0100010', '1000001'],
    ['0100010', '0011100', '1111111', '1101011', '1111111', '1000001', '0100010'],
  ],
  octo: [
    ['0011100', '1111111', '1101011', '1111111', '0011100', '0110110', '1100011'],
    ['0011100', '1111111', '1101011', '1111111', '0011100', '0101010', '0010100'],
  ],
};
const TYPE_BY_ROW = ['squid', 'crab', 'crab', 'octo', 'octo'];
const COLOR_BY_ROW = ['#ff4d6d', '#ffd23f', '#ffd23f', '#7cff4f', '#7cff4f'];
const PTS_BY_ROW = [30, 20, 20, 10, 10];

class Invaders {
  constructor(shell) {
    this.s = shell;
    this.wave = 1;
    this.lives = 3;
    this.newWave();
    this.player = { x: 480, cd: 0 };
    this.bullets = [];
    this.bombs = [];
    this.particles = [];
    this.ufo = null;
    this.ufoT = 12 + Math.random() * 10;
    this.anim = 0;
    this.hitFlash = 0;
    this.pushStats();
  }

  newWave() {
    this.aliens = [];
    const startY = 80 + Math.min(80, (this.wave - 1) * 20);
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 10; c++)
        this.aliens.push({ x: 140 + c * 62, y: startY + r * 46, r, alive: true });
    this.dir = 1;
    this.bombT = 1.2;
    this.shields = [];
    for (let i = 0; i < 4; i++) {
      const cells = [];
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 9; x++)
          if (!(y > 2 && x > 2 && x < 6)) cells.push({ x, y });
      this.shields.push({ x: 120 + i * 216, y: 480, cells });
    }
  }

  pushStats() { this.s.setStats({ Lives: '❤'.repeat(this.lives) || '—', Wave: this.wave }); }

  boom(x, y, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, sp = 50 + Math.random() * 200;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0.5, color });
    }
  }

  keyDown(e) { if (e.code === 'Space' && !e.repeat) this.shoot(); }
  mouseDown() { this.shoot(); }
  mouseMove(p) { this.player.x = Math.max(30, Math.min(930, p.x)); }

  shoot() {
    if (this.player.cd > 0 || this.bullets.length >= 2 || this.dead) return;
    this.bullets.push({ x: this.player.x, y: 566 });
    this.player.cd = 0.32;
    this.s.audio.play('shoot');
  }

  update(dt) {
    this.anim += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.dead) {
      this.dead -= dt;
      if (this.dead <= 0) {
        this.dead = 0;
        if (this.lives <= 0) {
          this.s.audio.play('over');
          this.s.gameOver(this.s.getScore(), { sub: `You survived to wave ${this.wave}.` });
        }
      }
      return;
    }

    // player
    const spd = 420 * dt;
    if (this.s.keys.has('ArrowLeft') || this.s.keys.has('KeyA')) this.player.x -= spd;
    if (this.s.keys.has('ArrowRight') || this.s.keys.has('KeyD')) this.player.x += spd;
    this.player.x = Math.max(30, Math.min(930, this.player.x));
    this.player.cd -= dt;

    // aliens march
    const alive = this.aliens.filter(a => a.alive);
    const speed = (16 + (50 - alive.length) * 3.4) * (1 + (this.wave - 1) * 0.15);
    let minX = 1e9, maxX = -1e9, maxY = -1e9;
    for (const a of alive) { minX = Math.min(minX, a.x); maxX = Math.max(maxX, a.x); maxY = Math.max(maxY, a.y); }
    let drop = false;
    if ((this.dir > 0 && maxX > 910) || (this.dir < 0 && minX < 50)) { this.dir *= -1; drop = true; }
    for (const a of alive) { a.x += speed * this.dir * dt; if (drop) a.y += 22; }

    if (maxY > 545) {
      this.lives = 0;
      this.s.audio.play('bigExplode');
      this.boom(this.player.x, 585, '#7cff4f', 30);
      this.dead = 1.2;
      this.pushStats();
      return;
    }

    // bombs
    this.bombT -= dt;
    if (this.bombT <= 0 && alive.length) {
      this.bombT = Math.max(0.3, 1.15 - this.wave * 0.1) * (0.5 + Math.random());
      // bottom-most alien of a random column
      const byCol = {};
      for (const a of alive) {
        const col = Math.round(a.x / 62);
        if (!byCol[col] || a.y > byCol[col].y) byCol[col] = a;
      }
      const shooters = Object.values(byCol);
      const sh = shooters[Math.floor(Math.random() * shooters.length)];
      this.bombs.push({ x: sh.x, y: sh.y + 20 });
    }

    // move projectiles
    for (const b of this.bullets) b.y -= 620 * dt;
    for (const b of this.bombs) b.y += (200 + this.wave * 18) * dt;
    this.bullets = this.bullets.filter(b => b.y > 40);
    this.bombs = this.bombs.filter(b => b.y < 640);

    // ufo
    this.ufoT -= dt;
    if (this.ufoT <= 0 && !this.ufo) {
      this.ufo = { x: -50, dir: 1 };
      this.ufoT = 18 + Math.random() * 14;
    }
    if (this.ufo) {
      this.ufo.x += 130 * dt;
      if (this.ufo.x > 1010) this.ufo = null;
    }

    // bullet hits
    for (const b of this.bullets.slice()) {
      let hit = false;
      for (const a of alive) {
        if (!a.alive) continue;
        if (Math.abs(b.x - a.x) < 22 && Math.abs(b.y - a.y) < 18) {
          a.alive = false;
          this.s.addScore(PTS_BY_ROW[a.r] * this.wave);
          this.boom(a.x, a.y, COLOR_BY_ROW[a.r]);
          this.s.audio.play('explode');
          hit = true;
          break;
        }
      }
      if (!hit && this.ufo && Math.abs(b.x - this.ufo.x) < 28 && Math.abs(b.y - 60) < 14) {
        const pts = [100, 150, 200, 300][Math.floor(Math.random() * 4)];
        this.s.addScore(pts);
        this.boom(this.ufo.x, 60, '#ff3fd4', 22);
        this.popup = { x: this.ufo.x, y: 60, text: pts, t: 1 };
        this.ufo = null;
        this.s.audio.play('bigExplode');
        hit = true;
      }
      if (!hit) hit = this.shieldHit(b.x, b.y);
      if (hit) this.bullets.splice(this.bullets.indexOf(b), 1);
    }

    // bomb hits
    for (const b of this.bombs.slice()) {
      if (this.shieldHit(b.x, b.y)) { this.bombs.splice(this.bombs.indexOf(b), 1); continue; }
      if (Math.abs(b.x - this.player.x) < 24 && b.y > 570 && b.y < 605) {
        this.bombs.splice(this.bombs.indexOf(b), 1);
        this.lives--;
        this.pushStats();
        this.boom(this.player.x, 585, '#7cff4f', 26);
        this.s.audio.play('bigExplode');
        this.hitFlash = 0.4;
        this.dead = 1.0;
      }
    }

    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }
    this.particles = this.particles.filter(p => p.t > 0);
    if (this.popup) { this.popup.t -= dt; if (this.popup.t <= 0) this.popup = null; }

    if (!alive.length) {
      this.wave++;
      this.s.addScore(200);
      this.s.audio.play('levelup');
      this.newWave();
      this.bullets = [];
      this.bombs = [];
      this.pushStats();
    }
  }

  shieldHit(x, y) {
    for (const sh of this.shields) {
      if (x < sh.x || x > sh.x + 9 * 8 || y < sh.y || y > sh.y + 5 * 8) continue;
      const cx = Math.floor((x - sh.x) / 8), cy = Math.floor((y - sh.y) / 8);
      const idx = sh.cells.findIndex(c => Math.abs(c.x - cx) <= 1 && Math.abs(c.y - cy) <= 0);
      if (idx >= 0) {
        // erode a small blast area
        for (let i = sh.cells.length - 1; i >= 0; i--) {
          const c = sh.cells[i];
          if (Math.abs(c.x - cx) + Math.abs(c.y - cy) <= 1) sh.cells.splice(i, 1);
        }
        return true;
      }
    }
    return false;
  }

  drawSprite(ctx, type, frame, x, y, color, scale = 3.2) {
    const rows = SPRITES[type][frame];
    GFX.glow(ctx, color, 6);
    ctx.fillStyle = color;
    for (let r = 0; r < rows.length; r++)
      for (let c = 0; c < rows[r].length; c++)
        if (rows[r][c] === '1')
          ctx.fillRect(x + (c - 3.5) * scale, y + (r - 3.5) * scale, scale - 0.4, scale - 0.4);
    GFX.noGlow(ctx);
  }

  draw(ctx) {
    GFX.bg(ctx, 960, 640, '#070c18', '#04060c');
    if (this.hitFlash > 0) {
      ctx.fillStyle = `rgba(255,60,60,${this.hitFlash * 0.4})`;
      ctx.fillRect(0, 0, 960, 640);
    }

    const frame = Math.floor(this.anim * 2.2) % 2;
    for (const a of this.aliens)
      if (a.alive) this.drawSprite(ctx, TYPE_BY_ROW[a.r], frame, a.x, a.y, COLOR_BY_ROW[a.r]);

    if (this.ufo) {
      GFX.glow(ctx, '#ff3fd4', 14);
      ctx.fillStyle = '#ff3fd4';
      ctx.beginPath(); ctx.ellipse(this.ufo.x, 60, 26, 10, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(this.ufo.x, 54, 12, 7, 0, Math.PI, 0); ctx.fill();
      GFX.noGlow(ctx);
    }

    // shields
    ctx.fillStyle = '#3dff9a';
    GFX.glow(ctx, '#3dff9a', 4);
    for (const sh of this.shields)
      for (const c of sh.cells)
        ctx.fillRect(sh.x + c.x * 8, sh.y + c.y * 8, 7, 7);
    GFX.noGlow(ctx);

    // projectiles
    ctx.fillStyle = '#fff';
    GFX.glow(ctx, '#fff', 8);
    for (const b of this.bullets) ctx.fillRect(b.x - 2, b.y - 8, 4, 14);
    GFX.noGlow(ctx);
    ctx.fillStyle = '#ffd23f';
    GFX.glow(ctx, '#ffd23f', 8);
    for (const b of this.bombs) {
      ctx.beginPath();
      const zig = Math.sin(b.y / 6) * 3;
      ctx.fillRect(b.x - 2 + zig, b.y - 7, 4, 12);
    }
    GFX.noGlow(ctx);

    // player cannon
    if (!this.dead || Math.floor(this.dead * 12) % 2) {
      const x = this.player.x;
      GFX.glow(ctx, '#7cff4f', 12);
      ctx.fillStyle = '#7cff4f';
      ctx.fillRect(x - 26, 584, 52, 14);
      ctx.fillRect(x - 16, 576, 32, 8);
      ctx.fillRect(x - 4, 566, 8, 12);
      GFX.noGlow(ctx);
    }

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.t * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      ctx.globalAlpha = 1;
    }
    if (this.popup) GFX.pixelText(ctx, this.popup.text, this.popup.x, 60 - (1 - this.popup.t) * 18, 12, '#ff3fd4');

    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.fillRect(0, 614, 960, 2);
  }
}

Arcade.register({
  id: 'invaders',
  name: 'SPACE INVADERS',
  year: '1978',
  color: '#7cff4f',
  tagline: 'Hold the line against descending alien waves. They only get faster.',
  controls: [
    ['← → / MOUSE', 'Move cannon'],
    ['SPACE / CLICK', 'Fire'],
  ],
  instructions: [
    'Shoot all 50 invaders before they reach the ground.',
    'Bottom rows 10 pts, middle 20, top 30 — × wave number.',
    'The fewer invaders remain, the faster they march.',
    'Shields absorb fire from both sides — they erode.',
    'Hit the pink UFO for a 100–300 point bonus.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h, '#070c18', '#04060c');
    const draw = (rows, x, y, color, s) => {
      ctx.fillStyle = color;
      GFX.glow(ctx, color, 6);
      for (let r = 0; r < rows.length; r++)
        for (let c = 0; c < rows[r].length; c++)
          if (rows[r][c] === '1') ctx.fillRect(x + c * s, y + r * s, s - 0.4, s - 0.4);
      GFX.noGlow(ctx);
    };
    for (let i = 0; i < 5; i++) draw(SPRITES.crab[0], 30 + i * 48, 18, '#ffd23f', 2.6);
    for (let i = 0; i < 5; i++) draw(SPRITES.octo[1], 30 + i * 48, 46, '#7cff4f', 2.6);
    ctx.fillStyle = '#7cff4f';
    GFX.glow(ctx, '#7cff4f', 10);
    ctx.fillRect(120, 132, 40, 10);
    ctx.fillRect(136, 124, 8, 8);
    GFX.noGlow(ctx);
    ctx.fillStyle = '#fff';
    ctx.fillRect(139, 100, 3, 12);
  },
  create: s => new Invaders(s),
});

})();

'use strict';
(() => {

const T = 48, COLS = 20, ROWS = 13;
const OY = (640 - ROWS * T) / 2;
const HOME_COLS = [2, 6, 10, 14, 18];

class Frogger {
  constructor(shell) {
    this.s = shell;
    this.level = 1;
    this.lives = 3;
    this.homes = [];
    this.buildLanes();
    this.resetFrog();
    this.pushStats();
  }

  buildLanes() {
    const sp = 1 + (this.level - 1) * 0.18;
    // river rows 1-5: platforms; road rows 7-11: vehicles
    this.lanes = [
      { row: 1, type: 'log', dir: 1, speed: 75 * sp, len: 3.4, gap: 4.6, color: '#8a5a2b' },
      { row: 2, type: 'turtle', dir: -1, speed: 95 * sp, len: 2.6, gap: 3.6, color: '#2fbf71' },
      { row: 3, type: 'log', dir: 1, speed: 130 * sp, len: 4.4, gap: 5.4, color: '#a06a34' },
      { row: 4, type: 'turtle', dir: -1, speed: 70 * sp, len: 2.0, gap: 3.4, color: '#2fbf71' },
      { row: 5, type: 'log', dir: 1, speed: 100 * sp, len: 2.8, gap: 4.2, color: '#8a5a2b' },
      { row: 7, type: 'car', dir: -1, speed: 120 * sp, len: 1.6, gap: 5.5, color: '#ffd23f' },
      { row: 8, type: 'truck', dir: 1, speed: 85 * sp, len: 2.6, gap: 6.2, color: '#b45cff' },
      { row: 9, type: 'car', dir: -1, speed: 200 * sp, len: 1.5, gap: 7.5, color: '#33e6ff' },
      { row: 10, type: 'car', dir: 1, speed: 105 * sp, len: 1.6, gap: 4.8, color: '#ff9a3d' },
      { row: 11, type: 'car', dir: -1, speed: 150 * sp, len: 1.6, gap: 6, color: '#ff4d6d' },
    ];
    for (const l of this.lanes) {
      l.items = [];
      const period = (l.len + l.gap) * T;
      const count = Math.ceil(1200 / period) + 1;
      const off = Math.random() * period;
      for (let i = 0; i < count; i++) l.items.push({ x: -120 + off + i * period });
    }
  }

  resetFrog() {
    this.frog = { col: 10, row: 12, x: 10 * T + T / 2, hopT: 0 };
    this.maxRow = 12;
    this.timer = 40;
    this.dead = 0;
  }

  pushStats() {
    this.s.setStats({ Lives: '🐸'.repeat(this.lives) || '—', Level: this.level, Homes: `${this.homes.length}/5` });
  }

  keyDown(e) {
    if (this.dead > 0) return;
    const f = this.frog;
    let moved = false;
    switch (e.code) {
      case 'ArrowUp': case 'KeyW':
        if (f.row > 0) {
          f.row--;
          moved = true;
          if (f.row < this.maxRow) { this.maxRow = f.row; this.s.addScore(10); }
        }
        break;
      case 'ArrowDown': case 'KeyS': if (f.row < 12) { f.row++; moved = true; } break;
      case 'ArrowLeft': case 'KeyA': if (f.x > T) { f.x -= T; moved = true; } break;
      case 'ArrowRight': case 'KeyD': if (f.x < 960 - T) { f.x += T; moved = true; } break;
    }
    if (moved) { this.s.audio.play('jump'); f.hopT = 0.12; }
  }

  die(splash) {
    this.dead = 1.1;
    this.s.audio.play(splash ? 'splash' : 'hit');
  }

  update(dt) {
    if (this.dead > 0) {
      this.dead -= dt;
      if (this.dead <= 0) {
        this.lives--;
        this.pushStats();
        if (this.lives <= 0) {
          this.s.audio.play('over');
          this.s.gameOver(this.s.getScore(), { sub: `Level ${this.level} · ${this.homes.length} frogs home.` });
        } else this.resetFrog();
      }
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) { this.die(false); return; }

    const f = this.frog;
    f.hopT = Math.max(0, f.hopT - dt);

    // move lanes
    for (const l of this.lanes) {
      for (const it of l.items) {
        it.x += l.speed * l.dir * dt;
        const period = (l.len + l.gap) * T;
        const total = Math.ceil(1200 / period) * period + period;
        if (l.dir > 0 && it.x > 1080) it.x -= total;
        if (l.dir < 0 && it.x < -160) it.x += total;
      }
    }

    const row = f.row;

    if (row >= 1 && row <= 5) {
      // river: must be on a platform
      const lane = this.lanes.find(l => l.row === row);
      let on = null;
      for (const it of lane.items)
        if (f.x > it.x - 8 && f.x < it.x + lane.len * T + 8) { on = it; break; }
      if (!on) { this.die(true); return; }
      f.x += lane.speed * lane.dir * dt;
      if (f.x < 10 || f.x > 950) { this.die(true); return; }
    } else if (row >= 7 && row <= 11) {
      const lane = this.lanes.find(l => l.row === row);
      for (const it of lane.items)
        if (f.x > it.x + 6 && f.x < it.x + lane.len * T - 6) { this.die(false); return; }
    } else if (row === 0) {
      // reaching a home bay
      const col = Math.round((f.x - T / 2) / T);
      const home = HOME_COLS.find(hc => Math.abs(hc - col) <= 1 && !this.homes.includes(hc));
      if (home !== undefined) {
        this.homes.push(home);
        this.s.addScore(50 + Math.floor(this.timer) * 2);
        this.s.audio.play('coin');
        if (this.homes.length === 5) {
          this.s.addScore(1000);
          this.s.audio.play('win');
          this.level++;
          this.homes = [];
          this.buildLanes();
        }
        this.pushStats();
        this.resetFrog();
      } else {
        this.die(true);
        return;
      }
    }
  }

  draw(ctx) {
    // zones
    GFX.bg(ctx, 960, 640, '#071018', '#040a10');
    const rowY = r => OY + r * T;

    // water
    const wg = ctx.createLinearGradient(0, rowY(1), 0, rowY(6));
    wg.addColorStop(0, '#0a2a55'); wg.addColorStop(1, '#0c3a6e');
    ctx.fillStyle = wg;
    ctx.fillRect(0, rowY(1), 960, 5 * T);
    // water shimmer
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    const tnow = performance.now() / 900;
    for (let i = 0; i < 24; i++) {
      const x = ((i * 173 + tnow * 60) % 1000) - 20;
      ctx.fillRect(x, rowY(1) + (i % 5) * T + T / 2, 34, 2);
    }

    // grass strips
    for (const r of [0, 6, 12]) {
      const gg = ctx.createLinearGradient(0, rowY(r), 0, rowY(r) + T);
      gg.addColorStop(0, '#123f22'); gg.addColorStop(1, '#0c2e18');
      ctx.fillStyle = gg;
      ctx.fillRect(0, rowY(r), 960, T);
    }
    // road
    ctx.fillStyle = '#10131c';
    ctx.fillRect(0, rowY(7), 960, 5 * T);
    ctx.strokeStyle = 'rgba(255,255,255,.15)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 22]);
    for (let r = 8; r <= 11; r++) { ctx.beginPath(); ctx.moveTo(0, rowY(r)); ctx.lineTo(960, rowY(r)); ctx.stroke(); }
    ctx.setLineDash([]);

    // homes
    for (const hc of HOME_COLS) {
      const x = hc * T + T / 2;
      ctx.fillStyle = '#05070d';
      GFX.rr(ctx, x - T * 0.9, rowY(0) + 4, T * 1.8, T - 8, 10);
      ctx.fill();
      if (this.homes.includes(hc)) this.drawFrog(ctx, x, rowY(0) + T / 2, 0.9, '#3dff9a');
    }

    // river platforms
    for (const l of this.lanes) {
      if (l.row > 5) continue;
      const y = rowY(l.row);
      for (const it of l.items) {
        if (l.type === 'log') {
          GFX.rr(ctx, it.x, y + 8, l.len * T, T - 16, 14);
          const lg = ctx.createLinearGradient(0, y, 0, y + T);
          lg.addColorStop(0, l.color); lg.addColorStop(1, '#4a2f14');
          ctx.fillStyle = lg;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,.35)';
          ctx.lineWidth = 2;
          for (let i = 1; i < l.len; i++) { ctx.beginPath(); ctx.moveTo(it.x + i * T, y + 12); ctx.lineTo(it.x + i * T, y + T - 12); ctx.stroke(); }
        } else {
          for (let i = 0; i < Math.round(l.len); i++) {
            const cx = it.x + i * T + T / 2;
            ctx.fillStyle = '#2fbf71';
            GFX.glow(ctx, '#2fbf71', 6);
            ctx.beginPath(); ctx.ellipse(cx, y + T / 2, 19, 14, 0, 0, 7); ctx.fill();
            GFX.noGlow(ctx);
            ctx.fillStyle = '#1a7a46';
            ctx.beginPath(); ctx.ellipse(cx, y + T / 2, 11, 8, 0, 0, 7); ctx.fill();
          }
        }
      }
    }

    // vehicles
    for (const l of this.lanes) {
      if (l.row < 7) continue;
      const y = rowY(l.row);
      for (const it of l.items) {
        const w = l.len * T;
        GFX.rr(ctx, it.x + 3, y + 7, w - 6, T - 14, 9);
        const vg = ctx.createLinearGradient(0, y, 0, y + T);
        vg.addColorStop(0, l.color); vg.addColorStop(1, 'rgba(0,0,0,.45)');
        ctx.fillStyle = vg;
        GFX.glow(ctx, l.color, 8);
        ctx.fill();
        GFX.noGlow(ctx);
        // windshield
        ctx.fillStyle = 'rgba(180,230,255,.35)';
        const wx = l.dir > 0 ? it.x + w - 22 : it.x + 8;
        GFX.rr(ctx, wx, y + 12, 14, T - 24, 4);
        ctx.fill();
        // headlights
        ctx.fillStyle = '#fff';
        const hx = l.dir > 0 ? it.x + w - 7 : it.x + 3;
        ctx.fillRect(hx, y + 11, 4, 6);
        ctx.fillRect(hx, y + T - 17, 4, 6);
      }
    }

    // frog
    if (this.dead <= 0 || Math.floor(this.dead * 10) % 2 === 0) {
      const f = this.frog;
      const y = rowY(f.row) + T / 2 - (f.hopT > 0 ? 8 : 0);
      this.drawFrog(ctx, f.x, y, f.hopT > 0 ? 1.15 : 1, '#7cff4f');
    }

    // timer bar
    const tw = Math.max(0, this.timer / 40) * 300;
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    GFX.rr(ctx, 954 - 310, 618, 306, 14, 7); ctx.fill();
    ctx.fillStyle = this.timer < 10 ? '#ff4d6d' : '#3dff9a';
    if (tw > 8) { GFX.rr(ctx, 954 - 307, 621, tw, 8, 4); ctx.fill(); }
    GFX.pixelText(ctx, 'TIME', 954 - 330, 625, 9, '#8a93ad', 'right');
  }

  drawFrog(ctx, x, y, s, color) {
    GFX.glow(ctx, color, 10);
    ctx.fillStyle = color;
    // legs
    ctx.beginPath();
    ctx.ellipse(x - 13 * s, y + 6 * s, 6 * s, 9 * s, -0.5, 0, 7);
    ctx.ellipse(x + 13 * s, y + 6 * s, 6 * s, 9 * s, 0.5, 0, 7);
    ctx.fill();
    // body
    ctx.beginPath(); ctx.ellipse(x, y, 12 * s, 14 * s, 0, 0, 7); ctx.fill();
    GFX.noGlow(ctx);
    // eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x - 5 * s, y - 10 * s, 3.5 * s, 0, 7); ctx.arc(x + 5 * s, y - 10 * s, 3.5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(x - 5 * s, y - 11 * s, 1.6 * s, 0, 7); ctx.arc(x + 5 * s, y - 11 * s, 1.6 * s, 0, 7); ctx.fill();
  }
}

Arcade.register({
  id: 'frogger',
  name: 'FROGGER',
  year: '1981',
  color: '#7cff4f',
  tagline: 'Cross five lanes of traffic and a raging river. Five frogs to safety.',
  controls: [
    ['← ↑ ↓ →', 'Hop one tile'],
    ['P / ESC', 'Pause'],
  ],
  instructions: [
    'Reach the 5 dark bays at the top — one frog each.',
    'Roads kill on touch; water kills unless you ride logs or turtles.',
    'Logs and turtles carry you — don’t drift off screen.',
    'Each new row forward: 10 pts. Home: 50 + time bonus.',
    'All 5 home = 1000 pts and a faster level.',
  ],
  thumb(ctx, w, h) {
    ctx.fillStyle = '#0c3a6e'; ctx.fillRect(0, 0, w, 64);
    ctx.fillStyle = '#123f22'; ctx.fillRect(0, 64, w, 26);
    ctx.fillStyle = '#10131c'; ctx.fillRect(0, 90, w, 70);
    ctx.fillStyle = '#8a5a2b';
    GFX.rr(ctx, 20, 14, 100, 22, 10); ctx.fill();
    GFX.rr(ctx, 170, 40, 80, 20, 10); ctx.fill();
    const car = (x, y, c, w2) => {
      GFX.rr(ctx, x, y, w2, 22, 6);
      ctx.fillStyle = c; GFX.glow(ctx, c, 8); ctx.fill(); GFX.noGlow(ctx);
    };
    car(30, 98, '#ffd23f', 42); car(150, 98, '#ff4d6d', 42); car(90, 128, '#33e6ff', 60);
    GFX.glow(ctx, '#7cff4f', 10);
    ctx.fillStyle = '#7cff4f';
    ctx.beginPath(); ctx.ellipse(230, 75, 9, 11, 0, 0, 7); ctx.fill();
    GFX.noGlow(ctx);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(226, 67, 2.5, 0, 7); ctx.arc(234, 67, 2.5, 0, 7); ctx.fill();
  },
  create: s => new Frogger(s),
});

})();

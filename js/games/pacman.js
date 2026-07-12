'use strict';
(() => {

const MAP = [
  '###################',
  '#........#........#',
  '#o##.###.#.###.##o#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.##.###.##.####',
  '####.#       #.####',
  '####.# ##=## #.####',
  '       #   #       ',
  '####.# ##### #.####',
  '####.#       #.####',
  '####.##.###.##.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o...............o#',
  '#.##.#.#####.#.##.#',
  '#....#.......#....#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '###################',
];
const COLS = 19, ROWS = 21, T = 28;
const OX = (960 - COLS * T) / 2, OY = (640 - ROWS * T) / 2;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

class Pacman {
  constructor(shell) {
    this.s = shell;
    this.level = 1;
    this.lives = 3;
    this.nextLife = 10000;
    this.resetBoard();
    this.resetActors('READY!');
    this.pushStats();
  }

  resetBoard() {
    this.grid = MAP.map(r => r.split(''));
    this.pellets = 0;
    for (const row of this.grid) for (const c of row) if (c === '.' || c === 'o') this.pellets++;
    this.eaten = 0;
  }

  resetActors(msg) {
    this.pac = { tx: 9, ty: 17, ox: 0, oy: 0, dx: -1, dy: 0, wdx: -1, wdy: 0, mouth: 0 };
    const mk = (name, color, sx, sy, corner, release, inHouse) => ({
      name, color, tx: sx, ty: sy, ox: 0, oy: 0, dx: -1, dy: 0,
      corner, release, inHouse, mode: 'norm', bob: Math.random() * 6, script: null,
    });
    this.ghosts = [
      mk('blinky', '#ff3b3b', 9, 7, [17, 1], 0, false),
      mk('pinky', '#ffa7de', 9, 9, [1, 1], 2, true),
      mk('inky', '#4dd8ff', 8, 9, [17, 19], 5, true),
      mk('clyde', '#ffb24d', 10, 9, [1, 19], 8, true),
    ];
    this.fright = 0;
    this.chain = 0;
    this.phase = 0;
    this.phaseT = 0;
    this.phases = [7, 20, 7, 20, 5, 20, 5, 1e9]; // scatter/chase alternating
    this.freeze = 1.6;
    this.msg = msg;
    this.dying = 0;
    this.flash = 0;
    this.time = 0;
  }

  cell(tx, ty) {
    ty = Math.round(ty);
    tx = ((Math.round(tx) % COLS) + COLS) % COLS;
    if (ty < 0 || ty >= ROWS) return '#';
    return this.grid[ty][tx];
  }
  open(tx, ty, gateOK) {
    const c = this.cell(tx, ty);
    return c !== '#' && (c !== '=' || gateOK);
  }

  pushStats() {
    this.s.setStats({ Lives: '❤'.repeat(this.lives) || '—', Level: this.level, Dots: this.pellets });
  }

  /* ---------- movement core ---------- */
  advance(e, dist, decide, gateOK) {
    let guard = 0;
    while (dist > 1e-6 && guard++ < 60) {
      if (!e.dx && !e.dy) { decide(e); if (!e.dx && !e.dy) return; }
      const off = e.ox * e.dx + e.oy * e.dy;
      if (off < -1e-9) {
        const step = Math.min(dist, -off);
        e.ox += e.dx * step; e.oy += e.dy * step; dist -= step;
        if (Math.abs(e.ox * e.dx + e.oy * e.dy) < 1e-9) {
          e.ox = 0; e.oy = 0;
          decide(e);
          if (!this.open(e.tx + e.dx, e.ty + e.dy, gateOK)) { e.dx = 0; e.dy = 0; return; }
        }
      } else if (off < 1e-9) {
        // at center
        decide(e);
        if (!this.open(e.tx + e.dx, e.ty + e.dy, gateOK)) { e.dx = 0; e.dy = 0; return; }
        const step = Math.min(dist, 0.5);
        e.ox += e.dx * step; e.oy += e.dy * step; dist -= step;
      } else {
        const step = Math.min(dist, 0.5 - off);
        e.ox += e.dx * step; e.oy += e.dy * step; dist -= step;
        if (0.5 - (e.ox * e.dx + e.oy * e.dy) < 1e-9) {
          e.tx += e.dx; e.ty += e.dy;
          e.tx = ((e.tx % COLS) + COLS) % COLS;
          e.ox = -e.dx * 0.5; e.oy = -e.dy * 0.5;
        }
      }
    }
  }

  /* ---------- update ---------- */
  update(dt) {
    this.time += dt;

    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0) {
        this.level++;
        this.resetBoard();
        this.resetActors('LEVEL ' + this.level);
        this.pushStats();
      }
      return;
    }
    if (this.dying > 0) {
      this.dying -= dt;
      if (this.dying <= 0) {
        this.lives--;
        this.pushStats();
        if (this.lives <= 0) {
          this.s.gameOver(this.s.getScore(), { sub: `You reached level ${this.level}.` });
        } else {
          this.resetActors('READY!');
        }
      }
      return;
    }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    this.msg = '';

    // mode schedule
    if (this.fright > 0) {
      this.fright -= dt;
      if (this.fright <= 0) { this.chain = 0; }
    } else {
      this.phaseT += dt;
      if (this.phaseT > this.phases[this.phase]) { this.phaseT = 0; this.phase = Math.min(this.phase + 1, this.phases.length - 1); }
    }
    const scatter = this.phase % 2 === 0;

    // pac-man
    const pacSpeed = Math.min(6.4, 4.9 + this.level * 0.15);
    this.pac.mouth += dt * 10;

    // generous cornering: if a perpendicular turn is requested while close to a
    // tile centre (just before OR just after it), snap to the centre and turn now
    const p = this.pac;
    if ((p.wdx !== p.dx || p.wdy !== p.dy) && (p.wdx || p.wdy) &&
        !(p.wdx === -p.dx && p.wdy === -p.dy)) {
      const near = Math.abs(p.ox) + Math.abs(p.oy);
      if (near <= 0.42 && this.open(p.tx + p.wdx, p.ty + p.wdy, false)) {
        p.ox = 0; p.oy = 0;
        p.dx = p.wdx; p.dy = p.wdy;
      }
    }

    this.advance(this.pac, pacSpeed * dt, pp => {
      if (this.open(pp.tx + pp.wdx, pp.ty + pp.wdy, false)) { pp.dx = pp.wdx; pp.dy = pp.wdy; }
    }, false);

    // eat pellets
    const px = Math.round(this.pac.tx), py = Math.round(this.pac.ty);
    const c = this.grid[py] && this.grid[py][px];
    if (c === '.' || c === 'o') {
      this.grid[py][px] = ' ';
      this.pellets--; this.eaten++;
      if (c === '.') {
        this.s.addScore(10);
        if (this.eaten % 2 === 0) this.s.audio.play('eat');
      } else {
        this.s.addScore(50);
        this.s.audio.play('power');
        this.fright = Math.max(2.5, 7.5 - this.level * 0.5);
        this.chain = 0;
        for (const g of this.ghosts) if (g.mode === 'norm' && !g.inHouse) { g.dx *= -1; g.dy *= -1; }
      }
      this.pushStats();
      if (this.pellets === 0) { this.flash = 2; this.s.audio.play('win'); return; }
    }

    // extra life
    if (this.s.getScore() >= this.nextLife) {
      this.nextLife += 10000;
      if (this.lives < 5) { this.lives++; this.s.audio.play('levelup'); this.pushStats(); }
    }

    // ghosts
    const gSpeedBase = Math.min(6.2, 4.4 + this.level * 0.15);
    for (const g of this.ghosts) {
      g.bob += dt * 6;

      if (g.inHouse) {
        g.release -= dt;
        if (g.release <= 0 && !g.script) g.script = 'exit';
        if (g.script !== 'exit') g.oy = Math.sin(g.bob) * 0.18;
        if (g.script === 'exit') {
          // slide to house center, then rise through the gate
          if (Math.abs(g.tx + g.ox - 9) > 0.05) {
            const d = Math.sign(9 - (g.tx + g.ox)) * 2.2 * dt;
            g.ox += d;
            if (Math.abs(g.tx + g.ox - 9) <= 0.06) { g.tx = 9; g.ox = 0; }
          } else {
            g.tx = 9; g.ox = 0;
            g.oy -= 2.2 * dt;
            if (g.ty + g.oy <= 7) { g.ty = 7; g.oy = 0; g.inHouse = false; g.script = null; g.dx = Math.random() < 0.5 ? 1 : -1; g.dy = 0; }
          }
        }
        continue;
      }

      if (g.script === 'enter') {
        // eyes descend into the house, then respawn
        g.oy += 3 * dt;
        if (g.ty + g.oy >= 9) { g.ty = 9; g.oy = 0; g.mode = 'norm'; g.script = 'exit'; g.inHouse = true; g.release = 0.5; }
        continue;
      }

      let speed = g.mode === 'eyes' ? 10 : (this.fright > 0 && g.mode === 'norm' ? 3.1 : gSpeedBase);

      this.advance(g, speed * dt, gh => {
        const target = this.ghostTarget(gh, scatter);
        const opts = [];
        for (const [dx, dy] of DIRS) {
          if (dx === -gh.dx && dy === -gh.dy) continue; // no reversing
          const gateOK = gh.mode === 'eyes';
          if (this.open(gh.tx + dx, gh.ty + dy, gateOK)) opts.push([dx, dy]);
        }
        if (!opts.length) { gh.dx *= -1; gh.dy *= -1; return; }
        if (this.fright > 0 && gh.mode === 'norm') {
          const [dx, dy] = opts[Math.floor(Math.random() * opts.length)];
          gh.dx = dx; gh.dy = dy;
        } else {
          let best = null, bd = 1e9;
          for (const [dx, dy] of opts) {
            let nx = gh.tx + dx, ny = gh.ty + dy;
            const d = (nx - target[0]) ** 2 + (ny - target[1]) ** 2;
            if (d < bd) { bd = d; best = [dx, dy]; }
          }
          gh.dx = best[0]; gh.dy = best[1];
        }
      }, g.mode === 'eyes');

      // eyes reached the gate tile above the house
      if (g.mode === 'eyes' && Math.round(g.tx) === 9 && Math.round(g.ty) === 7 && Math.abs(g.ox) < 0.15 && Math.abs(g.oy) < 0.15) {
        g.tx = 9; g.ty = 7; g.ox = 0; g.oy = 0; g.dx = 0; g.dy = 0; g.script = 'enter';
      }

      // collision with pac-man
      const dx = (g.tx + g.ox) - (this.pac.tx + this.pac.ox);
      const dy = (g.ty + g.oy) - (this.pac.ty + this.pac.oy);
      if (dx * dx + dy * dy < 0.45 && g.mode === 'norm' && !g.inHouse) {
        if (this.fright > 0) {
          g.mode = 'eyes';
          const pts = 200 * Math.pow(2, this.chain++);
          this.s.addScore(pts);
          this.s.audio.play('ghost');
          this.popup = { x: g.tx + g.ox, y: g.ty + g.oy, text: pts, t: 1 };
        } else {
          this.dying = 1.6;
          this.s.audio.play('death');
          return;
        }
      }
    }
    if (this.popup) { this.popup.t -= dt; if (this.popup.t <= 0) this.popup = null; }
  }

  ghostTarget(g, scatter) {
    if (g.mode === 'eyes') return [9, 7];
    if (scatter) return g.corner;
    const p = this.pac;
    const px = Math.round(p.tx), py = Math.round(p.ty);
    switch (g.name) {
      case 'blinky': return [px, py];
      case 'pinky': return [px + p.dx * 4, py + p.dy * 4];
      case 'inky': {
        const b = this.ghosts[0];
        const ax = px + p.dx * 2, ay = py + p.dy * 2;
        return [ax + (ax - Math.round(b.tx)), ay + (ay - Math.round(b.ty))];
      }
      case 'clyde': {
        const d = (Math.round(g.tx) - px) ** 2 + (Math.round(g.ty) - py) ** 2;
        return d > 64 ? [px, py] : g.corner;
      }
    }
    return [px, py];
  }

  keyDown(e) {
    const map = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
    const d = map[e.code];
    if (!d) return;
    const p = this.pac;
    p.wdx = d[0]; p.wdy = d[1];
    // instant reversal
    if (d[0] === -p.dx && d[1] === -p.dy && (p.dx || p.dy)) { p.dx = d[0]; p.dy = d[1]; p.ox *= 1; p.oy *= 1; }
  }

  /* ---------- draw ---------- */
  px(tx, ox) { return OX + (tx + ox) * T + T / 2; }
  py(ty, oy) { return OY + (ty + oy) * T + T / 2; }

  draw(ctx) {
    GFX.bg(ctx);

    // maze
    const flashOn = this.flash > 0 && Math.floor(this.flash * 8) % 2 === 0;
    ctx.lineWidth = 2.5;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const ch = this.grid[y][x];
        const gx = OX + x * T, gy = OY + y * T;
        if (ch === '#') {
          GFX.rr(ctx, gx + 3, gy + 3, T - 6, T - 6, 5);
          ctx.fillStyle = flashOn ? 'rgba(255,255,255,.25)' : 'rgba(28,48,160,.35)';
          ctx.fill();
          ctx.strokeStyle = flashOn ? '#ffffff' : '#3355ff';
          GFX.glow(ctx, '#3355ff', 8);
          ctx.stroke();
          GFX.noGlow(ctx);
        } else if (ch === '=') {
          ctx.fillStyle = '#ffa7de';
          ctx.fillRect(gx + 3, gy + T / 2 - 2, T - 6, 4);
        } else if (ch === '.') {
          ctx.fillStyle = '#ffd9a8';
          ctx.beginPath(); ctx.arc(gx + T / 2, gy + T / 2, 3, 0, 7); ctx.fill();
        } else if (ch === 'o') {
          const r = 6.5 + Math.sin(this.time * 6) * 1.5;
          GFX.glow(ctx, '#ffd9a8', 12);
          ctx.fillStyle = '#ffd9a8';
          ctx.beginPath(); ctx.arc(gx + T / 2, gy + T / 2, r, 0, 7); ctx.fill();
          GFX.noGlow(ctx);
        }
      }
    }

    // ghosts
    for (const g of this.ghosts) {
      const x = this.px(g.tx, g.ox), y = this.py(g.ty, g.oy);
      this.drawGhost(ctx, g, x, y);
    }

    // pac-man
    if (this.dying <= 0 || Math.floor(this.dying * 10) % 2 === 0) {
      const p = this.pac;
      const x = this.px(p.tx, p.ox), y = this.py(p.ty, p.oy);
      const ang = Math.atan2(p.dy, p.dx || (p.dy ? 0 : 1));
      let m = Math.abs(Math.sin(p.mouth)) * 0.28 * Math.PI + 0.04;
      if (this.dying > 0) m = (1.6 - this.dying) / 1.6 * Math.PI;
      GFX.glow(ctx, '#ffd23f', 14);
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, T * 0.48, ang + m, ang - m + Math.PI * 2);
      ctx.closePath(); ctx.fill();
      GFX.noGlow(ctx);
    }

    // score popup
    if (this.popup) {
      GFX.pixelText(ctx, this.popup.text, this.px(this.popup.x, 0), this.py(this.popup.y, 0) - (1 - this.popup.t) * 20, 11, '#4dd8ff');
    }

    // lives (bottom-left) & level (bottom-right)
    for (let i = 0; i < this.lives - 1; i++) {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(24 + i * 30, 616);
      ctx.arc(24 + i * 30, 616, 10, 0.5, -0.5 + Math.PI * 2);
      ctx.closePath(); ctx.fill();
    }
    GFX.pixelText(ctx, 'LVL ' + this.level, 900, 616, 11, '#8a93ad', 'right');

    if (this.msg) {
      GFX.pixelText(ctx, this.msg, 480, this.py(11, 0), 16, '#ffd23f');
    }
  }

  drawGhost(ctx, g, x, y) {
    const fright = this.fright > 0 && g.mode === 'norm' && !g.inHouse;
    const blink = fright && this.fright < 2 && Math.floor(this.fright * 6) % 2 === 0;
    const r = T * 0.46;

    if (g.mode !== 'eyes') {
      const color = fright ? (blink ? '#f2f4ff' : '#2b46ff') : g.color;
      GFX.glow(ctx, color, 10);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y - r * 0.15, r, Math.PI, 0);
      const bot = y + r * 0.85;
      ctx.lineTo(x + r, bot);
      const w = Math.sin(g.bob * 2) > 0 ? 1 : 0;
      for (let i = 3; i >= 0; i--) {
        const fx = x - r + (i + 0.5) * (r / 2);
        ctx.quadraticCurveTo(fx + r / 4, bot - 6 - w * 3, fx, bot);
      }
      ctx.closePath(); ctx.fill();
      GFX.noGlow(ctx);
    }

    if (fright) {
      ctx.fillStyle = blink ? '#ff3b3b' : '#ffd9a8';
      ctx.beginPath(); ctx.arc(x - 5, y - 4, 2.5, 0, 7); ctx.arc(x + 5, y - 4, 2.5, 0, 7); ctx.fill();
      ctx.strokeStyle = blink ? '#ff3b3b' : '#ffd9a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.lineTo(x - 7 + i * 5, y + 6 + (i % 2 ? -3 : 0));
      }
      ctx.stroke();
    } else {
      // eyes
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(x - 5, y - 4, 4, 5, 0, 0, 7); ctx.ellipse(x + 5, y - 4, 4, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2438a0';
      ctx.beginPath();
      ctx.arc(x - 5 + g.dx * 2, y - 4 + g.dy * 2, 2.2, 0, 7);
      ctx.arc(x + 5 + g.dx * 2, y - 4 + g.dy * 2, 2.2, 0, 7);
      ctx.fill();
    }
  }
}

Arcade.register({
  id: 'pacman',
  name: 'PAC-MAN',
  year: '1980',
  color: '#ffd23f',
  tagline: 'Clear the maze, dodge four ghosts — or eat them when powered up.',
  controls: [
    ['← ↑ ↓ →', 'Move (WASD works too)'],
    ['P / ESC', 'Pause'],
  ],
  instructions: [
    'Eat every dot to clear the level.',
    'Power pellets turn ghosts blue — eat them for 200, 400, 800, 1600 points.',
    'Each ghost hunts differently: Blinky chases, Pinky ambushes.',
    'Use the side tunnel to escape.',
    'Extra life every 10,000 points.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h);
    ctx.fillStyle = '#ffd9a8';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(60 + i * 32, h / 2, 4, 0, 7); ctx.fill(); }
    GFX.glow(ctx, '#ffd23f', 16);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(40, h / 2);
    ctx.arc(40, h / 2, 22, 0.6, -0.6 + Math.PI * 2); ctx.closePath(); ctx.fill();
    GFX.noGlow(ctx);
    const colors = ['#ff3b3b', '#ffa7de', '#4dd8ff'];
    colors.forEach((c, i) => {
      const x = w - 45 - i * 42, y = h / 2;
      GFX.glow(ctx, c, 10);
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(x, y - 4, 16, Math.PI, 0);
      ctx.lineTo(x + 16, y + 14); ctx.lineTo(x - 16, y + 14);
      ctx.closePath(); ctx.fill();
      GFX.noGlow(ctx);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x - 6, y - 4, 4, 0, 7); ctx.arc(x + 6, y - 4, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#2438a0';
      ctx.beginPath(); ctx.arc(x - 7, y - 4, 2, 0, 7); ctx.arc(x + 5, y - 4, 2, 0, 7); ctx.fill();
    });
  },
  create: s => new Pacman(s),
});

})();

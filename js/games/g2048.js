'use strict';
(() => {

const N = 4, CELL = 118, PAD = 14;
const BOARD = N * CELL + (N + 1) * PAD;
const OX = (960 - BOARD) / 2, OY = (640 - BOARD) / 2;

const COLORS = {
  2: ['#2b3350', '#e8ecf8'], 4: ['#38416b', '#e8ecf8'],
  8: ['#3d6bd6', '#fff'], 16: ['#3a8be0', '#fff'],
  32: ['#33b3e6', '#fff'], 64: ['#33e6c8', '#04222a'],
  128: ['#3dff9a', '#04310f'], 256: ['#b6ff4d', '#233800'],
  512: ['#ffd23f', '#3a2b00'], 1024: ['#ff9a3d', '#3a1c00'],
  2048: ['#ff4d6d', '#fff'], 4096: ['#ff3fd4', '#fff'], 8192: ['#b45cff', '#fff'],
};

class G2048 {
  constructor(shell) {
    this.s = shell;
    this.grid = Array.from({ length: N }, () => Array(N).fill(0));
    this.anims = new Map(); // "r,c" -> {scale}
    this.won = false;
    this.best = 0;
    this.addTile(); this.addTile();
    this.pushStats();
  }

  pushStats() {
    let best = 0;
    for (const row of this.grid) for (const v of row) best = Math.max(best, v);
    this.s.setStats({ 'Top tile': best || '—' });
  }

  addTile() {
    const empty = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!this.grid[r][c]) empty.push([r, c]);
    if (!empty.length) return;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    this.grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    this.anims.set(`${r},${c}`, { scale: 0, pop: false });
  }

  slide(line) {
    // returns [newLine, gained, moved]
    const vals = line.filter(v => v);
    let gained = 0;
    const out = [];
    const merged = [];
    for (let i = 0; i < vals.length; i++) {
      if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
        out.push(vals[i] * 2);
        merged.push(out.length - 1);
        gained += vals[i] * 2;
        i++;
      } else out.push(vals[i]);
    }
    while (out.length < N) out.push(0);
    const moved = out.some((v, i) => v !== line[i]);
    return [out, gained, moved, merged];
  }

  move(dir) {
    // dir: 0 left, 1 right, 2 up, 3 down
    let movedAny = false, gained = 0;
    const get = (i, j) => {
      if (dir === 0) return [i, j];
      if (dir === 1) return [i, N - 1 - j];
      if (dir === 2) return [j, i];
      return [N - 1 - j, i];
    };
    for (let i = 0; i < N; i++) {
      const line = [];
      for (let j = 0; j < N; j++) { const [r, c] = get(i, j); line.push(this.grid[r][c]); }
      const [out, g, moved, merged] = this.slide(line);
      if (moved) {
        movedAny = true;
        for (let j = 0; j < N; j++) {
          const [r, c] = get(i, j);
          this.grid[r][c] = out[j];
          if (merged.includes(j)) this.anims.set(`${r},${c}`, { scale: 1.25, pop: true });
        }
      }
      gained += g;
    }
    if (!movedAny) return;

    if (gained) { this.s.addScore(gained); this.s.audio.play('merge'); }
    else this.s.audio.play('move');
    this.addTile();
    this.pushStats();

    if (!this.won) {
      for (const row of this.grid) if (row.includes(2048)) {
        this.won = true;
        this.s.audio.play('win');
      }
    }

    // check game over
    if (!this.canMove()) {
      this.s.audio.play('over');
      let best = 0;
      for (const row of this.grid) for (const v of row) best = Math.max(best, v);
      this.s.gameOver(this.s.getScore(), {
        win: best >= 2048,
        title: best >= 2048 ? 'BOARD FULL!' : 'GAME OVER',
        sub: `Highest tile: ${best}`,
      });
    }
  }

  canMove() {
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        if (!this.grid[r][c]) return true;
        if (c + 1 < N && this.grid[r][c] === this.grid[r][c + 1]) return true;
        if (r + 1 < N && this.grid[r][c] === this.grid[r + 1][c]) return true;
      }
    return false;
  }

  keyDown(e) {
    if (e.repeat) return;
    const map = { ArrowLeft: 0, KeyA: 0, ArrowRight: 1, KeyD: 1, ArrowUp: 2, KeyW: 2, ArrowDown: 3, KeyS: 3 };
    if (map[e.code] !== undefined) this.move(map[e.code]);
  }

  update(dt) {
    for (const [k, a] of this.anims) {
      if (a.pop) {
        a.scale = Math.max(1, a.scale - dt * 2.2);
        if (a.scale <= 1) this.anims.delete(k);
      } else {
        a.scale = Math.min(1, a.scale + dt * 7);
        if (a.scale >= 1) this.anims.delete(k);
      }
    }
  }

  draw(ctx) {
    GFX.bg(ctx);

    // board
    GFX.rr(ctx, OX - 8, OY - 8, BOARD + 16, BOARD + 16, 20);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,63,.35)';
    ctx.lineWidth = 2;
    GFX.glow(ctx, '#ffd23f', 14);
    ctx.stroke();
    GFX.noGlow(ctx);

    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const x = OX + PAD + c * (CELL + PAD), y = OY + PAD + r * (CELL + PAD);
        GFX.rr(ctx, x, y, CELL, CELL, 12);
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        ctx.fill();

        const v = this.grid[r][c];
        if (!v) continue;
        const a = this.anims.get(`${r},${c}`);
        const sc = a ? a.scale : 1;
        if (sc <= 0.01) continue;
        const [bg, fg] = COLORS[v] || ['#b45cff', '#fff'];
        const cx = x + CELL / 2, cy = y + CELL / 2;
        const half = CELL / 2 * sc;
        GFX.rr(ctx, cx - half, cy - half, half * 2, half * 2, 12 * sc);
        ctx.fillStyle = bg;
        if (v >= 128) GFX.glow(ctx, bg, 16);
        ctx.fill();
        GFX.noGlow(ctx);
        const size = v < 128 ? 34 : v < 1024 ? 28 : 22;
        ctx.font = `700 ${size * sc}px Rajdhani, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = fg;
        ctx.fillText(v, cx, cy + 2);
      }

    GFX.pixelText(ctx, 'JOIN THE TILES', OX + BOARD / 2, OY - 32, 12, '#8a93ad');
    if (this.won) GFX.pixelText(ctx, '2048! KEEP GOING', OX + BOARD / 2, OY + BOARD + 30, 11, '#ffd23f');
  }
}

Arcade.register({
  id: '2048',
  name: '2048',
  year: '2014',
  color: '#ffd23f',
  tagline: 'Slide, merge, double. Can you build the legendary 2048 tile?',
  controls: [
    ['← ↑ ↓ →', 'Slide all tiles'],
    ['P / ESC', 'Pause'],
  ],
  instructions: [
    'All tiles slide together in the direction you press.',
    'Equal tiles merge into their sum — that sum is your score.',
    'A new 2 (or 4) appears after every move.',
    'No moves left = game over.',
    'Keep your biggest tile in a corner.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h);
    const tiles = [[2, 0, 0, '2'], [3, 0, 1, '4'], [1, 1, 1, '16'], [2, 1, 2, '128'], [3, 1, 3, '1024'], [3, 2, 5, '512'], [2, 2, 4, '64']];
    const cs = 38, ox = (w - 4 * (cs + 6)) / 2, oy = 8;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      GFX.rr(ctx, ox + c * (cs + 6), oy + r * (cs + 6) + 6, cs, cs, 7);
      ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fill();
    }
    const pal = ['#2b3350', '#38416b', '#3dff9a', '#33b3e6', '#33e6c8', '#ffd23f', '#ff9a3d'];
    for (const [c, r, pi, label] of tiles) {
      const x = ox + c * (cs + 6), y = oy + r * (cs + 6) + 6;
      GFX.rr(ctx, x, y, cs, cs, 7);
      ctx.fillStyle = pal[pi];
      GFX.glow(ctx, pal[pi], 6);
      ctx.fill();
      GFX.noGlow(ctx);
      ctx.font = '700 13px Rajdhani, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = pi < 2 ? '#e8ecf8' : '#0a1020';
      ctx.fillText(label, x + cs / 2, y + cs / 2 + 1);
    }
  },
  create: s => new G2048(s),
});

})();

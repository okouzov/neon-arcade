'use strict';
(() => {

const SHAPES = {
  I: { c: '#33e6ff', m: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
  O: { c: '#ffd23f', m: [[1,1],[1,1]] },
  T: { c: '#b45cff', m: [[0,1,0],[1,1,1],[0,0,0]] },
  S: { c: '#3dff9a', m: [[0,1,1],[1,1,0],[0,0,0]] },
  Z: { c: '#ff4d6d', m: [[1,1,0],[0,1,1],[0,0,0]] },
  J: { c: '#4d7bff', m: [[1,0,0],[1,1,1],[0,0,0]] },
  L: { c: '#ff9a3d', m: [[0,0,1],[1,1,1],[0,0,0]] },
};
const KEYS = Object.keys(SHAPES);
const CW = 10, CH = 20, CELL = 29;
const BX = (960 - CW * CELL) / 2 - 60, BY = (640 - CH * CELL) / 2;

const rotated = m => m[0].map((_, i) => m.map(r => r[i]).reverse());

class Tetris {
  constructor(shell) {
    this.s = shell;
    this.board = Array.from({ length: CH }, () => Array(CW).fill(null));
    this.bag = [];
    this.queue = [this.pull(), this.pull(), this.pull()];
    this.lines = 0;
    this.level = 1;
    this.over = false;
    this.dropT = 0;
    this.clearAnim = null;
    this.spawn();
    this.pushStats();
  }

  pull() {
    if (!this.bag.length) this.bag = KEYS.slice().sort(() => Math.random() - 0.5);
    return this.bag.pop();
  }

  spawn() {
    const k = this.queue.shift();
    this.queue.push(this.pull());
    const def = SHAPES[k];
    this.cur = { m: def.m.map(r => r.slice()), c: def.c, x: Math.floor((CW - def.m.length) / 2), y: -1, k };
    if (this.collides(this.cur.m, this.cur.x, this.cur.y)) {
      this.over = true;
      this.s.audio.play('over');
      this.s.gameOver(this.s.getScore(), { sub: `${this.lines} lines · level ${this.level}` });
    }
  }

  collides(m, x, y) {
    for (let r = 0; r < m.length; r++)
      for (let c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        const nx = x + c, ny = y + r;
        if (nx < 0 || nx >= CW || ny >= CH) return true;
        if (ny >= 0 && this.board[ny][nx]) return true;
      }
    return false;
  }

  tryMove(dx, dy) {
    if (this.collides(this.cur.m, this.cur.x + dx, this.cur.y + dy)) return false;
    this.cur.x += dx; this.cur.y += dy;
    return true;
  }

  rotate(dir) {
    let m = this.cur.m;
    const times = dir > 0 ? 1 : 3;
    for (let i = 0; i < times; i++) m = rotated(m);
    for (const kick of [0, -1, 1, -2, 2]) {
      if (!this.collides(m, this.cur.x + kick, this.cur.y)) {
        this.cur.m = m; this.cur.x += kick;
        this.s.audio.play('rotate');
        return;
      }
    }
  }

  lock() {
    const { m, x, y, c } = this.cur;
    for (let r = 0; r < m.length; r++)
      for (let cc = 0; cc < m[r].length; cc++)
        if (m[r][cc] && y + r >= 0) this.board[y + r][x + cc] = c;
    this.s.audio.play('drop');

    const full = [];
    for (let r = 0; r < CH; r++) if (this.board[r].every(v => v)) full.push(r);
    if (full.length) {
      this.clearAnim = { rows: full, t: 0.35 };
      this.s.audio.play('line');
    } else {
      this.spawn();
    }
  }

  finishClear() {
    const full = this.clearAnim.rows;
    this.clearAnim = null;
    for (const r of full) {
      this.board.splice(r, 1);
      this.board.unshift(Array(CW).fill(null));
    }
    const pts = [0, 100, 300, 500, 800][full.length] * this.level;
    this.s.addScore(pts);
    this.lines += full.length;
    const newLevel = 1 + Math.floor(this.lines / 10);
    if (newLevel > this.level) { this.level = newLevel; this.s.audio.play('levelup'); }
    this.pushStats();
    this.spawn();
  }

  pushStats() { this.s.setStats({ Level: this.level, Lines: this.lines }); }

  gravity() { return Math.max(0.07, 0.8 - (this.level - 1) * 0.07); }

  update(dt) {
    if (this.over) return;
    if (this.clearAnim) {
      this.clearAnim.t -= dt;
      if (this.clearAnim.t <= 0) this.finishClear();
      return;
    }
    const soft = this.s.keys.has('ArrowDown');
    this.dropT += dt * (soft ? 10 : 1);
    if (this.dropT >= this.gravity()) {
      this.dropT = 0;
      if (!this.tryMove(0, 1)) this.lock();
      else if (soft) this.s.addScore(1);
    }
  }

  keyDown(e) {
    if (this.over || this.clearAnim) return;
    switch (e.code) {
      case 'ArrowLeft': if (this.tryMove(-1, 0)) this.s.audio.play('move'); break;
      case 'ArrowRight': if (this.tryMove(1, 0)) this.s.audio.play('move'); break;
      case 'ArrowUp': case 'KeyX': if (!e.repeat) this.rotate(1); break;
      case 'KeyZ': if (!e.repeat) this.rotate(-1); break;
      case 'Space':
        if (e.repeat) break;
        let d = 0;
        while (this.tryMove(0, 1)) d++;
        this.s.addScore(d * 2);
        this.lock();
        break;
    }
  }

  drawCell(ctx, x, y, color, ghost = false) {
    const gx = BX + x * CELL, gy = BY + y * CELL;
    if (ghost) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      GFX.rr(ctx, gx + 3, gy + 3, CELL - 6, CELL - 6, 5);
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    GFX.rr(ctx, gx + 2, gy + 2, CELL - 4, CELL - 4, 5);
    const g = ctx.createLinearGradient(gx, gy, gx, gy + CELL);
    g.addColorStop(0, color);
    g.addColorStop(1, this.shade(color));
    ctx.fillStyle = g;
    GFX.glow(ctx, color, 8);
    ctx.fill();
    GFX.noGlow(ctx);
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    GFX.rr(ctx, gx + 5, gy + 5, CELL - 10, 6, 3);
    ctx.fill();
  }

  shade(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) * 0.55 | 0, g = ((n >> 8) & 255) * 0.55 | 0, b = (n & 255) * 0.55 | 0;
    return `rgb(${r},${g},${b})`;
  }

  draw(ctx) {
    GFX.bg(ctx);

    // well
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    GFX.rr(ctx, BX - 6, BY - 6, CW * CELL + 12, CH * CELL + 12, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(51,230,255,.4)';
    ctx.lineWidth = 2;
    GFX.glow(ctx, '#33e6ff', 12);
    ctx.stroke();
    GFX.noGlow(ctx);
    ctx.strokeStyle = 'rgba(255,255,255,.045)';
    ctx.lineWidth = 1;
    for (let x = 1; x < CW; x++) { ctx.beginPath(); ctx.moveTo(BX + x * CELL, BY); ctx.lineTo(BX + x * CELL, BY + CH * CELL); ctx.stroke(); }
    for (let y = 1; y < CH; y++) { ctx.beginPath(); ctx.moveTo(BX, BY + y * CELL); ctx.lineTo(BX + CW * CELL, BY + y * CELL); ctx.stroke(); }

    // board
    for (let r = 0; r < CH; r++)
      for (let c = 0; c < CW; c++)
        if (this.board[r][c]) {
          if (this.clearAnim && this.clearAnim.rows.includes(r)) {
            if (Math.floor(this.clearAnim.t * 16) % 2 === 0) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(BX + c * CELL + 2, BY + r * CELL + 2, CELL - 4, CELL - 4);
            }
          } else this.drawCell(ctx, c, r, this.board[r][c]);
        }

    if (!this.over && !this.clearAnim) {
      // ghost piece
      let gy = this.cur.y;
      while (!this.collides(this.cur.m, this.cur.x, gy + 1)) gy++;
      for (let r = 0; r < this.cur.m.length; r++)
        for (let c = 0; c < this.cur.m[r].length; c++)
          if (this.cur.m[r][c] && gy + r >= 0) this.drawCell(ctx, this.cur.x + c, gy + r, this.cur.c, true);
      // current piece
      for (let r = 0; r < this.cur.m.length; r++)
        for (let c = 0; c < this.cur.m[r].length; c++)
          if (this.cur.m[r][c] && this.cur.y + r >= 0) this.drawCell(ctx, this.cur.x + c, this.cur.y + r, this.cur.c);
    }

    // next queue
    const nx = BX + CW * CELL + 46;
    GFX.pixelText(ctx, 'NEXT', nx + 60, BY + 14, 13, '#8a93ad');
    this.queue.forEach((k, i) => {
      const def = SHAPES[k];
      const size = def.m.length;
      const cell = 22;
      const ox = nx + 60 - size * cell / 2, oy = BY + 46 + i * 92;
      for (let r = 0; r < size; r++)
        for (let c = 0; c < size; c++)
          if (def.m[r][c]) {
            GFX.rr(ctx, ox + c * cell, oy + r * cell, cell - 3, cell - 3, 4);
            ctx.fillStyle = def.c;
            GFX.glow(ctx, def.c, 6);
            ctx.fill();
            GFX.noGlow(ctx);
          }
    });

    // side labels
    GFX.pixelText(ctx, 'LEVEL', BX - 130, BY + 14, 11, '#8a93ad');
    GFX.pixelText(ctx, String(this.level), BX - 130, BY + 44, 20, '#33e6ff');
    GFX.pixelText(ctx, 'LINES', BX - 130, BY + 96, 11, '#8a93ad');
    GFX.pixelText(ctx, String(this.lines), BX - 130, BY + 126, 20, '#fff');
  }
}

Arcade.register({
  id: 'tetris',
  name: 'TETRIS',
  year: '1985',
  color: '#33e6ff',
  tagline: 'Stack falling tetrominoes and clear lines before the well fills up.',
  controls: [
    ['← →', 'Move piece'],
    ['↑ / X', 'Rotate clockwise'],
    ['Z', 'Rotate counter-clockwise'],
    ['↓', 'Soft drop'],
    ['SPACE', 'Hard drop'],
  ],
  instructions: [
    'Complete horizontal lines to clear them.',
    '1/2/3/4 lines = 100/300/500/800 × level.',
    'Every 10 lines the level — and the speed — goes up.',
    'The outline shows where your piece will land.',
    'Watch the NEXT queue and plan ahead.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h);
    const cells = [
      [4, 5, '#33e6ff'], [5, 5, '#33e6ff'], [6, 5, '#33e6ff'], [7, 5, '#33e6ff'],
      [3, 4, '#ff9a3d'], [3, 5, '#ff9a3d'], [2, 5, '#ff9a3d'], [1, 5, '#ff9a3d'],
      [8, 4, '#3dff9a'], [9, 4, '#3dff9a'], [9, 5, '#3dff9a'], [10, 5, '#3dff9a'],
      [5, 1, '#b45cff'], [4, 2, '#b45cff'], [5, 2, '#b45cff'], [6, 2, '#b45cff'],
    ];
    const c = 24, ox = (w - 12 * c) / 2, oy = h - 6 * c - 6;
    for (const [x, y, col] of cells) {
      GFX.rr(ctx, ox + x * c + 2, oy + y * c + 2, c - 4, c - 4, 4);
      ctx.fillStyle = col;
      GFX.glow(ctx, col, 8);
      ctx.fill();
      GFX.noGlow(ctx);
    }
  },
  create: s => new Tetris(s),
});

})();

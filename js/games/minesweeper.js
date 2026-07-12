'use strict';
(() => {

const CW = 18, CH = 12, T = 40, MINES = 30;
const OX = (960 - CW * T) / 2, OY = (640 - CH * T) / 2 + 14;
const NUM_COLORS = [null, '#4d9fff', '#3dff9a', '#ff4d6d', '#b45cff', '#ff9a3d', '#33e6c8', '#e8ecf8', '#8a93ad'];

class Minesweeper {
  constructor(shell) {
    this.s = shell;
    this.cells = Array.from({ length: CH }, () => Array.from({ length: CW }, () => ({ mine: false, open: false, flag: false, n: 0 })));
    this.placed = false;
    this.time = 0;
    this.done = false;
    this.flags = 0;
    this.pushStats();
  }

  pushStats() {
    this.s.setStats({ Mines: MINES - this.flags, Time: Math.floor(this.time) + 's' });
  }

  placeMines(sr, sc) {
    let placed = 0;
    while (placed < MINES) {
      const r = Math.floor(Math.random() * CH), c = Math.floor(Math.random() * CW);
      if (this.cells[r][c].mine) continue;
      if (Math.abs(r - sr) <= 1 && Math.abs(c - sc) <= 1) continue;
      this.cells[r][c].mine = true;
      placed++;
    }
    for (let r = 0; r < CH; r++)
      for (let c = 0; c < CW; c++) {
        let n = 0;
        this.neighbors(r, c, (nr, nc) => { if (this.cells[nr][nc].mine) n++; });
        this.cells[r][c].n = n;
      }
    this.placed = true;
  }

  neighbors(r, c, fn) {
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < CH && nc >= 0 && nc < CW) fn(nr, nc);
      }
  }

  reveal(r, c) {
    const cell = this.cells[r][c];
    if (cell.open || cell.flag) return;
    cell.open = true;
    if (cell.mine) return this.lose(r, c);
    if (cell.n === 0) {
      const stack = [[r, c]];
      while (stack.length) {
        const [cr, cc] = stack.pop();
        this.neighbors(cr, cc, (nr, nc) => {
          const nb = this.cells[nr][nc];
          if (!nb.open && !nb.flag && !nb.mine) {
            nb.open = true;
            if (nb.n === 0) stack.push([nr, nc]);
          }
        });
      }
    }
    this.checkWin();
  }

  chord(r, c) {
    const cell = this.cells[r][c];
    if (!cell.open || !cell.n) return;
    let flags = 0;
    this.neighbors(r, c, (nr, nc) => { if (this.cells[nr][nc].flag) flags++; });
    if (flags !== cell.n) return;
    this.neighbors(r, c, (nr, nc) => {
      const nb = this.cells[nr][nc];
      if (!nb.open && !nb.flag && !this.done) this.reveal(nr, nc);
    });
  }

  checkWin() {
    if (this.done) return;
    for (const row of this.cells)
      for (const cell of row)
        if (!cell.mine && !cell.open) return;
    this.done = true;
    const score = Math.max(500, 5000 - Math.floor(this.time) * 12);
    this.s.setScore(score);
    this.s.audio.play('win');
    this.s.gameOver(score, { win: true, title: 'FIELD CLEARED!', sub: `All safe cells revealed in ${Math.floor(this.time)}s.` });
  }

  lose(r, c) {
    this.done = true;
    this.boomAt = [r, c];
    for (const row of this.cells) for (const cell of row) if (cell.mine) cell.open = true;
    let opened = 0;
    for (const row of this.cells) for (const cell of row) if (cell.open && !cell.mine) opened++;
    const score = opened * 5;
    this.s.setScore(score);
    this.s.audio.play('bigExplode');
    this.s.gameOver(score, { sub: `You revealed ${opened} safe cells in ${Math.floor(this.time)}s.` });
  }

  hit(p) {
    const c = Math.floor((p.x - OX) / T), r = Math.floor((p.y - OY) / T);
    if (r < 0 || r >= CH || c < 0 || c >= CW) return null;
    return [r, c];
  }

  mouseDown(p, button) {
    if (this.done) return;
    const h = this.hit(p);
    if (!h) return;
    const [r, c] = h;
    const cell = this.cells[r][c];
    if (button === 2) {
      if (!cell.open) {
        cell.flag = !cell.flag;
        this.flags += cell.flag ? 1 : -1;
        this.s.audio.play('flag');
        this.pushStats();
      }
      return;
    }
    if (cell.flag) return;
    if (!this.placed) this.placeMines(r, c);
    if (cell.open) this.chord(r, c);
    else { this.reveal(r, c); if (!this.done) this.s.audio.play('reveal'); }
  }

  mouseMove(p) { this.hover = this.hit(p); }

  update(dt) {
    if (this.placed && !this.done) {
      this.time += dt;
      if ((this.time | 0) !== this.lastT) { this.lastT = this.time | 0; this.pushStats(); }
    }
  }

  draw(ctx) {
    GFX.bg(ctx);
    GFX.pixelText(ctx, 'LEFT CLICK: REVEAL   ·   RIGHT CLICK: FLAG', 480, 34, 11, '#8a93ad');

    for (let r = 0; r < CH; r++)
      for (let c = 0; c < CW; c++) {
        const cell = this.cells[r][c];
        const x = OX + c * T, y = OY + r * T;
        const hovered = this.hover && this.hover[0] === r && this.hover[1] === c && !this.done;

        if (cell.open) {
          ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.07)';
          ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
          if (cell.mine) {
            const isBoom = this.boomAt && this.boomAt[0] === r && this.boomAt[1] === c;
            if (isBoom) { ctx.fillStyle = 'rgba(255,77,109,.4)'; ctx.fillRect(x + 1, y + 1, T - 2, T - 2); }
            GFX.glow(ctx, '#ff4d6d', 10);
            ctx.fillStyle = isBoom ? '#ff4d6d' : '#e8ecf8';
            ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, 9, 0, 7); ctx.fill();
            GFX.noGlow(ctx);
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 2.5;
            for (let i = 0; i < 4; i++) {
              const a = i * Math.PI / 4 + Math.PI / 8;
              ctx.beginPath();
              ctx.moveTo(x + T / 2 + Math.cos(a) * 9, y + T / 2 + Math.sin(a) * 9);
              ctx.lineTo(x + T / 2 + Math.cos(a) * 14, y + T / 2 + Math.sin(a) * 14);
              ctx.stroke();
            }
          } else if (cell.n) {
            ctx.font = `700 ${T * 0.52}px Rajdhani, sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillStyle = NUM_COLORS[cell.n];
            ctx.fillText(cell.n, x + T / 2, y + T / 2 + 1);
          }
        } else {
          GFX.rr(ctx, x + 2, y + 2, T - 4, T - 4, 7);
          const g = ctx.createLinearGradient(x, y, x, y + T);
          g.addColorStop(0, hovered ? 'rgba(51,230,255,.4)' : 'rgba(80,100,180,.5)');
          g.addColorStop(1, hovered ? 'rgba(51,230,255,.18)' : 'rgba(40,52,100,.5)');
          ctx.fillStyle = g;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.1)';
          ctx.lineWidth = 1;
          ctx.stroke();
          if (cell.flag) {
            GFX.glow(ctx, '#ff4d6d', 8);
            ctx.fillStyle = '#ff4d6d';
            ctx.beginPath();
            ctx.moveTo(x + T / 2 - 4, y + 9);
            ctx.lineTo(x + T / 2 + 10, y + 14);
            ctx.lineTo(x + T / 2 - 4, y + 19);
            ctx.closePath(); ctx.fill();
            GFX.noGlow(ctx);
            ctx.fillStyle = '#e8ecf8';
            ctx.fillRect(x + T / 2 - 6, y + 9, 2.5, 22);
          }
        }
      }

    // frame
    ctx.strokeStyle = 'rgba(51,230,255,.35)';
    ctx.lineWidth = 2;
    GFX.glow(ctx, '#33e6ff', 10);
    GFX.rr(ctx, OX - 5, OY - 5, CW * T + 10, CH * T + 10, 10);
    ctx.stroke();
    GFX.noGlow(ctx);
  }
}

Arcade.register({
  id: 'minesweeper',
  name: 'MINESWEEPER',
  year: '1990',
  color: '#4d9fff',
  tagline: '30 hidden mines, one wrong click. Pure deduction under pressure.',
  controls: [
    ['LEFT CLICK', 'Reveal cell'],
    ['RIGHT CLICK', 'Place / remove flag'],
    ['CLICK NUMBER', 'Chord (reveal around)'],
  ],
  instructions: [
    'Numbers show how many mines touch that cell.',
    'Flag every suspected mine with right click.',
    'Your first click is always safe.',
    'Clicking a satisfied number reveals its neighbors.',
    'Win: clear all 186 safe cells — faster = bigger score.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h);
    const cs = 26, ox = 32, oy = 16;
    const nums = [[1, 1, '1'], [2, 1, '2'], [3, 1, '1'], [1, 2, '2'], [3, 2, '3'], [1, 3, '1'], [2, 3, '2']];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) {
      const open = r >= 1 && r <= 3 && c >= 1 && c <= 3;
      const x = ox + c * cs, y = oy + r * cs;
      if (open) {
        ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.08)';
        ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
      } else {
        GFX.rr(ctx, x + 1.5, y + 1.5, cs - 3, cs - 3, 5);
        const g = ctx.createLinearGradient(x, y, x, y + cs);
        g.addColorStop(0, 'rgba(80,100,180,.55)'); g.addColorStop(1, 'rgba(40,52,100,.55)');
        ctx.fillStyle = g;
        ctx.fill();
      }
    }
    ctx.font = '700 15px Rajdhani, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [c, r, n] of nums) {
      ctx.fillStyle = NUM_COLORS[+n];
      ctx.fillText(n, ox + c * cs + cs / 2, oy + r * cs + cs / 2);
    }
    // flag
    GFX.glow(ctx, '#ff4d6d', 8);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.moveTo(ox + 5 * cs + 8, oy + 6); ctx.lineTo(ox + 5 * cs + 19, oy + 11); ctx.lineTo(ox + 5 * cs + 8, oy + 16); ctx.closePath(); ctx.fill();
    GFX.noGlow(ctx);
    ctx.fillStyle = '#fff'; ctx.fillRect(ox + 5 * cs + 6, oy + 6, 2, 16);
  },
  create: s => new Minesweeper(s),
});

})();

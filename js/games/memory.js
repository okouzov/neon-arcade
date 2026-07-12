'use strict';
(() => {

const GLYPHS = ['🍒', '🍋', '🍇', '⭐', '🔔', '💎', '🍀', '🚀', '👾', '🎲', '❤️', '⚡'];
const COLS = 6, ROWS = 4, CW = 132, CHh = 136, GAP = 14;
const OX = (960 - COLS * CW - (COLS - 1) * GAP) / 2;
const OY = (640 - ROWS * CHh - (ROWS - 1) * GAP) / 2 + 10;

class Memory {
  constructor(shell) {
    this.s = shell;
    const deck = [...GLYPHS, ...GLYPHS].sort(() => Math.random() - 0.5);
    this.cards = deck.map((g, i) => ({
      g, flip: 0, target: 0, matched: false,
      r: Math.floor(i / COLS), c: i % COLS,
    }));
    this.picked = [];
    this.lock = 0;
    this.moves = 0;
    this.time = 0;
    this.done = false;
    this.matchedPairs = 0;
    this.pushStats();
  }

  pushStats() {
    this.s.setStats({ Moves: this.moves, Pairs: `${this.matchedPairs}/12`, Time: Math.floor(this.time) + 's' });
  }

  cardAt(p) {
    for (const card of this.cards) {
      const x = OX + card.c * (CW + GAP), y = OY + card.r * (CHh + GAP);
      if (p.x >= x && p.x <= x + CW && p.y >= y && p.y <= y + CHh) return card;
    }
    return null;
  }

  mouseDown(p, button) {
    if (button !== 0 || this.done || this.lock > 0) return;
    const card = this.cardAt(p);
    if (!card || card.matched || card.target === 1) return;

    card.target = 1;
    this.s.audio.play('click');
    this.picked.push(card);

    if (this.picked.length === 2) {
      this.moves++;
      const [a, b] = this.picked;
      if (a.g === b.g) {
        a.matched = b.matched = true;
        this.matchedPairs++;
        this.s.addScore(100);
        this.s.audio.play('coin');
        this.picked = [];
        if (this.matchedPairs === 12) this.finish();
      } else {
        this.lock = 0.85;
      }
      this.pushStats();
    }
  }

  mouseMove(p) { this.hover = this.cardAt(p); }

  finish() {
    this.done = true;
    const bonus = Math.max(0, 2400 - Math.max(0, this.moves - 12) * 60 - Math.floor(this.time) * 10);
    const score = this.s.getScore() + bonus;
    this.s.setScore(score);
    this.s.audio.play('win');
    this.s.gameOver(score, {
      win: true, title: 'ALL PAIRS FOUND!',
      sub: `${this.moves} moves in ${Math.floor(this.time)}s · time & efficiency bonus +${bonus}.`,
    });
  }

  update(dt) {
    if (!this.done) {
      this.time += dt;
      if ((this.time | 0) !== this.lastT) { this.lastT = this.time | 0; this.pushStats(); }
    }
    if (this.lock > 0) {
      this.lock -= dt;
      if (this.lock <= 0) {
        for (const c of this.picked) c.target = 0;
        this.picked = [];
        this.s.audio.play('move');
      }
    }
    for (const c of this.cards) {
      const d = Math.sign(c.target - c.flip) * dt * 6;
      c.flip = Math.max(0, Math.min(1, c.flip + d));
    }
  }

  draw(ctx) {
    GFX.bg(ctx);
    GFX.pixelText(ctx, 'FIND ALL 12 PAIRS', 480, 32, 12, '#8a93ad');

    for (const card of this.cards) {
      const x = OX + card.c * (CW + GAP), y = OY + card.r * (CHh + GAP);
      const sx = Math.abs(1 - card.flip * 2); // 1 -> 0 -> 1 horizontal squash
      const showFace = card.flip > 0.5;
      const cx = x + CW / 2;
      const w = CW * Math.max(0.04, sx);
      const hovered = this.hover === card && !card.matched && this.lock <= 0 && !showFace;

      GFX.rr(ctx, cx - w / 2, y, w, CHh, 14);
      if (showFace) {
        const g = ctx.createLinearGradient(0, y, 0, y + CHh);
        if (card.matched) { g.addColorStop(0, 'rgba(61,255,154,.25)'); g.addColorStop(1, 'rgba(61,255,154,.08)'); }
        else { g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,.06)'); }
        ctx.fillStyle = g;
        if (card.matched) GFX.glow(ctx, '#3dff9a', 12);
        ctx.fill();
        GFX.noGlow(ctx);
        ctx.strokeStyle = card.matched ? 'rgba(61,255,154,.6)' : 'rgba(255,255,255,.25)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (sx > 0.35) {
          ctx.font = `${58 * sx}px "Segoe UI Emoji", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(card.g, cx, y + CHh / 2 + 4);
        }
      } else {
        const g = ctx.createLinearGradient(0, y, 0, y + CHh);
        g.addColorStop(0, hovered ? 'rgba(180,92,255,.6)' : 'rgba(124,64,200,.45)');
        g.addColorStop(1, hovered ? 'rgba(90,40,160,.6)' : 'rgba(50,26,110,.45)');
        ctx.fillStyle = g;
        if (hovered) GFX.glow(ctx, '#b45cff', 14);
        ctx.fill();
        GFX.noGlow(ctx);
        ctx.strokeStyle = 'rgba(255,255,255,.16)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (sx > 0.35) {
          GFX.pixelText(ctx, '?', cx, y + CHh / 2 + 2, 30 * sx, 'rgba(255,255,255,.35)');
        }
      }
    }
  }
}

Arcade.register({
  id: 'memory',
  name: 'MEMORY MATCH',
  year: '1959',
  color: '#b45cff',
  tagline: 'Flip, remember, match. Fewer moves and faster time = bigger bonus.',
  controls: [
    ['LEFT CLICK', 'Flip a card'],
    ['P / ESC', 'Pause'],
  ],
  instructions: [
    'Flip two cards per move; matching pairs stay open.',
    'Every pair is worth 100 points.',
    'Finish for a bonus that shrinks with extra moves and seconds.',
    'A perfect game is 12 moves.',
    'Build a mental map — the cards never move.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h);
    const cw = 52, ch = 60, gap = 9;
    const faces = { 4: '🍒', 9: '⭐', 2: '🍒' };
    for (let i = 0; i < 12; i++) {
      const c = i % 4, r = Math.floor(i / 4);
      const x = (w - 4 * cw - 3 * gap) / 2 + c * (cw + gap);
      const y = (h - 3 * ch - 2 * gap) / 2 + r * (ch + gap);
      GFX.rr(ctx, x, y, cw, ch, 8);
      if (faces[i]) {
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.fill();
        ctx.font = '26px "Segoe UI Emoji", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(faces[i], x + cw / 2, y + ch / 2 + 2);
      } else {
        const g = ctx.createLinearGradient(0, y, 0, y + ch);
        g.addColorStop(0, 'rgba(124,64,200,.5)'); g.addColorStop(1, 'rgba(50,26,110,.5)');
        ctx.fillStyle = g;
        GFX.glow(ctx, '#b45cff', 6);
        ctx.fill();
        GFX.noGlow(ctx);
        GFX.pixelText(ctx, '?', x + cw / 2, y + ch / 2 + 1, 13, 'rgba(255,255,255,.3)');
      }
    }
  },
  create: s => new Memory(s),
});

})();

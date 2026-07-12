'use strict';
(() => {

const W = 960, H = 640, PW = 16, PH = 110, WIN = 7;

class Pong {
  constructor(shell) {
    this.s = shell;
    this.p1 = { y: H / 2, score: 0 };
    this.p2 = { y: H / 2, score: 0 };
    this.rally = 0;
    this.serveT = 1;
    this.serveDir = Math.random() < 0.5 ? -1 : 1;
    this.ball = null;
    this.trail = [];
    this.pushStats();
  }

  pushStats() { this.s.setStats({ You: this.p1.score, CPU: this.p2.score, 'First to': WIN }); }

  serve() {
    const a = (Math.random() * 0.5 - 0.25) * Math.PI;
    const sp = 420;
    this.ball = { x: W / 2, y: H / 2, vx: Math.cos(a) * sp * this.serveDir, vy: Math.sin(a) * sp };
    this.rally = 0;
  }

  mouseMove(p) { this.p1.y = Math.max(PH / 2, Math.min(H - PH / 2, p.y)); }

  update(dt) {
    // player keys
    const spd = 520 * dt;
    if (this.s.keys.has('ArrowUp') || this.s.keys.has('KeyW')) this.p1.y -= spd;
    if (this.s.keys.has('ArrowDown') || this.s.keys.has('KeyS')) this.p1.y += spd;
    this.p1.y = Math.max(PH / 2, Math.min(H - PH / 2, this.p1.y));

    if (!this.ball) {
      this.serveT -= dt;
      if (this.serveT <= 0) this.serve();
      return;
    }
    const b = this.ball;

    // AI: track ball with capped speed — the ball outruns it on long rallies
    const aiMax = Math.max(240, Math.min(420, 300 + (this.p1.score - this.p2.score) * 18));
    const target = b.vx > 0 ? b.y : H / 2;
    const diff = target - this.p2.y;
    this.p2.y += Math.max(-aiMax * dt, Math.min(aiMax * dt, diff * 0.14));
    this.p2.y = Math.max(PH / 2, Math.min(H - PH / 2, this.p2.y));

    this.trail.push({ x: b.x, y: b.y, t: 0.3 });
    for (const t of this.trail) t.t -= dt;
    this.trail = this.trail.filter(t => t.t > 0);

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.y < 10) { b.y = 10; b.vy = Math.abs(b.vy); this.s.audio.play('wall'); }
    if (b.y > H - 10) { b.y = H - 10; b.vy = -Math.abs(b.vy); this.s.audio.play('wall'); }

    const hit = (px, py) => {
      const rel = (b.y - py) / (PH / 2);
      const sp = Math.min(900, Math.hypot(b.vx, b.vy) * 1.05);
      const dir = px < W / 2 ? 1 : -1;
      const a = rel * 0.9;
      b.vx = Math.cos(a) * sp * dir;
      b.vy = Math.sin(a) * sp;
      this.rally++;
      this.s.audio.play('bounce');
    };

    if (b.vx < 0 && b.x < 46 + PW && b.x > 30 && Math.abs(b.y - this.p1.y) < PH / 2 + 10) { b.x = 46 + PW; hit(40, this.p1.y); }
    if (b.vx > 0 && b.x > W - 46 - PW && b.x < W - 30 && Math.abs(b.y - this.p2.y) < PH / 2 + 10) { b.x = W - 46 - PW; hit(W - 40, this.p2.y); }

    if (b.x < -20 || b.x > W + 20) {
      const mine = b.x > W;
      if (mine) { this.p1.score++; this.s.addScore(100 + this.rally * 10); this.s.audio.play('score'); }
      else { this.p2.score++; this.s.audio.play('hit'); }
      this.pushStats();
      this.ball = null;
      this.serveT = 1;
      this.serveDir = mine ? -1 : 1;

      if (this.p1.score >= WIN || this.p2.score >= WIN) {
        const won = this.p1.score >= WIN;
        if (won) this.s.addScore(500 + (WIN - this.p2.score) * 100);
        this.s.audio.play(won ? 'win' : 'over');
        this.s.gameOver(this.s.getScore(), {
          win: won,
          title: won ? 'YOU WIN!' : 'CPU WINS',
          sub: `Final: ${this.p1.score} — ${this.p2.score}`,
        });
      }
    }
  }

  draw(ctx) {
    GFX.bg(ctx, W, H, '#0a0a16', '#04040a');

    // center line
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 18]);
    ctx.beginPath(); ctx.moveTo(W / 2, 20); ctx.lineTo(W / 2, H - 20); ctx.stroke();
    ctx.setLineDash([]);

    // scores
    GFX.pixelText(ctx, this.p1.score, W / 2 - 90, 70, 44, 'rgba(51,230,255,.9)');
    GFX.pixelText(ctx, this.p2.score, W / 2 + 90, 70, 44, 'rgba(255,63,212,.9)');

    // paddles
    GFX.glow(ctx, '#33e6ff', 16);
    ctx.fillStyle = '#33e6ff';
    GFX.rr(ctx, 40, this.p1.y - PH / 2, PW, PH, 7); ctx.fill();
    GFX.glow(ctx, '#ff3fd4', 16);
    ctx.fillStyle = '#ff3fd4';
    GFX.rr(ctx, W - 40 - PW, this.p2.y - PH / 2, PW, PH, 7); ctx.fill();
    GFX.noGlow(ctx);

    // trail + ball
    for (const t of this.trail) {
      ctx.globalAlpha = t.t * 1.6;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(t.x, t.y, 7 * t.t / 0.3, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (this.ball) {
      GFX.glow(ctx, '#fff', 18);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, 9, 0, 7); ctx.fill();
      GFX.noGlow(ctx);
    } else {
      GFX.pixelText(ctx, 'GET READY', W / 2, H / 2 - 60, 14, '#8a93ad');
    }
  }
}

Arcade.register({
  id: 'pong',
  name: 'PONG',
  year: '1972',
  color: '#33e6ff',
  tagline: 'The one that started it all. First to 7 against a cunning CPU.',
  controls: [
    ['↑ ↓ / W S', 'Move paddle'],
    ['MOUSE', 'Move paddle'],
  ],
  instructions: [
    'First to 7 points wins the match.',
    'The ball speeds up with every hit.',
    'Hit with the paddle edge for sharp angles.',
    'Each point scored: 100 pts + 10 per rally hit.',
    'Winning the match earns a big bonus.',
  ],
  thumb(ctx, w, h) {
    GFX.bg(ctx, w, h, '#0a0a16', '#04040a');
    ctx.strokeStyle = 'rgba(255,255,255,.2)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.moveTo(w / 2, 10); ctx.lineTo(w / 2, h - 10); ctx.stroke();
    ctx.setLineDash([]);
    GFX.glow(ctx, '#33e6ff', 12);
    ctx.fillStyle = '#33e6ff';
    GFX.rr(ctx, 18, 45, 9, 55, 4); ctx.fill();
    GFX.glow(ctx, '#ff3fd4', 12);
    ctx.fillStyle = '#ff3fd4';
    GFX.rr(ctx, w - 27, 70, 9, 55, 4); ctx.fill();
    GFX.glow(ctx, '#fff', 12);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(w / 2 + 40, 80, 7, 0, 7); ctx.fill();
    GFX.noGlow(ctx);
    GFX.pixelText(ctx, '3', w / 2 - 40, 30, 20, 'rgba(51,230,255,.8)');
    GFX.pixelText(ctx, '2', w / 2 + 40, 30, 20, 'rgba(255,63,212,.8)');
  },
  create: s => new Pong(s),
});

})();

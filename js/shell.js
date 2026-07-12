'use strict';

/* Game registry — each game file calls Arcade.register({...}). */
const Arcade = {
  games: [],
  register(def) { this.games.push(def); },
};

/* Application shell: home grid, game view, loop, overlay, leaderboards. */
const App = {
  state: 'home', // home | ready | playing | paused | over
  current: null,
  game: null,
  score: 0,
  raf: 0,
  lastT: 0,
  keys: new Set(),

  init() {
    this.audio = new AudioFX();
    this.canvas = document.getElementById('stage');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = 960 * this.dpr;
    this.canvas.height = 640 * this.dpr;
    this.ctx = this.canvas.getContext('2d');

    this.el = {
      home: document.getElementById('home'),
      gameview: document.getElementById('gameview'),
      grid: document.getElementById('grid'),
      overlay: document.getElementById('overlay'),
      score: document.getElementById('hud-score'),
      best: document.getElementById('hud-best'),
      stats: document.getElementById('hud-stats'),
      gtitle: document.getElementById('g-title'),
      gtag: document.getElementById('g-tag'),
      controls: document.getElementById('g-controls'),
      howto: document.getElementById('g-howto'),
      lb: document.getElementById('g-lb'),
      lbTitle: document.getElementById('g-lb-title'),
    };

    this.buildGrid();
    this.bind();
    this.updateSoundButtons();
  },

  /* ---------- home grid ---------- */
  buildGrid() {
    this.el.grid.innerHTML = '';
    for (const def of Arcade.games) {
      const card = document.createElement('div');
      card.className = 'card';
      card.style.setProperty('--glow', def.color || '#33e6ff');

      const th = document.createElement('canvas');
      th.width = 560; th.height = 320;
      const tctx = th.getContext('2d');
      tctx.scale(2, 2);
      tctx.fillStyle = '#05070d';
      tctx.fillRect(0, 0, 280, 160);
      try { def.thumb(tctx, 280, 160); } catch (e) { /* thumb is decorative */ }
      card.appendChild(th);

      const body = document.createElement('div');
      body.className = 'card-body';
      const best = LB.best(def.id);
      body.innerHTML =
        `<div class="card-title"><span>${def.name}</span><span class="card-year">${def.year || ''}</span></div>` +
        `<div class="card-tag">${def.tagline}</div>` +
        `<div class="card-foot"><span class="card-best">${best ? '★ BEST ' + best.toLocaleString('en-US') : 'NO SCORE YET'}</span><span class="card-play">Play</span></div>`;
      card.appendChild(body);

      card.addEventListener('click', () => { this.audio.play('coin'); this.openGame(def); });
      this.el.grid.appendChild(card);
    }
  },

  /* ---------- events ---------- */
  bind() {
    document.getElementById('logo').addEventListener('click', () => this.goHome());
    document.getElementById('btn-menu').addEventListener('click', () => this.goHome());
    document.getElementById('btn-restart').addEventListener('click', () => { this.audio.play('click'); this.restart(); });
    document.getElementById('btn-sound').addEventListener('click', () => { this.audio.toggle(); this.updateSoundButtons(); });
    document.getElementById('btn-sound-top').addEventListener('click', () => { this.audio.toggle(); this.updateSoundButtons(); });

    window.addEventListener('keydown', e => this.onKey(e, true));
    window.addEventListener('keyup', e => this.onKey(e, false));

    const pos = e => {
      const r = this.canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * 960 / r.width, y: (e.clientY - r.top) * 640 / r.height };
    };
    this.canvas.addEventListener('mousemove', e => {
      if (this.state === 'playing' && this.game && this.game.mouseMove) this.game.mouseMove(pos(e));
    });
    this.canvas.addEventListener('mousedown', e => {
      if (this.state === 'playing' && this.game && this.game.mouseDown) this.game.mouseDown(pos(e), e.button);
    });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.getElementById('stage-wrap').addEventListener('contextmenu', e => e.preventDefault());

    this.el.overlay.addEventListener('click', e => {
      if (this.state === 'ready' && !e.target.closest('button, input')) this.startGame();
    });
  },

  onKey(e, down) {
    if (this.state === 'home') return;
    const a = document.activeElement;
    if (a && a.tagName === 'INPUT') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();

    if (down) {
      if (this.state === 'ready' && (e.code === 'Enter' || e.code === 'Space')) { this.startGame(); return; }
      if (this.state === 'over' && e.code === 'Enter') { this.restart(); return; }
      if ((this.state === 'playing' || this.state === 'paused') && (e.code === 'KeyP' || e.code === 'Escape')) {
        this.togglePause(); return;
      }
      this.keys.add(e.code);
      if (this.state === 'playing' && this.game && this.game.keyDown) this.game.keyDown(e);
    } else {
      this.keys.delete(e.code);
      if (this.state === 'playing' && this.game && this.game.keyUp) this.game.keyUp(e);
    }
  },

  /* ---------- navigation ---------- */
  openGame(def) {
    this.current = def;
    this.el.home.hidden = true;
    this.el.gameview.hidden = false;
    window.scrollTo(0, 0);

    this.el.gtitle.textContent = def.name;
    this.el.gtag.textContent = def.tagline;
    document.documentElement.style.setProperty('--accent', def.color || '#33e6ff');
    this.el.controls.innerHTML = def.controls
      .map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('');
    this.el.howto.innerHTML = def.instructions.map(i => `<li>${i}</li>`).join('');
    this.renderLB();

    this.setScore(0);
    this.setStats({});
    this.createInstance();
    this.state = 'ready';
    this.showReady();
    this.startLoop();
  },

  goHome() {
    this.stopLoop();
    if (this.game && this.game.destroy) this.game.destroy();
    this.game = null;
    this.current = null;
    this.state = 'home';
    this.hideOverlay();
    this.el.gameview.hidden = true;
    this.el.home.hidden = false;
    document.documentElement.style.setProperty('--accent', '#33e6ff');
    this.buildGrid(); // refresh best scores on cards
  },

  createInstance() {
    if (this.game && this.game.destroy) this.game.destroy();
    this.score = 0;
    this.setScore(0);
    this.game = this.current.create(this.makeShellApi());
  },

  makeShellApi() {
    const self = this;
    return {
      W: 960, H: 640,
      audio: this.audio,
      keys: this.keys,
      setScore: n => self.setScore(n),
      addScore: n => self.setScore(self.score + n),
      getScore: () => self.score,
      setStats: o => self.setStats(o),
      gameOver: (score, opts) => self.onGameOver(score, opts),
    };
  },

  startGame() {
    if (this.state !== 'ready') return;
    this.audio.ensure();
    this.audio.play('click');
    this.hideOverlay();
    this.keys.clear();
    this.state = 'playing';
  },

  restart() {
    if (!this.current) return;
    this.hideOverlay();
    this.keys.clear();
    this.createInstance();
    this.state = 'playing';
  },

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.audio.play('click');
      this.showOverlay(`
        <div class="ov-inner">
          <div class="ov-title">PAUSED</div>
          <div class="ov-btns">
            <button class="btn" id="ov-resume">► Resume</button>
            <button class="btn ghost" id="ov-quit">◄ All games</button>
          </div>
        </div>`);
      document.getElementById('ov-resume').addEventListener('click', () => this.togglePause());
      document.getElementById('ov-quit').addEventListener('click', () => this.goHome());
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.keys.clear();
      this.hideOverlay();
    }
  },

  /* ---------- game over & leaderboard ---------- */
  onGameOver(score, opts = {}) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.setScore(score);
    const id = this.current.id;
    const qualifies = LB.qualifies(id, score) || CloudLB.qualifies(id, score);
    const isRecord = score > 0 && score > LB.best(id);

    const title = opts.win
      ? `<div class="ov-title win">${opts.title || 'YOU WIN!'}</div>`
      : `<div class="ov-title over">${opts.title || 'GAME OVER'}</div>`;

    this.showOverlay(`
      <div class="ov-inner">
        ${title}
        ${opts.sub ? `<div class="ov-sub">${opts.sub}</div>` : ''}
        <div class="ov-score">SCORE ${Math.floor(score).toLocaleString('en-US')}</div>
        ${isRecord ? '<div class="ov-record">★ NEW RECORD ★</div>' : ''}
        ${qualifies ? `
          <div class="ov-name">
            <input id="ov-input" maxlength="12" placeholder="YOUR NAME" value="${localStorage.getItem('na_name') || ''}">
            <button class="btn gold" id="ov-save">Save</button>
          </div>` : ''}
        <div class="ov-btns">
          <button class="btn" id="ov-again">↻ Play again</button>
          <button class="btn ghost" id="ov-home">◄ All games</button>
        </div>
      </div>`);

    document.getElementById('ov-again').addEventListener('click', () => this.restart());
    document.getElementById('ov-home').addEventListener('click', () => this.goHome());
    if (qualifies) {
      const input = document.getElementById('ov-input');
      const save = () => {
        const name = input.value.trim() || 'PLAYER';
        localStorage.setItem('na_name', name.toUpperCase().slice(0, 12));
        LB.add(id, name, score);
        if (CloudLB.enabled) {
          CloudLB.submit(id, LB.clean(name), score).then(ok => {
            if (ok && this.current && this.current.id === id) this.renderLB();
          });
        }
        this.renderLB();
        this.audio.play('coin');
        document.querySelector('.ov-name').innerHTML =
          '<span style="font-family:var(--font-pixel);font-size:11px;color:#3dff9a">✔ SAVED TO LEADERBOARD</span>';
        this.el.best.textContent = LB.best(id).toLocaleString('en-US');
      };
      document.getElementById('ov-save').addEventListener('click', save);
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.stopPropagation(); save(); } });
      setTimeout(() => input.focus(), 80);
    }
  },

  renderLB() {
    const id = this.current.id;
    this.el.best.textContent = LB.best(id).toLocaleString('en-US');
    this.paintLB(CloudLB.cache[id] || LB.get(id), CloudLB.enabled && !!CloudLB.cache[id]);
    if (CloudLB.enabled) {
      const token = this.lbToken = (this.lbToken || 0) + 1;
      CloudLB.fetch(id).then(list => {
        if (list && this.current && this.current.id === id && this.lbToken === token) {
          this.paintLB(list, true);
        }
      });
    }
  },

  paintLB(list, global) {
    this.el.lbTitle.textContent = global ? '🌍 Global Top 10' : '🏆 Leaderboard';
    this.el.lb.innerHTML = list.length
      ? list.map(e =>
          `<li><span class="lb-name">${e.name}</span><span class="lb-score">${e.score.toLocaleString('en-US')}</span></li>`).join('')
      : '<li class="lb-empty">No scores yet — be the first!</li>';
  },

  /* ---------- HUD ---------- */
  setScore(n) {
    this.score = Math.max(0, Math.floor(n));
    this.el.score.textContent = this.score.toLocaleString('en-US');
  },

  setStats(obj) {
    this.el.stats.innerHTML = Object.entries(obj)
      .map(([k, v]) => `<div class="hud-box"><span class="hud-label">${k.toUpperCase()}</span><span class="hud-value">${v}</span></div>`)
      .join('');
  },

  /* ---------- overlay ---------- */
  showOverlay(html) {
    this.el.overlay.innerHTML = html;
    this.el.overlay.classList.add('show');
  },
  hideOverlay() { this.el.overlay.classList.remove('show'); },

  showReady() {
    const d = this.current;
    this.showOverlay(`
      <div class="ov-inner">
        <div class="ov-kicker">${d.year || 'CLASSIC'} · NEON ARCADE</div>
        <div class="ov-title">${d.name}</div>
        <div class="ov-sub">${d.tagline}</div>
        <div class="ov-btns"><button class="btn gold" id="ov-start">► INSERT COIN — START</button></div>
        <div style="margin-top:18px;color:var(--dim);font-size:14px;font-weight:600;letter-spacing:1px">
          or press ENTER / SPACE</div>
      </div>`);
    document.getElementById('ov-start').addEventListener('click', () => this.startGame());
  },

  /* ---------- loop ---------- */
  startLoop() {
    this.stopLoop();
    this.lastT = performance.now();
    const step = t => {
      this.raf = requestAnimationFrame(step);
      const dt = Math.min(0.05, (t - this.lastT) / 1000 || 0);
      this.lastT = t;
      if (!this.game) return;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (this.state === 'playing') this.game.update(dt);
      this.game.draw(this.ctx);
    };
    this.raf = requestAnimationFrame(step);
  },

  stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  },

  updateSoundButtons() {
    const on = this.audio.on;
    for (const id of ['btn-sound-top', 'btn-sound']) {
      const b = document.getElementById(id);
      b.textContent = on ? '🔊 SOUND ON' : '🔇 MUTED';
      b.classList.toggle('muted', !on);
    }
  },
};

/* Shared canvas helpers for games */
const GFX = {
  rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },
  glow(ctx, color, blur = 16) { ctx.shadowColor = color; ctx.shadowBlur = blur; },
  noGlow(ctx) { ctx.shadowBlur = 0; },
  bg(ctx, W = 960, H = 640, top = '#0a0f22', bottom = '#05070d') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  },
  pixelText(ctx, text, x, y, size, color, align = 'center') {
    ctx.font = `${size}px 'Press Start 2P', monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  },
};

'use strict';

/* Local leaderboards — top 10 per game, stored in localStorage. */
const LB = {
  key(id) { return 'na_lb_' + id; },

  clean(name) {
    return (name || 'PLAYER').toUpperCase().replace(/[^A-Z0-9 _\-!.]/g, '').slice(0, 12) || 'PLAYER';
  },

  get(id) {
    try { return JSON.parse(localStorage.getItem(this.key(id))) || []; }
    catch (e) { return []; }
  },

  best(id) {
    const l = this.get(id);
    return l.length ? l[0].score : 0;
  },

  qualifies(id, score) {
    if (!score || score <= 0) return false;
    const l = this.get(id);
    return l.length < 10 || score > l[l.length - 1].score;
  },

  add(id, name, score) {
    const l = this.get(id);
    l.push({
      name: this.clean(name),
      score: Math.floor(score),
      date: new Date().toISOString().slice(0, 10),
    });
    l.sort((a, b) => b.score - a.score);
    l.length = Math.min(l.length, 10);
    localStorage.setItem(this.key(id), JSON.stringify(l));
    return l;
  },
};

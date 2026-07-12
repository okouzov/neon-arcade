'use strict';

/* ============================================================
   OPTIONAL SHARED (GLOBAL) LEADERBOARD
   ============================================================
   Works on any static host (GitHub Pages included) via the
   Firebase Realtime Database REST API — no SDK, no backend.

   To enable it:
   1) Create a free Firebase project and a Realtime Database.
   2) Paste the database URL below, e.g.
      const CLOUD_DB_URL = 'https://neon-arcade-default-rtdb.europe-west1.firebasedatabase.app';
   3) Apply the security rules from SETUP-LEADERBOARD.md.

   While CLOUD_DB_URL is empty, the site silently falls back to
   local (per-browser) leaderboards. */

const CLOUD_DB_URL = 'https://neon-arcade-a91ae-default-rtdb.europe-west1.firebasedatabase.app';

const CloudLB = {
  enabled: !!CLOUD_DB_URL,
  cache: {},

  url(id, query = '') {
    return `${CLOUD_DB_URL}/lb/${encodeURIComponent(id)}.json${query}`;
  },

  async fetch(id) {
    if (!this.enabled) return null;
    try {
      const res = await fetch(this.url(id, '?orderBy="score"&limitToLast=10'));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json() || {};
      const list = Object.values(data)
        .filter(e => e && typeof e.score === 'number' && typeof e.name === 'string')
        .map(e => ({
          name: String(e.name).toUpperCase().slice(0, 12),
          score: Math.max(0, Math.floor(e.score)),
          date: typeof e.date === 'string' ? e.date.slice(0, 10) : '',
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
      this.cache[id] = list;
      return list;
    } catch (e) {
      return null; // network/config problems -> caller keeps local list
    }
  },

  qualifies(id, score) {
    if (!this.enabled || !score || score <= 0) return false;
    const l = this.cache[id];
    if (!l) return true; // list unknown yet — let the player try
    return l.length < 10 || score > l[l.length - 1].score;
  },

  async submit(id, name, score) {
    if (!this.enabled) return false;
    try {
      const res = await fetch(this.url(id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          score: Math.floor(score),
          date: new Date().toISOString().slice(0, 10),
        }),
      });
      return res.ok;
    } catch (e) {
      return false;
    }
  },
};

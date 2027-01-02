/*
 * VWAP-імпульс для Nasdaq і S&P 500 та віртуальний рахунок за правилами FundingPips 2 Step Standard.
 * Один код для програми, демо й перевірки на історії.
 * Свічки: закриті 5-хвилинні {t, o, h, l, c, v}, t = відкриття, секунди UTC, сесія 09:30-16:00 Нью-Йорка.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VWAP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RULES = { width: 1.3, stop: 0.3, days: 14, late: 1, cost: 1e-4 }; // late: вхід на 5 хв пізніше сигналу, бо угоду відкриває людина
  const FUND = { balance: 5000, risk: 0.0075, targets: [0.08, 0.05], day: 0.05, max: 0.1, minDays: 3 };
  const SLOTS = 78;

  const cache = {};
  function sunday(y, m, n, h) { const f = new Date(Date.UTC(y, m, 1)).getUTCDay(); return Date.UTC(y, m, 1 + ((7 - f) % 7) + 7 * (n - 1), h) / 1000; }
  function nyOffset(t) {
    const y = new Date(t * 1000).getUTCFullYear(), b = cache[y] || (cache[y] = [sunday(y, 2, 2, 7), sunday(y, 10, 1, 6)]);
    return t >= b[0] && t < b[1] ? -14400 : -18000;
  }
  function ny(t) { const s = t + nyOffset(t), day = Math.floor(s / 86400); return { day, min: Math.floor((s - day * 86400) / 60), dow: (day + 4) % 7 }; }
  // Скорочені сесії (до 13:00): день після Дня подяки, 24 грудня, 3 липня. У такі дні не торгуємо
  function halfDay(day) {
    const d = new Date(day * 864e5), m = d.getUTCMonth(), n = d.getUTCDate(), w = d.getUTCDay();
    return (m === 10 && w === 5 && n >= 23 && n <= 29) || (m === 11 && n === 24 && w > 0 && w < 6) || (m === 6 && n === 3 && w > 0 && w < 5);
  }

  function sessions(bars) {
    const out = []; let s = null, pv = 0, vv = 0;
    for (const b of bars) {
      const k = ny(b.t), i = (k.min - 570) / 5;
      if (i < 0 || i >= SLOTS || i % 1) continue;
      if (!s || s.day !== k.day) { s = { day: k.day, b: [], vw: [], n: 0, h: -Infinity, l: Infinity, o: b.o }; out.push(s); pv = vv = 0; }
      const v = b.v || 1; pv += (b.h + b.l + b.c) / 3 * v; vv += v;
      s.b[i] = b; s.vw[i] = pv / vv; s.n++; s.last = i; s.h = Math.max(s.h, b.h); s.l = Math.min(s.l, b.l); s.c = b.c;
    }
    return out;
  }

  // Повертає угоди й поточні рівні. Майбутніх свічок рушій не бачить: рішення на закритті свічки, виконання на відкритті наступної
  function run(bars, opts) {
    const R = { ...RULES, ...opts }, all = sessions(bars), trades = [], full = []; let view = null;
    all.forEach((s, n) => {
      const today = n === all.length - 1, prev = full.slice(-R.days), y = full[full.length - 1];
      if (prev.length === R.days && !halfDay(s.day) && s.b[0]) {
        const atr = prev.reduce((a, p) => a + p.h - p.l, 0) / R.days, k = atr * R.stop, hi = Math.max(s.o, y.c), lo = Math.min(s.o, y.c);
        const zone = (m) => { let a = 0, c = 0; for (const p of prev) if (p.b[m]) { a += Math.abs(p.b[m].c / p.o - 1); c++; } a = a / c * R.width; return [hi * (1 + a), lo * (1 - a)]; };
        let tr = null;
        for (let i = 0; i <= s.last; i++) {
          const b = s.b[i]; if (!b) continue;
          if (tr && tr.status === 'closing') { tr.status = 'closed'; tr.exit = b.o; tr.exitT = b.t; tr.atOpen = true; tr = null; }
          if (tr && tr.status === 'pending' && i >= tr.slot) { tr.status = 'open'; tr.entry = b.o; tr.entryT = b.t; tr.sl = b.o - tr.dir * k; }
          if (tr && tr.status === 'open') {
            if (tr.dir > 0 ? b.l <= tr.sl : b.h >= tr.sl) { Object.assign(tr, { status: 'closed', why: 'stop', exit: tr.dir > 0 ? Math.min(b.o, tr.sl) : Math.max(b.o, tr.sl), exitT: b.t }); tr = null; }
            else if (i === SLOTS - 1) { Object.assign(tr, { status: 'closed', why: 'end', exit: b.c, exitT: b.t }); tr = null; }
          }
          if ((i + 1) % 6) continue;
          const z = zone(i), up = Math.max(z[0], s.vw[i]), dn = Math.min(z[1], s.vw[i]);
          if (tr) { if (tr.status === 'open' && (tr.dir > 0 ? b.c < up : b.c > dn)) { tr.status = 'closing'; tr.why = 'vwap'; tr.closeSig = b.t + 300; } }
          else if (i < SLOTS - 6) {
            const d = b.c > up ? 1 : b.c < dn ? -1 : 0;
            if (d) { tr = { day: s.day, sig: b.t + 300, slot: i + 1 + R.late, dir: d, price: b.c, k, kp: k / b.c, status: 'pending' }; trades.push(tr); }
          }
        }
        // Сесія вже минула, а свічок бракує: закриваємо за останньою відомою ціною
        if (tr && !today) { if (tr.status === 'pending') trades.pop(); else Object.assign(tr, { status: 'closed', why: 'end', exit: s.c, exitT: s.b[s.last].t }); }
        if (today) { const m = Math.min(SLOTS - 1, Math.floor(s.last / 6) * 6 + 5), z = zone(m); view = { day: s.day, t: s.b[s.last].t + 300, price: s.c, vwap: s.vw[s.last], up: z[0], dn: z[1], full: s.n >= SLOTS * 0.8 }; }
      }
      if (s.n >= SLOTS * 0.8 && !halfDay(s.day)) full.push(s);
    });
    for (const t of trades) { t.cost = R.cost; if (t.status === 'closed') t.r = mark(t, t.exit); }
    return { trades, view, sessions: full.length };
  }
  const mark = (t, p) => (t.dir * (p - t.entry) - t.cost * t.entry) / t.k;

  // Рахунок: markets = {id: {bars, trades}}, start = час початку. Рахує по 5-хвилинних свічках із плаваючим результатом
  function account(markets, start, fund) {
    const F = { ...FUND, ...fund }, at = new Map(), log = [], curve = [], phases = [];
    const slot = (t) => { let x = at.get(t); if (!x) at.set(t, x = { b: {}, i: [] }); return x; };
    for (const id in markets) {
      for (const b of markets[id].bars) if (b.t >= start) slot(b.t).b[id] = b;
      for (const t of markets[id].trades) if (t.entryT >= start) slot(t.entryT).i.push([id, t]);
    }
    let eq = 0, ds = 0, day = -1, ph = 0, skip = -1, open = [], days = new Set(), state = 'run';
    const finish = (o, r, t, why) => { eq += o.w * (r - o.p); Object.assign(o, { p: r, r, pnl: o.w * r * F.balance, done: true, exitT: t, why }); };
    for (const t of [...at.keys()].sort((a, b) => a - b)) {
      const { b, i } = at.get(t), d = ny(t).day;
      if (d !== day) { day = d; ds = eq; }
      if (d === skip || state !== 'run') continue;
      for (const o of open) if (o.t.exitT === t && o.t.atOpen) finish(o, o.t.r, t, 'vwap');
      open = open.filter((o) => !o.done);
      for (const [id, x] of i) {
        let rest = 0; for (const o of open) rest += o.w * Math.max(0, 1.05 + o.p);
        const room = Math.min(eq - rest - (ds - (F.day - 0.005) * (1 + ds)), eq - rest + F.max - 0.003) / 1.1, w = Math.min(F.risk, room);
        const o = { id, t: x, w, p: 0, phase: ph };
        if (w < F.risk * 0.25) { log.push({ ...o, w: 0, skipped: true }); continue; }
        open.push(o); log.push(o); days.add(d);
      }
      let worst = 0;
      for (const o of open) { const q = b[o.id]; if (q) worst += o.w * Math.min(0, Math.max(mark(o.t, o.t.dir > 0 ? q.l : q.h), mark(o.t, o.t.sl), -9) - o.p); }
      const low = eq + worst;
      if (low <= -F.max || low <= ds - F.day * (1 + ds)) { state = 'fail'; for (const o of open) finish(o, mark(o.t, o.t.sl), t, 'limit'); open = []; curve.push([t, eq, ph]); break; }
      for (const o of open) { const q = b[o.id]; if (o.t.exitT === t && !o.t.atOpen) finish(o, o.t.r, t, o.t.why); else if (q) { const m = mark(o.t, q.c); eq += o.w * (m - o.p); o.p = m; } }
      open = open.filter((o) => !o.done);
      if (eq >= F.targets[ph] && days.size >= F.minDays) {
        for (const o of open) finish(o, o.p, t, 'target');
        open = []; curve.push([t, eq, ph]); phases.push({ t, eq, days: days.size }); ph++; skip = d;
        if (ph === F.targets.length) { state = 'pass'; break; }
        eq = ds = 0; days = new Set(); continue;
      }
      if (eq <= -F.max + 0.015 && !open.length) { state = 'fail'; curve.push([t, eq, ph]); break; }
      curve.push([t, eq, ph]);
    }
    return { state, phase: Math.min(ph, F.targets.length - 1), eq, ds, day, days: days.size, open, log, curve, phases, F };
  }
  // Який ризик дозволено на нову угоду зараз (частка початкового балансу)
  function allowed(a, day) {
    const F = a.F, ds = day === a.day ? a.ds : a.eq; let rest = 0; for (const o of a.open) rest += o.w * Math.max(0, 1.05 + o.p);
    const w = Math.min(F.risk, Math.min(a.eq - rest - (ds - (F.day - 0.005) * (1 + ds)), a.eq - rest + F.max - 0.003) / 1.1);
    return a.state === 'run' && w >= F.risk * 0.25 ? w : 0;
  }
  return { run, account, allowed, mark, ny, nyOffset, halfDay, RULES, FUND };
});

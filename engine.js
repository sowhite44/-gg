/*
 * Торговий рушій: правила курсу Smart Money / ICT, перекладені в код.
 * Один і той самий клас працює і наживо в браузері, і в бектесті (tools/backtest.js),
 * тому статистика бектесту описує саме ту логіку, яка видає сигнали.
 *
 * Вхідні дані: закриті 5-хвилинні свічки {t, o, h, l, c}, t = час відкриття, секунди UTC.
 * Рушій ніколи не бачить майбутніх свічок.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SMC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULTS = {
    pip: 0.0001,
    spreadPips: 1.0,
    windows: [[9, 12], [14, 17]], // OTT за Києвом (урок 6.1); обід 12-14 пропускаємо
    closeHour: 22,                // усе закриваємо до кінця NY
    minRR: 1.5,
    maxRR: 3,
    minStopPips: 5,
    maxStopPips: 30,
    stopBufferPips: 1,
    // Фільтр тренду за середніми 100/200: null або {tf:'1h'|'5m', type:'ema'|'sma', mode:'cross'|'price'}
    // cross = 100 вище/нижче 200; price = ціна по один бік від обох
    trend: null,
    maxTradesPerDay: 1,
    setupBars: 24,                // скільки 5m-свічок чекаємо слам після зняття
    // Звідки беремо напрямок: 'of' = 1H Order Flow (4.4), 'pd' = зняття PDL -> long, PDH -> short (12.2),
    // 'range' = тільки коли Order Flow немає (6.9), 'none' = без контексту (14.5)
    context: 'of',
    useDiscount: false,           // true = входити лише в discount/premium (дає ~9 угод на рік на дві пари)
    useFvg: true,                 // слам має залишити FVG (displacement)
    allowLimit: false,            // true = якщо RR з ринку малий, ліміт на 50% FVG
    newsBlock: [8.25, 9],         // без входів біля 08:30 NY: час NFP, CPI та інших даних США
  };

  // --- Час: Київ = UTC+2, влітку UTC+3 (остання неділя березня - остання неділя жовтня) ---
  const dstCache = {};
  function lastSunday(y, m) {
    const d = new Date(Date.UTC(y, m + 1, 0));
    return Date.UTC(y, m, d.getUTCDate() - d.getUTCDay(), 1) / 1000;
  }
  function kyivOffset(t) {
    const y = new Date(t * 1000).getUTCFullYear();
    const b = dstCache[y] || (dstCache[y] = [lastSunday(y, 2), lastSunday(y, 9)]);
    return t >= b[0] && t < b[1] ? 10800 : 7200;
  }
  // Нью-Йорк: літній час з другої неділі березня до першої неділі листопада
  const usCache = {};
  function nthSunday(y, m, n, h) {
    const first = new Date(Date.UTC(y, m, 1)).getUTCDay();
    return Date.UTC(y, m, 1 + ((7 - first) % 7) + 7 * (n - 1), h) / 1000;
  }
  function nyHour(t) {
    const y = new Date(t * 1000).getUTCFullYear();
    const b = usCache[y] || (usCache[y] = [nthSunday(y, 2, 2, 7), nthSunday(y, 10, 1, 6)]);
    const k = t - (t >= b[0] && t < b[1] ? 14400 : 18000);
    return (((k % 86400) + 86400) % 86400) / 3600;
  }
  // Форекс закритий з п'ятниці 17:00 до неділі 17:00 за Нью-Йорком.
  // Деякі джерела малюють свічки й на вихідних, їх треба відкидати.
  function marketOpen(t) {
    const h = nyHour(t), d = (Math.floor((t - 18000) / 86400) + 4) % 7; // день за Нью-Йорком (взимку)
    const day = nyHour(t) < 1 && nyHour(t - 3600) > 22 && (((t - 18000) % 86400) / 3600) >= 23 ? (d + 1) % 7 : d;
    return !(day === 6 || (day === 5 && h >= 17) || (day === 0 && h < 17));
  }
  function kyiv(t) {
    const k = t + kyivOffset(t);
    return { day: Math.floor(k / 86400), hour: (((k % 86400) + 86400) % 86400) / 3600 };
  }

  class Averages {
    constructor(type) { this.type = type; this.a = []; this.n = 0; this.s100 = 0; this.s200 = 0; this.fast = null; this.slow = null; }
    push(c) {
      const a = this.a; a.push(c); this.n++; this.s100 += c; this.s200 += c;
      if (this.n > 100) this.s100 -= a[a.length - 101];
      if (this.n > 200) this.s200 -= a[a.length - 201];
      if (a.length > 600) a.splice(0, 300);
      const ema = this.type === 'ema';
      if (this.n >= 100) this.fast = !ema || this.n === 100 ? this.s100 / 100 : this.fast + (c - this.fast) * 2 / 101;
      if (this.n >= 200) this.slow = !ema || this.n === 200 ? this.s200 / 200 : this.slow + (c - this.slow) * 2 / 201;
    }
    dir(mode, price) {
      if (this.slow === null) return 0;
      if (mode === 'cross') return Math.sign(this.fast - this.slow);
      return price > this.fast && price > this.slow ? 1 : price < this.fast && price < this.slow ? -1 : 0;
    }
  }

  class Engine {
    constructor(opts) {
      this.o = Object.assign({}, DEFAULTS, opts || {});
      this.m5 = [];            // останні 5m-свічки
      this.n = 0;              // загальна кількість 5m-свічок
      this.h1 = []; this.cur1h = null;
      this.sw5 = { hi: [], lo: [] };
      this.levels = { hi: [], lo: [] };   // незняті пули: {p, name}
      this.fvg1h = { bull: [], bear: [] };
      this.of = { dir: 0, conf: { 1: 0, '-1': 0 }, targetHit: false, target: null, origin: null };
      this.touch = { 1: null, '-1': null };
      this.ma = this.o.trend ? new Averages(this.o.trend.type) : null;
      this.ema1h = new Averages('ema'); // лише підказка в інтерфейсі
      this.day = null; this.sess = {}; this.trades = 0;
      this.setup = { 1: null, '-1': null };
    }

    // Додає закриту 5m-свічку. Повертає сигнал або null.
    push(b) {
      const k = kyiv(b.t);
      if (!this.day || k.day !== this.day.id) this._newDay(k.day);
      this._hour(b);
      this.m5.push(b); this.n++;
      if (this.ma && this.o.trend.tf === '5m') this.ma.push(b.c);
      if (this.m5.length > 400) this.m5.splice(0, 100);
      const d = this.day;
      d.h = Math.max(d.h, b.h); d.l = Math.min(d.l, b.l);
      const swept = this._sweep(b);
      if (swept.names.has('PDL')) this.pdBias = 1;
      if (swept.names.has('PDH')) this.pdBias = -1;
      this._swings5();
      this._sessions(k.hour, b);
      this.last = b; this.k = k;
      return this._entry(b, k, swept);
    }

    _newDay(id) {
      const p = this.day;
      const weekend = p && !isFinite(p.h);
      if (p && !weekend) {
        for (const s of ['hi', 'lo']) this.levels[s] = this.levels[s].filter((x) => x.kind === '1h');
        this._level('hi', p.h, 'PDH', 'day'); this._level('lo', p.l, 'PDL', 'day');
      }
      this.day = { id, h: -Infinity, l: Infinity };
      this.sess = {}; this.trades = 0; this.setup = { 1: null, '-1': null }; this.pdBias = 0;
    }

    _level(side, p, name, kind) {
      const a = this.levels[side];
      a.push({ p, name, kind });
      if (a.length > 40) a.shift();
    }

    // Екстремуми сесій стають ліквідністю після закриття сесії
    _sessions(h, b) {
      const S = [['Азії', 1, 9], ['Франкфурта', 9, 10], ['Лондона', 10, 14]];
      for (const [name, from, to] of S) {
        let s = this.sess[name];
        if (h >= from && h < to) {
          if (!s) s = this.sess[name] = { h: -Infinity, l: Infinity, done: false };
          s.h = Math.max(s.h, b.h); s.l = Math.min(s.l, b.l);
        }
        if (s && !s.done && h + 1 / 12 >= to - 1e-9) {
          s.done = true;
          this._level('hi', s.h, 'максимум ' + name, 'sess');
          this._level('lo', s.l, 'мінімум ' + name, 'sess');
        }
      }
    }

    _sweep(b) {
      const r = { hi: null, lo: null, names: new Set() };
      const L = this.levels;
      for (const x of L.hi) if (b.h > x.p) r.names.add(x.name);
      for (const x of L.lo) if (b.l < x.p) r.names.add(x.name);
      for (const x of L.hi) if (b.h > x.p && (!r.hi || x.p > r.hi.p)) r.hi = x;
      for (const x of L.lo) if (b.l < x.p && (!r.lo || x.p < r.lo.p)) r.lo = x;
      if (r.hi) L.hi = L.hi.filter((x) => x.p >= b.h);
      if (r.lo) L.lo = L.lo.filter((x) => x.p <= b.l);
      return r;
    }

    _swings5() {
      const a = this.m5, i = a.length - 3;
      if (i < 2) return;
      const x = a[i], g = this.n - 3;
      const near = [a[i - 2], a[i - 1], a[i + 1], a[i + 2]];
      if (near.every((y) => x.h > y.h)) { this.sw5.hi.push({ p: x.h, i: g }); if (this.sw5.hi.length > 30) this.sw5.hi.shift(); }
      if (near.every((y) => x.l < y.l)) { this.sw5.lo.push({ p: x.l, i: g }); if (this.sw5.lo.length > 30) this.sw5.lo.shift(); }
    }

    // --- 1H контекст ---
    _hour(b) {
      const id = Math.floor(b.t / 3600), c = this.cur1h;
      if (c && c.id === id) {
        c.h = Math.max(c.h, b.h); c.l = Math.min(c.l, b.l); c.c = b.c;
        return;
      }
      if (c) this._close1h(c);
      this.cur1h = { id, o: b.o, h: b.h, l: b.l, c: b.c };
    }

    /*
     * Order Flow (урок 4.4). Підтвердження = зняття ліквідності або тест FVG,
     * після якого ціна оновлює останній протилежний екстремум.
     * Новий потік: 2 підтвердження (3, якщо попередній не дійшов до цілі).
     */
    _close1h(c) {
      const H = this.h1; H.push(c);
      this.ema1h.push(c.c);
      if (this.ma && this.o.trend.tf === '1h') this.ma.push(c.c);
      if (H.length > 300) H.splice(0, 100);
      const n = H.length;
      const sw = this.sw1h || (this.sw1h = { hi: null, lo: null, liveHi: [], liveLo: [] });

      for (const dir of [1, -1]) {
        const up = dir === 1;
        const live = up ? sw.liveLo : sw.liveHi;
        const zones = up ? this.fvg1h.bull : this.fvg1h.bear;
        const grabbed = live.some((p) => (up ? c.l < p : c.h > p));
        const tested = zones.some((z) => (up ? c.l <= z.top && c.c >= z.bot : c.h >= z.bot && c.c <= z.top));
        const far = up ? sw.hi : sw.lo;
        const t = this.touch[dir];
        if (t) t.ext = up ? Math.min(t.ext, c.l) : Math.max(t.ext, c.h);
        if ((grabbed || tested) && far !== null && !t) {
          this.touch[dir] = { ref: far, ext: up ? c.l : c.h, why: grabbed ? 'зняття ліквідності' : 'тест FVG', age: 0 };
        } else if (t) {
          t.age++;
          if (up ? c.h > t.ref : c.l < t.ref) { this._confirm(dir, t); this.touch[dir] = null; }
          else if (t.age > 48) this.touch[dir] = null;
        }
      }
      sw.liveHi = sw.liveHi.filter((p) => p >= c.h);
      sw.liveLo = sw.liveLo.filter((p) => p <= c.l);

      const f = this.of;
      if (f.dir) {
        if (f.target !== null && (f.dir === 1 ? c.h >= f.target : c.l <= f.target)) f.targetHit = true;
        if (f.dir === 1 ? c.c < f.origin : c.c > f.origin) { // закріплення за початком потоку = інвалідація
          this.of = { dir: 0, conf: { 1: 0, '-1': 0 }, targetHit: false, target: null, origin: null };
        }
      }

      if (n >= 3) {
        const a = H[n - 3];
        if (c.l > a.h) this.fvg1h.bull.push({ bot: a.h, top: c.l });
        if (c.h < a.l) this.fvg1h.bear.push({ bot: c.h, top: a.l });
      }
      this.fvg1h.bull = this.fvg1h.bull.filter((z) => c.c >= z.bot).slice(-12);
      this.fvg1h.bear = this.fvg1h.bear.filter((z) => c.c <= z.top).slice(-12);

      if (n >= 5) {
        const x = H[n - 3], near = [H[n - 5], H[n - 4], H[n - 2], H[n - 1]];
        if (near.every((y) => x.h > y.h)) { sw.hi = x.h; this._addSwing('hi', sw.liveHi, x.h, '1H максимум'); }
        if (near.every((y) => x.l < y.l)) { sw.lo = x.l; this._addSwing('lo', sw.liveLo, x.l, '1H мінімум'); }
      }
    }

    _addSwing(side, live, p, name) {
      live.push(p); if (live.length > 20) live.shift();
      this._level(side, p, name, '1h');
    }

    _confirm(dir, t) {
      const f = this.of;
      if (f.dir === dir) {
        f.conf[-dir] = 0; f.confs++; f.origin = t.ext; f.why = t.why;
        f.target = this._nearest(dir); f.targetHit = false;
        return;
      }
      f.conf[dir]++;
      if (f.conf[dir] >= (f.dir === 0 || f.targetHit ? 2 : 3)) {
        this.of = { dir, conf: { 1: 0, '-1': 0 }, confs: f.conf[dir], targetHit: false, target: this._nearest(dir), origin: t.ext, why: t.why };
      }
    }

    _nearest(dir) {
      const c = this.h1[this.h1.length - 1];
      const a = (dir === 1 ? this.levels.hi : this.levels.lo).map((x) => x.p).filter((p) => (dir === 1 ? p > c.h : p < c.l));
      return a.length ? (dir === 1 ? Math.min(...a) : Math.max(...a)) : null;
    }

    // Середина торгового діапазону останньої доби (24 закриті 1H-свічки)
    range() {
      const a = this.h1.slice(-24);
      if (a.length < 24) return null;
      const h = Math.max(...a.map((x) => x.h)), l = Math.min(...a.map((x) => x.l));
      return { h, l, mid: (h + l) / 2 };
    }

    inWindow(h) { return this.o.windows.some((w) => h >= w[0] && h < w[1]); }

    newsNear(t) {
      const w = this.o.newsBlock, h = nyHour(t);
      return !!w && h >= w[0] && h < w[1];
    }

    // --- 5m: зняття ліквідності -> злам структури з FVG -> вхід ---
    _entry(b, k, swept) {
      const o = this.o, endH = k.hour + 1 / 12, g = this.n - 1;
      const open = this.inWindow(k.hour);
      for (const dir of [1, -1]) {
        const s = this.setup[dir], x = dir === 1 ? swept.lo : swept.hi;
        const ext = dir === 1 ? b.l : b.h;
        if (x && open) {
          this.setup[dir] = { ext, i: g, start: s ? s.start : g, name: x.name, ref: this._ref(dir, g) };
        } else if (s) {
          if (dir === 1 ? ext < s.ext : ext > s.ext) { s.ext = ext; s.i = g; s.ref = this._ref(dir, g); }
          if (g - s.start > o.setupBars || !open) this.setup[dir] = null;
        }
      }
      if (!open || !this.inWindow(endH - 1e-6) || this.trades >= o.maxTradesPerDay) return null;
      if (this.newsNear(b.t + 300)) return null;

      for (const dir of [1, -1]) {
        const s = this.setup[dir];
        if (!s || s.ref === null || g === s.i) continue;
        if (!(dir === 1 ? b.c > s.ref : b.c < s.ref)) continue;
        this.setup[dir] = null; // злам відбувся: або беремо зараз, або пропускаємо
        if (!this._contextOk(dir)) continue;
        if (this.ma && this.ma.dir(o.trend.mode, b.c) !== dir) continue;
        const z = this._fvg5(dir, s.i);
        if (o.useFvg && !z) continue;
        const sig = this._plan(dir, b, s, z);
        if (sig) { this.trades++; return sig; }
      }
      return null;
    }

    _contextOk(dir) {
      switch (this.o.context) {
        case 'of': return this.of.dir === dir;
        case 'pd': return this.pdBias === dir;
        case 'range': return this.of.dir === 0;
        default: return true;
      }
    }

    _ref(dir, g) {
      const a = dir === 1 ? this.sw5.hi : this.sw5.lo;
      for (let i = a.length - 1; i >= 0; i--) if (a[i].i < g) return a[i].p;
      return null;
    }

    _fvg5(dir, from) {
      const a = this.m5, off = this.n - a.length;
      for (let i = a.length - 1; i >= 2 && i + off > from; i--) {
        if (dir === 1 && a[i].l > a[i - 2].h) return { bot: a[i - 2].h, top: a[i].l };
        if (dir === -1 && a[i].h < a[i - 2].l) return { bot: a[i].h, top: a[i - 2].l };
      }
      return null;
    }

    _plan(dir, b, s, z) {
      const o = this.o, pip = o.pip;
      const sl = s.ext - dir * (o.stopBufferPips + o.spreadPips / 2) * pip;
      const rng = this.range();
      const pools = (dir === 1 ? this.levels.hi : this.levels.lo).slice().sort((p, q) => dir * (p.p - q.p));
      const tries = [{ type: 'market', e: b.c }];
      if (o.allowLimit && z) tries.push({ type: 'limit', e: (z.top + z.bot) / 2 });
      for (const t of tries) {
        const risk = dir * (t.e - sl), rp = risk / pip;
        if (rp < o.minStopPips || rp > o.maxStopPips) continue;
        if (o.useDiscount && (!rng || dir * (t.e - rng.mid) > 0)) continue;
        // Ціль: найближчий незнятий пул ліквідності, що дає достатній RR
        const pool = pools.find((p) => (dir * (p.p - t.e)) / risk >= o.minRR);
        if (!pool) continue;
        const rr = Math.min((dir * (pool.p - t.e)) / risk, o.maxRR);
        return {
          t: b.t + 300, dir, type: t.type, entry: t.e, sl, tp: t.e + dir * risk * rr, rr, stopPips: rp,
          sweep: s.name, target: rr < o.maxRR ? pool.name : o.maxRR + 'R перед рівнем «' + pool.name + '»',
          of: this.of.dir, ofWhy: this.of.why || null, mid: rng ? rng.mid : null, fvg: z, ref: s.ref,
        };
      }
      return null;
    }

    // Знімок поточного стану для інтерфейсу
    state() {
      const p = this.last ? this.last.c : null;
      return {
        t: this.last ? this.last.t + 300 : null, price: p, ema: { fast: this.ema1h.fast, slow: this.ema1h.slow },
        of: this.of, range: this.range(), setup: this.setup, trades: this.trades,
        above: this.levels.hi.filter((x) => x.p > p).sort((a, b) => a.p - b.p).slice(0, 4),
        below: this.levels.lo.filter((x) => x.p < p).sort((a, b) => b.p - a.p).slice(0, 4),
      };
    }
  }

  // Супровід відкритого плану на нових свічках. Якщо стоп і тейк в одній свічці, рахуємо стоп.
  function track(sig, bars, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    let filled = sig.type === 'market' ? sig.t : null;
    const day = kyiv(sig.t).day, cost = (o.spreadPips * o.pip) / Math.abs(sig.entry - sig.sl);
    for (const b of bars) {
      if (b.t < sig.t) continue;
      const k = kyiv(b.t), over = k.day !== day || k.hour >= o.closeHour;
      if (!filled) {
        if (over || !o.windows.some((w) => k.hour >= w[0] && k.hour < w[1])) return { status: 'expired', r: 0, t: b.t };
        if (sig.dir === 1 ? b.h >= sig.tp : b.l <= sig.tp) return { status: 'expired', r: 0, t: b.t };
        if (sig.dir === 1 ? b.l <= sig.entry : b.h >= sig.entry) filled = b.t; else continue;
        if (sig.dir === 1 ? b.l <= sig.sl : b.h >= sig.sl) return { status: 'sl', r: -1 - cost, t: b.t, filled };
        continue;
      }
      if (over) return { status: 'time', r: (sig.dir * (b.o - sig.entry)) / Math.abs(sig.entry - sig.sl) - cost, t: b.t, filled };
      if (sig.dir === 1 ? b.l <= sig.sl : b.h >= sig.sl) return { status: 'sl', r: -1 - cost, t: b.t, filled };
      if (sig.dir === 1 ? b.h >= sig.tp : b.l <= sig.tp) return { status: 'tp', r: sig.rr - cost, t: b.t, filled };
    }
    return { status: filled ? 'open' : 'pending', r: 0, filled };
  }

  // Розмір позиції для пар з котируванням у USD (EURUSD, GBPUSD) і рахунку в USD
  function lots(balance, riskPct, entry, sl) {
    return Math.floor((balance * riskPct) / 100 / (Math.abs(entry - sl) * 100000) * 100) / 100;
  }

  return { Engine, track, lots, kyiv, kyivOffset, nyHour, marketOpen, DEFAULTS };
});

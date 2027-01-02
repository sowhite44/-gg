// node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert');
const { Engine, track, lots, kyiv, nyHour, marketOpen } = require('../engine.js');
const T = (s) => Date.parse(s) / 1000;

test('час Києва і Нью-Йорка з літнім часом', () => {
  assert.equal(kyiv(T('2026-01-15T08:00Z')).hour, 10);
  assert.equal(kyiv(T('2026-07-15T07:00Z')).hour, 10);
  assert.equal(nyHour(T('2026-01-15T13:30Z')), 8.5);
  assert.equal(nyHour(T('2026-07-15T12:30Z')), 8.5);
  assert.equal(nyHour(T('2026-03-20T12:30Z')), 8.5); // США вже на літньому часі, Європа ще ні
});
test('лот: 10000$, 0.5%, стоп 10 пунктів = 0.5 лота, округлення вниз', () => {
  assert.equal(lots(10000, 0.5, 1.1, 1.0989), 0.45);
  assert.equal(lots(10000, 0.5, 1.1010, 1.1000), 0.5);
});
const sig = { t: T('2026-01-15T08:00Z'), dir: 1, type: 'market', entry: 1.1, sl: 1.099, tp: 1.102, rr: 2 };
const bar = (o, h, l, c, i = 0) => ({ t: sig.t + 300 * i, o, h, l, c });
test('стоп і тейк в одній свічці рахуються як стоп', () => {
  const r = track(sig, [bar(1.1, 1.103, 1.098, 1.1)], { spreadPips: 1 });
  assert.equal(r.status, 'sl'); assert.ok(Math.abs(r.r + 1.1) < 1e-9);
});
test('тейк і закриття за часом', () => {
  assert.equal(track(sig, [bar(1.1, 1.1025, 1.0995, 1.102)], { spreadPips: 0 }).status, 'tp');
  assert.equal(track(sig, [bar(1.1, 1.1005, 1.0995, 1.1), bar(1.1, 1.1, 1.1, 1.1, 145)], {}).status, 'time');
});
test('сигнали коректні, не частіше одного на день, лише у вікнах, без підглядання в майбутнє', () => {
  let s = 42; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const bars = []; let p = 1.1;
  for (let i = 0; i < 90000; i++) {
    const t = T('2025-01-06T00:00Z') + i * 300, o = p, c = o + (rnd() - 0.5) * 0.0008;
    bars.push({ t, o, c, h: Math.max(o, c) + rnd() * 0.0002, l: Math.min(o, c) - rnd() * 0.0002 }); p = c;
  }
  const go = (n) => { const e = new Engine(), out = []; for (let i = 0; i < n; i++) { const x = e.push(bars[i]); if (x) out.push(x); } return out; };
  const all = go(bars.length), half = go(45000), days = new Set();
  assert.ok(all.length > 5);
  for (const x of all) {
    assert.ok(x.dir * (x.entry - x.sl) > 0 && x.dir * (x.tp - x.entry) > 0 && x.rr >= 1.5 && x.rr <= 3);
    const k = kyiv(x.t - 300); assert.ok((k.hour >= 9 && k.hour < 12) || (k.hour >= 14 && k.hour < 17));
    assert.ok(!days.has(k.day)); days.add(k.day);
  }
  assert.deepEqual(half, all.slice(0, half.length));
});
test('вихідні: п\'ятниця 17:00 - неділя 17:00 за Нью-Йорком', () => {
  for (const [a, v] of [['2026-07-17T20:55Z', true], ['2026-07-17T21:00Z', false], ['2026-07-18T04:30Z', false], ['2026-07-19T04:30Z', false], ['2026-07-19T20:55Z', false], ['2026-07-19T21:00Z', true], ['2026-07-20T04:30Z', true], ['2026-07-17T04:30Z', true],
    ['2026-01-16T21:55Z', true], ['2026-01-16T22:00Z', false], ['2026-01-17T12:00Z', false], ['2026-01-18T21:55Z', false], ['2026-01-18T22:00Z', true]]) assert.equal(marketOpen(T(a)), v, a);
});

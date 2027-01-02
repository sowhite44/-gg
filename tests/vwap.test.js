const test = require('node:test'), assert = require('node:assert'), V = require('../vwap.js');
// Штучні сесії з трендовими днями; початок 2026-06-01
function make(n, seed = 7) {
  let x = seed, p = 100; const r = () => (x = (x * 48271) % 2147483647) / 2147483647 - 0.5, out = [];
  for (let d = 0, day = Date.UTC(2026, 5, 1, 13, 30) / 1000; d < n; day += 86400) {
    if ([0, 6].includes(new Date(day * 1000).getUTCDay())) continue; d++;
    const drift = d % 3 ? 0 : r() * 0.2;
    for (let i = 0; i < 78; i++) { const o = p; p += drift + r() * 0.2; out.push({ t: day + i * 300, o, h: Math.max(o, p) + 0.03, l: Math.min(o, p) - 0.03, c: p, v: 100 + i }); }
  }
  return out;
}
const bars = make(45);
test('рушій дає угоди й не заглядає вперед', () => {
  const all = V.run(bars).trades; assert.ok(all.length > 10);
  for (let cut = 1500; cut < bars.length; cut += 7) {
    const last = bars[cut - 1].t;
    const part = V.run(bars.slice(0, cut)).trades;
    for (const t of part) { const f = all.find((z) => z.sig === t.sig); assert.ok(f, 'сигнал зник'); assert.equal(f.dir, t.dir); if (t.entry !== undefined) assert.equal(f.entry, t.entry); if (t.status === 'closed') { assert.equal(f.exit, t.exit); assert.ok(t.exitT <= last); } }
    for (const f of all) if (f.sig <= last + 300 && V.ny(f.sig).day === V.ny(last).day) assert.ok(part.some((t) => t.sig === f.sig), 'сигнал запізнився');
  }
});
test('вхід через 5 хвилин після сигналу, вихід не пізніше кінця сесії', () => {
  for (const t of V.run(bars).trades) { if (t.entry === undefined) continue; assert.equal(t.entryT, t.sig + 300); assert.ok(V.ny(t.sig).min >= 600 && V.ny(t.sig).min <= 930); if (t.exitT) assert.equal(V.ny(t.exitT).day, t.day); }
});
test('скорочені дні та час Нью-Йорка', () => {
  const day = (y, m, d) => Date.UTC(y, m, d) / 864e5;
  assert.ok(V.halfDay(day(2027, 10, 26))); assert.ok(!V.halfDay(day(2027, 10, 25))); assert.ok(V.halfDay(day(2026, 11, 24)));
  assert.equal(V.ny(Date.UTC(2027, 0, 4, 14, 30) / 1000).min, 570); assert.equal(V.ny(Date.UTC(2027, 6, 6, 13, 30) / 1000).min, 570);
});
// Рахунок: по одній угоді на день, результат res[i] у R
function fake(res) {
  const b = [], tr = []; let d = Date.UTC(2026, 5, 1, 15) / 1000;
  for (const r of res) { const c = 100 + r; for (const [k, x] of [[0, 100], [1, c]]) b.push({ t: d + k * 300, o: 100, h: Math.max(100, x), l: Math.min(100, x), c: x }); tr.push({ day: V.ny(d).day, sig: d - 300, entryT: d, entry: 100, sl: 99, dir: 1, k: 1, cost: 0, status: 'closed', why: 'end', exit: c, exitT: d + 300, r }); d += 86400; }
  return { X: { bars: b, trades: tr } };
}
test('фаза проходить на +8%, друга починається з нового дня й потребує +5%', () => {
  const a = V.account(fake([4, 4, 4, 4, 4, 4]), 0); assert.equal(a.phases.length, 2); assert.equal(a.state, 'pass'); assert.ok(a.phases[0].eq >= 0.08 && a.phases[1].eq >= 0.05); assert.equal(a.log[0].pnl.toFixed(2), '150.00');
});
test('менше трьох торгових днів фазу не закриває', () => { const a = V.account(fake([12, 0.1]), 0); assert.equal(a.phases.length, 0); });
test('серія збитків зупиняє рахунок, але не пробиває 10%', () => {
  const a = V.account(fake(Array(30).fill(-1)), 0); assert.equal(a.state, 'fail'); assert.ok(a.eq > -0.1 && a.eq <= -0.085);
});

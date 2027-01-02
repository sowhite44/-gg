// Перевірка тим самим кодом, що в програмі: node tools/vwap_backtest.js QQQ=qqq.json SPY=spy.json [--late=1] [--cost=1]
// Файл: [[час UTC, o, h, l, c, обсяг], ...], 5-хвилинні свічки сесії
const fs = require('fs'), V = require('../vwap.js');
const load = (f) => JSON.parse(fs.readFileSync(f)).map((x) => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] }));
function report(files, { late = 1, cost = 1, risk = V.FUND.risk, log = console.log } = {}) {
  const M = {}; let all = [];
  for (const id in files) { const bars = files[id], r = V.run(bars, { late, cost: cost * 1e-4 }); M[id] = { bars, trades: r.trades }; }
  for (const id in M) { const t = M[id].trades.filter((x) => x.status === 'closed'), y = {}; all = all.concat(t); for (const x of t) { const k = new Date(x.entryT * 1e3).getUTCFullYear(); y[k] = (y[k] || 0) + x.r; }
    const s = t.reduce((a, x) => a + x.r, 0); log(id, `угод ${t.length}, виграшних ${(t.filter((x) => x.r > 0).length / t.length * 100).toFixed(0)}%, ${s.toFixed(0)}R, середнє ${(s / t.length).toFixed(3)}R |`, Object.entries(y).map(([k, v]) => k % 100 + ':' + v.toFixed(0)).join(' ')); }
  const first = Math.max(...Object.values(M).map((m) => m.trades[0].entryT)), last = Math.max(...Object.values(M).map((m) => m.bars[m.bars.length - 1].t));
  let n = 0, p60 = 0, p90 = 0, f90 = 0;
  for (let a = first; a < last - 90 * 86400; a += 7 * 86400) { const cut = (x) => x >= a - 86400 && x <= a + 91 * 86400, m = {}; for (const id in M) m[id] = { bars: M[id].bars.filter((b) => cut(b.t)), trades: M[id].trades.filter((t) => cut(t.entryT)) };
    const r = V.account(m, a, { risk }), d = r.phases[0] && (r.phases[0].t - a) / 86400; n++; if (d <= 61) p60++; if (d <= 91) p90++; if (!r.phases.length && r.state === 'fail') f90++; }
  const q = (x) => Math.round(x / n * 100) + '%'; log(`фаза 1 (+8%), ризик ${risk * 100}%, стартів ${n}: за 60 дн ${q(p60)}, за 90 дн ${q(p90)}, злито за 90 дн ${q(f90)}`);
  return M;
}
module.exports = { load, report };
if (require.main === module) { const f = {}, o = {}; for (const a of process.argv.slice(2)) { const m = a.match(/^--(\w+)=(.+)$/); if (m) o[m[1]] = +m[2]; else { const [k, v] = a.split('='); f[k] = load(v); } } report(f, o); }

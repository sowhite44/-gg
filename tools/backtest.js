// node tools/backtest.js EURUSD=шлях.csv GBPUSD=шлях.csv [--from=2018] [--to=2022] [--json] [--set='{"minRR":2}']
// CSV: time,open,high,low,close (time = відкриття 5m-свічки, секунди UTC)
const fs = require('fs');
const path = require('path');
const { Engine, track } = require(path.join(__dirname, '..', 'engine.js'));
const SPREAD = { EURUSD: 1.0, GBPUSD: 1.4 };

function load(file) {
  return fs.readFileSync(file, 'utf8').trim().split('\n').slice(1).map((l) => {
    const p = l.split(','); return { t: +p[0], o: +p[1], h: +p[2], l: +p[3], c: +p[4] };
  });
}
function run(sym, bars, opts) {
  const o = Object.assign({ spreadPips: SPREAD[sym] || 1.5 }, opts);
  const e = new Engine(o), out = [];
  for (let i = 0; i < bars.length; i++) {
    const s = e.push(bars[i]);
    if (!s) continue;
    const r = track(s, bars.slice(i + 1, i + 200), o);
    if (r.status === 'sl' || r.status === 'tp' || r.status === 'time') out.push(Object.assign({ sym }, s, { status: r.status, r: r.r, tx: r.t }));
  }
  return out;
}
function stats(tr) {
  const n = tr.length;
  if (!n) return { n: 0 };
  const a = tr.slice().sort((x, y) => x.tx - y.tx), R = a.map((x) => x.r);
  const sum = R.reduce((x, y) => x + y, 0), m = sum / n;
  const sd = Math.sqrt(R.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, n - 1));
  let eq = 0, pk = 0, dd = 0;
  for (const r of R) { eq += r; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }
  const win = R.filter((r) => r > 0), g = win.reduce((x, y) => x + y, 0), q = (x) => Math.round(x * 1000) / 1000;
  return { n, winRate: q(win.length / n), totalR: q(sum), avgR: q(m), t: q(m / (sd / Math.sqrt(n))), pf: q(g / (g - sum)), maxDD: q(dd) };
}
module.exports = { load, run, stats };

if (require.main === module) {
  const A = process.argv.slice(2), f = (k, d) => { const x = A.find((a) => a.startsWith('--' + k + '=')); return x ? x.slice(k.length + 3) : d; };
  const from = +f('from', 0), to = +f('to', 9999), opts = JSON.parse(f('set', '{}'));
  let all = [];
  for (const x of A.filter((a) => !a.startsWith('--'))) { const [s, p] = x.split('='); all = all.concat(run(s, load(p), opts)); }
  const yr = (x) => new Date(x.t * 1000).getUTCFullYear();
  all = all.filter((x) => yr(x) >= from && yr(x) <= to);
  if (A.includes('--json')) console.log(JSON.stringify(all));
  else {
    console.log('РАЗОМ', JSON.stringify(stats(all)));
    for (const s of new Set(all.map((x) => x.sym))) console.log(s, JSON.stringify(stats(all.filter((x) => x.sym === s))));
    for (const y of [...new Set(all.map(yr))].sort()) console.log(y, JSON.stringify(stats(all.filter((x) => yr(x) === y))));
  }
}

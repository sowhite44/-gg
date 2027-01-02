// Збирає сторінки в один файл кожну: node tools/build.js -> dist/forex.html, dist/nasdaq-demo.html
const fs = require('fs'), path = require('path'), r = path.join(__dirname, '..');
fs.mkdirSync(path.join(r, 'dist'), { recursive: true });
for (const [page, lib, out] of [['index.html', 'engine.js', 'forex.html'], ['vwap.html', 'vwap.js', 'nasdaq-demo.html']]) {
  const html = fs.readFileSync(path.join(r, page), 'utf8'), js = fs.readFileSync(path.join(r, lib), 'utf8');
  fs.writeFileSync(path.join(r, 'dist', out), html.replace(`<script src="${lib}"></script>`, () => '<script>\n' + js + '</script>'));
}

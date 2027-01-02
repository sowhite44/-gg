// Збирає програму в один файл: node tools/build.js -> dist/forex.html
const fs = require('fs'), path = require('path'), r = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(r, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(r, 'engine.js'), 'utf8');
fs.mkdirSync(path.join(r, 'dist'), { recursive: true });
fs.writeFileSync(path.join(r, 'dist', 'forex.html'), html.replace('<script src="engine.js"></script>', () => '<script>\n' + js + '</script>'));

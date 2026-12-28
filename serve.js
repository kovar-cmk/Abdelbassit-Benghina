// Local preview: npm run dev      Copy for hosting: npm run build (makes a dist folder)
const http = require('http'), fs = require('fs'), path = require('path');
const root = __dirname, SITE = ['index.html', 'style.css', 'shared.js', 'main.js', 'rack.js', 'assets', 'data'];
// the private editor: any folder that holds login.js. The build leaves it out.
const PANEL = fs.readdirSync(root).find(f => fs.existsSync(path.join(root, f, 'login.js')));
if (process.argv.includes('--build')) {
  const dist = path.join(root, 'dist');
  fs.rmSync(dist, { recursive: true, force: true });
  for (const f of SITE) fs.cpSync(path.join(root, f), path.join(dist, f), { recursive: true });
  console.log('Done. Your website is in the dist folder.');
} else {
  const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', woff2: 'font/woff2', pdf: 'application/pdf' };
  const server = http.createServer((q, r) => {
    let p; try { p = decodeURIComponent(q.url.split('?')[0]); } catch { r.writeHead(400).end(); return; }
    const f = path.join(root, p.endsWith('/') ? p + 'index.html' : p), rel = path.relative(root, f);
    if (![...SITE, PANEL].includes(rel.split(path.sep)[0])) { r.writeHead(404).end('Not found'); return; }
    fs.readFile(f, (e, d) => e ? r.writeHead(404).end('Not found') : r.writeHead(200, { 'Content-Type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(d));
  });
  let port = 3000;
  server.on('error', e => { if (e.code === 'EADDRINUSE' && port < 3020) server.listen(++port, '127.0.0.1'); else throw e; });
  server.on('listening', () => console.log(`\n  Your portfolio:  http://localhost:${port}${PANEL ? `\n  Private editor:  http://localhost:${port}/${PANEL}/` : ''}\n\n  Press Ctrl+C to stop.\n`));
  server.listen(port, '127.0.0.1');
}

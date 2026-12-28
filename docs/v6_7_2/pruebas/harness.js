// Arnés común: sirve el HTML y las librerías locales (npm pack) en Chrome sin cabeza.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const SRI = '/tmp/sri/';
const LIBS = {
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js': 'leaflet-1.9.4/package/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css': 'leaflet-1.9.4/package/dist/leaflet.css',
  'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js': 'jszip-3.10.1/package/dist/jszip.min.js',
  'https://unpkg.com/shpjs@4.0.4/dist/shp.min.js': 'shpjs-4.0.4/package/dist/shp.min.js',
  'https://unpkg.com/proj4@2.11.0/dist/proj4.js': 'proj4-2.11.0/package/dist/proj4.js',
  'https://unpkg.com/@turf/turf@7.1.0/turf.min.js': 'turf-turf-7.1.0/package/turf.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js': 'chart.js-4.4.1/package/dist/chart.umd.js',
  'https://cdn.jsdelivr.net/npm/geotiff@2.1.3/dist-browser/geotiff.js': 'geotiff-2.1.3/package/dist-browser/geotiff.js',
};
async function open(file, { hash = '#test', hook = '', vw = 1440, vh = 920, route } = {}) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-certificate-errors'] });
  const ctx = await browser.newContext({ acceptDownloads: true, ignoreHTTPSErrors: true, viewport: { width: vw, height: vh } });
  const page = await ctx.newPage();
  const errs = [], cons = [], net = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' || /integrity|Content Security|Refused/i.test(m.text())) cons.push(m.type() + ': ' + m.text().slice(0, 240)); });
  let html = fs.readFileSync(file, 'utf8');
  if (hook) html = html.replace('// Gancho solo para pruebas automatizadas', () => hook + '\n// Gancho solo para pruebas automatizadas');
  const tile = fs.readFileSync(SRI + 'tile.png');
  await ctx.route('**/*', async r => {
    const u = r.request().url();
    if (route) { const x = await route(r, u); if (x) return; }
    if (u.startsWith('https://tablero.test/')) return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    if (LIBS[u]) return r.fulfill({ status: 200, contentType: u.endsWith('.css') ? 'text/css' : 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(SRI + LIBS[u]) });
    net.push(u);
    if (/\/(tile|MapServer\/tile)\/|\{z\}|\/\d+\/\d+\/\d+(\.png|\.jpg)?(\?|$)/.test(u)) return r.fulfill({ status: 200, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' }, body: tile });
    return r.fulfill({ status: 503, body: 'offline-test' });
  });
  await page.goto('https://tablero.test/index.html' + hash);
  return { browser, ctx, page, errs, cons, net };
}
module.exports = { open };

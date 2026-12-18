// Pruebas de las funciones nuevas de TerraVista v6.6 PLUS (Chrome sin cabeza, Playwright).
// Red externa no disponible: las teselas de Hansen se reemplazan por una tesela sintética de años conocidos (2001 | 2017)
// y el GeoTIFF original de Hansen (30S_080W, v1.13, 34 MB) se sirve desde disco con lecturas por rango (HTTP 206),
// igual que lo hace Google Storage. Earth Engine se simula (mismo método que e2e62). Referencia de hectáreas: rasterio.
// Uso: node e2e66.js <archivo.html> <carpeta_salida> <ruta_lossyear_30S_080W.tif> <ref.json>
const { open } = require('./harness');
const fs = require('fs'), path = require('path');
const [file, outDir, TIF, REF] = process.argv.slice(2);
const results = [];
const ok = (id, name, cond, detail = '') => { results.push({ id, caso: name, estado: cond ? 'APROBADA' : 'FALLIDA', detalle: String(detail).slice(0, 500) }); console.log((cond ? 'OK   ' : 'FALLA') + ' ' + id + ' ' + name + (detail ? ' · ' + String(detail).slice(0, 260) : '')); };
const tifBuf = fs.readFileSync(TIF), ref = JSON.parse(fs.readFileSync(REF, 'utf8'));
const forTile = fs.readFileSync('/tmp/sri/forTile.png');
const net = { tif: 0, tifBytes: 0, tiles: 0 };
const route = async (r, u) => {
  if (/earthenginepartners-hansen\/tiles\/gfc_v1\.13\/loss_year_alpha\//.test(u)) { net.tiles++; await r.fulfill({ status: 200, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' }, body: forTile }); return 1; }
  if (/Hansen_GFC-2025-v1\.13_lossyear_30S_080W\.tif$/.test(u)) {
    const m = /bytes=(\d+)-(\d+)/.exec(r.request().headers()['range'] || '');
    if (!m) { await r.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, body: tifBuf }); return 1; }
    const a = +m[1], b = Math.min(+m[2], tifBuf.length - 1); net.tif++; net.tifBytes += b - a + 1;
    await r.fulfill({ status: 206, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Range': `bytes ${a}-${b}/${tifBuf.length}`, 'Accept-Ranges': 'bytes', 'Content-Type': 'image/tiff' }, body: tifBuf.subarray(a, b + 1) });
    return 1;
  }
  if (/Hansen_GFC-2025-v1\.13_lossyear_/.test(u)) { await r.fulfill({ status: 404, headers: { 'Access-Control-Allow-Origin': '*' }, body: 'no' }); return 1; }
  return 0;
};
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { browser, page, errs, cons, net: NET } = await open(file, { route });
  page.on('dialog', d => d.dismiss());
  const G = (fn, arg) => page.evaluate(fn, arg);
  const dl = async (fn, arg) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.evaluate(fn, arg)]); const p = path.join(outDir, d.suggestedFilename()); await d.saveAs(p); return p; };
  await page.waitForFunction(() => !!window.GISB_TEST && !!GISB_TEST.FOR, null, { timeout: 30000 });
  await G(() => { window.T = GISB_TEST; T.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'lyr').click(); });

  // ---------- Interfaz ----------
  const ui = await G(() => ({ ver: document.querySelector('.brand .ver').textContent, title: document.title, forSec: !!document.querySelector('#p-lyr #tvFor'), hexSec: !!document.querySelector('#p-lyr #tvHex'), share: !!document.querySelector('#shareBtn') && !!document.querySelector('header #btnShare'), years: document.querySelectorAll('#forY0 option').length, before: document.querySelector('#tvFor').nextElementSibling.nextElementSibling.id }));
  ok('U1', 'Versión 6.6 visible; Capas activas tiene «Capas forestales» y «Mapa de calor» antes de «Agregar capas»; botón Compartir en Capas activas y en la barra superior', ui.ver.includes('v6.6') && ui.title.includes('v6.6') && ui.forSec && ui.hexSec && ui.share && ui.years === 25 && ui.before === 'lyrAdd', JSON.stringify(ui));

  // ---------- Pérdida de bosque: capa y filtro de años ----------
  await G(() => { document.querySelector('#tvFor').open = true; const c = document.querySelector('#forOn'); c.checked = true; c.dispatchEvent(new Event('change')); T.map.setView([-37.4, -72.6], 10, { animate: false }); });
  await page.waitForTimeout(1500);
  const px = () => G(() => { const cv = document.querySelector('.leaflet-pane.leaflet-forPane-pane canvas, [class*=forPane] canvas') || T.map.getPane('forPane').querySelector('canvas'); if (!cv) return null; const x = cv.getContext('2d'); return { left: [...x.getImageData(20, 20, 1, 1).data], right: [...x.getImageData(200, 20, 1, 1).data], n: T.map.getPane('forPane').querySelectorAll('canvas').length }; });
  const p1 = await px();
  ok('F1', 'La capa de pérdida de bosque se dibuja en su propia capa (forPane) con las teselas públicas de Hansen v1.13', p1 && p1.n > 0 && p1.left[3] > 0 && p1.right[3] > 0 && net.tiles > 0, JSON.stringify(p1) + ' teselas ' + net.tiles);
  ok('F2', 'Decodificación del año desde el canal verde: G=255→2001, G=85→2017, G=0→2025, G=11→2024', await G(() => [T.forYearOfG(255), T.forYearOfG(85), T.forYearOfG(0), T.forYearOfG(11)].join() === '2001,2017,2025,2024'));
  await G(() => { document.querySelector('#forY0').value = '2010'; document.querySelector('#forY0').dispatchEvent(new Event('change')); }); await page.waitForTimeout(1500);
  const p2 = await px();
  ok('F3', 'Filtro 2010–2025: desaparecen los píxeles de 2001 y quedan los de 2017; la leyenda muestra 16 años', p2 && p2.left[3] === 0 && p2.right[3] > 0 && await G(() => document.querySelectorAll('#forLeg .tvForBar i').length === 16), JSON.stringify(p2));
  await G(() => { document.querySelector('#forY0').value = '2001'; document.querySelector('#forY0').dispatchEvent(new Event('change')); });
  const le = await G(() => { T.lyrRender(true); const k = T.TV.lyrE.findIndex(e => e.id === 'for'); const e = T.TV.lyrE[k]; if (!e) return null; e.setOp(0.5); return { k, g: e.g, name: e.name, op: T.FOR.lyr.options.opacity, row: !!document.querySelector(`#lyrList [data-k="${k}"] [data-lo]`) }; });
  ok('F4', 'Capas activas lista la pérdida de bosque en «Capas forestales» con opacidad, leyenda y fuente', le && le.g === 'Capas forestales' && le.op === 0.5 && le.row, JSON.stringify(le));
  ok('F5', 'Nombre del archivo de Hansen para el Biobío = 30S_080W; para Santiago = 30S_080W; para 5°N 75°W = 10N_080W', await G(() => [T.forTileName(-72.6, -37.4).n, T.forTileName(-70.6, -33.4).n, T.forTileName(-75, 5).n].join() === '30S_080W,30S_080W,10N_080W'));

  // ---------- Pérdida de bosque: hectáreas por año (lectura del GeoTIFF original por rangos) ----------
  ok('F6', 'Sin área de interés: aviso claro y sin cálculo', await G(async () => { T.SAT.aoi = null; T.DW.aoi = null; const r = await T.forStats(); return r === null && /Defina primero un área de interés/.test(document.querySelector('#forMsg').textContent); }));
  await G(g => T.setAOI({ src: 'Polígono de prueba', geom: g }), ref.poly);
  const t0 = Date.now();
  const st = await G(async () => { const r = await T.forStats(); return r && { aoi: r.aoiHa, by: r.byY, partial: r.partial, kpi: document.querySelector('#forOut .tvKpis').textContent, chart: !!document.querySelector('#forChart') && !!T.FOR.chart }; });
  const dt = Date.now() - t0;
  const err = st ? st.by.map((v, i) => Math.abs(v - ref.by[i]) / Math.max(1, ref.by[i])) : [1];
  const totApp = st ? st.by.reduce((a, b) => a + b, 0) : 0, totRef = ref.by.reduce((a, b) => a + b, 0);
  ok('F7', 'Hectáreas por año en el área = cálculo independiente con rasterio sobre el mismo GeoTIFF (error total < 1 %, por año < 3 %)', st && !st.partial && Math.abs(st.aoi - ref.aoi) / ref.aoi < 0.01 && Math.abs(totApp - totRef) / totRef < 0.01 && Math.max(...err) < 0.03,
    `área app ${st && st.aoi.toFixed(1)} ha vs ref ${ref.aoi.toFixed(1)} · pérdida app ${totApp.toFixed(1)} vs ref ${totRef.toFixed(1)} · error máx. por año ${(Math.max(...err) * 100).toFixed(2)} % · ${net.tif} lecturas, ${(net.tifBytes / 1e6).toFixed(2)} MB de 34 MB · ${dt} ms`);
  ok('F8', 'Resultado con indicadores (pérdida total, % del área, año con más pérdida) y gráfico por año', st && /perdidas 2001–2025/.test(st.kpi) && /año con más pérdida/.test(st.kpi) && st.chart, st && st.kpi);
  const pc = await dl(() => document.querySelector('#forCsv').click());
  const csv = fs.readFileSync(pc, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  ok('F9', 'CSV por año: 25 filas (2001–2025) con hectáreas y % del área', csv.length === 26 && /^anio;perdida_ha;pct_area/.test(csv[0]) && csv[1].startsWith('2001;'), path.basename(pc) + ' · ' + csv.slice(0, 3).join(' | '));
  const big = await G(async () => { T.setAOI({ src: 'Grande', geom: { type: 'Polygon', coordinates: [[[-74, -39], [-71, -39], [-71, -36], [-74, -36], [-74, -39]]] } }); const r = await T.forStats(); return { r, m: document.querySelector('#forMsg').textContent }; });
  ok('F10', 'Área demasiado extensa (3°×3°): aviso con el límite y sin descargar', big.r === null && /demasiado extensa/.test(big.m), big.m);

  // ---------- Altura de dosel (Earth Engine simulado) ----------
  const c0 = await G(async () => { T.DW.st = 'off'; const c = document.querySelector('#chmOn'); c.checked = true; c.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 300)); return { on: T.CHM.on, chk: c.checked, m: document.querySelector('#chmMsg').textContent }; });
  ok('C1', 'Sin Earth Engine conectado: la altura de dosel no se activa y explica qué falta', !c0.on && !c0.chk && /requiere conectar Google Earth Engine/.test(c0.m), JSON.stringify(c0));
  await G(g => {
    const log = []; let P; const method = name => new Proxy(function () { }, { apply(_, __, args) { log.push([name, args]); return P; }, get(_, p) { return P[p]; } });
    P = new Proxy(function () { }, { get(_, p) { if (p === 'then' || typeof p === 'symbol') return undefined; return method(p); }, apply(_, __, args) { log.push(['()', args]); return P; } });
    window.ee = P; window.__eeLog = log;
    T.DW.st = 'on';
    T.DW.mock = async tag => { window.__tags = (window.__tags || []).concat(tag);
      if (tag === 'map') return { urlFormat: 'https://earthengine.googleapis.com/v1/projects/prueba/maps/chm/tiles/{z}/{x}/{y}' };
      if (tag === 'chm') return { st: { h_mean: 14.2, h_p50: 15.1, h_p90: 24.6, h_p95: 27.3 }, cl: { groups: [{ g: 0, sum: 120.5 }, { g: 1, sum: 40 }, { g: 2, sum: 60 }, { g: 3, sum: 80 }, { g: 4, sum: 150 }, { g: 5, sum: 210 }, { g: 6, sum: 12 }] } };
      throw new Error('mock sin etiqueta ' + tag); };
    T.setAOI({ src: 'Polígono de prueba', geom: g });
  }, ref.poly);
  const c2 = await G(async () => { const c = document.querySelector('#chmOn'); c.checked = true; c.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 400)); T.lyrRender(true);
    return { on: T.CHM.on, url: T.CHM.lyr && T.CHM.lyr._url, pane: T.CHM.lyr && T.CHM.lyr.options.pane, asset: window.__eeLog.some(x => x[0] === 'ImageCollection' && x[1][0] === 'projects/sat-io/open-datasets/facebook/meta-canopy-height'), list: T.TV.lyrE.some(e => e.id === 'chm' && e.g === 'Capas forestales') }; });
  ok('C2', 'Con Earth Engine: capa de altura de dosel (colección Meta) en chmPane, URL validada de earthengine.googleapis.com, listada en Capas activas', c2.on && /^https:\/\/earthengine\.googleapis\.com\//.test(c2.url) && c2.pane === 'chmPane' && c2.asset && c2.list, JSON.stringify(c2));
  const c3 = await G(async () => { const r = await T.chmStats(); return r && { mean: r.mean, p90: r.p90, tot: r.tot, k: document.querySelector('#chmOut .tvKpis').textContent, chart: !!T.CHM.chart }; });
  ok('C3', 'Alturas en el área: media 14,2 m, percentil 90 24,6 m, 76 % con más de 5 m, gráfico por clase', c3 && c3.mean === 14.2 && c3.p90 === 24.6 && Math.abs(c3.tot - 672.5) < 1e-6 && /14,2 m/.test(c3.k) && /76 %/.test(c3.k) && c3.chart, JSON.stringify(c3));
  const pch = await dl(() => document.querySelector('#chmCsv').click());
  ok('C4', 'CSV de alturas: 7 clases con superficie y %', fs.readFileSync(pch, 'utf8').trim().split(/\r?\n/).length === 8, path.basename(pch));
  await G(() => { const c = document.querySelector('#chmOn'); c.checked = false; c.dispatchEvent(new Event('change')); T.DW.st = 'off'; T.DW.mock = null; });

  // ---------- Mapa de calor ----------
  await G(() => { document.querySelector('#btnSample').click(); }); await page.waitForTimeout(1500);
  await G(() => { T.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'lyr').click(); const d = document.querySelector('#tvHex'); d.open = true; d.dispatchEvent(new Event('toggle')); });
  await page.waitForTimeout(300);
  const h0 = await G(() => ({ src: [...document.querySelectorAll('#hexSrc option')].map(o => o.value), w: [...document.querySelectorAll('#hexW option')].map(o => o.value) }));
  ok('H1', 'Fuentes disponibles: predios cargados e INFOR 2025; para predios ofrece sumar campos numéricos (superficie_ha)', h0.src.includes('predios') && h0.src.includes('infor') && h0.w.includes('superficie_ha'), JSON.stringify(h0).slice(0, 300));
  const h1 = await G(() => { document.querySelector('#hexSrc').value = 'infor'; document.querySelector('#hexSrc').dispatchEvent(new Event('change')); document.querySelector('#hexKm').value = '10'; const fc = T.hexRun(); const n = T.hexPoints('infor').length; return { n, sum: fc.features.reduce((a, f) => a + f.properties.n, 0), hex: fc.features.length, leg: document.querySelectorAll('#hexLeg div').length, msg: document.querySelector('#hexMsg').textContent }; });
  ok('H2', 'INFOR en hexágonos de 10 km: cada planta cuenta una sola vez (suma = plantas con coordenadas válidas) y leyenda por clases', h1.sum === h1.n && h1.n > 1000 && h1.hex > 50 && h1.leg >= 3, JSON.stringify(h1));
  const h2 = await G(() => { const pts = T.hexPoints('infor'); const fc = T.hexBin(pts, 5, ''); let bad = 0, chk = 0; const polys = fc.features.map(f => [f, turf.bbox(f)]);
    for (let i = 0; i < pts.length; i += 7) { const p = turf.point([pts[i][0], pts[i][1]]); const inside = polys.filter(([f, b]) => pts[i][0] >= b[0] && pts[i][0] <= b[2] && pts[i][1] >= b[1] && pts[i][1] <= b[3] && turf.booleanPointInPolygon(p, f)); chk++; if (inside.length !== 1) bad++; }
    return { chk, bad }; });
  ok('H3', 'Geometría correcta: cada punto revisado cae dentro de exactamente un hexágono (sin huecos ni traslapes)', h2.chk > 100 && h2.bad === 0, JSON.stringify(h2));
  const h3 = await G(() => { document.querySelector('#hexSrc').value = 'predios'; document.querySelector('#hexSrc').dispatchEvent(new Event('change')); document.querySelector('#hexKm').value = '20'; document.querySelector('#hexW').value = 'superficie_ha'; const fc = T.hexRun(); const tot = T.S.area.reduce((a, b) => a + b, 0); return { s: fc.features.reduce((a, f) => a + f.properties.suma, 0), tot, n: fc.features.reduce((a, f) => a + f.properties.n, 0), np: T.S.feats.length }; });
  ok('H4', 'Predios con peso «superficie_ha»: la suma de los hexágonos = superficie total de los predios', Math.abs(h3.s - h3.tot) < 0.05 && h3.n === h3.np, JSON.stringify(h3));
  const h4 = await G(() => { T.lyrRender(true); const e = T.TV.lyrE.find(x => x.id === 'hex'); return e && { g: e.g, name: e.name, vis: e.vis() }; });
  ok('H5', 'El mapa de calor aparece en Capas activas (Resultados) con atributos, leyenda y opacidad', h4 && h4.g === 'Resultados' && /Mapa de calor/.test(h4.name) && h4.vis, JSON.stringify(h4));
  const ph = await dl(() => document.querySelector('#hexGeo').click());
  const hfc = JSON.parse(fs.readFileSync(ph, 'utf8'));
  ok('H6', 'Exporta el mapa de calor en GeoJSON válido', hfc.type === 'FeatureCollection' && hfc.features.length > 0 && hfc.features[0].geometry.type === 'Polygon', path.basename(ph) + ' · ' + hfc.features.length);
  const h5 = await G(() => { document.querySelector('#hexClr').click(); return { n: T.HEX.lyr.getLayers().length, e: T.TV.lyrE.some(x => x.id === 'hex') }; });
  ok('H7', '«Quitar» borra el mapa de calor y su fila en Capas activas', h5.n === 0 && !h5.e, JSON.stringify(h5));

  // ---------- Enlace para compartir ----------
  const s1 = await G(() => { T.map.setView([-37.5, -72.6], 11, { animate: false }); const s = T.shareState(); return s; });
  const q = new URLSearchParams(s1);
  ok('S1', 'El enlace guarda vista, mapa base, módulo, pestaña y capas públicas; no lleva datos de predios', q.get('v') === '1' && q.get('ll') === '-37.50000,-72.60000' && q.get('z') === '11' && q.get('m') === 'gis' && q.get('t') === 'lyr' && q.get('loss') === '2001-2025' && !/predio|Fundo|feats/i.test(s1) && s1.length < 200, s1);
  const s2 = await G(() => { const d = T.shareApply('#v=1&b=evil&z=99&ll=999,999&m=<script>&t=x&loss=1990-3000&ind=2'); return { d, base: document.querySelector('#selBase').value, z: T.map.getZoom() }; });
  ok('S2', 'Valores inválidos o maliciosos en el enlace se descartan sin error', Array.isArray(s2.d) && s2.d.length === 0 && s2.base !== 'evil' && s2.z === 11, JSON.stringify(s2));
  const s3 = await G(async () => { try { await navigator.clipboard.writeText(''); } catch (e) { } document.querySelector('#shareBtn').click(); await new Promise(r => setTimeout(r, 300)); return { box: !document.querySelector('#shareBox').hidden, url: document.querySelector('#shareUrl').value }; });
  ok('S3', '«Compartir vista» muestra el enlace en un recuadro (y lo copia si el navegador lo permite)', s3.box && /^https:\/\/tablero\.test\/index\.html#v=1&/.test(s3.url), s3.url);

  const hard = errs.concat(cons.filter(c => /Content Security|integrity|Refused/i.test(c)));   // los 503 son la red simulada (sin internet), igual que en las suites anteriores
  ok('Z1', 'Sin errores de JavaScript ni violaciones de CSP/SRI durante las pruebas nuevas', hard.length === 0, hard.join(' | ') + ' · red sin respuesta: ' + [...new Set(NET.map(u => u.split('/').slice(0, 5).join('/')))].join(' '));
  await browser.close();

  // ---------- Abrir un enlace compartido (sin #test) ----------
  const L = await open(file, { route, hash: '#v=1&ll=-37.5,-72.6&z=11&b=topo&m=gis&t=lyr&loss=2015-2020&ind=1' });
  await L.page.waitForTimeout(3000);
  const s4 = await L.page.evaluate(() => ({ base: document.querySelector('#selBase').value, mod: document.body.dataset.mod, tab: (document.querySelector('.tabs button.on') || {}).dataset?.tab, forOn: document.querySelector('#forOn').checked, y: [document.querySelector('#forY0').value, document.querySelector('#forY1').value].join('-'), ind: document.querySelector('#indOn') && document.querySelector('#indOn').checked, toast: [...document.querySelectorAll('#toasts .toast')].some(t => /enlace compartido/.test(t.textContent)), hook: !!window.GISB_TEST }));
  ok('S4', 'Al abrir un enlace compartido se restauran mapa base, módulo, pestaña, pérdida de bosque 2015–2020 e INFOR, con aviso; sin gancho de pruebas', s4.base === 'topo' && s4.mod === 'gis' && s4.tab === 'lyr' && s4.forOn && s4.y === '2015-2020' && s4.ind && s4.toast && !s4.hook, JSON.stringify(s4));
  { const h = L.errs.concat(L.cons.filter(c => /Content Security|integrity|Refused/i.test(c))); ok('S5', 'Sin errores de JavaScript ni de CSP/SRI al abrir el enlace compartido', h.length === 0, h.join(' | ')); }
  await L.page.screenshot({ path: path.join(outDir, 'enlace_compartido.png') });
  await L.browser.close();

  fs.writeFileSync(path.join(outDir, 'resultado_e2e66.json'), JSON.stringify(results, null, 1));
  const nOk = results.filter(r => r.estado === 'APROBADA').length; console.log(`\n${nOk}/${results.length} aprobadas`);
  process.exit(nOk === results.length ? 0 : 1);
})();

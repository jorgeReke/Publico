// Casos de prueba de la pestaña Dynamic World (v6.2) en Chrome sin cabeza.
// Librerías servidas desde los paquetes npm (verifica SRI). Earth Engine SIMULADO (no hay credenciales en esta
// prueba): un Proxy recorre todas las expresiones (incluidas las funciones dentro de .map) y un «mock» devuelve
// resultados de forma conocida por etiqueta. Esto prueba la interfaz, la validación, los cálculos del lado del
// navegador, las exportaciones y la integración; NO prueba los cálculos dentro de Earth Engine.
// Uso: node e2e62.js <archivo.html> <carpeta_salida>
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const [file, outDir] = process.argv.slice(2);
const SRI = '/tmp/sri/';
const LIBS = {
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js': 'leaflet-1.9.4/package/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css': 'leaflet-1.9.4/package/dist/leaflet.css',
  'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js': 'jszip-3.10.1/package/dist/jszip.min.js',
  'https://unpkg.com/shpjs@4.0.4/dist/shp.min.js': 'shpjs-4.0.4/package/dist/shp.min.js',
  'https://unpkg.com/proj4@2.11.0/dist/proj4.js': 'proj4-2.11.0/package/dist/proj4.js',
  'https://unpkg.com/@turf/turf@7.1.0/turf.min.js': 'turf-turf-7.1.0/package/turf.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js': 'chart.js-4.4.1/package/dist/chart.umd.js',
  'https://cdn.jsdelivr.net/npm/@google/earthengine@1.7.56/build/ee_api_js.js': 'ee_api_js.js',
};
const results = [];
const ok = (name, cond, detail = '') => { results.push({ caso: name, ok: !!cond, detalle: String(detail).slice(0, 300) }); console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (detail ? ' · ' + String(detail).slice(0, 160) : '')); };

// Mock de Earth Engine (se ejecuta dentro de la página)
const MOCK = () => {
  const log = [], errs = [];
  let P;
  const method = name => new Proxy(function () { }, {
    apply(_, __, args) { log.push([name, args]); if ((name === 'map' || name === 'iterate') && typeof args[0] === 'function') { try { args[0](P, P); } catch (e) { errs.push(name + ': ' + e.message); } } return P; },
    get(_, p) { return P[p]; },
  });
  P = new Proxy(function () { }, { get(_, p) { if (p === 'then' || typeof p === 'symbol') return undefined; return method(p); }, apply(_, __, args) { log.push(['()', args]); return P; } });
  window.ee = P; window.__eeLog = log; window.__eeErrs = errs; window.__mockDelay = 0;
  const T = window.T, A = () => T.DW.aoi, lastDates = () => { for (let i = log.length - 1; i >= 0; i--) if (log[i][0] === 'filterDate') return log[i][1]; return []; };
  const G = o => ({ groups: Object.entries(o).map(([g, sum]) => ({ g: +g, sum })) });
  const box = (cx, cy, w, h) => ({ type: 'Polygon', coordinates: [[[cx - w, cy - h], [cx + w, cy - h], [cx + w, cy + h], [cx - w, cy + h], [cx - w, cy - h]]] });
  const fx = {
    diag: () => 12,
    meta: () => ({ A: { n: 31, t0: Date.UTC(2024, 11, 14), t1: Date.UTC(2025, 2, 10) }, B: { n: 27, t0: Date.UTC(2026, 8, 16), t1: Date.UTC(2026, 11, 9) } }),
    cls: () => { const d = lastDates()[0] || ''; return d < '2026' ? G({ 0: 2, 1: 180, 2: 40, 4: 20, 5: 30, 6: 3, 7: 5 }) : G({ 0: 2, 1: 150, 2: 45, 4: 28, 5: 32, 6: 5, 7: 18 }); },
    conf: () => ({ grp: G({ 0: 1, 1: 9, 2: 40, 3: 120, 4: 110 }), m: 0.66 }),
    pix: () => ({ n: 22, v: { water: 0.01, trees: 0.71, grass: 0.08, flooded_vegetation: 0.01, crops: 0.03, shrub_and_scrub: 0.1, built: 0.01, bare: 0.04, snow_and_ice: 0.01, label: 1 } }),
    pred: () => ({ type: 'FeatureCollection', features: log.filter(x => x[0] === 'Feature' && x[1][1] && x[1][1].i != null).slice(-50).map(x => ({ properties: { i: x[1][1].i, water: 0.1, trees: 30 + x[1][1].i % 7, grass: 4, flooded_vegetation: 0, crops: 2, shrub_and_scrub: 3, built: 0.2, bare: 1.5, snow_and_ice: 0 } })) }),
    chg: () => ({ loss: 32.5, gain: 4.2, crop: 8.1, built: 1.9, bare: 14.4, rec: 2.6 }),
    chgv: () => { const c = A().c; return { type: 'FeatureCollection', features: [
      { type: 'Feature', geometry: box(c[0], c[1], 0.003, 0.002), properties: { code: 1, count: 300 } },
      { type: 'Feature', geometry: box(c[0] + 0.008, c[1], 0.002, 0.002), properties: { code: 2, count: 120 } },
      { type: 'Feature', geometry: box(c[0], c[1] + 0.008, 0.004, 0.00007), properties: { code: 5, count: 30 } },   // tira de ~700 m × 15 m: posible camino
      { type: 'Feature', geometry: box(c[0] - 0.008, c[1], 0.002, 0.0015), properties: { code: 5, count: 90 } }] }; },
    mmeta: () => Array.from({ length: 25 }, (_, m) => ({ m, s2: m % 5 === 4 ? 0 : 4, dw: 6 })),
    harv: () => ({ code: G({ 1: 6.5, 2: 18.2, 3: 4.1 }), inten: G({ 1: 7, 2: 12, 3: 9.8 }), month: G({ 10: 14, 11: 9, 13: 5.8 }), drop: 0.38, forest: G({ 0: 60, 1: 190 }) }),
    harvv: () => { const c = A().c; return { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: box(c[0] + 0.004, c[1] - 0.006, 0.003, 0.002), properties: { code: 2, mode: 10, count: 200 } }, { type: 'Feature', geometry: box(c[0] - 0.004, c[1] - 0.006, 0.002, 0.002), properties: { code: 3, mode: 11, count: 80 } }] }; },
    bio: () => ({ cls: G({ 0: 10, 1: 25, 2: 60, 3: 70, 4: 25 }), m: { a: 0.63, b: 0.55 } }),
    stress: () => G({ 0: 210, 1: 30, 2: 12, 3: 4 }),
    ser: () => Array.from({ length: 25 }, (_, m) => m % 6 === 5 ? { m, n: 0 } : ({ m, n: 5, r: G({ 1: 170 - m, 4: 20 + m / 2, 0: 2, 5: 30, 7: 5 + m / 3 }) })),
    map: () => ({ urlFormat: 'https://earthengine.googleapis.com/v1/projects/prueba/maps/m' + (log.length % 97) + '/tiles/{z}/{x}/{y}' }),
    thumb: () => 'https://earthengine.googleapis.com/v1/projects/prueba/thumbnails/t1:getPixels',
    dl: () => 'https://earthengine.googleapis.com/v1/projects/prueba/thumbnails/d1:getPixels',
    auth: () => true,
  };
  T.DW.mock = async (tag, obj) => { window.__tags = (window.__tags || []).concat(tag); if (window.__mockDelay) await new Promise(r => setTimeout(r, window.__mockDelay)); if (!fx[tag]) throw new Error('mock sin etiqueta ' + tag); return fx[tag](); };
};

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-certificate-errors'] });
  const ctx = await browser.newContext({ acceptDownloads: true, ignoreHTTPSErrors: true, viewport: { width: 1440, height: 920 } });
  const page = await ctx.newPage();
  const errs = [], cons = [], netEE = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' || /integrity|Content Security|Refused/i.test(m.text())) cons.push(m.type() + ': ' + m.text().slice(0, 200)); });
  const HOOK = "window.T = { S, DW, SAT, DRAW, map, $, $$, store, addDrawItem, setAOI, dwParts, dwGeoFromJSON, DWV, dwPeriods, dwJSON, dwCSV };\n";
  const html = fs.readFileSync(file, 'utf8').replace("// Gancho solo para pruebas automatizadas", () => HOOK + "// Gancho solo para pruebas automatizadas");
  const tile = fs.readFileSync(SRI + 'tile.png');
  await ctx.route('**/*', async route => {
    const u = route.request().url();
    if (u.startsWith('https://tablero.test/')) return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    if (LIBS[u]) return route.fulfill({ status: 200, contentType: u.endsWith('.css') ? 'text/css' : 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(SRI + LIBS[u]) });
    if (u.startsWith('https://earthengine.googleapis.com/')) { netEE.push(u); return route.fulfill({ status: 200, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' }, body: tile }); }
    if (u.startsWith('https://accounts.google.com/gsi/client')) return route.fulfill({ status: 200, contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'window.google={accounts:{oauth2:{hasGrantedAllScopes:function(r,sc){return (r.scope||"").indexOf(sc)>=0},initTokenClient:function(o){return{requestAccessToken:function(){var m=window.__gisMode||"deny";setTimeout(function(){if(m==="closed")o.error_callback({type:"popup_closed",message:"Popup window closed"});else if(m==="ok")o.callback({access_token:"tok",token_type:"Bearer",expires_in:3599,scope:"https://www.googleapis.com/auth/earthengine.readonly"});else o.callback({error:"access_denied",error_description:"prueba sin cuenta"})},50)}}}}}};' });
    return route.fulfill({ status: 204, body: '' });
  });
  const shot = n => page.screenshot({ path: path.join(outDir, n + '.png') });
  const toasts = () => page.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).join(' | '));
  const click = sel => page.evaluate(s => { const e = document.querySelector(s); const m = e.closest('#side > .mod'); if (m && !m.classList.contains('on')) (window.GISB_TEST || T).showMod(m.id.slice(2), true); const p = e.closest('.panel'); if (p && !p.classList.contains('on')) { const b = [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === p.id.slice(2)); if (b) b.click(); } let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } e.click(); }, sel);   // v6.5: el usuario abre la sección plegable antes de pulsar
  const idle = () => page.waitForFunction(() => document.querySelector('#dwProg').hidden, null, { timeout: 60000 });
  const txt = sel => page.evaluate(s => (document.querySelector(s) || {}).textContent || '', sel);
  const dl = async (sel) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), click(sel)]); const p = path.join(outDir, d.suggestedFilename()); await d.saveAs(p); return p; };

  await page.goto('https://tablero.test/index.html#test');
  await page.waitForFunction(() => !!window.T, null, { timeout: 30000 });
  // --- Regresión e integración visual ---
  ok('R1 nombre «TerraVista» con logo, favicon, bajada «Inteligencia Territorial», versión 6.6 y «Prop. Jorge Requena R.» visibles', await page.evaluate(() => /^TerraVista/.test(document.querySelector('.brand h1').textContent) && document.title.startsWith('TerraVista') && document.querySelector('.brand .ver').textContent.includes('v6.6') && !!document.querySelector('header svg.brandlogo') && !!document.querySelector('link[rel=icon]') && /Inteligencia Territorial/.test(document.querySelector('.brand .tagline').textContent) && document.querySelector('.brand .owner').textContent === 'Prop. Jorge Requena R.'));
  const tabs = await page.evaluate(() => [...document.querySelectorAll('.tabs button')].map(b => b.dataset.tab));
  ok('R2 las 7 pestañas anteriores siguen y se agrega Dynamic World', ['resumen', 'filtros', 'tabla', 'dist', 'dibujo', 'capas', 'sat', 'dw'].every(t => tabs.includes(t)), tabs.join(','));
  await page.evaluate(() => document.querySelector('#btnSample').click()); await page.waitForTimeout(1500);
  const nfe = await page.evaluate(() => T.S.feats.length); ok('R3 datos de ejemplo cargados (predios)', nfe > 0, nfe + ' predios');
  for (const t of tabs) { await page.evaluate(k => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === k).click(), t); }
  ok('R4 cada pestaña abre su panel («Buscar capas» abre Capas activas desde v6.5)', await page.evaluate(() => [...document.querySelectorAll('.tabs button')].every(b => { b.click(); return document.querySelector('#p-' + (b.dataset.tab === 'capas' ? 'lyr' : b.dataset.tab)).classList.contains('on'); })));
  ok('R5 la pestaña Imágenes conserva el asistente v6.1', await page.evaluate(() => !!document.querySelector('#wiz .wq[data-q=hoy]') && !!document.querySelector('#expert')));
  await page.evaluate(() => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'dw').click());
  await shot('01_pestana_sin_conexion');

  // --- Honestidad sin conexión ---
  await page.evaluate(() => { document.querySelector('input[name=dwSrc][value=view]').checked = true; });
  await click('#dwStats'); await page.waitForTimeout(300);
  ok('H1 sin conexión no calcula: avisa y no muestra valores', /Conecte primero/.test(await toasts()) && (await txt('#dwStatsOut')) === '', await toasts());
  ok('H2 panel ejecutivo sin conexión = 7 «sin datos»', await page.evaluate(() => document.querySelectorAll('#dwExec .nd').length === 7));

  // --- Seguridad: validaciones ---
  const sec = await page.evaluate(() => {
    const r = {}, V = T.DWV, G = T.dwGeoFromJSON, thr = o => { try { G(o); return 'aceptado'; } catch (e) { return 'rechazado: ' + e.message; } };
    r.proj = [V.project('mi-proyecto-ee'), !V.project('X'), !V.project('a b'), !V.project('proyecto;drop')];
    r.client = [V.client('123456789012-abcdefghij0123456789abcdefghijkl.apps.googleusercontent.com'), !V.client('123-abc.evil.com'), !V.client('<script>')];
    r.url = [V.url('https://earthengine.googleapis.com/v1/projects/p/maps/x/tiles/{z}/{x}/{y}'), !V.url('https://evil.example/tiles/{z}/{x}/{y}'), !V.url('javascript:alert(1)'), !V.url('http://earthengine.googleapis.com/x'), !V.url('https://user:pw@earthengine.googleapis.com/x'), !V.url('https://earthengine.googleapis.com.evil.io/x')];
    r.date = [V.date('2024-01-15'), !V.date('2014-01-01'), !V.date('2999-01-01'), !V.date('2024-02-30'), !V.date('15-01-2024')];
    r.num = [V.num('0,35', 0, 1, 0.5) === 0.35, V.num('9', 0, 1, 0.5) === 1, V.num('abc', 0, 1, 0.5) === 0.5];
    r.geo = [thr({ type: 'Polygon', coordinates: [[[-72, -37], [-71.9, -37], [-71.9, -36.9], [-72, -37]]] }),
      thr({ type: 'Polygon', coordinates: [[[-72, -37], [-71.9, -37], [-71.9, -36.9], [-72, -36.95]]] }),
      thr({ type: 'Polygon', coordinates: [[[-200, -37], [-71.9, -37], [-71.9, -36.9], [-200, -37]]] }),
      thr({ type: 'Point', coordinates: [-72, -37] }), thr({ type: 'Polygon', coordinates: [[['a', 1], [2, 2], [3, 3], ['a', 1]]] }), thr([1, 2, 3]),
      thr({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[-72, -37, 100], [-71.9, -37, 100], [-71.9, -36.9, 100], [-72, -37, 100]]] } }] })];
    return r;
  });
  ok('S1 ID de proyecto validado', sec.proj.every(Boolean), JSON.stringify(sec.proj));
  ok('S2 OAuth Client ID validado', sec.client.every(Boolean), JSON.stringify(sec.client));
  ok('S3 URL: solo https://earthengine.googleapis.com', sec.url.every(Boolean), JSON.stringify(sec.url));
  ok('S4 fechas: rango 2015-06-27…hoy y calendario real', sec.date.every(Boolean), JSON.stringify(sec.date));
  ok('S5 parámetros numéricos acotados (coma decimal aceptada)', sec.num.every(Boolean), JSON.stringify(sec.num));
  ok('S6 GeoJSON: válido aceptado; anillo abierto, fuera de rango, punto, texto y no-objeto rechazados; Z descartada',
    sec.geo[0] === 'aceptado' && sec.geo.slice(1, 6).every(x => x.startsWith('rechazado')) && sec.geo[6] === 'aceptado', sec.geo.join(' / '));
  await page.fill('#dwProj', 'X'); await click('#dwConn'); await page.waitForTimeout(200);
  ok('S7 conectar con proyecto inválido = error, no intenta', /no válido/.test(await txt('#dwConnSt')), await txt('#dwConnSt'));
  await page.fill('#dwProj', 'gis-biomasa-prueba'); await page.fill('#dwClient', 'http://evil'); await click('#dwConn'); await page.waitForTimeout(200);
  ok('S8 conectar con Client ID inválido = error', /Client ID no válido/.test(await txt('#dwConnSt')));
  ok('S9 CSP permite accounts.google.com (Google Identity) y nada más nuevo', await page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]').content.includes('https://accounts.google.com;')));

  // --- Conexión (simulada) ---
  await page.evaluate(MOCK);
  await page.fill('#dwClient', '123456789012-abcdefghij0123456789abcdefghijkl.apps.googleusercontent.com');
  await click('#dwConn'); await page.waitForFunction(() => /Conectado|No se pudo/.test(document.querySelector('#dwConnSt').textContent), null, { timeout: 10000 });
  ok('C1 conexión: estado «Conectado» con prueba de catálogo', /Conectado a Earth Engine/.test(await txt('#dwConnSt')), await txt('#dwConnSt'));
  ok('C2 proyecto y Client ID guardados en el navegador (sin tokens)', await page.evaluate(() => { const c = T.store.get('dw_cfg', null); return c && c.project === 'gis-biomasa-prueba' && Object.keys(c).length === 2; }));

  // --- 1. Área de interés: predios seleccionados ---
  await page.evaluate(() => { [0, 1, 2].forEach(i => T.S.sel.add(i)); const r = document.querySelector('input[name=dwSrc][value=sel]'); r.checked = true; r.dispatchEvent(new Event('change')); document.querySelector('#dwAoiSet').click(); });
  await page.waitForTimeout(300);
  const aoi = await txt('#dwAoiInfo');
  ok('A1 área con 3 predios: superficie, bounding box, coordenadas y períodos', /3 predios/.test(aoi) && /Superficie total/.test(aoi) && /Bounding box/.test(aoi) && /Coordenadas/.test(aoi) && /Período final/.test(aoi), aoi.slice(0, 200));
  // --- 4. Estadísticas ---
  await click('#dwStats'); await idle();
  const st = await txt('#dwStatsOut');
  ok('E1 superficies: árboles, cultivos, matorral, suelo, construida, agua (ha y %)', ['Superficie árboles', 'Superficie cultivos', 'Superficie matorral', 'Superficie suelo desnudo', 'Superficie construida', 'Superficie agua'].every(s => st.includes(s)) && st.includes('150'), st.slice(0, 220));
  ok('E2 gráficos de torta y barras dibujados', await page.evaluate(() => !document.querySelector('#dwChPie').hidden && !document.querySelector('#dwChBar').hidden));
  ok('E3 leyenda dinámica muestra ha y % por clase', /150 ha/.test(await txt('#dwLegend')), (await txt('#dwLegend')).slice(0, 120));
  ok('A2 «Fecha de análisis» con fechas reales de las imágenes', /27 imágenes en el período final \(2026-09-16 a 2026-12-09\)/.test(await txt('#dwAoiInfo')));
  await click('#dwPred'); await idle();
  ok('E4 tabla por predio (una fila por predio)', await page.evaluate(() => document.querySelectorAll('#dwPredOut tbody tr').length === 3));
  await click('#dwStats'); await idle();
  ok('P1 caché local: segunda consulta sale de caché', /desde caché local/.test(await txt('#dwStatsOut')) && await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('tp4_dwc_'))));
  await page.evaluate(() => document.querySelector('#dwStatsOut').scrollIntoView()); await shot('02_estadisticas');
  // --- 2 y 3. Capa, clases, probabilidad ---
  await click('#dwShow'); await idle(); await page.waitForTimeout(800);
  ok('L1 capa Dynamic World en el mapa con teselas de Earth Engine', await page.evaluate(() => !!T.DW.lyr && T.DW.lyr._url.startsWith('https://earthengine.googleapis.com/')) && netEE.length > 0, netEE.length + ' teselas pedidas');
  const nLog = await page.evaluate(() => window.__eeLog.length);
  await page.evaluate(() => { const c = document.querySelector('#dwLegend [data-dwc="1"]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); await idle();
  ok('L2 desactivar una clase rehace la capa con máscara (remap)', await page.evaluate(n => window.__eeLog.slice(n).some(x => x[0] === 'remap'), nLog) && /off/.test(await page.evaluate(() => document.querySelector('#dwLegend label').parentElement.children[1].className)));
  await click('#dwAllOn'); await idle();
  for (const m of ['shade', 'conf', 'prob']) { await page.selectOption('#dwLMode', m); await click('#dwShow'); await idle(); }
  ok('L3 cuatro representaciones (clase, sombreada, confianza, probabilidad de clase)', /Probabilidad de Árboles/.test(await txt('#dwLayerInfo')), await txt('#dwLayerInfo'));
  await page.selectOption('#dwLMode', 'cls');
  await click('#dwPick'); const mb = await page.locator('#map').boundingBox(); await page.mouse.click(mb.x + mb.width * 0.6, mb.y + mb.height * 0.5); await idle(); await page.waitForTimeout(200);
  const px = await txt('#dwPixOut');
  ok('Q1 consulta de píxel: clase dominante, probabilidad y confianza', /Clase dominante/.test(px) && /71 %/.test(px) && /Alta/.test(px), px.slice(0, 160));
  await click('#dwConf'); await idle();
  const cf = await txt('#dwConfOut');
  ok('Q2 confianza del área en 5 niveles (Muy baja…Muy alta)', ['Muy baja', 'Baja', 'Media', 'Alta', 'Muy alta'].every(s => cf.includes(s)) && /66,0 %/.test(cf), cf.slice(0, 160));
  // --- 5. Evolución ---
  await click('#dwCmp'); await idle();
  const cmp = await txt('#dwCmpOut');
  ok('T1 comparación estadística inicial vs final con Δ', /Δ ha/.test(cmp) && /-30/.test(cmp) && !(await page.evaluate(() => document.querySelector('#dwChCmp').hidden)), cmp.slice(0, 160));
  await click('#dwBlink'); await idle(); await page.waitForTimeout(1700);
  ok('T2 comparación visual: alterna ambos períodos', await page.evaluate(() => !!T.DW.blink && !!T.DW.lyrB));
  await click('#dwBlink');
  ok('T3 detener alternancia', await page.evaluate(() => !T.DW.blink));
  // --- 6. Cambios ---
  await click('#dwChg'); await idle();
  const ch = await txt('#dwChgOut');
  ok('X1 cambios: 7 categorías con ha y %', ['Pérdida de cobertura arbórea', 'Ganancia de cobertura arbórea', 'Expansión agrícola', 'Nuevas superficies construidas', 'Suelo expuesto', 'Áreas recuperadas', 'Posibles caminos nuevos'].every(s => ch.includes(s)) && ch.includes('32,5'), ch.slice(0, 200));
  ok('X2 polígonos de cambio en el mapa', await page.evaluate(() => T.DW.vecLyr.getLayers().length > 0));
  ok('X3 franja angosta detectada como posible camino', await page.evaluate(() => T.DW.res.chg.feats.filter(f => f.properties.camino).length === 1 && T.DW.res.chg.ha.road > 0));
  ok('X4 rótulo «Estimación sin calibrar» en cambios', /Estimación sin calibrar/.test(ch));
  await page.evaluate(() => document.querySelector('#dwChgOut').scrollIntoView()); await shot('03_cambios');
  // --- 7. Cosecha ---
  await click('#dwHarv'); await idle();
  const hv = await txt('#dwHarvOut');
  ok('K1 cosecha probable, confirmada y recuperación con ha', /Cosecha probable/.test(hv) && /Cosecha confirmada/.test(hv) && /Recuperación postcosecha/.test(hv) && /18,2/.test(hv), hv.slice(0, 200));
  ok('K2 fecha estimada (mes) e intensidad', /Fecha estimada/.test(hv) && /Fuerte/.test(hv) && /Caída media de NDVI/.test(hv), (hv.match(/Fecha estimada[^.]*/) || [''])[0]);
  ok('K3 cosecha rotulada sin calibrar', /Estimación sin calibrar/.test(hv));
  ok('K4 usa DW + NDVI/EVI/GCI/MSAVI (expresiones construidas)', await page.evaluate(() => { const L = window.__eeLog; const s = JSON.stringify(L.filter(x => x[0] === 'rename').map(x => x[1][0])); return ['NDVI', 'EVI', 'GCI', 'MSAVI', 'NDMI', 'TREES', 'DROP'].every(b => s.includes(b)) && L.some(x => x[0] === 'qualityMosaic') && L.some(x => x[0] === 'linkCollection'); }));
  // --- 8. Biomasa ---
  await click('#dwBio'); await idle();
  const bi = await txt('#dwBioOut');
  ok('B1 estado de biomasa en 5 niveles + tendencia + variación', ['Muy baja', 'Baja', 'Media', 'Alta', 'Muy alta'].every(s => bi.includes(s)) && /Disminuye/.test(bi) && /-0,08/.test(bi), bi.slice(0, 200));
  ok('B2 alertas generadas desde los datos', /bajó 0,08 puntos/.test(bi) && /cosecha probable o confirmada/.test(bi));
  ok('B3 biomasa rotulada sin calibrar y «no son toneladas»', /Estimación sin calibrar/.test(bi) && /no estima toneladas/.test(bi));
  // --- 9. Estrés ---
  await click('#dwStress'); await idle();
  const ss = await txt('#dwStressOut');
  ok('W1 estrés leve, moderado y severo con superficies', /Estrés leve/.test(ss) && /Estrés moderado/.test(ss) && /Estrés severo/.test(ss) && /46/.test(ss), ss.slice(0, 200));
  await page.evaluate(() => { document.querySelector('#dwTM').value = '0.5'; }); await click('#dwStress'); await page.waitForTimeout(300);
  ok('W2 umbrales incoherentes rechazados', /leve > moderado > severo/.test(await toasts()));
  await page.evaluate(() => { document.querySelector('#dwTM').value = '0.1'; });
  // --- 10. Series ---
  await click('#dwSer'); await idle();
  ok('Z1 series mensuales de árboles, cultivos, agua, matorral, suelo', await page.evaluate(() => { const c = T.DW.charts.dwChSer; return c && c.data.datasets.map(d => d.label).join(',') === 'Árboles,Cultivos,Agua,Matorral,Suelo desnudo' && c.data.labels.length === 25; }));
  ok('Z2 meses sin imágenes quedan como huecos (no se inventan)', await page.evaluate(() => T.DW.charts.dwChSer.data.datasets[0].data[5] === null) && /meses sin imágenes/.test(await txt('#dwSerOut')));
  const sp = await dl('[data-dwx=serpng]'), sc = await dl('[data-dwx=sercsv]'), sj = await dl('[data-dwx=serjson]');
  ok('Z3 exportación de series PNG, CSV y JSON', fs.readFileSync(sp).slice(1, 4).toString() === 'PNG' && fs.readFileSync(sc, 'utf8').includes('Árboles_ha') && JSON.parse(fs.readFileSync(sj, 'utf8')).rows.length === 25);
  // --- 11. Panel ejecutivo ---
  await click('#dwExecRun'); await page.waitForTimeout(500); await idle(); await page.waitForTimeout(500);
  const ex = await txt('#dwExec');
  ok('D1 panel: 7 indicadores con valor', await page.evaluate(() => document.querySelectorAll('#dwExec .nd').length === 0) && ['Cobertura forestal actual', 'Variación anual', 'Hectáreas cosechadas', 'Hectáreas recuperadas', 'Hectáreas plantadas', 'Riesgo de pérdida de cobertura', 'Estado de biomasa'].every(s => ex.includes(s)), ex.slice(0, 250));
  ok('D2 «plantadas» aclara que DW no distingue plantación de regeneración', /no las distingue/.test(ex));
  await page.evaluate(() => document.querySelector('#dwExec').scrollIntoView()); await shot('04_panel_ejecutivo'); await page.evaluate(() => document.querySelector('#dwHarvOut').scrollIntoView()); await shot('04b_cosecha_biomasa');
  // --- 12. Exportaciones ---
  const fc = await dl('[data-dwx=csv]'), fj = await dl('[data-dwx=json]'), fg = await dl('[data-dwx=geojson]');
  const J = JSON.parse(fs.readFileSync(fj, 'utf8')), GJ = JSON.parse(fs.readFileSync(fg, 'utf8'));
  ok('X5 CSV con secciones y aviso «sin calibrar»', /Cosecha;Cosecha confirmada/.test(fs.readFileSync(fc, 'utf8')) && /sin calibrar/.test(fs.readFileSync(fc, 'utf8')));
  ok('X6 JSON con área, meta, resultados y aviso', J.area && J.meta && J.cosecha && J.estado_biomasa.alertas.length && /sin calibrar/.test(J.aviso) && /Jorge Requena/.test(J.generador));
  ok('X7 GeoJSON: área + polígonos de cambio y cosecha', GJ.features[0].properties.capa === 'area_de_interes' && GJ.features.some(f => f.properties.capa === 'cambio') && GJ.features.some(f => f.properties.capa === 'cosecha'), GJ.features.length + ' elementos');
  const fp = await dl('[data-dwx=png]');
  ok('X8 PNG del mapa Dynamic World (thumbnail de Earth Engine)', fs.readFileSync(fp).slice(1, 4).toString() === 'PNG', path.basename(fp));
  const [pop] = await Promise.all([page.waitForEvent('popup', { timeout: 10000 }), click('[data-dwx=pdf]')]);
  await pop.waitForLoadState(); const rep = await pop.content();
  ok('X9 PDF: reporte imprimible con Prop. Jorge Requena R. y gráficos', /Prop. Jorge Requena R./.test(rep) && /Panel ejecutivo/.test(rep) && /data:image\/png/.test(rep));
  await pop.pdf({ path: path.join(outDir, 'reporte_dynamic_world.pdf'), format: 'A4' }).catch(() => { }); await pop.close();
  await click('[data-dwx=tif]'); await idle();
  ok('X10 GeoTIFF: enlace de descarga de Earth Engine validado', await page.evaluate(() => /earthengine\.googleapis\.com/.test(document.querySelector('#dwExpOut a').href)));
  // --- AOI: polígono dibujado, área de Imágenes, GeoJSON, integración con Imágenes ---
  const pr = await page.evaluate(() => { const c = T.map.getCenter(); const it = T.addDrawItem('Polygon', [[c.lat, c.lng], [c.lat + 0.01, c.lng], [c.lat + 0.01, c.lng + 0.01], [c.lat, c.lng + 0.01]]); const r = document.querySelector('input[name=dwSrc][value=draw]'); r.checked = true; r.dispatchEvent(new Event('change')); document.querySelector('#dwDraw').value = String(it.id); document.querySelector('#dwAoiSet').click(); return T.DW.aoi && T.DW.aoi.src; });
  ok('A3 área desde polígono dibujado', /Polígono dibujado/.test(pr), pr);
  ok('A4 cambiar el área borra resultados (no quedan valores de otra zona)', await page.evaluate(() => !T.DW.res.statsB && document.querySelector('#dwStatsOut').innerHTML === '' && document.querySelectorAll('#dwExec .nd').length === 7));
  await click('#dwToSat'); await page.waitForTimeout(300);
  ok('I1 «Usar área en Imágenes ↗» define el mismo AOI en la pestaña Imágenes', await page.evaluate(() => T.SAT.aoi && /Desde Dynamic World/.test(T.SAT.aoi.src) && document.querySelector('#p-sat').classList.contains('on')));
  await page.evaluate(() => { [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'dw').click(); const r = document.querySelector('input[name=dwSrc][value=sat]'); r.checked = true; r.dispatchEvent(new Event('change')); document.querySelector('#dwAoiSet').click(); });
  ok('I2 área desde la pestaña Imágenes', /Área de Imágenes/.test(await page.evaluate(() => T.DW.aoi.src)));
  // --- v6.2.3: el área se aplica sola al cambiar la opción o el polígono ---
  const n1 = await page.evaluate(() => { T.map.setView([-37.44, -72.42], 13, { animate: false }); const c = T.map.getCenter(); T.addDrawItem('Polygon', [[c.lat, c.lng], [c.lat + 0.03, c.lng], [c.lat + 0.03, c.lng + 0.03], [c.lat, c.lng + 0.03]]); const r = document.querySelector('input[name=dwSrc][value=view]'); r.checked = true; r.dispatchEvent(new Event('change')); const v = T.DW.aoi.src; const d = document.querySelector('input[name=dwSrc][value=draw]'); d.checked = true; d.dispatchEvent(new Event('change')); return { v, d: T.DW.aoi.src, info: document.querySelector('#dwAoiInfo').textContent }; });
  ok('N1 elegir «Polígono dibujado» aplica el área y actualiza el resumen sin presionar «Definir área»', n1.v === 'Vista actual del mapa' && /Polígono dibujado/.test(n1.d) && /Polígono dibujado/.test(n1.info) && !/Vista actual/.test(n1.info), JSON.stringify(n1).slice(0, 200));
  const n2 = await page.evaluate(() => { const s = document.querySelector('#dwDraw'); const opts = [...s.options].map(o => o.value); const a0 = T.DW.aoi.area; s.value = opts.find(v => v !== s.value); s.dispatchEvent(new Event('change')); return { n: opts.length, a0, a1: T.DW.aoi.area, src: T.DW.aoi.src }; });
  ok('N2 cambiar el polígono en la lista aplica el nuevo polígono (superficie cambia)', n2.n >= 2 && Math.abs(n2.a1 - n2.a0) > 1, JSON.stringify(n2));
  const n3 = await page.evaluate(() => { const before = T.DW.aoi.src; T.S.sel.clear(); const r = document.querySelector('input[name=dwSrc][value=sel]'); r.checked = true; r.dispatchEvent(new Event('change')); const w = document.querySelector('#dwAoiWarn'); return { same: T.DW.aoi.src === before, w: w && !w.hidden ? w.textContent : '' }; });
  ok('N3 opción que no se puede aplicar (sin predios): aviso visible y se mantiene el área en uso', n3.same && /no se aplicó/.test(n3.w) && /sigue siendo/.test(n3.w), n3.w);
  const n4 = await page.evaluate(() => { const d = document.querySelector('input[name=dwSrc][value=draw]'); d.checked = true; d.dispatchEvent(new Event('change')); const w = document.querySelector('#dwAoiWarn'); return { hid: !w || w.hidden, lbl: document.querySelector('#dwToSat').textContent, tt: document.querySelector('#dwToSat').title }; });
  ok('N4 al aplicar un área el aviso desaparece; botón «Usar área en Imágenes ↗» explica que los análisis siguen en Dynamic World', n4.hid && /Usar área en Imágenes/.test(n4.lbl) && /análisis de Dynamic World/.test(n4.tt), JSON.stringify(n4));
  const n5 = await page.evaluate(() => { const s = document.querySelector('#dwDraw'); const it = T.DRAW.items.find(x => String(x.id) === s.value); const r = document.querySelector('input[name=dwSrc][value=sel]'); T.S.sel.add(0); r.checked = true; r.dispatchEvent(new Event('change')); const src = T.DW.aoi.src; T.S.sel.clear(); T.S.sel.add(1); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'sat').click(); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'dw').click(); const w = document.querySelector('#dwAoiWarn'); return { src, w: w && !w.hidden ? w.textContent : '' }; });
  ok('N5 al volver a la pestaña con otra selección de predios: avisa que el área en uso es distinta', /Predio/.test(n5.src) && /Definir área/.test(n5.w), JSON.stringify(n5).slice(0, 250));
  await page.evaluate(() => { const r = document.querySelector('input[name=dwSrc][value=file]'); r.checked = true; r.dispatchEvent(new Event('change')); });
  const gjp = path.join(outDir, 'aoi_prueba.geojson'); fs.writeFileSync(gjp, JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-72.45, -37.45], [-72.40, -37.45], [-72.40, -37.42], [-72.45, -37.42], [-72.45, -37.45]]] } }] }));
  await page.setInputFiles('#dwFile', gjp); await page.waitForTimeout(500);
  ok('A5 área desde archivo GeoJSON validado', /GeoJSON: aoi_prueba.geojson/.test(await page.evaluate(() => T.DW.aoi.src)));
  const bad = path.join(outDir, 'malo.geojson'); fs.writeFileSync(bad, '{"type":"Polygon","coordinates":[[[0,0],[1,1],[2,0]]]}');
  await page.setInputFiles('#dwFile', bad); await page.waitForTimeout(400);
  ok('A6 GeoJSON inválido rechazado con mensaje', /GeoJSON rechazado/.test(await toasts()));
  // --- Fechas inválidas ---
  await page.fill('#dwIni', '2026-11-01'); await page.dispatchEvent('#dwIni', 'change'); await click('#dwStats'); await page.waitForTimeout(300);
  ok('F1 fechas sin espacio para dos ventanas = error y sin cálculo', /al menos 180 días/.test(await toasts()) && (await txt('#dwStatsOut')) === '');
  await page.fill('#dwIni', '2024-12-14'); await page.dispatchEvent('#dwIni', 'change');
  const huge = await page.evaluate(async () => { const before = T.DW.aoi.src; T.map.setView([-37.4, -72.4], 9, { animate: false }); await new Promise(r => setTimeout(r, 300)); const r = document.querySelector('input[name=dwSrc][value=view]'); r.checked = true; document.querySelector('#dwAoiSet').click(); return T.DW.aoi.src === before; });
  ok('A7 área mayor a 20.000 km² rechazada y se conserva la anterior', huge && /supera 20\.000 km²/.test(await toasts()));
  // --- Procesamiento por teselas (área grande) ---
  const big = await page.evaluate(async () => { T.map.setView([-37.4, -72.4], 10, { animate: false }); await new Promise(r => setTimeout(r, 300)); const r = document.querySelector('input[name=dwSrc][value=view]'); r.checked = true; document.querySelector('#dwAoiSet').click(); return { km2: T.DW.aoi.area / 1e6, parts: T.dwParts(T.DW.aoi.geom).length, z: T.map.getZoom(), src: T.DW.aoi.src, sz: T.map.getSize() }; });
  await click('#dwStats'); await idle();
  const bigTrees = await page.evaluate(() => T.DW.res.statsB.ha[1]);
  ok('P2 área grande dividida en teselas y resultados sumados', big.parts > 1 && Math.abs(bigTrees - 150 * big.parts) < 1e-6, `${Math.round(big.km2)} km² → ${big.parts} teselas · árboles ${bigTrees} ${JSON.stringify(big)}`);
  ok('P3 análisis con índices rechaza áreas > 2.000 km² con mensaje', await (async () => { if (big.km2 <= 2000) return true; await click('#dwHarv'); await page.waitForTimeout(300); return /2\.000 km²/.test(await toasts()); })());
  // --- Cancelación ---
  await page.evaluate(() => { T.map.setView([-37.44, -72.42], 13, { animate: false }); document.querySelector('#dwAoiSet').click(); window.__mockDelay = 1500; });
  await click('#dwChg'); await page.waitForTimeout(300); await click('#dwCancel'); await page.waitForTimeout(2500);
  ok('P4 «Cancelar» descarta el cálculo en curso', await page.evaluate(() => !T.DW.res.chg && document.querySelector('#dwChgOut').innerHTML === ''));
  await page.evaluate(() => { window.__mockDelay = 0; });
  await click('#dwFree'); await page.waitForTimeout(200);
  ok('P5 «Liberar caché y capas» vacía caché local y memoria', await page.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('tp4_dwc_')) && T.DW.mem.size === 0 && !T.DW.lyr));
  // --- Ayuda contextual ---
  await page.evaluate(() => document.querySelector('[data-dwhelp=harv]').click()); await page.waitForTimeout(200);
  ok('U1 ayuda contextual por sección', /Detección de cosecha forestal/.test(await txt('#modalBox')));
  await page.evaluate(() => document.querySelector('[data-dwhall]').click()); await page.waitForTimeout(200);
  ok('U2 ayuda completa con «Qué puede y qué no puede hacer»', /Qué puede y qué no puede hacer/.test(await txt('#modalBox')));
  await shot('05_ayuda'); await page.evaluate(() => document.querySelector('[data-dwhclose]').click());
  // --- v6.2.4: botones de limpieza por módulo y pestaña ---
  const twice = async k => { await page.evaluate(k => { const b = document.querySelector(`[data-clean="${k}"]`); b.click(); b.click(); }, k); await page.waitForTimeout(250); };
  const k1 = await page.evaluate(() => ({ tabs: ['resumen', 'filtros', 'tabla', 'dist', 'dibujo', 'capas', 'sat', 'dw'].filter(k => document.querySelector(`#p-${k} [data-clean="${k}"]`)).length, mods: ['dash', 'ops', 'ia', 'users'].filter(k => document.querySelector(`#m-${k} .mhead [data-clean="${k}"]`)).length }));
  ok('L1 botón «🧹 Limpiar» en las 8 pestañas GIS y en los 4 módulos restantes', k1.tabs === 8 && k1.mods === 4, JSON.stringify(k1));
  await page.evaluate(() => { GISB_TEST.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'dw').click(); document.querySelector('[data-clean="dw"]').click(); }); await shot('08_limpieza'); await page.waitForTimeout(3200);
  const k2 = await page.evaluate(() => { const c = T.map.getCenter(); T.addDrawItem('Polygon', [[c.lat, c.lng], [c.lat + 0.01, c.lng], [c.lat + 0.01, c.lng + 0.01], [c.lat, c.lng + 0.01]]); const n0 = T.DRAW.items.length; const b = document.querySelector('[data-clean="dibujo"]'); b.click(); return { n0, n1: T.DRAW.items.length, lbl: b.textContent }; });
  ok('L2 el primer clic solo pide confirmación (no borra nada)', k2.n0 > 0 && k2.n1 === k2.n0 && /Seguro/.test(k2.lbl), JSON.stringify(k2));
  await page.evaluate(() => document.querySelector('[data-clean="dibujo"]').click()); await page.waitForTimeout(200);
  ok('L3 Dibujo: segundo clic borra todos los dibujos y el botón vuelve a su texto', await page.evaluate(() => T.DRAW.items.length === 0 && /Limpiar pestaña/.test(document.querySelector('[data-clean="dibujo"]').textContent)));
  const cfg0 = await page.evaluate(() => localStorage.getItem('tp4_dw_cfg'));
  await page.evaluate(() => { const r = document.querySelector('input[name=dwSrc][value=view]'); r.checked = true; document.querySelector('#dwAoiSet').click(); });
  await twice('dw');
  const k4 = await page.evaluate(() => ({ aoi: T.DW.aoi, res: Object.keys(T.DW.res).length, lyr: !!T.DW.lyr, cfg: localStorage.getItem('tp4_dw_cfg'), proj: document.querySelector('#dwProj').value, view: document.querySelector('input[name=dwSrc][value=view]').checked }));
  ok('L4 Dynamic World: quita área, capa y resultados; conserva proyecto y Client ID', k4.aoi === null && k4.res === 0 && !k4.lyr && k4.cfg === cfg0 && k4.view, JSON.stringify(k4).slice(0, 200));
  await page.evaluate(() => { T.setAOI({ src: 'prueba', geom: { type: 'Polygon', coordinates: [[[-72.45, -37.45], [-72.40, -37.45], [-72.40, -37.42], [-72.45, -37.42], [-72.45, -37.45]]] } }); });
  await twice('sat');
  ok('L5 Imágenes: quita el AOI, escenas y resultados', await page.evaluate(() => !T.SAT.aoi && !T.SAT.stats && /Sin AOI/.test(document.querySelector('#aoiInfo').textContent)));
  await page.evaluate(() => { [0, 1].forEach(i => T.S.sel.add(i)); T.S.filters = {}; document.querySelector('#quick').value = 'x'; });
  await twice('filtros');
  ok('L6 Filtros: quita filtros, búsqueda rápida y selección', await page.evaluate(() => T.S.sel.size === 0 && document.querySelector('#quick').value === '' && Object.keys(T.S.filters).length === 0));
  await twice('capas'); await twice('dist'); await twice('tabla');
  ok('L7 Capas, Distancias y Tabla se limpian sin errores', await page.evaluate(() => document.querySelector('#qResults').innerHTML === '' && document.querySelector('#tblSearch').value === '' && document.querySelector('#acA').value === ''));
  const esc0 = await page.evaluate(() => { const G = window.GISB_TEST; G.OPS.yield = '12'; G.OPS.tarifa = '90'; G.OPSD.demanda = { name: 'x.csv', t: 1, rows: [{ planta: 'P', lat: -37, lon: -72.5, demanda_ton_mes: 50 }], bad: 0 }; G.store.set('ops_esc', [{ name: 'E1', t: 1, p: {}, r: {} }]); return 1; });
  await page.evaluate(() => GISB_TEST.showMod('ops', true)); await twice('ops');
  const k8 = await page.evaluate(() => { const G = window.GISB_TEST; return { y: G.OPS.yield, t: G.OPS.tarifa, rows: G.OPSD.demanda.rows.length, esc: (G.store.get('ops_esc', []) || []).length, inp: document.querySelector('#oYield').value }; });
  ok('L8 Operaciones: parámetros a valores iniciales y CSV quitados; escenarios guardados se conservan', k8.y === '' && k8.t === '' && k8.rows === 0 && k8.esc === 1 && k8.inp === '', JSON.stringify(k8));
  await page.evaluate(() => GISB_TEST.showMod('ia', true)); await page.evaluate(() => { document.querySelector('#aiQ').value = 'hola'; }); await twice('ia');
  ok('L9 Motor IA: borra pregunta y respuesta', await page.evaluate(() => document.querySelector('#aiQ').value === ''));
  await page.evaluate(() => GISB_TEST.showMod('users', true)); await twice('users');
  ok('L10 Usuarios: limpia sin borrar usuarios ni auditoría', await page.evaluate(() => Array.isArray(GISB_TEST.ACL.users) && GISB_TEST.ACL.log.some(x => x.ev === 'Limpieza')));
  await page.evaluate(() => GISB_TEST.showMod('gis', true)); await page.evaluate(() => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'resumen').click());
  const nF = await page.evaluate(() => T.S.feats.length);
  await twice('resumen');
  const k11 = await page.evaluate(() => ({ n: T.S.feats.length, empty: !document.querySelector('#emptyState').hidden, sum: document.querySelector('#summary').hidden, name: document.querySelector('#layerName').textContent, layers: (() => { let k = 0; T.map.eachLayer(l => { if (l.feature && l.feature.properties && l._i != null) k++; }); return k; })() }));
  ok('L11 Resumen: quita la cobertura y vuelve a «Comience cargando una cobertura»', nF > 0 && k11.n === 0 && k11.empty && k11.sum && k11.name === '' && k11.layers === 0, JSON.stringify(k11));
  await page.evaluate(() => GISB_TEST.showMod('dash', true)); await page.waitForTimeout(300);
  ok('L12 Ejecutivo sin cobertura muestra «sin datos» (no valores viejos)', await page.evaluate(() => /sin datos|Cargue|cobertura/i.test(document.querySelector('#dBody').textContent)));
  await page.evaluate(() => GISB_TEST.showMod('gis', true)); await page.evaluate(() => document.querySelector('#btnSample2').click()); await page.waitForFunction(() => T.S.feats.length > 0, null, { timeout: 15000 });
  ok('L13 después de limpiar se puede cargar otra cobertura', await page.evaluate(() => T.S.feats.length > 0 && !document.querySelector('#summary').hidden));
  await page.evaluate(() => { const c = T.map.getCenter(); T.addDrawItem('Polygon', [[c.lat, c.lng], [c.lat + 0.01, c.lng], [c.lat + 0.01, c.lng + 0.01], [c.lat, c.lng + 0.01]]); GISB_TEST.showMod('dash', true); });
  await twice('dash');
  const k14 = await page.evaluate(() => ({ n: T.S.feats.length, d: T.DRAW.items.length, aoi: !!T.DW.aoi || !!T.SAT.aoi, cfg: localStorage.getItem('tp4_dw_cfg') }));
  ok('L14 «Nueva sesión (limpiar todo)»: todo limpio y la configuración de Earth Engine se conserva', k14.n === 0 && k14.d === 0 && !k14.aoi && k14.cfg === cfg0, JSON.stringify(k14).slice(0, 200));
  await page.evaluate(() => { GISB_TEST.showMod('gis', true); document.querySelector('#btnSample2').click(); }); await page.waitForFunction(() => T.S.feats.length > 0, null, { timeout: 15000 });
  // --- Expresiones dentro de .map sin errores de JavaScript ---
  ok('M0 IDs del catálogo oficial: GOOGLE/DYNAMICWORLD/V1, COPERNICUS/S2_SR_HARMONIZED, GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED', await page.evaluate(() => { const ids = new Set(window.__eeLog.filter(x => x[0] === 'ImageCollection').map(x => x[1][0])); return [...ids].sort().join() === ['COPERNICUS/S2_SR_HARMONIZED', 'GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED', 'GOOGLE/DYNAMICWORLD/V1'].join(); }), await page.evaluate(() => [...new Set(window.__eeLog.filter(x => x[0] === 'ImageCollection').map(x => x[1][0]))].join(' ')));
  ok('M1 funciones dentro de .map de Earth Engine ejecutan sin errores', await page.evaluate(() => window.__eeErrs.length === 0), await page.evaluate(() => window.__eeErrs.join(' | ')));
  ok('M2 sin errores de página ni de consola (CSP/SRI)', errs.length === 0 && cons.length === 0, errs.concat(cons).join(' | '));
  await page.evaluate(() => { document.querySelector('[data-dwhelp=all]'); }); await shot('06_final');
  await page.close();

  // --- Librería real de Earth Engine: SRI + CSP + flujo OAuth (sin cuenta) ---
  const p2 = await ctx.newPage(); const e2 = [], c2 = [];
  p2.on('pageerror', e => e2.push(e.message)); p2.on('console', m => { if (m.type() === 'error' || /integrity|Content Security|Refused/i.test(m.text())) c2.push(m.text().slice(0, 200)); });
  await p2.goto('https://tablero.test/index.html#test'); await p2.waitForFunction(() => !!window.T, null, { timeout: 30000 });
  await p2.evaluate(() => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'dw').click());
  await p2.fill('#dwProj', 'gis-biomasa-prueba'); await p2.fill('#dwClient', '123456789012-abcdefghij0123456789abcdefghijkl.apps.googleusercontent.com');
  await p2.evaluate(() => document.querySelector('#dwConn').click());
  await p2.waitForFunction(() => !/Cargando|Abriendo|Inicializando/.test(document.querySelector('#dwConnSt').textContent), null, { timeout: 20000 }).catch(() => { });
  await p2.waitForTimeout(1500);
  const st2 = await p2.evaluate(() => ({ ee: typeof window.ee, data: !!(window.ee && window.ee.data && window.ee.data.authenticateViaOauth), st: document.querySelector('#dwConnSt').textContent, cls: document.querySelector('#dwConnSt').className, login: !document.querySelector('#dwLogin').hidden }));
  ok('G1 librería oficial Earth Engine 1.7.56 carga con SRI bajo la CSP', st2.ee === 'object' && st2.data && !c2.some(x => /integrity|Content Security/.test(x)), JSON.stringify(st2).slice(0, 200));
  ok('G2 librerías precargadas al abrir la pestaña: el clic abre Google directo; ante un rechazo queda «Iniciar sesión con Google» para reintentar', st2.login && /login|err/.test(st2.cls) && !/Conectado/.test(st2.st), st2.st);
  const tryLogin = async mode => { await p2.evaluate(m => { window.__gisMode = m; document.querySelector('#dwLogin').click(); }, mode); await p2.waitForFunction(() => !/Esperando|Inicializando/.test(document.querySelector('#dwConnSt').textContent), null, { timeout: 70000 }); return p2.evaluate(() => ({ st: document.querySelector('#dwConnSt').textContent, cls: document.querySelector('#dwConnSt').className, login: !document.querySelector('#dwLogin').hidden, dis: document.querySelector('#dwConn').disabled })); };
  const g3 = await tryLogin('closed');
  ok('G3 ventana de Google cerrada: avisa, no queda colgado y ofrece reintentar', /Se cerró la ventana de Google/.test(g3.st) && g3.login && !g3.dis, g3.st);
  const g4 = await tryLogin('deny');
  ok('G4 permiso rechazado: mensaje con la causa', /access_denied/.test(g4.st) && g4.login, g4.st);
  const g5 = await tryLogin('ok');
  ok('G5 token recibido: pasa a inicializar Earth Engine y, si falla, muestra el error (no se cuelga)', /No se pudo conectar/.test(g5.st) && !/Conectado/.test(g5.st) && !g5.dis, g5.st);
  await p2.screenshot({ path: path.join(outDir, '07_oauth_sin_cuenta.png') });
  await browser.close();
  const nOk = results.filter(r => r.ok).length;
  fs.writeFileSync(path.join(outDir, 'resultado_prueba.json'), JSON.stringify({ fecha: new Date().toISOString(), archivo: path.basename(file), total: results.length, ok: nOk, fallas: results.length - nOk, casos: results, nota: 'Earth Engine simulado: prueba interfaz, validaciones, integración y exportaciones; no los cálculos en Earth Engine.' }, null, 1));
  console.log(`\n${nOk}/${results.length} casos OK`);
})().catch(e => { console.error(e); process.exit(1); });

// v6.7.1: pronóstico al pinchar un predio. Uso: node e2e671.js archivo.html carpeta_datos salida
const { open } = require('./harness.js'); const fs = require('fs'), path = require('path');
const [FILE, DATOS, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const res = []; const ok = (c, m, x = '') => { res.push({ ok: !!c, m, x }); console.log((c ? 'OK  ' : 'FALLA ') + m + (x ? ' · ' + x : '')); };
const omBody = require('child_process').execFileSync('node', ['--input-type=module', '-e', "import {omResp} from './fixtures.mjs'; process.stdout.write(JSON.stringify(omResp(0)[5]))"], { cwd: __dirname }).toString();
(async () => {
  const st = { hits: [], fail: false };
  const route = async (r, u) => {
    if (u.startsWith('https://tablero.test/datos/clima/')) { const f = path.join(DATOS, u.slice(21).split('?')[0]); if (!fs.existsSync(f)) { await r.fulfill({ status: 404, body: '' }); return true; } await r.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(f) }); return true; }
    if (u.startsWith('https://api.open-meteo.com/')) { st.hits.push(u); if (st.fail) { await r.fulfill({ status: 429, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: '{"error":true,"reason":"limit"}' }); return true; }
      await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: omBody }); return true; }
    return false; };
  const hook = 'window.T67 = { S, openPopup: (...a) => openPopup(...a), fullLabel };';
  const { browser, page, errs } = await open(FILE, { route, hook });
  await page.waitForFunction(() => window.GISB_TEST && window.T67, null, { timeout: 30000 });
  ok(/v6\.7\.1/.test(await page.textContent('.brand .ver')), 'G0 versión 6.7.1 visible');
  await page.evaluate(() => { GISB_TEST.showMod('gis'); document.querySelector('#btnSample').click(); });
  await page.waitForFunction(() => T67.S.feats.length > 0, null, { timeout: 20000 });
  // 1) desde GIS: la ficha del predio trae el botón
  await page.evaluate(() => { T67.openPopup(0); });
  ok(await page.$('.leaflet-popup .cliPopBtn'), 'G1 la ficha del predio tiene «Pronóstico del clima aquí»');
  const nombre = await page.evaluate(() => T67.fullLabel(0)), cent = await page.evaluate(() => T67.S.cent[0]);
  await page.click('.leaflet-popup .cliPopBtn');
  ok(await page.waitForFunction(() => document.body.dataset.mod === 'clima' && GISB_TEST.CLI.ciudad === 'punto' && document.querySelector('.cliHero'), null, { timeout: 8000 }).then(() => true, () => false), 'G2 el botón abre Clima con el pronóstico del predio');
  const hero = (await page.textContent('.cliHero')).replace(/\s+/g, ' ');
  ok(hero.includes(nombre) && /Lat .* Lon .* km de /.test(hero) && /Fuente: Open-Meteo/.test(hero), 'G3 encabezado con el nombre del predio, coordenadas y ciudad más cercana', hero.slice(0, 160));
  const u = new URL(st.hits[st.hits.length - 1]);
  ok(Math.abs(+u.searchParams.get('latitude') - cent[1]) < 1e-3 && Math.abs(+u.searchParams.get('longitude') - cent[0]) < 1e-3 && u.searchParams.get('forecast_days') === '7', 'G4 consulta Open-Meteo en el centroide del predio', u.search.slice(0, 60));
  ok(await page.inputValue('#cliCiudad') === 'punto' && /📍/.test(await page.textContent('#cliCiudad option[value="punto"]')), 'G5 el selector muestra el predio');
  ok(/consulta directa para este punto/.test(await page.textContent('#cliEstado')), 'G6 línea de estado indica consulta directa del punto');
  ok(await page.evaluate(() => GISB_TEST.CLI.chart.data.labels.length === 24 && document.querySelectorAll('.cliDia').length === 7), 'G7 gráfico 24 h y 7 días del predio');
  ok(await page.evaluate(() => !!document.querySelector('.cliMk.pto.on')), 'G8 marcador del predio en el mapa');
  await page.screenshot({ path: path.join(OUT, '06_predio.png') });
  // 2) con Clima abierto: pinchar el predio en el mapa (clic real) carga su pronóstico
  await page.selectOption('#cliCiudad', 'santiago'); const n0 = st.hits.length;
  const pt = await page.evaluate(() => { const i = 1, c = T67.S.cent[i]; GISB_TEST.map.setView([c[1], c[0]], 15, { animate: false }); const p = GISB_TEST.map.latLngToContainerPoint([c[1], c[0]]); const r = GISB_TEST.map.getContainer().getBoundingClientRect(); return { x: r.left + p.x, y: r.top + p.y, nom: T67.fullLabel(i), inside: true }; });
  await page.waitForTimeout(600);
  await page.mouse.click(pt.x, pt.y);
  ok(await page.waitForFunction(n => GISB_TEST.CLI.ciudad === 'punto' && document.querySelector('.cliHero') && document.querySelector('.cliHero').textContent.includes(n), pt.nom, { timeout: 8000 }).then(() => true, () => false) && st.hits.length === n0 + 1, 'G9 con Clima abierto, pinchar el predio en el mapa muestra su pronóstico', pt.nom);
  // 3) Meteoblue elegido: el predio usa Open-Meteo y lo avisa, sin cambiar el modelo
  await page.selectOption('#cliModelo', 'mb'); await page.waitForTimeout(500);
  ok(await page.inputValue('#cliModelo') === 'mb' && /Meteoblue solo cubre las 10 ciudades/.test(await page.textContent('#cliEstado')) && /Open-Meteo/.test(await page.textContent('.cliFte')), 'G10 con Meteoblue elegido, el predio muestra Open-Meteo con aviso');
  await page.selectOption('#cliCiudad', 'concepcion');
  ok(await page.waitForFunction(() => /Meteoblue/.test(document.querySelector('.cliFte').textContent), null, { timeout: 6000 }).then(() => true, () => false), 'G11 al volver a una ciudad se usa Meteoblue otra vez');
  await page.selectOption('#cliModelo', 'om');
  // 4) error 429 en el punto
  st.fail = true; await page.evaluate(() => { const c = T67.S.cent[2]; T67.openPopup(2); });
  ok(await page.waitForFunction(() => /no respondió para este punto/.test(document.querySelector('#cliBody').textContent), null, { timeout: 8000 }).then(() => true, () => false) && await page.$('#cliReint'), 'G12 si Open-Meteo falla para el predio, lo dice y ofrece Reintentar');
  st.fail = false; await page.click('#cliReint');
  ok(await page.waitForFunction(() => document.querySelector('.cliHero'), null, { timeout: 8000 }).then(() => true, () => false), 'G13 Reintentar carga el pronóstico');
  ok(await page.evaluate(() => localStorage.getItem('tp4_clima_ciudad')) !== '"punto"', 'G14 el predio no reemplaza la ciudad guardada');
  ok(errs.length === 0, 'G15 sin errores de página', errs.join(' | '));
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'resultado_e2e671.json'), JSON.stringify(res, null, 1));
  const n = res.filter(r => r.ok).length; console.log(`\n${n}/${res.length} pruebas OK`); process.exit(n === res.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });

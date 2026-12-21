// Pruebas del módulo Clima en vivo (v6.7). Uso: node e2e67.js archivo.html carpeta_datos carpeta_salida
const { open } = require('./harness.js');
const fs = require('fs'), path = require('path');
const [FILE, DATOS, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const res = []; const ok = (c, m, x = '') => { res.push({ ok: !!c, m, x }); console.log((c ? 'OK  ' : 'FALLA ') + m + (x ? ' · ' + x : '')); };
const { omResp } = { omResp: null };
function rutas(opt) {
  return async (r, u) => {
    if (u.startsWith('https://tablero.test/datos/clima/')) {
      const rel = u.slice('https://tablero.test/'.length).split('?')[0], f = path.join(DATOS, rel);
      if (opt.sinArchivos || (opt.sinMB && /meteoblue\//.test(rel)) || !fs.existsSync(f)) { await r.fulfill({ status: 404, body: 'no' }); return true; }
      await r.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(f) }); return true;
    }
    if (u.startsWith('https://api.open-meteo.com/')) {
      opt.omHits = (opt.omHits || 0) + 1;
      if (opt.om429) { await r.fulfill({ status: 429, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"error":true,"reason":"Daily API request limit exceeded. Please try again tomorrow."}' }); return true; }
      await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: opt.omBody }); return true;
    }
    return false;
  };
}
const esperar = (page, fn, ms = 8000) => page.waitForFunction(fn, null, { timeout: ms }).then(() => true, () => false);
(async () => {
  const omBody = require('child_process').execFileSync('node', ['--input-type=module', '-e', "import {omResp} from './fixtures.mjs'; process.stdout.write(JSON.stringify(omResp(1)))"], { cwd: __dirname }).toString();
  // ---------- A: sitio publicado con archivos ----------
  { const opt = { omBody }; const { browser, page, errs, cons } = await open(FILE, { route: rutas(opt) });
    await page.waitForFunction(() => window.GISB_TEST && window.GISB_TEST.CLI, null, { timeout: 30000 });
    ok(await page.$('#rail [data-mod="clima"]') && (await page.textContent('#rail [data-mod="clima"]')).includes('Clima'), 'A1 botón «Clima» en el riel');
    await page.click('#rail [data-mod="clima"]');
    ok(await esperar(page, () => document.querySelector('.cliHero')), 'A2 abre el módulo y dibuja el encabezado');
    const hero = await page.textContent('.cliHero');
    ok(/Santiago/.test(hero) && /Región Metropolitana/.test(hero) && /\d+°/.test(hero) && /Fuente: Open-Meteo/.test(hero), 'A3 Santiago por defecto con región, temperatura y fuente', hero.replace(/\s+/g, ' ').slice(0, 140));
    ok(await page.$eval('.cliHero', e => /cielo-(despejado|parcial|nublado|niebla|lluvia|nieve|tormenta)-(dia|noche)/.test(e.className)), 'A4 cielo de fondo según clima y día/noche');
    ok(await page.$$eval('.cliFi', a => a.length === 6 && ['Sensación térmica', 'Humedad', 'Viento', 'Ráfagas', 'Índice UV máx.', 'Lluvia hoy'].every((t, i) => a[i].textContent.includes(t))), 'A5 seis fichas (sensación, humedad, viento, ráfagas, UV, lluvia)');
    const ch = await page.evaluate(() => { const c = GISB_TEST.CLI.chart; return c && { n: c.data.labels.length, ds: c.data.datasets.map(d => d.label), st: [c.options.scales.yT.stack, c.options.scales.yP.stack], pmax: c.options.scales.yP.max }; });
    ok(ch && ch.n === 24 && ch.ds.join() === 'Temperatura,Probabilidad de lluvia' && ch.st[0] === 'cli' && ch.st[1] === 'cli' && ch.pmax === 100, 'A6 gráfico 24 h: temperatura + probabilidad de lluvia en paneles apilados', JSON.stringify(ch));
    const ahora = await page.evaluate(() => { const x = GISB_TEST.CLI.om.santiago, i = GISB_TEST.cliIdxAhora(x); return { h: x.horas.hora[i], lab: GISB_TEST.CLI.chart.data.labels[0], now: new Date(Date.now() - 3 * 3600e3).toISOString().slice(11, 13) }; });
    ok(ahora.lab.slice(0, 2) === ahora.now, 'A7 el gráfico parte en la hora local actual de la ciudad', JSON.stringify(ahora));
    const sem = await page.$$eval('.cliDia', a => a.map(r => { const i = r.querySelector('.cliBar i'); return { t: r.textContent.replace(/\s+/g, ' ').trim(), l: parseFloat(i.style.left), w: parseFloat(i.style.width), ico: !!r.querySelector('svg.cliIco') }; }));
    ok(sem.length === 7 && sem[0].t.startsWith('Hoy') && sem[1].t.startsWith('Mañana') && sem.every(s => s.ico && s.l >= 0 && s.l + s.w <= 100.01 && /%/.test(s.t)), 'A8 7 días con ícono, prob. de lluvia y barra en escala común', sem[0].t);
    ok(/Salida del sol/.test(await page.textContent('.cliSol')) && /Puesta del sol/.test(await page.textContent('.cliSol')) && /\d{2}:\d{2}/.test(await page.textContent('.cliSol')), 'A9 franja de salida y puesta del sol');
    const est = await page.textContent('#cliEstado');
    ok(/Última actualización/.test(est) && /archivo del sitio, se renueva cada 3 h/.test(est), 'A10 línea de estado con hora y fuente', est.slice(0, 160));
    ok(opt.omHits === undefined, 'A11 con archivos frescos no consulta Open-Meteo directo');
    ok(await page.evaluate(() => GISB_TEST.map._container.querySelectorAll('.cliMk').length) === 10, 'A12 10 ciudades en el mapa con temperatura');
    await page.screenshot({ path: path.join(OUT, '01_open_meteo_santiago.png') });
    // ciudad
    await page.selectOption('#cliCiudad', 'punta-arenas');
    ok(/Punta Arenas/.test(await page.textContent('.cliHero')) && /Magallanes/.test(await page.textContent('.cliHero')) && await page.evaluate(() => localStorage.getItem('tp4_clima_ciudad')) === '"punta-arenas"', 'A13 selector de ciudad (Punta Arenas) y se recuerda');
    await page.click('.cliMk:has-text("Concepción")');
    ok(/Concepción/.test(await page.textContent('.cliHero')) && /Biobío/.test(await page.textContent('.cliHero')) && await page.inputValue('#cliCiudad') === 'concepcion', 'A14 clic en la ciudad del mapa la selecciona');
    // Meteoblue
    await page.selectOption('#cliModelo', 'mb');
    ok(await esperar(page, () => /Meteoblue/.test(document.querySelector('.cliHero').textContent)), 'A15 modelo Meteoblue IA: fuente «Learning MultiModel (mLM)»', (await page.textContent('.cliFte')));
    ok(/se renueva una vez al día/.test(await page.textContent('#cliEstado')) && /Corrida del modelo/.test(await page.textContent('#cliEstado')), 'A16 estado indica Meteoblue diario y corrida del modelo');
    ok(/km\/h/.test(await page.textContent('.cliFi:nth-child(4)')), 'A17 ráfagas de Meteoblue en km/h');
    await page.screenshot({ path: path.join(OUT, '02_meteoblue_concepcion.png') });
    // Comparar
    await page.selectOption('#cliModelo', 'cmp');
    ok(await esperar(page, () => document.querySelector('.cliCmp')), 'A18 modo Comparar muestra tabla');
    const cmp = await page.evaluate(() => ({ filas: document.querySelectorAll('.cliCmp tbody tr').length, dif: document.querySelectorAll('.cliCmp td.cliDif').length, txt: document.querySelector('.cliCmp tbody tr').textContent }));
    ok(cmp.filas === 7 && cmp.dif > 0, 'A19 7 días lado a lado y diferencias ≥ 2 °C marcadas', JSON.stringify(cmp));
    const marca = await page.evaluate(() => { const o = GISB_TEST.CLI.om.concepcion.dias, m = GISB_TEST.CLI.mb.concepcion.dias; let n = 0; for (let i = 0; i < 7; i++) { if (Math.abs(m.max[i] - o.max[i]) >= 2) n++; if (Math.abs(m.min[i] - o.min[i]) >= 2) n++; } return n; });
    ok(marca === cmp.dif, 'A20 cantidad de marcas = diferencias reales ≥ 2 °C', marca + ' = ' + cmp.dif);
    await page.locator('.cliCmp').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(OUT, '03_comparar.png') });
    // Actualizar = consulta directa
    await page.selectOption('#cliModelo', 'om'); await page.click('#cliAct');
    ok(await esperar(page, () => /consulta directa/.test(document.querySelector('#cliEstado').textContent)) && opt.omHits === 1, 'A21 «Actualizar» consulta Open-Meteo directo (1 sola consulta para 10 ciudades)');
    // salir del módulo quita las ciudades del mapa
    await page.click('#rail [data-mod="gis"]');
    ok(await page.evaluate(() => GISB_TEST.map._container.querySelectorAll('.cliMk').length) === 0 && await page.evaluate(() => document.querySelector('#m-gis').classList.contains('on')), 'A22 al volver a GIS se quitan las ciudades');
    await page.click('#rail [data-mod="dash"]');
    ok(await page.evaluate(() => document.querySelector('#m-dash').classList.contains('on') && document.querySelector('#dBody').children.length > 0), 'A23 Ejecutivo sigue funcionando');
    await page.evaluate(() => document.querySelector('#btnTheme').click()); await page.click('#rail [data-mod="clima"]');
    ok(await esperar(page, () => document.querySelector('.cliHero')), 'A24 modo oscuro dibuja el panel'); await page.screenshot({ path: path.join(OUT, '04_oscuro.png') });
    ok(await page.evaluate(() => { const s = location.hash; return true; }) && (await page.evaluate(() => [...document.querySelectorAll('#rail [data-mod]')].map(b => b.dataset.mod).join())) === 'dash,ops,gis,ia,clima,users', 'A25 orden del riel');
    ok(errs.length === 0, 'A26 sin errores de página', errs.join(' | ')); ok(cons.filter(c => !/503|404|429|Failed to load resource/.test(c)).length === 0, 'A27 sin errores de consola (salvo recursos simulados ausentes)', cons.filter(c => !/503|404|429|Failed to load resource/.test(c)).join(' | ').slice(0, 300));
    await browser.close(); }
  // ---------- B: sin archivos de Meteoblue → aviso y vuelve a Open-Meteo ----------
  { const opt = { omBody, sinMB: true }; const { browser, page, errs } = await open(FILE, { route: rutas(opt) });
    await page.waitForFunction(() => window.GISB_TEST && window.GISB_TEST.CLI, null, { timeout: 30000 });
    await page.click('#rail [data-mod="clima"]'); await esperar(page, () => document.querySelector('.cliHero'));
    await page.selectOption('#cliModelo', 'mb');
    ok(await esperar(page, () => document.querySelector('#cliModelo').value === 'om' && [...document.querySelectorAll('#toasts .toast')].some(t => /Meteoblue/.test(t.textContent) && /Open-Meteo/.test(t.textContent))), 'B1 sin datos de Meteoblue: avisa y vuelve a Open-Meteo',
      await page.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).join(' | ').slice(0, 200)));
    ok(/Fuente: Open-Meteo/.test(await page.textContent('.cliHero')), 'B2 muestra Open-Meteo');
    ok(errs.length === 0, 'B3 sin errores de página', errs.join(' | ')); await browser.close(); }
  // ---------- C: estado con error de Meteoblue (cupo) pero archivos previos → muestra últimos datos + aviso ----------
  { const d2 = fs.mkdtempSync('/tmp/cl2-'); fs.cpSync(DATOS, d2, { recursive: true }); const ef = path.join(d2, 'datos/clima/estado.json'), e = JSON.parse(fs.readFileSync(ef)); e.meteoblue.error = 'límite de uso alcanzado: API limit exceeded — se mantienen los últimos datos buenos'; fs.writeFileSync(ef, JSON.stringify(e));
    const opt = { omBody }; const DAT0 = DATOS; const r0 = rutas(opt);
    const { browser, page, errs } = await open(FILE, { route: async (r, u) => { if (u.startsWith('https://tablero.test/datos/clima/')) { const f = path.join(d2, u.slice(21).split('?')[0]); if (!fs.existsSync(f)) { await r.fulfill({ status: 404, body: '' }); return true; } await r.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(f) }); return true; } return r0(r, u); } });
    await page.waitForFunction(() => window.GISB_TEST && window.GISB_TEST.CLI, null, { timeout: 30000 });
    await page.click('#rail [data-mod="clima"]'); await esperar(page, () => document.querySelector('.cliHero'));
    await page.selectOption('#cliModelo', 'mb'); await esperar(page, () => /Meteoblue/.test(document.querySelector('.cliHero').textContent));
    ok(/Meteoblue/.test(await page.textContent('.cliHero')) && /límite de uso/.test(await page.textContent('#cliEstado')), 'C1 Meteoblue con límite: muestra los últimos datos buenos y avisa', (await page.textContent('#cliEstado')).slice(-160));
    ok(errs.length === 0, 'C2 sin errores de página', errs.join(' | ')); await browser.close(); }
  // ---------- D: página abierta sin archivos (artefacto / archivo local): consulta directa ----------
  { const opt = { omBody, sinArchivos: true }; const { browser, page, errs } = await open(FILE, { route: rutas(opt) });
    await page.waitForFunction(() => window.GISB_TEST && window.GISB_TEST.CLI, null, { timeout: 30000 });
    await page.click('#rail [data-mod="clima"]');
    ok(await esperar(page, () => document.querySelector('.cliHero')) && /consulta directa/.test(await page.textContent('#cliEstado')) && opt.omHits === 1, 'D1 sin archivos: una consulta directa a Open-Meteo');
    // E: luego Open-Meteo responde 429 al actualizar → se mantienen los datos y se avisa
    opt.om429 = true; await page.click('#cliAct');
    ok(await esperar(page, () => /límite de uso/.test(document.querySelector('#cliEstado').textContent)) && await page.$('.cliHero'), 'E1 Open-Meteo 429: se mantienen los últimos datos buenos y se avisa', (await page.textContent('#cliEstado')).slice(-140));
    await browser.close(); }
  { const opt = { omBody, sinArchivos: true, om429: true }; const { browser, page, errs } = await open(FILE, { route: rutas(opt) });
    await page.waitForFunction(() => window.GISB_TEST && window.GISB_TEST.CLI, null, { timeout: 30000 });
    await page.click('#rail [data-mod="clima"]');
    ok(await esperar(page, () => /no hay datos guardados/.test(document.querySelector('#cliBody').textContent)) && await page.$('#cliReint'), 'E2 sin archivos, sin caché y 429: mensaje claro con «Reintentar»');
    ok(errs.length === 0, 'E3 sin errores de página', errs.join(' | ')); await browser.close(); }
  // ---------- F: noche y condiciones ----------
  { const opt = { omBody }; const { browser, page } = await open(FILE, { route: rutas(opt) });
    await page.waitForFunction(() => window.GISB_TEST && window.GISB_TEST.CLI, null, { timeout: 30000 });
    const f = await page.evaluate(() => { const T = GISB_TEST; return [T.cliCielo(0, false), T.cliCielo(63, true), T.cliCielo(95, false), T.cliCielo(73, true), T.cliCielo(45, true), T.cliTexto(68), T.cliTexto(80), T.cliTipo(2)]; });
    ok(f.join() === 'cielo-despejado-noche,cielo-lluvia-dia,cielo-tormenta-noche,cielo-nieve-dia,cielo-niebla-dia,Aguanieve,Chubascos débiles,parcial', 'F1 cielo y textos por código WMO y día/noche', f.join());
    await browser.close(); }
  fs.writeFileSync(path.join(OUT, 'resultado_e2e67.json'), JSON.stringify(res, null, 1));
  const n = res.filter(r => r.ok).length; console.log(`\n${n}/${res.length} pruebas OK`); process.exit(n === res.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });

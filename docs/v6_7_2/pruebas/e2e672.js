// v6.7.2: capas OpenStreetMap. Uso: node e2e672.js archivo.html
const { open } = require('./harness.js'); const FILE = process.argv[2]; let mal = 0;
const ok = (c, m, x = '') => { if (!c) mal++; console.log((c ? 'OK  ' : 'FALLA ') + m + (x ? ' · ' + x : '')); };
const H = { 'Access-Control-Allow-Origin': '*' };
const way = (id, lo, la) => ({ type: 'way', id, tags: { landuse: 'forest' }, geometry: [[0, 0], [.02, 0], [.02, .02], [0, 0]].map(([a, b]) => ({ lon: lo + a, lat: la + b })) });
(async () => {
  const st = { q: [], de: 'ok', pc: 'ok', n: 1 };
  const route = async (r, u) => {
    const h = /overpass-api\.de/.test(u) ? 'de' : /private\.coffee/.test(u) ? 'pc' : null; if (!h) return false;
    st.q.push({ h, q: new URL(u).searchParams.get('data') }); const m = st[h];
    if (m === 'abort') await r.abort(); else if (m === '504cors') await r.fulfill({ status: 504, headers: H, body: 'busy' }); else if (m === '504') await r.fulfill({ status: 504, body: 'busy' });
    else await r.fulfill({ status: 200, headers: H, contentType: 'application/json', body: JSON.stringify(m === 'remark' ? { elements: [], remark: 'runtime error: Query timed out in "query" at line 1 after 31 seconds.' } : { elements: Array.from({ length: st.n }, (_, i) => way(i + 1, -73.2, -37.4)) }) });
    return true; };
  const hook = 'window.T67 = { QS, srcOSM, THEMES, renderResults, showResult, osmBox: typeof osmBox === "function" ? osmBox : null };';
  const { browser, page, errs } = await open(FILE, { route, hook });
  await page.waitForFunction(() => window.GISB_TEST && window.T67);
  await page.evaluate(() => GISB_TEST.showMod('gis')); await page.waitForTimeout(1500);
  const nuevo = (ext) => page.evaluate(e => { const Q = T67.QS; Q.layers.forEach(l => GISB_TEST.map.removeLayer(l.layer)); Q.layers = []; Q.bbox = e; Q.results = T67.srcOSM({ themes: [T67.THEMES.find(t => t.k === 'plantaciones')] }, e); T67.renderResults(); document.querySelectorAll('.toast').forEach(t => t.remove()); return Q.results[0].note; }, ext);
  const vista = (la, lo, z) => page.evaluate(([a, b, c]) => { GISB_TEST.map.setView([a, b], c, { animate: false }); }, [la, lo, z]);
  const ver = async () => { st.q = []; await page.evaluate(() => { const b = document.querySelector('[data-rshow]'); b.click(); }); await page.waitForTimeout(700); return page.evaluate(() => ({ capas: T67.QS.layers.length, txt: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '), c: GISB_TEST.map.getCenter().lng.toFixed(3), z: GISB_TEST.map.getZoom() })); };
  const CH = [-76, -56, -66.4, -17.5];
  await vista(-37.3, -73, 10); let nota = await nuevo(CH), r = await ver();
  ok(/zona visible/.test(nota), 'la ficha avisa que consulta la zona visible', nota);
  const m = st.q[0].q.match(/\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/).slice(1).map(Number);
  ok(st.q.length === 1 && m[0] > -39 && m[3] < -71, 'búsqueda en todo Chile: pide solo la vista', m.join(','));
  ok(r.capas === 1 && r.z === 10 && r.c === '-73.000', 'dibuja la capa y no mueve el mapa');
  await ver(); ok(st.q.length === 0, 'volver a pulsar sin mover no repite la consulta');
  await vista(-37.8, -72.3, 10); r = await ver(); ok(st.q.length === 1 && r.capas === 1, 'con el mapa movido consulta la zona nueva y reemplaza la capa');
  await vista(-37.3, -73, 5); await nuevo(CH); r = await ver(); ok(st.q.length === 0 && /demasiado grande/.test(r.txt), 'mapa muy alejado: pide acercar, sin consultar', r.txt.slice(0, 170));
  await vista(-37.3, -73, 10);
  for (const f of ['abort', '504cors', '504', 'remark']) { st.de = f; st.pc = 'ok'; await nuevo(CH); r = await ver(); ok(r.capas === 1 && st.q.map(x => x.h).join() === 'de,pc', `servidor 1 con falla «${f}»: usa el segundo`); }
  st.de = '504'; st.pc = '504cors'; await nuevo(CH); r = await ver(); ok(r.capas === 0 && /saturados/.test(r.txt) && !/CORS/.test(r.txt), 'ambos fallan: mensaje correcto', r.txt.slice(0, 260));
  st.de = 'remark'; st.pc = 'remark'; await nuevo(CH); r = await ver(); ok(/saturados/.test(r.txt) && !/no tiene elementos/.test(r.txt), 'respuesta incompleta no se informa como «sin elementos»');
  st.de = st.pc = 'ok'; r = await ver(); ok(r.capas === 1, 'reintentar después de una falla funciona');
  await nuevo([-73.3, -37.5, -73.1, -37.3]); await vista(-30, -71, 8); r = await ver(); ok(st.q.length === 1 && r.capas === 1 && r.c !== '-71.000', 'área chica (comuna): consulta completa y acerca el mapa');
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.evaluate(() => document.querySelector('[data-rdl][data-f="kml"]').click())]); ok(/\.kml$/.test(d.suggestedFilename()), 'descarga KML', d.suggestedFilename());
  ok(!errs.length, 'sin errores de JavaScript', errs.join('; ')); await browser.close(); console.log(mal ? mal + ' FALLAS' : 'TODO OK'); process.exit(mal ? 1 : 0);
})();

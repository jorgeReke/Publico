// Pruebas de TerraVista v6.5 PLUS (depuración de módulos redundantes) en Chrome sin cabeza (Playwright).
// Red externa NO disponible: catálogos y STAC fallan a propósito (la app usa resultados locales y escenas EJEMPLO).
// Uso: node e2e65.js <archivo.html> <carpeta_salida>
const { open } = require('./harness');
const fs = require('fs'), path = require('path');
const [file, outDir] = process.argv.slice(2);
const results = [];
const ok = (id, name, cond, detail = '') => { results.push({ id, caso: name, estado: cond ? 'APROBADA' : 'FALLIDA', detalle: String(detail).slice(0, 400) }); console.log((cond ? 'OK   ' : 'FALLA') + ' ' + id + ' ' + name + (detail ? ' · ' + String(detail).slice(0, 220) : '')); };
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { browser, page, errs, cons } = await open(file);
  page.on('dialog', d => d.type() === 'prompt' ? d.accept('Área v65') : d.dismiss());
  const G = (fn, arg) => page.evaluate(fn, arg);
  const shot = n => page.screenshot({ path: path.join(outDir, n + '.png') });
  const dl = async (fn, arg) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.evaluate(fn, arg)]); const p = path.join(outDir, d.suggestedFilename()); await d.saveAs(p); return p; };
  await page.waitForFunction(() => !!window.GISB_TEST && !!GISB_TEST.TV, null, { timeout: 30000 });
  const T = 'GISB_TEST';

  // ---------- Marca y navegación ----------
  ok('V1', 'Versión 6.7 visible, «Prop. Jorge Requena R.» y riel sin Usuarios (pasa a Configurar); IA se llama «Asistente»', await G(() => document.querySelector('.brand .ver').textContent.includes('v6.7') && document.title.includes('v6.7') && document.querySelector('.brand .owner').textContent === 'Prop. Jorge Requena R.' && !document.querySelector('#rail [data-mod=users]').offsetParent && /Asistente/.test(document.querySelector('#rail [data-mod=ia]').textContent)));
  await G(() => document.querySelector('#btnSample').click()); await page.waitForTimeout(1500);

  // ---------- 1. Buscar capas dentro de Capas activas ----------
  const cap = await G(() => { GISB_TEST.showMod('gis', true); const b = [...document.querySelectorAll('#m-gis .tabs button')].find(x => x.dataset.tab === 'capas'); b.click();
    return { hidden: !b.offsetParent, lyrOn: document.querySelector('#p-lyr').classList.contains('on'), capOn: document.querySelector('#p-capas').classList.contains('on'), open: document.querySelector('#lyrAdd').open, form: !!document.querySelector('#p-lyr #qForm'), mic: !!document.querySelector('#p-lyr #vStart'), hist: !!document.querySelector('#p-lyr #hList'), url: !!document.querySelector('#p-lyr #uAdd'), visTabs: [...document.querySelectorAll('#m-gis .tabs button')].filter(x => x.offsetParent).map(x => x.dataset.tab).join(',') }; });
  ok('C1', 'La pestaña «Buscar capas» ya no se muestra; abrirla lleva a Capas activas con la búsqueda desplegada (consola, voz, URL e historial incluidos)', cap.hidden && cap.lyrOn && !cap.capOn && cap.open && cap.form && cap.mic && cap.hist && cap.url, JSON.stringify(cap));
  await G(() => { document.querySelector('#qInput').value = 'Buscar industrias de biomasa'; document.querySelector('#qForm').requestSubmit(); });
  await page.waitForFunction(() => document.querySelectorAll('#qResults [data-rshow]').length > 0, null, { timeout: 60000 }).catch(() => {});
  const nRes = await G(() => document.querySelectorAll('#qResults [data-rshow]').length);
  ok('C2', 'La búsqueda en catálogos funciona desde Capas activas (resultados listados)', nRes > 0, nRes + ' resultados');
  await G(() => { const b = document.querySelector('#qResults [data-rshow="local-infor"]') || document.querySelector('#qResults [data-rshow]'); b.click(); });
  await page.waitForTimeout(1500);
  const row = await G(() => { GISB_TEST.lyrRender(true); const e = GISB_TEST.TV.lyrE.findIndex(x => /^qs/.test(x.id)); if (e < 0) return null; const r = document.querySelector(`#lyrList [data-k="${e}"]`); return { k: e, btns: [...r.querySelectorAll('[data-tvq]')].map(b => b.dataset.tvq).join(','), lists: document.querySelectorAll('#m-gis h2').length && [...document.querySelectorAll('#m-gis h2')].filter(h => /^Capas en el mapa/.test(h.textContent) && h.offsetParent).length }; });
  ok('C3', 'La capa buscada aparece en la única lista «Capas en el mapa» con GeoJSON, KML y Quitar', row && /geojson/.test(row.btns) && /kml/.test(row.btns) && /rm/.test(row.btns) && row.lists === 1, JSON.stringify(row));
  if (row) {
    const pg = await dl(k => document.querySelector(`#lyrList [data-k="${k}"] [data-tvq=geojson]`).click(), row.k);
    const fc = JSON.parse(fs.readFileSync(pg, 'utf8'));
    ok('C4', 'Descarga GeoJSON de la capa buscada desde Capas activas; el registro INFOR con coordenadas imposibles se omite con aviso (1.206 de 1.207)', fc.type === 'FeatureCollection' && fc.features.length === 1206 && !fc.features.some(f => f.properties.nombre === 'Patricio Salgado') && await G(() => [...document.querySelectorAll('#toasts .toast')].some(t => /se omitieron 1 elemento.*Patricio Salgado/.test(t.textContent))), path.basename(pg) + ' · ' + fc.features.length);
    const pk = await dl(k => document.querySelector(`#lyrList [data-k="${k}"] [data-tvq=kml]`).click(), row.k);
    ok('C5', 'Descarga KML de la capa buscada desde Capas activas', /<kml/.test(fs.readFileSync(pk, 'utf8')), path.basename(pk));
    const rm = await G(k => { const n0 = GISB_TEST.QS.layers.length; document.querySelector(`#lyrList [data-k="${k}"] [data-tvq=rm]`).click(); return [n0, GISB_TEST.QS.layers.length]; }, row.k);
    ok('C6', '«Quitar» saca la capa buscada del mapa', rm[1] === rm[0] - 1, JSON.stringify(rm));
  }

  // ---------- 2. Un solo asistente ----------
  const asst = await G(() => { GISB_TEST.showMod('ia', true); return { wizInIa: !!document.querySelector('#m-ia #wiz'), wizInSat: !!document.querySelector('#p-sat #wiz'), qs: document.querySelectorAll('#m-ia .wq').length, tv: !!document.querySelector('#m-ia #asForm'), title: document.querySelector('#m-ia .mhead h2').textContent, expert: document.querySelector('#expert').open }; });
  ok('A1', 'Las 5 preguntas rápidas están en el Asistente junto al Asistente GIS (no en Imágenes); Imágenes abre el modo paso a paso', asst.wizInIa && !asst.wizInSat && asst.qs === 5 && asst.tv && asst.title === 'Asistente' && asst.expert, JSON.stringify(asst));
  await G(() => { const S = GISB_TEST.S; S.sel.clear(); S.sel.add(3); });
  await G(() => document.querySelector('#m-ia .wq[data-q=hoy]').click());
  await page.waitForFunction(() => /EJEMPLO|ejemplo|No hay|no se encontr/i.test(document.querySelector('#wizOut').textContent), null, { timeout: 120000 }).catch(() => {});
  const wz = await G(() => ({ mod: document.body.dataset.mod, out: document.querySelector('#wizOut').textContent.slice(0, 200), aoi: GISB_TEST.SAT.aoi && GISB_TEST.SAT.aoi.src }));
  ok('A2', '«¿Cómo está mi predio hoy?» funciona desde el Asistente: usa el predio seleccionado, rotula EJEMPLO sin red y deja la respuesta visible en el Asistente', wz.mod === 'ia' && /Predio/.test(wz.aoi || '') && /EJEMPLO|ejemplo/i.test(wz.out), JSON.stringify(wz));
  await shot('01_asistente');

  // ---------- 3. Área de interés común ----------
  const aoi = await G(() => { const T = GISB_TEST, a = T.SAT.aoi; return { satSrc: a && a.src, dwSame: !!T.DW.aoi && JSON.stringify(T.DW.aoi.geom) === JSON.stringify(a.geom), radio: document.querySelector('input[name=dwSrc]:checked').value, chip: document.querySelector('#tvAoiChip').textContent }; });
  ok('U1', 'El área elegida en Imágenes/Asistente pasa sola a Dynamic World y se muestra en la barra «Área de interés»', aoi.dwSame && aoi.radio === 'sat' && aoi.chip.includes(aoi.satSrc), JSON.stringify(aoi));
  const aoi2 = await G(async () => { const T = GISB_TEST, f = T.S.feats[5].geometry; T.dwSetAoi({ src: 'Desde DW prueba', geom: f });
    const r = { same: JSON.stringify(T.SAT.aoi.geom) === JSON.stringify(f), ext: T.SAT.aoi.ext, src: T.SAT.aoi.src };
    document.querySelector('input[name=aoiSrc][value=view]').checked = true; T.S.sel.clear();
    await T.satSearch({}); r.afterSearch = T.SAT.aoi.src; r.keep = JSON.stringify(T.SAT.aoi.geom) === JSON.stringify(f);
    document.querySelector('input[name=aoiSrc][value=view]').dispatchEvent(new Event('change')); r.extAfterUser = T.SAT.aoi.ext; return r; });
  ok('U2', 'Un área definida en Dynamic World llega a Imágenes y la búsqueda de escenas la respeta (antes la cambiaba por la vista del mapa)', aoi2.same && aoi2.ext === true && aoi2.keep && aoi2.afterSearch === 'Desde DW prueba', JSON.stringify(aoi2));
  ok('U3', 'Si el usuario elige otra opción de área en Imágenes, vuelve a mandar su elección', aoi2.extAfterUser === false);

  // ---------- 4. Comparar reúne lo temporal ----------
  const cmp = await G(() => { const T = GISB_TEST; T.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'cmp').click();
    const inn = (box, ids) => ids.every(i => !!document.querySelector(`${box} #${i}`));
    return { sat: inn('#cmpSat', ['cA', 'cB', 'cMode', 'cOn', 'cDelta', 'cIdxRun']), chg: inn('#cmpChg', ['aChange', 'aHarv', 'tsRun']), dw: inn('#cmpDw', ['dwCmp', 'dwChg', 'dwHarv', 'dwSer']),
      notInSat: !document.querySelector('#p-sat #cA') && !document.querySelector('#p-sat #tsRun'), notInDw: !document.querySelector('#p-dw #dwHarv') && !document.querySelector('#p-dw #dwSer'),
      st: document.querySelector('#cmpSatSt').textContent + ' | ' + document.querySelector('#cmpDwSt').textContent, notes: document.querySelectorAll('.tvMoved').length }; });
  ok('K1', 'Comparar contiene Antes/Después, cambios, cosecha, series (Imágenes y Dynamic World); ya no están repetidos en Imágenes ni en Dynamic World', cmp.sat && cmp.chg && cmp.dw && cmp.notInSat && cmp.notInDw && cmp.notes >= 3, JSON.stringify(cmp));
  ok('K2', 'Comparar informa qué falta para cada fuente (escenas, conexión a Earth Engine)', /escenas|Imágenes/.test(cmp.st) && /Earth Engine|Dynamic World/.test(cmp.st), cmp.st);
  const go = await G(() => { document.querySelector('#p-sat .tvMoved a[data-tvgo]').click(); return { on: document.querySelector('#p-cmp').classList.contains('on'), open: document.querySelector('#cmpSat').open }; });
  ok('K3', 'El aviso en Imágenes abre Comparar en la sección correcta', go.on && go.open, JSON.stringify(go));
  const dwh = await G(() => { const n0 = document.querySelectorAll('#tvDlg[open], .modal.on, #modal.on').length; document.querySelector('#cmpDw [data-dwhelp]').click(); return document.querySelector('#modal').classList.contains('on') || document.querySelector('#modal').style.display === 'flex' || !!document.querySelector('#modalBox').textContent.trim(); });
  ok('K4', 'La ayuda de las secciones de Dynamic World sigue funcionando fuera de su pestaña', dwh);
  await G(() => { const m = document.querySelector('#modal'); m.classList.remove('on'); m.style.display = ''; });

  // ---------- 5. Biomasa con una sola fórmula ----------
  const bioSrc = await G(() => { try { return GISB_TEST.dwScoreImgs.toString(); } catch (e) { return ''; } });
  const same = await G(() => { let bad = 0; const c01 = x => Math.max(0, Math.min(1, x)), us = (x, lo, hi) => c01((x - lo) / (hi - lo));
    for (let k = 0; k < 2000; k++) { const E = Math.random() * 1.4 - 0.3, N = Math.random() * 1.4 - 0.3, Gc = Math.random() * 12 - 1, M = Math.random() * 1.2 - 0.5;
      const ee = 0.4 * us(E, 0, 0.9) + 0.3 * us(N, 0, 0.9) + 0.2 * us(Gc, 0, 8) + 0.1 * us(M, -0.2, 0.6); if (Math.abs(ee - GISB_TEST.ibiOf(E, N, Gc, M)) > 1e-9) bad++; } return bad; });
  ok('B1', 'Dynamic World calcula el estado de biomasa con el mismo IBI que Imágenes (pesos y rangos idénticos; 2.000 valores al azar coinciden)', /u\('EVI', 0, 0\.9\)\.multiply\(0\.4\)/.test(bioSrc) && /u\('GCI', 0, 8\)/.test(bioSrc) && !/probs\.select\('trees'\)\.multiply\(0\.4\)/.test(bioSrc) && same === 0, 'diferencias=' + same);
  ok('B2', 'Los textos de Dynamic World explican que es el IBI de Imágenes sobre superficie arbolada', await G(() => /IBI, el mismo de Imágenes/.test(document.querySelector('#p-dw').textContent)));

  // ---------- 6. Exportaciones validadas ----------
  await G(() => { GISB_TEST.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'filtros').click(); });
  const pf = await dl(() => document.querySelector('#btnExpGeo').click());
  const ev = await G(() => GISB_TEST.ACT.hist.find(t => /^Exportación validada: .*\.geojson$/.test(t.name)));
  ok('E1', 'La exportación GeoJSON de Filtros queda validada y registrada en el Centro de actividad', !!ev && JSON.parse(fs.readFileSync(pf, 'utf8')).type === 'FeatureCollection', ev ? ev.name + ' · ' + ev.msg : 'sin registro');
  const pm = await dl(() => { const fc = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { nombre: 'malo' }, geometry: { type: 'Point', coordinates: [500, -37] } }, { type: 'Feature', properties: { nombre: 'bueno' }, geometry: { type: 'Point', coordinates: [-72.5, -37] } }] };
    GISB_TEST.downloadText('mixto.geojson', JSON.stringify(fc), 'application/geo+json'); });
  const fm = JSON.parse(fs.readFileSync(pm, 'utf8'));
  const bad = await G(async () => { GISB_TEST.downloadText('malo.geojson', JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [500, -37] } }] }), 'application/geo+json'); await new Promise(r => setTimeout(r, 300));
    return { rech: GISB_TEST.ACT.hist.some(t => /Exportación rechazada: malo\.geojson/.test(t.name)), omit: [...document.querySelectorAll('#toasts .toast')].some(t => /mixto\.geojson: se omitieron 1/.test(t.textContent)) }; });
  ok('E2', 'Descargas rápidas: los elementos con coordenadas imposibles se omiten con aviso; si no queda ninguno válido, no se descarga', fm.features.length === 1 && fm.features[0].properties.nombre === 'bueno' && bad.omit && bad.rech, JSON.stringify(bad));
  ok('E3', 'Cada sección con descargas enlaza a la pestaña Exportar', await G(() => document.querySelectorAll('.tvExpLink a[data-tvgo=exp]').length >= 4));

  // ---------- 7. Historial único ----------
  const hi = await G(() => { GISB_TEST.addHistory('prueba historial v65'); GISB_TEST.audit('evento de prueba', 'detalle'); return { b: GISB_TEST.ACT.hist.some(t => t.name === 'Búsqueda: prueba historial v65'), a: GISB_TEST.ACT.hist.some(t => t.name === 'Auditoría: evento de prueba') }; });
  ok('H1', 'Búsquedas y auditoría quedan también en el Centro de actividad (un solo historial)', hi.b && hi.a, JSON.stringify(hi));

  // ---------- 8. Ctrl+K ----------
  const ck = await G(() => { const cmdSearch = GISB_TEST.cmdSearch; const r = cmdSearch('humedales'); const it = r.find(x => /en catálogos públicos/.test(x.t)); return { has: !!it, t: it && it.t, mic: !!document.querySelector('#cmdMic') || !('webkitSpeechRecognition' in window || 'SpeechRecognition' in window), users: cmdSearch('usuarios licencias').some(x => /Usuarios y licencias/.test(x.t)) }; });
  ok('Q1', 'Ctrl+K ofrece buscar en catálogos públicos e imágenes, tiene micrófono y encuentra Usuarios', ck.has && ck.mic && ck.users, JSON.stringify(ck));
  const ck2 = await G(async () => { const it = GISB_TEST.cmdSearch('humedales').find(x => /^Buscar «humedales»/.test(x.t)); it.f(); await new Promise(r => setTimeout(r, 500)); return { lyr: document.querySelector('#p-lyr').classList.contains('on'), open: document.querySelector('#lyrAdd').open, q: document.querySelector('#qInput').value }; });
  ok('Q2', 'La acción de Ctrl+K abre Capas activas y lanza la búsqueda', ck2.lyr && ck2.open && ck2.q === 'humedales', JSON.stringify(ck2));

  // ---------- 9. Ejecutivo y Configurar ----------
  const ex = await G(() => { GISB_TEST.showMod('dash', true); return { exec: !!document.querySelector('#m-dash #dDw #dwExecRun') && !!document.querySelector('#m-dash #dwExec'), notInDw: !document.querySelector('#p-dw #dwExecRun') }; });
  ok('X1', 'El panel ejecutivo forestal de Dynamic World está en el módulo Ejecutivo (no repetido en la pestaña)', ex.exec && ex.notInDw, JSON.stringify(ex));
  const cf = await G(async () => { GISB_TEST.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'cfg').click(); await new Promise(r => setTimeout(r, 200));
    const r = { perf: !!document.querySelector('#p-cfg #dwPerf') && !document.querySelector('#p-dw #dwPerf'), perfTxt: document.querySelector('#dwPerf').textContent.length, help: document.querySelectorAll('#p-cfg [data-tvh]').length };
    document.querySelector('#p-cfg [data-tvh=users]').click(); r.users = document.body.dataset.mod === 'users'; return r; });
  ok('X2', 'Configurar reúne rendimiento de Dynamic World, ayudas y acceso a Usuarios y licencias (demostración)', cf.perf && cf.perfTxt > 0 && cf.help === 4 && cf.users, JSON.stringify(cf));
  const pl = await G(() => ({ inLic: !!document.querySelector('#p-sat #otherSrc #plBox'), btn: !!document.querySelector('#otherSrc #plCoords'), sec8: [...document.querySelectorAll('#p-sat h2')].some(h => /^8\. Planet/.test(h.textContent)) }));
  ok('X3', 'Los enlaces de Planet y otras fuentes quedan en «Otras fuentes» (sin sección propia)', pl.inLic && pl.btn && !pl.sec8, JSON.stringify(pl));

  // ---------- 9b. Transparencia: la capa pedida no queda invisible (corrección 2026-12-18) ----------
  const op = await G(async () => { const T = GISB_TEST, $ = s => document.querySelector(s); T.showMod('gis'); document.querySelector('[data-tab=sat]').click();
    if (!T.SAT.items.length) await T.satSearch({}); const it = T.SAT.items[0]; if (!it) return { err: 'sin escenas' };
    $('#vOp').value = 0; $('#vOp').dispatchEvent(new Event('input'));
    document.querySelector('#sRes .scard [data-sv]') ? document.querySelector('#sRes .scard [data-sv]').click() : null; await new Promise(r => setTimeout(r, 2500));
    const r = { demo: !!it.demo, active: !!T.SAT.active };
    $('#vOp').value = 95; $('#vOp').dispatchEvent(new Event('input')); r.hint = $('#vOpV').textContent; r.ovOp95 = T.SAT.ov ? T.SAT.ov.options.opacity : T.SAT.nat ? T.SAT.nat.options.opacity : null;
    $('#vIdx').value = 'NDVI'; $('#vIdxGo').click(); await new Promise(r => setTimeout(r, 2500));
    const L = T.SAT.nat || T.SAT.ov; r.mode = $('#vMode').value; r.op = $('#vOp').value; r.layerOp = L ? L.options.opacity : null; r.onMap = !!(L && T.map.hasLayer(L)); r.hint2 = $('#vOpV').textContent;
    r.toast = [...document.querySelectorAll('#toasts .toast')].some(t => /transparencia estaba en 95/.test(t.textContent));
    $('#vOp').value = 50; $('#vOp').dispatchEvent(new Event('input')); $('#vIdx').value = 'EVI'; $('#vIdxGo').click(); await new Promise(r => setTimeout(r, 2000));
    r.keep50 = $('#vOp').value; const L2 = T.SAT.nat || T.SAT.ov; r.mode2 = $('#vMode').value; r.layerOp50 = L2 ? L2.options.opacity : null; return r; });
  ok('T1', '«Ver análisis» con Transparencia 95 %: avisa «casi invisible», vuelve a 0 % y la capa NDVI queda en el mapa con opacidad 1', op.active && /casi invisible/.test(op.hint) && op.mode === 'NDVI' && op.op === '0' && op.layerOp === 1 && op.onMap && op.toast && !/casi/.test(op.hint2), JSON.stringify(op));
  ok('T2', 'Una transparencia elegida bajo 80 % (50 %) se respeta al cambiar de índice', op.keep50 === '50' && op.mode2 === 'EVI' && Math.abs(op.layerOp50 - 0.5) < 1e-9, JSON.stringify(op));

  // ---------- 10. INFOR compactado ----------
  const inf = await G(() => ({ n: GISB_TEST.IND.data.length, r0: GISB_TEST.IND.data[0], last: GISB_TEST.IND.data[GISB_TEST.IND.data.length - 1] }));
  ok('I1', 'Datos INFOR 2025 íntegros tras compactarlos (1.207 plantas, mismos textos)', inf.n === 1207 && inf.r0[3][0] === 'Papelera Dos S.A.' && inf.r0[4] === 'Biobío' && inf.last[3][0] === 'Agropostes' && inf.last[3].length === 8, inf.n + ' · ' + inf.r0[3][0]);
  ok('I2', 'El archivo pesa menos que v6.4.1 (1.239.842 bytes)', fs.statSync(file).size < 1239842 - 100000, fs.statSync(file).size + ' bytes');

  // ---------- Cierre ----------
  ok('Z1', 'Sin errores de JavaScript en toda la prueba', errs.length === 0, errs.slice(0, 3).join(' | '));
  ok('Z2', 'Sin violaciones de CSP ni de integridad (SRI)', !cons.some(c => /Content Security|integrity|Refused/i.test(c)), cons.filter(c => /Content Security|integrity|Refused/i.test(c)).slice(0, 2).join(' | '));
  fs.writeFileSync(path.join(outDir, 'resultado_e2e65.json'), JSON.stringify({ archivo: path.basename(file), fecha: new Date().toISOString(), resultados: results }, null, 1));
  console.log(`${results.filter(r => r.estado === 'APROBADA').length}/${results.length} aprobadas`);
  await browser.close();
})().catch(e => { console.error('ERROR', e); process.exit(1); });

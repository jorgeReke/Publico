// Pruebas funcionales de TerraVista v6.4 PLUS en Chrome sin cabeza (Playwright).
// Librerías servidas desde los paquetes npm (con SRI). Red externa NO disponible en la prueba: STAC, mapas base y
// Nominatim se simulan o fallan a propósito; cuando una prueba usa un servicio simulado se indica en el nombre.
// Uso: node e2e64.js <archivo.html> <carpeta_salida>
const { open } = require('./harness');
const fs = require('fs'), path = require('path');
const [file, outDir] = process.argv.slice(2);
const results = [];
const ok = (id, name, cond, detail = '') => { results.push({ id, caso: name, estado: cond ? 'APROBADA' : 'FALLIDA', detalle: String(detail).slice(0, 400) }); console.log((cond ? 'OK   ' : 'FALLA') + ' ' + id + ' ' + name + (detail ? ' · ' + String(detail).slice(0, 200) : '')); };
const WB = { '10': { itemTitle: 'World Imagery (Wayback 2014-02-20)', itemURL: 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/10/{level}/{row}/{col}' },
  '64001': { itemTitle: 'World Imagery (Wayback 2026-02-26)', itemURL: 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/64001/{level}/{row}/{col}' },
  '666': { itemTitle: 'World Imagery (Wayback 2020-01-01)', itemURL: 'https://evil.example.com/tile/{level}/{row}/{col}' } };
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const nomin = [];
  const { browser, page, errs, cons, net } = await open(file, { route: async (r, u) => {
    if (u.startsWith('https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json')) { await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(WB) }); return 1; }
    if (u.startsWith('https://nominatim.openstreetmap.org/search')) { nomin.push(u); await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify([{ display_name: 'Los Ángeles, Biobío, Chile', lat: '-37.4697', lon: '-72.3537', boundingbox: ['-37.52', '-37.42', '-72.41', '-72.30'] }]) }); return 1; }
    if (u.startsWith('https://lento.test/')) { await new Promise(x => setTimeout(x, 4000)); try { await r.fulfill({ status: 200, body: '{}' }); } catch (e) { } return 1; }
  } });
  page.on('dialog', d => d.type() === 'prompt' ? d.accept('Área de prueba') : d.dismiss());
  const G = (fn, arg) => page.evaluate(fn, arg);
  const shot = n => page.screenshot({ path: path.join(outDir, n + '.png') });
  const dl = async (fn, arg) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.evaluate(fn, arg)]); const p = path.join(outDir, d.suggestedFilename()); await d.saveAs(p); return p; };
  const toasts = () => G(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).join(' | '));
  await page.waitForFunction(() => !!window.GISB_TEST && !!GISB_TEST.TV, null, { timeout: 30000 });
  const T = 'GISB_TEST';

  // ---------- R: regresión ----------
  ok('R1', 'Marca, versión 6.6 y «Prop. Jorge Requena R.» visibles', await G(() => /^TerraVista/.test(document.querySelector('.brand h1').textContent) && document.querySelector('.brand .ver').textContent.includes('v6.6') && document.title.includes('v6.6') && document.querySelector('.brand .owner').textContent === 'Prop. Jorge Requena R.'));
  const tabs = await G(() => [...document.querySelectorAll('#m-gis .tabs button')].map(b => b.dataset.tab));
  ok('R2', 'Las 8 pestañas anteriores siguen y se agregan 5 (lyr, cmp, proy, exp, cfg)', ['resumen', 'filtros', 'tabla', 'dist', 'dibujo', 'capas', 'sat', 'dw', 'lyr', 'cmp', 'proy', 'exp', 'cfg'].every(t => tabs.includes(t)) && tabs.length === 13, tabs.join(','));
  ok('R3', 'Cada pestaña abre su panel (13/13; «Buscar capas» abre Capas activas)', await G(() => [...document.querySelectorAll('#m-gis .tabs button')].every(b => { b.click(); return document.querySelector('#p-' + (b.dataset.tab === 'capas' ? 'lyr' : b.dataset.tab)).classList.contains('on') && document.querySelectorAll('#m-gis .panel.on').length === 1; })));
  await G(() => document.querySelector('#btnSample').click()); await page.waitForTimeout(1500);
  const nfe = await G(() => GISB_TEST.S.feats.length); ok('R4', 'Datos de ejemplo cargados', nfe === 10, nfe + ' predios');
  ok('R5', 'Módulos del riel siguen operativos (Ejecutivo, Operaciones, IA, Usuarios)', await G(() => ['dash', 'ops', 'ia', 'users', 'gis'].every(m => { GISB_TEST.showMod(m); return document.querySelector('#m-' + m).classList.contains('on'); })));
  const pGeo = await dl(() => document.querySelector('#btnExpGeo').click());
  const gj = JSON.parse(fs.readFileSync(pGeo, 'utf8')); ok('R6', 'Exportación GeoJSON existente (pestaña Filtros) sigue válida', gj.type === 'FeatureCollection' && gj.features.length === 10, path.basename(pGeo));
  await G(() => { GISB_TEST.showMod('gis'); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'dw').click(); document.querySelector('#dwStats').click(); }); await page.waitForTimeout(300);
  ok('R7', 'Dynamic World sin conexión sigue sin inventar valores', /Conecte primero/.test(await toasts()) && (await G(() => document.querySelector('#dwStatsOut').textContent)) === '');

  // ---------- N: navegación por áreas ----------
  ok('N1', 'Seis áreas en orden: Explorar, Analizar, Comparar, Gestionar, Exportar, Configurar', (await G(() => [...document.querySelectorAll('#areaNav button')].map(b => b.lastChild.textContent.trim()).join(','))) === 'Explorar,Analizar,Comparar,Gestionar,Exportar,Configurar');
  const areaTabs = await G(() => GISB_TEST.AREAS.map(a => { document.querySelector(`#areaNav [data-area=${a.k}]`).click(); const vis = [...document.querySelectorAll('#m-gis .tabs button')].filter(b => !b.hidden).map(b => b.dataset.tab); const on = document.querySelector('#m-gis .tabs button.on').dataset.tab; return [a.k, vis.join('+'), on, vis.includes(on)]; }));
  ok('N2', 'Cada área muestra solo sus pestañas y abre una de ellas', areaTabs.every(x => x[3]) && areaTabs.find(x => x[0] === 'analizar')[1] === 'filtros+dist+sat+dw', JSON.stringify(areaTabs));
  ok('N3', 'Abrir una pestaña desde otra herramienta ajusta el área (Imágenes → Analizar)', await G(() => { document.querySelector('#areaNav [data-area=exportar]').click(); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'sat').click(); return GISB_TEST.TV.area === 'analizar' && !document.querySelector('.tabs [data-tab=sat]').hidden; }));
  ok('N4', 'ARIA: role=tab, una sola aria-selected=true, paneles role=tabpanel enlazados', await G(() => { const bs = [...document.querySelectorAll('#m-gis .tabs button')]; const sel = bs.filter(b => b.getAttribute('aria-selected') === 'true'); return bs.every(b => b.getAttribute('role') === 'tab' && document.getElementById(b.getAttribute('aria-controls'))?.getAttribute('role') === 'tabpanel') && sel.length === 1 && sel[0].classList.contains('on'); }));
  await page.focus('#m-gis .tabs button[data-tab=sat]'); await page.keyboard.press('ArrowRight');
  ok('N5', 'Teclado: flecha derecha pasa a la pestaña visible siguiente (Imágenes → Dynamic World)', await G(() => document.activeElement.dataset.tab === 'dw' && document.querySelector('#p-dw').classList.contains('on')));
  await page.keyboard.press('Alt+3'); await page.waitForTimeout(100);
  ok('N6', 'Alt+3 abre el área Comparar', await G(() => GISB_TEST.TV.area === 'comparar' && document.querySelector('#p-cmp').classList.contains('on')));
  await G(() => { GISB_TEST.cfgRender(); const c = document.querySelector('#p-cfg [data-c=all]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  ok('N7', 'Configurar › «todas las pestañas» muestra las 13 sin áreas, y se puede volver', await G(() => { const a = [...document.querySelectorAll('#m-gis .tabs button')].every(b => !b.hidden) && getComputedStyle(document.querySelector('#areaNav')).display === 'none'; const c = document.querySelector('#p-cfg [data-c=all]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); return a && getComputedStyle(document.querySelector('#areaNav')).display !== 'none'; }));

  // ---------- P: panel redimensionable ----------
  const pw = await G(async () => { const m0 = GISB_TEST.map.getSize().x; GISB_TEST.setSideW(600); await new Promise(r => setTimeout(r, 400)); const w = document.querySelector('#side').getBoundingClientRect().width, m1 = GISB_TEST.map.getSize().x; GISB_TEST.setSideW(100); const wMin = document.querySelector('#side').getBoundingClientRect().width; return { w, wMin, m0, m1, st: localStorage.getItem('tp4_side_w') }; });
  ok('P1', 'Ancho del panel ajustable (600 px), mínimo 300 px y el mapa se redimensiona', Math.round(pw.w) === 600 && Math.round(pw.wMin) === 300 && pw.m1 < pw.m0, JSON.stringify(pw));
  await page.focus('#sideGrip'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  ok('P2', 'Separador accesible: flechas cambian el ancho (+40 px) y queda guardado', await G(() => Math.round(document.querySelector('#side').getBoundingClientRect().width) === 340 && localStorage.getItem('tp4_side_w') === '340'));
  const gb = await page.locator('#sideGrip').boundingBox(); await page.mouse.move(gb.x + 4, gb.y + 300); await page.mouse.down(); await page.mouse.move(gb.x + 154, gb.y + 300, { steps: 5 }); await page.mouse.up();
  ok('P3', 'Arrastre con el ratón del separador (+150 px)', await G(() => Math.abs(document.querySelector('#side').getBoundingClientRect().width - 490) <= 6), await G(() => document.querySelector('#side').getBoundingClientRect().width));
  await page.dblclick('#sideGrip'); ok('P4', 'Doble clic restablece 410 px', await G(() => Math.round(document.querySelector('#side').getBoundingClientRect().width) === 410));
  await page.keyboard.press('Alt+0'); await page.waitForTimeout(300); const col = await G(() => document.body.classList.contains('collapsed')); await page.keyboard.press('Alt+0'); await page.waitForTimeout(300);
  ok('P5', 'Alt+0 oculta y muestra el panel (espacio para el mapa)', col && !(await G(() => document.body.classList.contains('collapsed'))));

  // ---------- U: búsqueda universal ----------
  const cs = await G(() => { const f = q => GISB_TEST.cmdSearch(q).map(r => r.g + ':' + r.t); return { ndvi: f('ndvi'), capas: f('capas activas'), bio: f('biobio'), infor: f('industria'), cort: f('cortina'), lugar: f('Santa Juana') }; });
  ok('U1', 'Búsqueda universal encuentra índices, herramientas nuevas, regiones, capas del mapa y lugares', cs.ndvi.some(x => x.startsWith('Índice:Índice NDVI')) && cs.capas.some(x => /Capas activas/.test(x)) && cs.bio.some(x => x === 'Lugar:Región de Biobío') && cs.infor.some(x => x.startsWith('Capa en el mapa:Industria')) && cs.cort.some(x => /cortina/i.test(x)) && cs.lugar.some(x => /OpenStreetMap/.test(x)) && cs.lugar.some(x => x.startsWith('Asistente')), JSON.stringify(cs).slice(0, 380));
  await page.keyboard.press('Control+k'); await page.keyboard.type('mapas sincronizados'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok('U2', 'Ctrl+K → «mapas sincronizados» → Enter abre Comparar', await G(() => document.querySelector('#p-cmp').classList.contains('on')));

  // ---------- L: capas activas ----------
  await G(() => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'lyr').click());
  let names = await G(() => [...document.querySelectorAll('#lyrList .lyr b')].map(b => b.textContent));
  ok('L1', 'Lista la cobertura cargada y la capa INFOR', names.some(n => /ejemplo|Ejemplo|predios/i.test(n)) && names.some(n => /Industria Forestal/.test(n)), names.join(' | '));
  const vis = await G(async () => { const r = () => [...document.querySelectorAll('#lyrList .lyr')].find(x => /Industria/.test(x.textContent)); const c = r().querySelector('[data-lv]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(x => setTimeout(x, 350)); const a = [document.querySelector('#indOn').checked]; const off = !GISB_TEST.lyrEntries().find(e => e.id === 'infor').vis(); const c2 = r().querySelector('[data-lv]'); c2.checked = true; c2.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(x => setTimeout(x, 350)); return { indOnAfterOff: a[0], off, on: GISB_TEST.lyrEntries().find(e => e.id === 'infor').vis(), indOn: document.querySelector('#indOn').checked }; });
  ok('L2', 'Ocultar/mostrar INFOR desde Capas activas sincroniza el control del mapa', vis.indOnAfterOff === false && vis.off && vis.on && vis.indOn, JSON.stringify(vis));
  const op = await G(() => { const r = document.querySelector('#lyrList .lyr [data-lo]'); r.value = 40; r.dispatchEvent(new Event('input', { bubbles: true })); return [GISB_TEST.S.opac, document.querySelector('#rngOp').value]; });
  ok('L3', 'Opacidad de la cobertura = control existente (#rngOp) y estado S.opac', op[0] === 0.4 && op[1] === '40', JSON.stringify(op));
  await G(() => { const c = [...document.querySelectorAll('#lyrList .lyr')][0].querySelector('[data-lv]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); });
  ok('L4', 'Ocultar la cobertura la quita del mapa y volver a mostrarla la repone', await G(async () => { const a = !GISB_TEST.map.hasLayer(GISB_TEST.gLayer); const c = [...document.querySelectorAll('#lyrList .lyr')][0].querySelector('[data-lv]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); return a && GISB_TEST.map.hasLayer(GISB_TEST.gLayer); }));
  await G(() => { GISB_TEST.addDrawItem('Polygon', [[-37.30, -72.52], [-37.30, -72.48], [-37.33, -72.48], [-37.33, -72.52]], { name: 'Rodal prueba' }); GISB_TEST.addDrawItem('Point', [[-37.31, -72.50]], { name: 'Punto =CMD()' }); });
  await page.waitForTimeout(500);
  names = await G(() => [...document.querySelectorAll('#lyrList .lyr b')].map(b => b.textContent));
  ok('L5', 'Un dibujo nuevo aparece solo en Capas activas (sincronía con el mapa)', names.includes('Dibujos'), names.join(' | '));
  await G(() => [...document.querySelectorAll('#lyrList .lyr')].find(x => /Dibujos/.test(x.textContent)).querySelector('[data-la=attrs]').click());
  ok('L6', 'Atributos de Dibujos en tabla (2 filas) y filtro por texto', await G(async () => { const d = document.querySelector('#tvDlg'); const n0 = d.querySelectorAll('#dlgB tr').length; d.querySelector('#dlgQ').value = 'rodal'; d.querySelector('#dlgQ').dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); const n1 = d.querySelectorAll('#dlgB tr').length; d.close(); return d.open === false && n0 === 2 && n1 === 1; }));
  // Capa buscada simulada (misma estructura que crea la pestaña Buscar capas)
  await G(() => { const T = GISB_TEST, fc = { type: 'FeatureCollection', features: [1, 2, 3, 4, 5].map(i => ({ type: 'Feature', properties: { name: 'Planta ' + i, tipo: i % 2 ? 'aserradero' : 'astillas' }, geometry: { type: 'Point', coordinates: [-72.5 + i * 0.01, -37.3] } })) };
    const L0 = { id: 901, rid: 'x', name: 'Plantas simuladas', color: '#7b3fa0', on: true, op: 0.85, demo: true, fc }; L0.layer = L.geoJSON(fc, { pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 6 }) }).addTo(T.map); T.QS.layers.push(L0); });
  await page.waitForTimeout(400);
  await G(() => [...document.querySelectorAll('#lyrList .lyr')].find(x => /Plantas simuladas/.test(x.textContent)).querySelector('[data-la=attrs]').click());
  const flt = await G(async () => { const d = document.querySelector('#tvDlg'); d.querySelector('#dlgF').value = 'tipo'; d.querySelector('#dlgQ').value = 'aserr'; d.querySelector('#dlgQ').dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 300)); d.querySelector('[data-dm]').click(); const L0 = GISB_TEST.QS.layers.find(l => l.id === 901); const a = L0.layer.getLayers().length; d.querySelector('[data-dr]').click(); const b = L0.layer.getLayers().length; d.close(); return [a, b]; });
  ok('L7', 'Filtro de atributos aplicado al mapa (3 de 5) y quitado (5)', flt[0] === 3 && flt[1] === 5, JSON.stringify(flt));
  const ras = await G(async () => { const T = GISB_TEST, m = T.map; const ov = L.imageOverlay('data:image/gif;base64,R0lGODlhAQABAAAAACw=', [[-37.4, -72.6], [-37.2, -72.4]], { pane: 'satPane' }).addTo(m); T.lyrRender(true); await new Promise(r => setTimeout(r, 350));
    const row = () => [...document.querySelectorAll('#lyrList .lyr')].find(x => /Escena satelital/.test(x.textContent)); if (!row()) return 'sin fila';
    const z0 = m.getPane('satPane').style.zIndex; row().querySelector('[data-la=up]').click(); const z1 = m.getPane('satPane').style.zIndex;
    const c = row().querySelector('[data-lv]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); const hid = m.getPane('satPane').style.display === 'none';
    const ov2 = L.imageOverlay('data:image/gif;base64,R0lGODlhAQABAAAAACw=', [[-37.4, -72.6], [-37.2, -72.4]], { pane: 'satPane' }).addTo(m); const back = m.getPane('satPane').style.display === '';
    const r2 = row().querySelector('[data-lo]'); r2.value = 50; r2.dispatchEvent(new Event('input', { bubbles: true })); const opv = m.getPane('satPane').style.opacity;
    m.removeLayer(ov); m.removeLayer(ov2); return { z0, z1, hid, back, opv }; });
  ok('L8', 'Ráster: orden (▲ sube z-index), ocultar grupo, reaparición automática al agregar una capa nueva y opacidad', ras.z1 > ras.z0 && ras.hid && ras.back && ras.opv === '0.5', JSON.stringify(ras));
  await G(() => { const r = [...document.querySelectorAll('#lyrList .lyr')].find(x => /Industria/.test(x.textContent)); r.querySelector('[data-la=leg]').click(); });
  ok('L9', 'Leyenda dinámica de INFOR (5 categorías)', await G(() => [...document.querySelectorAll('#lyrList .lyr')].find(x => /Industria/.test(x.textContent)).querySelectorAll('.leg i').length === 5));
  await shot('01_capas_activas');

  // ---------- C: comparador ----------
  await G(() => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'cmp').click()); await page.waitForTimeout(800);
  const wbo = await G(() => [...document.querySelectorAll('#swSrc option[value^="wb:"]')].map(o => o.textContent));
  ok('C1', 'Wayback (catálogo simulado con la forma real): fechas válidas listadas, host no oficial descartado', wbo.length === 2 && wbo[0].includes('2026-02-26') && !wbo.some(x => x.includes('2020-01-01')), wbo.join(' | '));
  await G(() => { const s = document.querySelector('#swSrc'); s.value = 'wb:10'; document.querySelector('#swOn').click(); }); await page.waitForTimeout(400);
  const sw = await G(() => ({ clip: GISB_TEST.map.getPane('tvSwPane').style.clipPath, bar: getComputedStyle(document.querySelector('#tvSwBar')).display, lab: [...document.querySelectorAll('.tvSwLab')].map(x => x.textContent), tiles: GISB_TEST.map.getPane('tvSwPane').querySelectorAll('img').length }));
  ok('C2', 'Cortina activa: capa Wayback 2014 recortada a la derecha, barra y rótulos visibles', /polygon/.test(sw.clip) && sw.bar === 'block' && sw.lab.includes('Esri Wayback 2014-02-20') && sw.tiles > 0, JSON.stringify(sw).slice(0, 300));
  await shot('02_cortina');
  const x0 = await G(() => GISB_TEST.TV.sw.x); await page.focus('#tvSwBar'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  ok('C3', 'Cortina con teclado (← mueve 40 px)', (await G(() => GISB_TEST.TV.sw.x)) === x0 - 40);
  await G(() => document.querySelector('#swOff').click());
  ok('C4', 'Quitar cortina limpia el recorte y la capa', await G(() => GISB_TEST.map.getPane('tvSwPane').style.clipPath === '' && !GISB_TEST.TV.sw && GISB_TEST.map.getPane('tvSwPane').querySelectorAll('img').length === 0));
  await G(() => { document.querySelector('#syB').value = 'topo'; document.querySelector('#syOn').click(); }); await page.waitForTimeout(500);
  const sy = await G(async () => { const T = GISB_TEST; T.map.setView([-37.0, -72.9], 11, { animate: false }); await new Promise(r => setTimeout(r, 200)); const b = T.TV.mapB, c = b.getCenter(); const r1 = [Math.abs(c.lat + 37) < 1e-6, Math.abs(c.lng + 72.9) < 1e-6, b.getZoom() === 11]; b.setView([-36.8, -73.0], 12, { animate: false }); await new Promise(r => setTimeout(r, 200)); const a = T.map.getCenter(); return { r1, back: [Math.abs(a.lat + 36.8) < 1e-6, T.map.getZoom() === 12], vis: getComputedStyle(document.querySelector('#mapB')).display, vec: T.TV.mapBVec.getLayers().length }; });
  ok('C5', 'Mapas sincronizados en ambos sentidos (centro y zoom) y dibujos repetidos a la derecha', sy.r1.every(Boolean) && sy.back.every(Boolean) && sy.vis === 'block' && sy.vec >= 1, JSON.stringify(sy));
  await shot('03_mapas_sincronizados');
  await G(() => document.querySelector('#syOff').click()); ok('C6', 'Cerrar mapas sincronizados', await G(() => !document.body.classList.contains('tvsync')));
  // v6.4.1: mapas sincronizados con una fecha Wayback (antes: panel indefinido → «reading 'appendChild'» y mapa derecho en blanco)
  const nErr0 = errs.length;
  const syWb = await G(async () => { const s = document.querySelector('#syB'); const o = [...s.options].find(o => /^wb:/.test(o.value)); if (!o) return { sin: true }; s.value = o.value; GISB_TEST.syOn(); await new Promise(r => setTimeout(r, 300)); GISB_TEST.map.setZoom(GISB_TEST.map.getZoom() + 1, { animate: false }); GISB_TEST.map.invalidateSize(); await new Promise(r => setTimeout(r, 300));
    const b = GISB_TEST.TV.mapBBase; const r = { lab: GISB_TEST.TV.mapBLab.textContent, pane: b.options.pane, enDom: !!(b._container && document.getElementById('mapB').contains(b._container)), teselas: document.querySelectorAll('#mapB .leaflet-tile').length }; document.querySelector('#syOff').click(); return r; });
  ok('C6b', 'Mapas sincronizados con fecha Wayback: la capa se dibuja en el mapa derecho y no hay error de JavaScript', /Wayback/.test(syWb.lab) && syWb.pane === 'tilePane' && syWb.enDom && syWb.teselas > 0 && errs.length === nErr0, JSON.stringify(syWb) + ' errores nuevos=' + (errs.length - nErr0));
  const mtErr = await G(async () => { const o = []; for (const a of [{ a: '2026-05', b: '2025-01', idx: 'NDVI', area: 'view' }, { a: '2025-01', b: '2099-01', idx: 'NDVI', area: 'view' }, { a: '2025-01', b: '2026-01', idx: 'NDVI', area: 'sel' }]) { try { GISB_TEST.S.sel.clear(); await GISB_TEST.mtRun(a); o.push('sin error'); } catch (e) { o.push(e.message); } } return o; });
  ok('C7', 'Multitemporal valida fechas invertidas, futuras y área sin selección', /anterior/.test(mtErr[0]) && /futuro/.test(mtErr[1]) && /seleccionados/.test(mtErr[2]), mtErr.join(' / '));

  await G(() => { GISB_TEST.addDrawItem('Polygon', [[-37.20, -72.62], [-37.20, -72.58], [-37.23, -72.58], [-37.23, -72.62]], { name: 'Rodal multitemporal' }); });
  const mt = await G(async () => { try { await GISB_TEST.mtRun({ area: 'draw', a: '2025-01', b: '2026-01', idx: 'EVI' }); } catch (e) { return 'error: ' + e.message; } return { out: document.querySelector('#mtOut').textContent, aoi: GISB_TEST.SAT.aoi.src, M: GISB_TEST.TV.lastMT }; });
  ok('C8', 'Multitemporal EVI 2025-01 → 2026-01 sobre el polígono: usa ese polígono, calcula Δ y, sin red, rotula EJEMPLO', mt.aoi === 'Polígono dibujado: Rodal multitemporal' && /EJEMPLO/.test(mt.out) && /Δ medio/.test(mt.out) && mt.M && mt.M.idx === 'EVI' && mt.M.n > 0 && /no indican por sí solas la causa/.test(mt.out), JSON.stringify(mt).slice(0, 300));
  await shot('03b_multitemporal');
  // ---------- A: asistente GIS ----------
  const parsed = await G(() => GISB_TEST.TV && ['Busca plantaciones forestales en Biobío', 'Calcula el NDVI de este polígono', 'Compara el NDVI entre 2025-01 y 2026-01', 'Exporta el resultado a GeoJSON', 'Ir a Los Ángeles', 'Mide el área del polígono', 'Oculta la capa Industria Forestal', 'Guarda el proyecto como Temporada 2026', 'compara la cobertura de suelo entre enero 2024 y enero 2025', 'transparencia 40% capa Dibujos', 'hola, ¿qué tal?'].map(q => { const P = GISB_TEST.asParse(q); return P ? P.intent : null; }));
  ok('A1', 'Interpreta las 10 peticiones de ejemplo con la herramienta correcta y no inventa una para «hola»', JSON.stringify(parsed) === JSON.stringify(['Buscar capas geográficas', 'Calcular NDVI', 'Comparar dos fechas', 'Exportar datos', 'Ir a un lugar', 'Medir área y perímetro', 'Ocultar capa', 'Guardar proyecto', 'Comparar dos fechas', 'Cambiar opacidad de capa', null]), JSON.stringify(parsed));
  const cmpP = await G(() => { const P = GISB_TEST.asParse('compara el ndvi entre marzo de 2025 y marzo 2026 del polígono'); return P.params.map(p => p.n + '=' + p.v + (p.ok ? '' : '✗')); });
  ok('A2', 'Extrae parámetros: meses en texto, índice y área', cmpP.includes('Fechas=2025-03 → 2026-03') && cmpP.includes('Indicador=NDVI') && cmpP.some(x => x.startsWith('Área=Polígono dibujado')), cmpP.join(' | '));
  await G(() => GISB_TEST.showMod('ia'));
  const runA = async q => { await G(q => { document.querySelector('#asQ').value = q; document.querySelector('#asForm').requestSubmit(); }, q); await page.waitForTimeout(150); return G(() => ({ dis: document.querySelector('#asGo')?.disabled, plan: document.querySelector('#asOut').textContent })); };
  await G(() => GISB_TEST.S.sel.clear());
  let st = await runA('mide el área del predio seleccionado');
  ok('A3', 'Sin predio seleccionado el plan marca ✗ y «Ejecutar» queda deshabilitado (no ejecuta a ciegas)', st.dis === true && /No hay predios seleccionados/.test(st.plan), st.plan.slice(0, 200));
  await G(() => { GISB_TEST.S.sel.add(3); });
  st = await runA('mide el área del predio seleccionado'); await G(() => document.querySelector('#asGo').click()); await page.waitForTimeout(400);
  const mres = await G(() => ({ t: document.querySelector('#asRes').textContent, ha: GISB_TEST.S.area[3] }));
  const haTxt = mres.t.match(/([\d.]+,\d+) ha/); const haVal = haTxt ? +haTxt[1].replace(/\./g, '').replace(',', '.') : NaN;
  ok('A4', 'Medir área del predio: resultado coincide con la superficie calculada de la cobertura', Math.abs(haVal - mres.ha) / mres.ha < 0.001, mres.t.slice(0, 160) + ' · S.area=' + mres.ha);
  await runA('Oculta la capa Industria Forestal'); await G(() => document.querySelector('#asGo').click()); await page.waitForTimeout(400);
  ok('A5', '«Oculta la capa Industria Forestal» la oculta de verdad', await G(() => !document.querySelector('#indOn').checked && !GISB_TEST.lyrEntries().find(e => e.id === 'infor').vis()));
  await runA('muestra la capa industria forestal'); await G(() => document.querySelector('#asGo').click()); await page.waitForTimeout(400);
  ok('A6', '«Muestra la capa…» la vuelve a mostrar', await G(() => document.querySelector('#indOn').checked));
  await runA('Ir a Los Ángeles'); await G(() => document.querySelector('#asGo').click()); await page.waitForTimeout(700);
  const ctr = await G(() => GISB_TEST.map.getCenter());
  ok('A7', '«Ir a Los Ángeles» geocodifica (Nominatim simulado) y centra el mapa; solo envía el nombre', Math.abs(ctr.lat + 37.47) < 0.05 && Math.abs(ctr.lng + 72.355) < 0.05 && nomin.length === 1 && /q=Los%20%C3%81ngeles/.test(nomin[0]), nomin[0]);
  await runA('Exporta el resultado a GeoJSON');
  const pRes = await dl(() => document.querySelector('#asGo').click());
  const rj = JSON.parse(fs.readFileSync(pRes, 'utf8'));
  ok('A8', '«Exporta el resultado a GeoJSON» descarga un GeoJSON válido del último resultado disponible', rj.type === 'FeatureCollection' && rj.features.length > 0, path.basename(pRes) + ' · ' + rj.features.length + ' elementos');
  await runA('Guarda el proyecto como Temporada 2026'); await G(() => document.querySelector('#asGo').click()); await page.waitForTimeout(800);
  ok('A9', '«Guarda el proyecto como Temporada 2026» lo guarda en IndexedDB', await G(async () => (await GISB_TEST.idbAll('prj')).some(p => p.name === 'Temporada 2026')));
  st = await runA('hola, ¿qué tal?');
  ok('A10', 'Petición no reconocida: lo dice y lista lo que sabe hacer (sin chatbot decorativo)', /No reconocí una operación GIS/.test(st.plan));
  // Índice de un polígono con escenas de EJEMPLO (sin red: STAC no disponible → la app usa escenas sintéticas rotuladas)
  await runA('Calcula el NDVI de este polígono'); await G(() => document.querySelector('#asGo').click());
  await page.waitForFunction(() => /Ejecutando/.test(document.querySelector('#asRes').textContent) === false, null, { timeout: 120000 });
  const ndvi = await G(() => ({ r: document.querySelector('#asRes').textContent, aoi: GISB_TEST.SAT.aoi && GISB_TEST.SAT.aoi.src }));
  ok('A11', '«Calcula el NDVI de este polígono»: usa el último polígono como área y ejecuta el asistente de Imágenes (sin red → rotula EJEMPLO, no inventa datos reales)', /Rodal (prueba|multitemporal)/.test(ndvi.aoi || '') && /EJEMPLO|ejemplo|No hay|sin/i.test(ndvi.r), (ndvi.aoi || '') + ' · ' + ndvi.r.slice(0, 220));
  await G(() => GISB_TEST.showMod('gis')); await shot('04_tras_asistente');

  // ---------- PR: proyectos ----------
  const pr = await G(async () => { const T = GISB_TEST; await T.prjSave('Proyecto A'); await T.prjSave('Proyecto A'); const P = await T.idbAll('prj'); const p = P.find(x => x.name === 'Proyecto A'); return { nv: p.versions.length, v: p.versions[0].v, hasDraw: p.versions[0].data.draw.features.length, sel: p.versions[0].data.cover.sel }; });
  ok('PR1', 'Guardar dos veces crea versiones (v2) con dibujos y selección', pr.nv === 2 && pr.v === 2 && pr.hasDraw === 3 && pr.sel.includes(3), JSON.stringify(pr));
  const pfile = await dl(async () => { [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'exp').click(); await new Promise(r => setTimeout(r, 100)); document.querySelector('#expList [data-x=prj]').click(); });
  const pd = JSON.parse(fs.readFileSync(pfile, 'utf8'));
  ok('PR2', 'Exportar proyecto: archivo .terravista.json con esquema y versión', pd.schema === 'terravista-proyecto' && pd.version === 1 && pd.view && pd.draw.features.length === 3 && !/ai_url|token|clave/i.test(JSON.stringify(pd)), path.basename(pfile));
  const chk = await G(d => { const T = GISB_TEST, r = []; const t = x => { try { T.prjCheck(x); return 'aceptado'; } catch (e) { return 'rechazado'; } };
    r.push(t(d)); r.push(t({ ...d, schema: 'otro' })); r.push(t({ ...d, version: 9 })); r.push(t({ ...d, view: { lat: 200, lng: 0, z: 5 } }));
    r.push(t({ ...d, draw: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [500, 0] } }] } }));
    r.push(t({ ...d, aoi: { src: 'x', geom: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1]]] } } })); return r; }, pd);
  ok('PR3', 'Importación validada: acepta el válido; rechaza esquema, versión, vista, coordenadas y área inválidos', chk.join(',') === 'aceptado,rechazado,rechazado,rechazado,rechazado,rechazado', chk.join(','));
  const ap = await G(async d => { const T = GISB_TEST; T.map.setView([-36, -71], 6, { animate: false }); T.S.sel.clear(); const before = T.DRAW.items.length; const notes = await T.prjApply(d); const c = T.map.getCenter(); return { notes, z: T.map.getZoom(), c: [c.lat, c.lng], view: d.view, sel: [...T.S.sel], draws: T.DRAW.items.length - before }; }, pd);
  ok('PR4', 'Abrir proyecto restaura vista, selección (misma cobertura) y dibujos', ap.z === pd.view.z && Math.abs(ap.c[0] - pd.view.lat) < 1e-4 && ap.sel.includes(3) && ap.draws === 3, JSON.stringify(ap).slice(0, 300));
  await G(() => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'proy').click()); await page.waitForTimeout(500);
  ok('PR5', 'Panel Proyectos lista proyectos con selector de versiones', await G(() => document.querySelectorAll('#prjList .tvprj').length >= 2 && document.querySelector('#prjList [data-pv]').options.length >= 1));
  await G(() => document.querySelector('#aoiKeep').click()); await page.waitForTimeout(600);
  ok('PR6', 'Guardar área de interés con nombre y reutilizarla en Imágenes', await G(async () => { const r = [...document.querySelectorAll('#aoiList .tvprj')].find(x => /Área de prueba/.test(x.textContent)); if (!r) return false; r.querySelector('[data-ai=sat]').click(); await new Promise(x => setTimeout(x, 300)); return GISB_TEST.SAT.aoi && GISB_TEST.SAT.aoi.src === 'Área de prueba'; }));
  await shot('05_proyectos');

  // ---------- E: exportaciones ----------
  await G(() => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'exp').click());
  const tf = await G(() => { const S = GISB_TEST.S, f = S.fields.find(k => S.types[k] === 'text'); S.feats[0].properties[f] = '=HYPERLINK("http://x","clic")'; S.feats[1].properties[f] = '-37,5'; S.sel = new Set([0, 1, 2]); GISB_TEST.refreshStyles && GISB_TEST.refreshStyles(); return f; });
  const pk = await dl(() => document.querySelector('#expList [data-x="p:kml"]').click()); const kml = fs.readFileSync(pk, 'utf8');
  const kmlOk = await G(t => { const d = new DOMParser().parseFromString(t, 'application/xml'); return !d.querySelector('parsererror') && d.getElementsByTagName('Placemark').length; }, kml);
  ok('E1', 'Predios a KML: XML bien formado, 3 Placemark (selección), coordenadas lon,lat', kmlOk === 3 && /-72\.\d+,-3[67]\.\d+,0/.test(kml), path.basename(pk));
  const pc = await dl(() => document.querySelector('#expList [data-x="p:csv"]').click()); const csv = fs.readFileSync(pc, 'utf8').replace(/^\uFEFF/, '');
  const lines = csv.trim().split(/\r?\n/), head = lines[0].split(';');
  ok('E2', 'CSV con centroide y UTM (huso, este, norte)', ['centroide_lat', 'centroide_lon', 'utm_huso_wgs84', 'utm_este_m', 'utm_norte_m'].every(h => head.includes(h)) && lines.length === 4, head.slice(-5).join(';'));
  const iL = head.indexOf('centroide_lat'), iO = head.indexOf('centroide_lon'), iE = head.indexOf('utm_este_m'), iN = head.indexOf('utm_norte_m'), iZ = head.indexOf('utm_huso_wgs84');
  const r1 = lines[1].split(';'); const lat = +r1[iL].replace(',', '.'), lon = +r1[iO].replace(',', '.');
  fs.writeFileSync('/tmp/utmchk.txt', `${lon} ${lat}\n`);
  const pyU = require('child_process').execSync(`python3 -c "from pyproj import Transformer as T;import sys;lo,la=map(float,open('/tmp/utmchk.txt').read().split());z=int((lo+180)//6)+1;e,n=T.from_crs(4326,32700+z,always_xy=True).transform(lo,la);print(z,round(e),round(n))"`).toString().trim().split(' ');
  ok('E3', 'UTM del CSV = pyproj (EPSG:327xx) al metro', r1[iZ] === pyU[0] + 'S' && Math.abs(+r1[iE] - +pyU[1]) <= 1 && Math.abs(+r1[iN] - +pyU[2]) <= 1, `app ${r1[iZ]} ${r1[iE]} ${r1[iN]} · pyproj ${pyU.join(' ')}`);
  const pco = await dl(() => document.querySelector('#expList [data-x="p:csvorig"]').click()); const csvo = fs.readFileSync(pco, 'utf8');
  ok('E4', 'Seguridad CSV: «=HYPERLINK…» sale con apóstrofo (no se ejecuta en Excel); «-37,5» se mantiene', /'=HYPERLINK/.test(csvo) && !/;=HYPERLINK/.test(csvo) && /;-37,5/.test(csvo), (csvo.match(/.{0,8}HYPERLINK.{0,10}/) || [''])[0]);
  ok('E5', 'Validación tras exportar: muestra CRS, extensión y conteos', await G(() => /EPSG:4326/.test(document.querySelector('#expValid').textContent) && /extensión/.test(document.querySelector('#expValid').textContent)));
  const vt = await G(() => { const V = GISB_TEST.tvValidateFC; const poly = c => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [c] } });
    return { ok: V({ type: 'FeatureCollection', features: [poly([[-72, -37], [-71.9, -37], [-71.9, -36.9], [-72, -37]])] }).ok,
      open: V({ type: 'FeatureCollection', features: [poly([[-72, -37], [-71.9, -37], [-71.9, -36.9], [-72, -36.95]])] }).openRing,
      bad: V({ type: 'FeatureCollection', features: [poly([[-272, -37], [-71.9, -37], [-71.9, -36.9], [-272, -37]])] }).badCoord,
      kink: V({ type: 'FeatureCollection', features: [poly([[-72, -37], [-71.9, -36.9], [-71.9, -37], [-72, -36.9], [-72, -37]])] }).kinks,
      nul: V({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: null }] }).nullGeom,
      refuse: (() => { try { GISB_TEST.tvExportFC({ type: 'FeatureCollection', features: [poly([[-272, -37], [-71.9, -37], [-71.9, -36.9], [-272, -37]])] }, 'x', 'geojson'); return 'exportó'; } catch (e) { return 'rechazó'; } })() }; });
  ok('E6', 'Validador detecta anillo abierto, coordenada fuera de rango, autointersección, geometría nula y se niega a exportar coordenadas inválidas', vt.ok && vt.open === 1 && vt.bad >= 1 && vt.kink === 1 && vt.nul === 1 && vt.refuse === 'rechazó', JSON.stringify(vt));
  await G(() => { document.querySelector('#repName').value = 'Informe de prueba'; });
  const prep = await dl(() => document.querySelector('#repGo').click()); const rep = fs.readFileSync(prep, 'utf8');
  ok('E7', 'Informe HTML: nombre, área, fuentes, mapa SVG con norte y escala, limitaciones', /Informe de prueba/.test(rep) && /Área estudiada/.test(rep) && /<svg/.test(rep) && />N</.test(rep) && /Limitaciones metodológicas/.test(rep) && /Fuentes de datos/.test(rep) && /Prop\. Jorge Requena R\./.test(rep), path.basename(prep) + ' · ' + rep.length + ' bytes');
  await shot('06_exportar');

  // ---------- ACT: centro de actividad ----------
  const a1 = await G(async () => { try { await fetch('https://servicio.test/ruta/datos?token=SECRETO&sig=abc'); } catch (e) { } await new Promise(r => setTimeout(r, 300)); const h = GISB_TEST.ACT.hist.find(t => t.name === 'servicio.test'); return h ? { st: h.st, det: h.det, msg: h.msg } : null; });
  ok('ACT1', 'Las descargas de red quedan registradas con estado y sin la consulta (token/firmas no se muestran)', a1 && a1.st === 'error' && a1.det === 'GET /ruta/datos' && !/SECRETO/.test(JSON.stringify(a1)), JSON.stringify(a1));
  await G(() => { window.__p = fetch('https://lento.test/x').catch(e => e.name); }); await page.waitForTimeout(300);
  await G(() => GISB_TEST.actOpen(true)); await page.waitForTimeout(300);
  const canc = await G(async () => { const row = [...document.querySelectorAll('#actLive .actRow')].find(r => /lento\.test/.test(r.textContent)); if (!row) return 'sin fila'; row.querySelector('[data-actx]').click(); const r = await window.__p; await new Promise(x => setTimeout(x, 300)); return [r, GISB_TEST.ACT.hist.find(t => t.name === 'lento.test')?.st]; });
  ok('ACT2', 'Cancelar una descarga en curso desde el Centro de actividad (AbortError, estado «cancelada»)', Array.isArray(canc) && canc[0] === 'AbortError' && canc[1] === 'cancel', JSON.stringify(canc));
  await shot('07_actividad');
  const dup = await G(async () => { const T = GISB_TEST; let n = 0; const p1 = T.actRun('Tarea X', async () => { n++; await new Promise(r => setTimeout(r, 400)); }, { key: 'k1' }); const p2 = T.actRun('Tarea X', async () => { n++; }, { key: 'k1' }); await Promise.all([p1, p2]); return n; });
  ok('ACT3', 'Operaciones duplicadas bloqueadas (misma clave en curso → se ejecuta una vez)', dup === 1, 'ejecuciones=' + dup);
  await G(() => { document.querySelector('#actX').click(); });
  const errRec = await G(() => GISB_TEST.ACT.hist.some(t => t.kind === 'aviso' && /Conecte primero/.test(t.name)));
  ok('ACT4', 'Los avisos de error/advertencia quedan en el historial (R7 lo generó)', errRec);
  const csvA = await dl(() => document.querySelector('#actCsv').click());
  ok('ACT5', 'Historial exportable a CSV', /inicio;tipo;estado;operacion/.test(fs.readFileSync(csvA, 'utf8')));

  // ---------- CF: configuración ----------
  await G(() => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'cfg').click());
  ok('CF1', 'Configurar muestra memoria, almacenamiento local, cachés y atajos', await G(() => /Memoria JavaScript/.test(document.querySelector('#cfgBody').textContent) && /Atajos de teclado/.test(document.querySelector('#cfgBody').textContent)));
  await G(() => { localStorage.setItem('tp4_stac_prueba', 'x'); document.querySelector('#cfgBody [data-c=stac]').click(); });
  ok('CF2', 'Vaciar caché de búsquedas elimina solo tp4_stac_*', await G(() => localStorage.getItem('tp4_stac_prueba') === null && localStorage.getItem('tp4_side_w') !== null));
  await shot('08_configurar');

  // ---------- final ----------
  ok('Z1', 'Sin errores de JavaScript en toda la prueba', errs.length === 0, errs.join(' / '));
  ok('Z2', 'Sin violaciones de CSP ni de integridad (SRI)', !cons.some(c => /Content Security|integrity/i.test(c)), cons.filter(c => /Content Security|integrity/i.test(c)).join(' / '));
  const pass = results.filter(r => r.estado === 'APROBADA').length;
  console.log(`\n${pass}/${results.length} aprobadas`);
  fs.writeFileSync(path.join(outDir, 'resultado_e2e64.json'), JSON.stringify({ fecha: new Date().toISOString(), archivo: path.basename(file), aprobadas: pass, total: results.length, resultados: results }, null, 1));
  await browser.close();
})().catch(e => { console.error('ERROR', e); process.exit(1); });

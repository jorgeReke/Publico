
/* ---------- 22.6 Asistente GIS: lenguaje natural → herramienta real, con plan, validación y confirmación ---------- */
// Intérprete local de reglas (no requiere servicio externo ni claves). Si el Motor IA está configurado y la petición no
// corresponde a ninguna herramienta, se ofrece consultarlo (respuesta de texto rotulada como generada por IA).
const AS_EX = ['Busca plantaciones forestales en Biobío', 'Calcula el NDVI de este polígono', 'Compara el NDVI entre 2025-01 y 2026-01', 'Exporta el resultado a GeoJSON', 'Ir a Los Ángeles', 'Mide el área del predio seleccionado', 'Oculta la capa Industria Forestal', 'Guarda el proyecto como Temporada 2026'];
const AS_MES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
function asMonths(t) {
  const out = [];
  for (const m of t.matchAll(/\b(20\d\d)[-/](0?[1-9]|1[0-2])\b|\b(0?[1-9]|1[0-2])[-/](20\d\d)\b|\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+(?:de\s+|del\s+)?(20\d\d)\b|\b(?:ano|año)?\s*(20\d\d)\b/g)) {
    if (m[1]) out.push(`${m[1]}-${String(m[2]).padStart(2, '0')}`); else if (m[4]) out.push(`${m[4]}-${String(m[3]).padStart(2, '0')}`);
    else if (m[5]) out.push(`${m[6]}-${String(AS_MES[m[5]]).padStart(2, '0')}`); else if (m[7]) out.push(`${m[7]}-01`);
  }
  return [...new Set(out)];
}
function asArea(t) {
  if (/poligono|dibuj/.test(t)) return 'draw';
  if (/predio|seleccion/.test(t)) return 'sel';
  if (/vista|pantalla|mapa actual/.test(t)) return 'view';
  return S.sel.size ? 'sel' : DRAW.items.some(x => x.type === 'Polygon') ? 'draw' : 'view';
}
const AREA_TXT = { sel: 'predio(s) seleccionado(s)', draw: 'último polígono dibujado', view: 'vista actual del mapa' };
function asAreaCheck(k) { try { const a = tvAreaFromChoice(k); return { n: 'Área', v: a.src, ok: true, a }; } catch (e) { return { n: 'Área', v: AREA_TXT[k], ok: false, msg: e.message }; } }
function lastResultFC() {
  if (SAT.harvest && SAT.harvest.features.length) return ['Áreas cosechadas estimadas (último análisis de Imágenes)', SAT.harvest];
  if (DW.vecLyr.getLayers().length) return ['Polígonos de Dynamic World', groupFC(DW.vecLyr)];
  const L0 = QS.layers.filter(l => l.fc).slice(-1)[0]; if (L0) return ['Capa buscada «' + L0.name + '»', L0.fc];
  if (DRAW.items.length) return ['Dibujos', drawFC()];
  if (S.feats.length) { const idx = exportIdx(); return [S.sel.size ? 'Predios seleccionados' : 'Predios (filtrados)', { type: 'FeatureCollection', features: idx.map(i => ({ type: 'Feature', properties: { ...S.feats[i].properties, area_calc_ha: +S.area[i].toFixed(4) }, geometry: S.feats[i].geometry })) }]; }
  return [null, null];
}
async function asGeocode(q) {
  const t = norm(q).trim(); const R = REGIONS.find(r => r.re.test(t));
  if (R && /regi|^(biobio|bio bio|nuble|maule|araucania|los rios|los lagos)$/.test(t)) return { name: 'Región de ' + R.n, b: R.b };
  const j = await fetchJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=cl&q=${encodeURIComponent(q.slice(0, 120))}`, 10000, { headers: { 'Accept-Language': 'es' } });
  if (!Array.isArray(j) || !j.length) throw new Error(`No encontré «${q}» en OpenStreetMap (Chile).`);
  const x = j[0], bb = (x.boundingbox || []).map(Number);
  if (bb.length === 4 && bb.every(isFinite)) return { name: x.display_name, b: [bb[2], bb[0], bb[3], bb[1]] };
  const la = +x.lat, lo = +x.lon; if (!isFinite(la) || !isFinite(lo)) throw new Error('Respuesta de OpenStreetMap sin coordenadas.');
  return { name: x.display_name, b: [lo - 0.02, la - 0.02, lo + 0.02, la + 0.02] };
}
function asParse(q) {
  const t = norm(q).replace(/[¿?¡!.,;]/g, ' ').replace(/\s+/g, ' ').trim();
  const P = { q, t, params: [], data: [] };
  const idx = (t.match(/\b(ndvi|evi|gci|msavi|ndmi|nbr|savi|ibi)\b/) || [])[1];
  const fmtx = (t.match(/\b(geojson|kml|csv)\b/) || [])[1];
  // 1) exportar
  if (/\b(export|descarg|baj(a|ar)|guarda(r)? (el |los |la )?(resultado|capa|seleccion|predios|dibujos))/.test(t) && !/proyecto/.test(t)) {
    const f = fmtx || 'geojson'; let name, fc;
    if (/dibujo/.test(t)) [name, fc] = DRAW.items.length ? ['Dibujos', drawFC()] : ['Dibujos', null];
    else if (/predio|seleccion/.test(t)) { if (S.feats.length) { const ix = exportIdx(); name = S.sel.size ? 'Predios seleccionados' : 'Predios (filtrados)'; fc = { type: 'FeatureCollection', features: ix.map(i => ({ type: 'Feature', properties: { ...S.feats[i].properties, area_calc_ha: +S.area[i].toFixed(4) }, geometry: S.feats[i].geometry })) }; } else name = 'Predios'; }
    else if (/cosech/.test(t)) [name, fc] = SAT.harvest ? ['Áreas cosechadas estimadas', SAT.harvest] : ['Áreas cosechadas', null];
    else [name, fc] = lastResultFC();
    Object.assign(P, { intent: 'Exportar datos', tool: 'Exportar › ' + f.toUpperCase() + ' validado (EPSG:4326)' });
    P.params.push({ n: 'Formato', v: f.toUpperCase(), ok: true }, { n: 'Qué', v: name || 'último resultado', ok: !!fc, msg: fc ? '' : 'No hay nada que exportar todavía.' });
    if (fc) P.data.push({ n: 'Elementos', v: fmt(fc.features.length, 0), ok: fc.features.length > 0 });
    P.run = () => { const r = tvExportFC(fc, fileSafe(name || 'resultado'), f === 'csv' ? 'csv' : f); return r; };
    return P;
  }
  // 2) proyecto
  const pm = t.match(/\bguarda(r)?\s+(el\s+)?proyecto(\s+(como|llamado))?\s*(.*)$/);
  if (pm) { const nm = q.replace(/^.*?proyecto(\s+(como|llamado))?\s*/i, '').trim() || $('#prjName').value.trim() || 'Proyecto ' + new Date().toLocaleDateString('es-CL');
    Object.assign(P, { intent: 'Guardar proyecto', tool: 'Gestionar › Proyectos' }); P.params.push({ n: 'Nombre', v: nm.slice(0, 80), ok: true });
    P.run = async () => { const r = await prjSave(nm.slice(0, 80)); return `Proyecto «${esc(r.name)}» guardado (versión ${r.v}).`; }; return P; }
  // 3) comparar fechas
  if (/\b(compar|cambio|diferencia|antes y despues|evoluci)/.test(t) && (idx || /imagen|fecha|ndvi|cobertura|dynamic/.test(t))) {
    const ms = asMonths(t), k = asArea(t), A = asAreaCheck(k), ind = /dynamic|cobertura|uso de suelo/.test(t) ? 'DW' : (idx && idx !== 'ibi' ? idx.toUpperCase() : 'NDVI');
    Object.assign(P, { intent: 'Comparar dos fechas', tool: ind === 'DW' ? 'Comparar › multitemporal (Dynamic World)' : 'Comparar › multitemporal (Sentinel-2)' });
    P.params.push({ n: 'Indicador', v: ind, ok: true }, A);
    const ok2 = ms.length >= 2 && ms[0] < ms[1]; P.params.push({ n: 'Fechas', v: ms.length ? ms.join(' → ') : 'no indicadas', ok: ok2, msg: ok2 ? '' : 'Indique dos meses, por ejemplo «entre 2025-01 y 2026-01» o «enero 2025 y enero 2026».' });
    P.data.push({ n: 'Fuente', v: ind === 'DW' ? (DW.st === 'on' ? 'Earth Engine conectado' : 'requiere conectar Earth Engine') : 'Earth Search / Planetary Computer (en línea)', ok: ind !== 'DW' || DW.st === 'on' });
    P.run = async () => { await mtRun({ area: k, a: ms[0], b: ms[1], idx: ind }); return $('#mtOut').innerHTML; }; return P;
  }
  // 4) índice de un área
  if (idx || /\b(vigor|salud|estado)\b.*\b(predio|poligono|plantacion)/.test(t)) {
    const I = (idx || 'ndvi').toUpperCase(), k = asArea(t), A = asAreaCheck(k);
    Object.assign(P, { intent: `Calcular ${I}`, tool: 'Analizar › Imágenes satelitales (asistente «¿Cómo está hoy?»)' });
    P.params.push({ n: 'Índice', v: I, ok: !!IDX_BIZ[I], msg: IDX_BIZ[I] ? IDX_INFO[I] && IDX_INFO[I].f || '' : 'Índice no disponible' }, A);
    P.data.push({ n: 'Imagen', v: 'Sentinel-2 L2A más despejada de los últimos 30 días (lectura real)', ok: true });
    P.run = async () => { tvTab('sat'); setAOI(A.a); WIZ.src = 'draw'; wizSetIdx(I); /* primero la pestaña: al abrirse puede reaplicar la selección como área */ try { await wizAsk('hoy'); } finally { if (k !== 'draw') WIZ.src = null; } const c = $('#wizOut .wcard'); return c ? esc(tvStrip(c.innerHTML).slice(0, 600)) + '<br><span class="muted">Detalle, mapa y descargas en Imágenes satelitales.</span>' : 'Sin resultado.'; };
    return P;
  }
  // 5) medir
  if (/\b(mide|medir|calcula|cual es)\b.*\b(area|superficie|perimetro)\b/.test(t)) {
    const k = asArea(t), A = asAreaCheck(k); Object.assign(P, { intent: 'Medir área y perímetro', tool: 'Analizar › medición geodésica (Turf, elipsoide aproximado por esfera)' }); P.params.push(A);
    P.run = () => { const f = turf.feature(A.a.geom), ha = turf.area(f) / 1e4; let per = 0; for (const r of ringsOf(A.a.geom)) per += turf.length(turf.lineString(r)) * 1000;
      return `${esc(A.a.src)}: <b>${fmtHa(ha)}</b> · perímetro <b>${fmtDist(per)}</b>. <span class="muted">Cálculo geodésico esférico (error &lt; 0,1 % en Biobío respecto del elipsoide WGS84).</span>`; };
    return P;
  }
  // 6) capas: mostrar/ocultar/transparencia
  const lm = t.match(/\b(oculta|ocultar|apaga|apagar|quita|muestra|mostrar|enciende|encender|activa|activar)\b\s+(la\s+)?capa\s+(.+)$/) || t.match(/\b(transparencia|opacidad)\b.*?(\d{1,3})\s*%?\s*(?:a|en|de|para)?\s*(?:la\s+)?(?:capa\s+)?(.*)$/);
  if (lm) {
    const E = lyrEntries(), isOp = /transparencia|opacidad/.test(lm[1]), name = norm(isOp ? lm[3] : lm[3]).trim(), en = E.find(e => norm(e.name).includes(name) || name.includes(norm(e.name)));
    Object.assign(P, { intent: isOp ? 'Cambiar opacidad de capa' : (/oculta|apaga|quita/.test(lm[1]) ? 'Ocultar capa' : 'Mostrar capa'), tool: 'Explorar › Capas activas' });
    P.params.push({ n: 'Capa', v: en ? en.name : (name || '?'), ok: !!en, msg: en ? '' : 'No hay una capa con ese nombre en el mapa. Capas: ' + (E.map(e => e.name).join(', ') || 'ninguna') });
    if (isOp) { const v = Math.max(5, Math.min(100, +lm[2])); P.params.push({ n: 'Opacidad', v: v + ' %', ok: !!(en && en.setOp) }); P.run = () => { en.setOp(v / 100); lyrRender(); return `Opacidad de «${esc(en.name)}» en ${v} %.`; }; }
    else { const on = !/oculta|apaga|quita/.test(lm[1]); P.run = () => { en.setVis(on); lyrRender(); return `«${esc(en.name)}» ${on ? 'visible' : 'oculta'}.`; }; }
    return P;
  }
  // 7) ir a un lugar
  const gm = q.match(/^\s*(?:ir|ve|vamos|viaja|zoom|acercar?|centra(?:r)?|ubica(?:r)?|muestra(?:me)?|llevame|llévame)\b(?:\s+(?:a|al|en|hasta|sobre|el mapa en))?\s+(.+)$/i);
  if (gm && !/\bcapa|\bplantaci|\bimagen/.test(t)) {
    const place = gm[1].trim().replace(/^(la ciudad de|la comuna de|el sector de)\s+/i, '');
    Object.assign(P, { intent: 'Ir a un lugar', tool: 'Explorar › búsqueda geográfica (regiones locales u OpenStreetMap Nominatim)' }); P.params.push({ n: 'Lugar', v: place, ok: place.length >= 2 });
    P.data.push({ n: 'Servicio', v: 'OpenStreetMap Nominatim (se envía solo el nombre del lugar)', ok: true });
    P.run = async () => { const g = await asGeocode(place); map.fitBounds([[g.b[1], g.b[0]], [g.b[3], g.b[2]]], { maxZoom: 15 }); return `Mapa centrado en <b>${esc(g.name)}</b>.`; };
    return P;
  }
  // 8) Dynamic World / cobertura de suelo
  if (/dynamic world|cobertura de suelo|uso de suelo|cobertura del suelo/.test(t)) {
    const k = asArea(t), A = asAreaCheck(k); Object.assign(P, { intent: 'Superficie por clase de cobertura', tool: 'Analizar › Dynamic World' }); P.params.push(A);
    P.data.push({ n: 'Earth Engine', v: DW.st === 'on' ? 'conectado' : 'no conectado (requiere cuenta Google con Earth Engine)', ok: DW.st === 'on' });
    P.run = async () => { const r = $(`input[name=dwSrc][value="${k}"]`); if (r) { r.checked = true; r.dispatchEvent(new Event('change')); } tvTab('dw'); $('#dwStats').click(); return 'Consulta enviada a Earth Engine: el resultado aparece en Dynamic World › Superficies por clase.'; };
    return P;
  }
  // 9) buscar capas / datos
  if (/\b(busca|buscar|encuentra|encontrar|muestra|mostrar|carga|cargar|donde hay|quiero ver)\b/.test(t)) {
    Object.assign(P, { intent: 'Buscar capas geográficas', tool: 'Explorar › Buscar capas (ArcGIS Online, datos.gob.cl, OpenStreetMap, INFOR, Natural Earth)' });
    let I = null; try { I = interpret(q); } catch (e) { }
    P.params.push({ n: 'Consulta', v: q.slice(0, 120), ok: true }); if (I && I.place) P.params.push({ n: 'Lugar interpretado', v: I.place.n || I.place.name || String(I.place), ok: true });
    P.data.push({ n: 'Fuentes', v: 'catálogos públicos en línea', ok: true });
    P.run = async () => { await runQuery(q); return 'Búsqueda ejecutada: resultados en Explorar › Buscar capas.'; };
    return P;
  }
  return null;
}
function asRenderPlan(P) {
  const ok = P.params.every(p => p.ok) && P.data.every(d => d.ok !== false);
  TV.asPlan = P;
  $('#asOut').innerHTML = `<div class="plan"><b>Plan</b><ol>
    <li>Intención: <b>${esc(P.intent)}</b></li><li>Herramienta: ${esc(P.tool)}</li>
    <li>Parámetros: ${P.params.map(p => `<div>${p.ok ? '<span class="okc">✓</span>' : '<span class="bad">✗</span>'} ${esc(p.n)}: ${esc(p.v || '–')}${p.msg ? ` <span class="muted">· ${esc(p.msg)}</span>` : ''}</div>`).join('') || '—'}</li>
    <li>Datos: ${P.data.map(d => `<div>${d.ok === false ? '<span class="bad">✗</span>' : '<span class="okc">✓</span>'} ${esc(d.n)}: ${esc(d.v)}</div>`).join('') || 'no requiere datos externos'}</li></ol>
    <div class="btns"><button class="btn green" id="asGo" ${ok ? '' : 'disabled'}>Ejecutar</button><button class="btn" id="asNo">Descartar</button></div>
    ${ok ? '' : '<p class="small muted">Corrija lo marcado con ✗ y vuelva a interpretar.</p>'}<div class="res" id="asRes" hidden></div></div>`;
}
async function asInterpret(q) {
  q = String(q || '').trim().slice(0, 300); if (!q) return;
  const P = asParse(q);
  if (P) { actLog('Asistente: ' + P.intent, 'ok', q, 'tarea'); return asRenderPlan(P); }
  const hasAI = !!(AI && AI.url);
  $('#asOut').innerHTML = `<div class="plan"><b>No reconocí una operación GIS en «${esc(q)}».</b><p class="small">Puedo: buscar capas, calcular índices (NDVI, EVI, GCI, MSAVI, NDMI, NBR, SAVI) de un área, comparar dos fechas, medir áreas, mostrar u ocultar capas, ir a un lugar, consultar Dynamic World, exportar resultados y guardar proyectos.</p>
    ${hasAI ? '<button class="btn" id="asAI">Preguntar al Motor IA (respuesta de texto)</button><div class="res" id="asRes" hidden></div>' : '<p class="small muted">El Motor IA no está configurado (módulo IA › dirección del servicio); sin él, solo se interpretan operaciones.</p>'}</div>`;
  TV.asPlan = { q };
}
$('#asEx').innerHTML = AS_EX.map(x => `<button type="button" data-ex="${esc(x)}">${esc(x)}</button>`).join('');
$('#asEx').onclick = e => { const b = e.target.closest('[data-ex]'); if (b) { $('#asQ').value = b.dataset.ex; asInterpret(b.dataset.ex); } };
$('#asForm').onsubmit = e => { e.preventDefault(); asInterpret($('#asQ').value); };
$('#asOut').addEventListener('click', async e => {
  const P = TV.asPlan; if (!P) return;
  if (e.target.id === 'asNo') { $('#asOut').innerHTML = ''; TV.asPlan = null; return; }
  const res = $('#asRes');
  if (e.target.id === 'asAI') { res.hidden = false; res.textContent = 'Consultando…'; try { const x = await aiCall('asistente', P.q); res.innerHTML = `<div class="aiout">${esc(x || '(respuesta vacía)')}</div><p class="small muted">Texto generado por su servicio de IA; verifíquelo. No ejecuta operaciones.</p>`; } catch (er) { res.textContent = 'No se pudo consultar: ' + er.message; } return; }
  if (e.target.id !== 'asGo' || !P.run) return;
  e.target.disabled = true; res.hidden = false; res.innerHTML = '<span class="spin"></span> Ejecutando…';
  try { const out = await actRun('Asistente: ' + P.intent, async () => P.run(), { key: 'asistente', det: P.q }); res.innerHTML = out || 'Listo.'; }
  catch (er) { res.innerHTML = `<span class="bad">No se pudo completar:</span> ${esc(er.message || String(er))}`; }
  finally { e.target.disabled = false; }
});

/* ---------- 22.7 Búsqueda universal ampliada: áreas, herramientas, índices, capas activas y lugares ---------- */
ACTIONS.push(
  ...AREAS.map((a, j) => ({ t: `Área ${a.n}`, g: 'Área', k: norm(a.n + ' ' + a.d), f: () => { showMod('gis', true); document.body.classList.remove('tv-allTabs'); setArea(a.k); } })),
  { t: 'Capas activas (administrador de capas)', g: 'GIS', k: 'capas activas administrador transparencia opacidad orden leyenda atributos zoom extension visibilidad', f: () => tvTab('lyr') },
  { t: 'Comparador deslizante (cortina)', g: 'Comparar', k: 'comparar cortina deslizante swipe wayback fecha imagen antigua', f: () => tvTab('cmp') },
  { t: 'Mapas sincronizados', g: 'Comparar', k: 'dos mapas sincronizados lado a lado split comparar', f: () => tvTab('cmp') },
  { t: 'Análisis multitemporal (dos fechas)', g: 'Comparar', k: 'multitemporal dos fechas cambio antes despues ndvi comparar', f: () => { tvTab('cmp'); setTimeout(() => $('#mtA').focus(), 50); } },
  { t: 'Proyectos: guardar o abrir', g: 'Gestionar', k: 'proyecto guardar abrir sesion recuperar version importar', f: () => tvTab('proy') },
  { t: 'Exportar datos e informes', g: 'Exportar', k: 'exportar descargar geojson kml csv informe reporte', f: () => tvTab('exp') },
  { t: 'Configuración y rendimiento', g: 'Configurar', k: 'configurar preferencias rendimiento cache memoria atajos teclado', f: () => tvTab('cfg') },
  { t: 'Centro de actividad (procesos y errores)', g: 'Acción', k: 'actividad procesos errores historial cancelar descargas', f: () => actOpen(true) },
  { t: 'Asistente GIS (lenguaje natural)', g: 'Acción', k: 'asistente gis lenguaje natural pedir operacion ayuda', f: () => { showMod('ia', true); setTimeout(() => $('#asQ').focus(), 50); } },
  { t: 'Medir distancia', g: 'Herramienta', k: 'medir distancia regla linea', f: () => { showMod('gis', true); setMode('measure'); } },
  { t: 'Medir área', g: 'Herramienta', k: 'medir area superficie poligono hectareas', f: () => { showMod('gis', true); setMode('area'); } },
  ...['NDVI', 'EVI', 'GCI', 'MSAVI', 'NDMI', 'NBR', 'SAVI'].map(n => ({ t: `Índice ${n}: ${IDX_BIZ[n] || ''}`, g: 'Índice', k: norm(n + ' indice espectral ' + (IDX_BIZ[n] || '') + ' ' + ((IDX_INFO[n] || {}).f || '')), f: () => { wizSetIdx(n); tvTab('sat'); } })),
);
{ const _cs = cmdSearch;
  cmdSearch = q => {
    const out = _cs(q), t = norm(q).trim(); if (t.length < 2) return out;
    const toks = t.split(/\s+/).filter(x => x.length > 1);
    for (const e of lyrEntries()) if (toks.every(k => norm(e.name).includes(k))) out.push({ t: e.name, g: 'Capa en el mapa', s: 3, f: () => { tvTab('lyr'); if (e.zoom) e.zoom(); } });
    for (const r of REGIONS) if (r.re.test(t) || norm(r.n).includes(t)) out.push({ t: 'Región de ' + r.n, g: 'Lugar', s: 2.6, f: () => map.fitBounds([[r.b[1], r.b[0]], [r.b[3], r.b[2]]]) });
    if (t.length >= 3) out.push({ t: `Buscar el lugar «${q.trim().slice(0, 60)}» en OpenStreetMap`, g: 'Lugar', s: 0.5, f: async () => { try { const g = await asGeocode(q.trim()); showMod('gis', true); map.fitBounds([[g.b[1], g.b[0]], [g.b[3], g.b[2]]], { maxZoom: 15 }); toast('Mapa en ' + esc(g.name), 'ok', 4000); } catch (e) { toast(esc(e.message), 'warn'); } } });
    out.push({ t: `Pedir al asistente: «${q.trim().slice(0, 60)}»`, g: 'Asistente', s: 0.4, f: () => { showMod('ia', true); $('#asQ').value = q.trim(); asInterpret(q.trim()); } });
    return out.sort((a, b) => b.s - a.s).slice(0, 16);
  };
}


/* ---------- 22.5 Comparador: cortina deslizante genérica, mapas sincronizados y análisis multitemporal ---------- */
// Fuentes de mapa base comparables. Wayback = archivo histórico de Esri World Imagery por fecha de publicación del mosaico.
const WB_CFG = 'https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json';
TV.wb = null;
async function wbList() {
  if (TV.wb) return TV.wb;
  const j = await fetchJSON(WB_CFG, 15000);
  const out = [];
  for (const [k, v] of Object.entries(j || {})) {
    const m = /(\d{4}-\d{2}-\d{2})/.exec(v && v.itemTitle || ''), u = v && v.itemURL;
    if (!m || !/^\d{1,7}$/.test(k) || typeof u !== 'string') continue;
    try { const x = new URL(u.replace(/\{(level|row|col)\}/g, '0')); if (x.protocol !== 'https:' || x.hostname !== 'wayback.maptiles.arcgis.com') continue; } catch (e) { continue; }
    out.push({ id: k, date: m[1], url: u.replace('{level}', '{z}').replace('{row}', '{y}').replace('{col}', '{x}') });
  }
  out.sort((a, b) => b.date.localeCompare(a.date));
  if (!out.length) throw new Error('el catálogo Wayback llegó vacío');
  return (TV.wb = out);
}
const BASE_OPTS = [['sat', 'Esri satélite (actual)'], ['topo', 'Esri topográfico'], ['street', 'Esri calles'], ['gray', 'Esri gris claro']];
const baseTile = (k, pane) => { const svc = { sat: 'World_Imagery', topo: 'World_Topo_Map', street: 'World_Street_Map', gray: 'Canvas/World_Light_Gray_Base' }[k]; return esri(svc, k === 'sat' ? ATT_IMG : '© Esri', pane ? { pane, max: k === 'gray' ? 16 : 19 } : { max: k === 'gray' ? 16 : 19 }); };
function tileFromChoice(v, pane) {
  if (v.startsWith('wb:')) { const w = (TV.wb || []).find(x => x.id === v.slice(3)); if (!w) throw new Error('Fecha Wayback no disponible; vuelva a abrir la lista.'); return [L.tileLayer(w.url, { ...(pane ? { pane } : {}), maxZoom: 22, maxNativeZoom: 19, attribution: `Esri World Imagery Wayback ${w.date}` }), `Esri Wayback ${w.date}`]; }
  const b = BASE_OPTS.find(x => x[0] === v); if (b) return [baseTile(v, pane), b[1]];
  throw new Error('Opción no válida');
}
async function fillCmpSelects() {
  const sw = $('#swSrc'), sy = $('#syB'), keepSw = sw.value, keepSy = sy.value;
  const rasters = [['pane:satPane', 'Escena satelital activa (Imágenes)', paneHas('satPane')], ['pane:dwPane', 'Dynamic World', paneHas('dwPane')], ['pane:mosPane', 'Mis mosaicos', paneHas('mosPane')], ['pane:dtmPane', 'Relieve (DTM)', paneHas('dtmPane')]];
  let wbOpt = '<option disabled>Wayback: cargando fechas…</option>';
  try { const W = await wbList(); wbOpt = `<optgroup label="Imagen Esri en otra fecha (Wayback, ${W.length} fechas)">${W.map(w => `<option value="wb:${esc(w.id)}">Esri Wayback ${esc(w.date)}</option>`).join('')}</optgroup>`; }
  catch (e) { wbOpt = `<option disabled>Wayback no disponible (${esc(e.message)})</option>`; }
  const bases = `<optgroup label="Mapas base">${BASE_OPTS.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</optgroup>`;
  sw.innerHTML = `<optgroup label="Capas del mapa (deben estar cargadas)">${rasters.map(([v, n, ok]) => `<option value="${v}" ${ok ? '' : 'disabled'}>${esc(n)}${ok ? '' : ' (no cargada)'}</option>`).join('')}</optgroup>${bases}${wbOpt}`;
  sy.innerHTML = bases + wbOpt;
  if ([...sw.options].some(o => o.value === keepSw && !o.disabled)) sw.value = keepSw; else sw.value = 'topo';
  if ([...sy.options].some(o => o.value === keepSy)) sy.value = keepSy; else { const w = sy.querySelector('option[value^="wb:"]'); sy.value = w ? w.value : 'topo'; }
}
// Cortina: recorta con clip-path la capa (pane) de la derecha; se recalcula al mover o hacer zoom
map.createPane('tvSwPane'); map.getPane('tvSwPane').style.zIndex = 260; map.getPane('tvSwPane').style.pointerEvents = 'none';
const tvSwBar = document.createElement('div'); tvSwBar.id = 'tvSwBar'; tvSwBar.tabIndex = 0; tvSwBar.setAttribute('role', 'slider'); tvSwBar.setAttribute('aria-label', 'Posición de la cortina (flechas izquierda/derecha)'); tvSwBar.setAttribute('aria-valuemin', 0); tvSwBar.setAttribute('aria-valuemax', 100);
const tvSwL = document.createElement('div'), tvSwR = document.createElement('div'); tvSwL.className = tvSwR.className = 'tvSwLab';
map.getContainer().append(tvSwBar, tvSwL, tvSwR);
TV.sw = null;   // { pane, layer, x }
function tvSwUpdate() {
  const sw = TV.sw; if (!sw) return;
  const W = map.getSize().x; sw.x = Math.max(0, Math.min(W, sw.x ?? W / 2));
  tvSwBar.style.left = sw.x + 'px'; tvSwBar.setAttribute('aria-valuenow', Math.round(sw.x / W * 100));
  const lx = map.containerPointToLayerPoint([sw.x, 0]).x;
  map.getPane(sw.pane).style.clipPath = `polygon(${lx}px -1000000px, 1000000px -1000000px, 1000000px 1000000px, ${lx}px 1000000px)`;
  tvSwL.style.right = (W - sw.x + 10) + 'px'; tvSwL.style.left = 'auto'; tvSwR.style.left = (sw.x + 10) + 'px';
}
function tvSwOff(quiet) {
  const sw = TV.sw; if (!sw) return; TV.sw = null;
  map.getPane(sw.pane).style.clipPath = ''; if (sw.layer) map.removeLayer(sw.layer);
  tvSwBar.style.display = tvSwL.style.display = tvSwR.style.display = 'none'; $('#swInfo').textContent = '';
  map.off('move zoom zoomend resize viewreset', tvSwUpdate); TV.swLabel = '';
  if (!quiet) actLog('Cortina deslizante desactivada', 'ok', '', 'tarea');
}
function tvSwOn() {
  if (swipeBar.style.display === 'block') return toast('Ya hay una comparación «antes/después» de Imágenes en pantalla. Ciérrela antes de usar esta cortina.', 'warn');
  const v = $('#swSrc').value; if (!v) return;
  tvSwOff(true);
  let pane, layer = null, lab;
  if (v.startsWith('pane:')) { pane = v.slice(5); if (!paneHas(pane)) return toast('Esa capa no está cargada en el mapa.', 'warn'); lab = $('#swSrc').selectedOptions[0].textContent; if (TV.paneHidden.has(pane)) { TV.paneHidden.delete(pane); map.getPane(pane).style.display = ''; } }
  else { try { [layer, lab] = tileFromChoice(v, 'tvSwPane'); } catch (e) { return toast(esc(e.message), 'warn'); } pane = 'tvSwPane'; layer.addTo(map); }
  TV.sw = { pane, layer, x: map.getSize().x / 2 }; TV.swLabel = lab;
  tvSwL.textContent = 'Mapa actual'; tvSwR.textContent = lab;
  tvSwBar.style.display = tvSwL.style.display = tvSwR.style.display = 'block';
  map.on('move zoom zoomend resize viewreset', tvSwUpdate); tvSwUpdate();
  $('#swInfo').innerHTML = `Cortina activa: izquierda <b>mapa actual</b>, derecha <b>${esc(lab)}</b>.${v.startsWith('wb:') ? ' La fecha Wayback es la de publicación del mosaico; la fecha de toma de cada zona puede ser anterior.' : ''}`;
  actLog('Cortina deslizante: ' + lab, 'ok', '', 'tarea'); lyrSync();
}
tvSwBar.addEventListener('pointerdown', e => {
  e.preventDefault(); tvSwBar.setPointerCapture(e.pointerId); map.dragging.disable();
  const mv = ev => { if (!TV.sw) return; TV.sw.x = ev.clientX - map.getContainer().getBoundingClientRect().left; tvSwUpdate(); };
  const up = () => { tvSwBar.removeEventListener('pointermove', mv); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => tvSwBar.removeEventListener(t, up)); map.dragging.enable(); };
  tvSwBar.addEventListener('pointermove', mv); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => tvSwBar.addEventListener(t, up));
});
tvSwBar.addEventListener('keydown', e => { if (!TV.sw) return; const d = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); TV.sw.x += e.shiftKey ? d * 4 : d; tvSwUpdate(); } else if (e.key === 'Escape') tvSwOff(); });
$('#swOn').onclick = tvSwOn; $('#swOff').onclick = () => tvSwOff();
// Mapas sincronizados (segundo mapa independiente del comparador de escenas)
const mapBDiv = document.createElement('div'); mapBDiv.id = 'mapB'; mapBDiv.setAttribute('aria-label', 'Mapa sincronizado de la derecha'); $('#map').after(mapBDiv);
TV.mapB = null; TV.syncing = false;
function syncFromA() { if (TV.syncing || !TV.mapB || !document.body.classList.contains('tvsync')) return; TV.syncing = true; TV.mapB.setView(map.getCenter(), map.getZoom(), { animate: false }); TV.syncing = false; }
function syOn() {
  if (document.body.classList.contains('split')) return toast('Ya hay «dos mapas» del comparador de Imágenes abiertos. Ciérrelos primero.', 'warn');
  let lyr, lab; try { [lyr, lab] = tileFromChoice($('#syB').value); } catch (e) { return toast(esc(e.message), 'warn'); }
  document.body.classList.add('tvsync');
  if (!TV.mapB) {
    TV.mapB = L.map('mapB', { zoomControl: false, attributionControl: true, boxZoom: false, maxZoom: 22 });
    TV.mapB.on('move', () => { if (TV.syncing) return; TV.syncing = true; map.setView(TV.mapB.getCenter(), TV.mapB.getZoom(), { animate: false }); TV.syncing = false; });
    map.on('move', syncFromA);
    TV.mapBLab = L.DomUtil.create('div', 'mapBLab', TV.mapB.getContainer());
    TV.mapBVec = L.layerGroup().addTo(TV.mapB);
  }
  if (TV.mapBBase) TV.mapB.removeLayer(TV.mapBBase);
  TV.mapBBase = lyr.addTo(TV.mapB); TV.mapBLab.textContent = lab;
  TV.mapBVec.clearLayers();
  if ($('#syVec').checked) { const st = { color: '#00e5ff', weight: 2.5, dashArray: '7 5', fill: false, interactive: false };
    if (SAT.aoi) L.geoJSON(turf.feature(SAT.aoi.geom), { style: st }).addTo(TV.mapBVec);
    if (DRAW.items.length) L.geoJSON(drawFC(), { style: f => ({ color: f.properties.color || '#e63946', weight: 2.5, fillOpacity: 0.15, interactive: false }), pointToLayer: (f, ll) => L.circleMarker(ll, { radius: 6, color: '#fff', weight: 2, fillColor: f.properties.color || '#e63946', fillOpacity: 1, interactive: false }) }).addTo(TV.mapBVec); }
  setTimeout(() => { map.invalidateSize(); TV.mapB.invalidateSize(); TV.mapB.setView(map.getCenter(), map.getZoom(), { animate: false }); placeCmpExit(); tvSwUpdate(); }, 40);
  $('#syInfo').innerHTML = `Izquierda: <b>mapa principal</b> · derecha: <b>${esc(lab)}</b>. Zoom y desplazamiento sincronizados.`;
  actLog('Mapas sincronizados: ' + lab, 'ok', '', 'tarea');
}
function syOff() { if (!document.body.classList.contains('tvsync')) return; document.body.classList.remove('tvsync'); $('#syInfo').textContent = ''; setTimeout(() => { map.invalidateSize(); placeCmpExit(); tvSwUpdate(); }, 40); }
$('#syOn').onclick = syOn; $('#syOff').onclick = syOff;
// Análisis multitemporal: reutiliza el motor existente (búsqueda STAC + lectura COG + Δ índice) o Dynamic World
{ const now = new Date(), b = now.toISOString().slice(0, 7), a = new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), 15)).toISOString().slice(0, 7); $('#mtA').value = a; $('#mtB').value = b; $('#mtA').max = $('#mtB').max = b; }
function tvAreaFromChoice(kind) {
  if (kind === 'sel') { if (!S.sel.size) throw new Error('No hay predios seleccionados: seleccione uno en el mapa o elija otra opción.'); $$('input[name=aoiSrc]').forEach(r => { r.checked = r.value === 'sel'; }); return aoiFromChoice(); }
  if (kind === 'draw') { const it = [...DRAW.items].reverse().find(x => x.type === 'Polygon'); if (!it) throw new Error('No hay polígonos dibujados: dibuje uno en Gestionar › Dibujo o elija otra opción.');
    // también se fija la opción del formulario de Imágenes: la búsqueda STAC recalcula el área desde ese formulario
    $$('input[name=aoiSrc]').forEach(r => { r.checked = r.value === 'draw'; }); refreshAoiDrawList(); $('#aoiDraw').value = String(it.id); return aoiFromChoice(); }
  $$('input[name=aoiSrc]').forEach(r => { r.checked = r.value === 'view'; }); return aoiFromChoice();
}
async function mtRun(o = {}) {
  const kind = o.area || $('input[name=mtArea]:checked').value, A = o.a || $('#mtA').value, B = o.b || $('#mtB').value, idx = o.idx || $('#mtIdx').value, out = $('#mtOut');
  if (!/^\d{4}-\d{2}$/.test(A) || !/^\d{4}-\d{2}$/.test(B)) throw new Error('Indique las dos fechas (mes y año).');
  if (A >= B) throw new Error('La fecha inicial debe ser anterior a la final.');
  if (B > new Date().toISOString().slice(0, 7)) throw new Error('La fecha final está en el futuro.');
  const a = tvAreaFromChoice(kind);
  if (idx === 'DW') {
    if (A < '2015-07') throw new Error('Dynamic World comienza en junio de 2015.');
    const last = new Date(Date.UTC(+B.slice(0, 4), +B.slice(5, 7), 0)), fin = isoDay(Math.min(last.getTime(), Date.now() - 864e5));
    $('#dwIni').value = A + '-01'; $('#dwFin').value = fin;
    const r = $(`input[name=dwSrc][value="${kind}"]`); if (r) { r.checked = true; r.dispatchEvent(new Event('change')); }
    tvTab('dw');
    if (DW.st !== 'on') { out.innerHTML = `<div class="valid bad">Dynamic World requiere conectar su cuenta de Google Earth Engine (pestaña Dynamic World, sección «Conexión»). Ya dejé el área (${esc(a.src)}) y las fechas ${esc(A)} → ${esc(fin)} listas; después de conectar presione «Comparar período inicial y final».</div>`; return; }
    await actRun('Dynamic World: comparar ' + A + ' y ' + B, async () => { $('#dwCmp').click(); }, { key: 'mt' });
    out.innerHTML = '<div class="valid">Comparación enviada a Earth Engine. El resultado aparece en Dynamic World › «Comparar período inicial y final».</div>'; return;
  }
  if (!IDX_BIZ[idx]) throw new Error('Indicador no disponible: ' + idx);
  if (A < '2017-01') throw new Error('Para índices se usa Sentinel-2 L2A (desde 2017). Elija una fecha inicial posterior.');
  tvTab('sat');   // primero la pestaña: al abrirse puede reaplicar la selección como área
  setAOI(a); WIZ.src = kind === 'draw' ? 'draw' : null; if (kind === 'view' && S.sel.size) toast('Se usa la vista del mapa aunque haya predios seleccionados.', 'info', 3000);
  wizSetIdx(idx);
  out.innerHTML = `<div class="valid">Buscando y leyendo imágenes Sentinel-2 de ${mesTxt(A)} y ${mesTxt(B)} para «${esc(a.src)}»… El avance se ve en Imágenes satelitales y en el Centro de actividad.</div>`;
  await actRun(`Multitemporal ${idx}: ${A} → ${B}`, async () => {
    if (kind === 'view' || kind === 'draw') { WIZ.src = 'draw'; }   // el asistente conserva el área recién definida
    SAT.delta = null;   // sin esto, un fallo dejaría a la vista el resultado de una comparación anterior
    try { await wizAsk('cosecha', { a: A, b: B }); } finally { if (kind === 'view') WIZ.src = null; }
  }, { key: 'mt', det: a.src });
  const card = $('#wizOut .wcard'); const r = SAT.delta;
  if (!r) { out.innerHTML = `<div class="valid bad">No se obtuvo resultado. ${card ? esc(tvStrip(card.innerHTML).slice(0, 400)) : ''}</div>`; return; }
  let n = 0, s = 0, lo = 0, hi = 0; const D = r.D, g = r.B.g, th = r.idx === 'GCI' ? 1 : 0.1;
  for (let p = 0; p < D.length; p++) { if (!g.inside[p] || !isFinite(D[p])) continue; n++; s += D[p]; if (D[p] <= -th) lo++; else if (D[p] >= th) hi++; }
  TV.lastMT = { idx: r.idx, A: r.A && r.A.item ? r.A.item.date : A, B: r.B && r.B.item ? r.B.item.date : B, n, mean: n ? s / n : NaN, lo: n ? lo / n : NaN, hi: n ? hi / n : NaN, th, area: a.src, demo: !!((r.A && r.A.item && r.A.item.demo) || (r.B && r.B.item && r.B.item.demo)) };
  const M = TV.lastMT;
  out.innerHTML = `<div class="valid ${M.demo ? 'bad' : ''}">${M.demo ? '<b>EJEMPLO: escenas sintéticas, no son datos del servicio.</b><br>' : ''}<b>${esc(M.idx)}</b> entre ${fmtDate(M.A)} y ${fmtDate(M.B)} · ${esc(M.area)}<br>
    Δ medio <b>${n ? sgn(M.mean, 3) : '–'}</b> · descenso ≥ ${fmt(th, 1)} en <b>${n ? fmt(M.lo * 100, 1) : '–'} %</b> del área · aumento ≥ ${fmt(th, 1)} en <b>${n ? fmt(M.hi * 100, 1) : '–'} %</b> · ${fmt(n, 0)} píxeles válidos en ambas fechas.<br>
    <span class="muted">Diferencias medidas entre dos imágenes; no indican por sí solas la causa (cosecha, fenología, nubes residuales, sequía). Detalle, mapa Δ y descargas en Imágenes satelitales.</span></div>`;
}
$('#mtRun').onclick = () => mtRun().catch(e => { $('#mtOut').innerHTML = `<div class="valid bad">${esc(e.message)}</div>`; });

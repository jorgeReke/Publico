
/* =====================================================================================
   23. v6.5 PLUS — depuración de módulos redundantes (sin quitar funciones)
   Cada función repetida queda en un solo lugar de la interfaz; el código que la ejecuta es el mismo de antes
   (los bloques HTML se movieron con sus id, así que todos los eventos siguen conectados).
   ===================================================================================== */
TV.ver = '6.5 PLUS';
const tvGo = (tab, detId) => { showMod('gis', true); tvTab(tab); if (detId) { const d = document.getElementById(detId); if (d) { d.open = true; setTimeout(() => d.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); } } };

/* ---------- 23.1 Pestaña «Buscar capas» fusionada en «Capas activas» ---------- */
{ const a = AREAS.find(x => x.k === 'explorar'); if (a) a.tabs = a.tabs.filter(t => t !== 'capas'); }
const capasBtn = tabsNav.querySelector('[data-tab="capas"]');
if (capasBtn) {
  capasBtn.hidden = true; capasBtn.classList.add('tvGone');
  // Todo lo que antes abría «Buscar capas» (búsqueda de la barra superior, micrófono, Ctrl+K, resultados) abre Capas activas con la búsqueda desplegada
  capasBtn.addEventListener('click', e => { e.stopImmediatePropagation(); e.preventDefault(); tvGo('lyr', 'lyrAdd'); }, true);
}
document.addEventListener('click', e => { const c = e.target.closest('[data-q]'); if (c && c.closest('#lyrAdd')) runQuery(c.dataset.q); });
// Capas buscadas: descarga y quitar, ahora en la misma fila de Capas activas (antes en una segunda lista)
{ const _lr = lyrRender;
  lyrRender = function (force) {
    const r = _lr.apply(this, arguments);
    (TV.lyrE || []).forEach((e, k) => { if (!/^qs/.test(e.id)) return; const L0 = QS.layers.find(l => 'qs' + l.id === e.id); const row = $(`#lyrList [data-k="${k}"] .acts`); if (!L0 || !row || row.querySelector('[data-tvq]')) return;
      row.insertAdjacentHTML('beforeend', (L0.fc ? `<button class="btn" data-tvq="geojson">GeoJSON</button><button class="btn" data-tvq="kml">KML</button>` : '') + '<button class="btn warn" data-tvq="rm" title="Quitar la capa del mapa">Quitar</button>'); });
    return r;
  };
}
$('#lyrList').addEventListener('click', e => {
  const b = e.target.closest('[data-tvq]'); if (!b) return; const en = TV.lyrE[+b.closest('[data-k]').dataset.k]; if (!en) return;
  const id = en.id.slice(2), row = $(`#slList [data-sl="${id}"]`);
  if (b.dataset.tvq === 'rm') { const x = row && row.querySelector('.btn.warn'); if (x) x.click(); lyrRender(true); return; }
  const d = row && row.querySelector(`[data-sldl="${b.dataset.tvq}"]`); if (d) d.click();
});

/* ---------- 23.2 Un solo asistente: las 5 preguntas de Imágenes pasan al Asistente ---------- */
MOD_NAMES.ia = 'Asistente';
{ const b = $('#rail [data-mod="ia"]'); if (b) { b.title = 'Asistente GIS y Motor IA'; const t = [...b.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim()); if (t) t.textContent = 'Asistente'; } }
{ const _wa = wizAsk;
  wizAsk = async function () { try { return await _wa.apply(this, arguments); } finally { showMod('ia', true); const o = $('#wizOut'); if (o && o.innerHTML) setTimeout(() => o.scrollIntoView({ block: 'nearest' }), 60); } };
}
{ const _wo = wizOpenExpert;
  wizOpenExpert = function (sel) {   // el resultado puede estar en Imágenes o en Comparar: abre esa pestaña primero
    const el = $(sel || '#p-sat'); const p = el && el.closest('.panel');
    if (p) { showMod('gis', true); tvTab(p.id.slice(2)); let d = el.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }
    return _wo.apply(this, arguments);
  };
}

/* ---------- 23.3 Área de interés común a Imágenes, Dynamic World, asistente y proyectos ---------- */
TV.aoiSync = false;
const tvSameGeom = (a, b) => !!a && !!b && JSON.stringify(a) === JSON.stringify(b);
{ const _set = setAOI, _dw = dwSetAoi, _from = aoiFromChoice;
  setAOI = function (a) {
    const r = _set.apply(this, arguments);
    if (!TV.aoiSync && a && SAT.aoi) {
      SAT.aoi.ext = !!a.ext;
      if (!tvSameGeom(a.geom, DW.aoi && DW.aoi.geom)) { TV.aoiSync = true; try { _dw({ src: a.src, geom: a.geom }); const r0 = $('input[name=dwSrc][value=sat]'); if (r0) r0.checked = true; } catch (e) { } finally { TV.aoiSync = false; } }
    }
    tvAoiChip(); return r;
  };
  dwSetAoi = function (a) {
    const r = _dw.apply(this, arguments);
    if (!TV.aoiSync && a && !tvSameGeom(a.geom, SAT.aoi && SAT.aoi.geom)) { TV.aoiSync = true; try { _set({ src: a.src, geom: a.geom }); SAT.aoi.ext = true; } catch (e) { } finally { TV.aoiSync = false; } }
    tvAoiChip(); return r;
  };
  // Un área recibida de otra herramienta se mantiene hasta que el usuario elija otra opción en Imágenes (antes la búsqueda la reemplazaba por la vista)
  aoiFromChoice = function () { if (TV.keepAoi && SAT.aoi && SAT.aoi.ext) return { src: SAT.aoi.src, geom: SAT.aoi.geom }; return _from.apply(this, arguments); };
  const _ss = satSearch;
  satSearch = async function (opts = {}) { TV.keepAoi = !!(SAT.aoi && SAT.aoi.ext && !opts.newAoi); try { return await _ss.apply(this, arguments); } finally { TV.keepAoi = false; } };
}
const tvAoiUser = () => { if (SAT.aoi) SAT.aoi.ext = false; };
$$('input[name=aoiSrc]').forEach(r => r.addEventListener('change', tvAoiUser));
['#aoiDraw', '#aoiSet'].forEach(s => { const el = $(s); if (el) el.addEventListener(s === '#aoiSet' ? 'click' : 'change', tvAoiUser, true); });
{ const _clr = $('#aoiClear'); if (_clr) _clr.addEventListener('click', () => setTimeout(tvAoiChip, 0)); }
function tvAoiChip() {
  let c = $('#tvAoiChip');
  if (!c) { c = document.createElement('div'); c.id = 'tvAoiChip'; c.className = 'small'; c.setAttribute('aria-live', 'polite'); $('#areaNav').after(c); }
  const a = SAT.aoi || DW.aoi;
  c.hidden = !a;
  if (a) c.innerHTML = `<span title="Área de interés común: la usan Imágenes, Dynamic World, Comparar y el asistente">📍 Área de interés: <b>${esc(a.src)}</b> · ${fmtHa(a.area / 1e4)}</span> <button class="linkb" type="button" data-tvaoi="zoom">Zoom</button> · <button class="linkb" type="button" data-tvaoi="keep">Guardar</button>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-tvaoi]'); if (!b) return; const a = SAT.aoi || DW.aoi; if (!a) return;
  if (b.dataset.tvaoi === 'zoom') map.fitBounds(L.geoJSON(turf.feature(a.geom)).getBounds(), { padding: [20, 20] });
  else { tvTab('proy'); const k = $('#aoiKeep'); if (k) k.click(); } });

/* ---------- 23.4 Comparar reúne todo lo temporal (Imágenes y Dynamic World) ---------- */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-tvgo]'); if (g) { e.preventDefault(); const [t, d] = g.dataset.tvgo.split(':'); tvGo(t, d); return; }
  // Botones de Dynamic World que ahora están fuera de su pestaña (Comparar, Ejecutivo, Configurar)
  if (e.target.closest('#p-dw')) return;
  const x = e.target.closest('[data-dwx]'); if (x) return dwExport(x.dataset.dwx);
  const h = e.target.closest('[data-dwhelp]'); if (h) dwHelp(h.dataset.dwhelp);
});
// Al abrir Comparar se informa qué hay listo para comparar
function cmpStatus() {
  const s = $('#cmpSatSt'), d = $('#cmpDwSt'); const n = SAT.items ? SAT.items.length : 0;
  if (s) s.innerHTML = n ? `${fmt(n, 0)} escenas encontradas en Imágenes satelitales${SAT.aoi ? ' para «' + esc(SAT.aoi.src) + '»' : ''}. Elija «Antes» y «Después».` : 'Aún no hay escenas: búsquelas en <a href="#" data-tvgo="sat">Imágenes satelitales</a> (o use «Análisis multitemporal», que las busca solo).';
  if (d) d.innerHTML = DW.st === 'on' ? (DW.aoi ? `Área: «${esc(DW.aoi.src)}». Fechas y ventana se definen en <a href="#" data-tvgo="dw">Dynamic World › 1</a>.` : 'Defina el área en <a href="#" data-tvgo="dw">Dynamic World › 1</a>.') : 'Requiere conexión a Google Earth Engine: <a href="#" data-tvgo="dw">Dynamic World › 0. Conexión</a>.';
}
{ const _pr = tvPanelRender; tvPanelRender = function (k) { const r = _pr.apply(this, arguments); if (k === 'cmp') try { cmpStatus(); } catch (e) { } return r; }; }

/* ---------- 23.5 Exportaciones: todas las descargas vectoriales se validan ---------- */
TV.inExp = 0;
{ const _te = tvExportFC; tvExportFC = function () { TV.inExp++; try { return _te.apply(this, arguments); } finally { TV.inExp--; } }; }
// Coordenada válida = número finito dentro de ±180 / ±90. Un elemento con alguna inválida se omite de las descargas rápidas (con aviso)
const tvCoordsOk = c => Array.isArray(c) && (typeof c[0] === 'number' ? isFinite(c[0]) && isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90 : c.every(tvCoordsOk));
const tvFeatOk = f => !f || !f.geometry || (f.geometry.type === 'GeometryCollection' ? (f.geometry.geometries || []).every(g => tvCoordsOk(g.coordinates)) : tvCoordsOk(f.geometry.coordinates));
function tvClean(fc) { const F = (fc && fc.features) || [], bad = F.filter(f => !tvFeatOk(f)); return bad.length ? { fc: { ...fc, features: F.filter(tvFeatOk) }, bad } : { fc, bad }; }
function tvOmitMsg(name, bad) { const nm = bad.slice(0, 3).map(f => { const p = f.properties || {}; return p.nombre || p.name || p.Name || p.NOMBRE || ''; }).filter(Boolean);
  toast(`${esc(name)}: se omitieron ${fmt(bad.length, 0)} elemento(s) con coordenadas fuera de rango${nm.length ? ' (' + nm.map(esc).join(', ') + ')' : ''}; el resto se descargó. Revise ese dato en su fuente.`, 'warn', 9000); }
{ const _k = geojsonToKML; geojsonToKML = function (fc, name) { if (TV.inExp) return _k.apply(this, arguments); const c = tvClean(fc); TV.kmlBad = c.bad; try { TV.kmlV = c.fc && c.fc.features ? tvValidateFC(c.fc) : null; } catch (e) { TV.kmlV = null; } return _k.call(this, c.fc, name); }; }
{ const _dt = downloadText;
  downloadText = function (name, text, mime) {
    if (!TV.inExp && /\.(geojson|kml)$/i.test(name)) {
      let v = null, bad = [], args = [...arguments];
      if (/\.kml$/i.test(name)) { v = TV.kmlV; bad = TV.kmlBad || []; TV.kmlV = null; TV.kmlBad = null; }
      else { try { const j = JSON.parse(text); if (j && j.type === 'FeatureCollection') { const c = tvClean(j); bad = c.bad; if (bad.length) args[1] = JSON.stringify(c.fc); v = tvValidateFC(c.fc); } } catch (e) { } }
      if (v) {
        if (!v.n) { toast(`${esc(name)}: ningún elemento tiene coordenadas válidas; no se descarga.`, 'error', 8000); actLog('Exportación rechazada: ' + name, 'error', bad.length + ' elementos con coordenadas inválidas', 'tarea'); return; }
        if (bad.length) tvOmitMsg(name, bad);
        const r = _dt.apply(this, args);
        const pb = v.openRing + v.shortRing + v.kinks;
        actLog('Exportación validada: ' + name, pb || bad.length ? 'warn' : 'ok', `${v.n} elementos${bad.length ? ` (${bad.length} omitidos por coordenadas inválidas)` : ''} · EPSG:4326${pb ? ` · ${v.openRing} anillos abiertos, ${v.shortRing} cortos, ${v.kinks} autointersecciones` : ''}`, 'tarea');
        if (pb) toast(`${esc(name)} descargado con observaciones: ${v.openRing + v.shortRing} anillos inválidos y ${v.kinks} autointersecciones. Detalle en el Centro de actividad.`, 'warn', 7000);
        return r;
      }
    }
    return _dt.apply(this, arguments);
  };
}
// Cada sección que descarga algo enlaza a la pestaña Exportar (todas las salidas en un solo lugar)
[['#expInfo', 'beforebegin'], ['#dFile', 'beforebegin'], ['#dlBox', 'beforeend'], ['#dwExpOut', 'afterend']].forEach(([s, w]) => { const el = $(s); if (el) el.insertAdjacentHTML(w, '<p class="small muted tvExpLink">Todas las salidas, validadas y con informe: <a href="#" data-tvgo="exp">Exportar ↗</a></p>'); });

/* ---------- 23.6 Un solo historial: búsquedas y auditoría también en el Centro de actividad ---------- */
{ const _ah = addHistory; addHistory = function (q) { const r = _ah.apply(this, arguments); try { actLog('Búsqueda: ' + String(q).slice(0, 80), 'ok', '', 'búsqueda'); } catch (e) { } return r; }; }
{ const _au = audit; audit = function (ev, det) { const r = _au.apply(this, arguments); try { actLog('Auditoría: ' + ev, 'ok', String(det || '').slice(0, 120), 'auditoría'); } catch (e) { } return r; }; }

/* ---------- 23.7 Ctrl+K: también busca en catálogos públicos e imágenes, y por voz ---------- */
{ const _cs = cmdSearch;
  cmdSearch = q => {
    const out = _cs(q), t = String(q || '').trim();
    if (t.length >= 3) out.push({ t: `Buscar «${t.slice(0, 60)}» en catálogos públicos e imágenes satelitales`, g: 'Buscar', s: 0.45, f: () => { tvGo('lyr', 'lyrAdd'); $('#qInput').value = t; runQuery(t); } });
    return out.sort((a, b) => b.s - a.s).slice(0, 16);
  };
}
ACTIONS.push(
  { t: 'Buscar capas en catálogos públicos (texto o voz)', g: 'GIS', k: 'buscar capas catalogo voz microfono wms arcgis ide conaf humedales', f: () => tvGo('lyr', 'lyrAdd') },
  { t: 'Ayuda de Dynamic World', g: 'Ayuda', k: 'ayuda dynamic world earth engine cobertura', f: () => dwHelp('all') },
  { t: 'Usuarios y licencias (demostración)', g: 'Configurar', k: 'usuarios roles licencias acceso permisos', f: () => showMod('users', true) },
  { t: 'Panel ejecutivo forestal (Dynamic World)', g: 'Módulo', k: 'panel ejecutivo forestal dynamic world kpi', f: () => { showMod('dash', true); const d = $('#dDw'); if (d) d.open = true; } },
);
{ const box = $('#cmdk .box'), q = $('#cmdQ');
  if (box && q && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
    const m = document.createElement('button'); m.type = 'button'; m.id = 'cmdMic'; m.className = 'btn'; m.title = 'Buscar por voz'; m.setAttribute('aria-label', 'Buscar por voz'); m.textContent = '🎤';
    q.after(m); m.onclick = () => { closeCmd(); $('#hMic').click(); };
  }
}

/* ---------- 23.8 Usuarios (demostración) pasa a Configurar; ayuda y rendimiento en un solo lugar ---------- */
{ const _cr = cfgRender;
  cfgRender = function () {
    const r = _cr.apply(this, arguments);
    $('#cfgBody').insertAdjacentHTML('beforeend', `<h2>Ayuda</h2><div class="btns"><button class="btn" type="button" data-tvh="sat">Imágenes satelitales e índices</button><button class="btn" type="button" data-tvh="dw">Dynamic World</button><button class="btn" type="button" data-tvh="cmd">Búsqueda universal (Ctrl+K)</button></div>
      <h2>Usuarios y licencias</h2><p class="small muted" style="margin-top:0">Control de acceso de <b>demostración</b>: los roles se guardan en este navegador y no protegen datos. La seguridad real requiere cuentas en un servidor (fase siguiente).</p>
      <div class="btns"><button class="btn" type="button" data-tvh="users">Abrir usuarios y licencias</button></div>`);
    return r;
  };
}
$('#p-cfg').addEventListener('click', e => { const b = e.target.closest('[data-tvh]'); if (!b) return; const k = b.dataset.tvh;
  if (k === 'sat') openHelp('all'); else if (k === 'dw') dwHelp('all'); else if (k === 'cmd') openCmd(); else if (k === 'users') showMod('users', true); });
{ const _dp = dwPerf; dwPerf = function () { try { return _dp.apply(this, arguments); } catch (e) { } }; }
{ const _pr2 = tvPanelRender; tvPanelRender = function (k) { const r = _pr2.apply(this, arguments); if (k === 'cfg') try { dwPerf(); } catch (e) { } return r; }; }
tvAoiChip();
// El panel ejecutivo forestal vive dentro del mismo panel con desplazamiento del Ejecutivo (renderDash redibuja #dBody completo)
{ const el = $('#dDw'), host = el && el.parentElement;
  if (el) { const _rd = renderDash;
    renderDash = function () { if (el.parentElement) el.remove(); try { return _rd.apply(this, arguments); } finally { $('#dBody').appendChild(el); } };
    if (host && host.id !== 'dBody') host.remove(); $('#dBody').appendChild(el); }
}

/* ---------- 23.9 Transparencia de la escena: una capa pedida nunca queda invisible ----------
   «Transparencia» al máximo (95 %) deja la escena o el índice con opacidad 0,05: la leyenda aparece pero la capa no se ve.
   Al pedir una capa (Ver, mosaico RGB, Ver análisis, cambio de índice) con transparencia ≥ 80 % se vuelve a 0 % y se avisa;
   junto al control se advierte cuando la capa queda casi invisible. */
function tvOpHint() { const r = $('#vOp'), v = $('#vOpV'); if (!r || !v) return; const hi = +r.value >= 80;
  v.textContent = r.value + ' %' + (hi ? ' · casi invisible' : ''); v.classList.toggle('tvOpWarn', hi); }
function tvOpReset(what) { const r = $('#vOp'); if (!r || +r.value < 80) return false; const was = r.value;
  r.value = 0; if (r.oninput) r.oninput(); tvOpHint();
  toast(`La transparencia estaba en ${was} % y la capa casi no se veía: se dejó en 0 % para mostrar ${what}. Puede ajustarla en «Transparencia».`, 'info', 9000);
  try { actLog(`Transparencia ${was} % → 0 %`, 'warn', 'Imágenes: se restableció para mostrar ' + what, 'tarea'); } catch (e) { }
  return true; }
$('#vOp') && $('#vOp').addEventListener('input', tvOpHint);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#vIdxGo, #vBoxRgb [data-vm]'); if (!b) return;
  tvOpReset(b.id === 'vIdxGo' ? ($('#vIdx').selectedOptions[0] || {}).textContent || 'el índice' : b.textContent.trim() || 'la escena'); }, true);
$('#vIdx') && $('#vIdx').addEventListener('change', () => { if (!['tc', 'fc'].includes($('#vMode').value)) tvOpReset(($('#vIdx').selectedOptions[0] || {}).textContent || 'el índice'); }, true);
{ const _vs = viewScene; viewScene = function () { tvOpReset('la escena'); return _vs.apply(this, arguments); }; }
tvOpHint();

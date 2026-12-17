
/* ---------- 22.4 Administrador de capas activas ---------- */
// Cada entrada describe una capa real del mapa: cómo saber si existe, si está visible, cómo cambiar su visibilidad,
// transparencia, orden, extensión, atributos, filtro, leyenda y fuente. Lee siempre el estado real del mapa.
const paneHas = p => { const el = map.getPane(p); return !!(el && el.childElementCount); };
const PANE_GROUP = { satPane: 'Escena satelital (Imágenes)', satPaneB: 'Escena «después» (comparación)', mosPane: 'Mis mosaicos', dwPane: 'Dynamic World (cobertura)', dtmPane: 'Relieve (DTM)', tvSwPane: 'Capa de la cortina' };
TV.paneOrder = store.get('pane_order', null);
TV.paneHidden = new Set(); TV.paneOp = {};
const groupBounds = g => { try { const b = g.getBounds ? g.getBounds() : L.featureGroup(g.getLayers ? g.getLayers() : []).getBounds(); return b && b.isValid() ? b : null; } catch (e) { return null; } };
const groupFC = g => { const out = []; const walk = l => { if (l.getLayers) l.getLayers().forEach(walk); else if (l.toGeoJSON) { try { const f = l.toGeoJSON(); (f.type === 'FeatureCollection' ? f.features : [f]).forEach(x => out.push(x)); } catch (e) { } } }; walk(g); return { type: 'FeatureCollection', features: out }; };
function vecOpacity(g, o) { const walk = l => { if (l.getLayers) l.getLayers().forEach(walk); else if (l.setStyle && l.options) { if (l._tvO == null) l._tvO = [l.options.opacity ?? 1, l.options.fillOpacity ?? 0.2]; l.setStyle({ opacity: l._tvO[0] * o, fillOpacity: l._tvO[1] * o }); } else if (l.setOpacity) l.setOpacity(o); }; walk(g); g._tvOp = o; }
function legRows(rows) { return rows.map(([c, t]) => `<div><i style="background:${esc(c)}"></i>${esc(t)}</div>`).join(''); }
function lyrEntries() {
  const E = [];
  if (S.feats.length && gLayer) E.push({ id: 'predios', g: 'Datos del usuario', name: S.src ? S.src.name : 'Cobertura cargada', kind: 'vec',
    meta: `${fmt(S.feats.length, 0)} polígonos · ${fmt(S.nActive, 0)} visibles con filtros · ${fmt(S.sel.size, 0)} seleccionados`,
    vis: () => map.hasLayer(gLayer), setVis: v => v ? gLayer.addTo(map) : map.removeLayer(gLayer),
    op: () => S.opac, setOp: o => { const r = $('#rngOp'); r.value = Math.round(o * 100); r.dispatchEvent(new Event('input')); },
    zoom: () => { const b = groupBounds(gLayer); if (b) map.fitBounds(b, { padding: [20, 20] }); }, attrs: () => tvTab('tabla'), filter: () => tvTab('filtros'), front: () => gLayer.bringToFront(),
    leg: () => S.theme && S.theme.legend ? legRows(S.theme.legend.slice(0, 12).map(l => [l[0], l[1]])) : legRows([[COL.base, 'Polígono'], [COL.filt, 'Cumple filtros'], [COL.sel, 'Seleccionado']]),
    src: () => S.src ? `${esc(S.src.name)} (${esc(S.src.kind)}) · ${esc(S.src.crs)}${S.src.enc ? ' · ' + esc(S.src.enc) : ''}` : '' });
  if (IND.layer) E.push({ id: 'infor', g: 'Referencia', name: 'Industria Forestal (INFOR 2025)', kind: 'vec', meta: `${fmt(IND.visible.length || 0, 0)} plantas visibles`,
    vis: () => IND.on && map.hasLayer(IND.layer), setVis: v => { const c = $('#indOn'); if (c && c.checked !== v) c.click(); else if (!c) { IND.on = v; buildIndustria(); } },
    zoom: () => { const b = groupBounds(IND.layer); if (b) map.fitBounds(b, { padding: [20, 20] }); }, front: () => IND.layer.eachLayer(l => l.bringToFront && l.bringToFront()),
    leg: () => legRows(IND_CATS.map(c => [c.color, c.name])), src: () => 'INFOR 2025, Mapa de la Industria Forestal (datos incluidos en la aplicación)' });
  for (const L0 of QS.layers) { const r = QS.results.find(x => x.id === L0.rid) || {};
    E.push({ id: 'qs' + L0.id, g: 'Capas buscadas', name: L0.name, kind: L0.fc ? 'vec' : 'ras', demo: L0.demo,
      meta: (L0.fc ? `${fmt(L0.fc.features.length, 0)} elementos${L0.fAll ? ` (filtrados de ${fmt(L0.fAll.features.length, 0)})` : ''}` : 'Servicio de teselas'),
      vis: () => map.hasLayer(L0.layer), setVis: v => { L0.on = v; if (v) L0.layer.addTo(map); else map.removeLayer(L0.layer); renderLayers(); },
      op: () => L0.op, setOp: o => { L0.op = o; setLayerOpacity(L0); renderLayers(); }, zoom: () => zoomLayer(L0), front: L0.layer.bringToFront ? () => L0.layer.bringToFront() : null,
      attrs: L0.fc ? () => tvAttrDlg(L0.name, L0.fAll || L0.fc, L0) : null, leg: () => legRows([[L0.color, L0.name]]),
      src: () => [r.source, r.inst, r.date ? 'fecha ' + String(r.date).slice(0, 10) : '', r.crs].filter(Boolean).map(esc).join(' · ') + (r.page && /^https:\/\//.test(r.page) ? ` · <a href="${esc(r.page)}" target="_blank" rel="noopener noreferrer">ficha</a>` : '') });
  }
  if (DRAW.items.length) E.push({ id: 'draw', g: 'Datos del usuario', name: 'Dibujos', kind: 'vec', meta: `${fmt(DRAW.items.length, 0)} elementos`,
    vis: () => map.hasLayer(DRAW.layer), setVis: v => v ? DRAW.layer.addTo(map) : map.removeLayer(DRAW.layer),
    op: () => DRAW.layer._tvOp ?? 1, setOp: o => vecOpacity(DRAW.layer, o), zoom: () => { const b = groupBounds(L.featureGroup(DRAW.items.map(i => i.lyr))); if (b) map.fitBounds(b, { padding: [30, 30], maxZoom: 16 }); },
    attrs: () => tvAttrDlg('Dibujos', drawFC()), src: () => 'Creados en esta sesión (pestaña Dibujo)' });
  const vg = (id, g, grp, name, src, extra = {}) => { const n = g.getLayers().length; if (n) E.push({ id, g: grp, name, kind: 'vec', meta: extra.meta || '',
    vis: () => map.hasLayer(g), setVis: v => v ? g.addTo(map) : map.removeLayer(g), op: () => g._tvOp ?? 1, setOp: o => vecOpacity(g, o),
    zoom: () => { const b = groupBounds(g); if (b) map.fitBounds(b, { padding: [30, 30], maxZoom: 16 }); }, attrs: extra.attrs || null, src: () => src, leg: extra.leg }); };
  vg('harv', SAT.harvLyr, 'Resultados', 'Áreas cosechadas estimadas', 'Heurística ΔNDVI/ΔNBR/ΔEVI entre dos escenas (estimación)', { attrs: SAT.harvest ? () => tvAttrDlg('Áreas cosechadas estimadas', SAT.harvest) : null, meta: SAT.harvest ? fmt(SAT.harvest.features.length, 0) + ' polígonos' : '' });
  vg('dwvec', DW.vecLyr, 'Resultados', 'Dynamic World: cambios y cosecha', 'Google Dynamic World V1 vía Earth Engine', { attrs: () => tvAttrDlg('Dynamic World: polígonos', groupFC(DW.vecLyr)) });
  vg('aoi', SAT.aoiLyr, 'Áreas de interés', 'Área de interés (Imágenes)', SAT.aoi ? esc(SAT.aoi.src) : '', { meta: SAT.aoi ? fmtHa(SAT.aoi.area / 1e4) : '' });
  vg('dwaoi', DW.aoiLyr, 'Áreas de interés', 'Área de interés (Dynamic World)', DW.aoi ? esc(DW.aoi.src) : '');
  vg('dist', D.distLayer, 'Resultados', 'Distancia y ruta', 'Geodésica (Vincenty) y ruta OSRM');
  vg('dest', DEST.layer, 'Resultados', 'Destinos', 'Tabla de destinos (pestaña Distancias)');
  vg('routes', DEST.routes, 'Resultados', 'Rutas a destinos', 'OSRM (servidor público)');
  vg('labels', labelLayer, 'Referencia', 'Etiquetas de predios', 'Atributo elegido en Resumen');
  for (const p of Object.keys(PANE_GROUP)) { if (!paneHas(p) && !TV.paneHidden.has(p)) continue; const el = map.getPane(p); if (!el) continue;
    E.push({ id: 'pane:' + p, g: 'Imágenes y ráster', name: PANE_GROUP[p], kind: 'ras', pane: p, meta: `capa ${p} · orden ${el.style.zIndex}`,
      vis: () => !TV.paneHidden.has(p), setVis: v => { if (v) TV.paneHidden.delete(p); else TV.paneHidden.add(p); el.style.display = v ? '' : 'none'; },
      op: () => TV.paneOp[p] ?? 1, setOp: o => { TV.paneOp[p] = o; el.style.opacity = o; },
      zoom: p === 'satPane' && SAT.active ? () => map.fitBounds(SAT.active.g.bounds) : p === 'dwPane' && DW.aoi ? () => map.fitBounds(L.geoJSON(turf.feature(DW.aoi.geom)).getBounds()) : null,
      leg: () => p === 'dwPane' && $('#dwLegend') ? $('#dwLegend').innerHTML : (p === 'satPane' || p === 'satPaneB') && $('#vLegend') ? $('#vLegend').innerHTML : '',
      src: () => p === 'satPane' && SAT.active ? `${esc(SAT.active.item.sat)} · ${fmtDate(SAT.active.item.date)} · ${esc(SAT.active.item.prov === 'pc' ? 'Planetary Computer' : 'Earth Search (AWS)')}` : p === 'dwPane' ? 'Google Dynamic World V1 (10 m) vía Earth Engine' : p === 'dtmPane' ? 'Modelo de elevación (teselas Terrarium, AWS)' : p === 'tvSwPane' ? esc(TV.swLabel || '') : '' });
  }
  return E;
}
// Orden visual entre grupos ráster (z-index de la capa del mapa)
function paneMove(p, dir) {
  const ps = Object.keys(PANE_GROUP).filter(x => map.getPane(x)).sort((a, b) => (+map.getPane(a).style.zIndex) - (+map.getPane(b).style.zIndex));
  const i = ps.indexOf(p), j = i + dir; if (i < 0 || j < 0 || j >= ps.length) return;
  const a = map.getPane(ps[i]), b = map.getPane(ps[j]), z = a.style.zIndex; a.style.zIndex = b.style.zIndex; b.style.zIndex = z;
  TV.paneOrder = Object.fromEntries(ps.map(x => [x, map.getPane(x).style.zIndex])); store.set('pane_order', TV.paneOrder); lyrRender(true);
}
if (TV.paneOrder) for (const [p, z] of Object.entries(TV.paneOrder)) { const el = map.getPane(p); if (el && +z >= 250 && +z < 400) el.style.zIndex = z; }
TV.lyrE = [];
function lyrRender(force) {
  if (!force && !$('#p-lyr').classList.contains('on')) { TV.lyrDirty = true; return; }
  TV.lyrDirty = false; const E = TV.lyrE = lyrEntries(); $('#lyrCount').textContent = `(${E.length})`;
  if (!E.length) { $('#lyrList').innerHTML = '<p class="small muted">No hay capas propias en el mapa. Cargue una cobertura, busque capas o vea una imagen satelital. El mapa base se elige arriba a la derecha.</p>'; return; }
  let g0 = null;
  $('#lyrList').innerHTML = E.map((e, k) => { const v = e.vis(), op = e.op ? e.op() : null;
    const h = (e.g !== g0 ? `<div class="lyrg">${esc(e.g)}</div>` : '') + `<div class="lyr ${v ? '' : 'off'}" data-k="${k}"><div class="top"><input type="checkbox" data-lv ${v ? 'checked' : ''} aria-label="Mostrar ${esc(e.name)}"><b title="${esc(e.name)}">${e.demo ? '<span class="tvbadge warn">EJEMPLO</span> ' : ''}${esc(e.name)}</b><span class="tvbadge">${e.kind === 'ras' ? 'ráster' : 'vector'}</span></div>
      ${e.meta ? `<div class="meta">${esc(e.meta)}</div>` : ''}
      ${op != null ? `<label class="op">Opacidad <input type="range" min="5" max="100" step="5" value="${Math.round(op * 100)}" data-lo aria-label="Opacidad de ${esc(e.name)}"><span>${Math.round(op * 100)} %</span></label>` : ''}
      <div class="acts">${e.zoom ? '<button class="btn" data-la="zoom">Zoom</button>' : ''}${e.attrs ? '<button class="btn" data-la="attrs">Atributos</button>' : ''}${e.filter ? '<button class="btn" data-la="filter">Filtrar</button>' : ''}${e.front ? '<button class="btn" data-la="front" title="Dibujar sobre los demás vectores">Al frente</button>' : ''}${e.pane ? '<button class="btn" data-la="up" title="Subir en el orden de dibujo">▲</button><button class="btn" data-la="down" title="Bajar en el orden de dibujo">▼</button>' : ''}${e.leg ? '<button class="btn" data-la="leg">Leyenda</button>' : ''}${e.src ? '<button class="btn" data-la="src">Fuente</button>' : ''}</div>
      <div class="leg" hidden></div></div>`; g0 = e.g; return h; }).join('');
}
const lyrSync = debounce(() => lyrRender(), 250);
map.on('layeradd layerremove', e => {
  const p = e.layer && e.layer.options && e.layer.options.pane;   // una capa nueva en un grupo oculto vuelve a mostrar el grupo (evita «no aparece nada»)
  if (e.type === 'layeradd' && p && TV.paneHidden.has(p)) { TV.paneHidden.delete(p); const el = map.getPane(p); if (el) el.style.display = ''; toast(`«${esc(PANE_GROUP[p] || p)}» estaba oculto en Capas activas y se volvió a mostrar.`, 'info', 4000); }
  lyrSync();
});
$('#lyrList').addEventListener('change', e => { const row = e.target.closest('[data-k]'); if (!row || !e.target.matches('[data-lv]')) return; const en = TV.lyrE[+row.dataset.k]; if (!en) return; en.setVis(e.target.checked); lyrRender(); });
$('#lyrList').addEventListener('input', e => { const row = e.target.closest('[data-k]'); if (!row || !e.target.matches('[data-lo]')) return; const en = TV.lyrE[+row.dataset.k]; if (!en || !en.setOp) return; const o = +e.target.value / 100; en.setOp(o); e.target.nextElementSibling.textContent = Math.round(o * 100) + ' %'; });
$('#lyrList').addEventListener('click', e => { const b = e.target.closest('[data-la]'); if (!b) return; const row = b.closest('[data-k]'), en = TV.lyrE[+row.dataset.k]; if (!en) return; const a = b.dataset.la, box = row.querySelector('.leg');
  if (a === 'zoom') en.zoom(); else if (a === 'attrs') en.attrs(); else if (a === 'filter') en.filter(); else if (a === 'front') en.front();
  else if (a === 'up' || a === 'down') paneMove(en.pane, a === 'up' ? 1 : -1);
  else if (a === 'leg' || a === 'src') { const html = a === 'leg' ? en.leg() : en.src(); box.innerHTML = html || '<span class="muted">Sin información.</span>'; box.hidden = box.dataset.w === a ? !box.hidden : false; box.dataset.w = a; } });
$('#lyrIdent').onclick = () => setMode('identify');
$('#lyrRefresh').onclick = () => lyrRender(true);

/* Visor de atributos con filtro (y filtro aplicable al mapa para capas buscadas) */
const dlg = document.createElement('dialog'); dlg.id = 'tvDlg'; dlg.setAttribute('aria-label', 'Tabla de atributos'); document.body.appendChild(dlg);
function tvAttrDlg(name, fc, L0) {
  const F = fc.features || [], cols = [...new Set(F.slice(0, 500).flatMap(f => Object.keys(f.properties || {}).filter(k => { const v = f.properties[k]; return v == null || typeof v !== 'object'; })))].slice(0, 30);
  dlg.innerHTML = `<div class="hd"><h2>${esc(name)} · ${fmt(F.length, 0)} elementos</h2><button class="btn" data-dx aria-label="Cerrar">✕</button></div><div class="bd">
    <div class="row"><select class="i" id="dlgF" style="width:auto" aria-label="Campo"><option value="">Cualquier campo</option>${cols.map(c => `<option>${esc(c)}</option>`).join('')}</select><input class="i" id="dlgQ" placeholder="Contiene…" style="flex:1" aria-label="Texto a buscar"></div>
    <div class="btns">${L0 && L0.fc ? '<button class="btn" data-dm>Aplicar filtro al mapa</button><button class="btn" data-dr>Quitar filtro del mapa</button>' : ''}<button class="btn" data-dcsv>CSV (filas visibles)</button><button class="btn" data-dgeo>GeoJSON (filas visibles)</button></div>
    <p class="small muted" id="dlgN"></p><div style="overflow:auto"><table><thead><tr><th>#</th>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody id="dlgB"></tbody></table></div></div>`;
  const rows = () => { const f = $('#dlgF', dlg).value, q = norm($('#dlgQ', dlg).value.trim()); if (!q) return F; return F.filter(x => { const p = x.properties || {}; return (f ? [p[f]] : cols.map(c => p[c])).some(v => v != null && norm(v).includes(q)); }); };
  const draw = () => { const R = rows(); $('#dlgN', dlg).textContent = `${fmt(R.length, 0)} de ${fmt(F.length, 0)} filas${R.length > 500 ? ' (se muestran las primeras 500)' : ''}`;
    $('#dlgB', dlg).innerHTML = R.slice(0, 500).map((x, i) => `<tr data-r="${F.indexOf(x)}"><td>${i + 1}</td>${cols.map(c => { const v = (x.properties || {})[c]; return `<td title="${esc(v ?? '')}">${esc(v ?? '')}</td>`; }).join('')}</tr>`).join(''); };
  const sub = () => ({ type: 'FeatureCollection', features: rows() });
  dlg.oninput = debounce(draw, 150); dlg.onchange = draw;
  dlg.onclick = e => { const t = e.target;
    if (t.closest('[data-dx]')) return dlg.close();
    if (t.closest('[data-dcsv]')) { const R = rows(); downloadText(fileSafe(name) + '_atributos.csv', toCSV(cols, R.map(x => cols.map(c => (x.properties || {})[c]))), 'text/csv'); return; }
    if (t.closest('[data-dgeo]')) return tvExportFC(sub(), fileSafe(name) + '_filtrado', 'geojson');
    if (t.closest('[data-dm]') && L0) { if (!L0.fAll) L0.fAll = L0.fc; const s = sub(); L0.fc = s; L0.layer.clearLayers(); L0.layer.addData(s); setLayerOpacity(L0); lyrRender(); toast(`Filtro aplicado: ${fmt(s.features.length, 0)} de ${fmt(L0.fAll.features.length, 0)} elementos en el mapa.`, 'ok', 3500); return; }
    if (t.closest('[data-dr]') && L0 && L0.fAll) { L0.fc = L0.fAll; L0.fAll = null; L0.layer.clearLayers(); L0.layer.addData(L0.fc); setLayerOpacity(L0); lyrRender(); toast('Filtro quitado.', 'info', 2500); return; }
    const tr = t.closest('tr[data-r]'); if (tr) { const f = F[+tr.dataset.r]; try { const b = L.geoJSON(f).getBounds(); if (b.isValid()) { map.fitBounds(b, { padding: [40, 40], maxZoom: 17 }); dlg.close(); } } catch (er) { } } };
  draw(); dlg.showModal(); setTimeout(() => $('#dlgQ', dlg).focus(), 0);
}

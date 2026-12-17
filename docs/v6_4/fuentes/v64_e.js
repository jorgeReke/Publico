
/* ---------- 22.8 Exportaciones validadas (geometrías, coordenadas, CRS, atributos, extensión) ---------- */
function tvValidateFC(fc) {
  const r = { n: 0, nullGeom: 0, badCoord: 0, openRing: 0, shortRing: 0, kinks: 0, kinkChecked: 0, types: {}, bbox: [Infinity, Infinity, -Infinity, -Infinity], outChile: 0 };
  const F = (fc && fc.features) || []; r.n = F.length;
  const pt = c => { if (!Array.isArray(c) || !isFinite(c[0]) || !isFinite(c[1]) || Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) { r.badCoord++; return; } if (c[0] < r.bbox[0]) r.bbox[0] = c[0]; if (c[1] < r.bbox[1]) r.bbox[1] = c[1]; if (c[0] > r.bbox[2]) r.bbox[2] = c[0]; if (c[1] > r.bbox[3]) r.bbox[3] = c[1]; };
  const ring = rg => { if (!Array.isArray(rg) || rg.length < 4) { r.shortRing++; } else { const a = rg[0], b = rg[rg.length - 1]; if (!a || !b || a[0] !== b[0] || a[1] !== b[1]) r.openRing++; } (rg || []).forEach(pt); };
  const step = Math.max(1, Math.ceil(F.length / 1500));
  F.forEach((f, i) => { const g = f && f.geometry; if (!g) { r.nullGeom++; return; } r.types[g.type] = (r.types[g.type] || 0) + 1;
    const c = g.coordinates;
    if (g.type === 'Point') pt(c); else if (g.type === 'MultiPoint' || g.type === 'LineString') (c || []).forEach(pt); else if (g.type === 'MultiLineString') (c || []).flat().forEach(pt);
    else if (g.type === 'Polygon') (c || []).forEach(ring); else if (g.type === 'MultiPolygon') (c || []).forEach(p => (p || []).forEach(ring));
    if ((g.type === 'Polygon' || g.type === 'MultiPolygon') && i % step === 0) { r.kinkChecked++; try { if (turf.kinks(f).features.length) r.kinks++; } catch (e) { } } });
  if (isFinite(r.bbox[0]) && (r.bbox[0] < -110 || r.bbox[2] > -66 || r.bbox[1] < -56.5 || r.bbox[3] > -17)) r.outChile = 1;
  r.ok = r.n > 0 && !r.badCoord && !r.openRing && !r.shortRing;
  return r;
}
function tvValidHtml(v, name, fmtx) {
  const t = Object.entries(v.types).map(([k, n]) => `${fmt(n, 0)} ${k}`).join(', ') || 'sin geometrías';
  const bb = isFinite(v.bbox[0]) ? v.bbox.map(x => fmt(x, 5)).join(', ') : '–';
  return `<div class="valid ${v.ok && !v.kinks ? '' : 'bad'}"><b>${esc(name)}.${esc(fmtx)}</b> · ${fmt(v.n, 0)} elementos (${esc(t)})<br>
    CRS: EPSG:4326 (WGS84 lon/lat) · extensión [O, S, E, N]: ${bb}${v.outChile ? ' · <b>fuera del territorio chileno continental</b>' : ''}<br>
    Coordenadas inválidas: ${fmt(v.badCoord, 0)} · anillos abiertos: ${fmt(v.openRing, 0)} · anillos con menos de 4 vértices: ${fmt(v.shortRing, 0)} · sin geometría: ${fmt(v.nullGeom, 0)}<br>
    Autointersecciones: ${fmt(v.kinks, 0)} de ${fmt(v.kinkChecked, 0)} polígonos revisados${v.kinkChecked < (v.types.Polygon || 0) + (v.types.MultiPolygon || 0) ? ' (muestra)' : ''}${v.kinks ? ' · <b>revise esas geometrías en su SIG</b>' : ''}</div>`;
}
function tvExportFC(fc, base, f) {
  if (!fc || !fc.features || !fc.features.length) throw new Error('No hay elementos para exportar.');
  const v = tvValidateFC(fc), name = fileSafe(base);
  if (v.badCoord) throw new Error(`${fmt(v.badCoord, 0)} coordenadas fuera de rango o no numéricas: no se exporta para no generar un archivo inválido.`);
  if (f === 'kml') downloadText(name + '.kml', geojsonToKML(fc, base), 'application/vnd.google-earth.kml+xml');
  else if (f === 'csv') {
    const keys = [...new Set(fc.features.slice(0, 2000).flatMap(x => Object.keys(x.properties || {}).filter(k => typeof x.properties[k] !== 'object' || x.properties[k] == null)))].slice(0, 60);
    const rows = fc.features.map(x => { let c = null; try { c = x.geometry ? turf.centroid(x).geometry.coordinates : null; } catch (e) { } const u = c ? toUTM(c[0], c[1]) : null;
      const d6 = v => v.toFixed(6).replace('.', ',');   // texto: toCSV redondea los números a 4 decimales (≈ 11 m)
      return [...keys.map(k => (x.properties || {})[k]), c ? d6(c[1]) : null, c ? d6(c[0]) : null, u ? u.z + 'S' : null, u ? String(Math.round(u.e)) : null, u ? String(Math.round(u.n)) : null]; });
    downloadText(name + '.csv', toCSV([...keys, 'centroide_lat', 'centroide_lon', 'utm_huso_wgs84', 'utm_este_m', 'utm_norte_m'], rows), 'text/csv');
  } else downloadText(name + '.geojson', JSON.stringify(fc), 'application/geo+json');
  const html = tvValidHtml(v, name, f === 'kml' ? 'kml' : f === 'csv' ? 'csv' : 'geojson');
  const vb = $('#expValid'); if (vb) vb.innerHTML = html;
  actLog(`Exportación ${f.toUpperCase()}: ${name}`, v.ok && !v.kinks ? 'ok' : 'warn', `${v.n} elementos${v.kinks ? ', ' + v.kinks + ' con autointersección' : ''}`, 'tarea');
  return html;
}
const predFC = () => { const ix = exportIdx(); return { type: 'FeatureCollection', features: ix.map(i => ({ type: 'Feature', properties: { ...S.feats[i].properties, area_calc_ha: +S.area[i].toFixed(4) }, geometry: S.feats[i].geometry })) }; };
function expRender() {
  const rows = [];
  const R = (name, info, acts) => rows.push(`<div class="expRow"><b>${esc(name)}</b><span class="small muted" style="flex:1 1 100%">${info}</span>${acts}</div>`);
  const B = (id, t, dis) => `<button class="btn" data-x="${id}" ${dis ? 'disabled' : ''}>${t}</button>`;
  const np = S.feats.length ? exportIdx().length : 0;
  R('Predios', S.feats.length ? `${fmt(np, 0)} ${S.sel.size ? 'seleccionados' : 'que cumplen los filtros'} de ${fmt(S.feats.length, 0)}` : 'Cargue una cobertura primero.', B('p:geojson', 'GeoJSON', !np) + B('p:kml', 'KML', !np) + B('p:csv', 'CSV + UTM', !np) + B('p:csvorig', 'CSV original', !np));
  R('Dibujos', DRAW.items.length ? fmt(DRAW.items.length, 0) + ' elementos' : 'Sin dibujos.', B('d:geojson', 'GeoJSON', !DRAW.items.length) + B('d:kml', 'KML (con estilos)', !DRAW.items.length));
  QS.layers.filter(l => l.fc).forEach(l => R('Capa: ' + l.name, `${fmt(l.fc.features.length, 0)} elementos${l.demo ? ' · EJEMPLO' : ''}`, B('q' + l.id + ':geojson', 'GeoJSON') + B('q' + l.id + ':kml', 'KML') + B('q' + l.id + ':csv', 'CSV')));
  R('Áreas cosechadas estimadas', SAT.harvest ? `${fmt(SAT.harvest.features.length, 0)} polígonos (estimación heurística)` : 'Sin resultado: use Imágenes › «¿Hubo cosecha o pérdida?» o Comparar › multitemporal.', B('h:geojson', 'GeoJSON', !SAT.harvest) + B('h:kml', 'KML', !SAT.harvest));
  const sx = [['xTif', 'GeoTIFF'], ['xPng', 'PNG + PGW'], ['xJson', 'JSON'], ['xCsv', 'CSV']].filter(([id]) => $('#' + id));
  R('Imagen satelital activa', SAT.active ? `${esc(SAT.active.item.sat)} ${fmtDate(SAT.active.item.date)} · recorte del área, índices y estadísticas` : 'Vea primero una escena en Imágenes satelitales.', sx.map(([id, t]) => B('s:' + id, t, !SAT.active || $('#' + id).disabled)).join(''));
  R('Dynamic World', DW.st === 'on' ? 'Resultados en la sección «Exportar» de la pestaña' : 'Requiere conexión a Earth Engine', B('dw', 'Ir a sus exportaciones'));
  R('Proyecto', 'Archivo .terravista.json para respaldar o compartir', B('prj', 'Exportar proyecto actual'));
  R('Historial de actividad', `${fmt(ACT.hist.length, 0)} registros de esta sesión`, B('act', 'CSV', !ACT.hist.length));
  R('Mapa', 'Imagen para imprimir o guardar como PDF (diálogo de impresión del navegador)', B('print', 'Imprimir mapa'));
  $('#expList').innerHTML = rows.join('');
}
$('#expList').addEventListener('click', async e => {
  const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x, [k, f] = x.split(':');
  try {
    if (k === 'p') { if (f === 'csvorig') return exportCSV(); tvExportFC(predFC(), baseName() + '_seleccion', f); }
    else if (k === 'd') { if (f === 'kml') { exportDrawKML(); $('#expValid').innerHTML = tvValidHtml(tvValidateFC(drawFC()), 'dibujos_gis_biomasa', 'kml'); } else tvExportFC(drawFC(), 'dibujos_terravista', 'geojson'); }
    else if (k.startsWith('q')) { const L0 = QS.layers.find(l => 'q' + l.id === k); if (L0) tvExportFC(L0.fc, L0.name, f); }
    else if (k === 'h') tvExportFC(SAT.harvest, 'areas_cosechadas_estimadas', f);
    else if (k === 's') { const el = $('#' + f); if (el && !el.disabled) el.click(); }
    else if (k === 'dw') { tvTab('dw'); const d = $('#dwExpOut'); if (d) d.scrollIntoView({ block: 'center' }); }
    else if (k === 'prj') { const d = await prjSnapshot($('#prjName').value.trim() || 'proyecto'); downloadText(fileSafe(d.name) + '.terravista.json', JSON.stringify(d), 'application/json'); actLog('Proyecto exportado: ' + d.name, 'ok', tvBytes(JSON.stringify(d).length), 'tarea'); }
    else if (k === 'act') $('#actCsv').click();
    else if (k === 'print') { const p = $('#btnPrint') || [...document.querySelectorAll('.leaflet-control button,.leaflet-control a')].find(a => /imprim/i.test(a.title || '')); p ? p.click() : window.print(); }
  } catch (er) { $('#expValid').innerHTML = `<div class="valid bad">${esc(er.message)}</div>`; }
});
// Informe de análisis (solo lo calculado en la sesión; mapa vectorial SVG sin teselas de terceros)
function aoiSvg(geoms, W = 640, H = 420) {
  const all = geoms.filter(Boolean); if (!all.length) return '';
  const bb = turf.bbox(turf.featureCollection(all.map(g => turf.feature(g.g)))), lat0 = (bb[1] + bb[3]) / 2, kx = Math.cos(lat0 * Math.PI / 180);
  const w = (bb[2] - bb[0]) * kx || 1e-6, h = (bb[3] - bb[1]) || 1e-6, s = Math.min((W - 40) / w, (H - 40) / h), ox = (W - w * s) / 2, oy = (H - h * s) / 2;
  const P = c => `${(ox + (c[0] - bb[0]) * kx * s).toFixed(1)},${(H - oy - (c[1] - bb[1]) * s).toFixed(1)}`;
  const path = g => { const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return polys.map(p => p.map(r => 'M' + r.map(P).join('L') + 'Z').join('')).join(''); };
  const km = w * s > 0 ? (() => { const tot = turf.distance([bb[0], lat0], [bb[2], lat0]); const t = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].find(v => v >= tot / 4) || tot / 4; return { t, px: t / tot * w * s }; })() : null;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="border:1px solid #ccc;background:#f7f7f2">${all.map(o => `<path d="${path(o.g)}" fill="${o.fill || 'none'}" fill-opacity="${o.fo ?? 0.25}" stroke="${o.c}" stroke-width="${o.w || 2}" ${o.dash ? 'stroke-dasharray="6 4"' : ''}/>`).join('')}
    <g transform="translate(${W - 30},34)"><path d="M0,-18 L7,6 L0,1 L-7,6Z" fill="#222"/><text y="20" text-anchor="middle" font-size="12" font-family="sans-serif">N</text></g>
    ${km ? `<g transform="translate(20,${H - 18})"><rect width="${km.px.toFixed(1)}" height="5" fill="#222"/><text y="-4" font-size="11" font-family="sans-serif">${km.t >= 1 ? km.t + ' km' : km.t * 1000 + ' m'}</text></g>` : ''}</svg>`;
}
function tvReport() {
  const name = $('#repName').value.trim() || 'Análisis territorial', A = SAT.aoi || (DW.aoi ? { ...DW.aoi } : null), now = new Date();
  const geoms = []; if (A) geoms.push({ g: A.geom, c: '#0077b6', dash: 1, fill: 'none' });
  if (SAT.harvest) SAT.harvest.features.slice(0, 2000).forEach(f => geoms.push({ g: f.geometry, c: '#d00000', fill: '#ff1744', w: 1 }));
  DRAW.items.filter(i => i.type === 'Polygon').slice(0, 200).forEach(i => geoms.push({ g: dGeo(i).geometry, c: i.color, fill: i.color, w: 1.5, fo: 0.15 }));
  const sec = [], src = [];
  if (A) sec.push(`<h2>Área estudiada</h2><table><tr><th>Área</th><td>${esc(A.src)}</td></tr><tr><th>Superficie</th><td>${fmtHa(A.area / 1e4)}</td></tr><tr><th>Perímetro</th><td>${A.per ? fmtDist(A.per) : '–'}</td></tr><tr><th>Extensión (O,S,E,N)</th><td>${(A.bbox || turf.bbox(turf.feature(A.geom))).map(v => fmt(v, 5)).join(', ')}</td></tr><tr><th>CRS</th><td>WGS84 (EPSG:4326); superficies geodésicas</td></tr></table>`);
  if (S.feats.length) { const ix = exportIdx(), ha = ix.reduce((a, i) => a + S.area[i], 0); sec.push(`<h2>Cobertura cargada</h2><p>${esc(S.src ? S.src.name : '')}: ${fmt(S.feats.length, 0)} polígonos; ${fmt(ix.length, 0)} ${S.sel.size ? 'seleccionados' : 'activos'} (${fmtHa(ha)}).</p>`); src.push('Cobertura del usuario: ' + esc(S.src ? S.src.name + ' (' + S.src.crs + ')' : '')); }
  const wc = $('#wizOut .wcard:not(.run)'); if (wc) { sec.push(`<h2>Resultado del asistente de Imágenes</h2><div class="card">${esc(tvStrip(wc.innerHTML)).slice(0, 1600)}</div>`); }
  if (SAT.active) { src.push(`${esc(SAT.active.item.sat)} ${fmtDate(SAT.active.item.date)} (${SAT.active.item.prov === 'pc' ? 'Microsoft Planetary Computer' : 'Earth Search, AWS'})${SAT.active.item.demo ? ' · EJEMPLO SINTÉTICO' : ''}`);
    try { const ids = ['NDVI', 'EVI', 'GCI', 'MSAVI', 'NDMI', 'NBR', 'SAVI']; const rows = ids.map(n => { const st = statsOf(indexArr(SAT.active, n), SAT.active.g); return st && st.n ? `<tr><td>${n}</td><td>${fmt(st.mean, 3)}</td><td>${fmt(st.median ?? st.p50 ?? NaN, 3)}</td><td>${fmt(st.p10, 3)}</td><td>${fmt(st.p90, 3)}</td><td>${fmt(st.n, 0)}</td></tr>` : ''; }).join('');
      if (rows) sec.push(`<h2>Indicadores espectrales · escena ${fmtDate(SAT.active.item.date)}</h2><table><thead><tr><th>Índice</th><th>Media</th><th>Mediana</th><th>P10</th><th>P90</th><th>Píxeles válidos</th></tr></thead><tbody>${rows}</tbody></table><p class="m">Solo píxeles dentro del área, sin nubes ni sombras (máscara SCL/QA) y con reflectancia válida; resolución nativa 10–20 m remuestreada a la grilla de análisis.</p>`); } catch (e) { } }
  if (TV.lastMT) { const M = TV.lastMT; sec.push(`<h2>Comparación entre fechas</h2><p>${esc(M.idx)} entre ${fmtDate(M.A)} y ${fmtDate(M.B)} · ${esc(M.area)}: Δ medio ${isFinite(M.mean) ? sgn(M.mean, 3) : '–'}; descenso ≥ ${fmt(M.th, 1)} en ${isFinite(M.lo) ? fmt(M.lo * 100, 1) : '–'} % y aumento en ${isFinite(M.hi) ? fmt(M.hi * 100, 1) : '–'} % de ${fmt(M.n, 0)} píxeles válidos.${M.demo ? ' <b>EJEMPLO SINTÉTICO.</b>' : ''}</p>`); }
  if (SAT.harvest) sec.push(`<h2>Áreas cosechadas estimadas</h2><p>${fmt(SAT.harvest.features.length, 0)} polígonos, ${fmtHa(SAT.harvest.features.reduce((a, f) => a + (f.properties.superficie_ha || 0), 0))} (estimación heurística, ver limitaciones).</p>`);
  if (DW.res && DW.res.stats) { sec.push('<h2>Dynamic World</h2>' + ($('#dwStatsOut') ? $('#dwStatsOut').innerHTML : '')); src.push('Google Dynamic World V1 (10 m) vía Earth Engine'); }
  if (!sec.length) throw new Error('Aún no hay área ni resultados para informar. Defina un área o ejecute un análisis.');
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(name)} · TerraVista</title><style>body{font:14px/1.5 system-ui,sans-serif;max-width:880px;margin:24px auto;color:#1e2a22;padding:0 16px}h1{color:#1d3a29;margin-bottom:0}.m{color:#666;font-size:12.5px}h2{color:#2c5a3c;border-bottom:1px solid #ddd;padding-bottom:3px;margin-top:22px}table{border-collapse:collapse;width:100%;font-size:13px}th,td{border:1px solid #ddd;padding:4px 7px;text-align:left}th{background:#f2efe6}.card{background:#f7f7f2;border:1px solid #ddd;padding:8px 10px;border-radius:6px}@media print{body{margin:0}}</style></head><body>
<h1>${esc(name)}</h1><div class="m">TerraVista v${TV.ver} · Prop. Jorge Requena R. · generado ${esc(now.toLocaleString('es-CL'))}</div>
${geoms.length ? `<h2>Mapa</h2>${aoiSvg(geoms)}<p class="m">Azul discontinuo: área estudiada · rojo: áreas cosechadas estimadas · colores: dibujos. Proyección equirectangular local (solo ilustrativa).</p>` : ''}
${sec.join('\n')}
<h2>Fuentes de datos</h2><ul>${src.length ? src.map(s => `<li>${s}</li>`).join('') : '<li>Sin fuentes externas en este informe.</li>'}</ul>
<h2>Limitaciones metodológicas</h2><ul><li>Los índices espectrales son mediciones de reflectancia; la biomasa, el estrés y las áreas cosechadas son estimaciones heurísticas sin calibración de terreno.</li><li>Un cambio entre dos fechas no identifica su causa (cosecha, fenología, sequía, nubes residuales o diferencias de iluminación).</li><li>Superficies calculadas sobre esfera geodésica (diferencia &lt; 0,1 % respecto del elipsoide WGS84 en la zona centro-sur).</li><li>Resolución: Sentinel-2 10 m (bandas visibles/NIR) y 20 m (SWIR); Dynamic World 10 m.</li></ul>
</body></html>`;
  downloadText(fileSafe(name) + '_informe.html', html, 'text/html'); actLog('Informe: ' + name, 'ok', sec.length + ' secciones', 'tarea');
  return html;
}
$('#repGo').onclick = () => { try { tvReport(); toast('Informe descargado (ábralo y use Imprimir › Guardar como PDF).', 'ok', 5000); } catch (e) { toast(esc(e.message), 'warn'); } };

/* ---------- 22.9 Proyectos (IndexedDB, 10 versiones), áreas de interés guardadas y recuperación de sesión ---------- */
const IDB = { db: null };
function idb() {
  if (IDB.db) return Promise.resolve(IDB.db);
  return new Promise((res, rej) => { if (!window.indexedDB) return rej(new Error('Este navegador no ofrece IndexedDB (¿modo privado?).'));
    const q = indexedDB.open('terravista', 1);
    q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('prj')) d.createObjectStore('prj', { keyPath: 'id' }); if (!d.objectStoreNames.contains('aoi')) d.createObjectStore('aoi', { keyPath: 'id' }); };
    q.onsuccess = () => res(IDB.db = q.result); q.onerror = () => rej(q.error || new Error('IndexedDB no disponible')); });
}
const idbAll = st => idb().then(d => new Promise((res, rej) => { const r = d.transaction(st).objectStore(st).getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => rej(r.error); }));
const idbPut = (st, v) => idb().then(d => new Promise((res, rej) => { const tx = d.transaction(st, 'readwrite'); tx.objectStore(st).put(v); tx.oncomplete = () => res(v); tx.onerror = () => rej(tx.error || new Error('No se pudo guardar (¿cuota llena?)')); }));
const idbDel = (st, id) => idb().then(d => new Promise((res, rej) => { const tx = d.transaction(st, 'readwrite'); tx.objectStore(st).delete(id); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }));
const PRJ_SCHEMA = 'terravista-proyecto', PRJ_VER = 1, PRJ_MAXV = 10, QS_MAX = 5 * 1048576;
async function prjSnapshot(name, light) {
  const c = map.getCenter();
  const qs = light ? [] : QS.layers.filter(l => l.fc).map(l => ({ name: l.name, color: l.color, op: l.op, on: l.on, demo: !!l.demo, fc: l.fAll || l.fc })).filter(x => JSON.stringify(x.fc).length <= QS_MAX);
  return { schema: PRJ_SCHEMA, version: PRJ_VER, app: 'TerraVista v' + TV.ver, name: String(name).slice(0, 80), saved: new Date().toISOString(),
    view: { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6), z: map.getZoom() }, base: curBaseKey, dark: document.body.classList.contains('dark'), area: TV.area,
    draw: drawFC(), aoi: SAT.aoi ? { src: SAT.aoi.src, geom: SAT.aoi.geom } : null, dwAoi: DW.aoi ? { src: DW.aoi.src, geom: DW.aoi.geom } : null,
    cover: S.feats.length ? { name: S.src ? S.src.name : '', n: S.feats.length, sel: [...S.sel].slice(0, 20000) } : null,
    search: qs, idx: gIdx(), pane: { hidden: [...TV.paneHidden], op: TV.paneOp },
    log: ACT.hist.filter(t => t.kind !== 'red').slice(0, 60).map(t => ({ t: new Date(t.t0).toISOString(), n: t.name, st: t.st })) };
}
function prjCheck(d) {
  if (!d || d.schema !== PRJ_SCHEMA) throw new Error('El archivo no es un proyecto de TerraVista.');
  if (!(d.version >= 1 && d.version <= PRJ_VER)) throw new Error('Versión de proyecto no compatible: ' + esc(String(d.version)));
  const v = d.view || {}; if (!(isFinite(v.lat) && Math.abs(v.lat) <= 90 && isFinite(v.lng) && Math.abs(v.lng) <= 180 && isFinite(v.z) && v.z >= 0 && v.z <= 22)) throw new Error('Vista del mapa no válida en el proyecto.');
  for (const k of ['aoi', 'dwAoi']) if (d[k] && !validPolyGeom(d[k].geom)) throw new Error('Área de interés no válida en el proyecto.');
  if (d.draw && (d.draw.type !== 'FeatureCollection' || !Array.isArray(d.draw.features))) throw new Error('Dibujos no válidos en el proyecto.');
  if (d.draw && tvValidateFC(d.draw).badCoord) throw new Error('Los dibujos del proyecto tienen coordenadas fuera de rango.');
  if (d.search && !Array.isArray(d.search)) throw new Error('Capas del proyecto no válidas.');
  return d;
}
async function prjApply(d) {
  prjCheck(d); const notes = [];
  if (d.base && basemaps[d.base]) setBase(d.base);
  if (!!d.dark !== document.body.classList.contains('dark')) $('#btnTheme').click();
  map.setView([d.view.lat, d.view.lng], d.view.z, { animate: false });
  if (d.draw && d.draw.features.length) {
    if (DRAW.items.length) notes.push(`se agregaron ${d.draw.features.length} dibujos a los ${DRAW.items.length} existentes`);
    await importDraw(new File([JSON.stringify(d.draw)], 'proyecto.geojson', { type: 'application/geo+json' }));
    map.setView([d.view.lat, d.view.lng], d.view.z, { animate: false });
  }
  if (d.aoi) try { setAOI(d.aoi); } catch (e) { notes.push('área de Imágenes no aplicada: ' + e.message); }
  if (d.dwAoi) try { dwSetAoi(d.dwAoi); } catch (e) { notes.push('área de Dynamic World no aplicada: ' + e.message); }
  for (const x of (d.search || [])) { try { tvValidateFC(x.fc); const color = /^#[0-9a-f]{6}$/i.test(x.color || '') ? x.color : '#2b6cb0';
    const L0 = { id: ++QS.seq, rid: 'prj' + QS.seq, name: String(x.name || 'Capa').slice(0, 120), color, on: x.on !== false, op: Math.min(1, Math.max(0.05, +x.op || 0.85)), demo: !!x.demo, fc: x.fc };
    L0.layer = L.geoJSON(x.fc, { renderer: canvasR, style: () => ({ color, weight: 2, opacity: 0.9, fillColor: color, fillOpacity: 0.25 }), pointToLayer: (f, ll) => L.circleMarker(ll, { renderer: canvasR, radius: 6, color: '#fff', weight: 1.5, fillColor: color, fillOpacity: 0.95 }), onEachFeature: (f, l) => l.bindPopup(() => featHtml(L0, f)) });
    if (L0.on) L0.layer.addTo(map); QS.layers.push(L0); setLayerOpacity(L0); } catch (e) { notes.push('capa omitida: ' + (x.name || '')); } }
  if ((d.search || []).length) renderLayers();
  if (d.cover && d.cover.sel && d.cover.sel.length) {
    if (S.feats.length === d.cover.n && (!S.src || S.src.name === d.cover.name)) { S.sel = new Set(d.cover.sel.filter(i => Number.isInteger(i) && i >= 0 && i < S.feats.length)); refreshStyles(); notes.push(`${fmt(S.sel.size, 0)} predios seleccionados`); }
    else notes.push(`cargue «${d.cover.name}» (${fmt(d.cover.n, 0)} polígonos) y vuelva a abrir el proyecto para recuperar la selección`);
  }
  if (d.idx) wizSetIdx(d.idx);
  if (d.area) setArea(d.area, false);
  actLog('Proyecto abierto: ' + d.name, 'ok', notes.join('; '), 'tarea');
  return notes;
}
async function prjSave(name) {
  if (!name) throw new Error('Escriba un nombre para el proyecto.');
  const d = await prjSnapshot(name), id = 'p_' + norm(name).replace(/[^a-z0-9]+/g, '_').slice(0, 60);
  const all = await idbAll('prj'), cur = all.find(x => x.id === id) || { id, name: d.name, versions: [] };
  const v = (cur.versions[0] ? cur.versions[0].v : 0) + 1;
  cur.versions.unshift({ v, saved: d.saved, size: JSON.stringify(d).length, data: d }); cur.versions = cur.versions.slice(0, PRJ_MAXV); cur.updated = d.saved; cur.name = d.name;
  await idbPut('prj', cur); actLog(`Proyecto guardado: ${d.name} (v${v})`, 'ok', tvBytes(cur.versions[0].size), 'tarea'); prjRender();
  return { name: d.name, v };
}
async function prjRender() {
  let P = []; try { P = await idbAll('prj'); } catch (e) { $('#prjList').innerHTML = `<p class="small muted">${esc(e.message)}</p>`; return; }
  const auto = P.find(p => p.id === '__auto'); P = P.filter(p => p.id !== '__auto').sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
  $('#prjAuto').innerHTML = auto && auto.versions[0] ? `<div class="valid">Sesión anterior guardada automáticamente el ${esc(new Date(auto.versions[0].saved).toLocaleString('es-CL'))}. <button class="btn" data-pa="__auto:0" style="height:24px">Recuperar</button></div>` : '';
  $('#prjList').innerHTML = P.length ? P.map(p => `<div class="tvprj" data-p="${esc(p.id)}"><div class="top"><b>${esc(p.name)}</b><span class="small muted">${esc(new Date(p.updated).toLocaleString('es-CL'))}</span></div>
    <div class="btns"><select class="i" data-pv style="width:auto;height:26px" aria-label="Versión">${p.versions.map((v, i) => `<option value="${i}">v${v.v} · ${esc(new Date(v.saved).toLocaleString('es-CL'))} · ${tvBytes(v.size)}</option>`).join('')}</select><button class="btn" data-pa>Abrir</button><button class="btn" data-pe>Exportar</button><button class="btn warn" data-pd>Eliminar</button></div></div>`).join('') : '<p class="small muted">Aún no hay proyectos guardados.</p>';
  const A = await idbAll('aoi').catch(() => []);
  $('#aoiList').innerHTML = A.length ? A.sort((a, b) => String(b.saved).localeCompare(String(a.saved))).map(a => `<div class="tvprj" data-a="${esc(a.id)}"><div class="top"><b>${esc(a.name)}</b><span class="small muted">${fmtHa(a.ha)}</span></div><div class="btns"><button class="btn" data-ai="sat">Usar en Imágenes</button><button class="btn" data-ai="dw">Usar en Dynamic World</button><button class="btn" data-ai="zoom">Zoom</button><button class="btn" data-ai="geo">GeoJSON</button><button class="btn warn" data-ai="del">Eliminar</button></div></div>`).join('') : '<p class="small muted">Sin áreas guardadas.</p>';
}
$('#prjSave').onclick = async () => { try { const r = await prjSave($('#prjName').value.trim()); toast(`Proyecto «${esc(r.name)}» guardado (versión ${r.v}).`, 'ok', 4000); } catch (e) { toast(esc(e.message), 'warn'); } };
$('#prjImp').onclick = () => $('#prjFile').click();
$('#prjFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { if (f.size > 50 * 1048576) throw new Error('El archivo supera 50 MB.'); const d = JSON.parse(await f.text()); const n = await prjApply(d); $('#prjName').value = d.name; toast(`Proyecto «${esc(d.name)}» abierto${n.length ? ': ' + esc(n.join('; ')) : ''}.`, 'ok', 7000); }
  catch (er) { toast('No se pudo importar el proyecto: ' + esc(er.message), 'error'); } };
$('#p-proy').addEventListener('click', async e => {
  const t = e.target;
  try {
    if (t.id === 'prjAct') return actOpen(true);
    const pa = t.closest('[data-pa]'), row = t.closest('[data-p]');
    if (pa && pa.dataset.pa) { const P = await idbAll('prj'), a = P.find(x => x.id === '__auto'); if (a) { const n = await prjApply(a.versions[0].data); toast('Sesión recuperada' + (n.length ? ': ' + esc(n.join('; ')) : '.'), 'ok', 6000); } return; }
    if (row) { const P = await idbAll('prj'), p = P.find(x => x.id === row.dataset.p); if (!p) return; const v = p.versions[+row.querySelector('[data-pv]').value] || p.versions[0];
      if (t.closest('[data-pa]')) { const n = await prjApply(v.data); $('#prjName').value = p.name; toast(`Proyecto «${esc(p.name)}» v${v.v} abierto${n.length ? ': ' + esc(n.join('; ')) : ''}.`, 'ok', 7000); }
      else if (t.closest('[data-pe]')) downloadText(fileSafe(p.name) + `_v${v.v}.terravista.json`, JSON.stringify(v.data), 'application/json');
      else if (t.closest('[data-pd]')) { if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = '¿Seguro? Clic otra vez'; setTimeout(() => { t.dataset.sure = ''; t.textContent = 'Eliminar'; }, 4000); return; } await idbDel('prj', p.id); actLog('Proyecto eliminado: ' + p.name, 'ok', '', 'tarea'); prjRender(); }
      return; }
    const ar = t.closest('[data-a]'), ai = t.closest('[data-ai]');
    if (ar && ai) { const A = (await idbAll('aoi')).find(x => x.id === ar.dataset.a); if (!A) return; const k = ai.dataset.ai;
      if (k === 'sat') { setAOI({ src: A.name, geom: A.geom }); tvTab('sat'); toast('Área aplicada en Imágenes satelitales.', 'ok', 3000); }
      else if (k === 'dw') { dwSetAoi({ src: A.name, geom: A.geom }); tvTab('dw'); toast('Área aplicada en Dynamic World.', 'ok', 3000); }
      else if (k === 'zoom') map.fitBounds(L.geoJSON(turf.feature(A.geom)).getBounds(), { padding: [20, 20] });
      else if (k === 'geo') tvExportFC({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { nombre: A.name, ha: +A.ha.toFixed(4) }, geometry: A.geom }] }, 'aoi_' + A.name, 'geojson');
      else if (k === 'del') { if (ai.dataset.sure !== '1') { ai.dataset.sure = '1'; ai.textContent = '¿Seguro?'; setTimeout(() => { ai.dataset.sure = ''; ai.textContent = 'Eliminar'; }, 4000); return; } await idbDel('aoi', A.id); prjRender(); } }
  } catch (er) { toast(esc(er.message), 'error'); }
});
$('#aoiKeep').onclick = async () => {
  let a = null; try { a = SAT.aoi || DW.aoi || tvAreaFromChoice(S.sel.size ? 'sel' : 'draw'); } catch (e) { return toast('No hay área actual: defina un área en Imágenes o Dynamic World, seleccione predios o dibuje un polígono.', 'warn'); }
  const name = (prompt('Nombre del área de interés:', a.src || 'Área') || '').trim().slice(0, 80); if (!name) return;
  try { await idbPut('aoi', { id: 'a_' + Date.now(), name, geom: a.geom, ha: turf.area(turf.feature(a.geom)) / 1e4, saved: new Date().toISOString() }); prjRender(); toast('Área guardada.', 'ok', 2500); } catch (e) { toast(esc(e.message), 'error'); }
};
// Autoguardado liviano (vista, mapa base, dibujos y áreas) cada 60 s si cambió, y al salir
TV.autoSig = '';
async function autoSave() { try { const d = await prjSnapshot('Sesión anterior', true); const sig = JSON.stringify([d.view, d.base, d.draw, d.aoi, d.dwAoi, d.area]); if (sig === TV.autoSig) return; TV.autoSig = sig; await idbPut('prj', { id: '__auto', name: 'Sesión anterior', updated: d.saved, versions: [{ v: 1, saved: d.saved, size: sig.length, data: d }] }); } catch (e) { } }
if (location.hash !== '#test') { TV.autoT = setInterval(autoSave, 60000); window.addEventListener('pagehide', autoSave); }

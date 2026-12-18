
/* =====================================================================================
   24. v6.6 PLUS — capas forestales, enlace para compartir y mapa de calor
   Módulo agregado al final: no cambia el código anterior; se conecta a Capas activas
   envolviendo lyrEntries (mismo patrón que la sección 23).
   ===================================================================================== */
TV.ver = '6.6 PLUS';

/* ---------- 24.1 Pérdida de cobertura arbórea (Hansen/UMD, Global Forest Change v1.13, 2001–2025) ---------- */
// Teselas públicas (CORS abierto) en las que el canal verde codifica el año: G = 255 − (año − 2001) × 255/24.
// La estadística lee el GeoTIFF original de 30 m (franjas LZW, lecturas por rango) con geotiff.js, ya usado por Imágenes.
const FOR = {
  Y0: 2001, Y1: 2025, VER: 'v1.13',
  TILE: 'https://storage.googleapis.com/earthenginepartners-hansen/tiles/gfc_v1.13/loss_year_alpha/{z}/{x}/{y}.png',
  TIF: n => `https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/Hansen_GFC-2025-v1.13_lossyear_${n}.tif`,
  PX: 0.00025, MAXPX: 25e6,
  on: false, y0: 2001, y1: 2025, op: 0.85, lyr: null, stats: null, chart: null, run: 0,
};
map.createPane('forPane'); map.getPane('forPane').style.zIndex = 357; map.getPane('forPane').style.pointerEvents = 'none';
const forYearOfG = g => FOR.Y0 + Math.round((255 - g) * (FOR.Y1 - FOR.Y0) / 255);
const forColor = y => { const g = Math.round(255 - (y - FOR.Y0) * 255 / (FOR.Y1 - FOR.Y0)); return `rgb(255,${g},0)`; };
const ForLayer = L.GridLayer.extend({
  createTile(c, done) {
    const t = document.createElement('canvas'); t.width = t.height = 256;
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const x = t.getContext('2d'); x.drawImage(img, 0, 0);
        if (FOR.y0 > FOR.Y0 || FOR.y1 < FOR.Y1) {   // filtro de años en el navegador
          const d = x.getImageData(0, 0, 256, 256), a = d.data;
          for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { const y = forYearOfG(a[i + 1]); if (y < FOR.y0 || y > FOR.y1) a[i + 3] = 0; }
          x.putImageData(d, 0, 0);
        }
      } catch (e) { }
      done(null, t);
    };
    img.onerror = () => done(null, t);
    img.src = L.Util.template(FOR.TILE, { z: c.z, x: c.x, y: c.y });
    return t;
  },
});
function forShow(v) {
  FOR.on = !!v;
  if (FOR.lyr) { map.removeLayer(FOR.lyr); FOR.lyr = null; }
  if (FOR.on) FOR.lyr = new ForLayer({ pane: 'forPane', opacity: FOR.op, maxZoom: 22, maxNativeZoom: 12, attribution: 'Pérdida de bosque: Hansen/UMD/Google/USGS/NASA, GFC v1.13 (CC BY 4.0)' }).addTo(map);
  const c = $('#forOn'); if (c) c.checked = FOR.on;
  forLegend(); lyrSync();
}
function forSetYears(a, b) {
  a = Math.round(+a); b = Math.round(+b);
  if (!(a >= FOR.Y0 && a <= FOR.Y1)) a = FOR.Y0; if (!(b >= FOR.Y0 && b <= FOR.Y1)) b = FOR.Y1; if (a > b) [a, b] = [b, a];
  FOR.y0 = a; FOR.y1 = b; const s0 = $('#forY0'), s1 = $('#forY1'); if (s0) s0.value = a; if (s1) s1.value = b;
  if (FOR.lyr) FOR.lyr.redraw();
  forLegend(); if (FOR.stats) forRenderStats();
}
function forLegend() {
  const el = $('#forLeg'); if (!el) return;
  const ys = []; for (let y = FOR.y0; y <= FOR.y1; y++) ys.push(y);
  el.innerHTML = `<div class="tvForBar">${ys.map(y => `<i style="background:${forColor(y)}" title="${y}"></i>`).join('')}</div><div class="tvForLab"><span>${FOR.y0}</span><span>${FOR.y1}</span></div>`;
}
/** Nombre del archivo 10°×10° de Hansen que contiene (lon, lat): esquina superior izquierda, p. ej. 30S_080W */
function forTileName(lon, lat) {
  const top = Math.ceil(lat / 10) * 10, left = Math.floor(lon / 10) * 10;
  const ns = top >= 0 ? String(top).padStart(2, '0') + 'N' : String(-top).padStart(2, '0') + 'S';
  const ew = left >= 0 ? String(left).padStart(3, '0') + 'E' : String(-left).padStart(3, '0') + 'W';
  return { n: ns + '_' + ew, top, left };
}
const FOR_R = 6371007.2;
const forRowArea = lat => (FOR.PX * Math.PI / 180) * FOR_R * FOR_R * Math.abs(Math.sin((lat + FOR.PX / 2) * Math.PI / 180) - Math.sin((lat - FOR.PX / 2) * Math.PI / 180));
/** Máscara del polígono sobre una ventana de píxeles (canvas, regla par-impar para huecos) */
function forMask(geom, x0, y0, w, h, lon0, lat0) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath();
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  for (const p of polys) for (const r of p) r.forEach(([lo, la], i) => { const px = (lo - lon0) / FOR.PX - x0, py = (lat0 - la) / FOR.PX - y0; i ? g.lineTo(px, py) : g.moveTo(px, py); });
  g.fill('evenodd');
  return g.getImageData(0, 0, w, h).data;
}
async function forStats() {
  const A = SAT.aoi || DW.aoi;
  if (!A) { forMsg('Defina primero un área de interés (Imágenes › 1. Área de interés, o «Usar predios seleccionados»). La barra 📍 muestra el área activa.', 'warn'); return null; }
  const run = ++FOR.run, bb = turf.bbox(turf.feature(A.geom));
  const npx = ((bb[2] - bb[0]) / FOR.PX) * ((bb[3] - bb[1]) / FOR.PX);
  if (npx > FOR.MAXPX) { forMsg(`El área es demasiado extensa para leer a 30 m (${fmt(npx / 1e6, 1)} millones de píxeles; máximo ${fmt(FOR.MAXPX / 1e6, 0)}). Use un área más pequeña, por ejemplo una comuna o un grupo de predios.`, 'warn'); return null; }
  forMsg('Leyendo el ráster original de 30 m (Hansen/UMD v1.13)…', 'info');
  $('#forRun').disabled = true;
  try {
    const GT = await loadLib(GEOTIFF_URL, 'GeoTIFF');
    const byY = new Array(FOR.Y1 - FOR.Y0 + 1).fill(0); let aoiHa = 0, noData = false;
    // recorre los archivos de 10° que toca el área
    const t0 = forTileName(bb[0], bb[3]), t1 = forTileName(bb[2], bb[1]);
    for (let top = t0.top; top >= t1.top; top -= 10) for (let left = t0.left; left <= t1.left; left += 10) {
      const tn = forTileName(left + 5, top - 5);
      const w0 = Math.max(bb[0], left), e0 = Math.min(bb[2], left + 10), n0 = Math.min(bb[3], top), s0 = Math.max(bb[1], top - 10);
      if (w0 >= e0 || s0 >= n0) continue;
      const x0 = Math.max(0, Math.floor((w0 - left) / FOR.PX)), x1 = Math.min(40000, Math.ceil((e0 - left) / FOR.PX));
      const y0 = Math.max(0, Math.floor((top - n0) / FOR.PX)), y1 = Math.min(40000, Math.ceil((top - s0) / FOR.PX));
      const w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) continue;
      let ras;
      try { const tif = await GT.fromUrl(FOR.TIF(tn.n), { allowFullFile: false }); const im = await tif.getImage(); ras = (await im.readRasters({ window: [x0, y0, x1, y1], samples: [0] }))[0]; }
      catch (e) { noData = true; continue; }
      if (run !== FOR.run) return null;
      const m = forMask(A.geom, x0, y0, w, h, left, top);
      for (let r = 0; r < h; r++) {
        const pa = forRowArea(top - (y0 + r + 0.5) * FOR.PX) / 1e4;
        for (let c = 0; c < w; c++) { const k = r * w + c; if (m[k * 4 + 3] < 128) continue; /* centro del píxel dentro del polígono */ aoiHa += pa; const v = ras[k]; if (v >= 1 && v <= FOR.Y1 - 2000) byY[v - 1] += pa; }
      }
    }
    if (!aoiHa) throw new Error(noData ? 'no se pudo leer el archivo de Hansen para esta zona (sin conexión o fuera de cobertura)' : 'el área no tiene píxeles válidos');
    FOR.stats = { src: A.src, aoiHa, byY, t: Date.now(), partial: noData };
    forRenderStats(); forMsg('', '');
    return FOR.stats;
  } catch (e) { forMsg('No se pudo calcular: ' + esc(e.message), 'err'); return null; }
  finally { $('#forRun').disabled = false; }
}
function forMsg(t, k) { const el = $('#forMsg'); if (!el) return; el.innerHTML = t; el.className = 'small tvMsg ' + (k || ''); el.hidden = !t; }
function forRenderStats() {
  const S0 = FOR.stats, el = $('#forOut'); if (!S0 || !el) return;
  const ys = []; for (let y = FOR.y0; y <= FOR.y1; y++) ys.push(y);
  const vals = ys.map(y => S0.byY[y - FOR.Y0]), tot = vals.reduce((a, b) => a + b, 0), all = S0.byY.reduce((a, b) => a + b, 0);
  const top = ys.map((y, i) => [y, vals[i]]).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(x => x[1] > 0);
  el.innerHTML = `<div class="small"><b>${esc(S0.src)}</b> · ${fmtHa(S0.aoiHa)}${S0.partial ? ' · <span class="warnTxt">lectura parcial</span>' : ''}</div>
    <div class="tvKpis"><div><b>${fmtHa(tot)}</b><span>perdidas ${FOR.y0}–${FOR.y1}</span></div><div><b>${fmt(tot / S0.aoiHa * 100, 1)} %</b><span>del área</span></div><div><b>${top.length ? top[0][0] : '–'}</b><span>año con más pérdida</span></div></div>
    <canvas id="forChart" height="150" aria-label="Hectáreas de pérdida por año"></canvas>
    <p class="small muted">Pérdida = reemplazo de la cobertura arbórea (cosecha, incendio, cambio de uso) detectado por Landsat a 30 m. En plantaciones la cosecha normal aparece como pérdida. ${all > tot ? `Fuera del rango elegido: ${fmtHa(all - tot)}.` : ''}</p>
    <div class="btns"><button class="btn" id="forCsv">CSV por año</button></div>`;
  if (FOR.chart) { try { FOR.chart.destroy(); } catch (e) { } FOR.chart = null; }
  if (window.Chart) FOR.chart = new Chart($('#forChart'), { type: 'bar', data: { labels: ys, datasets: [{ label: 'ha', data: vals.map(v => +v.toFixed(2)), backgroundColor: ys.map(forColor) }] },
    options: { animation: false, plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: 'ha' } } } } });
}
function forCSV() {
  const S0 = FOR.stats; if (!S0) return;
  const rows = []; for (let y = FOR.y0; y <= FOR.y1; y++) rows.push([y, +S0.byY[y - FOR.Y0].toFixed(2), +(S0.byY[y - FOR.Y0] / S0.aoiHa * 100).toFixed(3)]);
  downloadText(fileSafe('perdida_bosque_' + S0.src) + '.csv', toCSV(['anio', 'perdida_ha', 'pct_area'], rows), 'text/csv');
}

/* ---------- 24.2 Altura de dosel 1 m (Meta y WRI, 2024) vía Earth Engine (requiere la conexión de Dynamic World) ---------- */
const CHM = { ID: 'projects/sat-io/open-datasets/facebook/meta-canopy-height', on: false, lyr: null, op: 0.85, url: null, stats: null, chart: null, run: 0,
  PAL: ['#f7fcb9', '#d9f0a3', '#addd8e', '#78c679', '#41ab5d', '#238443', '#005a32', '#00361e'], CLS: [[0, 2], [2, 5], [5, 10], [10, 15], [15, 20], [20, 30], [30, 99]] };
map.createPane('chmPane'); map.getPane('chmPane').style.zIndex = 356; map.getPane('chmPane').style.pointerEvents = 'none';
const chmNeed = () => { if (DW.st !== 'on') throw new Error('requiere conectar Google Earth Engine (Dynamic World › 0. Conexión)'); };
function chmImg() { const ee = eeL(); return ee.ImageCollection(CHM.ID).mosaic().select(0).rename('h'); }
function chmMsg(t, k) { const el = $('#chmMsg'); if (!el) return; el.innerHTML = t; el.className = 'small tvMsg ' + (k || ''); el.hidden = !t; }
async function chmShow(v) {
  if (!v) { CHM.on = false; if (CHM.lyr) map.removeLayer(CHM.lyr); CHM.lyr = null; const c = $('#chmOn'); if (c) c.checked = false; lyrSync(); return; }
  try {
    chmNeed();
    if (!CHM.url) { chmMsg('Pidiendo la capa a Earth Engine…', 'info'); const im = chmImg(); CHM.url = await dwMapUrl(im.updateMask(im.gte(1)), { min: 0, max: 30, palette: CHM.PAL }); }
    if (CHM.lyr) map.removeLayer(CHM.lyr);
    CHM.lyr = L.tileLayer(CHM.url, { pane: 'chmPane', opacity: CHM.op, maxZoom: 22, maxNativeZoom: 18, attribution: 'Altura de dosel © Meta y WRI (CC BY 4.0) vía Earth Engine' }).addTo(map);
    CHM.on = true; chmMsg('', '');
  } catch (e) { CHM.on = false; chmMsg('No se pudo mostrar la altura de dosel: ' + esc(e.message), 'warn'); }
  const c = $('#chmOn'); if (c) c.checked = CHM.on; lyrSync();
}
async function chmStats() {
  const A = DW.aoi || SAT.aoi;
  try {
    chmNeed();
    if (!A) throw new Error('defina primero un área de interés');
    const km2 = A.area ? A.area / 1e6 : turf.area(turf.feature(A.geom)) / 1e6;
    if (km2 > DW_MAX_IDX_KM2) throw new Error(`el área (${fmt(km2, 0)} km²) supera ${fmt(DW_MAX_IDX_KM2, 0)} km²; use un área menor`);
    const run = ++CHM.run, scale = km2 > 200 ? 30 : km2 > 20 ? 10 : 5;
    $('#chmRun').disabled = true; chmMsg(`Calculando en Earth Engine (píxel de ${scale} m)…`, 'info');
    const ee = eeL(), g = eeG(A.geom), h = chmImg();
    const cls = CHM.CLS.reduce((im, [a, b], i) => im.where(h.gte(a).and(h.lt(b)), i), ee.Image(0)).updateMask(h.mask()).rename('c');
    const area = ee.Image.pixelArea().divide(1e4);
    const obj = ee.Dictionary({
      st: h.reduceRegion({ reducer: ee.Reducer.mean().combine(ee.Reducer.percentile([50, 90, 95]), '', true), geometry: g, scale, maxPixels: 1e10, bestEffort: true }),
      cl: area.addBands(cls).reduceRegion({ reducer: ee.Reducer.sum().group(1, 'g'), geometry: g, scale, maxPixels: 1e10, bestEffort: true }),
    });
    const r = await dwEval(obj, 'chm');
    if (run !== CHM.run) return null;
    const st = r.st || {}, groups = (r.cl && r.cl.groups) || [];
    const byC = CHM.CLS.map((_, i) => { const x = groups.find(q => +q.g === i); return x ? +x.sum : 0; });
    const pick = k => { const v = st[k] ?? st['h_' + k]; return v == null ? null : +v; };
    CHM.stats = { src: A.src, scale, mean: pick('mean'), p50: pick('p50'), p90: pick('p90'), p95: pick('p95'), byC, tot: byC.reduce((a, b) => a + b, 0) };
    chmRender(); chmMsg('', ''); return CHM.stats;
  } catch (e) { chmMsg('No se pudo calcular: ' + esc(e.message), 'warn'); return null; }
  finally { const b = $('#chmRun'); if (b) b.disabled = false; }
}
function chmRender() {
  const S0 = CHM.stats, el = $('#chmOut'); if (!S0 || !el) return;
  const m = v => v == null || !isFinite(v) ? '–' : fmt(v, 1) + ' m';
  const over5 = S0.byC.slice(2).reduce((a, b) => a + b, 0);
  el.innerHTML = `<div class="small"><b>${esc(S0.src)}</b> · píxel de ${S0.scale} m</div>
    <div class="tvKpis"><div><b>${m(S0.mean)}</b><span>altura media</span></div><div><b>${m(S0.p90)}</b><span>percentil 90</span></div><div><b>${S0.tot ? fmt(over5 / S0.tot * 100, 0) : '–'} %</b><span>con más de 5 m</span></div></div>
    <canvas id="chmChart" height="140" aria-label="Superficie por clase de altura"></canvas>
    <p class="small muted">Modelo de Meta y WRI a 1 m (imágenes Maxar, calibrado con LiDAR GEDI). Error típico de varios metros: sirve para comparar rodales, no para cubicar. Mediana ${m(S0.p50)} · percentil 95 ${m(S0.p95)}.</p>
    <div class="btns"><button class="btn" id="chmCsv">CSV por clase</button></div>`;
  if (CHM.chart) { try { CHM.chart.destroy(); } catch (e) { } CHM.chart = null; }
  if (window.Chart) CHM.chart = new Chart($('#chmChart'), { type: 'bar', data: { labels: CHM.CLS.map(([a, b]) => b >= 99 ? `> ${a} m` : `${a}–${b} m`), datasets: [{ label: 'ha', data: S0.byC.map(v => +v.toFixed(2)), backgroundColor: CHM.PAL.slice(1) }] },
    options: { animation: false, plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: 'ha' } } } } });
}
function chmCSV() {
  const S0 = CHM.stats; if (!S0) return;
  downloadText(fileSafe('altura_dosel_' + S0.src) + '.csv', toCSV(['clase_altura_m', 'superficie_ha', 'pct'], CHM.CLS.map(([a, b], i) => [b >= 99 ? `>${a}` : `${a}-${b}`, +S0.byC[i].toFixed(2), S0.tot ? +(S0.byC[i] / S0.tot * 100).toFixed(2) : 0])), 'text/csv');
}

/* ---------- 24.3 Mapa de calor por hexágonos (predios, plantas INFOR, capas buscadas o dibujos) ---------- */
const HEX = { lyr: L.featureGroup(), fc: null, cfg: null, PAL: ['#ffffb2', '#fecc5c', '#fd8d3c', '#f03b20', '#bd0026'] };
map.createPane('hexPane'); map.getPane('hexPane').style.zIndex = 395;
function hexSources() {
  const out = [];
  if (S.feats.length) out.push(['predios', `Predios cargados (${fmt(S.feats.length, 0)})`]);
  if (IND.data && IND.data.length) out.push(['infor', `Industria forestal INFOR 2025 (${fmt(IND.data.length, 0)} plantas)`]);
  for (const L0 of QS.layers) if (L0.fc && L0.fc.features.length) out.push(['qs:' + L0.id, `${L0.name} (${fmt(L0.fc.features.length, 0)})`]);
  if (DRAW.items.length) out.push(['draw', `Dibujos (${fmt(DRAW.items.length, 0)})`]);
  return out;
}
/** Puntos [lon, lat, props] de la fuente (centroides para líneas y polígonos) */
function hexPoints(src) {
  const pts = [], fromFC = fc => { for (const f of fc.features || []) { if (!f || !f.geometry) continue; let c; try { c = f.geometry.type === 'Point' ? f.geometry.coordinates : turf.centroid(f).geometry.coordinates; } catch (e) { continue; } if (Array.isArray(c) && isFinite(c[0]) && isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90) pts.push([c[0], c[1], f.properties || {}]); } };
  if (src === 'predios') { const fa = anyFilter(); S.feats.forEach((f, i) => { if (fa && S.mask[i] !== 1) return; const c = S.cent && S.cent[i]; if (c && isFinite(c[0]) && isFinite(c[1])) pts.push([c[0], c[1], Object.assign({}, f.properties, { superficie_ha: +S.area[i].toFixed(4) })]); }); }
  else if (src === 'infor') for (const r of IND.data) { if (isFinite(r[1]) && isFinite(r[2]) && Math.abs(r[1]) <= 90 && Math.abs(r[2]) <= 180) pts.push([r[2], r[1], { nombre: r[0], tipo: (r[3] || []).join(', ') }]); }
  else if (src === 'draw') fromFC(drawFC());
  else if (src.startsWith('qs:')) { const L0 = QS.layers.find(l => 'qs:' + l.id === src); if (L0 && L0.fc) fromFC(L0.fc); }
  return pts;
}
function hexNumFields(pts) {
  const c = {}; for (const p of pts.slice(0, 500)) for (const [k, v] of Object.entries(p[2])) { const n = typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+([.,]\d+)?$/.test(v.trim()) ? 1 : null); if (n != null) c[k] = (c[k] || 0) + 1; }
  return Object.keys(c).filter(k => c[k] >= Math.min(5, pts.length)).slice(0, 40);
}
const hexNum = v => typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v.replace(',', '.')) : NaN;
/** Agrupa puntos en hexágonos de lado `km` (proyección local equirectangular; error < 1 % a escala regional) */
function hexBin(pts, km, field) {
  if (!pts.length) return { type: 'FeatureCollection', features: [] };
  const lat0 = pts.reduce((a, p) => a + p[1], 0) / pts.length, kx = 111.32 * Math.cos(lat0 * Math.PI / 180), ky = 110.574;
  const s = km, SQ3 = Math.sqrt(3), bins = new Map();
  for (const [lon, lat, p] of pts) {
    const x = lon * kx, y = lat * ky;
    let q = (SQ3 / 3 * x - y / 3) / s, r = (2 / 3 * y) / s, cz = -q - r;      // coordenadas axiales (hexágono con vértice arriba)
    let rq = Math.round(q), rr = Math.round(r), rz = Math.round(cz);
    const dq = Math.abs(rq - q), dr = Math.abs(rr - r), dz = Math.abs(rz - cz);
    if (dq > dr && dq > dz) rq = -rr - rz; else if (dr > dz) rr = -rq - rz;
    const k = rq + ',' + rr; let b = bins.get(k); if (!b) bins.set(k, b = { q: rq, r: rr, n: 0, w: 0 });
    b.n++; if (field) { const v = hexNum(p[field]); if (isFinite(v)) b.w += v; }
  }
  const feats = [];
  for (const b of bins.values()) {
    const cx = s * SQ3 * (b.q + b.r / 2), cy = s * 1.5 * b.r, ring = [];
    for (let i = 0; i <= 6; i++) { const a = Math.PI / 180 * (60 * (i % 6) - 30); ring.push([+((cx + s * Math.cos(a)) / kx).toFixed(6), +((cy + s * Math.sin(a)) / ky).toFixed(6)]); }
    feats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: { n: b.n, ...(field ? { suma: +b.w.toFixed(3) } : {}), area_km2: +(1.5 * SQ3 * s * s).toFixed(3) } });
  }
  return { type: 'FeatureCollection', features: feats };
}
function hexBreaks(vals) {
  const v = vals.filter(x => isFinite(x)).sort((a, b) => a - b); if (!v.length) return [0];
  const q = [0.2, 0.4, 0.6, 0.8].map(p => v[Math.min(v.length - 1, Math.floor(p * v.length))]);
  return [...new Set(q)];
}
function hexRun() {
  const src = $('#hexSrc').value, km = DWV.num($('#hexKm').value, 0.1, 100, 2), field = $('#hexW').value || '';
  const pts = hexPoints(src);
  if (!pts.length) return hexMsg('La fuente elegida no tiene elementos con coordenadas válidas.', 'warn');
  const fc = hexBin(pts, km, field);
  if (fc.features.length > 20000) return hexMsg(`Saldrían ${fmt(fc.features.length, 0)} hexágonos: aumente el tamaño.`, 'warn');
  const key = field ? 'suma' : 'n', br = hexBreaks(fc.features.map(f => f.properties[key]));
  const col = v => HEX.PAL[Math.min(HEX.PAL.length - 1, br.filter(b => v > b).length)];
  HEX.lyr.clearLayers();
  L.geoJSON(fc, { pane: 'hexPane', style: f => ({ color: '#5a1a00', weight: 0.6, opacity: 0.8, fillColor: col(f.properties[key]), fillOpacity: 0.7 }),
    onEachFeature: (f, l) => l.bindPopup(`<b>${fmt(f.properties.n, 0)}</b> elemento(s)${field ? `<br>Suma de ${esc(field)}: <b>${fmt(f.properties.suma, 2)}</b>` : ''}<br><span class="muted">Hexágono de ${fmt(f.properties.area_km2, 1)} km²</span>`) }).addTo(HEX.lyr);
  if (!map.hasLayer(HEX.lyr)) HEX.lyr.addTo(map);
  const name = ($('#hexSrc').selectedOptions[0] || {}).textContent || src;
  HEX.fc = fc; HEX.cfg = { src, name, km, field, key, br, max: Math.max(...fc.features.map(f => f.properties[key])) };
  hexMsg(`${fmt(pts.length, 0)} elementos en ${fmt(fc.features.length, 0)} hexágonos de ${fmt(km, 1)} km de lado. Máximo por hexágono: ${fmt(HEX.cfg.max, field ? 2 : 0)}.`, 'ok');
  $('#hexLeg').innerHTML = hexLegend(); lyrSync();
  try { const b = HEX.lyr.getBounds(); if (b.isValid() && !map.getBounds().intersects(b)) map.fitBounds(b, { padding: [20, 20] }); } catch (e) { }
  return fc;
}
function hexLegend() {
  const c = HEX.cfg; if (!c) return ''; const d = c.field ? 2 : 0, b = c.br;
  const lab = i => i === 0 ? `≤ ${fmt(b[0], d)}` : i >= b.length ? `> ${fmt(b[b.length - 1], d)}` : `${fmt(b[i - 1], d)} – ${fmt(b[i], d)}`;
  return legRows(Array.from({ length: b.length + 1 }, (_, i) => [HEX.PAL[Math.min(HEX.PAL.length - 1, i)], lab(i)]));
}
function hexMsg(t, k) { const el = $('#hexMsg'); if (!el) return; el.innerHTML = t; el.className = 'small tvMsg ' + (k || ''); el.hidden = !t; }
function hexFill() {
  const s = $('#hexSrc'); if (!s) return; const cur = s.value, opts = hexSources();
  s.innerHTML = opts.length ? opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('') : '<option value="">Sin datos: cargue predios o active capas</option>';
  if (opts.some(o => o[0] === cur)) s.value = cur;
  const w = $('#hexW'), cw = w.value, f = s.value ? hexNumFields(hexPoints(s.value)) : [];
  w.innerHTML = '<option value="">Conteo de elementos</option>' + f.map(k => `<option value="${esc(k)}">Suma de «${esc(k)}»</option>`).join('');
  if (f.includes(cw)) w.value = cw;
  $('#hexGo').disabled = !opts.length;
}

/* ---------- 24.4 Capas activas: las tres capas nuevas aparecen en la lista común ---------- */
{ const _le = lyrEntries;
  lyrEntries = function () {
    const E = _le.apply(this, arguments);
    const ref = E.findIndex(e => e.g === 'Imágenes y ráster'); const at = ref < 0 ? E.length : ref;
    const add = [];
    if (FOR.lyr) add.push({ id: 'for', g: 'Capas forestales', name: `Pérdida de bosque ${FOR.y0}–${FOR.y1} (Hansen/UMD)`, kind: 'ras', meta: '30 m · color por año de pérdida',
      vis: () => map.hasLayer(FOR.lyr), setVis: v => v ? FOR.lyr.addTo(map) : map.removeLayer(FOR.lyr), op: () => FOR.op, setOp: o => { FOR.op = o; FOR.lyr.setOpacity(o); },
      leg: () => $('#forLeg') ? $('#forLeg').innerHTML : '', src: () => 'Hansen et al. (2013), Global Forest Change 2000–2025 v1.13 · University of Maryland · CC BY 4.0' });
    if (CHM.lyr) add.push({ id: 'chm', g: 'Capas forestales', name: 'Altura de dosel (Meta/WRI)', kind: 'ras', meta: '1 m · 0 a 30 m o más',
      vis: () => map.hasLayer(CHM.lyr), setVis: v => v ? CHM.lyr.addTo(map) : map.removeLayer(CHM.lyr), op: () => CHM.op, setOp: o => { CHM.op = o; CHM.lyr.setOpacity(o); },
      leg: () => legRows(CHM.CLS.map(([a, b], i) => [CHM.PAL[i + 1] || CHM.PAL[CHM.PAL.length - 1], b >= 99 ? `> ${a} m` : `${a}–${b} m`])), src: () => 'Meta y World Resources Institute, High Resolution Canopy Height Maps (CC BY 4.0), vía Google Earth Engine' });
    if (HEX.fc && HEX.lyr.getLayers().length) add.push({ id: 'hex', g: 'Resultados', name: `Mapa de calor: ${HEX.cfg.name}`, kind: 'vec', meta: `${fmt(HEX.fc.features.length, 0)} hexágonos de ${fmt(HEX.cfg.km, 1)} km`,
      vis: () => map.hasLayer(HEX.lyr), setVis: v => v ? HEX.lyr.addTo(map) : map.removeLayer(HEX.lyr), op: () => HEX.lyr._tvOp ?? 1, setOp: o => vecOpacity(HEX.lyr, o),
      zoom: () => { const b = groupBounds(HEX.lyr); if (b) map.fitBounds(b, { padding: [20, 20] }); }, attrs: () => tvAttrDlg('Mapa de calor', HEX.fc), leg: hexLegend, src: () => 'Calculado en este navegador con los elementos de la fuente elegida' });
    E.splice(at, 0, ...add);
    return E;
  };
}

/* ---------- 24.5 Enlace para compartir la vista (solo vista y capas públicas; nunca datos del usuario) ---------- */
const SHARE_TABS = () => $$('.tabs button').map(b => b.dataset.tab);
function shareState() {
  const c = map.getCenter(), p = new URLSearchParams();
  p.set('v', '1'); p.set('ll', c.lat.toFixed(5) + ',' + c.lng.toFixed(5)); p.set('z', String(map.getZoom())); p.set('b', curBaseKey || 'sat');
  const m = document.body.dataset.mod; if (MODS.includes(m)) p.set('m', m);
  const t = $('.tabs button.on'); if (m === 'gis' && t && t.dataset.tab) p.set('t', t.dataset.tab);
  if (FOR.on) p.set('loss', FOR.y0 + '-' + FOR.y1);
  if (IND.on) p.set('ind', '1');
  if (CHM.on) p.set('chm', '1');
  return p.toString();
}
function shareURL() { return location.origin + location.pathname + '#' + shareState(); }
/** Aplica un estado recibido por enlace. Valida cada valor y descarta lo desconocido. */
function shareApply(h) {
  const p = new URLSearchParams(String(h || '').replace(/^#/, '')); if (p.get('v') !== '1') return false;
  const done = [];
  const b = p.get('b'); if (b && basemaps[b]) { setBase(b); done.push('mapa base'); }
  const m = p.get('m'); if (m && MODS.includes(m)) { showMod(m, true); done.push('módulo'); }
  const t = p.get('t'); if (m === 'gis' && t && SHARE_TABS().includes(t)) tvTab(t);
  const ll = (p.get('ll') || '').split(',').map(Number), z = Math.round(+p.get('z'));
  if (ll.length === 2 && ll.every(isFinite) && Math.abs(ll[0]) <= 85 && Math.abs(ll[1]) <= 180 && z >= 2 && z <= 22) { map.setView(ll, z, { animate: false }); done.push('vista'); }
  const lo = /^(\d{4})-(\d{4})$/.exec(p.get('loss') || ''); if (lo && +lo[1] >= FOR.Y0 && +lo[2] <= FOR.Y1 && +lo[1] <= +lo[2]) { forSetYears(+lo[1], +lo[2]); forShow(true); done.push('pérdida de bosque'); }
  if (p.get('ind') === '1' && !IND.on) { const c = $('#indOn'); if (c) c.click(); }
  if (p.get('chm') === '1') TV.shareChm = true;   // se activa cuando el usuario conecte Earth Engine
  return done;
}
async function shareCopy() {
  const u = shareURL(), box = $('#shareBox'), inp = $('#shareUrl');
  if (inp) { inp.value = u; box.hidden = false; }
  try { await navigator.clipboard.writeText(u); toast('Enlace copiado. Muestra la misma vista, mapa base y capas públicas; no incluye sus predios ni archivos.', 'ok', 5000); }
  catch (e) { if (inp) { inp.focus(); inp.select(); } toast('Copie el enlace del recuadro (el navegador no permitió copiarlo solo).', 'info', 5000); }
  return u;
}

/* ---------- 24.6 Interfaz: sección nueva en Capas activas + botón Compartir ---------- */
{
  const host = $('#lyrAdd');
  host.insertAdjacentHTML('beforebegin', `
      <details class="xdet" id="tvFor"><summary>Capas forestales · pérdida de bosque 2001–2025 y altura de dosel</summary>
        <h3>Pérdida de bosque (Hansen/UMD, 30 m)</h3>
        <p class="small muted" style="margin-top:0">Sin cuenta. Cada píxel muestra el año en que se perdió la cobertura arbórea, de amarillo (2001) a rojo (2025).</p>
        <label class="chk"><input type="checkbox" id="forOn"> Mostrar en el mapa</label>
        <div class="row"><label class="small">Desde <select class="i" id="forY0" aria-label="Año inicial"></select></label><label class="small">Hasta <select class="i" id="forY1" aria-label="Año final"></select></label></div>
        <div id="forLeg" aria-hidden="true"></div>
        <div class="btns"><button class="btn" id="forRun" title="Hectáreas perdidas por año dentro del área de interés">Hectáreas por año en el área de interés</button></div>
        <div id="forMsg" class="small tvMsg" hidden aria-live="polite"></div><div id="forOut"></div>
        <h3>Altura de dosel (Meta/WRI, 1 m)</h3>
        <p class="small muted" style="margin-top:0">Requiere la conexión a Google Earth Engine de <a href="#" data-tvgo="dw">Dynamic World › 0. Conexión</a>. Útil para separar rodales jóvenes, adultos y cosechados.</p>
        <label class="chk"><input type="checkbox" id="chmOn"> Mostrar en el mapa</label>
        <div class="btns"><button class="btn" id="chmRun">Alturas en el área de interés</button></div>
        <div id="chmMsg" class="small tvMsg" hidden aria-live="polite"></div><div id="chmOut"></div>
      </details>
      <details class="xdet" id="tvHex"><summary>Mapa de calor · concentración de predios, plantas o elementos en hexágonos</summary>
        <label class="small">Fuente<select class="i" id="hexSrc"></select></label>
        <div class="row"><label class="small">Lado del hexágono (km)<select class="i" id="hexKm"><option>1</option><option selected>2</option><option>5</option><option>10</option><option>20</option></select></label>
        <label class="small">Valor<select class="i" id="hexW"></select></label></div>
        <div class="btns"><button class="btn green" id="hexGo">Generar mapa de calor</button><button class="btn" id="hexGeo">GeoJSON</button><button class="btn warn" id="hexClr">Quitar</button></div>
        <div id="hexMsg" class="small tvMsg" hidden aria-live="polite"></div><div id="hexLeg" class="tvHexLeg"></div>
      </details>`);
  const yrs = []; for (let y = FOR.Y0; y <= FOR.Y1; y++) yrs.push(`<option>${y}</option>`);
  $('#forY0').innerHTML = yrs.join(''); $('#forY1').innerHTML = yrs.join(''); forSetYears(FOR.Y0, FOR.Y1);
  $('#forOn').addEventListener('change', e => forShow(e.target.checked));
  $('#forY0').addEventListener('change', () => forSetYears($('#forY0').value, $('#forY1').value));
  $('#forY1').addEventListener('change', () => forSetYears($('#forY0').value, $('#forY1').value));
  $('#forRun').addEventListener('click', () => forStats());
  $('#forOut').addEventListener('click', e => { if (e.target.closest('#forCsv')) forCSV(); });
  $('#chmOn').addEventListener('change', e => chmShow(e.target.checked));
  $('#chmRun').addEventListener('click', () => chmStats());
  $('#chmOut').addEventListener('click', e => { if (e.target.closest('#chmCsv')) chmCSV(); });
  $('#tvHex').addEventListener('toggle', () => { if ($('#tvHex').open) hexFill(); });
  $('#hexSrc').addEventListener('change', () => { $('#hexW').value = ''; hexFill(); });
  $('#hexGo').addEventListener('click', () => hexRun());
  $('#hexClr').addEventListener('click', () => { HEX.lyr.clearLayers(); HEX.fc = null; HEX.cfg = null; $('#hexLeg').innerHTML = ''; hexMsg('', ''); lyrRender(true); });
  $('#hexGeo').addEventListener('click', () => { if (!HEX.fc) return hexMsg('Genere primero el mapa de calor.', 'warn'); tvExportFC(HEX.fc, 'mapa_calor_' + fileSafe(HEX.cfg.name), 'geojson'); });
  map.on('layeradd layerremove', debounce(() => { if ($('#tvHex').open) hexFill(); }, 400));
  // Compartir: en Capas activas y en la barra superior
  $('#lyrRefresh').insertAdjacentHTML('afterend', '<button class="btn" id="shareBtn" title="Copia un enlace con la vista actual del mapa">🔗 Compartir vista</button>');
  $('#lyrRefresh').closest('.btns').insertAdjacentHTML('afterend', '<div id="shareBox" class="small" hidden><input class="i" id="shareUrl" readonly aria-label="Enlace para compartir"><span class="muted">Incluye ubicación, zoom, mapa base, módulo y capas públicas. No incluye sus predios ni archivos: quien lo abra debe cargarlos.</span></div>');
  $('#btnCmd').insertAdjacentHTML('beforebegin', '<button class="hbtn" id="btnShare" title="Copiar enlace a esta vista" aria-label="Copiar enlace a esta vista"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg></button>');
  $('#shareBtn').addEventListener('click', shareCopy); $('#btnShare').addEventListener('click', shareCopy);
  // Earth Engine conectado después de abrir un enlace con altura de dosel
  { const _fc = dwFinishConnect; dwFinishConnect = async function () { const r = await _fc.apply(this, arguments); if (TV.shareChm && DW.st === 'on') { TV.shareChm = false; chmShow(true); } return r; }; }
  // Enlace recibido
  if (/^#v=1(&|$)/.test(location.hash)) { try { const d = shareApply(location.hash); if (d && d.length) toast('Vista abierta desde un enlace compartido: ' + d.join(', ') + '.', 'info', 5000); } catch (e) { } }
}


/* ---------- 22.10 Rendimiento: geometría de dibujo optimizada para coberturas grandes ---------- */
// Leaflet proyecta TODOS los vértices en cada zoom. Con coberturas grandes (p. ej. 11.599 polígonos y 2,2 millones de
// vértices) se dibuja una copia simplificada (tolerancia 0,5 m: invisible a escala de trabajo). Los datos originales
// (S.feats) no se tocan: superficies, filtros, selección, Identificar, exportaciones y análisis usan siempre la geometría exacta.
const DISP_TOL = 0.0000045, DISP_MIN_VERT = 300000;
TV.disp = { id: -1, feats: null, vIn: 0, vOut: 0, ms: 0, on: false };
function countVerts(g) { if (!g) return 0; const c = g.coordinates; return g.type === 'Polygon' ? c.reduce((a, r) => a + r.length, 0) : g.type === 'MultiPolygon' ? c.reduce((a, p) => a + p.reduce((b, r) => b + r.length, 0), 0) : g.type === 'LineString' ? c.length : 1; }
function tvDispFeats() {
  const mode = store.get('draw_q', 'auto');
  if (TV.disp.id === S.loadId && TV.disp.mode === mode && TV.disp.n === S.feats.length) return TV.disp.feats || S.feats;
  let vIn = 0; for (const f of S.feats) vIn += countVerts(f.geometry);
  TV.disp = { id: S.loadId, mode, n: S.feats.length, feats: null, vIn, vOut: vIn, ms: 0, on: false };
  if (mode === 'exact' || vIn < DISP_MIN_VERT) return S.feats;
  const t0 = performance.now(); let vOut = 0;
  const out = S.feats.map(f => { const g = f.geometry; if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) { vOut += countVerts(g); return f; }
    try { const s = turf.simplify(turf.feature(g), { tolerance: DISP_TOL, highQuality: false, mutate: false }).geometry; vOut += countVerts(s); return { type: 'Feature', properties: f.properties, geometry: s }; }
    catch (e) { vOut += countVerts(g); return f; } });
  Object.assign(TV.disp, { feats: out, vOut, ms: Math.round(performance.now() - t0), on: true });
  actLog('Dibujo optimizado de la cobertura', 'ok', `${fmt(vIn, 0)} → ${fmt(vOut, 0)} vértices dibujados (${fmt(TV.disp.ms, 0)} ms)`, 'tarea');
  return out;
}

/* ---------- 22.11 Configurar: preferencias, rendimiento, caché y atajos ---------- */
function lsUsage() { let tot = 0, stac = 0, dwc = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k || !k.startsWith('tp4_')) continue; const n = (localStorage.getItem(k) || '').length * 2; tot += n; if (k.startsWith('tp4_stac_')) stac += n; if (k.startsWith('tp4_dwc_')) dwc += n; } return { tot, stac, dwc }; }
function cfgRender() {
  const U = lsUsage(), mem = performance.memory ? tvBytes(performance.memory.usedJSHeapSize) : 'no disponible en este navegador', dq = store.get('draw_q', 'auto');
  const nScn = (SAT.sceneCache && SAT.sceneCache.size) || 0, nS1 = (S1.cache && S1.cache.size) || 0;
  $('#cfgBody').innerHTML = `<h2>Apariencia y navegación</h2>
    <div class="btns"><button class="btn" data-c="theme">Tema claro / oscuro</button><button class="btn" data-c="side">Ancho del panel por defecto</button></div>
    <label class="small"><input type="checkbox" data-c="all" ${document.body.classList.contains('tv-allTabs') ? 'checked' : ''}> Mostrar todas las pestañas juntas (sin áreas de trabajo)</label>
    <h2>Rendimiento</h2>
    <label class="f" for="cfgDq">Dibujo de coberturas grandes</label>
    <select class="i" id="cfgDq"><option value="auto" ${dq === 'auto' ? 'selected' : ''}>Optimizado (simplifica solo el dibujo sobre ${fmt(DISP_MIN_VERT, 0)} vértices, tolerancia 0,5 m)</option><option value="exact" ${dq === 'exact' ? 'selected' : ''}>Exacto (todos los vértices; más lento al hacer zoom)</option></select>
    <p class="small muted">${S.feats.length ? `Cobertura actual: ${fmt(TV.disp.vIn, 0)} vértices${TV.disp.on ? `, se dibujan ${fmt(TV.disp.vOut, 0)} (${fmt(100 - TV.disp.vOut / TV.disp.vIn * 100, 0)} % menos; cálculo ${fmt(TV.disp.ms, 0)} ms)` : ' (dibujo exacto)'}. Superficies, filtros, exportaciones y análisis usan siempre la geometría original.` : 'Sin cobertura cargada.'}</p>
    <table class="tbl"><tbody><tr><td>Memoria JavaScript en uso</td><td>${mem}</td></tr><tr><td>Datos locales de TerraVista (localStorage)</td><td>${tvBytes(U.tot)}</td></tr><tr><td>· caché de búsquedas de imágenes (6 h)</td><td>${tvBytes(U.stac)}</td></tr><tr><td>· caché de Dynamic World</td><td>${tvBytes(U.dwc)}</td></tr><tr><td>Escenas en memoria (máx. 5)</td><td>${fmt(nScn, 0)} ópticas · ${fmt(nS1, 0)} radar</td></tr><tr><td>Procesos en curso / historial</td><td>${fmt(ACT.live.size, 0)} / ${fmt(ACT.hist.length, 0)} (máx. ${ACT.max})</td></tr></tbody></table>
    <div class="btns"><button class="btn" data-c="stac">Vaciar caché de búsquedas</button><button class="btn" data-c="dwc">Vaciar caché Dynamic World</button><button class="btn" data-c="scn">Liberar escenas en memoria</button></div>
    <h2>Atajos de teclado</h2>
    <table class="tbl"><tbody><tr><td><span class="kbd">Ctrl</span>+<span class="kbd">K</span></td><td>Búsqueda universal (herramientas, capas, lugares, predios)</td></tr><tr><td><span class="kbd">Alt</span>+<span class="kbd">1</span>…<span class="kbd">6</span></td><td>Explorar · Analizar · Comparar · Gestionar · Exportar · Configurar</td></tr><tr><td><span class="kbd">Alt</span>+<span class="kbd">0</span></td><td>Mostrar u ocultar el panel (más espacio para el mapa)</td></tr><tr><td><span class="kbd">Alt</span>+<span class="kbd">A</span></td><td>Centro de actividad</td></tr><tr><td><span class="kbd">←</span> <span class="kbd">→</span></td><td>Moverse entre pestañas o áreas; ajustar el ancho del panel o la cortina con foco en ellos</td></tr><tr><td><span class="kbd">Esc</span></td><td>Cerrar ventanas y cancelar el modo de dibujo o medición</td></tr></tbody></table>
    <h2>Datos guardados</h2>
    <p class="small muted">Proyectos y áreas: IndexedDB de este navegador. No se guardan contraseñas ni claves: la conexión a Earth Engine usa el inicio de sesión de Google y el Motor IA solo guarda la dirección del servicio.</p>
    <div class="btns"><button class="btn warn" data-c="wipePrj">Borrar todos los proyectos y áreas guardados</button></div>`;
}
$('#p-cfg').addEventListener('change', e => {
  if (e.target.id === 'cfgDq') { store.set('draw_q', e.target.value); if (S.feats.length) { buildLayer(); refreshStyles(); } cfgRender(); toast(e.target.value === 'exact' ? 'Dibujo exacto activado.' : 'Dibujo optimizado activado.', 'ok', 3000); }
  if (e.target.dataset.c === 'all') { const on = e.target.checked; store.set('all_tabs', on); document.body.classList.toggle('tv-allTabs', on); setArea(TV.area, false); }
});
$('#p-cfg').addEventListener('click', async e => {
  const b = e.target.closest('button[data-c]'); if (!b) return; const c = b.dataset.c;
  if (c === 'theme') $('#btnTheme').click();
  else if (c === 'side') { setSideW(SIDE_DEF); sideDone(); }
  else if (c === 'stac' || c === 'dwc') { const p = 'tp4_' + c + '_'; Object.keys(localStorage).filter(k => k.startsWith(p)).forEach(k => localStorage.removeItem(k)); if (c === 'dwc' && DW.mem) DW.mem.clear(); toast('Caché vaciada.', 'ok', 2500); }
  else if (c === 'scn') { SAT.sceneCache && SAT.sceneCache.clear(); S1.cache && S1.cache.clear(); toast('Escenas en memoria liberadas (la escena visible se mantiene).', 'ok', 3000); }
  else if (c === 'wipePrj') { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = '¿Seguro? No se puede deshacer: clic otra vez'; setTimeout(() => { b.dataset.sure = ''; b.textContent = 'Borrar todos los proyectos y áreas guardados'; }, 5000); return; }
    try { const P = await idbAll('prj'), A = await idbAll('aoi'); for (const p of P) await idbDel('prj', p.id); for (const a of A) await idbDel('aoi', a.id); toast('Proyectos y áreas borrados.', 'ok', 3000); } catch (er) { toast(esc(er.message), 'error'); } }
  cfgRender();
});

/* ---------- 22.12 Despacho de paneles nuevos y arranque ---------- */
function tvPanelRender(k) {
  try {
    if (k === 'lyr') lyrRender(true); else if (k === 'cmp') fillCmpSelects(); else if (k === 'proy') prjRender(); else if (k === 'exp') expRender(); else if (k === 'cfg') cfgRender();
  } catch (e) { console.error(e); actLog('Panel ' + k, 'error', e.message, 'sistema'); }
}
// Los paneles nuevos se refrescan cuando cambian los datos de los que dependen
document.addEventListener('click', debounce(() => { const on = tabsNav.querySelector('button.on'); if (!on || document.body.dataset.mod !== 'gis') return; const k = on.dataset.tab; if (k === 'exp') expRender(); else if (k === 'lyr' && TV.lyrDirty) lyrRender(true); }, 400));
tabsA11y();

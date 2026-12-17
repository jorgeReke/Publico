/* =====================================================================================
   22. v6.4 PLUS — áreas de trabajo, panel redimensionable, capas activas, comparador,
       asistente GIS, proyectos, exportaciones validadas, configuración y centro de actividad
   Todo es incremental: no reemplaza funciones existentes; las conecta.
   ===================================================================================== */
const TV = { ver: '6.4 PLUS' };
const tvTab = k => { const b = $$('.tabs button').find(x => x.dataset.tab === k); if (b) b.click(); return b; };
const tvBytes = n => n >= 1048576 ? fmt(n / 1048576, 1) + ' MB' : n >= 1024 ? fmt(n / 1024, 0) + ' kB' : fmt(n, 0) + ' B';
const tvStrip = h => { const d = document.createElement('div'); d.innerHTML = String(h); return d.textContent.replace(/\s+/g, ' ').trim(); };
const tvTime = t => new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/* ---------- 22.1 Centro de actividad: procesos activos, completados, errores, cancelación ---------- */
const ACT = { seq: 0, live: new Map(), hist: [], max: 300, unseenErr: 0, filter: 'all' };
function actStart(name, o = {}) {
  const t = { id: ++ACT.seq, name: String(name).slice(0, 120), kind: o.kind || 'tarea', det: String(o.det || '').slice(0, 160), t0: Date.now(), st: 'run', ctl: o.ctl || null, notify: !!o.notify };
  ACT.live.set(t.id, t); actRender(); return t;
}
function actEnd(t, st = 'ok', msg = '') {
  if (!t || !ACT.live.has(t.id)) return;
  ACT.live.delete(t.id); t.st = st; t.msg = String(msg || '').slice(0, 200); t.t1 = Date.now(); t.ctl = null;
  ACT.hist.unshift(t); if (ACT.hist.length > ACT.max) ACT.hist.length = ACT.max;
  if (st === 'error' && t.kind !== 'red') ACT.unseenErr++;
  if (t.notify && st === 'ok' && t.t1 - t.t0 > 4000) toast(`Terminó: ${esc(t.name)} (${fmt((t.t1 - t.t0) / 1000, 1)} s)`, 'ok', 4000);
  actRender();
}
function actLog(name, st, msg, kind = 'aviso') { const t = actStart(name, { kind }); actEnd(t, st, msg); }
/** Ejecuta una tarea registrada; impide duplicados con la misma clave mientras corre */
async function actRun(name, fn, o = {}) {
  if (o.key && [...ACT.live.values()].some(x => x.key === o.key)) { toast(`«${esc(name)}» ya está en curso.`, 'info', 3000); return undefined; }
  const ctl = o.cancelable ? new AbortController() : null;
  const t = actStart(name, { kind: 'tarea', det: o.det, ctl, notify: o.notify !== false }); t.key = o.key || null;
  try { const r = await fn(ctl && ctl.signal, t); actEnd(t, ctl && ctl.signal.aborted ? 'cancel' : 'ok', o.okMsg || ''); return r; }
  catch (e) { actEnd(t, e && e.name === 'AbortError' ? 'cancel' : 'error', e && e.message || String(e)); throw e; }
}
// Toda descarga de red pasa por aquí: se registra (solo host y ruta, nunca la consulta: puede llevar firmas o tokens) y se puede cancelar.
const _tvFetch = window.fetch.bind(window);
window.fetch = function (input, init) {
  let u; try { u = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url, location.href); } catch (e) { return _tvFetch(input, init); }
  if (!/^https?:$/.test(u.protocol)) return _tvFetch(input, init);
  init = init || {};
  const ctl = new AbortController(), sig = init.signal || (input && input.signal);
  if (sig) { if (sig.aborted) ctl.abort(); else sig.addEventListener('abort', () => ctl.abort(), { once: true }); }
  const rng = init.headers && (init.headers.Range || init.headers.range || (init.headers.get && init.headers.get('Range')));
  const t = actStart(u.hostname, { kind: 'red', det: (init.method || 'GET') + ' ' + u.pathname.slice(0, 90) + (rng ? ' · bytes' : ''), ctl });
  return _tvFetch(input, { ...init, signal: ctl.signal }).then(r => { actEnd(t, r.ok || r.status === 206 ? 'ok' : 'error', 'HTTP ' + r.status); return r; },
    e => { actEnd(t, e && e.name === 'AbortError' ? 'cancel' : 'error', e && e.message); throw e; });
};
// Avisos de error y advertencia también quedan en el historial (los avisos emergentes desaparecen solos)
{ const _toast = toast; toast = function (msg, type = 'info', ms) { if (type === 'error' || type === 'warn') actLog(tvStrip(msg).slice(0, 120), type === 'error' ? 'error' : 'warn', '', 'aviso'); return _toast(msg, type, ms); }; }
window.addEventListener('error', e => { if (e.message) actLog('Error de JavaScript', 'error', e.message + (e.lineno ? ' (línea ' + e.lineno + ')' : ''), 'sistema'); });
window.addEventListener('unhandledrejection', e => { const m = e.reason && (e.reason.message || String(e.reason)); if (m && !/AbortError|aborted/i.test(m)) actLog('Operación rechazada sin manejar', 'error', m, 'sistema'); });
// La ventana «Cargando…» existente se registra como proceso
{ let lt = null; new MutationObserver(() => { const on = $('#loading').style.display === 'flex'; if (on && !lt) lt = actStart($('#loadMsg').textContent || 'Carga', { kind: 'tarea' }); else if (!on && lt) { actEnd(lt, 'ok'); lt = null; } else if (on && lt) lt.det = $('#loadMsg').textContent; }).observe($('#loading'), { attributes: true, attributeFilter: ['style'], subtree: true, childList: true, characterData: true }); }

const actDrawer = document.createElement('aside'); actDrawer.id = 'actDrawer'; actDrawer.setAttribute('aria-label', 'Centro de actividad'); actDrawer.setAttribute('aria-hidden', 'true');
actDrawer.innerHTML = `<div class="hd"><h2>Centro de actividad</h2><select class="i" id="actF" style="width:auto;height:30px" aria-label="Filtrar historial"><option value="all">Todo</option><option value="tarea">Procesos</option><option value="error">Errores y avisos</option><option value="red">Red</option></select><button class="btn" id="actX" aria-label="Cerrar">✕</button></div>
  <div class="bd"><h2>En curso <span class="small muted" id="actNLive"></span></h2><div id="actLive"></div>
  <h2>Historial <span class="small muted" id="actNHist"></span></h2><div class="btns"><button class="btn" id="actCsv">Exportar CSV</button><button class="btn" id="actClr">Vaciar historial</button></div><div id="actHist"></div>
  <p class="small muted">Se registran las descargas de red (host y ruta, sin parámetros), los procesos largos de la aplicación, los avisos de error y los errores de JavaScript. Las consultas de Earth Engine usan su propia librería y no aparecen como red.</p></div>`;
document.body.appendChild(actDrawer);
const actBtn = document.createElement('button'); actBtn.className = 'hbtn'; actBtn.id = 'actBtn'; actBtn.type = 'button'; actBtn.title = 'Centro de actividad: procesos, errores e historial (Alt+A)'; actBtn.setAttribute('aria-label', 'Centro de actividad');
actBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg><span class="n" aria-hidden="true"></span>';
$('#btnCmd').before(actBtn);
const actRow = t => { const dur = ((t.t1 || Date.now()) - t.t0) / 1000;
  const ic = { run: '<span class="spin" aria-label="en curso"></span>', ok: '✅', error: '⛔', warn: '⚠️', cancel: '⏹' }[t.st] || '•';
  return `<div class="actRow" data-act="${t.id}"><span class="st">${ic}</span><div class="tx"><div><b>${esc(t.name)}</b> <span class="muted">· ${esc({ red: 'red', tarea: 'proceso', aviso: 'aviso', sistema: 'sistema' }[t.kind] || t.kind)}</span></div>${t.det ? `<div class="muted">${esc(t.det)}</div>` : ''}${t.msg ? `<div class="${t.st === 'error' ? '' : 'muted'}">${esc(t.msg)}</div>` : ''}</div><span class="tm">${tvTime(t.t0)}<br>${fmt(dur, dur < 10 ? 1 : 0)} s</span>${t.st === 'run' && t.ctl ? '<button class="btn warn" data-actx style="height:24px;padding:0 7px">Cancelar</button>' : ''}</div>`; };
const actRender = debounce(() => {
  const nLive = [...ACT.live.values()].filter(t => t.kind !== 'red').length, nNet = ACT.live.size - nLive, n = actBtn.querySelector('.n');
  n.textContent = ACT.unseenErr ? '!' : String(ACT.live.size); n.classList.toggle('on', !!(ACT.live.size || ACT.unseenErr)); n.classList.toggle('err', !!ACT.unseenErr);
  actBtn.title = `Centro de actividad: ${nLive} proceso(s) y ${nNet} descarga(s) en curso${ACT.unseenErr ? `, ${ACT.unseenErr} error(es) sin revisar` : ''} (Alt+A)`;
  if (!actDrawer.classList.contains('on')) return;
  const live = [...ACT.live.values()].sort((a, b) => a.t0 - b.t0);
  $('#actNLive').textContent = `(${live.length})`;
  $('#actLive').innerHTML = live.length ? live.slice(0, 60).map(actRow).join('') + (live.length > 60 ? `<p class="small muted">… y ${live.length - 60} más</p>` : '') : '<p class="small muted">Nada en curso.</p>';
  const f = ACT.filter, H = ACT.hist.filter(t => f === 'all' || (f === 'error' ? t.st === 'error' || t.st === 'warn' : t.kind === f));
  $('#actNHist').textContent = `(${H.length})`;
  $('#actHist').innerHTML = H.length ? H.slice(0, 150).map(actRow).join('') : '<p class="small muted">Sin registros.</p>';
}, 200);
function actOpen(on = !actDrawer.classList.contains('on')) { actDrawer.classList.toggle('on', on); actDrawer.setAttribute('aria-hidden', on ? 'false' : 'true'); if (on) { ACT.unseenErr = 0; actRender(); setTimeout(() => $('#actX').focus(), 0); } else actBtn.focus(); }
actBtn.onclick = () => actOpen();
$('#actX').onclick = () => actOpen(false);
$('#actF').onchange = e => { ACT.filter = e.target.value; actRender(); };
$('#actClr').onclick = () => { ACT.hist = []; ACT.unseenErr = 0; actRender(); };
$('#actCsv').onclick = () => { const rows = ACT.hist.map(t => [new Date(t.t0).toISOString(), t.kind, t.st, t.name, t.det, t.msg, ((t.t1 - t.t0) / 1000).toFixed(2)]); downloadText('actividad_terravista.csv', toCSV(['inicio', 'tipo', 'estado', 'operacion', 'detalle', 'mensaje', 'duracion_s'], rows), 'text/csv'); };
actDrawer.addEventListener('click', e => { const b = e.target.closest('[data-actx]'); if (!b) return; const t = ACT.live.get(+b.closest('[data-act]').dataset.act); if (t && t.ctl) { t.ctl.abort(); toast('Operación cancelada: ' + esc(t.name), 'info', 3000); } });
actDrawer.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); actOpen(false); } });

/* ---------- 22.2 Seis áreas de trabajo sobre las pestañas existentes (ninguna pestaña se elimina) ---------- */
const AREAS = [
  { k: 'explorar', n: 'Explorar', i: '🧭', tabs: ['resumen', 'lyr', 'tabla', 'capas'], d: 'Cobertura, capas en el mapa, atributos y búsqueda de capas y lugares.' },
  { k: 'analizar', n: 'Analizar', i: '📐', tabs: ['filtros', 'dist', 'sat', 'dw'], d: 'Filtros, distancias y mediciones, índices espectrales e imágenes, cobertura Dynamic World.' },
  { k: 'comparar', n: 'Comparar', i: '⇆', tabs: ['cmp'], d: 'Cortina deslizante, mapas sincronizados y análisis entre dos fechas.' },
  { k: 'gestionar', n: 'Gestionar', i: '🗂', tabs: ['proy', 'dibujo'], d: 'Proyectos, áreas de interés, dibujos e historial.' },
  { k: 'exportar', n: 'Exportar', i: '⬇', tabs: ['exp'], d: 'Datos geoespaciales, resultados, informes y proyectos.' },
  { k: 'configurar', n: 'Configurar', i: '⚙', tabs: ['cfg'], d: 'Preferencias, rendimiento, caché y atajos.' },
];
const NEW_TABS = [['lyr', 'Capas activas'], ['cmp', 'Comparar'], ['proy', 'Proyectos'], ['exp', 'Exportar'], ['cfg', 'Configurar']];
const tabsNav = $('#m-gis .tabs');
{ const cb = tabsNav.querySelector('[data-tab="capas"]'); if (cb) { cb.firstChild.textContent = 'Buscar capas'; cb.title = 'Buscar capas por texto o voz en catálogos públicos'; } }
for (const [k, n] of NEW_TABS) {
  const b = document.createElement('button'); b.dataset.tab = k; b.type = 'button'; b.textContent = n;
  b.onclick = () => { if (document.body.dataset.mod !== 'gis') showMod('gis', true); $$('.tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.panel').forEach(p => p.classList.toggle('on', p.id === 'p-' + k)); tvPanelRender(k); };
  tabsNav.appendChild(b);
}
const areaOfTab = k => (AREAS.find(a => a.tabs.includes(k)) || AREAS[0]).k;
const areaNav = $('#areaNav');
areaNav.innerHTML = AREAS.map((a, j) => `<button type="button" role="tab" id="area-${a.k}" data-area="${a.k}" aria-selected="false" tabindex="-1" title="${esc(a.n)}: ${esc(a.d)} (Alt+${j + 1})"><span class="ai" aria-hidden="true">${a.i}</span>${esc(a.n)}</button>`).join('');
TV.area = null;
function setArea(k, openFirst = true) {
  const a = AREAS.find(x => x.k === k) || AREAS[0]; TV.area = a.k; store.set('area', a.k);
  $$('#areaNav button').forEach(b => { const on = b.dataset.area === a.k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
  const all = document.body.classList.contains('tv-allTabs');
  tabsNav.classList.toggle('tv-area', !all);
  $$('.tabs button', tabsNav).forEach(b => { b.hidden = !all && !a.tabs.includes(b.dataset.tab); });
  if (openFirst) { const cur = tabsNav.querySelector('button.on'); if (!cur || cur.hidden) tvTab(a.tabs[0]); }
  tabsA11y();
}
areaNav.addEventListener('click', e => { const b = e.target.closest('[data-area]'); if (!b) return; if (document.body.dataset.mod !== 'gis') showMod('gis', true); setArea(b.dataset.area); });
// Si otra herramienta abre una pestaña (búsqueda universal, asistente, enlaces), el área se ajusta sola
tabsNav.addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (!b || document.body.classList.contains('tv-allTabs')) return; const ak = areaOfTab(b.dataset.tab); if (ak !== TV.area) setArea(ak, false); setTimeout(tabsA11y, 0); }, true);
/** Roles ARIA de pestañas (antes faltaban: el lector de pantalla no sabía cuál estaba activa) */
function tabsA11y() {
  tabsNav.setAttribute('aria-label', 'Herramientas del área');
  $$('.tabs button', tabsNav).forEach(b => { const on = b.classList.contains('on'); b.setAttribute('role', 'tab'); b.id = b.id || 'tab-' + b.dataset.tab; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.setAttribute('aria-controls', 'p-' + b.dataset.tab); b.tabIndex = on ? 0 : -1; const p = $('#p-' + b.dataset.tab); if (p) { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); } });
}
function rovingKeys(nav, sel) {
  nav.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const bs = $$(sel, nav).filter(b => !b.hidden), i = bs.indexOf(document.activeElement); if (i < 0) return;
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
    e.preventDefault(); bs[j].focus(); bs[j].click();
  });
}
rovingKeys(tabsNav, 'button[data-tab]'); rovingKeys(areaNav, 'button[data-area]');
document.body.classList.toggle('tv-allTabs', !!store.get('all_tabs', false));
{ const on = tabsNav.querySelector('button.on'); setArea(on ? areaOfTab(on.dataset.tab) : store.get('area', 'explorar'), false); }

/* ---------- 22.3 Panel lateral redimensionable y recuperación del espacio del mapa ---------- */
const SIDE_MIN = 300, SIDE_DEF = 410;
const sideMax = () => Math.max(SIDE_MIN, Math.min(900, window.innerWidth - 380));
function setSideW(w, save = true) { w = Math.round(Math.max(SIDE_MIN, Math.min(sideMax(), w))); document.documentElement.style.setProperty('--side', w + 'px'); grip.setAttribute('aria-valuenow', w); if (save) store.set('side_w', w); TV.sideW = w; return w; }
const grip = document.createElement('div'); grip.id = 'sideGrip'; grip.tabIndex = 0; grip.setAttribute('role', 'separator'); grip.setAttribute('aria-orientation', 'vertical'); grip.setAttribute('aria-label', 'Ancho del panel (flechas para ajustar, doble clic para restablecer)'); grip.setAttribute('aria-valuemin', SIDE_MIN); grip.setAttribute('aria-valuemax', 900);
$('#side').appendChild(grip);
const sideDone = debounce(() => { map.invalidateSize(); if (SAT.map2) SAT.map2.invalidateSize(); if (TV.mapB) TV.mapB.invalidateSize(); placeCmpExit(); tvSwUpdate(); }, 120);
grip.addEventListener('pointerdown', e => {
  e.preventDefault(); grip.setPointerCapture(e.pointerId); grip.classList.add('drag'); const x0 = $('#side').getBoundingClientRect().left;
  const mv = ev => { setSideW(ev.clientX - x0, false); sideDone(); };
  const up = () => { grip.classList.remove('drag'); grip.removeEventListener('pointermove', mv); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => grip.removeEventListener(t, up)); setSideW(TV.sideW); sideDone(); };
  grip.addEventListener('pointermove', mv); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => grip.addEventListener(t, up));
});
grip.addEventListener('dblclick', () => { setSideW(SIDE_DEF); sideDone(); });
grip.addEventListener('keydown', e => { const d = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (d) { e.preventDefault(); setSideW((TV.sideW || SIDE_DEF) + d); sideDone(); } else if (e.key === 'Home') { setSideW(SIDE_DEF); sideDone(); } });
setSideW(store.get('side_w', SIDE_DEF), false);
window.addEventListener('resize', debounce(() => { if (TV.sideW > sideMax()) { setSideW(sideMax(), false); sideDone(); } }, 200));
// Atajos de teclado (no actúan mientras se escribe en un campo)
document.addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.metaKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) && !/^[0-6]$/.test(e.key)) return;
  if (/^[1-6]$/.test(e.key)) { e.preventDefault(); showMod('gis', true); document.body.classList.remove('tv-allTabs'); setArea(AREAS[+e.key - 1].k); const b = $('#areaNav button.on'); if (b) b.focus(); }
  else if (e.key === '0') { e.preventDefault(); $('#btnToggle').click(); }
  else if (e.key === 'a' || e.key === 'A') { e.preventDefault(); actOpen(); }
});

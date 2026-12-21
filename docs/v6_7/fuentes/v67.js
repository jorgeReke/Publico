
/* =====================================================================================
   25. v6.7 PLUS — Clima en vivo (10 ciudades de Chile, Open-Meteo y Meteoblue mLM)
   Módulo nuevo del riel. No cambia el código anterior: agrega 'clima' a MODS y envuelve v6Render.
   Datos: archivos datos/clima/<fuente>/<ciudad>.json que renueva la tarea programada del repositorio
   (clima/actualizar_clima.mjs). Open-Meteo también se consulta directo si no hay archivo o está viejo.
   Meteoblue solo llega por archivo: su clave queda guardada como secreto del repositorio, nunca en esta página.
   ===================================================================================== */
TV.ver = '6.7.1 PLUS';
const CLI = {
  BASE: 'datos/clima/', OM_URL: 'https://api.open-meteo.com/v1/forecast',
  OM_ACTUAL: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,is_day',
  OM_HORA: 'temperature_2m,precipitation_probability,precipitation,weather_code',
  OM_DIA: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max',
  VIEJO_OM: 4 * 3600e3, DIF: 2,
  CIUDADES: [
    { id: 'arica', nombre: 'Arica', region: 'Región de Arica y Parinacota', lat: -18.4783, lon: -70.3126 },
    { id: 'antofagasta', nombre: 'Antofagasta', region: 'Región de Antofagasta', lat: -23.6509, lon: -70.3975 },
    { id: 'la-serena', nombre: 'La Serena', region: 'Región de Coquimbo', lat: -29.9027, lon: -71.2519 },
    { id: 'valparaiso', nombre: 'Valparaíso', region: 'Región de Valparaíso', lat: -33.0472, lon: -71.6127 },
    { id: 'santiago', nombre: 'Santiago', region: 'Región Metropolitana de Santiago', lat: -33.4489, lon: -70.6693 },
    { id: 'concepcion', nombre: 'Concepción', region: 'Región del Biobío', lat: -36.8270, lon: -73.0503 },
    { id: 'temuco', nombre: 'Temuco', region: 'Región de La Araucanía', lat: -38.7359, lon: -72.5904 },
    { id: 'valdivia', nombre: 'Valdivia', region: 'Región de Los Ríos', lat: -39.8142, lon: -73.2459 },
    { id: 'puerto-montt', nombre: 'Puerto Montt', region: 'Región de Los Lagos', lat: -41.4693, lon: -72.9424 },
    { id: 'punta-arenas', nombre: 'Punta Arenas', region: 'Región de Magallanes y de la Antártica Chilena', lat: -53.1638, lon: -70.9171 },
  ],
  ciudad: store.get('clima_ciudad', 'santiago'), modelo: store.get('clima_modelo', 'om'),
  om: {}, mb: {}, origen: { om: '', mb: '' }, estado: null, aviso: { om: '', mb: '' }, cargando: null, chart: null, capa: null, run: 0,
};
if (!CLI.CIUDADES.some(c => c.id === CLI.ciudad)) CLI.ciudad = 'santiago';
if (!['om', 'mb', 'cmp'].includes(CLI.modelo)) CLI.modelo = 'om';
const cliEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cliN = v => (v == null || v === '' || !Number.isFinite(+v)) ? null : +v;

/* ---------- 25.1 Códigos de clima WMO (los de Open-Meteo) → condición en palabras e ícono ---------- */
const CLI_WMO = { 0: 'Despejado', 1: 'Mayormente despejado', 2: 'Parcialmente nublado', 3: 'Nublado', 45: 'Niebla', 48: 'Niebla con escarcha',
  51: 'Llovizna débil', 53: 'Llovizna moderada', 55: 'Llovizna intensa', 56: 'Llovizna helada débil', 57: 'Llovizna helada intensa',
  61: 'Lluvia débil', 63: 'Lluvia moderada', 65: 'Lluvia intensa', 66: 'Lluvia helada débil', 67: 'Lluvia helada intensa', 68: 'Aguanieve',
  71: 'Nieve débil', 73: 'Nieve moderada', 75: 'Nieve intensa', 77: 'Granos de nieve', 80: 'Chubascos débiles', 81: 'Chubascos moderados',
  82: 'Chubascos violentos', 85: 'Chubascos de nieve débiles', 86: 'Chubascos de nieve intensos', 95: 'Tormenta eléctrica',
  96: 'Tormenta con granizo débil', 99: 'Tormenta con granizo intenso' };
const cliTexto = c => c == null ? 'Sin dato' : (CLI_WMO[c] || 'Código ' + c);
function cliTipo(c) {
  if (c == null) return 'nube';
  if (c === 0) return 'sol'; if (c === 1) return 'solnube'; if (c === 2) return 'parcial'; if (c === 3) return 'nube';
  if (c === 45 || c === 48) return 'niebla'; if (c >= 51 && c <= 57) return 'llovizna'; if ((c >= 61 && c <= 67) || c === 68) return c === 68 ? 'aguanieve' : 'lluvia';
  if (c >= 71 && c <= 77) return 'nieve'; if (c >= 80 && c <= 82) return 'chubasco'; if (c === 85 || c === 86) return 'nieve'; if (c >= 95) return 'tormenta';
  return 'nube';
}
function cliIcono(c, dia = true, px = 28) {
  const t = cliTipo(c), astro = dia
    ? '<circle cx="9" cy="9" r="4.2" fill="#f2b632"/><g stroke="#f2b632" stroke-width="1.6" stroke-linecap="round"><path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.7 3.7l1.4 1.4M12.9 12.9l1.4 1.4M3.7 14.3l1.4-1.4M12.9 5.1l1.4-1.4"/></g>'
    : '<path d="M12.5 3.2a6 6 0 1 0 3.3 9.6 5 5 0 0 1-3.3-9.6z" fill="#e7e3c8"/>';
  const nube = (f = '#c9d2d8', s = '#8796a0') => `<path d="M7 20h11.5a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.5-1.3A4.4 4.4 0 0 0 7 20z" fill="${f}" stroke="${s}" stroke-width="1"/>`;
  const gotas = (n, col = '#3a78c2') => [...Array(n)].map((_, k) => `<path d="M${9 + k * 4} 21.5l-1.2 2.4" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>`).join('');
  const copos = n => [...Array(n)].map((_, k) => `<circle cx="${9 + k * 4}" cy="22.6" r="1.1" fill="#9cc3e6" stroke="#5a86ad" stroke-width=".5"/>`).join('');
  let g;
  switch (t) {
    case 'sol': g = dia ? '<g transform="translate(3 3)">' + astro + '</g>' : '<g transform="translate(3 3)">' + astro + '</g>'; break;
    case 'solnube': g = astro + '<g transform="translate(3 2) scale(.85)">' + nube('#e3e8eb') + '</g>'; break;
    case 'parcial': g = astro + nube(); break;
    case 'nube': g = '<g transform="translate(-1 -4)">' + nube('#b9c3ca', '#76848e') + '</g>'; break;
    case 'niebla': g = '<g transform="translate(-1 -6)">' + nube('#c8cdd0') + '</g><g stroke="#8a949a" stroke-width="1.6" stroke-linecap="round"><path d="M4 17.5h16M6 20.5h14M4 23.5h12"/></g>'; break;
    case 'llovizna': g = '<g transform="translate(0 -3)">' + nube() + '</g>' + gotas(2, '#5b8fcb'); break;
    case 'lluvia': g = '<g transform="translate(0 -3)">' + nube('#a9b4bc', '#6b7a85') + '</g>' + gotas(3); break;
    case 'chubasco': g = (dia ? astro : astro) + '<g transform="translate(0 -2)">' + nube() + '</g>' + gotas(2); break;
    case 'nieve': g = '<g transform="translate(0 -3)">' + nube('#d4dbe0') + '</g>' + copos(3); break;
    case 'aguanieve': g = '<g transform="translate(0 -3)">' + nube('#c4ccd2') + '</g>' + gotas(1) + '<circle cx="17" cy="22.6" r="1.1" fill="#9cc3e6" stroke="#5a86ad" stroke-width=".5"/>'; break;
    case 'tormenta': g = '<g transform="translate(0 -3)">' + nube('#8f9aa3', '#5d6a73') + '</g><path d="M13 17l-2.5 4h3l-2 4" fill="none" stroke="#f2b632" stroke-width="1.8" stroke-linejoin="round"/>'; break;
  }
  return `<svg class="cliIco" width="${px}" height="${px}" viewBox="0 0 26 26" role="img" aria-label="${cliEsc(cliTexto(c))}"><title>${cliEsc(cliTexto(c))}</title>${g}</svg>`;
}
function cliCielo(c, dia) {   // clase de fondo del encabezado
  const t = cliTipo(c), d = dia === false ? 'noche' : 'dia';
  if (t === 'tormenta') return 'cielo-tormenta-' + d;
  if (t === 'lluvia' || t === 'llovizna' || t === 'chubasco' || t === 'aguanieve') return 'cielo-lluvia-' + d;
  if (t === 'nieve') return 'cielo-nieve-' + d;
  if (t === 'niebla') return 'cielo-niebla-' + d;
  if (t === 'nube') return 'cielo-nublado-' + d;
  if (t === 'parcial' || t === 'solnube') return 'cielo-parcial-' + d;
  return 'cielo-despejado-' + d;
}

/* ---------- 25.2 Open-Meteo: la misma normalización que usa el script del repositorio ---------- */
function cliOmUrl() {
  const q = new URLSearchParams({ latitude: CLI.CIUDADES.map(c => c.lat).join(','), longitude: CLI.CIUDADES.map(c => c.lon).join(','),
    current: CLI.OM_ACTUAL, hourly: CLI.OM_HORA, daily: CLI.OM_DIA, timezone: 'auto', forecast_days: '7', wind_speed_unit: 'kmh' });
  return CLI.OM_URL + '?' + q;
}
function cliNormOM(r, c, generado) {
  const a = (x, f = cliN) => Array.isArray(x) ? x.map(f) : [], cu = r.current || {}, h = r.hourly || {}, d = r.daily || {};
  return { formato: 1, fuente: 'openmeteo', modelo: 'Open-Meteo · mejor modelo disponible (best_match)', ciudad: c.id, nombre: c.nombre, region: c.region, lat: c.lat, lon: c.lon,
    generado, zona: r.timezone || null, utc_offset_s: cliN(r.utc_offset_seconds) ?? 0,
    actual: { hora: cu.time || null, temp: cliN(cu.temperature_2m), sens: cliN(cu.apparent_temperature), hum: cliN(cu.relative_humidity_2m), precip: cliN(cu.precipitation),
      codigo: cliN(cu.weather_code), viento: cliN(cu.wind_speed_10m), rafaga: cliN(cu.wind_gusts_10m), dia: cu.is_day == null ? null : !!+cu.is_day },
    horas: { hora: a(h.time, String), temp: a(h.temperature_2m), prob: a(h.precipitation_probability), precip: a(h.precipitation), codigo: a(h.weather_code) },
    dias: { fecha: a(d.time, String), codigo: a(d.weather_code), max: a(d.temperature_2m_max), min: a(d.temperature_2m_min), lluvia: a(d.precipitation_sum),
      prob: a(d.precipitation_probability_max), salida: a(d.sunrise, String), puesta: a(d.sunset, String), uv: a(d.uv_index_max) } };
}
function cliValido(x) {
  const ok = v => typeof v === 'number' && Number.isFinite(v);
  return !!(x && x.horas && x.dias && Array.isArray(x.horas.hora) && x.horas.hora.length >= 48 && x.horas.temp.filter(ok).length >= 48
    && x.dias.fecha.length >= 7 && x.dias.max.filter(ok).length >= 7 && x.dias.min.filter(ok).length >= 7 && x.actual && ok(x.actual.temp));
}
async function cliJSON(url, ms = 15000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { cache: 'no-cache', signal: ac.signal }); const j = await r.json().catch(() => null); return { status: r.status, ok: r.ok && j && !j.error, json: j }; }
  catch (e) { return { status: 0, ok: false, json: null, err: e }; }
  finally { clearTimeout(t); }
}
async function cliArchivos(fuente) {   // datos guardados por la tarea programada (solo existen en el sitio publicado)
  const res = await Promise.all(CLI.CIUDADES.map(c => cliJSON(CLI.BASE + fuente + '/' + c.id + '.json')));
  const out = {}; res.forEach((r, k) => { if (r.ok && cliValido(r.json)) out[CLI.CIUDADES[k].id] = r.json; });
  return out;
}
const cliEdad = x => x && x.generado ? Date.now() - Date.parse(x.generado) : Infinity;
async function cliCargarOM(directo) {
  CLI.aviso.om = '';
  let arch = {};
  if (!directo) {
    arch = await cliArchivos('openmeteo');
    const n = Object.keys(arch).length, viejo = Math.min(...Object.values(arch).map(cliEdad));
    if (n === CLI.CIUDADES.length && viejo < CLI.VIEJO_OM) { CLI.om = arch; CLI.origen.om = 'archivo'; store.set('clima_om', arch); return; }
  }
  const r = await cliJSON(cliOmUrl());
  const lista = r.ok ? (Array.isArray(r.json) ? r.json : [r.json]) : [];
  if (r.ok && lista.length === CLI.CIUDADES.length) {
    const gen = new Date().toISOString(), out = {};
    lista.forEach((x, k) => { const n = cliNormOM(x, CLI.CIUDADES[k], gen); if (cliValido(n)) out[n.ciudad] = n; });
    if (Object.keys(out).length) { CLI.om = Object.assign({}, arch, out); CLI.origen.om = 'directo'; store.set('clima_om', CLI.om); return; }
  }
  // falló la consulta directa (p. ej. límite de uso): últimos datos buenos
  const motivo = r.status === 429 || /limit/i.test(JSON.stringify(r.json || '')) ? 'límite de uso de Open-Meteo' : r.status ? 'error HTTP ' + r.status : 'sin conexión';
  const prev = Object.keys(arch).length ? arch : store.get('clima_om', {});
  const nPrev = Object.keys(prev).filter(k => cliValido(prev[k])).length;
  CLI.om = nPrev ? prev : {}; CLI.origen.om = nPrev ? (Object.keys(arch).length ? 'archivo' : 'guardado') : '';
  CLI.aviso.om = nPrev ? `Open-Meteo no respondió (${motivo}). Se muestran los últimos datos buenos.` : `Open-Meteo no respondió (${motivo}) y no hay datos guardados.`;
}
async function cliCargarMB() {
  CLI.aviso.mb = '';
  const [arch, est] = await Promise.all([cliArchivos('meteoblue'), cliJSON(CLI.BASE + 'estado.json')]);
  CLI.estado = est.ok ? est.json : CLI.estado;
  const e = CLI.estado && CLI.estado.meteoblue;
  if (Object.keys(arch).length) { CLI.mb = arch; CLI.origen.mb = 'archivo'; store.set('clima_mb', arch); }
  else { const g = store.get('clima_mb', {}); CLI.mb = g; CLI.origen.mb = Object.keys(g).length ? 'guardado' : ''; }
  if (e && e.error) CLI.aviso.mb = 'Meteoblue: ' + e.error + '.';
}
async function cliCargar(opt = {}) {
  const id = ++CLI.run; cliEstado('Cargando datos…');
  try {
    const tareas = [];
    if (opt.directo || opt.recargar || !Object.keys(CLI.om).length || Math.min(...Object.values(CLI.om).map(cliEdad)) > CLI.VIEJO_OM) tareas.push(cliCargarOM(opt.directo));
    if (CLI.modelo !== 'om' || opt.mb || (opt.recargar && Object.keys(CLI.mb).length)) tareas.push(cliCargarMB());
    await Promise.all(tareas);
  } catch (e) { console.error(e); }
  if (id !== CLI.run) return;
  cliRender();
}

/* ---------- 25.3 Hora local de la ciudad y valores «ahora» ---------- */
function cliAhoraLocal(x) { return new Date(Date.now() + (x.utc_offset_s || 0) * 1000).toISOString().slice(0, 16); }   // 'AAAA-MM-DDTHH:MM' hora de la ciudad
function cliIdxAhora(x) {
  const k = cliAhoraLocal(x).slice(0, 13), hs = x.horas.hora;
  let i = hs.findIndex(h => h.slice(0, 13) >= k); if (i < 0) i = hs.length - 1; return Math.max(0, i);
}
const cliMs = (s, x) => Date.parse(s + ':00Z') - (x.utc_offset_s || 0) * 1000;   // hora local → instante UTC
function cliActual(x) {
  const a = Object.assign({}, x.actual), viejo = !a.hora || Math.abs(Date.now() - cliMs(a.hora.slice(0, 16), x)) > 2 * 3600e3;
  if (!viejo) return Object.assign(a, { estimado: false });
  // el «actual» guardado es antiguo (p. ej. Meteoblue se renueva una vez al día): se toma la hora en curso del pronóstico horario
  const i = cliIdxAhora(x), h = x.horas, at = k => Array.isArray(h[k]) && h[k].length > i ? h[k][i] : null;
  const out = { hora: h.hora[i], temp: at('temp'), codigo: at('codigo'), precip: at('precip'), sens: at('sens'), hum: at('hum'), viento: at('viento'), rafaga: at('rafaga'), dia: at('dia'), estimado: true };
  if (out.dia == null) { const d = cliIdxDia(x); const s = x.dias.salida[d], p = x.dias.puesta[d], hh = out.hora; out.dia = s && p ? (hh >= s && hh < p) : null; }
  return out;
}
function cliIdxDia(x) { const f = cliAhoraLocal(x).slice(0, 10), i = x.dias.fecha.indexOf(f); return i < 0 ? 0 : i; }

/* ---------- 25.4 Formatos ---------- */
const cliF = (v, d = 0) => v == null ? '—' : (+v).toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: d });
const cliT = v => v == null ? '—' : cliF(Math.round(v)) + '°';
const cliHM = s => s ? s.slice(11, 16) : '—';
const CLI_DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], CLI_DIAS_L = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const cliDiaNom = (f, i) => i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : CLI_DIAS_L[new Date(f + 'T12:00:00Z').getUTCDay()];
const cliFecha = f => { const [y, m, d] = f.split('-'); return `${+d}/${+m}`; };
function cliHace(iso) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!(m >= 0)) return ''; if (m < 2) return 'hace un momento'; if (m < 60) return `hace ${m} min`; const h = Math.round(m / 60); if (h < 48) return `hace ${h} h`; return `hace ${Math.round(h / 24)} días`;
}
const cliHoraCL = iso => new Date(iso).toLocaleString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
function cliUV(v) { if (v == null) return ['—', '']; v = +v; return [cliF(v, 1), v < 3 ? 'Bajo' : v < 6 ? 'Moderado' : v < 8 ? 'Alto' : v < 11 ? 'Muy alto' : 'Extremo']; }
function cliRumbo(kmh) { if (kmh == null) return ''; return kmh < 12 ? 'Suave' : kmh < 29 ? 'Moderado' : kmh < 50 ? 'Fuerte' : 'Muy fuerte'; }

/* ---------- 25.5 Panel ---------- */
function cliHTML() {
  const opt = CLI.CIUDADES.map(c => `<option value="${c.id}">${cliEsc(c.nombre)}</option>`).join('');
  return `<div class="mhead"><h2>Clima en vivo</h2>
      <label class="cliSel">Ciudad <select id="cliCiudad" aria-label="Ciudad">${opt}</select></label>
      <label class="cliSel">Modelo <select id="cliModelo" aria-label="Fuente de datos (modelo)">
        <option value="om">Open-Meteo</option><option value="mb">Meteoblue IA</option><option value="cmp">Comparar</option></select></label>
      <button class="btn" id="cliAct" title="Consultar Open-Meteo ahora (los datos de Meteoblue se renuevan una vez al día)">Actualizar</button></div>
    <div class="mpanel" id="cliBody"><div class="cliVacio">Cargando…</div></div>
    <div class="cliEstado" id="cliEstado" role="status" aria-live="polite"></div>`;
}
function cliEstado(t) { const e = $('#cliEstado'); if (e) e.innerHTML = t; }
function cliFuenteActiva() {
  if (CLI.ciudad === 'punto') return 'om';
  if (CLI.modelo === 'mb' && CLI.mb[CLI.ciudad]) return 'mb';
  return 'om';
}
function cliRender() {
  const body = $('#cliBody'); if (!body) return;
  $('#cliCiudad').value = CLI.ciudad; $('#cliModelo').value = CLI.modelo;
  // Meteoblue pedido pero sin datos → aviso y vuelta a Open-Meteo (un predio o punto siempre usa Open-Meteo, sin cambiar el modelo elegido)
  if (CLI.ciudad === 'punto') cliOpcionPunto();
  if (CLI.ciudad !== 'punto' && (CLI.modelo === 'mb' || CLI.modelo === 'cmp') && !CLI.mb[CLI.ciudad]) {
    const porque = CLI.aviso.mb || (Object.keys(CLI.mb).length ? `Meteoblue aún no tiene datos de ${cliCiudad().nombre} (se renuevan por turnos, una vez al día).` : 'Meteoblue no tiene datos: la tarea programada aún no corre o falta la clave de API en el repositorio.');
    toast(cliEsc(porque) + ' Se muestra Open-Meteo.', 'warn', 9000);
    CLI.modelo = 'om'; store.set('clima_modelo', 'om'); $('#cliModelo').value = 'om';
  }
  const f = cliFuenteActiva(), x = CLI.ciudad === 'punto' ? CLI.punto && CLI.punto.datos : (f === 'mb' ? CLI.mb : CLI.om)[CLI.ciudad];
  if (!x && CLI.ciudad === 'punto') { body.innerHTML = `<div class="cliVacio">${cliEsc(CLI.punto && CLI.punto.aviso || 'Consultando el pronóstico del predio…')}${CLI.punto && CLI.punto.aviso ? '<br><button class="btn" id="cliReint">Reintentar</button>' : ''}</div>`; cliEstado(''); cliMarcas(); return; }
  if (!x) { body.innerHTML = `<div class="cliVacio">${cliEsc(CLI.aviso.om || 'Sin datos de clima.')}<br><button class="btn" id="cliReint">Reintentar</button></div>`; cliEstado(''); cliMarcas(); return; }
  const a = cliActual(x), di = cliIdxDia(x), uv = cliUV(x.dias.uv[di]);
  const fuenteTxt = f === 'mb' ? 'Meteoblue · Learning MultiModel (mLM)' : 'Open-Meteo';
  let h = `<section class="cliHero ${cliCielo(a.codigo, a.dia)}" aria-label="Condición actual">
      <div class="cliHeroTop"><div><div class="cliCiu">${cliEsc(x.nombre)}</div><div class="cliReg">${cliEsc(x.region)}</div></div>${cliIcono(a.codigo, a.dia !== false, 64)}</div>
      <div class="cliTemp">${cliT(a.temp)}</div>
      <div class="cliCond">${cliEsc(cliTexto(a.codigo))} · Máx. ${cliT(x.dias.max[di])} · Mín. ${cliT(x.dias.min[di])}</div>
      <div class="cliFte">Fuente: ${cliEsc(fuenteTxt)}${a.estimado ? ' · valores de la hora en curso del pronóstico' : ''}</div>
    </section>`;
  if (CLI.modelo === 'cmp' && CLI.ciudad !== 'punto') h += cliComparar();
  const prob = x.horas.prob[cliIdxAhora(x)];
  h += `<section class="cliFichas" aria-label="Detalle actual">
      ${cliFicha('Sensación térmica', cliT(a.sens), a.sens != null && a.temp != null ? (a.sens < a.temp - 1 ? 'Se siente más frío' : a.sens > a.temp + 1 ? 'Se siente más cálido' : 'Similar a la real') : '')}
      ${cliFicha('Humedad', a.hum == null ? '—' : cliF(a.hum) + ' %', '')}
      ${cliFicha('Viento', a.viento == null ? '—' : cliF(a.viento) + ' km/h', cliRumbo(a.viento))}
      ${cliFicha('Ráfagas', a.rafaga == null ? '—' : cliF(a.rafaga) + ' km/h', a.rafaga == null && f === 'mb' ? 'No incluidas en este archivo' : '')}
      ${cliFicha('Índice UV máx.', uv[0], uv[1])}
      ${cliFicha('Lluvia hoy', x.dias.lluvia[di] == null ? '—' : cliF(x.dias.lluvia[di], 1) + ' mm', (x.dias.prob[di] == null ? '' : 'Prob. ' + cliF(x.dias.prob[di]) + ' %') + (a.precip ? ` · ahora ${cliF(a.precip, 1)} mm` : ''))}
    </section>`;
  h += `<section class="cliSec"><h3>Próximas 24 horas</h3><div class="cliLey"><span><i class="cliL t"></i>Temperatura (°C)</span><span><i class="cliL p"></i>Probabilidad de lluvia (%)</span>${prob != null ? `<span class="muted">ahora ${cliF(prob)} %</span>` : ''}</div>
      <div class="cliChart"><canvas id="cliCh" aria-label="Gráfico de temperatura y probabilidad de lluvia por hora"></canvas></div>
      <details class="cliTabla"><summary>Ver como tabla</summary><div id="cliTab24"></div></details></section>`;
  h += cliSemana(x);
  h += cliSol(x, di);
  body.innerHTML = h;
  cli24(x);
  const fe = cliEsc(fuenteTxt) + (CLI.ciudad === 'punto' ? ' (consulta directa para este punto)' : f === 'om' ? (CLI.origen.om === 'archivo' ? ' (archivo del sitio, se renueva cada 3 h)' : CLI.origen.om === 'directo' ? ' (consulta directa)' : ' (últimos datos guardados en este equipo)')
    : ' (archivo del sitio, se renueva una vez al día)');
  const av = (CLI.ciudad === 'punto' ? [CLI.punto.aviso, CLI.modelo !== 'om' ? 'Meteoblue solo cubre las 10 ciudades (cupo del plan gratis); para el predio se muestra Open-Meteo.' : '']
    : [CLI.aviso.om, f === 'mb' || CLI.modelo === 'cmp' ? CLI.aviso.mb : '']).filter(Boolean).map(t => `<span class="cliAv">⚠ ${cliEsc(t)}</span>`).join(' ');
  cliEstado(`<span>Última actualización: <b>${cliHoraCL(x.generado)}</b> (${cliHace(x.generado)}, hora de Chile continental)</span> · <span>Fuente de los datos: ${fe}</span>${x.corrida_modelo_utc ? ` · <span>Corrida del modelo: ${cliEsc(x.corrida_modelo_utc)} UTC</span>` : ''} ${av}`);
  cliMarcas();
}
const cliCiudad = (id = CLI.ciudad) => id === 'punto' ? CLI.punto : CLI.CIUDADES.find(c => c.id === id);
const cliFicha = (t, v, s) => `<div class="cliFi"><span>${cliEsc(t)}</span><b>${v}</b><small>${cliEsc(s || '')}</small></div>`;

function cli24(x) {
  const i0 = cliIdxAhora(x), H = x.horas, n = Math.min(24, H.hora.length - i0);
  const lab = H.hora.slice(i0, i0 + n).map(cliHM), T = H.temp.slice(i0, i0 + n), P = H.prob.slice(i0, i0 + n), C = H.codigo.slice(i0, i0 + n);
  $('#cliTab24').innerHTML = `<table class="cliTb"><thead><tr><th>Hora</th><th>Temp.</th><th>Prob. lluvia</th><th>Lluvia</th><th>Condición</th></tr></thead><tbody>${
    lab.map((l, k) => `<tr><td>${l}</td><td>${cliT(T[k])}</td><td>${P[k] == null ? '—' : cliF(P[k]) + ' %'}</td><td>${H.precip[i0 + k] == null ? '—' : cliF(H.precip[i0 + k], 1) + ' mm'}</td><td>${cliEsc(cliTexto(C[k]))}</td></tr>`).join('')}</tbody></table>`;
  if (CLI.chart) { try { CLI.chart.destroy(); } catch (e) { } CLI.chart = null; }
  if (typeof Chart === 'undefined') return;
  const cs = getComputedStyle(document.body), ink = cs.getPropertyValue('--muted').trim() || '#66705f', grid = cs.getPropertyValue('--line').trim() || '#dcd4c2';
  const dark = document.body.classList.contains('dark'), cT = dark ? '#c98a30' : '#b8741a', cP = dark ? '#5aa0e6' : '#2f6db0';
  CLI.chart = new Chart($('#cliCh'), {
    type: 'line',
    data: { labels: lab, datasets: [
      { label: 'Temperatura', data: T, yAxisID: 'yT', borderColor: cT, backgroundColor: cT, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: .3 },
      { label: 'Probabilidad de lluvia', data: P, yAxisID: 'yP', borderColor: cP, backgroundColor: cP + '22', fill: 'origin', borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: .3, stepped: false },
    ] },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: {
        title: it => it.length ? 'Hora ' + it[0].label : '',
        label: c => c.datasetIndex === 0 ? ` Temperatura: ${cliF(c.parsed.y, 1)} °C · ${cliTexto(C[c.dataIndex])}` : ` Probabilidad de lluvia: ${cliF(c.parsed.y)} %` } } },
      scales: {
        x: { ticks: { color: ink, maxRotation: 0, autoSkip: true, maxTicksLimit: 8, font: { size: 11 } }, grid: { display: false } },
        // dos paneles apilados que comparten el eje horario (no es un gráfico de doble eje)
        // Chart.js apila de abajo hacia arriba: lluvia abajo, temperatura arriba
        yP: { stack: 'cli', stackWeight: 1.1, position: 'left', offset: true, min: 0, max: 100, ticks: { color: ink, font: { size: 11 }, stepSize: 50, callback: v => v + '%' }, grid: { color: grid }, border: { display: false } },
        yT: { stack: 'cli', stackWeight: 2.4, position: 'left', offset: true, grace: '10%', ticks: { color: ink, font: { size: 11 }, maxTicksLimit: 5, callback: v => v + '°' }, grid: { color: grid }, border: { display: false } },
      },
    },
  });
}
function cliSemana(x) {
  const D = x.dias, n = Math.min(7, D.fecha.length), mins = D.min.slice(0, n).filter(v => v != null), maxs = D.max.slice(0, n).filter(v => v != null);
  const lo = Math.floor(Math.min(...mins)), hi = Math.ceil(Math.max(...maxs)), rg = Math.max(1, hi - lo);
  let r = '';
  for (let i = 0; i < n; i++) {
    const a = D.min[i], b = D.max[i], l = a == null ? 0 : (a - lo) / rg * 100, w = a == null || b == null ? 0 : Math.max(2, (b - a) / rg * 100);
    r += `<div class="cliDia" role="row"><span class="cliDn" role="cell"><b>${cliDiaNom(D.fecha[i], i)}</b><small>${cliFecha(D.fecha[i])}</small></span>
      <span role="cell">${cliIcono(D.codigo[i], true, 26)}</span>
      <span class="cliPr" role="cell" title="Probabilidad máxima de lluvia">${D.prob[i] == null ? '' : '💧 ' + cliF(D.prob[i]) + ' %'}${D.lluvia[i] ? `<small>${cliF(D.lluvia[i], 1)} mm</small>` : ''}</span>
      <span class="cliMin" role="cell">${cliT(a)}</span>
      <span class="cliBar" role="cell" aria-label="Mínima ${cliT(a)}, máxima ${cliT(b)}"><i style="left:${l.toFixed(1)}%;width:${w.toFixed(1)}%"></i></span>
      <span class="cliMax" role="cell">${cliT(b)}</span></div>`;
  }
  return `<section class="cliSec"><h3>Pronóstico de 7 días</h3><div class="cliSemana" role="table" aria-label="Pronóstico de 7 días">${r}</div>
    <div class="cliEsc small muted">Barras en una escala común de ${cliT(lo)} a ${cliT(hi)}.</div></section>`;
}
function cliSol(x, di) {
  const s = x.dias.salida[di], p = x.dias.puesta[di];
  if (!s || !p) return '';
  const ms = cliMs(p.slice(0, 16), x) - cliMs(s.slice(0, 16), x), hh = Math.floor(ms / 3600e3), mm = Math.round((ms % 3600e3) / 60000);
  const ahora = cliAhoraLocal(x), pct = ahora <= s ? 0 : ahora >= p ? 100 : (cliMs(ahora, x) - cliMs(s.slice(0, 16), x)) / ms * 100;
  const ang = Math.PI * (1 - pct / 100), cx = 100 + 86 * Math.cos(ang), cy = 58 - 48 * Math.sin(ang);
  return `<section class="cliSol" aria-label="Salida y puesta del sol">
    <div><span>Salida del sol</span><b>${cliHM(s)}</b></div>
    <svg viewBox="0 0 200 64" aria-hidden="true"><path d="M14 58 A86 48 0 0 1 186 58" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="3 4"/>
      <line x1="6" y1="58" x2="194" y2="58" stroke="currentColor" stroke-opacity=".35"/>${pct > 0 && pct < 100 ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7" fill="#f2b632"/>` : ''}</svg>
    <div><span>Puesta del sol</span><b>${cliHM(p)}</b></div>
    <div class="cliSolDur">${hh} h ${mm} min de luz${pct > 0 && pct < 100 ? '' : ahora < s ? ' · aún no sale' : ' · ya se puso'}</div></section>`;
}
function cliComparar() {
  const o = CLI.om[CLI.ciudad], m = CLI.mb[CLI.ciudad];
  if (!o || !m) return `<div class="cliVacio">Para comparar faltan datos de ${!o ? 'Open-Meteo' : 'Meteoblue'}.</div>`;
  let r = '', nd = 0;
  for (let i = 0; i < Math.min(7, o.dias.fecha.length); i++) {
    const f = o.dias.fecha[i], j = m.dias.fecha.indexOf(f);
    const mx = j < 0 ? null : m.dias.max[j], mn = j < 0 ? null : m.dias.min[j];
    const dMx = mx == null || o.dias.max[i] == null ? null : mx - o.dias.max[i], dMn = mn == null || o.dias.min[i] == null ? null : mn - o.dias.min[i];
    const fx = d => d == null ? '<td>—</td>' : `<td class="${Math.abs(d) >= CLI.DIF ? 'cliDif' : ''}">${d > 0 ? '+' : d < 0 ? '−' : ''}${cliF(Math.abs(d), 1)}${Math.abs(d) >= CLI.DIF ? ' ⚠' : ''}</td>`;
    if ((dMx != null && Math.abs(dMx) >= CLI.DIF) || (dMn != null && Math.abs(dMn) >= CLI.DIF)) nd++;
    r += `<tr><th scope="row">${cliDiaNom(f, i)} <small>${cliFecha(f)}</small></th><td>${cliT(o.dias.max[i])}</td><td>${cliT(mx)}</td>${fx(dMx)}<td>${cliT(o.dias.min[i])}</td><td>${cliT(mn)}</td>${fx(dMn)}</tr>`;
  }
  return `<section class="cliSec cliCmp"><h3>Comparar fuentes · máxima y mínima diarias</h3>
    <table class="cliTb"><thead><tr><th rowspan="2">Día</th><th colspan="3">Máxima</th><th colspan="3">Mínima</th></tr>
      <tr><th>Open-Meteo</th><th>Meteoblue</th><th>Dif.</th><th>Open-Meteo</th><th>Meteoblue</th><th>Dif.</th></tr></thead><tbody>${r}</tbody></table>
    <div class="small muted">Dif. = Meteoblue − Open-Meteo. ⚠ marca diferencias de ${CLI.DIF} °C o más (${nd} ${nd === 1 ? 'día' : 'días'}). Meteoblue se generó ${cliHace(m.generado)}; Open-Meteo ${cliHace(o.generado)}.</div></section>`;
}

/* ---------- 25.6 Ciudades en el mapa (solo con el módulo abierto) ---------- */
function cliMarcas() {
  const on = document.body.dataset.mod === 'clima';
  if (!on) { if (CLI.capa) { map.removeLayer(CLI.capa); CLI.capa = null; } return; }
  if (!CLI.capa) {
    CLI.capa = L.layerGroup().addTo(map);
    // la primera vez que se abre el módulo, si las ciudades no caben en la vista, se muestra Chile completo
    const b = L.latLngBounds(CLI.CIUDADES.map(c => [c.lat, c.lon]));
    if (!CLI.encuadre && CLI.ciudad !== 'punto' && !map.getBounds().contains(b)) { CLI.encuadre = true; setTimeout(() => map.fitBounds(b, { padding: [30, 30], maxZoom: 6 }), 260); }
  }
  CLI.capa.clearLayers();
  const src = cliFuenteActiva() === 'mb' ? CLI.mb : CLI.om;
  for (const c of CLI.CIUDADES) {
    const x = src[c.id] || CLI.om[c.id], a = x ? cliActual(x) : null;
    const html = `<div class="cliMk${c.id === CLI.ciudad ? ' on' : ''}${c.id === 'valparaiso' || c.id === 'valdivia' ? ' izq' : ''}">${a ? cliIcono(a.codigo, a.dia !== false, 18) : ''}<b>${a ? cliT(a.temp) : '—'}</b><span>${cliEsc(c.nombre)}</span></div>`;
    L.marker([c.lat, c.lon], { icon: L.divIcon({ className: 'cliMkW', html, iconSize: null, iconAnchor: [14, 14] }), keyboard: true, title: c.nombre + ' — ver clima', zIndexOffset: c.id === CLI.ciudad ? 1000 : 0 })
      .on('click', () => cliElegir(c.id)).addTo(CLI.capa);
  }
  if (CLI.punto && CLI.punto.datos) {   // predio o punto consultado
    const a = cliActual(CLI.punto.datos), on = CLI.ciudad === 'punto';
    const html = `<div class="cliMk pto${on ? ' on' : ''}">${cliIcono(a.codigo, a.dia !== false, 18)}<b>${cliT(a.temp)}</b><span>${cliEsc(CLI.punto.nombre)}</span></div>`;
    L.marker([CLI.punto.lat, CLI.punto.lon], { icon: L.divIcon({ className: 'cliMkW', html, iconSize: null, iconAnchor: [14, 14] }), keyboard: true, title: CLI.punto.nombre + ' — ver clima', zIndexOffset: 1100 })
      .on('click', () => cliElegir('punto')).addTo(CLI.capa);
  }
}

/* ---------- 25.6b Pronóstico de un predio o punto del mapa (Open-Meteo, consulta directa) ---------- */
function cliCercana(lat, lon) {
  let best = null, dm = Infinity;
  for (const c of CLI.CIUDADES) { const d = map.distance([lat, lon], [c.lat, c.lon]); if (d < dm) { dm = d; best = c; } }
  return { c: best, km: dm / 1000 };
}
function cliOpcionPunto() {
  const sel = $('#cliCiudad'); if (!sel || !CLI.punto) return;
  let o = sel.querySelector('option[value="punto"]');
  if (!o) { o = document.createElement('option'); o.value = 'punto'; sel.insertBefore(o, sel.firstChild); }
  o.textContent = '📍 ' + CLI.punto.nombre; sel.value = CLI.ciudad;
}
async function cliPunto(lat, lon, nombre) {
  lat = +lat; lon = +lon; if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return;
  const k = lat.toFixed(3) + ',' + lon.toFixed(3), cer = cliCercana(lat, lon);
  const prev = CLI.punto && CLI.punto.k === k && CLI.punto.datos && cliEdad(CLI.punto.datos) < 3600e3 ? CLI.punto.datos : null;
  CLI.punto = { id: 'punto', k, lat, lon, nombre: nombre || 'Punto del mapa',
    region: `Lat ${cliF(lat, 4)} · Lon ${cliF(lon, 4)}` + (cer.c ? ` · a ${cliF(cer.km)} km de ${cer.c.nombre}` : ''), datos: prev, aviso: '' };
  CLI.ciudad = 'punto'; CLI.encuadre = true;
  if (document.body.dataset.mod !== 'clima') showMod('clima', true);
  cliRender();
  if (prev) return;
  const id = ++CLI.run;
  const q = new URLSearchParams({ latitude: lat.toFixed(4), longitude: lon.toFixed(4), current: CLI.OM_ACTUAL, hourly: CLI.OM_HORA, daily: CLI.OM_DIA, timezone: 'auto', forecast_days: '7', wind_speed_unit: 'kmh' });
  const r = await cliJSON(CLI.OM_URL + '?' + q);
  if (CLI.punto.k !== k) return;
  const j = r.ok ? (Array.isArray(r.json) ? r.json[0] : r.json) : null;
  const x = j ? cliNormOM(j, { id: 'punto', nombre: CLI.punto.nombre, region: CLI.punto.region, lat, lon }, new Date().toISOString()) : null;
  if (x && cliValido(x)) CLI.punto.datos = x;
  else CLI.punto.aviso = 'Open-Meteo no respondió para este punto (' + (r.status === 429 ? 'límite de uso' : r.status ? 'error HTTP ' + r.status : 'sin conexión') + ').';
  if (id === CLI.run && CLI.ciudad === 'punto') cliRender(); else cliMarcas();
}
// Al abrir la ficha de un predio: botón «Pronóstico del clima aquí»; con el módulo Clima abierto, el pronóstico se carga solo.
function cliPredio(i) {
  try {
    const c = S.cent && S.cent[i]; if (!c) return;
    const nom = fullLabel(i), pop = map._popup, html = pop && pop.getContent();
    // se agrega al contenido (no al nodo) para que sobreviva si Leaflet vuelve a dibujar la ficha
    if (typeof html === 'string' && !html.includes('cliPopBtn')) pop.setContent(html + `<button type="button" class="btn cliPopBtn" data-clip="${i}">🌤 Pronóstico del clima aquí</button>`);
    if (document.body.dataset.mod === 'clima') cliPunto(c[1], c[0], nom);
  } catch (e) { console.error(e); }
}
function cliElegir(id) {
  if (!cliCiudad(id)) return; CLI.ciudad = id; if (id !== 'punto') store.set('clima_ciudad', id); cliRender();
}

/* ---------- 25.7 Montaje en el riel ---------- */
{
  const side = $('#side'), d = document.createElement('div');
  d.className = 'mod'; d.id = 'm-clima'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', 'Clima en vivo'); d.innerHTML = cliHTML();
  side.appendChild(d);
  const b = document.createElement('button'); b.dataset.mod = 'clima'; b.title = 'Clima en vivo: 10 ciudades de Chile (Open-Meteo y Meteoblue)';
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M2.5 8H1M3.8 3.8l1 1M12.2 3.8l-1 1"/><path d="M8 20h10a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.5-1A4 4 0 0 0 8 20z"/></svg>Clima';
  const ref = $('#rail [data-mod="users"]'); ref.parentNode.insertBefore(b, ref);
  MODS.push('clima'); MOD_NAMES.clima = 'Clima en vivo';
  $('#cliCiudad').addEventListener('change', e => cliElegir(e.target.value));
  $('#cliModelo').addEventListener('change', e => { CLI.modelo = e.target.value; store.set('clima_modelo', CLI.modelo); cliCargar(); });
  $('#cliAct').addEventListener('click', () => { if (CLI.ciudad === 'punto' && CLI.punto) { const p = CLI.punto; p.datos = null; p.k = ''; cliPunto(p.lat, p.lon, p.nombre); } else cliCargar({ directo: true, mb: CLI.modelo !== 'om' }); });
  $('#cliBody').addEventListener('click', e => { if (e.target.closest('#cliReint')) $('#cliAct').click(); });
  map.getContainer().addEventListener('click', e => {
    const b = e.target.closest('.cliPopBtn'); if (!b) return;
    const i = +b.dataset.clip, c = S.cent && S.cent[i]; if (c) cliPunto(c[1], c[0], fullLabel(i));
  });
  const prevPopup = openPopup;
  openPopup = function (i, latlng) { const r = prevPopup(i, latlng); cliPredio(i); return r; };   // envoltorio: ficha del predio + clima
  const prevRender = v6Render;
  v6Render = function (m = document.body.dataset.mod) {   // envoltorio: el módulo Clima se dibuja aquí; el resto sigue igual
    if (m === 'clima') { if (!Object.keys(CLI.om).length || Math.min(...Object.values(CLI.om).map(cliEdad)) > CLI.VIEJO_OM || (CLI.modelo !== 'om' && !Object.keys(CLI.mb).length)) cliCargar(); else cliRender(); }
    else cliMarcas();
    return prevRender(m);
  };
  // entrada en la búsqueda universal (Ctrl+K), si la lista admite agregados
  ACTIONS.push({ t: 'Ir a Clima en vivo', g: 'Módulo', k: 'clima tiempo pronostico lluvia temperatura viento meteoblue open-meteo ciudades', f: () => showMod('clima', true) });
  // Open-Meteo se renueva cada 3 h: con el módulo abierto, se revisa cada 30 min si hay archivo nuevo
  setInterval(() => { if (document.body.dataset.mod === 'clima' && !document.hidden) cliCargar({ recargar: true }); }, 30 * 60e3);
  $('#btnTheme').addEventListener('click', () => { if (document.body.dataset.mod === 'clima') setTimeout(cliRender, 0); });
  if (location.hash !== '#test' && TV_MOD0 === 'clima') showMod('clima', true);
}

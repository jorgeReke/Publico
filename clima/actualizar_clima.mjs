#!/usr/bin/env node
// TerraVista · Clima en vivo — descarga y guarda el pronóstico de 10 ciudades de Chile.
//
// Uso:  node clima/actualizar_clima.mjs openmeteo     (tarea programada cada 3 horas)
//       node clima/actualizar_clima.mjs meteoblue     (tarea programada una vez al día)
//
// Guarda un archivo por ciudad y fuente en datos/clima/<fuente>/<ciudad>.json, con el mismo formato
// para ambas fuentes (los pictocodes de Meteoblue se convierten a códigos de clima WMO, los de Open-Meteo).
// Si una API falla (límite de uso, clave inválida, red), NO se tocan los archivos: quedan los últimos datos
// buenos, y el problema se anota en datos/clima/estado.json para que el panel lo avise.
//
// Variables de entorno:
//   METEOBLUE_API_KEY   clave de Meteoblue (secreto del repositorio; nunca en el código).
//   MB_CUPO_ANUAL       consultas a Meteoblue permitidas por período de 365 días (por defecto 2500).
//   MB_RITMO            «cupo» (por defecto): reparte el cupo en el año, renovando las ciudades más antiguas
//                       primero (~7 por día con 2.500); «todas»: renueva las 10 ciudades cada día hasta agotar el cupo.
//   CLIMA_SALIDA        carpeta de salida (por defecto datos/clima).
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';

export const CIUDADES = [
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
];

// ---------- Open-Meteo: una sola consulta para las 10 ciudades ----------
export const OM_URL = 'https://api.open-meteo.com/v1/forecast';
export const OM_ACTUAL = 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,is_day';
export const OM_HORA = 'temperature_2m,precipitation_probability,precipitation,weather_code';
export const OM_DIA = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max';
export function omUrl(ciudades = CIUDADES) {
  const q = new URLSearchParams({
    latitude: ciudades.map(c => c.lat).join(','), longitude: ciudades.map(c => c.lon).join(','),
    current: OM_ACTUAL, hourly: OM_HORA, daily: OM_DIA, timezone: 'auto', forecast_days: '7', wind_speed_unit: 'kmh',
  });
  return OM_URL + '?' + q;
}
const num = v => (v == null || v === '' || !Number.isFinite(+v)) ? null : +v;
const arr = (a, f = num) => Array.isArray(a) ? a.map(f) : [];
export function normOM(r, c, generado = new Date().toISOString()) {
  const cu = r.current || {}, h = r.hourly || {}, d = r.daily || {};
  return {
    formato: 1, fuente: 'openmeteo', modelo: 'Open-Meteo · mejor modelo disponible (best_match)',
    ciudad: c.id, nombre: c.nombre, region: c.region, lat: c.lat, lon: c.lon,
    generado, zona: r.timezone || null, utc_offset_s: num(r.utc_offset_seconds) ?? 0,
    actual: {
      hora: cu.time || null, temp: num(cu.temperature_2m), sens: num(cu.apparent_temperature), hum: num(cu.relative_humidity_2m),
      precip: num(cu.precipitation), codigo: num(cu.weather_code), viento: num(cu.wind_speed_10m), rafaga: num(cu.wind_gusts_10m),
      dia: cu.is_day == null ? null : !!+cu.is_day,
    },
    horas: { hora: arr(h.time, String), temp: arr(h.temperature_2m), prob: arr(h.precipitation_probability), precip: arr(h.precipitation), codigo: arr(h.weather_code) },
    dias: {
      fecha: arr(d.time, String), codigo: arr(d.weather_code), max: arr(d.temperature_2m_max), min: arr(d.temperature_2m_min),
      lluvia: arr(d.precipitation_sum), prob: arr(d.precipitation_probability_max), salida: arr(d.sunrise, String), puesta: arr(d.sunset, String), uv: arr(d.uv_index_max),
    },
  };
}

// ---------- Meteoblue: pictocodes → códigos WMO (los mismos de Open-Meteo) ----------
// Horario (1–35) y diario (1–17), según https://content.meteoblue.com/en/research-education/specifications/standards/symbols-and-pictograms
// 35 «nublado con mezcla de nieve y lluvia» y 11 diario → WMO 68 (lluvia o llovizna con nieve, débil): Open-Meteo no lo usa,
// pero es un código WMO válido y el panel lo muestra como «Aguanieve».
export const MB_HORA_WMO = { 1: 0, 2: 1, 3: 1, 4: 1, 5: 2, 6: 2, 7: 2, 8: 2, 9: 2, 10: 2, 11: 2, 12: 2, 13: 1, 14: 1, 15: 1, 16: 45, 17: 45, 18: 45,
  19: 3, 20: 3, 21: 3, 22: 3, 23: 63, 24: 73, 25: 65, 26: 75, 27: 95, 28: 95, 29: 75, 30: 95, 31: 80, 32: 85, 33: 61, 34: 71, 35: 68 };
export const MB_DIA_WMO = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 45, 6: 63, 7: 80, 8: 95, 9: 73, 10: 85, 11: 68, 12: 61, 13: 71, 14: 63, 15: 73, 16: 61, 17: 71 };
export const mbHora = p => (p = num(p)) == null ? null : (MB_HORA_WMO[p] ?? null);
export const mbDia = p => (p = num(p)) == null ? null : (MB_DIA_WMO[p] ?? null);

export const MB_PAQUETES = 'basic-1h_basic-day_current_sunmoon_wind-1h';
export function mbUrl(c, clave) {
  const q = new URLSearchParams({ lat: c.lat, lon: c.lon, format: 'json', timezone: 'America/Santiago', forecast_days: '7', apikey: clave });
  if (c.id === 'punta-arenas') q.set('timezone', 'America/Punta_Arenas');
  return `https://my.meteoblue.com/packages/${MB_PAQUETES}?${q}`;
}
const fac = u => /ms|m\/s/i.test(u || '') ? 3.6 : /kn/i.test(u || '') ? 1.852 : 1;   // viento a km/h
const isoLocal = t => t == null ? null : String(t).trim().replace(' ', 'T').slice(0, 16);
const hhmm = (fecha, t) => { if (t == null || t === '' || t === '---') return null; t = String(t); return /^\d{1,2}:\d{2}$/.test(t) ? `${fecha}T${t.padStart(5, '0')}` : isoLocal(t); };
const pick = (o, ...ks) => { for (const k of ks) if (o && Array.isArray(o[k])) return o[k]; return null; };
export function normMB(r, c, generado = new Date().toISOString()) {
  const md = r.metadata || {}, un = r.units || {}, h = r.data_1h || {}, d = r.data_day || {}, cu = r.data_current || {};
  const kv = fac(un.windspeed), hora = arr(h.time, isoLocal), fecha = arr(d.time, t => String(t).slice(0, 10));
  const kmh = a => arr(a).map(v => v == null ? null : Math.round(v * kv * 10) / 10);
  const gust = pick(h, 'gust', 'windgusts', 'gust_10m', 'windgust');
  const dia = arr(h.isdaylight, v => v == null ? null : !!+v);
  // valores «actuales»: temperatura y código del paquete current; el resto de la hora en curso del pronóstico horario
  const tAct = isoLocal(cu.time); let i = tAct ? hora.findIndex(x => x.slice(0, 13) === tAct.slice(0, 13)) : -1; if (i < 0) i = 0;
  const at = (a) => a && a.length > i ? a[i] : null;
  const sens = arr(h.felttemperature), hum = arr(h.relativehumidity), pr = arr(h.precipitation), vi = kmh(h.windspeed), ra = gust ? kmh(gust) : [];
  const pdet = num(cu.pictocode_detailed);
  return {
    formato: 1, fuente: 'meteoblue', modelo: 'Meteoblue · Learning MultiModel (mLM)',
    ciudad: c.id, nombre: c.nombre, region: c.region, lat: c.lat, lon: c.lon,
    generado, zona: md.timezone_abbrevation || null, utc_offset_s: Math.round((num(md.utc_timeoffset) ?? -3) * 3600),
    corrida_modelo_utc: md.modelrun_utc || null,
    actual: {
      hora: tAct || at(hora), temp: num(cu.temperature) ?? at(arr(h.temperature)), sens: at(sens), hum: at(hum), precip: at(pr),
      codigo: pdet != null ? mbHora(pdet) : (num(cu.pictocode) != null ? mbDia(cu.pictocode) : mbHora(at(arr(h.pictocode)))),
      viento: num(cu.windspeed) != null ? Math.round(num(cu.windspeed) * kv * 10) / 10 : at(vi), rafaga: ra.length ? at(ra) : null,
      dia: cu.isdaylight == null ? at(dia) : !!+cu.isdaylight,
      pictocode_mb: pdet ?? num(cu.pictocode),
    },
    horas: { hora, temp: arr(h.temperature), prob: arr(h.precipitation_probability), precip: pr, codigo: arr(h.pictocode, mbHora),
      sens, hum, viento: vi, rafaga: ra, dia },
    dias: {
      fecha, codigo: arr(d.pictocode, mbDia), max: arr(d.temperature_max), min: arr(d.temperature_min), lluvia: arr(d.precipitation),
      prob: arr(d.precipitation_probability), salida: fecha.map((f, k) => hhmm(f, (d.sunrise || [])[k])), puesta: fecha.map((f, k) => hhmm(f, (d.sunset || [])[k])),
      uv: arr(d.uvindex),
    },
  };
}

// ---------- validación: solo se guardan datos completos ----------
export function valido(x) {
  const okN = v => typeof v === 'number' && Number.isFinite(v);
  if (!x || !x.horas || !x.dias) return 'sin datos';
  if (x.horas.hora.length < 48 || x.horas.temp.filter(okN).length < 48) return 'pronóstico horario incompleto';
  if (x.dias.fecha.length < 7 || x.dias.max.filter(okN).length < 7 || x.dias.min.filter(okN).length < 7) return 'pronóstico diario incompleto';
  if (!okN(x.actual.temp)) return 'sin temperatura actual';
  return '';
}

// ---------- utilidades de archivo ----------
const SALIDA = process.env.CLIMA_SALIDA || 'datos/clima';
async function leerJSON(f, def) { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { return def; } }
async function guardarJSON(f, o) { await mkdir(path.dirname(f), { recursive: true }); const t = f + '.tmp'; await writeFile(t, JSON.stringify(o) + '\n'); await rename(t, f); }
const ahora = () => new Date().toISOString();
async function pedir(url, ms = 30000) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { 'User-Agent': 'TerraVista-clima/1.0' } });
    const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { }
    return { status: r.status, ok: r.ok && j && !j.error, json: j, txt: txt.slice(0, 300) };
  } finally { clearTimeout(to); }
}
const motivo = (r) => {
  const m = (r.json && (r.json.reason || r.json.error_message || r.json.message)) || r.txt || '';
  if (r.status === 429 || /limit|exceed|quota|credit/i.test(m)) return 'límite de uso alcanzado: ' + String(m).slice(0, 160);
  if (r.status === 401 || r.status === 403) return 'clave rechazada (HTTP ' + r.status + '): ' + String(m).slice(0, 160);
  return 'HTTP ' + r.status + ': ' + String(m).slice(0, 160);
};

export async function actualizarOM({ salida = SALIDA, pedirFn = pedir } = {}) {
  const est = await leerJSON(path.join(salida, 'estado.json'), {});
  const e = est.openmeteo = Object.assign({}, est.openmeteo, { ultimo_intento: ahora(), error: null });
  let r;
  try { r = await pedirFn(omUrl()); } catch (x) { r = { status: 0, ok: false, txt: String(x && x.message || x) }; }
  const lista = r.ok ? (Array.isArray(r.json) ? r.json : [r.json]) : [];
  if (!r.ok || lista.length !== CIUDADES.length) {
    e.error = r.ok ? `respuesta con ${lista.length} ubicaciones (se esperaban ${CIUDADES.length})` : motivo(r);
  } else {
    const gen = ahora(); let ok = 0; const malas = [];
    for (let k = 0; k < CIUDADES.length; k++) {
      const x = normOM(lista[k], CIUDADES[k], gen), v = valido(x);
      if (v) { malas.push(CIUDADES[k].nombre + ': ' + v); continue; }
      await guardarJSON(path.join(salida, 'openmeteo', CIUDADES[k].id + '.json'), x); ok++;
    }
    if (ok) e.ultimo_ok = gen;
    e.ciudades_ok = ok; if (malas.length) e.error = 'datos incompletos, se mantienen los anteriores en ' + malas.join('; ');
  }
  await guardarJSON(path.join(salida, 'estado.json'), est);
  return e;
}

// Reparte el cupo: cuántas ciudades consultar hoy sin pasarse del cupo anual.
export function cuantasHoy(e, cupo, ritmo, hoy = new Date()) {
  const ini = new Date(e.periodo_inicio || hoy), dias = Math.floor((hoy - ini) / 864e5);
  const quedan = Math.max(0, cupo - (e.consultas_periodo || 0));
  if (ritmo === 'todas') return Math.min(CIUDADES.length, quedan);
  const diasRest = Math.max(1, 365 - dias);
  return Math.min(CIUDADES.length, quedan, Math.max(1, Math.ceil(quedan / diasRest)));
}
export async function actualizarMB({ salida = SALIDA, clave = process.env.METEOBLUE_API_KEY, cupo = +(process.env.MB_CUPO_ANUAL || 2500),
  ritmo = process.env.MB_RITMO || 'cupo', pedirFn = pedir, hoy = new Date() } = {}) {
  const est = await leerJSON(path.join(salida, 'estado.json'), {});
  const e = est.meteoblue = Object.assign({ por_ciudad: {} }, est.meteoblue, { ultimo_intento: hoy.toISOString(), error: null, cupo_anual: cupo, ritmo });
  if (!clave) { e.error = 'sin clave: falta el secreto METEOBLUE_API_KEY en el repositorio'; await guardarJSON(path.join(salida, 'estado.json'), est); return e; }
  // período de 365 días desde la primera consulta (el plan gratis de Meteoblue dura un año desde que se crea la clave)
  if (!e.periodo_inicio || (hoy - new Date(e.periodo_inicio)) >= 365 * 864e5) { e.periodo_inicio = hoy.toISOString().slice(0, 10); e.consultas_periodo = 0; }
  const n = cuantasHoy(e, cupo, ritmo, hoy);
  if (n <= 0) { e.error = `cupo del período agotado (${e.consultas_periodo}/${cupo} consultas desde ${e.periodo_inicio})`; await guardarJSON(path.join(salida, 'estado.json'), est); return e; }
  // primero Santiago (ciudad por defecto) si nunca se consultó; luego las ciudades con datos más antiguos
  const orden = [...CIUDADES].sort((a, b) => (e.por_ciudad[a.id] || '') < (e.por_ciudad[b.id] || '') ? -1 : (e.por_ciudad[a.id] || '') > (e.por_ciudad[b.id] || '') ? 1
    : (a.id === 'santiago' ? -1 : b.id === 'santiago' ? 1 : 0)).slice(0, n);
  const errores = [];
  for (const c of orden) {
    let r;
    try { r = await pedirFn(mbUrl(c, clave)); } catch (x) { r = { status: 0, ok: false, txt: String(x && x.message || x) }; }
    e.consultas_periodo = (e.consultas_periodo || 0) + 1;
    if (!r.ok) {
      const m = motivo(r); errores.push(c.nombre + ': ' + m);
      if (/límite|clave/.test(m)) break;   // no seguir gastando consultas
      continue;
    }
    const x = normMB(r.json, c, hoy.toISOString()), v = valido(x);
    if (v) { errores.push(c.nombre + ': ' + v); continue; }
    await guardarJSON(path.join(salida, 'meteoblue', c.id + '.json'), x);
    e.por_ciudad[c.id] = x.generado; e.ultimo_ok = x.generado;
  }
  if (errores.length) e.error = errores.join('; ') + ' — se mantienen los últimos datos buenos';
  await guardarJSON(path.join(salida, 'estado.json'), est);
  return e;
}

// ---------- línea de comandos ----------
if (import.meta.url === `file://${process.argv[1]}`) {
  const f = (process.argv[2] || '').toLowerCase();
  const run = f === 'openmeteo' ? actualizarOM() : f === 'meteoblue' ? actualizarMB() : null;
  if (!run) { console.error('Uso: node clima/actualizar_clima.mjs openmeteo|meteoblue'); process.exit(2); }
  run.then(e => { console.log(JSON.stringify(e, null, 1).replace(/"apikey=[^"&]*/g, '')); })   // nunca se imprime la clave
     .catch(x => { console.error(x); process.exit(1); });
}

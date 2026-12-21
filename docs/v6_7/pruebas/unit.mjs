// Pruebas del script de actualización (sin red: la función de consulta se simula).
import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import os from 'node:os'; import path from 'node:path';
import * as S from '../../../clima/actualizar_clima.mjs';
import { omResp, mbResp } from './fixtures.mjs';
let pas = 0, fal = 0; const ok = (c, m) => { c ? pas++ : fal++; console.log((c ? 'OK  ' : 'FALLA ') + m); };
const tmp = () => mkdtemp(path.join(os.tmpdir(), 'clima-'));
const rd = async (d, f) => JSON.parse(await readFile(path.join(d, f), 'utf8'));
const exists = async f => { try { await readFile(f); return true; } catch (e) { return false; } };

// U1 URL de Open-Meteo: una sola consulta, 10 ciudades, zona automática, 7 días y todas las variables pedidas
{ const u = new URL(S.omUrl()); ok(u.host === 'api.open-meteo.com' && u.searchParams.get('latitude').split(',').length === 10 && u.searchParams.get('timezone') === 'auto' && u.searchParams.get('forecast_days') === '7', 'U1 URL Open-Meteo una consulta / 10 ciudades / auto / 7 días');
  ok(['temperature_2m', 'apparent_temperature', 'relative_humidity_2m', 'precipitation', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m', 'is_day'].every(v => u.searchParams.get('current').split(',').includes(v))
    && ['temperature_2m', 'precipitation_probability', 'precipitation', 'weather_code'].every(v => u.searchParams.get('hourly').split(',').includes(v))
    && ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_sum', 'precipitation_probability_max', 'sunrise', 'sunset', 'uv_index_max'].every(v => u.searchParams.get('daily').split(',').includes(v)), 'U1b variables actuales/horarias/diarias pedidas'); }
// U2 Open-Meteo OK → 10 archivos + estado
{ const d = await tmp(); const e = await S.actualizarOM({ salida: d, pedirFn: async () => ({ ok: true, status: 200, json: omResp() }) });
  const x = await rd(d, 'openmeteo/santiago.json');
  ok(e.ciudades_ok === 10 && !e.error && x.nombre === 'Santiago' && x.horas.hora.length === 168 && x.dias.fecha.length === 7 && S.valido(x) === '', 'U2 Open-Meteo guarda 10 ciudades válidas');
  // U3 luego 429 → archivos intactos, error anotado
  const antes = await readFile(path.join(d, 'openmeteo/santiago.json'), 'utf8');
  const e2 = await S.actualizarOM({ salida: d, pedirFn: async () => ({ ok: false, status: 429, json: { error: true, reason: 'Daily API request limit exceeded. Please try again tomorrow.' }, txt: '' }) });
  ok(antes === await readFile(path.join(d, 'openmeteo/santiago.json'), 'utf8') && /límite de uso/.test(e2.error) && e2.ultimo_ok === e.ultimo_ok, 'U3 límite 429: se mantienen los últimos datos buenos y se anota el error');
  // U4 red caída
  const e3 = await S.actualizarOM({ salida: d, pedirFn: async () => { throw new Error('ECONNRESET'); } });
  ok(/ECONNRESET/.test(e3.error) && antes === await readFile(path.join(d, 'openmeteo/santiago.json'), 'utf8'), 'U4 sin red: archivos intactos');
  // U5 respuesta incompleta para una ciudad → solo esa se mantiene
  const r = omResp(5); r[0].hourly.temperature_2m = r[0].hourly.temperature_2m.map(() => null);
  const aricaAntes = await readFile(path.join(d, 'openmeteo/arica.json'), 'utf8');
  const e4 = await S.actualizarOM({ salida: d, pedirFn: async () => ({ ok: true, status: 200, json: r }) });
  ok(e4.ciudades_ok === 9 && /Arica/.test(e4.error) && aricaAntes === await readFile(path.join(d, 'openmeteo/arica.json'), 'utf8') && antes !== await readFile(path.join(d, 'openmeteo/santiago.json'), 'utf8'), 'U5 ciudad incompleta: conserva su archivo anterior, renueva las demás'); }
// U6 pictocodes → WMO
ok(S.mbHora(1) === 0 && S.mbHora(7) === 2 && S.mbHora(16) === 45 && S.mbHora(22) === 3 && S.mbHora(23) === 63 && S.mbHora(27) === 95 && S.mbHora(31) === 80 && S.mbHora(34) === 71 && S.mbHora(35) === 68 && S.mbHora(99) === null, 'U6 pictocodes horarios 1–35 → WMO');
ok(Object.keys(S.MB_HORA_WMO).length === 35 && Object.keys(S.MB_DIA_WMO).length === 17 && S.mbDia(1) === 0 && S.mbDia(5) === 45 && S.mbDia(8) === 95 && S.mbDia(10) === 85, 'U6b tablas completas (35 horarios, 17 diarios)');
// U7 normalización Meteoblue
{ const c = S.CIUDADES[4], x = S.normMB(mbResp(c), c, new Date().toISOString());
  ok(S.valido(x) === '' && x.horas.hora[0].includes('T') && x.horas.viento[0] === 18 && x.horas.rafaga[0] === 36 && x.actual.codigo === 2 && x.utc_offset_s === -10800, 'U7 Meteoblue normalizado (horas ISO, m/s→km/h, ráfagas, pictocode_detailed)');
  ok(/T06:24$/.test(x.dias.salida[0]) && /T20:44$/.test(x.dias.puesta[0]) && x.modelo.includes('mLM'), 'U7b salida/puesta HH:MM → fecha y hora local');
  ok(new URL(S.mbUrl(c, 'K')).pathname === '/packages/basic-1h_basic-day_current_sunmoon_wind-1h' && new URL(S.mbUrl(S.CIUDADES[9], 'K')).searchParams.get('timezone') === 'America/Punta_Arenas', 'U7c URL Meteoblue (paquetes, zona de Punta Arenas)'); }
// U8 Meteoblue sin clave
{ const d = await tmp(); const e = await S.actualizarMB({ salida: d, clave: '', pedirFn: async () => { throw new Error('no debe consultar'); } });
  ok(/sin clave/.test(e.error) && !(await exists(path.join(d, 'meteoblue/santiago.json'))), 'U8 sin clave: avisa y no consulta'); }
// U9 ritmo por cupo: 2.500/año → 7 ciudades el primer día, Santiago primero; día 2 consulta las 3 restantes primero
{ const d = await tmp(); let pedidas = [];
  const pf = async u => { const q = new URL(u).searchParams; const c = S.CIUDADES.find(c => String(c.lat) === q.get('lat')); pedidas.push(c.id); return { ok: true, status: 200, json: mbResp(c) }; };
  const d1 = new Date('2026-12-21T10:23:00Z');
  const e = await S.actualizarMB({ salida: d, clave: 'K', cupo: 2500, ritmo: 'cupo', pedirFn: pf, hoy: d1 });
  ok(pedidas.length === 7 && pedidas[0] === 'santiago' && e.consultas_periodo === 7 && !e.error, 'U9 día 1: 7 consultas (2.500/365), Santiago primero');
  const p1 = new Set(pedidas); pedidas = [];
  const e2 = await S.actualizarMB({ salida: d, clave: 'K', cupo: 2500, ritmo: 'cupo', pedirFn: pf, hoy: new Date('2026-12-22T10:23:00Z') });
  ok(pedidas.slice(0, 3).every(id => !p1.has(id)) && e2.consultas_periodo === 14, 'U9b día 2: primero las ciudades sin datos, cupo acumulado 14');
  // U10 cupo agotado
  const est = await rd(d, 'estado.json'); est.meteoblue.consultas_periodo = 2500; await writeFile(path.join(d, 'estado.json'), JSON.stringify(est));
  pedidas = []; const e3 = await S.actualizarMB({ salida: d, clave: 'K', cupo: 2500, pedirFn: pf, hoy: new Date('2026-12-23T10:23:00Z') });
  ok(pedidas.length === 0 && /cupo/.test(e3.error) && await exists(path.join(d, 'meteoblue/santiago.json')), 'U10 cupo agotado: no consulta, mantiene archivos');
  // U11 ritmo «todas»: 10 por día
  const d2 = await tmp(); pedidas = []; await S.actualizarMB({ salida: d2, clave: 'K', cupo: 2500, ritmo: 'todas', pedirFn: pf, hoy: d1 });
  ok(pedidas.length === 10, 'U11 ritmo «todas»: 10 consultas al día');
  // U12 límite de Meteoblue a mitad → corta, conserva datos
  const d3 = await tmp(); let n = 0;
  const pf2 = async u => { n++; if (n === 3) return { ok: false, status: 429, json: { error: true, error_message: 'API limit exceeded' }, txt: '' }; return pf(u); };
  const e4 = await S.actualizarMB({ salida: d3, clave: 'K', cupo: 2500, ritmo: 'todas', pedirFn: pf2, hoy: d1 });
  ok(n === 3 && /límite/.test(e4.error) && Object.keys(e4.por_ciudad).length === 2, 'U12 límite de Meteoblue: deja de consultar y guarda lo obtenido');
  // U13 clave rechazada
  const d4 = await tmp(); n = 0; const e5 = await S.actualizarMB({ salida: d4, clave: 'MALA', pedirFn: async () => { n++; return { ok: false, status: 401, json: { error: true, error_message: 'Invalid API key' }, txt: '' }; }, hoy: d1 });
  ok(n === 1 && /clave rechazada/.test(e5.error) && !JSON.stringify(e5).includes('MALA'), 'U13 clave rechazada: 1 sola consulta, la clave no queda escrita');
  // U14 período nuevo tras 365 días reinicia el contador
  const e6 = await S.actualizarMB({ salida: d, clave: 'K', cupo: 2500, pedirFn: pf, hoy: new Date('2027-12-22T10:23:00Z') });
  ok(e6.periodo_inicio === '2027-12-22' && e6.consultas_periodo === 7, 'U14 nuevo período de 365 días reinicia el cupo'); }
// U15 ningún archivo guardado contiene la clave
{ const d = await tmp(); const c = S.CIUDADES[4];
  await S.actualizarMB({ salida: d, clave: 'CLAVE-SECRETA-123', pedirFn: async u => ({ ok: true, status: 200, json: mbResp(S.CIUDADES.find(c => String(c.lat) === new URL(u).searchParams.get('lat'))) }), hoy: new Date() });
  const t = (await readFile(path.join(d, 'estado.json'), 'utf8')) + (await readFile(path.join(d, 'meteoblue/santiago.json'), 'utf8'));
  ok(!t.includes('CLAVE-SECRETA'), 'U15 la clave nunca se guarda en los archivos'); }
console.log(`\n${pas}/${pas + fal} pruebas OK`); process.exit(fal ? 1 : 0);

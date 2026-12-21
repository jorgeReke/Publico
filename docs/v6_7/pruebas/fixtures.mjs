// Respuestas simuladas con la forma exacta de Open-Meteo (varias ubicaciones) y de Meteoblue (paquetes),
// generadas para la fecha actual en hora de Chile (UTC−3). Solo para pruebas.
import { CIUDADES } from '../../../clima/actualizar_clima.mjs';
const OFF = -3 * 3600;
const loc = ms => new Date(ms + OFF * 1000).toISOString().slice(0, 16);
const hoy0 = () => { const d = new Date(Date.now() + OFF * 1000); d.setUTCHours(0, 0, 0, 0); return d.getTime() - OFF * 1000; };
const base = k => 8 + (9 - k) * 2.2;   // Arica cálida → Punta Arenas fría
export function omResp(sesgo = 0) {
  const t0 = hoy0();
  return CIUDADES.map((c, k) => {
    const horas = [...Array(168)].map((_, i) => loc(t0 + i * 3600e3));
    const temp = horas.map((_, i) => +(base(k) + sesgo + 6 * Math.sin((i % 24 - 9) / 24 * 2 * Math.PI) + (i / 24 | 0) * 0.4).toFixed(1));
    const prob = horas.map((_, i) => k >= 6 ? (i * 7 + k * 13) % 100 : (i * 3) % 20);
    const code = horas.map((_, i) => k >= 7 ? [61, 63, 3, 80][i % 4] : k >= 5 ? [2, 3, 1][i % 3] : 0);
    const nowI = Math.floor((Date.now() - t0) / 3600e3);
    const fechas = [...Array(7)].map((_, d) => loc(t0 + d * 864e5 + 12 * 3600e3).slice(0, 10));
    const mx = fechas.map((_, d) => Math.max(...temp.slice(d * 24, d * 24 + 24))), mn = fechas.map((_, d) => Math.min(...temp.slice(d * 24, d * 24 + 24)));
    return {
      latitude: c.lat, longitude: c.lon, generationtime_ms: 1.2, utc_offset_seconds: OFF, timezone: c.id === 'punta-arenas' ? 'America/Punta_Arenas' : 'America/Santiago', timezone_abbreviation: 'GMT-3', elevation: 10,
      current_units: {}, current: { time: loc(Math.floor(Date.now() / 900e3) * 900e3), interval: 900, temperature_2m: temp[nowI], apparent_temperature: +(temp[nowI] - 1.5).toFixed(1), relative_humidity_2m: 55 + k * 3,
        precipitation: k >= 7 ? 0.4 : 0, weather_code: code[nowI], wind_speed_10m: 10 + k * 2, wind_gusts_10m: 25 + k * 3, is_day: 1 },
      hourly_units: {}, hourly: { time: horas, temperature_2m: temp, precipitation_probability: prob, precipitation: prob.map(p => p > 60 ? 0.8 : 0), weather_code: code },
      daily_units: {}, daily: { time: fechas, weather_code: fechas.map((_, d) => k >= 7 ? 63 : k >= 5 ? 3 : 0), temperature_2m_max: mx, temperature_2m_min: mn,
        precipitation_sum: fechas.map(() => k >= 7 ? 6.2 : 0), precipitation_probability_max: fechas.map(() => k >= 6 ? 85 : 10),
        sunrise: fechas.map(f => f + 'T06:' + String(20 + k).padStart(2, '0')), sunset: fechas.map(f => f + 'T20:' + String(40 + k).padStart(2, '0')), uv_index_max: fechas.map(() => 11.5 - k) },
    };
  });
}
export function mbResp(c, sesgo = 2.5) {
  const k = CIUDADES.indexOf(c), om = omResp(sesgo)[k], h = om.hourly, d = om.daily;
  const sp = s => s.replace('T', ' ');
  return {
    metadata: { name: '', latitude: c.lat, longitude: c.lon, height: 10, timezone_abbrevation: 'CLST', utc_timeoffset: -3, modelrun_utc: '2026-12-21 00:00', modelrun_updatetime_utc: '2026-12-21 05:12' },
    units: { time: 'YYYY-MM-DD hh:mm', temperature: 'C', windspeed: 'ms-1', precipitation: 'mm', relativehumidity: 'percent' },
    data_1h: { time: h.time.map(sp), temperature: h.temperature_2m, felttemperature: h.temperature_2m.map(t => +(t - 2).toFixed(1)), relativehumidity: h.time.map(() => 60),
      precipitation: h.precipitation, precipitation_probability: h.precipitation_probability, pictocode: h.weather_code.map(w => ({ 0: 1, 1: 4, 2: 7, 3: 22, 61: 33, 63: 23, 80: 31 })[w]),
      windspeed: h.time.map(() => 5), isdaylight: h.time.map(t => +(t.slice(11, 13) >= '07' && t.slice(11, 13) < '21')), uvindex: h.time.map(() => 3), gust: h.time.map(() => 10) },
    data_day: { time: d.time, pictocode: d.weather_code.map(w => ({ 0: 1, 3: 4, 63: 6 })[w]), temperature_max: d.temperature_2m_max, temperature_min: d.temperature_2m_min.map((v, i) => i === 3 ? v - 2.4 : v),
      precipitation: d.precipitation_sum, precipitation_probability: d.precipitation_probability_max, uvindex: d.uv_index_max, sunrise: d.sunrise.map(s => s.slice(11)), sunset: d.sunset.map(s => s.slice(11)) },
    data_current: { time: sp(om.current.time), isobserveddata: 0, metarid: '', isdaylight: 1, windspeed: 4, zenithangle: 30, pictocode_detailed: 7, pictocode: 3, temperature: om.current.temperature_2m },
  };
}

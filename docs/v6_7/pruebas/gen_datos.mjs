// Genera datos/clima/ simulados (formato del script) para las pruebas del panel.
import * as S from '../../../clima/actualizar_clima.mjs';
import { omResp, mbResp } from './fixtures.mjs';
const out = process.argv[2];
await S.actualizarOM({ salida: out, pedirFn: async () => ({ ok: true, status: 200, json: omResp() }) });
await S.actualizarMB({ salida: out, clave: 'K', ritmo: 'todas', pedirFn: async u => ({ ok: true, status: 200, json: mbResp(S.CIUDADES.find(c => String(c.lat) === new URL(u).searchParams.get('lat'))) }) });
console.log('datos en', out);

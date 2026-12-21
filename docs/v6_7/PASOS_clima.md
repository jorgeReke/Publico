# TerraVista v6.7 · Clima en vivo: cómo funciona y cómo activar Meteoblue

## Qué hay
- `terravista_v6_7.html`: TerraVista con el módulo **Clima** en el riel (entre Asistente y Usuarios).
- `v6_7/repo/clima/actualizar_clima.mjs`: script que guarda los datos de cada ciudad en `datos/clima/<fuente>/<ciudad>.json` (mismo formato para ambas fuentes) y el estado en `datos/clima/estado.json`.
- `v6_7/repo/.github/workflows/clima.yml`: tarea programada de GitHub Actions.
  - Open-Meteo: cada 3 horas (minuto 7). Una sola consulta para las 10 ciudades.
  - Meteoblue: una vez al día (10:23 UTC = 07:23 en Chile en verano).
  - Si una API falla (límite, clave, red), los archivos no se tocan: quedan los últimos datos buenos, y el error se anota en `estado.json` para que el panel lo avise.
- El panel lee esos archivos. Si no existen o tienen más de 4 horas, consulta Open-Meteo directamente (sirve para el archivo local y el artifact). Meteoblue solo llega por archivo, porque su clave no puede ir en la página.

## Activar Meteoblue (una vez)
1. Crear la cuenta y la clave gratuita en https://business.meteoblue.com/products/weather-apis/free-weather-api (Free Weather API: 1 año de prueba con 10 millones de créditos).
2. En GitHub, repositorio Publico: Settings → Secrets and variables → Actions → New repository secret. Nombre: `METEOBLUE_API_KEY`. Valor: la clave.
3. Opcional, en la pestaña Variables del mismo lugar:
   - `MB_CUPO_ANUAL` (por defecto 2500): consultas permitidas en 365 días.
   - `MB_RITMO`: `cupo` (por defecto) reparte el cupo en el año (~7 ciudades por día, empezando por Santiago y luego las de datos más antiguos); `todas` renueva las 10 ciudades cada día hasta agotar el cupo (~8 meses con 2.500).
4. Actions → «Clima en vivo» → Run workflow → fuente `meteoblue` para probar sin esperar al día siguiente.

## Cuentas del cupo
- 10 ciudades × 365 días = 3.650 consultas, más que las ~2.500 del plan gratis. Por eso el ritmo por defecto reparte el cupo.
- El costo real de Meteoblue es en créditos por consulta y depende de los paquetes pedidos (`basic-1h_basic-day_current_sunmoon_wind-1h`). Revise el valor en el configurador de Meteoblue y ajuste `MB_CUPO_ANUAL` si hace falta.

## No verificado
- La respuesta real de Meteoblue: no hay clave y su sitio no es accesible desde el entorno de pruebas. Los nombres de las variables vienen de su especificación OpenAPI. Las ráfagas (`gust` del paquete wind-1h) y la salida y puesta del sol (paquete sunmoon) se leen de forma defensiva: si no vienen, la ficha muestra «—».
- La respuesta real de Open-Meteo: desde el entorno de pruebas dio «Daily API request limit exceeded» (IP compartida). Se probó con respuestas que tienen su forma exacta. Se verifica con la primera ejecución de la tarea programada.

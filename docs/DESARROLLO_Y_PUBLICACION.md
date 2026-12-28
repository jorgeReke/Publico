# Desarrollo y publicación

## 1. Preparar el entorno

| Herramienta | Uso |
|---|---|
| Git | Obtener y publicar el repositorio |
| Python 3 | Generar una versión y servir la página |
| Node.js 20 o superior | Clima y pruebas |
| Playwright y Google Chrome | Pruebas de interfaz |
| `pyproj` (Python) | Prueba de coordenadas UTM |

```bash
git clone https://github.com/jorgeReke/Publico.git
cd Publico
python3 -m http.server 8000
# abrir http://localhost:8000
```

Para usar Dynamic World en local, agregue `http://localhost:8000` a los orígenes del Client ID.

## 2. Cómo se genera una versión

`index.html` no se edita directamente. Cada versión toma el HTML anterior y le aplica un script con textos, estilos y código nuevos.

| Versión | Base | Script |
|---|---|---|
| v6.4.1 | `versiones/v6_3_1.html` | `docs/v6_4/fuentes/patch64.py` y luego `patch641.py` |
| v6.5 | `versiones/v6_4_1.html` | `docs/v6_5/fuentes/patch65.py` |
| v6.6 | `versiones/v6_5.html` | `docs/v6_6/fuentes/patch66.py` |
| v6.7.1 | `versiones/v6_6.html` | `docs/v6_7/fuentes/patch67.py` |
| v6.7.2 | `versiones/v6_7_1.html` | `docs/v6_7_2/fuentes/patch672.py` |

```bash
python3 -I docs/v6_7_2/fuentes/patch672.py versiones/v6_7_1.html /tmp/index.html
cmp /tmp/index.html index.html && echo "idéntico"
```

El 22-12-2026 se comprobó que esta cadena reproduce la v6.4.1, la v6.5, la v6.6 y la v6.7.1 byte a byte.

### Crear la siguiente versión

1. Cree `docs/vX_Y/fuentes/` con el script, el CSS y el JS nuevos. Use la v6.7 como modelo.
2. Agregue el código como una sección nueva al final del bloque principal.
3. Para cambiar una función existente, envuélvala dentro del bloque; hacerlo desde `window` no tiene efecto.
4. Mantenga las claves `tp4_*` y los `id` de los controles, para no perder datos guardados ni eventos.
5. Mantenga visible «Prop. Jorge Requena R.».
6. Cambie el número de versión en el script.

## 3. Pruebas

Las pruebas abren la página en Chrome sin interfaz y sirven las librerías desde copias locales. Los servicios externos se simulan: **una prueba aprobada no garantiza que un servicio real responda**.

### Preparar las librerías

```bash
mkdir -p /tmp/sri && cd /tmp/sri
for p in leaflet@1.9.4 jszip@3.10.1 shpjs@4.0.4 proj4@2.11.0 @turf/turf@7.1.0 chart.js@4.4.1 geotiff@2.1.3; do npm pack --silent "$p"; done
for t in *.tgz; do d="${t%.tgz}"; mkdir -p "$d" && tar xzf "$t" -C "$d"; done
# Copie además cualquier PNG de 256 × 256 como /tmp/sri/tile.png
```

`harness.js` espera Playwright en `/opt/node22/lib/node_modules/playwright` y Chrome en `/usr/bin/google-chrome`. Ajuste esas rutas a su equipo. `e2e62` necesita también la librería de Earth Engine; su ruta está al inicio del archivo.

### Ejecutar

```bash
cd docs/v6_7/pruebas
node unit.mjs                                              # script del clima
node gen_datos.mjs /tmp/sim/datos/clima                    # datos simulados
node e2e67.js  ../../../index.html /tmp/sim /tmp/salida67  # panel Clima
node e2e671.js ../../../index.html /tmp/sim /tmp/salida671 # pronóstico por predio
node e2e64_v67.js ../../../index.html /tmp/salida64        # regresión v6.4
node crawl67.js ../../../index.html /tmp/crawl.json        # recorre los controles
```

`e2e67` y `e2e671` necesitan los datos simulados. Con `datos/clima` del repositorio fallan, porque falta Meteoblue.

### Resultados de la v6.7.2

El 28-12-2026: capas de OpenStreetMap 16/16 (`docs/v6_7_2/pruebas/e2e672.js`, servidores simulados) y regresión v6.4 72/72. Las demás no se repitieron.

### Resultados de la v6.7.1

| Prueba | Resultado | Ejecutada |
|---|---|---|
| Script del clima | 20/20 | 22-12-2026 |
| Panel Clima | 37/37 | 22-12-2026 |
| Pronóstico por predio | 16/16 | 22-12-2026 |
| Regresión v6.4 | 72/72 | 21-12-2026 |
| Regresión v6.2 | 98/98 | 21-12-2026 |
| Regresión v6.5 | 32/33. La restante exigía un tamaño de archivo que ya no aplica | 21-12-2026 |
| Recorrido de controles | 1.119 sin errores | 21-12-2026 |
| Capas forestales (v6.6) | 28/28, sobre la v6.6. No se repitió en v6.7 | 18-12-2026 |

## 4. Publicar

GitHub Pages publica la rama `main`. Todo cambio en `main` queda en línea en pocos minutos.

1. Respalde la versión vigente: copie `index.html` a `versiones/vX_Y.html` y cree la rama `respaldo-vX.Y`.
2. Reemplace `index.html` por la versión nueva.
3. Guarde fuentes y pruebas en `docs/vX_Y/`.
4. Actualice `CHANGELOG.md`, `README.md`, `versiones/README.md` y los documentos que correspondan.
5. Traiga los cambios antes de subir, porque la tarea del clima también escribe en `main`: `git pull --rebase`.
6. Suba el cambio y espere que «pages build and deployment» termine bien en Actions.
7. Abra el sitio, confirme el número de versión y pruebe la función nueva.

## 5. Volver atrás

```bash
git pull --rebase
cp versiones/v6_7_1.html index.html
git add index.html && git commit -m "Volver a v6.7" && git push
```

Cada archivo de `versiones/` también se abre directamente en línea.

## 6. Tarea del clima

| Fuente | Horario (UTC) | Requisito |
|---|---|---|
| Open-Meteo | Cada 3 horas, minuto 7 | Ninguno |
| Meteoblue | 10:23 cada día | Secreto `METEOBLUE_API_KEY` |

GitHub puede atrasar u omitir ejecuciones programadas. Si los datos tienen más de 4 horas, el panel consulta Open-Meteo directamente.

- **Ejecutar a mano:** Actions → Clima en vivo → Run workflow.
- **Ver errores:** `datos/clima/estado.json` o el registro en Actions.
- **Activar Meteoblue:** siga la [guía](v6_7/PASOS_clima.md).
- **Variables opcionales:** `MB_CUPO_ANUAL` (2500) y `MB_RITMO` (`cupo` o `todas`).

## 7. Reglas del repositorio

- Es público: no suba claves, coberturas de predios, contratos ni datos personales.
- Las claves van en los secretos de GitHub o del servicio que las usa.
- No edite `datos/clima/` a mano; la tarea lo sobrescribe.
- No borre `versiones/` ni las ramas `respaldo-*`: son la forma de volver atrás.
- Declare en el historial lo que no se pudo verificar.

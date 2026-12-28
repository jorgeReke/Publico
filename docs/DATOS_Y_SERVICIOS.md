# Datos y servicios

Fuentes que usa la v6.7.2, formatos, almacenamiento, privacidad y condiciones de uso.

## 1. Fuentes de datos

| Dato | Fuente | Resolución o cobertura | Cuenta |
|---|---|---|---|
| Mapas base | Esri (satélite, topográfico, calles, gris) y Esri Wayback | Variable | No |
| Sentinel-2 L2A y Landsat 8/9 | Earth Search (Element 84), con respaldo en Microsoft Planetary Computer | 10 m y 30 m | No |
| Radar Sentinel-1 RTC | Planetary Computer | 10 m | No |
| Maxar Open Data | Catálogo público en AWS | 0,3 a 0,6 m, solo desastres | No |
| Cobertura de suelo | Google Dynamic World V1, vía Earth Engine | 10 m, desde 27-06-2015 | Google + proyecto |
| Pérdida de bosque | Hansen/UMD Global Forest Change v1.13 | 30 m, 2001–2025 | No |
| Altura de dosel | Meta y WRI, vía Earth Engine | 1 m | Google + proyecto |
| Relieve | Terrain Tiles en AWS Open Data | Cerca de 30 m en Chile | No |
| Industria forestal | INFOR, Mapa de la Industria Forestal 2025 | 1.207 registros, incluidos en `index.html` | No |
| Rutas | OSRM, servidor público de demostración | Red de OpenStreetMap | No |
| Búsqueda de capas | ArcGIS Online, datos.gob.cl, Overpass (OpenStreetMap), Natural Earth | Según cada capa. Overpass es gratuito y puede saturarse: se consulta la zona visible, con `overpass.private.coffee` de respaldo; `landuse=forest` no separa plantaciones de bosque nativo | No |
| Búsqueda de lugares | Nominatim (OpenStreetMap) | Chile | No |
| Clima | Open-Meteo; Meteoblue mLM opcional | 7 días | Meteoblue: clave |

Un registro INFOR es una actividad: una misma empresa puede aparecer varias veces, por ejemplo como aserradero y como productora de astillas.

IDE Chile, IDE Minagri, CONAF, SAG, CIREN, MMA, FAO, Copernicus, Global Forest Watch, Planet y otros se ofrecen **solo como enlaces**.

## 2. Formatos

| Uso | Formatos |
|---|---|
| Cobertura de predios | `.zip` con shapefile; `.shp` + `.dbf` + `.prj` + `.cpg`; `.kml`; `.kmz` |
| Dibujos | GeoJSON |
| Área para Dynamic World | GeoJSON de hasta 10 MB y 100.000 vértices |
| Mosaicos propios | GeoTIFF o COG; PNG o JPG con `.pgw`, `.jgw` o `.wld`; XYZ o WMTS; WMS |
| Servicios por URL | WMS, ArcGIS MapServer y FeatureServer |
| Operaciones | CSV de hasta 5 MB |
| Salidas vectoriales | GeoJSON, KML y CSV con centroide y UTM |
| Salidas de imagen | GeoTIFF, PNG con archivo de mundo |
| Proyecto | `.terravista.json` de hasta 50 MB |

GeoJSON y KML salen siempre en WGS84 (EPSG:4326). Se aceptan coberturas en WGS84, SIRGAS-Chile, SIRGAS 2000 y PSAD56, en UTM 18S o 19S, y geográficas.

## 3. Plantillas CSV de Operaciones

Separador `;` o `,`. Se acepta coma decimal. La plantilla se descarga desde la propia aplicación. Las filas con errores se informan y no se cargan.

| Plantilla | Columnas obligatorias | Columnas opcionales |
|---|---|---|
| Demanda | `planta`, `lat`, `lon`, `demanda_ton_mes` | `tipo`, `especie` |
| Plan | `mes` (AAAA-MM), `volumen_ton` | `predio_id`, `faena` |
| Stock | `lugar`, `stock_ton` | `lat`, `lon`, `producto`, `fecha` (AAAA-MM-DD) |
| Contratos | `contrato`, `volumen_ton` | `cliente`, `planta`, `precio_ton`, `inicio`, `fin` (AAAA-MM-DD) |

Las coordenadas van en grados WGS84 y deben estar en Chile.

## 4. Datos del clima

`datos/clima/<fuente>/<ciudad>.json` usa el mismo formato para ambas fuentes:

| Campo | Contenido |
|---|---|
| `formato`, `fuente`, `modelo` | Versión del formato y origen |
| `ciudad`, `nombre`, `region`, `lat`, `lon` | Ubicación |
| `generado`, `zona`, `utc_offset_s` | Hora de descarga y zona horaria |
| `actual` | Temperatura, sensación, humedad, precipitación, código WMO, viento, ráfaga y si es de día |
| `horas` | Series horarias: hora, temperatura, probabilidad, precipitación y código |
| `dias` | Siete días: máxima, mínima, lluvia, probabilidad, código, salida y puesta del sol, UV |

Temperaturas en °C, viento en km/h y lluvia en mm.

## 5. Qué se guarda en el navegador

| Lugar | Contenido |
|---|---|
| `localStorage`, claves `tp4_*` | Preferencias, dibujos, historial de búsquedas, datos CSV y parámetros de Operaciones, escenarios, usuarios de demostración, coeficientes de biomasa y caché |
| `tp4_dw_cfg` | ID de proyecto y Client ID de Earth Engine. No son secretos |
| `tp4_ai_url` | Dirección del Motor IA |
| `tp4_stac_*` y `tp4_dwc_*` | Caché de búsquedas (6 horas) y de Dynamic World (7 días) |
| IndexedDB `terravista` | Almacén `prj` (proyectos, 10 versiones) y `aoi` (áreas guardadas) |

El prefijo `tp4_` viene de la versión 4 y se mantiene para no perder datos guardados. La aplicación no guarda contraseñas ni tokens. En un equipo compartido, cualquiera que use ese navegador puede ver lo guardado.

## Qué sale del navegador

| Acción | A quién | Qué se envía |
|---|---|---|
| Ver el mapa | Esri | Zona visible y dirección IP |
| Buscar imágenes | Earth Search, Planetary Computer | Recuadro del área, fechas y filtros |
| Buscar capas o lugares | ArcGIS Online, datos.gob.cl, Overpass, Nominatim | Texto buscado y recuadro |
| Dictar por voz | Servicio de voz del navegador | Audio. En Chrome normalmente lo procesa Google |
| Ruta por camino | OSRM | Coordenadas de origen y destinos |
| Pronóstico de un predio | Open-Meteo | Coordenadas del centro del predio |
| Usar Dynamic World o altura de dosel | Google Earth Engine | **Geometría del área o de los predios analizados** |
| Preguntar al Motor IA | Servicio configurado por el usuario | Pregunta e indicadores agregados, sin geometrías ni nombres de predios |

El archivo de la cobertura y sus atributos no se envían. Si la ubicación de un predio es confidencial, no use la ruta por camino, el pronóstico del predio, Dynamic World ni la altura de dosel.

## Licencias y condiciones de uso

Resumen consultado el 22-12-2026. No es asesoría legal; valen las condiciones de cada proveedor.

| Servicio | Condición relevante |
|---|---|
| [Open-Meteo](https://open-meteo.com/en/terms) | API gratuita **solo para uso no comercial**, menos de 10.000 consultas al día. Datos CC BY 4.0. Uso comercial con plan pagado |
| [Earth Engine](https://earthengine.google.com/noncommercial) | Gratis solo para uso no comercial calificado. Trabajar para una entidad comercial requiere licencia comercial |
| [Meteoblue](https://content.meteoblue.com/en/about-us/legal/commercial-non-commercial-use) | Distingue uso comercial y no comercial. Confirmar antes de activar la clave |
| [OSRM](https://map.project-osrm.org/about.html) | Máximo una consulta por segundo, sin uso intensivo, con atribución |
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) | Máximo una consulta por segundo, sin autocompletado, con atribución |
| OpenStreetMap | Datos ODbL, con atribución |
| Esri World Imagery | Solo visualización. No se descarga ni se incluye en exportaciones |
| Sentinel (Copernicus) y Landsat (USGS) | Datos abiertos |
| Dynamic World, Hansen/UMD, Meta/WRI | CC BY 4.0, con atribución |
| Maxar Open Data | CC BY-NC 4.0, **no comercial** |
| INFOR | Citar «INFOR, Mapa de la Industria Forestal 2025» |

### Librerías

| Librería | Versión | Licencia |
|---|---|---|
| Leaflet | 1.9.4 | BSD-2-Clause |
| JSZip | 3.10.1 | MIT o GPL-3.0 |
| shpjs | 4.0.4 | MIT |
| proj4js | 2.11.0 | MIT |
| Turf.js | 7.1.0 | MIT |
| Chart.js | 4.4.1 | MIT |
| geotiff.js | 2.1.3 | MIT |
| MapLibre GL JS | 5.24.1 | BSD-3-Clause |
| Earth Engine API | 1.7.56 | Apache-2.0 |

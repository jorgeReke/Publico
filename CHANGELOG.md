# CHANGELOG — GIS Gestión BIOMASA

Prop. Jorge Requena R.

## v4.4 — 2026-12-12 · Imágenes satelitales y análisis de biomasa

### Agregado
- Pestaña **Imágenes satelitales** con cinco secciones: área de interés, búsqueda, visualización, análisis y descargas.
- **Área de interés (AOI)**: vista actual del mapa, polígono dibujado en la pestaña Dibujo o predio(s) seleccionado(s) (unión de geometrías). Muestra superficie (ha), perímetro, bounding box y CRS (AOI en EPSG:4326, análisis en EPSG:3857, escenas en su UTM nativa).
- **Búsqueda STAC** en Earth Search (`sentinel-2-l2a`, `landsat-c2-l2`) con respaldo automático en Microsoft Planetary Computer. Filtros: fecha inicio y fin, % máximo de nubes, satélite, resolución, cobertura mínima del AOI y máximo de escenas (50 por defecto).
- **Tarjetas de escenas** con miniatura (carga diferida), fecha, satélite, % nubes, resolución, CRS, cobertura del AOI, tamaño estimado y botones Ver, Huella, Descargar y Metadatos.
- **Lectura de bandas COG** con geotiff.js (se carga solo al ver la primera escena), recortadas al AOI y remuestreadas a una grilla común; máscara de nubes con SCL (Sentinel-2) o QA_PIXEL (Landsat).
- **Modos de visualización**: color verdadero, falso color infrarrojo, NDVI, NDMI, NBR, SAVI, EVI, GCI, MSAVI, clasificación temática, indicador integrado de biomasa, estrés hídrico y cambio Δ. Transparencia, leyenda en el panel y en el mapa.
- **Comparador antes/después**: swipe vertical (cortina arrastrable) y split map (dos mapas sincronizados).
- **Análisis**: media, mediana, mínimo, máximo, P10, P90, desviación estándar y coeficiente de variación de los 7 índices y del IBI; histograma interactivo (clic en una barra resalta esos píxeles en el mapa).
- **Indicador integrado de biomasa (IBI)**: 40 % EVI + 30 % NDVI + 20 % GCI + 10 % NDMI, con 5 categorías, tendencia y variación (*estimación heurística*).
- **Estrés hídrico** con NDMI, NDVI y EVI en 4 categorías (*estimación heurística*).
- **Cobertura**: % vegetal, % suelo desnudo, % agua y % sin dato.
- **Detección de cambios**: ΔNDVI, ΔEVI, ΔGCI, ΔMSAVI, ΔNDMI, ΔSAVI y ΔNBR con % de pérdida y ganancia.
- **Áreas cosechadas** a partir de ΔNDVI, ΔEVI y ΔNBR: polígonos, superficie y ventana de fecha estimada, exportables a GeoJSON y KML (*estimación heurística*).
- **Serie temporal** (hasta 24 fechas, la menos nublada de cada intervalo) con NDVI, EVI, NDMI e IBI, tendencia por año y variación.
- **Descargas**: escena original COG y bandas individuales (enlaces; firmados para Planetary Computer), metadatos JSON, recorte AOI GeoTIFF (Float32, CRS nativo, 6 bandas + índice), PNG + PGW + PRJ (zip), estadísticas CSV y resultados JSON.
- **Voz**: botón Dictar en la pestaña y detección automática en el buscador superior (por ejemplo, «imágenes Sentinel de los últimos 3 meses con menos de 20 % de nubes, NDVI»). Reutiliza el intérprete de la v4.3 (región y lugar).
- **Identificar** muestra los valores de índices, IBI, estrés y clase del píxel cuando hay una escena visible.
- Nota de licencia de Esri World Imagery (solo visualización) y enlaces a Copernicus Data Space, Sentinel Hub, Planet y USGS EarthExplorer.
- Respaldo sin conexión: escenas sintéticas rotuladas «EJEMPLO - DATOS NO OBTENIDOS DEL SERVICIO».
- Versiones anteriores respaldadas en `versiones/` y en la rama `respaldo-v4.3`.

### Rendimiento y seguridad
- Tiempo máximo de 10 s por consulta STAC con AbortController; caché local de búsquedas (6 h, máx. 12 entradas); caché LRU de 5 escenas en memoria; grilla de análisis limitada a ~400.000 píxeles (series temporales: 40.000).
- Validación de respuestas STAC (FeatureCollection, ids, geometrías y rangos de coordenadas), de CRS (solo EPSG:4326, 3857 y UTM WGS84), de URL (solo https para bandas y miniaturas) y de fechas. Todo texto externo se escapa.

### Corregido
- El fondo de los avisos tipo nota (`.note`) quedaba con un color CSS no válido desde la v4.3.
- Los avisos emergentes ya no bloquean clics en el mapa y se muestran como máximo 4 a la vez.
- El nombre de la capa en el encabezado ya no desplaza el título en pantallas de menos de 1.500 px.

## v4.3 — 2026-12-11 · Búsqueda de capas por voz
- Pestaña Capas: voz (Web Speech API), intérprete de consultas, búsqueda en ArcGIS Online, datos.gob.cl, OpenStreetMap, Natural Earth e INFOR; fichas, filtros, visualización y descargas; tema claro/oscuro; historial; botón Limpiar búsqueda.

## v4.2 — 2026-12-11 · Identificar y dibujo
- Botón Identificar, pestaña Dibujo (puntos, líneas, polígonos, buffer, exportar/importar), «Prop. Jorge Requena R.» bajo el título.

## v4.1 — 2026-12-09 · Capa Industria Forestal (INFOR 2025)

## v4.0 — 2026-12-09 · Barra de herramientas, mapas base Esri, medición de área, etiquetas, impresión

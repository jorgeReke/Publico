# Informe final — GIS Gestión BIOMASA v4.4

Prop. Jorge Requena R. · 12 de diciembre de 2026

La v4.4 agrega la pestaña **Imágenes satelitales** al tablero, que sigue siendo un único archivo HTML (`index.html`). Antes de publicar se ejecutaron validaciones funcionales, de regresión, de seguridad y de rendimiento. Los resultados están al final de este informe.

La v4.3 quedó respaldada en `versiones/v4_3.html` y en la rama `respaldo-v4.3`. La v4.2 está en `versiones/v4_2.html`.

## 1. Estado de cada punto del pedido

| # | Punto | Estado | Detalle |
|---|---|---|---|
| — | Mantener funciones, «Prop. Jorge Requena R.», HTML único | Implementado | Las 10 pruebas de regresión de las versiones anteriores pasan sin cambios. |
| — | Compatibilidad con Leaflet Draw | No aplica | El tablero nunca usó el plugin Leaflet Draw. Usa su propio módulo de dibujo (v4.2), que sigue funcionando y sirve como AOI. |
| 1 | AOI: vista, polígono dibujado, predio seleccionado; superficie, perímetro, bbox, CRS | Implementado | Varios predios se unen en una geometría. |
| 2 | Búsqueda en Earth Search (S2 L2A, Landsat C2 L2) con respaldo en Planetary Computer | Implementado | El respaldo se usa si Earth Search falla o no devuelve escenas. |
| 2 | Filtros de fecha, nubes, satélite, resolución y cobertura mínima | Implementado | La cobertura se calcula intersectando la huella con el AOI. |
| 2 | Búsqueda por voz con el intérprete existente | Implementado | Entiende satélite, % de nubes, «últimos N días/semanas/meses/años», mes y año, «entre marzo y mayo de 2023», año, índice, región o lugar y predio seleccionado. |
| 3 | Tarjetas con miniatura, fecha, satélite, nubes, resolución, CRS, cobertura y tamaño; botones Ver, Huella, Descargar, Metadatos | Implementado | El tamaño es un **estimado** cuando el catálogo no informa `file:size`. |
| 4 | Visualización con geotiff.js | Implementado | Lectura de COG por rangos HTTP, con carga diferida. |
| 4 | georaster y georaster-layer-for-leaflet | Parcial | No se usan. Los índices combinan 6 archivos COG distintos (uno por banda, con resoluciones de 10 y 20 m) y requieren una grilla común. georaster-layer-for-leaflet dibuja un solo ráster y no permite álgebra entre archivos. Se usa geotiff.js, la misma librería que georaster usa internamente, con un renderizador propio que reproyecta a Web Mercator. |
| 4 | Modos: color verdadero, falso color IR, NDVI, NDMI, NBR, SAVI, EVI, GCI, MSAVI | Implementado | También clasificación, IBI, estrés hídrico y cambio Δ. |
| 4 | Transparencia, comparador antes/después, swipe vertical, split map | Implementado | |
| 5 | Descarga de escena original COG y banda individual | Implementado | Son enlaces a los archivos completos del proveedor. En Planetary Computer se firman con token temporal. |
| 5 | Metadatos JSON | Implementado | |
| 5 | Recorte AOI GeoTIFF | Implementado | Float32, 6 bandas + índice, en el CRS UTM nativo, validado con GDAL/rasterio. Está remuestreado a la resolución de análisis (10 m o más si el AOI es grande). No es una copia bit a bit de la escena original. |
| 5 | PNG + PGW | Implementado | Zip con .png, .pgw y .prj (EPSG:3857). |
| 5 | Exportación CSV/JSON | Implementado | |
| 6 | Índices NDVI, EVI, GCI, MSAVI, NDMI, SAVI, NBR y estadísticas (media, mediana, mín., máx., P10, P90, DE, CV) | Implementado | Fórmulas verificadas contra Python. |
| 6 | Histogramas interactivos | Implementado | Al hacer clic en una barra se resaltan esos píxeles en el mapa. |
| 6 | Clasificación temática automática | Implementado (heurístico) | Agua, suelo desnudo/urbano y vegetación escasa, moderada o densa, por umbrales de NDVI y NDWI. |
| 6 | Detección de cambios Δ de los 7 índices | Implementado | |
| 6 | Series temporales | Implementado | Hasta 24 fechas en una grilla reducida, para que sea rápida. |
| 7 | Indicador integrado de biomasa (40/30/20/10), 5 categorías, tendencia y variación | Implementado (heurístico) | Normalización 0–1 con rangos fijos. **No está calibrado con biomasa medida en terreno.** |
| 8 | Estrés hídrico (NDMI + NDVI + EVI), 4 categorías | Implementado (heurístico) | Solo en vegetación (NDVI ≥ 0,3). |
| 9 | Áreas cosechadas (ΔNDVI, ΔEVI, ΔNBR): polígonos, superficie, fecha estimada | Implementado (heurístico) | La superficie se cuenta por píxeles. El contorno es aproximado (casco cóncavo). La fecha es la ventana entre las dos escenas. Para afinarla, compare escenas más cercanas en el tiempo. |
| 10 | Cobertura vegetal, suelo desnudo y agua (%) | Implementado (heurístico) | |
| 11 | Esri World Imagery solo visualización | Implementado | No se descarga ni se incluye en ninguna exportación. Se ofrece Sentinel-2/Landsat como alternativa. |
| 12 | Enlaces a Copernicus Data Space, Sentinel Hub, Planet y USGS EarthExplorer | Implementado | Solo enlaces. |
| 13 | Escena de ejemplo si los catálogos fallan | Implementado | Rotulada «EJEMPLO - DATOS NO OBTENIDOS DEL SERVICIO» en tarjeta, metadatos, estadísticas, serie y nombres de archivo. |
| 14 | Timeout 10 s, AbortController, caché local, lazy loading, máx. 50 escenas | Implementado | La lectura de bandas COG tiene un tope de 60 s, porque son decenas de peticiones por rango. |
| 15 | Sanitización HTML, validación de URL, GeoJSON y CRS, manejo de CORS y de errores STAC | Implementado | Ver la sección 3. |
| 16 | Pruebas | Implementado | Ver la sección 3. |
| 17 | index.html, CHANGELOG, informe | Implementado | Este archivo y `CHANGELOG.md`. |

## 2. Qué no es factible solo en el navegador o depende de terceros

- **Lectura real de bandas Landsat desde Earth Search.** Los archivos de Landsat en AWS son de tipo «el solicitante paga» y no se pueden leer desde una página web. Para Landsat conviene elegir Planetary Computer en el catálogo. La búsqueda y las miniaturas sí funcionan.
- **CORS de los servidores de imágenes.** La lectura funciona solo si el servidor de archivos permite CORS. El bucket `sentinel-cogs` de AWS y el almacenamiento de Planetary Computer lo permiten habitualmente, pero no se pudo verificar desde el entorno de prueba, que no tiene internet. Si un servidor lo bloquea, la tarjeta lo informa y se puede descargar la escena.
- **Escenas completas a resolución nativa.** Una escena Sentinel-2 pesa unos 0,5–1 GB. El navegador lee solo el recorte del AOI y, si el AOI es grande, usa las vistas reducidas del COG. Ese límite es de ~400.000 píxeles, es decir, 10 m hasta unas 4.000 ha y resolución más gruesa en áreas mayores.
- **Corrección atmosférica, BRDF o armonización Sentinel/Landsat.** Se usan los productos L2A y L2 tal como vienen (reflectancia de superficie), con la escala y el desfase de cada catálogo.
- **Calibración del IBI, del estrés hídrico y de las áreas cosechadas.** Necesita datos de terreno (inventarios, parcelas, registros de cosecha), que no existen en el navegador. Por eso se rotulan como estimaciones heurísticas.
- **Proveedores comerciales** (Sentinel Hub, Planet) requieren cuenta y clave. Por eso, como se pidió, quedan solo como enlaces.
- **Voz**: requiere Chrome o Edge y permiso de micrófono. No funciona en la vista previa de Claude, pero sí en GitHub Pages o con el archivo abierto en el equipo.

## 3. Validaciones y auditoría

**Entorno de prueba.** Chromium sin interfaz, con Playwright. El entorno no tiene internet, así que los catálogos se simularon con respuestas STAC realistas. Las imágenes fueron **GeoTIFF COG reales** generados con GDAL (UTM 18S, teselas de 256 px, vistas reducidas, Sentinel-2 L2A con escala 0,0001 y desfase −0,1, máscara SCL con una nube) y se sirvieron por peticiones HTTP de rango, igual que un servidor real.

### Funcional (todo correcto)
- AOI por vista (4.587,7 ha), por polígono dibujado (518,7 ha) y por 10 predios seleccionados (4.330,6 ha).
- Búsqueda en Earth Search: 2 escenas. Con Earth Search caído, el respaldo en Planetary Computer encuentra las 2 escenas y firma el token. Sin conexión aparecen 2 escenas EJEMPLO.
- Ver escena: lee 7 COG (19 peticiones de rango), con 100 % de píxeles válidos. Se probaron los 13 modos de visualización, la transparencia, el swipe (con arrastre de la cortina), el split map y Δ.
- Estadísticas, IBI, estrés, cobertura, histograma con resaltado e Identificar con los valores del píxel.
- Cambios y cosecha. El rodal cortado que se simuló en la parte visible del AOI medía unas **432 ha**. El sistema detectó **1 área de 430,9 ha**.
- Serie temporal con tendencia y variación.
- Descargas: GeoTIFF (EPSG:32718, 7 bandas Float32, nombres de banda) leído con rasterio. Los valores coinciden con el original: rojo 0,0303 y NDVI idéntico al recalculado. También se probaron el zip PNG/PGW/PRJ, CSV, JSON y metadatos.
- Voz simulada y texto en el buscador superior llevan a la pestaña satelital con los filtros interpretados. Una consulta no satelital («humedales…») sigue yendo a la pestaña Capas.
- Errores controlados: fechas invertidas, sin predios seleccionados y sin polígono dibujado.

### Exactitud de fórmulas
- Se hicieron 1.400 comparaciones de los 7 índices (JavaScript frente a Python) sobre reflectancias aleatorias, con un **error máximo de 0**.
- IBI de un caso de bosque: 0,7775, igual al cálculo manual. Las 6 combinaciones de estrés hídrico dan la categoría esperada.

### Regresión (todo correcto)
Se repitieron las 10 suites de las versiones anteriores, sin errores:
- Carga del KML de prueba (11.599 polígonos): 20 de 20 pasos.
- Selección por rectángulo.
- Distancia media.
- Origen A y varios destinos.
- Herramientas v4.
- Industria Forestal.
- Identificar y dibujo.
- Búsqueda de capas por voz.
- Voz simulada.
- Limpiar búsqueda.

### Seguridad (todo correcto)
Se probaron respuestas STAC maliciosas o rotas:
- **Inyección HTML** en id, plataforma, títulos y propiedades: no se ejecutó nada y no apareció ningún diálogo.
- **Enlaces `javascript:`, `data:`, `http:` y `s3:`**: se descartan. En la descarga solo quedan los enlaces https.
- **Geometrías inválidas y CRS inválido**: se rechazan.
- **Respuesta que no es FeatureCollection, JSON roto o HTTP 500**: el estado de la fuente muestra el error y aparecen escenas EJEMPLO rotuladas.
- **Catálogo lento**: se corta a los **10,07 s**.

Otros puntos revisados:
- El código no usa `eval`, `new Function` ni `document.write`.
- No hay IDs duplicados en la página. Esta revisión detectó y corrigió un choque de nombres entre el selector de resolución y la lista de resultados.

**Recomendación pendiente:** agregar *Subresource Integrity* (hash) a las librerías CDN. No se activó porque no se pudo verificar el hash contra el CDN real sin internet, y un hash erróneo bloquearía toda la aplicación.

### Rendimiento
- Carga de la página: 0,16 s. geotiff.js no se descarga hasta ver la primera escena.
- KML de 11.599 polígonos: 2,0 s, igual que en la v4.3.
- AOI y grilla de 702 × 570 px: 0,11 s.
- Lectura de 7 COG y dibujo: 1,07 s (servidor local; en internet depende de la red).
- Cambio de modo: 50–100 ms. Estadísticas completas: 0,5 s. Detección de cosecha (incluye leer la segunda escena): 0,76 s.
- Memoria después de liberar: el KML ocupa ~487 MB, igual que en la v4.3. Cada escena suma ~20–40 MB, con un máximo de 5 en caché.
- Observación anterior a esta versión: el consumo de memoria del KML grande podría reducirse en una versión futura.

## 4. Cómo usarlo

1. Abra la pestaña **Imágenes satelitales**, elija el AOI y presione **Definir AOI**.
2. Ajuste fechas y nubes, y presione **Buscar escenas**. También puede presionar **Dictar** o escribir en el buscador superior, por ejemplo «imágenes Sentinel de los últimos 3 meses con menos de 20 % de nubes, NDVI».
3. Presione **Ver** en una escena y cambie el **Modo**.
4. Para comparar, elija «Antes» y «Después» y use swipe, split o «Cambio Δ». Luego use **Detectar áreas cosechadas**.
5. Presione **Calcular estadísticas** para ver índices, IBI, estrés y cobertura.
6. Exporte desde **Descargas**.

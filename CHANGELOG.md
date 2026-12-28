# CHANGELOG — TerraVista · Inteligencia Territorial (antes GIS Gestión BIOMASA)

Prop. Jorge Requena R.

## v6.7.2 PLUS — 2026-12-28 · Capas de OpenStreetMap

- Corregido: «Ver en mapa» en las capas de OpenStreetMap fallaba con «sin conexión o bloqueado (CORS)». Con el mapa alejado se pedía todo Chile a un servidor gratuito que se satura.
- Ahora se consulta solo la zona visible (hasta 8 grados²), con un segundo servidor de respaldo. Con el mapa movido, volver a pulsar consulta la zona nueva.
- Los mensajes distinguen servidor saturado, falta de internet y mapa demasiado alejado. Una respuesta incompleta ya no se informa como «sin elementos».
- Límites: ambos servidores son públicos y pueden fallar; la capa no separa plantaciones de bosque nativo.
- Validación: 16/16 pruebas nuevas y 72/72 de regresión, con servidores simulados. v6.7.1 respaldada en versiones/v6_7_1.html.

## Documentación — 2026-12-22 (sin cambios en la aplicación)

- README reescrito para la v6.7.1 (seguía en la v6.3.1) y seis documentos nuevos en `docs/`: esquema del proyecto, manual de usuario, arquitectura, metodología, datos y servicios, desarrollo y publicación.
- Índice completo de `versiones/` con las 28 copias.
- Comprobado: los scripts de `docs/` reproducen byte a byte la v6.4.1, la v6.5, la v6.6 y la v6.7.1.

## v6.7.1 PLUS — 2026-12-21 · Pronóstico del clima de un predio

- Al pinchar un predio, su ficha trae el botón **«🌤 Pronóstico del clima aquí»**. Con el módulo Clima abierto, pinchar un predio carga su pronóstico de inmediato. Antes, el panel solo mostraba las 10 ciudades y pinchar un predio no hacía nada en Clima.
- Se consulta Open-Meteo en el centroide del predio (mismas variables, 7 días). El encabezado muestra el nombre del predio, sus coordenadas y la ciudad más cercana; el predio aparece en el selector (📍) y en el mapa.
- Meteoblue solo cubre las 10 ciudades (cupo del plan gratis): con Meteoblue o Comparar elegido, el predio muestra Open-Meteo con aviso, sin cambiar el modelo elegido.
- Validación: 16/16 pruebas nuevas (docs/v6_7/pruebas/e2e671.js, incluido clic real sobre el polígono), 37/37 Clima, 72/72, 98/98, 32/33 (criterio de tamaño de v6.5) y 1.119 controles sin error. v6.7 respaldada en versiones/v6_7.html.

## v6.7 PLUS — 2026-12-21 · Clima en vivo

Módulo nuevo (sección 25 del código); no se modificó ninguna función existente.

### Nuevo (riel › Clima)
- **Clima en vivo** de 10 ciudades de Chile (Arica, Antofagasta, La Serena, Valparaíso, Santiago, Concepción, Temuco, Valdivia, Puerto Montt y Punta Arenas), Santiago por defecto, selector de ciudad y ciudades en el mapa (clic = elegir).
- Selector **Modelo**: Open-Meteo (por defecto, gratis), **Meteoblue IA** (Learning MultiModel, mLM) y **Comparar** (máxima y mínima diarias lado a lado; marca diferencias de 2 °C o más).
- Encabezado con ciudad, región, temperatura, condición y fuente, con cielo de fondo según clima y día/noche; fichas (sensación térmica, humedad, viento, ráfagas, UV, lluvia); «Próximas 24 horas» (temperatura y probabilidad de lluvia en paneles apilados, con tabla); «Pronóstico de 7 días» con barra mínima–máxima en escala común; salida y puesta del sol; línea de estado con hora y fuente.
- Pictocodes de Meteoblue convertidos a códigos de clima WMO (los de Open-Meteo), con los mismos íconos y textos.

### Actualización automática
- `clima/actualizar_clima.mjs` + `.github/workflows/clima.yml`: Open-Meteo cada 3 horas (una consulta para las 10 ciudades); Meteoblue una vez al día, repartiendo el cupo del plan gratis (`MB_CUPO_ANUAL`, `MB_RITMO`). La clave va como secreto `METEOBLUE_API_KEY`, nunca en el código.
- Si una API falla (límite de uso, clave, red), se mantienen los últimos datos buenos y el panel lo avisa. Detalle en docs/v6_7/PASOS_clima.md.

### Validación
- Script: 20/20 pruebas (límite 429, sin red, ciudad incompleta, sin clave, clave rechazada, cupo, ritmo, la clave nunca queda escrita).
- Panel: 37/37 pruebas en Chrome sin cabeza (docs/v6_7/pruebas/e2e67.js).
- Regresión: 72/72, 98/98, 32/33 (la única falla es el criterio de tamaño de v6.5: el archivo pesa 86 KB menos que v6.4.1 en vez de 100 KB) y 1.119 controles sin error.
- No verificado: respuesta real de Meteoblue (sin clave) y de Open-Meteo desde el entorno de pruebas (límite de la IP compartida); se probó con respuestas de la misma forma.
- Versión anterior en versiones/v6_6.html y rama respaldo-v6.6.

## v6.6 PLUS — 2026-12-18 · Capas forestales, mapa de calor y enlace para compartir

Todo se agrega como módulo nuevo (sección 24 del código); no se modificó ninguna función existente.

### Nuevo (Capas activas)
- **Pérdida de bosque 2001–2025** (Hansen/UMD, Global Forest Change v1.13, 30 m, CC BY 4.0). Sin cuenta. Color por año de pérdida, filtro «Desde/Hasta» aplicado en el navegador y **hectáreas perdidas por año dentro del área de interés**, leídas del GeoTIFF original por rangos (≈1,4 MB para ~16.000 ha), con gráfico y CSV.
- **Altura de dosel 1 m** (Meta y WRI, CC BY 4.0) vía la conexión a Earth Engine de Dynamic World: capa en el mapa y estadística del área (media, percentiles 50/90/95 y hectáreas por clase de altura), con CSV.
- **Mapa de calor por hexágonos**: predios cargados (centroides, conteo o suma de un campo numérico como superficie_ha), plantas INFOR 2025, capas buscadas o dibujos; lado de 1 a 20 km, leyenda por quintiles, exportación GeoJSON.
- **Compartir vista**: botón en la barra superior y en Capas activas. El enlace guarda ubicación, zoom, mapa base, módulo, pestaña y capas públicas (pérdida de bosque con sus años, INFOR, altura de dosel). Nunca incluye predios ni archivos del usuario. Los valores del enlace se validan al abrirlo.

### Validación
- Línea base v6.5 antes del cambio: 33/33, 72/72, 98/98 y 1.022 controles sin error.
- v6.6: las mismas suites 33/33, 72/72, 98/98 (solo cambia el número de versión esperado), 1.085 controles sin error y 28/28 pruebas nuevas (docs/v6_6/pruebas/e2e66.js). Ningún id ni función de v6.5 desaparece (inventario 553 → 582 id, 511 → 539 funciones).
- Hectáreas por año = cálculo independiente con rasterio sobre el mismo GeoTIFF (diferencia 0,00 %). Teselas y GeoTIFF de Hansen verificados desde jorgereke.github.io en el navegador del propietario (CORS y lecturas por rango OK; conteos idénticos a rasterio).
- Altura de dosel probada con Earth Engine simulado; falta probarla con una cuenta real.
- Versión anterior en versiones/v6_5.html y rama respaldo-v6.5.

## v6.5 PLUS — 2026-12-18 · Depuración de módulos redundantes

Sin quitar funciones: cada función repetida queda en un solo lugar. Los bloques se movieron con sus mismos controles, así que todo lo anterior sigue funcionando.

### Corrección — 2026-12-18 (misma versión v6.5)
- Imágenes › «Ver análisis» (NDVI y demás índices): con «Transparencia» en 95 % la capa quedaba con opacidad 0,05; la leyenda aparecía pero la capa no se veía. Ahora, al pedir una capa (Ver, mosaico RGB, Ver análisis o cambio de índice) con transparencia de 80 % o más, se vuelve a 0 % con aviso, y junto al control se lee «casi invisible». Una transparencia menor se respeta.
- Validación: pruebas T1 y T2 nuevas (33/33), 72/72, 98/98 y 1.022 controles sin errores; prueba con escena Sentinel-2C real del 08-11-2026 sobre un polígono. Versión anterior en versiones/v6_5_inicial.html.

### v6.4.1 PLUS — 2026-12-17 · Corrección de mapas sincronizados con Esri Wayback

### Corregido
- Comparar › Mapas sincronizados con una fecha Wayback: la capa se creaba con panel indefinido, el mapa derecho quedaba en blanco y cada movimiento del mapa registraba «Uncaught TypeError: Cannot read properties of undefined (reading 'appendChild')» en el Centro de actividad. Ahora la capa usa el panel de teselas normal.

### Validación
- Prueba nueva C6b (Wayback en el mapa derecho, sin errores): falla en v6.4 y pasa en v6.4.1. 72/72 casos, 98/98 de la batería anterior, 938 controles sin errores. Reproducción previa con escenas Sentinel-2 reales y cortina activa: 1 error en v6.4, 0 en v6.4.1.

## v6.4 PLUS — 2026-12-17 · Seis áreas, comparador, asistente GIS, proyectos y rendimiento

### Agregado
- Navegación por seis áreas (Explorar, Analizar, Comparar, Gestionar, Exportar, Configurar); panel lateral redimensionable (arrastre, flechas, doble clic) y ocultable (Alt+0).
- Capas activas: visibilidad, opacidad, orden de ráster, leyenda, tabla de atributos con filtro aplicable al mapa.
- Comparar: cortina con mapas base y Esri Wayback, mapas sincronizados y análisis multitemporal (NDVI, EVI, GCI, MSAVI, NDMI, NBR, Dynamic World).
- Asistente GIS con plan verificado (✓/✗) que ejecuta herramientas reales; usa el Motor IA solo como respaldo.
- Proyectos en IndexedDB con versiones, importación/exportación validada, áreas de interés y autoguardado.
- Exportar: validación geométrica, CSV con centroide y UTM, informe HTML con mapa, norte, escala, fuentes y limitaciones.
- Centro de actividad (Alt+A): tareas en curso, errores, cancelación, bloqueo de duplicados, historial CSV.
- Configurar: tema, calidad de dibujo, memoria, almacenamiento, cachés y atajos.

### Corregido
- Coberturas grandes: el mapa dibuja una copia simplificada a ~0,5 m (los cálculos usan la original). Con 11.599 polígonos: zoom ~30 % más rápido, −11 % de memoria.
- CSV protegido contra inyección de fórmulas; coordenadas del CSV de abastecimiento con 6 decimales (antes 4).
- Escenas de ejemplo con id por fecha (el asistente de cosecha fallaba sin red).
- Pestañas con ARIA y teclado.

### Validación
- 71/71 casos nuevos, 98/98 de la batería anterior, 938 controles sin errores. Detalle y pruebas NO VERIFICADAS en docs/v6_4/DOCUMENTACION_v6_4.md.

## v6.3.1 PLUS — 2026-12-14 · Logo «Valle» e «Inteligencia Territorial»

### Cambiado
- Logo «Valle» (tres curvas de nivel en V) en el encabezado, favicon (SVG y PNG) e ícono para iPhone/Android, incrustados en el archivo.
- «Terra» en negrita y «Vista» en verde señal; bajada «INTELIGENCIA TERRITORIAL» en ocre (antes «Gestión territorial y biomasa»). Colores de la paleta de marca.
- Se mantiene «Prop. Jorge Requena R.». Sin cambios de funciones ni de datos guardados.

### Validación
- 98/98 casos (R1 verifica logo, favicon y bajada).

## v6.3 PLUS — 2026-12-14 · Nuevo nombre: TerraVista

### Cambiado
- La aplicación pasa a llamarse **TerraVista · Gestión territorial y biomasa** (antes «GIS Gestión BIOMASA»): encabezado, título de la pestaña del navegador, reportes ejecutivo y de Dynamic World, exportaciones (JSON, GeoJSON, KML, LEAME de descargas) y contexto del Motor IA.
- Se mantiene «Prop. Jorge Requena R.». Las funciones no cambian y los datos guardados en el navegador (configuración, usuarios, escenarios, dibujos) se conservan: sus claves internas no cambiaron.

### Validación
- 98/98 casos (R1 ahora verifica el nombre TerraVista).

## v6.2.4 PLUS — 2026-12-14 · Botón de limpieza en cada módulo

### Nuevo
- Botón «🧹 Limpiar» en cada módulo (Operaciones, Motor IA, Usuarios) y en cada pestaña GIS (Filtros, Tabla, Distancias, Dibujo, Capas, Imágenes satelitales, Dynamic World). Deja esa parte lista para una nueva sesión. Pide confirmación con un segundo clic.
- Resumen: «Quitar cobertura y limpiar» quita los predios cargados y vuelve a «Comience cargando una cobertura».
- Ejecutivo: «Nueva sesión (limpiar todo)» limpia todos los módulos y pestañas.
- Se conserva siempre lo configurado: proyecto y Client ID de Earth Engine, dirección del servicio IA, usuarios y licencias, historial de auditoría, historial de búsquedas y escenarios guardados. Cada limpieza queda en la auditoría.

### Validación
- 98/98 casos (nuevos L1–L14). Incluye la v6.2.3 (área de Dynamic World se aplica sola).

## v6.2.3 PLUS — 2026-12-14 · Área de Dynamic World más clara

### Corregido
- En la pestaña Dynamic World, al elegir «Polígono dibujado» (u otra opción) el resumen seguía mostrando el área anterior (por ejemplo «Vista actual del mapa», 18.546,9 ha) hasta presionar «Definir área». Ahora el área se aplica sola al cambiar la opción o el polígono de la lista, y el resumen se actualiza al instante.
- Si la opción elegida no se puede aplicar (sin predios seleccionados, sin polígonos, área muy grande), aparece un aviso visible que dice qué falta y cuál área sigue en uso.
- Al volver a la pestaña, si la selección de predios o el polígono cambiaron, se avisa que el área en uso es distinta.
- El botón «Abrir en Imágenes» pasa a llamarse «Usar área en Imágenes ↗», con una explicación: envía la misma área a Imágenes satelitales; los análisis de Dynamic World se hacen en su propia pestaña.

### Validación
- 84/84 casos (nuevos N1–N5).

## v6.2.2 PLUS — 2026-12-14 · ID correcto de Dynamic World

### Corregido
- La colección se pedía como `GOOGLE/DYNAMICWORLD_V1` y Earth Engine respondía «no encontrado». El ID oficial del catálogo es `GOOGLE/DYNAMICWORLD/V1` (la página del catálogo usa guion bajo en su dirección, el ID usa barra). Confirmado por Koke: con su proyecto, SRTM respondía y solo fallaba Dynamic World. Se verificaron también los ID de Sentinel-2 (`COPERNICUS/S2_SR_HARMONIZED`), Cloud Score+ (`GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED`) y las 10 bandas de Dynamic World contra el catálogo.

### Validación
- 79/79 casos (nuevo M0: la pestaña solo usa los ID del catálogo oficial).

## v6.2.1 PLUS — 2026-12-14 · Arreglo del inicio de sesión de Google (Dynamic World)

### Corregido
- En la primera prueba real, tras «Google no ha verificado esta app» → Continuar, la ventana de Google se cerró y el tablero quedó para siempre en «Abriendo el inicio de sesión de Google…», sin errores en la consola. Causa: el envoltorio de inicio de sesión de la librería de Earth Engine no registra `error_callback` de Google Identity Services, así que una ventana cerrada, bloqueada o fallida nunca avisa. Ahora el tablero usa Google Identity Services directamente: avisa si la ventana se cerró o fue bloqueada, verifica que se haya marcado el permiso de Earth Engine, tiene tiempo máximo (3 min para Google, 60 s para inicializar Earth Engine), deja siempre «Iniciar sesión con Google» para reintentar y precarga las librerías al abrir la pestaña.

### Validación
- 78/78 casos (los 75 anteriores + ventana cerrada, permiso rechazado y token aceptado por la librería oficial de Earth Engine, que avanza a la inicialización sin colgarse).

## v6.2 PLUS — 2026-12-13 · Pestaña «Dynamic World»

### Nuevo
- **Pestaña Dynamic World** (Google Dynamic World V1, 10 m) consultada en Google Earth Engine con el OAuth de cada usuario: proyecto Google Cloud registrado en Earth Engine + OAuth Client ID web (se ingresan en la pestaña; no son secretos y no van al repositorio). Sin conexión no se calcula ni se muestra ningún valor.
- Área de interés (vista, predios, polígono dibujado, área de Imágenes, GeoJSON validado) con superficie, bounding box, coordenadas y fechas reales de las imágenes; capa por clase con leyenda dinámica y clases activables; probabilidad y confianza en 5 niveles; consulta de píxel; superficies por clase y por predio; evolución entre dos períodos; detección de cambios con polígonos (incluye posibles caminos nuevos); cosecha forestal (DW + NDVI/EVI/GCI/MSAVI); estado de biomasa (DW + NDVI/EVI/NDMI) con tendencia y alertas; estrés hídrico (DW + NDMI/EVI); series mensuales; panel ejecutivo; exportaciones CSV/JSON/GeoJSON/PNG/PDF/GeoTIFF; caché local, procesamiento por teselas y cancelación; ayuda contextual.
- Cosecha, biomasa, estrés y riesgo se rotulan **«Estimación sin calibrar»**; «hectáreas plantadas» aclara que Dynamic World no distingue plantación de regeneración.
- Las pestañas del módulo GIS ahora pasan a dos filas para que las 8 se vean sin desplazar. CSP: se agrega `https://accounts.google.com` (inicio de sesión de Google).

### Validación
- 75/75 casos en Chrome sin cabeza con Earth Engine **simulado** (interfaz, validación, integración, exportaciones, regresión de las pestañas anteriores) y la librería oficial `@google/earthengine@1.7.56` cargada con SRI. Los cálculos dentro de Earth Engine se probarán en la primera conexión con el proyecto de Koke. Detalle en `v6_2/DOCUMENTACION_v6_2.md`.

## v6.1 PLUS — 2026-12-13 · Asistente «¿Qué quiere saber?» en la pestaña Imágenes

### Nuevo
- **Asistente de 5 preguntas** arriba de la pestaña, sobre el predio seleccionado (o la vista del mapa): «¿Cómo está mi predio hoy?» (imagen más despejada de los últimos 30 días; botón para ampliar a 60), «¿Hubo cosecha o pérdida?» (dos meses, mejor imagen de cada uno, capa Δ y áreas cosechadas), «¿Cómo ha evolucionado?» (12 meses, una imagen por mes, gráfico y tendencia), «Está nublado: ver con radar» (Sentinel-1, RVI y VH) y «¿Cuánta biomasa estimada hay?».
- **Tarjeta de respuesta** con la frase clave, miniatura y tres botones fijos: Ver en el mapa, Descargar (un solo menú por respuesta) y Ajustar en modo Experto.
- **Índice activo único** con nombres de negocio («Vigor de la plantación (NDVI)», «Humedad (NDMI)», etc.) que alimenta visualización, Δ, comparador, histograma y la descarga de cada escena.
- **% despejado en el AOI** en las tarjetas de escenas (máscara SCL/QA, 5 primeras) y etiqueta «★ Recomendada» en la más despejada.
- **Indicador de pasos** Área · Imagen · Índice · Resultado.
- **Dibujar polígono** desde el asistente (botón «✏️ Dibujar polígono» junto a «📍 Predio seleccionado» y «🗺 Vista del mapa»): clic en cada vértice, doble clic o Enter para terminar; el polígono queda como área y se analiza de inmediato con el índice activo. Se guarda en la pestaña Dibujo como «Área asistente N».
- **Modo Experto plegado**: secciones 1 a 5 bajo «Modo Experto» y 6 a 9 bajo «Más fuentes». Con el control de usuarios activo, el rol Visor ve solo el asistente; Analista, Editor y Administrador ven el modo Experto.

### Biomasa estimada (decisión de honestidad)
- Sin coeficientes de terreno, la tarjeta informa biomasa **relativa** (IBI y hectáreas por clase), no toneladas. No existe una relación NDVI → t/ha general para pino y eucalipto del Biobío: depende de la edad y la especie, y el NDVI se satura en rodales densos.
- Con los coeficientes a y b de una regresión del inventario del usuario (t/ha = a + b × NDVI, NDVI mínimo e incertidumbre ± %), calcula t/ha medio, P10–P90 y un rango total. Siempre rotulado «estimación aproximada, no es una medición».

### Validación
- Chrome sin cabeza con catálogos STAC simulados y COG reales de Sentinel-2: las 5 preguntas, el dibujo de polígono (también cancelar con Esc), el índice único, el menú de descarga, el modo Experto y el rol Visor, sin errores de página. Radar: con un COG inexistente muestra el aviso y no se rompe.
- Pruebas de la v6.0.1 repetidas sobre la v6.1: mismos resultados (NDVI mediana 0,746, sin valores fuera de rango, Landsat vía Planetary Computer, vista nativa 40 teselas sin errores).

## v6.0.1 PLUS — 2026-12-13 · Arreglos de la auditoría de la pestaña Imágenes

### Corregido
- **E01 (crítico) Desfase de Sentinel-2**: los archivos de Earth Search `sentinel-2-l2a` ya vienen armonizados; ahora se usa desfase 0 (antes, en AOI nubosos, se restaba 0,1 y el NDVI salía fuera de rango: mediana 1,27 y máximo 1253 en el AOI de prueba). En otros catálogos la detección usa solo píxeles despejados (SCL 4/5/6) y la decisión es una sola por escena (grilla, vista nativa y descargas).
- **E02** Landsat en modo automático: si Earth Search entrega escenas no legibles (`s3://`), se consulta Planetary Computer. Sentinel-2 y Landsat se buscan en paralelo.
- **E03** Serie temporal sin escenas legibles: aviso claro en vez de un error silencioso.
- **E04** Serie temporal: tiempo máximo por escena; una escena lenta ya no corta la serie, y si se detiene se informa cuántas fechas se leyeron.
- **E05** La capa «Color verdadero TCI completo» se quita al limpiar resultados, quitar el AOI o definir uno nuevo.
- **E06–E08** Teselas a resolución nativa cancelables al salir de pantalla y por tiempo agotado; el cupo de 6 lecturas simultáneas se respeta; la apertura de cada archivo tiene tiempo máximo propio (30 s).
- **E09** Miniaturas: solo JPG/PNG/WebP; las de Planetary Computer (TIFF) muestran «Miniatura no disponible en este catálogo».
- **E10** Librerías con integridad SRI (sha384) y política de seguridad de contenido (CSP) para scripts.
- **E11** Cortina del comparador: en pantallas táctiles un gesto cancelado ya no deja el mapa sin arrastre.
- **E12–E13** Búsqueda STAC: el tiempo máximo de 10 s cubre también la lectura de la respuesta; hasta 3 páginas cuando faltan escenas que cumplan la cobertura.
- **E14** La escena se abre una sola vez para la grilla y la vista nativa; la serie temporal ya no desaloja las escenas del visor.
- **E15** «Recorte AOI GeoTIFF» incluye el IBI y aplica la máscara de nubes también en la grilla nativa.
- Aviso nuevo si más de 0,5 % de los píxeles tiene NDVI fuera de −1 a 1 (detecta reflectancias dañadas).

### Verificado
- Chrome sin cabeza con COG reales de Sentinel-2 (escena S2B 18HYD del 13-12-2026, 72,8 % de nubes, AOI de 5 × 5 km en Biobío): v6.0 da NDVI mediano 1,268; v6.0.1 da 0,746, igual al obtenido con los archivos C1 (con +1000 y desfase −0,1), sin valores fuera de rango.
- Landsat automático, serie temporal sin escenas, capa TCI, paginación y 40 teselas nativas sin errores; sin errores JS ni de CSP/SRI.
- Descargas leídas con GDAL: recorte de 7 bandas con IBI (0 a 1) y NDVI nativo a 10 m (−0,19 a 0,95) con nubes como NaN.
- v6.0 PLUS se conserva sin cambios en `gis_gestion_biomasa_v6_0_plus.html`.

## v6.0 PLUS — 2026-12-12 · Modelo híbrido: Ejecutivo, Operaciones, GIS, IA y Usuarios

### Agregado
- **Riel de módulos** a la izquierda (barra inferior en el teléfono): Ejecutivo, Operaciones, GIS, IA, Usuarios y Buscar. Un clic en el módulo activo pliega el panel. Se recuerda el último módulo.
- **Dashboard ejecutivo**: 12 KPI (predios, superficie, seleccionados, oferta, demanda, meses cubiertos, plantas INFOR en el radio, producción declarada, distancia media, costo de transporte, stock, contratos), monitoreo satelital y dos gráficos. Un KPI sin fuente muestra «sin datos» y un botón para cargarla; nada se inventa. Reporte ejecutivo en HTML imprimible.
- **Centro de operaciones**: Oferta (rendimiento del usuario o campo de la cobertura), Demanda (CSV, puntos en el mapa, referencia INFOR), Abastecimiento (plantas en el radio y meses cubiertos por punto), Logística (destino más cercano por predio), Transporte (costo y viajes), Planificación (plan, stock y contratos por CSV), Escenarios (guardar y comparar) y Reportes (CSV y plantillas).
- **Usuarios y licencias (demostración local, sin seguridad real)**: roles Visor, Analista, Editor y Administrador; licencias por fechas, por días desde el primer acceso o solo rol; estados, días restantes, bloqueo por licencia vencida y auditoría local. Desactivado por defecto.
- **Motor IA preparado**: contrato `POST {tarea, pregunta, contexto}` → `{texto}` hacia un servicio propio (sin claves en la página); sin servicio, búsqueda de acciones por palabras clave, rotulada como tal.
- **Búsqueda universal (Ctrl+K)**: módulos, acciones, predios, plantas INFOR y puntos de demanda.
- **Documentación v6 PLUS** en `docs/v6plus/`: esquema PostgreSQL/PostGIS con RLS (`schema.sql`, validado) y configuración de Supabase.

### Corregido (auditoría v5.04)
- A1: en «dos mapas» la barra del comparador quedaba cortada; ahora se centra sobre el mapa visible.
- A2: «Todos los índices» a resolución nativa podía pedir ~1,2 GB; ahora hay un tope de 700 MB estimado con mensaje claro.
- A4: en el teléfono, barra inferior de módulos y panel Industria plegado al abrir.
- M7: la caché de búsquedas STAC baja a 6 entradas de 300 KB y se libera sola si el almacenamiento del navegador se llena.

### Verificado
- Nuevas pruebas de los módulos (CSV con fila inválida, oferta, demanda, transporte, escenarios, reporte, Ctrl+K, roles, licencia vencida). Regresión de las pruebas anteriores sin errores JS.
- `schema.sql` en PostgreSQL 16 + PostGIS 3 + pgvector: 8 casos de RLS con el resultado esperado.
- v5.04 respaldada en `versiones/v5_04.html` y rama `respaldo-v5.04`.

## v5.04 — 2026-12-12 · Índices en el comparador y Visualización reorganizada

### Agregado / cambiado
- **Visualización en dos recuadros**: «🖼 Mosaico RGB» (color verdadero, falso color infrarrojo y TCI completo) y «🌿 Análisis vegetacionales» (NDVI, EVI, GCI, MSAVI, SAVI, NDMI, NBR, IBI, estrés hídrico y clasificación, con su fórmula). El recuadro activo queda marcado.
- **Comparador con índices**: selector «Ver en el comparador (Antes y Después)» para mostrar cualquier índice o análisis en las dos escenas, en cortina o dos mapas, a resolución nativa.
- **Activar / desactivar el comparador**: botones «▶ Activar comparador» y «✕ Desactivar comparador» en el panel, y una barra sobre el mapa mientras está activo, con el índice y «✕ Desactivar».
- «Comparar antes / después» queda en su propio recuadro.

### Verificado
- Sentinel-2 real (AWS): RGB y análisis desde los recuadros; comparador con NDVI, EVI y NDMI en cortina y dos mapas; desactivar desde el panel y desde la barra; Δ y luego comparador. 78 lecturas S3 sin fallas.
- Regresión: 15 pruebas sin errores JS.
- v5.03 respaldada en `versiones/v5_03.html` y rama `respaldo-v5.03`.

## v5.03 — 2026-12-12 · Corrección: la búsqueda de escenas dejaba de mostrar resultados

### Corregido
- Cuando las teselas a resolución nativa de una escena de **Planetary Computer** fallaban, la v5.02 pedía un token nuevo por cada tesela y reintento (más de 80 pedidos en segundos). Planetary Computer limita las peticiones por usuario (HTTP 429) y ese límite también bloquea su **búsqueda**, por eso dejaban de aparecer escenas.
- Ahora se pide **un solo token a la vez** por colección, hay **un único reintento por capa** y, tras 3 fallas sin ninguna tesela correcta, se deja de insistir con esa escena (queda la imagen de la grilla de análisis). Volver a marcar «Desplegar a resolución nativa» permite reintentar.
- Las búsquedas sin resultados ya no se guardan en caché, y un HTTP 429 muestra un mensaje claro («espere un minuto y vuelva a buscar»).

### Verificado
- Simulación con límite de peticiones: v5.02 → búsqueda en Planetary Computer con error 429; v5.03 → 0 tokens extra y la búsqueda funciona.
- Sentinel-2 real (AWS) y regresión: 13 pruebas sin errores JS. Earth Search y Planetary Computer reales no son accesibles desde el entorno de pruebas.
- v5.02 respaldada en `versiones/v5_02.html` y rama `respaldo-v5.02`.

## v5.02 — 2026-12-12 · Corrección: «Ver» no desplegaba la escena

### Corregido
- **«Ver» siempre despliega la escena**: si antes se había usado la capa Δ (modo «Cambio Δ») o el comparador, «Ver» quedaba en ese modo y, sin «Antes»/«Después» elegidos (se vacían en cada búsqueda nueva), no dibujaba nada aunque el botón cambiara a «Dejar de ver». Ahora vuelve al último modo de escena (o color verdadero) y apaga el comparador.
- **Imagen de respaldo**: la imagen de la grilla de análisis se muestra al tiro y queda visible mientras cargan las teselas a resolución nativa; si estas fallan (red, CORS o firma vencida) se mantiene y se avisa.
- **Planetary Computer**: las URL firmadas se renuevan antes de vencer, cada tesela reintenta una vez con firma nueva, y la lectura se hace en cola (máx. 6 teselas a la vez, 60 s de tope) para no saturar el servidor.
- El botón de la tarjeta reconoce la escena activa después de una búsqueda nueva.

### Verificado
- Caso reportado reproducido (Δ previo + búsqueda nueva + «Ver») con Planetary Computer simulado: ahora despliega 20/20 teselas. Falla simulada de las teselas: la imagen de la grilla queda visible con aviso.
- Sentinel-2 real (AWS): flujo v5.01 completo sin cambios. Regresión: 13 pruebas sin errores JS.
- No se pudo probar contra Planetary Computer real desde el entorno de pruebas (red bloqueada).
- v5.01 respaldada en `versiones/v5_01.html` y rama `respaldo-v5.01`.

## v5.01 — 2026-12-12 · Escenas a resolución nativa, descarga del mosaico e índices por escena

### Agregado
- **Desplegar a resolución nativa** (activo por defecto): la escena se dibuja leyendo las bandas del satélite por teselas, a 10 m reales (Sentinel-2) o 30 m (Landsat) en cualquier zoom, recortada al polígono del AOI. Funciona en color verdadero, falso color, los 7 índices, IBI, estrés y clasificación, y también en el comparador swipe y split.
- Botón **👁 Dejar de ver / Ver la escena** (on/off) en Visualización, y el botón de cada tarjeta alterna entre «Ver» y «Dejar de ver».
- **Mosaico a resolución nativa** en «Descargar» de cada escena, recortado al AOI y en la proyección UTM de la escena: color verdadero RGB 8 bits, 6 bandas + máscara SCL/QA (16 bits originales, con escala y desfase en los metadatos), un índice o todos los índices (Float32). Muestra el tamaño estimado antes de descargar. Límite ~25 millones de píxeles por banda.
- En Comparar, **Índices de cada escena (Antes y Después)**: los 7 índices e IBI calculados por separado (media, mediana, p10–p90 y Δ media), y para cada escena: ver el índice, descargar GeoTIFF nativo del índice, todos los índices, PNG coloreado y la tabla CSV.

### Verificado
- Con Sentinel-2 real (bucket público de AWS): 20 de 20 teselas pintadas en color verdadero, NDVI y NDMI; on/off por tarjeta y por botón; swipe y split nativos.
- La banda roja descargada es idéntica píxel a píxel al COG original leído con GDAL; el NDVI descargado coincide con el calculado en Python (diferencia máxima 3·10⁻⁸).
- Regresión: 14 pruebas automáticas sin errores JS.
- v5.00 respaldada en `versiones/v5_00.html` y rama `respaldo-v5.00`.

## v5.00 — 2026-12-12 · Relieve (DTM) y Vista 3D

### Agregado
- Control **Relieve (DTM)** en el mapa, bajo Industria Forestal: se activa o desactiva con su casilla y recuerda el estado. Modos **Sombreado** (iluminación noroeste 315°, 45°), **Altitud** (colores hipsométricos), **Pendiente** (clases 0–5°, 5–15°, 15–30°, 30–45°, > 45°) y **Sombreado + altitud**, con opacidad ajustable y leyenda.
- **Altitud del punto**: en el popup de Identificar (interpolación bilineal) y en el panel de coordenadas mientras el relieve está activo.
- **Vista 3D** del terreno con MapLibre GL 5.24.1 (se descarga solo al usarla): imagen Esri (o topográfico), predios cargados (seleccionados en naranjo), plantas visibles, AOI, dibujos e imagen satelital o mosaico visible; exageración vertical 1× a 4×, sombreado opcional, botones Planta/Inclinar, clic con altitud y predio, y regreso al mapa 2D en el mismo lugar (botón o Esc). Aviso si el equipo no tiene WebGL.
- Ayuda «10. Relieve (DTM) y Vista 3D» (botón en el control y en el tutorial).

### Fuente y limitaciones
- Terrain Tiles en AWS Open Data (CORS abierto, sin clave). En Chile proviene de SRTM ~30 m: es un **modelo de superficie** (incluye la copa de los árboles), apto para relieve general y pendientes, no para volumen ni altura de árboles. La pendiente es fiable desde zoom 12.

### Verificado
- Teselas reales: 25 de 25 pintadas en los 4 modos; decodificación igual a Python; altitudes de control coherentes (Los Ángeles 134 m, mar 0 m).
- Vista 3D en navegador sin GPU (WebGL por software): terreno, 29.330 fragmentos de predios, exageración, cambio de base, cierre y Esc. Estado persistente tras recargar.
- Regresión: 12 pruebas automáticas sin errores JS.
- v4.7 respaldada en `versiones/v4_7.html` y rama `respaldo-v4.7`.

## v4.7 — 2026-12-12 · Ayuda y tutorial del módulo de imágenes

### Agregado
- Botón **? Ayuda** en cada sección de la pestaña Imágenes satelitales (AOI, búsqueda, visualización, análisis, cambios y cosecha, descargas, radar Sentinel-1, Maxar, otras fuentes, mis mosaicos y licencias). Abre una ventana con la explicación detallada de cada opción.
- **Tutorial del módulo** (todas las secciones con índice navegable) y **Índices: qué son y cómo se calculan**.
- Para cada índice (NDVI, EVI, GCI, MSAVI, NDMI, SAVI, NBR e IBI): qué mide, fórmula, bandas de Sentinel-2 y Landsat 8/9, rangos de valores típicos y recomendaciones de uso, más una tabla «¿qué índice usar?».
- Se documentan los umbrales que usa la herramienta (estrés hídrico, clasificación, cosecha, cambio Δ, radar) y el carácter heurístico de las categorías.
- La ayuda se cierra con Cerrar, Esc o clic fuera de la ventana, y funciona en tema oscuro.

## v4.6.2 — 2026-12-12 · Comparador antes / después

### Corregido (probado con imágenes Sentinel-2 reales)
- Después de «Generar capa Δ», elegir **Swipe** o **Split map** no mostraba nada: la vista seguía en modo «Cambio Δ», que ignoraba el comparador. Ahora, al activar el comparador, la vista vuelve al último modo de una escena (color verdadero, NDVI, etc.) y despliega «Antes» y «Después»; la capa Δ se vuelve a ver con «Generar capa Δ».
- Al poner el comparador en «Desactivado» quedaban la cortina o el segundo mapa en pantalla. Ahora se quitan.

### Mejorado
- La cortina del swipe tiene una zona de agarre más ancha y las etiquetas «Antes» y «Después» van junto a la cortina, sin quedar ocultas bajo los paneles del mapa.

## v4.6.1 — 2026-12-12 · Capa Δ en Comparar antes / después

### Corregido
- Elegir «Antes», «Después» e «Índice para Δ» no desplegaba nada si el modo de visualización no era «Cambio Δ». Ahora hay un botón **Generar capa Δ** que calcula la diferencia (después − antes) del índice elegido y la despliega en el mapa con leyenda; al cambiar el índice la capa se regenera sola.

### Agregado
- Resumen de la capa Δ: media, % y hectáreas de pérdida, % de ganancia y píxeles válidos en ambas fechas.
- **Descargar Δ GeoTIFF** (1 banda Float32 con los valores reales, EPSG:3857, sin dato = NaN) y **Descargar Δ PNG + PGW** (capa coloreada georreferenciada).
- Escala de color de ΔGCI ampliada a ±2 (los demás índices ±0,5).

## v4.6 — 2026-12-12 · Otros sensores gratuitos y mosaicos propios

### Agregado (pestaña Imágenes satelitales)
- **6. Radar Sentinel-1** (Microsoft Planetary Computer, colección `sentinel-1-rtc`, 10 m): ve a través de nubes y lluvia. Búsqueda por AOI, fechas y órbita; modos VV (dB), VH (dB), compuesto VV·VH·VV/VH, índice de vegetación radar (RVI) y cambio ΔVH entre dos fechas con % y hectáreas de caída ≥ 3 dB (posible cosecha). Filtro 3×3 contra el moteado. Interpretación rotulada como heurística. En Earth Search los archivos Sentinel-1 son de pago por descarga, por eso se usa Planetary Computer.
- **7. Maxar Open Data** (catálogo STAC público en S3, 0,3 a 0,6 m, licencia CC BY-NC 4.0): busca eventos que cubran el AOI, lista adquisiciones y muestra color verdadero o NDVI aproximado. Solo hay eventos de desastres puntuales; hoy ninguno en Chile (la herramienta lo informa y sugiere alternativas).
- **8. Planet y otras fuentes (enlaces)**: Copernicus Browser, Google Earth y Bing Maps abren en el área actual; SPOT World Heritage (1986-2015) y Pléiades (ESA, por proyecto).
- **9. Mis mosaicos**: botón **Subir mosaico** para GeoTIFF/COG locales (cualquier tamaño, se leen sin subirlos a ningún servidor), PNG/JPG con archivo de mundo (.pgw/.jgw/.wld, con reproyección), y fuentes por URL: COG remoto, teselas XYZ/WMTS y WMS. CRS: WGS84, Web Mercator, UTM 18S/19S en WGS84, SIRGAS-Chile, SIRGAS 2000 y PSAD56. Transparencia, zoom y quitar por mosaico.
- **Resolución completa**: los mosaicos (Maxar, COG locales o remotos y el nuevo botón «Color verdadero a resolución completa» de Sentinel-2) se leen por teselas del mapa en su resolución nativa, usando las pirámides del COG al alejar. El mapa permite zoom hasta 22 (el mapa base Esri se amplía desde su nivel 19).

### Verificado
- Maxar real (incendio de Los Ángeles, WorldView-3, 0,36 m): se distinguen casas quemadas a zoom 19; 123 lecturas a S3 sin fallas.
- Sentinel-2 real: color verdadero TCI a 10 m por teselas; análisis de biomasa sin cambios (NDVI mediana 0,61, 67 áreas cosechadas).
- Subida local: GeoTIFF RGB en SIRGAS-Chile con pirámides, NDVI float en EPSG:4326, GeoTIFF sin CRS, PNG + PGW en UTM 18S; COG remoto de 10.980 × 10.980 px.
- Sentinel-1 con datos simulados (Planetary Computer no es accesible desde el entorno de prueba): medianas y área de cambio coinciden con lo esperado.
- Prueba de todos los controles: 101 / 108 / 116 accionados sin errores.

## v4.5 — 2026-12-12 · Acceso a imágenes Planet

### Agregado
- Sección **6. Imágenes Planet (enlaces)** en la pestaña Imágenes satelitales: botones para abrir Planet Explorer, Planet Insights Platform y los mosaicos de Planet; **Copiar coordenadas** (centro del AOI o de la vista, para pegarlo en el buscador de Planet Explorer) y **Descargar AOI (GeoJSON)** para cargar el área en Planet Explorer.
- Planet requiere cuenta propia. El tablero no se conecta a Planet ni guarda claves (el repositorio es público). El análisis de índices sigue con Sentinel-2 y Landsat.

## v4.4.1 — 2026-12-12 · Revisión exhaustiva y correcciones

Revisión completa de la v4.4: se accionaron todos los controles de la interfaz (86 sin datos, 93 con datos de ejemplo y 101 con una escena satelital cargada) sin errores de JavaScript, y se probó el módulo satelital con **escenas Sentinel-2 reales** leídas desde el bucket público `sentinel-cogs` (AWS), además de los catálogos simulados, la búsqueda por voz y texto, Identificar, Dibujo y Limpiar búsqueda.

### Corregido
- **Reflectancia de Sentinel-2 en Earth Search**: los COG de `sentinel-2-l2a` ya vienen armonizados, pero sus metadatos declaran un desplazamiento de −0,1; aplicarlo dejaba el rojo en valores negativos y el NDVI sobre 1 (mediana 1,22 en una escena real). Ahora se detecta con los propios datos y se corrige: en la escena de prueba (Biobío, 18-12-2024) la mediana de NDVI quedó en 0,61, rojo 0,065 y NIR 0,26.
- **AOI más grande que una escena**: el límite subió a 1.000.000 km², con aviso cuando el AOI supera una escena y una pista si la búsqueda no encuentra escenas que lo cubran.
- **AOI desactualizada**: al buscar se vuelve a calcular si cambió el polígono dibujado o la selección de predios (la opción «vista del mapa» se mantiene hasta pulsar Definir AOI, para no perderla al desplazar el mapa).
- **Comparación al cambiar el AOI**: se reinician swipe, split y escena activa para no mezclar escenas de áreas distintas.
- **Intérprete de búsqueda**: ya no toma palabras del tema como lugar («ríos y cuerpos de agua», «plantaciones de eucalipto en Yumbel», «red vial de Los Ángeles»); reconoce nombres propios con mayúscula («San Pedro de la Paz», «Santa Juana») y «uso de suelo» ya no agrega el tema Suelos.

### Mejorado
- Las 6 bandas y la máscara se leen **en paralelo**: ver una escena real pasó de 6,3 s a 2,3 s. El mensaje de carga muestra el % y la banda leída.

### Verificado con datos reales (Sentinel-2, tesela 18HYD, 4 fechas)
- 84 lecturas a S3, 0 fallidas; cobertura 94 % vegetal; cambio 2023→2024 en 1,9 s; 67 áreas cosechadas estimadas (331 ha) que siguen rodales cortados visibles en la imagen; serie temporal de 4 fechas en 2,3 s.
- Fórmulas de los 7 índices comparadas con Python: 1.400 comparaciones, error máximo 0.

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

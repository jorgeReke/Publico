# TerraVista v6.4 PLUS · Auditoría, mejoras y validación

Prop. Jorge Requena R. · 17 de diciembre de 2026 · versión anterior respaldada: v6.3.1 PLUS

## A. Resumen ejecutivo

**Qué se hizo.** Se auditó el código de v6.3.1 PLUS (un archivo HTML de 1,1 MB), se midió su línea base y se construyó v6.4 PLUS como mejora incremental: no se reescribió ni se quitó ningún módulo. Todo lo nuevo va en una sección JS «22.» y en paneles nuevos; el código anterior solo se tocó en 4 puntos acotados (CSV, dibujo de coberturas grandes, id de escenas de ejemplo y textos de versión).

**Cambios principales.**
- Navegación por **seis áreas** (Explorar, Analizar, Comparar, Gestionar, Exportar, Configurar) sobre las 8 pestañas existentes + 5 nuevas. Pestañas con ARIA y teclado. Panel lateral **redimensionable** (arrastre, flechas, doble clic) y ocultable (Alt+0).
- **Capas activas**: un solo lugar para ver, ocultar, ordenar y fijar opacidad de coberturas, INFOR, capas buscadas, dibujos y capas ráster; tabla de atributos con filtro aplicable al mapa.
- **Comparar**: cortina (swipe) con mapas base y Esri Wayback (fechas reales del catálogo oficial), mapas sincronizados lado a lado y análisis **multitemporal** (NDVI, EVI, GCI, MSAVI, NDMI, NBR o Dynamic World) que usa el motor existente de Imágenes y valida fechas y área.
- **Asistente GIS** conectado a operaciones reales: interpreta la petición, muestra un plan (herramienta, área, fechas, índice) con ✓/✗ y solo ejecuta si todo es válido. Sin servicio de IA funciona con reglas; con el Motor IA configurado lo usa como respaldo.
- **Proyectos**: guardar con versiones (10), abrir, importar/exportar `.terravista.json` validado, áreas de interés con nombre, autoguardado.
- **Exportar**: validación geométrica antes de exportar (anillos, coordenadas, autointersecciones, fuera de Chile), CSV con centroide y UTM, informe HTML con mapa, norte, escala, fuentes y limitaciones. CSV protegido contra inyección de fórmulas.
- **Centro de actividad** (Alt+A): descargas y tareas en curso, terminadas y con error; cancelación real; bloqueo de duplicados; historial exportable. Registra solo host y ruta, nunca la consulta (tokens/firmas).
- **Rendimiento con coberturas grandes** (11.599 polígonos, 2,2 millones de vértices): el mapa dibuja una copia simplificada a ~0,5 m (solo visual; áreas, tablas y exportaciones usan la geometría original). Medido: zoom ~30 % más rápido (mediana 1,48 s → 0,95 s), secuencia de 6 zooms 62–72 s → 44 s, memoria 689–699 MB → 611 MB (−11 %). Se puede volver a «exacto» en Configurar.

**Validación.** 71/71 casos nuevos aprobados, 98/98 de la batería anterior (v6.2.x) aprobados sobre v6.4, 938 controles accionados sin errores de JavaScript, sin violaciones de CSP ni SRI. Lo que depende de servicios externos que el entorno de pruebas no alcanza quedó **NO VERIFICADO** (ver D).

## B. Matriz de auditoría

Severidad según impacto en datos, seguridad o uso. Estado: CORREGIDO, MITIGADO, DOCUMENTADO (no se cambia, con razón).

| ID | Módulo | Severidad | Evidencia (archivo/función) | Impacto | Solución | Estado |
|---|---|---|---|---|---|---|
| H01 | GIS › capa de cobertura | ALTO | `buildLayer` dibuja `S.feats` completo; KML de prueba 11.599 polígonos, 2.199.127 vértices: heap 689–699 MB, cada zoom 1,2–1,66 s, perfil dominado por `_projectLatlngs` + GC | Mapa casi inutilizable con coberturas reales grandes | `tvDispFeats()`: copia simplificada solo para dibujar (tolerancia ~0,5 m) cuando hay ≥300 mil vértices; datos originales intactos; opción «exacto» | CORREGIDO (medido) |
| H02 | Exportaciones CSV (3 escritores `const q = v =>` + `csvQ`) | MEDIO | Texto que empieza con `=`, `+`, `-`, `@` se escribía tal cual | Inyección de fórmulas al abrir en Excel | `csvFormula()` antepone apóstrofo a texto (no a números) | CORREGIDO (E4) |
| H03 | CSV de abastecimiento (`csvQ`) | MEDIO | Lat/lon redondeadas a 4 decimales (~11 m) | Pérdida de precisión geoespacial | Coordenadas como texto con 6 decimales (~0,1 m) | CORREGIDO |
| H04 | Imágenes › modo demostración | MEDIO | Escenas EJEMPLO de dos fechas compartían id → la deduplicación borraba la escena «antes» → `wizCosecha` fallaba sin red | Asistente de cosecha roto sin conexión | Id incluye la fecha | CORREGIDO |
| H05 | Pestañas GIS | MEDIO | Botones sin `role=tab`/`aria-selected`/`tabpanel`; sin flechas | Accesibilidad y teclado | ARIA completo + navegación con flechas | CORREGIDO (N4, N5) |
| H06 | UX general | MEDIO | 8 pestañas en dos filas; funciones dispersas (capas, comparador, exportar) | Difícil encontrar herramientas | Seis áreas + paneles nuevos + búsqueda universal ampliada | CORREGIDO |
| H07 | Red / operaciones | MEDIO | `fetch` sin registro ni cancelación central; avisos de error se perdían | Usuario no sabe qué falla ni puede cancelar | Centro de actividad con AbortController, deduplicación y registro de avisos | CORREGIDO (ACT1–5) |
| H08 | Proyectos | MEDIO | No existía guardar/restaurar sesión completa | Pérdida de trabajo | IndexedDB con versiones, import/export validado, autoguardado | CORREGIDO (PR1–6) |
| H09 | Exportaciones | MEDIO | No se validaba la geometría antes de exportar | Archivos con geometrías inválidas | `tvValidateFC()` y rechazo de coordenadas inválidas | CORREGIDO (E5, E6) |
| H10 | Dibujo › importar | BAJO | `importDraw` no valida coordenadas | Dibujos importados inválidos | Se valida en la exportación y en la importación de proyectos; importDraw sin cambio para no alterar comportamiento | MITIGADO |
| H11 | Medición (`turf.area`, `turf.length`) | BAJO | Contra pyproj WGS84: área +0,05 % (−33°), −0,04 % (−37°), −0,13 % (−41°); longitud −0,21 a −0,26 % | Diferencia menor, esférica | Se rotula «geodésico esférico»; distancia A–B ya usa Vincenty | DOCUMENTADO |
| H12 | Índices | BAJO | EVI se limita a [-1, 1] | Valores extremos recortados | Comportamiento estándar de visualización; se documenta | DOCUMENTADO |
| H13 | Seguridad | BAJO | localStorage solo guarda URL del Motor IA, configuración de Earth Engine (proyecto, Client ID) y usuarios de demostración; ninguna clave privada | — | Sin cambio; el centro de actividad no registra consultas (tokens SAS) | VERIFICADO |
| H14 | Usuarios/licencias | BAJO | ACL de demostración local, no es seguridad real | Falsa sensación de control | Ya rotulado DEMOSTRACIÓN; seguridad real requiere Supabase Auth (fase siguiente) | DOCUMENTADO |
| H15 | Dynamic World | BAJO | Earth Engine usa XHR, no fetch | No aparece en el centro de actividad | Se documenta; sus propios estados siguen en la pestaña | DOCUMENTADO |

## C. Código modificado

- Archivo completo: `index.html` del repositorio (= `tablero/terravista_v6_4.html` del proyecto). Anterior: `versiones/v6_3_1.html` y rama `respaldo-v6.3.1`.
- Fuentes de la mejora: `tablero/v6_4/fuentes/` (v64.css, v64_area.html, v64_panels.html, v64_ia.html, v64_a.js … v64_f.js, patch64.py). Compilar: `python3 patch64.py v6_3_1.html index.html`.
- Cambios sobre código existente (todo lo demás es agregado): textos de versión, `csvFormula` en los 4 escritores CSV, lat/lon 6 decimales en CSV de abastecimiento, `buildLayer` usa `tvDispFeats()`, id de escenas EJEMPLO con fecha, gancho de pruebas `GISB_TEST` ampliado (solo con `#test`).

## D. Matriz de pruebas

Entorno: Chrome headless (Playwright) con las librerías servidas desde los paquetes npm con su SRI. Servicios externos simulados o sin red, salvo donde se indica.

### D.1 Casos nuevos v6.4 (71/71 APROBADAS)

| ID | Caso | Estado |
|---|---|---|
| R1 | Marca, versión 6.4 y «Prop. Jorge Requena R.» visibles | APROBADA |
| R2 | Las 8 pestañas anteriores siguen y se agregan 5 (lyr, cmp, proy, exp, cfg) | APROBADA |
| R3 | Cada pestaña abre su panel (13/13) | APROBADA |
| R4 | Datos de ejemplo cargados | APROBADA |
| R5 | Módulos del riel siguen operativos (Ejecutivo, Operaciones, IA, Usuarios) | APROBADA |
| R6 | Exportación GeoJSON existente (pestaña Filtros) sigue válida | APROBADA |
| R7 | Dynamic World sin conexión sigue sin inventar valores | APROBADA |
| N1 | Seis áreas en orden: Explorar, Analizar, Comparar, Gestionar, Exportar, Configurar | APROBADA |
| N2 | Cada área muestra solo sus pestañas y abre una de ellas | APROBADA |
| N3 | Abrir una pestaña desde otra herramienta ajusta el área (Imágenes → Analizar) | APROBADA |
| N4 | ARIA: role=tab, una sola aria-selected=true, paneles role=tabpanel enlazados | APROBADA |
| N5 | Teclado: flecha derecha pasa a la pestaña visible siguiente (Imágenes → Dynamic World) | APROBADA |
| N6 | Alt+3 abre el área Comparar | APROBADA |
| N7 | Configurar › «todas las pestañas» muestra las 13 sin áreas, y se puede volver | APROBADA |
| P1 | Ancho del panel ajustable (600 px), mínimo 300 px y el mapa se redimensiona | APROBADA |
| P2 | Separador accesible: flechas cambian el ancho (+40 px) y queda guardado | APROBADA |
| P3 | Arrastre con el ratón del separador (+150 px) | APROBADA |
| P4 | Doble clic restablece 410 px | APROBADA |
| P5 | Alt+0 oculta y muestra el panel (espacio para el mapa) | APROBADA |
| U1 | Búsqueda universal encuentra índices, herramientas nuevas, regiones, capas del mapa y lugares | APROBADA |
| U2 | Ctrl+K → «mapas sincronizados» → Enter abre Comparar | APROBADA |
| L1 | Lista la cobertura cargada y la capa INFOR | APROBADA |
| L2 | Ocultar/mostrar INFOR desde Capas activas sincroniza el control del mapa | APROBADA |
| L3 | Opacidad de la cobertura = control existente (#rngOp) y estado S.opac | APROBADA |
| L4 | Ocultar la cobertura la quita del mapa y volver a mostrarla la repone | APROBADA |
| L5 | Un dibujo nuevo aparece solo en Capas activas (sincronía con el mapa) | APROBADA |
| L6 | Atributos de Dibujos en tabla (2 filas) y filtro por texto | APROBADA |
| L7 | Filtro de atributos aplicado al mapa (3 de 5) y quitado (5) | APROBADA |
| L8 | Ráster: orden (▲ sube z-index), ocultar grupo, reaparición automática al agregar una capa nueva y opacidad | APROBADA |
| L9 | Leyenda dinámica de INFOR (5 categorías) | APROBADA |
| C1 | Wayback (catálogo simulado con la forma real): fechas válidas listadas, host no oficial descartado | APROBADA |
| C2 | Cortina activa: capa Wayback 2014 recortada a la derecha, barra y rótulos visibles | APROBADA |
| C3 | Cortina con teclado (← mueve 40 px) | APROBADA |
| C4 | Quitar cortina limpia el recorte y la capa | APROBADA |
| C5 | Mapas sincronizados en ambos sentidos (centro y zoom) y dibujos repetidos a la derecha | APROBADA |
| C6 | Cerrar mapas sincronizados | APROBADA |
| C7 | Multitemporal valida fechas invertidas, futuras y área sin selección | APROBADA |
| C8 | Multitemporal EVI 2025-01 → 2026-01 sobre el polígono: usa ese polígono, calcula Δ y, sin red, rotula EJEMPLO | APROBADA |
| A1 | Interpreta las 10 peticiones de ejemplo con la herramienta correcta y no inventa una para «hola» | APROBADA |
| A2 | Extrae parámetros: meses en texto, índice y área | APROBADA |
| A3 | Sin predio seleccionado el plan marca ✗ y «Ejecutar» queda deshabilitado (no ejecuta a ciegas) | APROBADA |
| A4 | Medir área del predio: resultado coincide con la superficie calculada de la cobertura | APROBADA |
| A5 | «Oculta la capa Industria Forestal» la oculta de verdad | APROBADA |
| A6 | «Muestra la capa…» la vuelve a mostrar | APROBADA |
| A7 | «Ir a Los Ángeles» geocodifica (Nominatim simulado) y centra el mapa; solo envía el nombre | APROBADA |
| A8 | «Exporta el resultado a GeoJSON» descarga un GeoJSON válido del último resultado disponible | APROBADA |
| A9 | «Guarda el proyecto como Temporada 2026» lo guarda en IndexedDB | APROBADA |
| A10 | Petición no reconocida: lo dice y lista lo que sabe hacer (sin chatbot decorativo) | APROBADA |
| A11 | «Calcula el NDVI de este polígono»: usa el último polígono como área y ejecuta el asistente de Imágenes (sin red → rotula EJEMPLO, no inventa datos reales) | APROBADA |
| PR1 | Guardar dos veces crea versiones (v2) con dibujos y selección | APROBADA |
| PR2 | Exportar proyecto: archivo .terravista.json con esquema y versión | APROBADA |
| PR3 | Importación validada: acepta el válido; rechaza esquema, versión, vista, coordenadas y área inválidos | APROBADA |
| PR4 | Abrir proyecto restaura vista, selección (misma cobertura) y dibujos | APROBADA |
| PR5 | Panel Proyectos lista proyectos con selector de versiones | APROBADA |
| PR6 | Guardar área de interés con nombre y reutilizarla en Imágenes | APROBADA |
| E1 | Predios a KML: XML bien formado, 3 Placemark (selección), coordenadas lon,lat | APROBADA |
| E2 | CSV con centroide y UTM (huso, este, norte) | APROBADA |
| E3 | UTM del CSV = pyproj (EPSG:327xx) al metro | APROBADA |
| E4 | Seguridad CSV: «=HYPERLINK…» sale con apóstrofo (no se ejecuta en Excel); «-37,5» se mantiene | APROBADA |
| E5 | Validación tras exportar: muestra CRS, extensión y conteos | APROBADA |
| E6 | Validador detecta anillo abierto, coordenada fuera de rango, autointersección, geometría nula y se niega a exportar coordenadas inválidas | APROBADA |
| E7 | Informe HTML: nombre, área, fuentes, mapa SVG con norte y escala, limitaciones | APROBADA |
| ACT1 | Las descargas de red quedan registradas con estado y sin la consulta (token/firmas no se muestran) | APROBADA |
| ACT2 | Cancelar una descarga en curso desde el Centro de actividad (AbortError, estado «cancelada») | APROBADA |
| ACT3 | Operaciones duplicadas bloqueadas (misma clave en curso → se ejecuta una vez) | APROBADA |
| ACT4 | Los avisos de error/advertencia quedan en el historial (R7 lo generó) | APROBADA |
| ACT5 | Historial exportable a CSV | APROBADA |
| CF1 | Configurar muestra memoria, almacenamiento local, cachés y atajos | APROBADA |
| CF2 | Vaciar caché de búsquedas elimina solo tp4_stac_* | APROBADA |
| Z1 | Sin errores de JavaScript en toda la prueba | APROBADA |
| Z2 | Sin violaciones de CSP ni de integridad (SRI) | APROBADA |

### D.2 Regresión y medición

| Prueba | Resultado | Estado |
|---|---|---|
| Batería anterior v6.2.x (98 casos: GIS, Imágenes, Dynamic World simulado, limpieza, marca) ejecutada sobre v6.4 | 98/98 | APROBADA |
| Recorrido automático de todos los controles (938 accionados) | 0 errores de JavaScript | APROBADA |
| Rendimiento con KML de 11.599 polígonos (antes / después) | zoom mediana 1,48 s / 0,95 s; 6 zooms 62–72 s / 44 s; heap 689–699 MB / 611 MB; vértices dibujados 2,20 M / 0,86 M | APROBADA (medida) |
| UTM del CSV contra pyproj | igual al metro | APROBADA |

### D.3 NO VERIFICADAS (requieren red real o cuenta del usuario)

| Prueba | Motivo | Cómo verificar |
|---|---|---|
| Teselas reales de Esri Wayback en la cortina | El entorno no alcanza wayback.maptiles.arcgis.com (el catálogo JSON sí se verificó: 199 fechas, CORS abierto) | Comparar › Cortina › elegir fecha Wayback en https://jorgereke.github.io/Publico/ |
| Multitemporal con escenas reales de Earth Search / Planetary Computer | Sin acceso desde el entorno; se probó con escenas EJEMPLO rotuladas. El motor de Imágenes que usa ya se probó con COG reales en v6.0.1/v6.1 | Dibujar un rodal, Comparar › Multitemporal NDVI con dos meses |
| Multitemporal con Dynamic World | Requiere sesión Google + Earth Engine de Koke | Conectar en la pestaña Dynamic World y luego usar Multitemporal › Dynamic World |
| «Ir a» lugares por Nominatim real | Simulado en la prueba (A7) | Asistente: «Ir a Mulchén» |
| Asistente con el Motor IA (Supabase) como respaldo | La cuenta Anthropic aún no tiene saldo | Tras cargar saldo, pedir algo fuera de las reglas |
| Navegadores Safari/Firefox y móviles | Solo se probó Chrome | Abrir el sitio en esos navegadores |

## E. Documentación

### Estructura
- Un solo archivo `index.html`. Librerías por CDN con SRI: Leaflet 1.9.4, JSZip, shpjs, proj4 2.11, Turf 7.1, Chart.js 4.4.1; geotiff.js, MapLibre y Earth Engine con carga diferida. CSP en etiqueta meta.
- Sección JS «22. v6.4» dentro del bloque principal: 22.a actividad, áreas, panel; 22.b capas activas y atributos; 22.c comparador (Wayback, cortina, sincronizados, multitemporal); 22.d asistente y búsqueda universal; 22.e validación, exportación, informe y proyectos; 22.f simplificación de dibujo y Configurar.

### Funciones nuevas
| Área | Panel | Qué hace |
|---|---|---|
| Explorar | Capas activas | Visibilidad, opacidad, orden de ráster, leyenda, tabla de atributos y filtro al mapa |
| Comparar | Comparar | Cortina (base/Wayback), mapas sincronizados, multitemporal con Δ estadístico |
| Gestionar | Proyectos | Guardar con versiones, abrir, importar/exportar, áreas de interés, autoguardado |
| Exportar | Exportar | GeoJSON/KML/CSV validados, informe HTML |
| Configurar | Configurar | Tema, todas las pestañas, calidad de dibujo, memoria, almacenamiento, cachés, atajos, borrar proyectos |
| Módulo IA | Asistente GIS | Petición en lenguaje natural → plan verificado → ejecución |
| Global | Centro de actividad | Alt+A; tareas, errores, cancelar, CSV |

Atajos: Alt+1…6 áreas, Alt+0 panel, Alt+A actividad, Ctrl+K búsqueda universal, flechas en pestañas y separador.

### Configuración y datos guardados
- localStorage (prefijo `tp4_`, sin cambios de claves anteriores). Nuevas: `area`, `all_tabs`, `side_w`, `pane_order`, `draw_q`.
- IndexedDB `terravista`: almacenes `prj` (proyectos y versiones, incluido `__auto`) y `aoi` (áreas de interés).
- Sin claves privadas en el cliente. Motor IA y Earth Engine se configuran en la app, nunca en el repositorio.

### Dependencias externas
Earth Search y Planetary Computer (STAC/COG), Esri (mapas base y Wayback), OSM Nominatim, OSRM, Google Earth Engine (opcional, OAuth), Supabase Edge Function «asistente» (opcional).

### Despliegue
GitHub Pages desde `main` de jorgeReke/Publico. Respaldo: copiar `index.html` a `versiones/vX.html` y crear rama `respaldo-vX` antes de publicar. Pruebas: `node e2e64.js index.html salida/` (Playwright + Chrome).

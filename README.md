# Publico
Depositorio publicos mis proyectos

## TerraVista · Inteligencia Territorial (v6.3.1 PLUS)

Prop. Jorge Requena R.

Tablero web de predios forestales para la gestión de biomasa en la región del Biobío.
Es un único archivo HTML (`index.html`) que funciona en el navegador, sin servidor.

**v6.3.1 PLUS:** logo «Valle» en el encabezado, favicon e ícono de app; bajada «Inteligencia Territorial».

**v6.3 PLUS:** la aplicación pasa a llamarse TerraVista (antes «GIS Gestión BIOMASA»). Solo cambia el nombre; funciones y datos guardados se mantienen.

**v6.2.4 PLUS:** botón «🧹 Limpiar» en cada módulo y pestaña para dejarlo listo para una nueva sesión, y «Nueva sesión (limpiar todo)» en el Ejecutivo. Conserva la configuración, los usuarios y los escenarios guardados.

**v6.2.3 PLUS:** en Dynamic World el área se aplica sola al cambiar la opción o el polígono; aviso si no se puede aplicar; botón «Usar área en Imágenes ↗».

**v6.2.2 PLUS:** ID correcto de Dynamic World en Earth Engine (`GOOGLE/DYNAMICWORLD/V1`).

**v6.2.1 PLUS:** arreglo del inicio de sesión de Google en Dynamic World (avisa si la ventana se cierra o se bloquea y permite reintentar).

**v6.2 PLUS:** nueva pestaña **Dynamic World** (cobertura y uso de suelo 10 m de Google) consultada en Google Earth Engine con la cuenta Google de cada usuario (proyecto Cloud + OAuth Client ID ingresados en la pestaña; sin conexión no se muestra ningún valor). Cosecha, estado de biomasa y estrés hídrico se rotulan «Estimación sin calibrar». Documentación en [docs/v6_2/](docs/v6_2/DOCUMENTACION_v6_2.md).

**v6.1 PLUS:** asistente «¿Qué quiere saber?» en la pestaña Imágenes y dibujo de polígono desde el asistente.

**v6.0.1 PLUS:** arreglos de la auditoría de la pestaña Imágenes (desfase de Sentinel-2 en AOI nubosos, Landsat legible en modo automático, serie temporal, lecturas cancelables, SRI y CSP). Detalle en [CHANGELOG.md](CHANGELOG.md).

**v6.0 PLUS (modelo híbrido):** riel de módulos con **Dashboard Ejecutivo** (KPI solo con datos reales; «sin datos» si faltan), **Centro de Operaciones** (oferta, demanda, abastecimiento, logística, transporte, planificación, escenarios y reportes, con CSV del usuario), **GIS Corporativo** (todo lo anterior), **Motor IA** preparado (sin servicio conectado) y **Usuarios y licencias** en demostración local (no es seguridad real). Búsqueda universal con Ctrl+K. La arquitectura segura con Supabase (Auth, PostgreSQL/PostGIS, RLS) está documentada en [docs/v6plus/](docs/v6plus/).

**Ver en línea:** https://jorgereke.github.io/Publico/

### Funciones principales
- Carga de coberturas de predios: shapefile (.zip o archivos sueltos) y KML/KMZ, con reproyección a WGS84 y corrección de codificación (tildes y ñ).
- Mapas base Esri (satélite, satélite con etiquetas, topográfico, calles, gris claro).
- Dashboard: indicadores de superficie, gráficos por categoría, histograma, simbología temática y tabla de atributos.
- Filtros por campo, búsqueda rápida, selección por clic, rectángulo o radio, y exportación a GeoJSON y CSV.
- Distancias: línea recta, ruta por camino (OSRM), medición libre, distancia media de predios a un punto, y origen A con varios destinos para encontrar el más cercano por camino.
- Herramientas de mapa: desplazamiento, identificar (atributos de todo lo que hay bajo un clic), medir área, ir a coordenada, mi ubicación, pantalla completa e imprimir.
- Dibujo: crear puntos, líneas y polígonos con nombre, notas y color; editar vértices; área de influencia (buffer en km); seleccionar los predios que toca un dibujo; exportar a GeoJSON/KML e importar GeoJSON.
- **Imágenes satelitales y biomasa** (nuevo en v4.4): área de interés, búsqueda Sentinel-2/Landsat en Earth Search con respaldo en Planetary Computer, visualización de color verdadero, falso color e índices (NDVI, EVI, GCI, MSAVI, NDMI, SAVI, NBR), comparador swipe y split, estadísticas, indicador integrado de biomasa, estrés hídrico, cobertura, cambios, áreas cosechadas y series temporales (las categorías son estimaciones heurísticas), y descargas GeoTIFF, PNG+PGW, CSV y JSON. Ver [CHANGELOG.md](CHANGELOG.md) e [INFORME_v4.4.md](INFORME_v4.4.md). La v5.04 agrega índices en el comparador, botón para desactivarlo y Visualización en dos recuadros (RGB y análisis vegetacionales). La v5.03 corrige la búsqueda de escenas bloqueada por exceso de peticiones a Planetary Computer. La v5.02 corrige «Ver» cuando la escena no se desplegaba. La v5.01 despliega y descarga las escenas a resolución nativa y analiza los índices de cada escena en Comparar. La v5.00 agrega la capa Relieve (DTM) activable, altitud del punto y Vista 3D del terreno con MapLibre. La v4.7 agrega ayuda y tutorial en cada sección de Imágenes satelitales. La v4.6 agrega radar Sentinel-1, Maxar Open Data, mosaicos propios (GeoTIFF/COG, PNG+PGW, XYZ, WMS) y visualización a resolución completa. La v4.5 agrega enlaces a Planet (Explorer, Insights, mosaicos) con copia de coordenadas y AOI en GeoJSON. La v4.4.1 es una revisión exhaustiva con correcciones (reflectancia Sentinel-2 en Earth Search, AOI, intérprete de búsqueda).
- **Búsqueda de capas por voz o texto** (v4.3): pestaña Capas y buscador en el encabezado. Interpreta instrucciones habladas (Web Speech API, español de Chile), extrae tipo de capa, región, provincia/comuna, organismo, formato y año; consulta ArcGIS Online, datos.gob.cl, OpenStreetMap (Overpass), Natural Earth y la capa INFOR local; muestra fichas con fuente, fecha, escala, sistema de coordenadas, extensión y enlaces; filtros por región, formato, institución, año y tipo; pregunta cuando la consulta es ambigua; visualiza resultados en el mapa con transparencia, zoom e identificar; descarga directa cuando la fuente la ofrece o genera GeoJSON/KML. Otros catálogos (IDE Chile, IDE Minagri, CONAF, SAG, CIREN, MMA, FAO, Copernicus, Global Forest Watch) se ofrecen como enlaces. Botón «Limpiar búsqueda» (borra consulta, resultados, filtros y capas buscadas, sin tocar la cobertura, la Industria Forestal ni los dibujos). Tema claro/oscuro e historial de búsquedas.
- Capa **Industria Forestal** (INFOR 2025): Pulpa y Papel, Tableros y Chapas, Aserraderos, Astillas, Postes y Polines; activable por categoría y región.

Fuentes: INFOR, Mapa de la Industria Forestal 2025 (wef.infor.cl). Rutas: OSRM (router.project-osrm.org). Búsqueda: ArcGIS Online, datos.gob.cl, OpenStreetMap/Overpass, Nominatim, Natural Earth. El reconocimiento de voz requiere Chrome o Edge y permiso de micrófono.

### Versiones anteriores
Respaldadas en la carpeta [versiones/](versiones/) (v4.3 y v4.2) y en la rama `respaldo-v4.3`.

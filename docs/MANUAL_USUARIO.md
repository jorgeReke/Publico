# Manual de usuario de TerraVista

Versión v6.7.2 PLUS. Las capturas usan los predios ficticios de «Datos de ejemplo» y no llevan mapa base.

**Contenido:** [Antes de empezar](#1-antes-de-empezar) · [Pantalla](#2-la-pantalla) · [Explorar](#3-explorar) · [Analizar](#4-analizar) · [Comparar](#5-comparar) · [Gestionar](#6-gestionar) · [Exportar](#7-exportar) · [Configurar](#8-configurar) · [Ejecutivo](#9-ejecutivo) · [Operaciones](#10-operaciones) · [Asistente](#11-asistente) · [Clima](#12-clima) · [Compartir](#13-compartir-una-vista) · [Atajos](#14-atajos-de-teclado) · [Problemas](#15-problemas-frecuentes)

## 1. Antes de empezar

- Use Chrome o Edge en un computador. El dictado por voz solo funciona en esos navegadores y pide permiso de micrófono.
- Se necesita internet para el mapa base, las imágenes, las rutas y el clima.
- También puede descargar `index.html` y abrirlo con doble clic. En ese modo no funciona Dynamic World, porque Google exige una dirección web autorizada.

## 2. La pantalla

![Pantalla principal](capturas/01_explorar_resumen.png)

| Zona | Qué contiene |
|---|---|
| Barra superior | Cargar cobertura, Datos de ejemplo, buscador de capas con micrófono, Centro de actividad, Copiar enlace, búsqueda universal, tema claro u oscuro y mapa base |
| Riel izquierdo | Módulos: Ejecutivo, Operaciones, GIS, Asistente y Clima |
| Panel lateral | Herramientas del módulo. Se ensancha arrastrando su borde; doble clic vuelve al ancho normal |
| Mapa | Predios, plantas de la industria forestal, dibujos e imágenes |
| Botones del mapa | Mover (mano), Identificar, ver toda la capa, medir área, ir a coordenada, mi ubicación, pantalla completa e imprimir |
| Industria Forestal | 1.207 registros de plantas INFOR 2025, por tipo y región |
| Relieve (DTM) | Sombreado, altitud, pendiente y Vista 3D |

Cada pestaña y módulo tiene un botón **🧹 Limpiar** que pide un segundo clic para confirmar. Borra el trabajo de la sesión y conserva la configuración.

## 3. Explorar

### Cargar una cobertura

1. Presione **Cargar cobertura** o arrastre el archivo al panel.
2. Elija uno de estos formatos:
   - `.zip` con `.shp`, `.shx`, `.dbf` y `.prj` (`.cpg` opcional);
   - los mismos archivos sueltos, seleccionados juntos;
   - `.kml` o `.kmz` con polígonos.
3. Si falta el `.prj`, elija el sistema de coordenadas.
4. Si las tildes o la «ñ» se ven mal, cambie **Codificación de atributos** en Resumen.

### Resumen

Muestra número de predios, superficie calculada y la del archivo, promedio, mínimo y máximo, geometrías no válidas y extensión. Permite graficar por un campo (clic en una barra filtra), ver el histograma de tamaños, colorear el mapa por atributo, mostrar etiquetas y cambiar la transparencia.

### Tabla

Tabla de atributos paginada, ordenable y con búsqueda. Un clic en una fila acerca el mapa a ese predio.

### Capas activas

- **Capas en el mapa:** mostrar, ocultar, ordenar, cambiar transparencia, ver leyenda y atributos.
- **Pérdida de bosque 2001–2025:** elija los años en «Desde» y «Hasta». «Hectáreas por año en el área de interés» entrega gráfico y CSV.
- **Altura de dosel (1 m):** requiere conectar Earth Engine en Dynamic World.
- **Mapa de calor:** agrupa predios, plantas, capas buscadas o dibujos en hexágonos de 1, 2, 5, 10 o 20 km.
- **Agregar capas:** escriba o dicte, por ejemplo, «Buscar humedales en la Región del Biobío». También acepta un servicio WMS o ArcGIS REST por URL. Las capas de OpenStreetMap se consultan solo en la zona visible: acerque el mapa y, si lo mueve, vuelva a pulsar el botón de la capa.

## 4. Analizar

### Filtros

Los filtros por campo se combinan con «Y». Puede seleccionar por clic, con Ctrl o Shift para sumar, por rectángulo o por radio en km desde el punto A.

### Distancias

| Necesita | Use |
|---|---|
| Distancia entre dos puntos | Punto de inicio y llegada, por clic, por predio o por coordenadas |
| Distancia por camino | Ruta por camino (OSRM) |
| Medir un recorrido | Medición libre |
| Distancia media de varios predios a un punto | Distancia media de predios a un punto |
| Elegir el destino más cercano por camino | Origen A y varios destinos |

### Imágenes satelitales

![Imágenes satelitales](capturas/02_analizar_imagenes.png)

1. **Área de interés:** elija vista, polígono dibujado o predios, y presione **Definir AOI**.
2. **Búsqueda:** fechas, satélite, nubes máximas y **Buscar escenas**.
3. **Visualización:** presione «Ver» en una escena y luego elija color verdadero, falso color o un índice.
4. **Análisis:** **Calcular estadísticas** para medias, histograma y superficie por categoría.
5. **Descargas:** GeoTIFF, PNG georreferenciado, CSV o JSON.

En **Más fuentes** están el radar Sentinel-1, que ve a través de las nubes; Maxar Open Data, solo para desastres puntuales; y sus propios mosaicos (GeoTIFF, COG, PNG o JPG con archivo de mundo, XYZ o WMS).

Las escenas rotuladas **EJEMPLO** aparecen cuando no hay conexión con los catálogos. No son datos reales.

### Dynamic World

Clasifica el suelo en 9 clases a 10 m. Requiere una conexión inicial:

1. Cree un proyecto en Google Cloud y habilite la Earth Engine API.
2. Regístrelo en Earth Engine como comercial o no comercial, según corresponda.
3. Cree un ID de cliente OAuth de tipo «Aplicación web» con el origen `https://jorgereke.github.io`.
4. Agregue su cuenta como usuario de prueba en la pantalla de consentimiento.
5. En la pestaña, ingrese el proyecto y el Client ID, y presione **Conectar con Google**.

Después puede ver la capa, consultar un píxel, calcular superficies por clase o por predio, estado de biomasa y estrés hídrico. Sin conexión no se muestra ningún valor.

## 5. Comparar

![Comparar](capturas/03_comparar.png)

- **Comparador deslizante:** cortina entre el mapa actual y otra capa, incluidas fechas antiguas de Esri Wayback.
- **Mapas sincronizados:** dos mapas que se mueven juntos.
- **Análisis multitemporal:** elija área, dos meses e indicador, y presione **Comparar fechas**.
- **Escenas, cambios y series:** escenas Antes y Después, capa de diferencia (Δ), áreas cosechadas estimadas y serie temporal. Dynamic World tiene su propio bloque.

## 6. Gestionar

- **Dibujo:** puntos, líneas y polígonos. Doble clic o Enter termina; Retroceso borra el último vértice; Esc cancela. Pinche un elemento para nombrarlo, editarlo o crear un área de influencia.
- **Proyectos:** guarda vista, mapa base, dibujos, áreas, capas buscadas y selección, con las últimas 10 versiones.

La cobertura cargada **no** se guarda en el proyecto. Al abrirlo, vuelva a cargar el mismo archivo para recuperar la selección. Todo queda en ese navegador: exporte el proyecto como `.terravista.json` para respaldarlo o moverlo a otro equipo.

## 7. Exportar

![Exportar](capturas/04_exportar.png)

Reúne predios (GeoJSON, KML, CSV con UTM, CSV original), dibujos, áreas cosechadas, imagen activa, Dynamic World, proyecto e historial. Se exportan los predios seleccionados o, si no hay selección, los filtrados. La geometría se valida antes de descargar.

**Informe de análisis** genera un HTML con mapa, fuentes, resultados de la sesión y limitaciones. Para obtener un PDF, imprímalo desde el navegador.

## 8. Configurar

Tema, ancho del panel, calidad de dibujo para coberturas grandes, memoria, cachés, ayuda y borrado de proyectos. También abre **Usuarios y licencias**, una demostración local que no protege datos.

## 9. Ejecutivo

![Ejecutivo](capturas/05_ejecutivo.png)

Indicadores de la cobertura, oferta, demanda, plantas cercanas, distancia, costo de transporte, stock, contratos y resultados satelitales. Lo que no tiene información aparece como **«sin datos»**, con un botón para completarlo. «Reporte ejecutivo» lo entrega en un documento imprimible.

## 10. Operaciones

![Operaciones](capturas/06_operaciones.png)

1. **Oferta:** ingrese el rendimiento en ton/ha o elija un campo de la cobertura. No hay valores por defecto.
2. **Demanda y Planificación:** descargue la plantilla CSV, complétela y cárguela. El formato está en [Datos y servicios](DATOS_Y_SERVICIOS.md#3-plantillas-csv-de-operaciones).
3. **Abastecimiento, Logística y Transporte:** radio, destinos, factor de camino, tarifa y capacidad del camión.
4. **Escenarios:** guarde y compare combinaciones de parámetros.
5. **Reportes:** descargue los resultados.

## 11. Asistente

![Asistente](capturas/07_asistente.png)

- **Asistente GIS:** escriba, por ejemplo, «Calcula el NDVI de este polígono». Muestra un plan con ✓ y ✗, y solo actúa al presionar **Ejecutar**.
- **¿Qué quiere saber?:** cómo está mi predio hoy, si hubo cosecha, cómo evolucionó, qué se ve con radar y cuánta biomasa estimada hay. Esta última entrega toneladas solo si usted ingresa los coeficientes de su inventario.
- **Motor IA:** pregunta libre a un servicio externo. Solo envía los indicadores que muestra «Datos que se enviarían». Nunca pegue una clave de API en la página.

## 12. Clima

![Clima](capturas/08_clima.png)

Condición actual, próximas 24 horas y 7 días para Arica, Antofagasta, La Serena, Valparaíso, Santiago, Concepción, Temuco, Valdivia, Puerto Montt y Punta Arenas.

- **Pronóstico de un predio:** pínchelo y presione **🌤 Pronóstico del clima aquí**. Con Clima abierto, basta pincharlo.
- **Modelo:** Open-Meteo, Meteoblue IA o Comparar, que marca diferencias de 2 °C o más. Meteoblue solo cubre las 10 ciudades y necesita que se active su clave.
- Un guion (—) indica que el archivo guardado no trae ese valor para la hora actual. **Actualizar** vuelve a consultar.

## 13. Compartir una vista

**Copiar enlace a esta vista** guarda ubicación, zoom, mapa base, módulo y capas públicas. Nunca incluye predios ni archivos: quien lo reciba debe cargar los suyos.

## 14. Atajos de teclado

| Atajo | Acción |
|---|---|
| Ctrl + K | Búsqueda universal |
| Alt + 1 … 6 | Explorar, Analizar, Comparar, Gestionar, Exportar, Configurar |
| Alt + 0 | Mostrar u ocultar el panel |
| Alt + A | Centro de actividad: tareas, errores y cancelación |
| ← → | Moverse entre pestañas, o ajustar el panel y la cortina |
| Ctrl o Shift + clic | Sumar o quitar predios de la selección |
| Esc | Cerrar ventanas o cancelar una herramienta |

## 15. Problemas frecuentes

| Situación | Qué hacer |
|---|---|
| Pide el sistema de coordenadas | Falta el `.prj`. En Biobío suele ser UTM 18S; confírmelo con el origen del archivo |
| Tildes o «ñ» cambiadas | Pruebe Windows-1252 en Resumen › Codificación de atributos |
| No aparecen escenas | Amplíe las fechas, suba el máximo de nubes o baje la cobertura mínima del AOI |
| La capa satelital casi no se ve | Baje la Transparencia en Visualización |
| La ruta por camino falla | El servidor público de OSRM puede estar ocupado. La línea recta sigue disponible |
| El mapa va lento | Use el dibujo «Optimizado» en Configurar y libere escenas en memoria |
| Dynamic World no conecta | Revise que el origen OAuth sea exacto, que su cuenta sea usuario de prueba y que no se bloquee la ventana emergente |
| Desaparecieron mis proyectos | Se guardan por navegador y equipo. Borrar los datos del sitio también los borra |
| Algo falló sin explicación | Abra el Centro de actividad con Alt + A |

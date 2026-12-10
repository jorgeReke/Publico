# Publico
Depositorio publicos mis proyectos

## GIS Gestión BIOMASA (v4.1)

Tablero web de predios forestales para la gestión de biomasa en la región del Biobío.
Es un único archivo HTML (`index.html`) que funciona en el navegador, sin servidor.

**Ver en línea:** https://jorgereke.github.io/Publico/

### Funciones principales
- Carga de coberturas de predios: shapefile (.zip o archivos sueltos) y KML/KMZ, con reproyección a WGS84 y corrección de codificación (tildes y ñ).
- Mapas base Esri (satélite, satélite con etiquetas, topográfico, calles, gris claro).
- Dashboard: indicadores de superficie, gráficos por categoría, histograma, simbología temática y tabla de atributos.
- Filtros por campo, búsqueda rápida, selección por clic, rectángulo o radio, y exportación a GeoJSON y CSV.
- Distancias: línea recta, ruta por camino (OSRM), medición libre, distancia media de predios a un punto, y origen A con varios destinos para encontrar el más cercano por camino.
- Herramientas de mapa: desplazamiento, medir área, ir a coordenada, mi ubicación, pantalla completa e imprimir.
- Capa **Industria Forestal** (INFOR 2025): Pulpa y Papel, Tableros y Chapas, Aserraderos, Astillas, Postes y Polines; activable por categoría y región.

Fuentes: INFOR, Mapa de la Industria Forestal 2025 (wef.infor.cl). Rutas: OSRM (router.project-osrm.org).

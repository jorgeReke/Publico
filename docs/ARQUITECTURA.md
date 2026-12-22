# Arquitectura técnica

Descripción de `index.html` v6.7.1: cerca de 10.900 líneas, 1,16 MB.

## 1. Principios

1. **Un solo archivo.** Se abre desde GitHub Pages o desde el disco, sin compilar.
2. **Todo en el navegador.** No hay servidor propio. Las excepciones son Earth Engine y el Motor IA, ambos opcionales.
3. **Crecimiento por agregado.** Cada versión suma una sección al final y envuelve funciones existentes, sin reescribir lo anterior.
4. **Ningún valor inventado.** Lo que falta se muestra como «sin datos» y las escenas simuladas se rotulan EJEMPLO.

## 2. Partes del archivo

| Orden | Parte | Contenido |
|---|---|---|
| 1 | Comentario inicial | Novedades por versión e instrucciones |
| 2 | `<head>` | Política de seguridad (CSP), íconos, fuentes y estilos |
| 3 | `<body>` | Barra superior, riel `#rail`, panel `#side` y mapa |
| 4 | Librerías | Seis scripts por CDN con verificación de integridad (SRI) |
| 5 | `#industriaData` | JSON compacto con INFOR 2025: `s` (textos) y `r` (1.207 registros) |
| 6 | Script principal | Un bloque `{ 'use strict'; … }` con las secciones siguientes |

## 3. Secciones del código

Busque el número o el título en los comentarios del archivo. La numeración es histórica y no siempre correlativa.

| Sección | Responsabilidad |
|---|---|
| 0 – 2 | Verificación de librerías, utilidades y estado global `S` |
| 3 – 5 | Sistemas de coordenadas, lectura de archivos y flujo de carga |
| 6 | Mapa, mapas base, estilos, ficha del predio y leyenda |
| 7 – 10 | Filtros, selección, indicadores, gráficos y tabla |
| 11 | Distancias, OSRM y medición. A continuación, INFOR, identificar y dibujo |
| Búsqueda de capas | Interpretación de texto o voz y consulta a catálogos |
| 12 – 13 | Modos del mapa, construcción de la interfaz y eventos |
| Imágenes satelitales | Área, STAC, lectura de COG, índices, estadísticas, cambios y descargas. Incluye radar, Maxar, mosaicos, el asistente de cinco preguntas y 18, relieve y 3D |
| 19 | Módulos, Ejecutivo, Operaciones, IA, usuarios y búsqueda universal |
| 20 | Dynamic World y conexión a Earth Engine |
| 21 | Limpieza por módulo y pestaña |
| 22 | Áreas de trabajo, capas activas, comparador, Asistente GIS, proyectos, exportación y actividad |
| 23 | Reubicación de funciones repetidas |
| 24 | Pérdida de bosque, altura de dosel, mapa de calor y enlace para compartir |
| 25 | Clima en vivo y pronóstico por predio |

## 4. Objetos principales

| Objeto | Guarda |
|---|---|
| `S` | Cobertura cargada: elementos, áreas, centroides, filtros y selección |
| `map` | Mapa de Leaflet |
| `D` y `DRAW` | Distancias y dibujos |
| `IND` | Industria forestal |
| `QS` | Capas buscadas |
| `SAT`, `CMP`, `S1` | Escenas, comparación y radar |
| `DW` | Dynamic World: conexión, área y resultados |
| `OPS`, `OPSD` | Parámetros y datos CSV de Operaciones |
| `ACL` | Usuarios de demostración |
| `TV`, `ACT` | Interfaz v6.4 en adelante y Centro de actividad |
| `FOR`, `CHM`, `HEX` | Pérdida de bosque, dosel y mapa de calor |
| `CLI` | Clima |
| `store` | Acceso a `localStorage` con prefijo `tp4_` |

Las funciones viven dentro del bloque principal. `window.f` no apunta a ellas, salvo por el gancho de pruebas `GISB_TEST`, que solo existe al abrir la página con `#test`.

## 5. Flujos

### Cobertura

```mermaid
flowchart LR
  A[Archivo] --> B[Leer DBF y geometría]
  B --> C[Reproyectar a WGS84]
  C --> D[Validar]
  D --> E[Calcular áreas y centroides una vez]
  E --> F[Mapa, indicadores, filtros y tabla]
```

### Imagen satelital

```mermaid
flowchart LR
  A[Área y fechas] --> B[STAC Earth Search]
  B -- sin escenas legibles --> C[Planetary Computer]
  B --> D[Leer solo el recorte del COG]
  C --> D
  D --> E[Reflectancia y máscara de nubes]
  E --> F[Índices, estadísticas y descargas]
```

### Clima

```mermaid
flowchart LR
  A[GitHub Actions] --> B[actualizar_clima.mjs]
  B -- datos completos --> C[datos/clima]
  B -- falla --> D[Se conservan los datos anteriores<br>y se anota el error]
  C --> E[Panel Clima]
  F[Open-Meteo directo] -- sin archivo, más de 4 h<br>o pronóstico de un predio --> E
```

## 6. Contratos

**Motor IA.** `POST` JSON `{ tarea, pregunta, contexto }` y respuesta `{ texto }`. La tarea `ping` prueba la conexión. La clave del modelo vive en el servicio, nunca en la página.

**Enlace para compartir.** Parámetros después de `#`:

| Parámetro | Significado |
|---|---|
| `v` | Versión del formato (`1`) |
| `ll`, `z` | Centro y zoom |
| `b` | Mapa base: `sat`, `hyb`, `topo`, `street`, `gray`, `none` |
| `m`, `t` | Módulo y pestaña |
| `loss` | Pérdida de bosque, `AAAA-AAAA` |
| `ind`, `chm` | `1` si INFOR o altura de dosel están activas |

Los valores recibidos se validan antes de aplicarse.

**Proyecto.** JSON con `schema`, `version`, vista, mapa base, dibujos, áreas, capas buscadas y selección. Se valida al importar.

## 7. Seguridad

| Medida | Detalle |
|---|---|
| CSP | Scripts solo de la página, unpkg, jsDelivr y cuentas de Google. Permite código en línea, necesario por ser un solo archivo |
| SRI | Las librerías con versión fija se verifican al cargar |
| Textos externos | Se escapan antes de mostrarse; los enlaces se validan |
| CSV | Protección contra fórmulas al abrir en Excel |
| Earth Engine | Permiso de solo lectura; el token queda en memoria |
| Claves | Ninguna en el código. Meteoblue usa un secreto de GitHub |

**Límite conocido:** los roles y licencias son una demostración en el navegador. No deben usarse para proteger información. El diseño del servidor real está en [v6plus/](v6plus/).

## 8. Límites de operación

| Elemento | Límite |
|---|---|
| Cobertura | Diseñada para unos 20.000 polígonos; probada con 11.599 |
| Destinos por ruta | 99 |
| Dynamic World | 20.000 km²; 2.000 km² con índices; 48 meses; 300 predios por tabla |
| Memoria por cálculo nativo de índices | 700 MB estimados |
| Escenas en memoria | 5 |
| Versiones por proyecto | 10 |

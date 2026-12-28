# Esquema del proyecto TerraVista

Versión vigente: **v6.7.2 PLUS** · Actualizado: 28-12-2026 · Prop. Jorge Requena R.

## 1. Ficha

| | |
|---|---|
| Nombre | TerraVista · Inteligencia Territorial (antes «GIS Gestión BIOMASA») |
| Objetivo | Reunir en un visor web la información de predios forestales, imágenes satelitales, industria, logística y clima para apoyar decisiones sobre biomasa |
| Ámbito | Región del Biobío. Acepta coberturas de cualquier zona de Chile |
| Usuarios | Equipos de gestión forestal, abastecimiento y planificación |
| Tipo | Aplicación web estática en un solo archivo HTML (1,16 MB) |
| Dirección | https://jorgereke.github.io/Publico/ |
| Repositorio | https://github.com/jorgeReke/Publico |
| Idioma | Español, con formato numérico chileno |

## 2. Componentes

```mermaid
flowchart LR
  U[Usuario] --> N
  A[(Archivos del usuario<br>SHP, KML, CSV, GeoTIFF)] --> N
  subgraph N [Navegador]
    APP[index.html<br>TerraVista]
    LS[(localStorage<br>preferencias)]
    DB[(IndexedDB<br>proyectos y áreas)]
    APP <--> LS
    APP <--> DB
  end
  subgraph G [GitHub]
    P[Pages<br>publica el sitio]
    ACT[Actions<br>tarea del clima]
    D[(datos/clima)]
    ACT --> D --> P
  end
  P --> APP
  APP --> S[Servicios públicos<br>Esri, Earth Search, Planetary Computer,<br>OSRM, ArcGIS Online, Hansen, Open-Meteo]
  APP -. cuenta Google .-> EE[Google Earth Engine]
  APP -. opcional .-> IA[Motor IA<br>servicio propio]
  OM[Open-Meteo y Meteoblue] --> ACT
```

Las líneas punteadas necesitan configuración del usuario. No hay base de datos ni servidor propio en uso.

## 3. Mapa funcional

```mermaid
flowchart TD
  T[TerraVista] --> E[Ejecutivo]
  T --> O[Operaciones]
  T --> G[GIS]
  T --> A[Asistente]
  T --> C[Clima]
  G --> G1[Explorar<br>Resumen, Tabla, Capas activas]
  G --> G2[Analizar<br>Filtros, Distancias, Imágenes, Dynamic World]
  G --> G3[Comparar]
  G --> G4[Gestionar<br>Dibujo, Proyectos]
  G --> G5[Exportar]
  G --> G6[Configurar<br>incluye Usuarios de demostración]
```

## 4. Archivos del repositorio

| Ruta | Qué es | ¿Se edita a mano? |
|---|---|---|
| `index.html` | Aplicación vigente. Contiene HTML, estilos, código, logotipo y datos INFOR | No: se genera con el script de la versión |
| `README.md` | Presentación del proyecto | Sí |
| `CHANGELOG.md` | Cambios de cada versión desde la v4.0 | Sí, al publicar |
| `INFORME_v4.4.md` | Informe histórico del módulo de imágenes | No |
| `clima/actualizar_clima.mjs` | Descarga y normaliza el pronóstico. Node 20, sin dependencias | Sí |
| `.github/workflows/clima.yml` | Programa la tarea del clima | Sí |
| `datos/clima/openmeteo/*.json` | Un pronóstico por ciudad (10) | No: los escribe la tarea |
| `datos/clima/meteoblue/*.json` | Igual, con Meteoblue. Aún no existe: falta la clave | No |
| `datos/clima/estado.json` | Último intento, último éxito, errores y consumo del cupo | No |
| `docs/*.md` | Documentación vigente | Sí |
| `docs/v6_4/` a `docs/v6_7_2/` | `fuentes/` (código que se agrega) y `pruebas/` de cada versión | Solo al crear una versión |
| `docs/v6_2/` | Documentación y prueba de Dynamic World | No |
| `docs/v6plus/` | Diseño del servidor futuro: 15 tablas con seguridad por fila | Al iniciar esa fase |
| `docs/capturas/` | Pantallas usadas en la documentación | Al cambiar la interfaz |
| `versiones/*.html` | 29 copias de versiones anteriores | No |

Además hay una rama `respaldo-vX` por cada versión publicada desde la v4.3.

## 5. Material fuera del repositorio

La carpeta privada del proyecto guarda lo que no corresponde publicar: datos de prueba, código del servicio de IA, material de marca, capturas y auditorías. Su propio `README.md` describe cada carpeta. La aplicación publicada no depende de ese material.

## 6. Evolución

| Etapa | Fecha | Hito |
|---|---|---|
| v4.0 a v4.7 | 9 al 12-12-2026 | Visor de predios, industria INFOR, dibujo, búsqueda por voz, imágenes satelitales, radar |
| v5.00 a v5.04 | 12-12-2026 | Relieve, vista 3D, resolución nativa |
| v6.0 a v6.2.4 | 12 al 14-12-2026 | Módulos Ejecutivo y Operaciones, auditoría de imágenes, Dynamic World |
| v6.3 y v6.3.1 | 14-12-2026 | Nombre TerraVista y logotipo |
| v6.4 y v6.4.1 | 17-12-2026 | Seis áreas, comparador, Asistente, proyectos |
| v6.5 | 18-12-2026 | Funciones repetidas reunidas en un solo lugar |
| v6.6 | 18-12-2026 | Pérdida de bosque, altura de dosel, mapa de calor, compartir vista |
| v6.7 y v6.7.1 | 21-12-2026 | Clima en vivo y pronóstico por predio |
| **v6.7.2** | 28-12-2026 | Corrección de las capas de OpenStreetMap |

## 7. Pendientes conocidos

| Tema | Qué falta |
|---|---|
| Meteoblue | Crear el secreto `METEOBLUE_API_KEY` y comprobar la primera respuesta real |
| Altura de dosel | Probar con una cuenta real de Earth Engine; solo se probó simulada |
| Motor IA | Probar de punta a punta con una pregunta real |
| Seguridad | Los usuarios son de demostración. La seguridad real exige activar el servidor de `docs/v6plus/` |
| Uso comercial | Confirmar las condiciones de Open-Meteo, Meteoblue y Earth Engine |
| Biomasa en toneladas | Calibrar con parcelas de inventario o LiDAR |
| Compatibilidad | Probar en Firefox, Safari y teléfonos |
| Datos INFOR | Un aserradero de Chanco trae una latitud errónea desde la fuente |

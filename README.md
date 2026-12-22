# TerraVista · Inteligencia Territorial

**Versión vigente: v6.7.1 PLUS** (21-12-2026) · Prop. Jorge Requena R.

**Abrir la aplicación:** https://jorgereke.github.io/Publico/

TerraVista es un visor GIS web para gestionar predios forestales y biomasa en la región del Biobío, Chile. Permite cargar una cobertura de predios, analizarla con filtros, distancias e imágenes satelitales, comparar fechas, cruzarla con la industria forestal y exportar resultados. Es **un único archivo HTML** (`index.html`): funciona en el navegador, sin instalación ni servidor propio.

![TerraVista: resumen de una cobertura de ejemplo](docs/capturas/01_explorar_resumen.png)

*Captura con los 10 predios ficticios de «Datos de ejemplo», sin mapa base.*

## Qué hace

| Módulo | Para qué sirve |
|---|---|
| **GIS › Explorar** | Cargar shapefile, KML o KMZ; ver indicadores, gráficos y tabla; administrar las capas del mapa; buscar capas públicas por texto o voz |
| **GIS › Analizar** | Filtros y selección, distancias y rutas, imágenes Sentinel-2, Landsat y radar con índices de vegetación, cobertura de suelo Dynamic World |
| **GIS › Comparar** | Cortina deslizante, dos mapas sincronizados, análisis multitemporal, cambios, cosecha estimada y series |
| **GIS › Gestionar** | Dibujos, proyectos con versiones y áreas de interés |
| **GIS › Exportar** | GeoJSON, KML, CSV con UTM, GeoTIFF e informe HTML imprimible |
| **GIS › Configurar** | Tema, rendimiento, cachés, atajos, usuarios de demostración |
| **Ejecutivo** | Indicadores de predios, oferta, demanda, plantas cercanas y monitoreo satelital |
| **Operaciones** | Oferta, demanda, abastecimiento, logística, transporte, planificación, escenarios y reportes |
| **Asistente** | Peticiones en lenguaje natural con plan previo, cinco preguntas rápidas y Motor IA opcional |
| **Clima** | Pronóstico de 10 ciudades de Chile y del predio que se pinche |

## Empezar en un minuto

1. Abra https://jorgereke.github.io/Publico/ en Chrome o Edge.
2. Presione **Datos de ejemplo** para probar con 10 predios ficticios, o **Cargar cobertura** para usar su archivo (`.zip` con shapefile, archivos sueltos, `.kml` o `.kmz`).
3. Pinche un predio para ver su ficha y recorra las seis áreas del módulo GIS.

El paso a paso completo está en el [manual de usuario](docs/MANUAL_USUARIO.md).

## Qué funciona directo y qué necesita configuración

| Función | Requisito | Estado al 22-12-2026 |
|---|---|---|
| Coberturas, filtros, distancias, dibujo, proyectos y exportación | Ninguno | Disponible |
| Imágenes Sentinel-2, Landsat y radar; pérdida de bosque; relieve | Internet | Disponible |
| Clima con Open-Meteo | Internet | Disponible; el repositorio lo renueva solo |
| Clima con Meteoblue | Secreto `METEOBLUE_API_KEY` en GitHub | Falta la clave |
| Dynamic World y altura de dosel | Cuenta Google, proyecto Cloud registrado en Earth Engine y Client ID | Cada usuario conecta la suya |
| Motor IA (pregunta libre) | Servicio propio publicado por el usuario | Opcional; el Asistente funciona sin él |
| Usuarios, roles y licencias | Servidor con autenticación | **Solo demostración: no protege datos** |

## Privacidad

Los archivos que se cargan se procesan en el navegador y **no se suben a ningún servidor**. Algunas herramientas consultan servicios externos y les envían lo mínimo para responder, como el recuadro del área o las coordenadas de un punto. El detalle por servicio está en [Datos y servicios](docs/DATOS_Y_SERVICIOS.md#qué-sale-del-navegador).

## Limitaciones importantes

- El indicador de biomasa (IBI), el estrés hídrico, la clasificación y la cosecha son **estimaciones heurísticas sin calibrar en terreno**. No reemplazan un inventario ni son una medición oficial.
- Las rutas usan el servidor público de demostración de OSRM, sin garantía de disponibilidad.
- Las pruebas automatizadas se hicieron en Chrome. Firefox, Safari y teléfonos no están verificados.
- Varios servicios gratuitos **no permiten uso comercial** en su modalidad libre. Revise [licencias y condiciones](docs/DATOS_Y_SERVICIOS.md#licencias-y-condiciones-de-uso) antes de usar la aplicación en una empresa.

## Documentación

| Documento | Contenido |
|---|---|
| [Esquema del proyecto](docs/ESQUEMA_PROYECTO.md) | Objetivo, componentes, carpetas, archivos y estado |
| [Manual de usuario](docs/MANUAL_USUARIO.md) | Cómo usar cada módulo |
| [Arquitectura](docs/ARQUITECTURA.md) | Cómo está hecha la aplicación por dentro |
| [Metodología](docs/METODOLOGIA.md) | Fórmulas, umbrales y límites de cada cálculo |
| [Datos y servicios](docs/DATOS_Y_SERVICIOS.md) | Fuentes, formatos, plantillas CSV, privacidad y licencias |
| [Desarrollo y publicación](docs/DESARROLLO_Y_PUBLICACION.md) | Compilar, probar, versionar, publicar y volver atrás |
| [Historial de cambios](CHANGELOG.md) | Qué cambió en cada versión |
| [Versiones anteriores](versiones/README.md) | Copias que se pueden abrir en línea |

El [índice de docs](docs/README.md) incluye también los documentos técnicos de cada versión.

## Estructura del repositorio

```text
Publico/
├── index.html              Aplicación vigente (la que publica GitHub Pages)
├── README.md               Este archivo
├── CHANGELOG.md            Historial de cambios
├── INFORME_v4.4.md         Informe histórico del módulo de imágenes
├── clima/                  Script que descarga el pronóstico
├── datos/clima/            Pronósticos guardados (se renuevan solos)
├── docs/                   Documentación, fuentes y pruebas por versión
├── versiones/              Copias completas de versiones anteriores
└── .github/workflows/      Tarea programada del clima
```

## Créditos y derechos

TerraVista es propiedad de Jorge Requena R. El repositorio no declara una licencia de código abierto: que sea público no autoriza por sí solo a reutilizar el código. Los datos, imágenes y librerías de terceros conservan sus propias licencias, resumidas en [Datos y servicios](docs/DATOS_Y_SERVICIOS.md).

Hasta la v6.2.4 la aplicación se llamó «GIS Gestión BIOMASA».

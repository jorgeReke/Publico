# GIS Gestión BIOMASA v6.2 PLUS · Pestaña «Dynamic World»

Prop. Jorge Requena R. · 2026-12-13

Archivo: `tablero/gis_gestion_biomasa_v6_2.html` (se construyó sobre la v6.1 PLUS; la v6.1 y la v6.0.1 no se modificaron).
Fuentes: `tablero/v6_2/` (`dw_panel.html`, `dw.css`, `dw.js`, `patch62.py`, `e2e62.js`).

## 1. Cómo llega Dynamic World al navegador (y qué se necesita)

Google Dynamic World V1 (`GOOGLE/DYNAMICWORLD_V1`) **solo se distribuye a través de Google Earth Engine**. No hay teselas, COG ni STAC públicos que una página web pueda leer sin cuenta: Planetary Computer y Earth Search no lo publican, y la API de Earth Engine pide una credencial OAuth para cada consulta (lo comprobamos: responde 401 sin token).

La única vía real desde un HTML estático es la **API JavaScript oficial de Earth Engine con el OAuth de cada usuario**:

| Requisito | Quién lo hace | Detalle |
|---|---|---|
| Proyecto Google Cloud con la Earth Engine API habilitada | Koke (una vez) | console.cloud.google.com |
| Registro del proyecto en Earth Engine | Koke (una vez) | code.earthengine.google.com/register. En una empresa el uso es **comercial** y tiene costo; investigación, educación u ONG = no comercial con cuota limitada |
| OAuth Client ID de tipo «Aplicación web» | Koke (una vez) | Orígenes autorizados de JavaScript: `https://jorgereke.github.io` (y `http://localhost:8000` para pruebas locales) |
| Pantalla de consentimiento OAuth con usuarios de prueba | Koke | Cuentas Google que usarán el tablero |
| Cuenta Google con acceso a Earth Engine y al proyecto | Cada usuario | Inicia sesión desde la pestaña |

- El ID del proyecto y el Client ID **no son secretos** (Google los publica en el navegador). Se ingresan en la pestaña y se guardan solo en ese navegador. No van al repositorio.
- El tablero pide permiso de **solo lectura** (`earthengine.readonly`). El token queda en la memoria de la pestaña; «Desconectar» lo borra. No se guardan contraseñas ni tokens.
- **No funciona con el archivo abierto desde el disco** (`file://`): Google rechaza ese origen. Usar GitHub Pages o `http://localhost`.
- La librería `@google/earthengine@1.7.56` (≈350 KB) se descarga desde jsDelivr **solo al conectar**, con verificación de integridad SRI. La CSP agrega solo `https://accounts.google.com` (Google Identity Services, que usa la librería para el inicio de sesión).

**Sin conexión la pestaña no calcula ni muestra ningún valor.** No hay datos de ejemplo.

## 2. Funcionalidades (las 15 pedidas)

| # | Pedido | Cómo quedó | Rótulo |
|---|---|---|---|
| 1 | Área de interés | Vista del mapa, predio(s) seleccionado(s) (varios = unión, hasta 2.000), polígono dibujado, área de la pestaña Imágenes, archivo GeoJSON. Muestra superficie total, bounding box, coordenadas del centroide, los dos períodos y la **fecha real** de las imágenes usadas (primera y última, y cuántas). Máximo 20.000 km² | — |
| 2 | Capa Dynamic World | 9 clases oficiales (nombre en español e inglés, colores oficiales). Leyenda dinámica con ha y % de cada clase cuando hay estadísticas. Clases activables una a una (y atajos: todas, ninguna, solo forestal). Teselas de Earth Engine en Leaflet, con transparencia | — |
| 3 | Probabilidad | Clase dominante; clase sombreada por probabilidad; nivel de confianza en 5 niveles (Muy baja 0–0,2 … Muy alta 0,8–1); probabilidad de una clase elegida. «Consultar píxel» da las 9 probabilidades de un punto. Superficie del área por nivel de confianza y probabilidad media | Confianza del modelo, no exactitud de terreno |
| 4 | Estadísticas por predio | ha y % de árboles, cultivos, matorral, suelo desnudo, construido y agua (más pastizal, vegetación inundada, nieve). Torta y barras. Tabla con una fila por predio (hasta 300) | — |
| 5 | Evolución temporal | Fecha inicial y final definen un período inicial y uno final (ventana de 15 a 365 días, 90 por defecto). Tabla con Δ ha y Δ %, gráfico por categoría, ver cada período o alternarlos en el mapa cada 1,5 s | — |
| 6 | Detección de cambios | Pérdida y ganancia arbórea, expansión agrícola, nuevas superficies construidas, suelo expuesto, áreas recuperadas y posibles caminos nuevos. ha, % del área y polígonos (activables por categoría, con ficha) | Sin calibrar |
| 7 | Cosecha forestal | DW (probabilidad de árboles) + NDVI, EVI, GCI y MSAVI mensuales de Sentinel-2 (máscara Cloud Score+). Cosecha probable, confirmada y recuperación postcosecha; superficie, fecha estimada (mes) e intensidad (leve, moderada, fuerte) | **Estimación sin calibrar** |
| 8 | Estado de biomasa | Índice 0–1 = 0,40 × árboles DW + 0,25 × NDVI + 0,20 × EVI + 0,15 × NDMI; 5 niveles, tendencia, variación entre períodos y alertas | **Estimación sin calibrar** (no son toneladas) |
| 9 | Estrés hídrico | Sobre la vegetación DW: leve (NDMI < 0,2), moderado (< 0,1), severo (< 0 y EVI < 0,25); umbrales editables; superficies | **Estimación sin calibrar** |
| 10 | Series temporales | Árboles, cultivos, agua, matorral y suelo desnudo por mes (moda mensual), en ha o en % del área con dato. Los meses sin imágenes quedan como huecos. PNG, CSV, JSON | — |
| 11 | Panel ejecutivo | Cobertura forestal actual, variación anual (mismo período del año anterior), ha cosechadas, ha recuperadas, ha «plantadas» (= ganancia arbórea; DW no distingue plantación de regeneración), riesgo de pérdida (heurístico), estado de biomasa. «Actualizar panel» calcula lo que falte; lo no calculado dice «sin datos» | Heurístico donde corresponde |
| 12 | Exportaciones | CSV, JSON, GeoJSON (área + polígonos de cambio y cosecha), PNG del mapa (generado por Earth Engine), PDF (reporte con gráficos por el cuadro de impresión), GeoTIFF de clases a 10 m (límite de Earth Engine ≈32 MB) | Avisos incluidos |
| 13 | Rendimiento | Caché local (memoria + localStorage, 7 días, 60 resultados); carga diferida de la librería y de las teselas; procesamiento por teselas (áreas > 400 km² en celdas, 3 a la vez, con avance parcial); polígonos limitados a 1.500 y simplificados; botón «Liberar caché y capas»; «Cancelar» | — |
| 14 | Seguridad | Validación de ID de proyecto, Client ID, fechas (calendario real, 2015-06-27 a hoy), parámetros numéricos, GeoJSON (tipos, rangos lon/lat, anillos cerrados, ≤ 100.000 vértices, ≤ 10 MB), URL (solo `https://earthengine.googleapis.com`), área (0,1 ha a 20.000 km²). Todo texto se escapa. SRI en la librería | — |
| 15 | Entregables | Pestaña integrada, documentación (este archivo), 75 casos de prueba, ayuda contextual («? Ayuda» en cada sección, ayuda completa y «Qué puede y qué no puede hacer») | — |

### Reglas de los análisis (para auditar)

- **Período**: todas las imágenes Dynamic World del período sobre el área. Clase = moda de `label`; probabilidades = promedio.
- **Cambios**: solo píxeles con probabilidad de la clase dominante ≥ umbral (0,5) en **ambos** períodos. Recuperadas = suelo desnudo o construido → árboles, pastizal, vegetación inundada, cultivos o matorral. Las hectáreas cuentan todos los píxeles (las categorías pueden superponerse); los polígonos, manchas de ≥ 10 píxeles. Posible camino = polígono nuevo de suelo o construido con ancho medio (2·A/P) < 25 m, compacidad 4πA/P² < 0,12 y ≥ 0,05 ha. A 10 m un camino forestal angosto puede no verse.
- **Cosecha**: serie mensual entre las fechas (máximo 48 meses, mínimo 6 meses con S2 y DW). Bosque inicial = probabilidad de árboles ≥ 0,5 en los 3 primeros meses con datos. Probable = caída de NDVI ≥ 0,20 respecto de la base y al menos 2 de EVI, GCI y MSAVI caen ≥ 25 %, después de la base. Confirmada = además la probabilidad de árboles de DW en el mes del mínimo es < 0,3. Recuperación = el NDVI de los 3 últimos meses con datos recuperó ≥ 50 % de la caída. Fecha estimada = mes del NDVI mínimo. Intensidad: leve 0,20–0,30, moderada 0,30–0,45, fuerte ≥ 0,45.
- **Biomasa**: escalas NDVI 0,2–0,9, EVI 0,1–0,7, NDMI −0,1–0,5. Superficie evaluada = píxeles arbolados (clase árboles o probabilidad ≥ 0,3) en algún período. Tendencia: Δ > +0,05 aumenta, < −0,05 disminuye. Alertas: baja ≥ 0,05; ≥ 40 % en Bajo o Muy bajo; cosecha detectada; estrés severo ≥ 5 %.
- **Riesgo de pérdida** (panel): (pérdida arbórea + cosecha probable + estrés severo) / bosque actual: < 2 % bajo, 2–8 % medio, > 8 % alto.
- **Escala**: 10 m hasta 5.000 km² (20 m más allá). Con índices Sentinel-2: 10 m hasta 200 km², 20 m hasta 800 km², 30 m hasta 2.000 km² (máximo). Se puede fijar a mano.

## 3. Limitaciones (dichas en la propia pestaña)

- Sin Earth Engine no hay resultados. Cada usuario necesita su cuenta; el uso comercial cuesta.
- Dynamic World tiene ~2–5 días de retraso y huecos por nubes; la exactitud global publicada es cercana al 73 %.
- No distingue plantación de bosque nativo ni especies.
- Cosecha, biomasa y estrés son heurísticos con umbrales fijos: no reemplazan inventario ni registros de faena. Biomasa en t/ha requiere calibrar con parcelas o LiDAR.

## 4. Casos de prueba (`v6_2/e2e62.js`, resultado en `v6_2/resultado_prueba.json`)

Chrome sin cabeza, librerías servidas desde los paquetes npm con SRI. **Earth Engine está simulado**: no hay credenciales en esta prueba. Un Proxy recorre todas las expresiones (incluidas las funciones dentro de `.map`) y un simulador devuelve resultados de forma conocida. Así se prueban la interfaz, la validación, los cálculos del lado del navegador, la integración y las exportaciones. **Los cálculos dentro de Earth Engine no se probaron con datos reales**: eso queda para la primera conexión con el proyecto de Koke (ver §5).

Resultado: **75 de 75 casos OK**. Las capturas `02` a `04b` de esta carpeta muestran **valores simulados** de la prueba, no datos reales.

| Grupo | Casos |
|---|---|
| Regresión | R1 versión y «Prop. Jorge Requena R.»; R2 las 7 pestañas anteriores + Dynamic World; R3 datos de ejemplo; R4 cada pestaña abre su panel; R5 asistente de Imágenes v6.1 intacto |
| Honestidad | H1 sin conexión no calcula ni muestra valores; H2 panel con 7 «sin datos» |
| Seguridad | S1 proyecto; S2 Client ID; S3 URL; S4 fechas; S5 números; S6 GeoJSON; S7–S8 conexión con datos inválidos; S9 CSP |
| Conexión | C1 estado y prueba de catálogo; C2 solo proyecto y Client ID guardados |
| Área | A1 3 predios con superficie, bbox, coordenadas, períodos; A2 fecha real de imágenes; A3 polígono dibujado; A4 cambiar área borra resultados; A5 GeoJSON; A6 GeoJSON inválido; A7 > 20.000 km² rechazada |
| Capa y probabilidad | L1 teselas en el mapa; L2 clase desactivada = máscara; L3 4 representaciones; Q1 píxel; Q2 confianza en 5 niveles |
| Estadísticas | E1 seis superficies; E2 gráficos; E3 leyenda dinámica; E4 tabla por predio |
| Evolución y cambios | T1 Δ; T2–T3 alternar; X1 7 categorías; X2 polígonos; X3 posible camino; X4 rótulo |
| Cosecha, biomasa, estrés | K1–K4; B1–B3; W1–W2 |
| Series y panel | Z1–Z3; D1–D2 |
| Exportaciones | X5 CSV; X6 JSON; X7 GeoJSON; X8 PNG; X9 PDF; X10 GeoTIFF |
| Rendimiento | P1 caché; P2 36 teselas en 12.206 km²; P3 límite de índices; P4 cancelar; P5 liberar |
| Ayuda | U1 por sección; U2 completa |
| Código | M1 funciones dentro de `.map` sin errores; M2 sin errores de página, CSP ni SRI |
| Librería real | G1 Earth Engine 1.7.56 carga con SRI bajo la CSP; G2 sin cuenta queda «sin conectar» y explica el paso siguiente |

Además se verificó que todos los métodos de Earth Engine usados existen en la API oficial (lista de nombres de funciones).

## 5. Primera prueba real (cuando Koke tenga proyecto y Client ID)

1. Publicar la v6.2 en GitHub Pages (con su visto bueno) o abrirla en `http://localhost:8000`.
2. Pestaña Dynamic World → ingresar proyecto y Client ID → «Conectar con Google». Debe decir «Conectado» y cuántas imágenes hay en los últimos 60 días sobre Los Ángeles.
3. Elegir un predio conocido con cosecha reciente → «Definir área» → Fecha inicial hace 2 años.
4. Probar en orden: «Mostrar capa», «Calcular superficies», «Detectar cambios», «Detectar cosecha». Comparar con lo que se sabe del predio.
5. Si algo falla, el mensaje de Earth Engine aparece completo; enviarlo para corregir.

# Metodología de cálculo

Fórmulas y umbrales de la v6.7.1, tomados del código. Los resultados satelitales son **estimaciones heurísticas con umbrales fijos, sin calibración de terreno**, salvo que se indique otra cosa.

## 1. Superficie y distancia

| Cálculo | Método | Observación |
|---|---|---|
| Superficie y perímetro | Turf.js, geodésico esférico sobre WGS84 | Comparado con el elipsoide WGS84: superficie entre +0,05 % y −0,13 % según latitud; longitud entre −0,21 % y −0,26 % |
| Distancia entre inicio y llegada | Turf.js, esférica, como valor principal | Al lado se informa la distancia sobre el elipsoide WGS84 (Vincenty), que es la más exacta |
| Distancia por camino | OSRM, perfil de automóvil | Depende de la red de OpenStreetMap; no considera restricciones de camiones |
| Distancia media a un punto | Media, media ponderada por superficie, mediana, mínimo y máximo | Se mide al punto interior, centroide o borde |

En coberturas de más de 300.000 vértices, el mapa dibuja una copia simplificada (tolerancia de 0,5 m). Los cálculos siempre usan la geometría original.

## 2. Índices de vegetación

B = azul, G = verde, R = rojo, N = infrarrojo cercano, S1 y S2 = infrarrojo de onda corta (1,6 y 2,2 µm), en reflectancia.

| Índice | Fórmula | Uso |
|---|---|---|
| NDVI | (N − R) / (N + R) | Vigor general |
| EVI | 2,5 (N − R) / (N + 6R − 7,5B + 1), limitado a [−1, 1] | Vegetación densa |
| GCI | N / G − 1, limitado a [−1, 20] | Clorofila |
| MSAVI | [2N + 1 − √((2N + 1)² − 8(N − R))] / 2 | Plantación joven |
| SAVI | 1,5 (N − R) / (N + R + 0,5) | Suelo expuesto |
| NDMI | (N − S1) / (N + S1) | Humedad del follaje |
| NBR | (N − S2) / (N + S2) | Incendio y cosecha |

Con «Enmascarar nubes» activo se descartan los píxeles marcados como nube o sombra (SCL en Sentinel-2, QA en Landsat).

## 3. Indicador integrado de biomasa (IBI)

```text
IBI = 0,40 · n(EVI / 0,9) + 0,30 · n(NDVI / 0,9) + 0,20 · n(GCI / 8) + 0,10 · n((NDMI + 0,2) / 0,8)
n(x) limita x al rango 0 a 1
```

| IBI | Categoría |
|---|---|
| < 0,2 | Muy baja |
| 0,2 – 0,4 | Baja |
| 0,4 – 0,6 | Media |
| 0,6 – 0,8 | Alta |
| ≥ 0,8 | Muy alta |

Es un valor **relativo, no son toneladas**. Desde la v6.5, Dynamic World usa la misma fórmula sobre la superficie arbolada (clase árboles o probabilidad ≥ 0,3).

**Biomasa en t/ha:** solo se calcula si el usuario ingresa los coeficientes `a` y `b` de su inventario: `t/ha = a + b · NDVI`. Si no define otros valores, es 0 bajo NDVI 0,3 y el rango total es ± 30 %.

## 4. Estrés hídrico

| Categoría | Imágenes satelitales (NDVI ≥ 0,3) | Dynamic World (umbrales editables) |
|---|---|---|
| Sin estrés | NDMI ≥ 0,2 | NDMI ≥ 0,2 |
| Leve | 0,1 ≤ NDMI < 0,2 | NDMI < 0,2 |
| Moderado | 0 ≤ NDMI < 0,1 | NDMI < 0,1 |
| Severo | NDMI < 0 | NDMI < 0 y EVI < 0,25 |

En Imágenes, si EVI < 0,2 la categoría sube un nivel. Como las reglas difieren, no compare superficies de estrés entre ambos módulos.

## 5. Clasificación temática simple

NDWI = (G − N) / (G + N). Agua si NDWI > 0,05 y NDVI < 0,2. El resto según NDVI: suelo desnudo o urbano (< 0,2), vegetación escasa (0,2 – 0,4), moderada (0,4 – 0,6) y densa (≥ 0,6).

## 6. Cambios y cosecha

**Cambio entre dos escenas:** Δ = después − antes. Se cuenta pérdida con Δ ≤ −0,1 y ganancia con Δ ≥ +0,1. Para GCI el umbral es ± 1,0.

**Áreas cosechadas, Imágenes.** Un píxel debe cumplir todo:

- NDVI inicial ≥ 0,5
- ΔNDVI ≤ −0,20
- ΔNBR ≤ −0,15
- ΔEVI ≤ −0,10

Se descartan manchas menores a 0,5 ha. La superficie se calcula con los píxeles; el contorno es aproximado. La fecha estimada es el punto medio entre ambas escenas.

**Cosecha, Dynamic World.** Usa series mensuales de hasta 48 meses. Es *probable* si el NDVI cae 0,20 o más y al menos dos de EVI, GCI y MSAVI caen 25 % o más. Es *confirmada* por el modelo si además la probabilidad de árboles baja de 0,3. No equivale a una confirmación en terreno. Las reglas completas están en la [documentación de Dynamic World](v6_2/DOCUMENTACION_v6_2.md).

Un incendio, una plaga o una nube no detectada pueden parecer cosecha.

## 7. Radar Sentinel-1

| Medida | Definición |
|---|---|
| VV y VH | Retrodispersión en dB, con filtro de 3 × 3 píxeles |
| RVI | 4 · VH / (VV + VH) |
| Cambio | ΔVH ≤ −3 dB como posible pérdida de estructura; ≥ +3 dB como aumento |

La lluvia y la humedad del suelo alteran los valores. Compare escenas de la misma órbita.

## 8. Capas forestales y relieve

- **Pérdida de bosque:** Hansen/UMD v1.13, 30 m, 2001–2025. Las hectáreas se leen del GeoTIFF original. Mide pérdida de cobertura arbórea por cualquier causa, incluida la cosecha normal de plantaciones.
- **Altura de dosel:** Meta y WRI, 1 m. Se resume en media, percentiles 50, 90 y 95, y hectáreas por clase.
- **Relieve:** en Chile proviene de un modelo de superficie de unos 30 m. Sobre bosques representa la copa, no el suelo.

## 9. Operaciones

| Indicador | Cálculo |
|---|---|
| Oferta | Σ superficie × rendimiento × aprovechamiento |
| Cobertura de la demanda | Oferta ÷ demanda mensual, en meses |
| Plantas en el radio | Plantas INFOR a esa distancia o menos, en línea recta, de algún predio activo |
| Producción declarada | Suma de los rangos que publica INFOR; no es demanda de biomasa |
| Costo de transporte | Σ toneladas × distancia recta × factor de camino × tarifa por ton·km |
| Viajes | Σ toneladas del predio ÷ capacidad del camión, redondeado hacia arriba por predio |

Rendimiento, factor, tarifa y capacidad los ingresa el usuario. Si falta alguno, el indicador dice «sin datos».

## 10. Cómo citar un resultado

Indique fuente, fecha de la escena, área, índice y la frase «estimación sin calibrar». El informe de la pestaña Exportar incluye esos datos.

# Comprobaciones hechas después

**Son del modelo 4.** El modelo 5 ya lleva el arreglo de las compras a medias, y la bolsa con todos comprando al azar forma parte ahora del experimento 7. Se guardan porque explican qué se corrigió y por qué.

Simulaciones que se repitieron al revisar los experimentos, cuando ya se conocían los resultados. Los números, semilla a semilla, están en `numeros.json`.

- **Compras a medias.** Los inversores de stop-loss y FOMO pierden en su siguiente revisión las compras que no se han completado. `compras-a-medias.diff` es el arreglo con el que se repitieron partes de los experimentos 3, 7 y 8. **No está puesto en el
  programa:** cambia los resultados y obliga a repetirlo todo. Para probarlo, en una copia del repositorio: `git apply experimentos/comprobaciones/compras-a-medias.diff` y lanzar otra vez esas variantes.
- **Las mismas noticias, con todos comprando al azar** (experimento 7). Son las diez bolsas del experimento con `evolucion.control` en `ligaMonos`; `sn.monos`, además, con `economia.prima` y `economia.rachas` a cero.

Qué cambia y qué no, en la descripción de cada experimento.

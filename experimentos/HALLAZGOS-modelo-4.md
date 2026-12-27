# Hallazgos

Lo que se ha visto en los experimentos hechos hasta ahora, con su cifra y su límite. Lo ha escrito Claude, que también ha hecho el programa y los experimentos. **Sin revisar por el autor.**

Todo lo que sigue pasa **en una bolsa inventada**. No predice la de verdad y no es un consejo de inversión. Entre paréntesis va el intervalo del 95 %: lo que puede variar la cifra por la suerte de las bolsas simuladas.

## Las cuatro preguntas

### ¿Qué estrategia es mejor?

**Comprar unas cuantas empresas y no tocarlas.** Es la única de las 25 que le gana al índice sin que parezca suerte: 0,74 puntos más al año (0,50 a 0,97). **Pero no es porque sepa elegir:** una copia de la bolsa entera, sin tocarla, también le gana, por 0,6. La ventaja parece salir de cómo se calcula el índice y de que esta bolsa premia a las empresas baratas más del doble que la real. No se sabe si seguiría ganando con mucha más gente haciendo lo mismo. *(Hallazgos 3 a 7)*

### ¿Hay crashes? ¿Por qué?

**Sí, y hacen falta dos cosas a la vez: noticias fuertes que llegan de fuera e inversores que siguen estrategias.** Con todo puesto hay 32,5 por siglo en bolsas de 20 años (23 a 40,5) y 17,6 en bolsas de 50 (15,4 a 20,0). Sin las noticias que más mueven los precios quedan 7,5. Con las mismas noticias y todos comprando al azar, 2,5. **No se sabe qué parte de lo que hacen los inversores es la que cuenta:** ni el crédito, ni la moda, ni las ventas automáticas, ni los cambios de tipos, ni las quiebras lo explican por separado, y tampoco está claro que lo hagan juntos. Y las noticias las pone el programa: que hagan falta no es un descubrimiento. *(Hallazgos 8 a 10)*

### ¿Qué papel tiene el banco central en las burbujas?

**Con este modelo no se puede saber.** Con los tipos 2 puntos por debajo de lo que toca la mitad del tiempo, y con rescates, las empresas valen un 7 % más, pero el precio solo sube un 0,9 % (0,1 a 1,6). No sale burbuja. Eso no absuelve al banco central: esta bolsa tarda meses en reaccionar a los tipos, cuando la real lo hace el mismo día, y en el modelo hay algo sin explicar que contrarresta la subida. *(Hallazgos 11 y 12)*

### ¿Qué pesa más, la moda o el banco central?

**Para las burbujas, no se sabe.** Con las cantidades probadas de partida, ninguno de los dos llega a los 3 puntos que se fijaron como mínimo. Con mucha moda la respuesta cambia según a qué se llame burbuja. Además, los inversores con FOMO (el miedo a quedarse fuera) eran uno de cada cuatro, pero tenían entre el 5 y el 1 % del dinero: no se ha probado qué pasa cuando tienen mucho. **Para los crashes, la moda, pero solo si es muchísima:** con un 40 % de inversores FOMO hay 17 más por siglo (9 a 25). Con un 25 %, los mismos. El dinero barato no añade. *(Hallazgos 11 a 13)*

## Lo que hay que saber del modelo antes de creerse nada

**1. Se parece a una bolsa en parte.** De 17 rasgos típicos, la bolsa de en medio los cumple todos, pero solo 2 de las 20 bolsas los cumplen a la vez. Y 13 de los 17 salen también cuando todos compran al azar.

- *De dónde sale:* [experimento 1](01-se-parece-a-una-bolsa/), veinte bolsas de 50 años.
- *Límite:* once de los rasgos se usaron para ajustar el modelo. Que los días agitados vengan juntos está puesto desde fuera, en las noticias: no lo explica.

**2. Hay un rasgo que no estaba en la lista y no se cumple: el índice tiene inercia.** De un día a otro se mueve como el de Estados Unidos (13,9 % y 14,7 % al año). De un año a otro, bastante más (21,6 % y 16,3 %), porque las subidas y las bajadas se encadenan durante semanas. Cada mes se parece al anterior en 0,23 (0,18 a 0,31 en ocho bolsas); en la real, casi nada (de −0,04 a 0,09).

- *De dónde sale:* ocho bolsas de 40 años y los datos diarios de Kenneth French desde 1926. Se miró después de hacer los experimentos. Las cuentas, en `datos/inercia.mjs`.
- *A qué afecta:* ayuda a las estrategias que siguen la tendencia del índice y perjudica a las que compran lo que cae. También puede alargar las caídas. No se sabe de dónde viene; sigue ahí sin las noticias que más mueven los precios.

## Estrategias

**3. Siempre hay un ganador, aunque todos hagan lo mismo.** En 19 de 20 bolsas, el mejor de 25 grupos que compran al azar ganó al índice. Por suerte puede sacarle hasta 0,30 puntos al año (0,25 a 0,33): ese es el listón que tiene que pasar una estrategia para decir que es buena.

- *De dónde sale:* [experimento 2](02-liga-de-monos/), veinte bolsas de 50 años.
- *Límite:* el listón es de esta bolsa. Con estrategias que acaban con pocos inversores, como el momentum, la suerte pesa más.

**4. Comprar y mantener gana al índice por 0,74 puntos al año** (0,50 a 0,97), y es la mejor en 16 de las 20 bolsas. Aguanta en las diez variantes de las reglas que se probaron.

- *De dónde sale:* [experimento 3](03-que-estrategia-es-mejor/), veinte bolsas de 50 años.
- *Límite:* por qué gana se miró después de ver los resultados. Es una explicación que encaja, no una prueba.

**5. Indexarse se queda 0,63 puntos por detrás del índice** (0,49 a 0,80), que no paga gastos, y le saca 0,66 al que compra al azar (0,46 a 0,86).

- *Límite:* **el fondo índice pierde aquí 0,30 puntos al año porque invierte un día tarde lo que entra.** Hay que sumárselos al compararlo con cualquiera que no use ese fondo. Con ellos, comprar y mantener le sigue ganando (1,07 en vez de 1,37).

**6. Comprar barato (*value*) no gana con las reglas normales.** El PER se queda 0,80 puntos por detrás del índice (0,60 a 1,03). Frente a indexarse parece un empate (−0,17), pero al devolverle al fondo esos 0,30 puntos, **pierde** (−0,47; −0,71 a −0,24). Si todos leen igual las noticias y las olvidan enseguida, gana al índice por 0,45 (0,30 a 0,61).

- *Límite:* **el premio a lo barato es exagerado en este modelo.** La cuarta parte más barata rinde 5,3 puntos más que el índice y la más cara, 6,6 menos: casi 12 puntos entre las dos. En Estados Unidos, entre 1952 y 2025, unos 5 entre la quinta parte más barata y la más cara. Aun con eso a favor, el PER no gana, porque
  más de la cuarta parte de su dinero está parado, esperando.

**7. Momentum, growth, calidad, baja volatilidad y varios factores a la vez pierden contra el índice; FOMO, stop-loss y medias móviles se arruinan.** Las primeras pierden entre 2,5 y 4,3 puntos al año, y las otras tres, entre 7,7 y 10,1. En más de la mitad de las bolsas no queda nadie con las tres últimas.

- *Límite:* se mezcla lo que eligen con el dinero que tienen parado, que en las tres últimas suele ser más de la mitad. En la bolsa real, el momentum ha dado buenos resultados en muchas épocas: que aquí pierda puede decir más del modelo que del momentum.
- *Un fallo del programa* hacía que stop-loss y FOMO perdieran compras a medias. Corregido, pierden todavía más.

## Crashes

**8. Sin noticias fuertes casi no hay crashes, y sin estrategias tampoco.**

| Qué hay | Crashes por siglo, en bolsas de 20 años |
|---|---|
| Noticias y estrategias | 32,5 (23 a 40,5) |
| Estrategias, sin las noticias que más mueven los precios | 7,5 (3 a 12,5) |
| Estrategias, sin ninguna noticia | 0 |
| Las mismas noticias, y todos comprando al azar | 2,5 (0,5 a 5) |

- *De dónde sale:* [experimento 7](07-por-que-hay-crashes/), diez bolsas (cinco sin ninguna noticia). El experimento 1 dice lo mismo con otras veinte: 17,6 crashes por siglo con estrategias y 2,2 al azar, en 50 años.
- *Límite:* la última fila se añadió después de ver los resultados. Los crashes van a menos con los años, así que la cifra depende de cuántos se miren.

**9. No se ha podido señalar a un culpable dentro.** Al quitar a la vez el crédito, la moda, las ventas automáticas, los cambios de tipos y las quiebras desaparecen 10 crashes por siglo de 32,5 (4,5 a 15), y los que quedan caen unos 6 puntos menos (3 a 10). Por separado, ninguna de las cinco pasa la prueba cuando se tiene en cuenta que se han hecho quince comparaciones. **Y ni siquiera las cinco juntas son seguras:** corregido un fallo del programa, quitarlas todas evita solo 3,5 (−1,5 a 8,5), que no se distingue de cero.

- *Límite:* lo que falta por explicar es la mayor parte: los crashes necesitan a los inversores (hallazgo 8), pero no se sabe qué hacen para traerlos.

**10. Con las mismas noticias y la misma gente, el crash casi siempre vuelve.** Se repitieron 12 crashes desde tres meses antes. Con las mismas noticias volvieron el 86 % de las veces; con noticias nuevas, el 23 % (15 a 35).

- *Límite:* son 12 crashes de solo cinco bolsas, y en una de ellas volvieron solo el 40 % de las veces. En las repeticiones los inversores siguen con sus mismas estrategias: no quiere decir que dé igual lo que hagan.

## Moda y banco central

**11. Ni la moda ni el dinero barato llegaron a hinchar las burbujas 3 puntos con las cantidades de partida.** Con la medida principal, las dos las bajan: −3,2 la moda (−4,4 a −2,2) y −2,5 el dinero barato (−3,0 a −1,9).

- *De dónde sale:* [experimento 8](08-moda-o-banco-central/), quince bolsas de 20 años.
- *Límites:* los inversores FOMO tenían entre el 5 y el 1 % del dinero. La prueba de control no salió limpia. Y con un 40 o un 50 % de inversores FOMO, una de las tres medidas de burbuja sí pasa de 3 puntos: 3,5 (2,1 a 5,0) y 4,2 (2,7 a 5,6).

**12. La bolsa simulada responde mal a los tipos.** Si bajan 1 punto por sorpresa y se quedan ahí, sube un 0,0 % el primer día, un 2,9 % en un mes (1,8 a 4,2) y un 5,3 % en un año (3,5 a 6,9). En Estados Unidos, una sorpresa de un cuarto de punto se nota en alrededor de un 1 % (Bernanke y Kuttner, 2005), y en el día. A la larga, además, el dinero barato abarata esta bolsa por otro camino: un 4,5 % (3,6 a 5,1) cuando nadie mira los tipos, cosa que no debería pasar.

- *Límite:* se miró después de ver los resultados, con 43 bajadas en nueve bolsas. No se ha averiguado cuál es ese otro camino.

**13. Mucha moda multiplica los crashes, y de golpe.** Hasta un 25 % de inversores FOMO, el número casi no cambia (−2; −7 a 3). Con un 40 % hay 17 más por siglo (9 a 25), y con un 50 %, 52 más (40 a 64).

- *Límite:* al subir los inversores FOMO bajan los demás y sube también el contagio. No se sabe cuál de las tres cosas lo hace.
- *Un fallo del programa* hacía que los inversores FOMO perdieran compras a medias. Corregido, en diez bolsas, el salto sigue ahí, algo menor: 12 más por siglo en vez de 16 con un 40 %, y 34 en vez de 43 con un 50 %.

## Lo que une a todos

- **No son cinco pruebas independientes.** Los experimentos 1, 2 y 3 comparten simulaciones, y el 7 y el 8, las bolsas de partida.
- **Son bolsas de unas 40 empresas y 1000 inversores**, ajustadas con datos de Estados Unidos.
- **Las reglas y sus puntos flojos** están en la [especificación](../ESPECIFICACION.md), sobre todo en el apartado 14.
- **Lo que habría que hacer para contestar lo que falta** está en [IDEAS.md](IDEAS.md).

# Hallazgos

Lo que se ha visto en los experimentos hechos hasta ahora, con su cifra y su límite. Lo ha escrito Claude, que también ha hecho el programa y los experimentos. **Sin revisar por el autor.**

Todo lo que sigue pasa **en una bolsa inventada**. No predice la de verdad y no es un consejo de inversión. Entre paréntesis va el intervalo del 95 %: lo que puede variar la cifra por la suerte de las bolsas simuladas.

**Los cinco experimentos se han repetido con el modelo 5**, que corrige cuatro fallos que ellos mismos señalaron, con bolsas nuevas y los mismos criterios. Qué ha cambiado está en [la tabla](#del-modelo-4-al-modelo-5). Lo que se decía antes se guarda en [HALLAZGOS-modelo-4](HALLAZGOS-modelo-4.md).

## Las cuatro preguntas

### ¿Qué estrategia es mejor?

**Comprar unas cuantas empresas y no tocarlas.** Es la única de las 25 que le gana al índice sin que parezca suerte: 0,90 puntos más al año (0,74 a 1,07), y es la primera en las 20 bolsas. **Pero no parece que sea porque sepa elegir:** con el modelo 4, una copia de la bolsa entera, sin tocarla, también le ganaba. La ventaja parece salir de cómo se calcula el índice y de que esta bolsa premia a las empresas baratas más del doble que la real. No se sabe si seguiría ganando con mucha más gente haciendo lo mismo. *(Hallazgos 3 a 7)*

### ¿Hay crashes? ¿Por qué?

**Sí, y para que haya muchos hacen falta dos cosas a la vez: noticias fuertes que llegan de fuera e inversores que siguen estrategias.** Con todo puesto hay 26,5 por siglo en bolsas de 20 años (19 a 33,5) y 20,4 en bolsas de 50 (17,9 a 23,0). Sin las noticias que más mueven los precios quedan 3. Con las mismas noticias y todos comprando al azar, 5. **No se sabe qué parte de lo que hacen los inversores es la que cuenta:** el crédito, la moda, las ventas automáticas, los cambios de tipos y las quiebras traen, entre todos, uno de cada cuatro, y ninguno se puede señalar por separado. Y las noticias las pone el programa: que hagan falta no es un descubrimiento. *(Hallazgos 8 a 10)*

### ¿Qué papel tiene el banco central en las burbujas?

**Con las vías que tiene en este modelo, no las hincha.** Ahora la bolsa sí reacciona el día en que cambian los tipos. Aun así, con los tipos 2 puntos por debajo de lo que toca la mitad del tiempo, y con rescates, ninguna de las tres medidas de burbuja sube, y tampoco con el dinero barato al doble o siempre barato. **Eso no absuelve al de verdad:** aquí nadie se endeuda más porque sea barato, ni busca riesgo porque los depósitos no paguen. *(Hallazgos 11 y 12)*

### ¿Qué pesa más, la moda o el banco central?

**Para los crashes, la moda, y con diferencia, si quien la sigue tiene dinero.** Con la décima parte del dinero en manos de inversores con FOMO (el miedo a quedarse fuera), los crashes pasan de unos 30 por siglo a unos 100. Si son muchos pero casi sin dinero, no está claro que añadan alguno.

**Para las burbujas, depende.** Con el 40 % del dinero en FOMO, la moda las hincha, se midan como se midan. Con el 25 %, solo según una de las tres medidas. Con menos, nada. El banco central no llega al mínimo en ninguno de los casos. *(Hallazgos 11 y 13)*

## Del modelo 4 al modelo 5

| Qué se decía | Modelo 4 | Modelo 5 | |
|---|---|---|---|
| Rasgos de una bolsa real que cumple la de en medio | 17 de 17 | 16 de 17 | **Cambia:** hay demasiadas caídas del 20 % |
| Bolsas que los cumplen todos | 2 de 20 | 5 de 20 | Mejora |
| Cuánto se parece cada mes al anterior (en la real, casi nada) | 0,23 | 0,09 | Corregido casi del todo |
| Lo que gana por suerte el mejor de 25 que compran al azar | 0,30 | 0,40 | Sube el listón |
| Comprar y mantener, frente al índice | +0,74 | +0,90 | **Se mantiene** |
| Indexarse, frente al índice | −0,63 | −0,36 | Se mantiene, por menos |
| El fondo índice pierde 0,30 por invertir un día tarde | Sí | No: eso solo explica 0,05 | **Se retira** |
| PER, frente a indexarse | Empate (−0,17) | −0,53 | **Cambia:** pierde |
| PER, si todos leen igual las noticias, frente al índice | +0,45 | +0,49 | Se mantiene |
| Invertir con dinero prestado, frente al índice | −1,42 | −0,49 | Pierde mucho menos |
| Momentum, FOMO y stop-loss, frente al índice | −3,3, −9,6 y −10,1 | −4,0, −10,9 y −14,1 | Se mantiene, peor |
| Crashes por siglo, en bolsas de 20 años: con todo | 32,5 | 26,5 | Parecido |
| Sin las noticias que más mueven los precios | 7,5 | 3 | **Se mantiene:** hacen falta |
| Con las mismas noticias y todos comprando al azar | 2,5 | 5 | **Se mantiene, con menos fuerza** |
| Lo mismo, en bolsas de 50 años: con estrategias y al azar | 17,6 y 2,2 | 20,4 y 7,6 | Con menos fuerza |
| Crashes que quitan las cinco cosas de dentro, juntas | 10, o 3,5 con un fallo corregido: en duda | 6,5 (2 a 11,5) | **Más claro:** algo añaden |
| Alguna de las cinco, por separado | Ninguna | Ninguna | Se mantiene |
| Con las mismas noticias, el crash vuelve | 86 % | 95 % | Se mantiene |
| Los crashes van a menos con los años | Sí | Solo tras los diez primeros | **Casi se retira** |
| Dinero barato: cuánto sube la peor medida de burbuja | No llega a 3 puntos | No llega a 3 puntos | Se mantiene |
| Bajada de 1 punto por sorpresa: cuánto sube la bolsa el primer día (en la real, un 4 %) | 0,0 % | 5,7 % | **Corregido** |
| Dinero barato cuando nadie mira los tipos (debería dar 0) | −4,5 % | −2,9 % | Sigue, menor, y se sabe por qué |
| Un 40 % de gente FOMO: crashes de más por siglo | +17 (9 a 25) | +10 (−3 a 19) | **En duda:** no se distingue de cero |
| Un 50 % de gente FOMO: burbujas con la peor medida | +4,2 | +0,5 | **Se retira** |
| Un 25 % del **dinero** en FOMO: crashes de más por siglo | No se había probado | +104 (92 a 113) | **Nuevo** |

**Dos números del modelo están puestos a ojo,** y se ha repetido lo principal cambiándolos:

- **Cuánto mueve la moda a la gente** (`exposicion.moda`, 0,2; en el modelo 4, 0,35). La respuesta sobre por qué hay crashes no depende de él. Lo que se dice de la moda medida en gente, sí. Con 0,35, un 40 % de gente FOMO sí añade crashes (32 más por siglo; 26 a 38); con 0,2 no se ve (5 más; −2 a 13). Con la moda medida en dinero, no depende.
- **Cuánto reaccionan los inversores a un cambio de tipos** (`central.noticias`). Con la mitad no cambia ninguna conclusión sobre la moda y el banco central.

## Lo que hay que saber del modelo antes de creerse nada

**1. Se parece a una bolsa en parte.** De 17 rasgos típicos, la bolsa de en medio cumple 16, y 5 de las 20 bolsas los cumplen todos a la vez. Y 14 de los 17 salen también cuando todos compran al azar. El que falla: hay 34,3 caídas de más del 20 % por siglo (32,1 a 36,6), y el límite es 33.

- *De dónde sale:* [experimento 1](01-se-parece-a-una-bolsa/), veinte bolsas de 50 años.
- *Límite:* once de los rasgos se usaron para ajustar el modelo. Que los días agitados vengan juntos está puesto desde fuera, en las noticias: no lo explica.

**2. El índice ya casi no tiene inercia.** Cada mes se parece al anterior en 0,09; con el modelo 4 era 0,23 y en la bolsa real va de −0,04 a 0,09. En 16 de las 20 bolsas queda dentro del límite.

- *Límite:* el modelo 5 se ajustó mirando esto, con otras bolsas. Está en la parte alta de lo que se ve en la real, así que todavía puede ayudar un poco a quien sigue la tendencia y alargar algunas caídas.

## Estrategias

**3. Casi siempre hay un ganador, aunque todos hagan lo mismo.** En 16 de 20 bolsas, el mejor de 25 grupos que compran al azar ganó al índice. Por suerte puede sacarle hasta 0,40 puntos al año: ese es el listón que tiene que pasar una estrategia para decir que es buena.

- *De dónde sale:* [experimento 2](02-liga-de-monos/), veinte bolsas de 50 años.
- *Límite:* el listón es de esta bolsa, y con veinte baila: con el modelo 4 era 0,30. Con estrategias que acaban con pocos inversores, como el momentum, la suerte pesa más.

**4. Comprar y mantener gana al índice por 0,90 puntos al año** (0,74 a 1,07), y es la mejor en las 20 bolsas. Aguanta en las diez variantes de las reglas que se probaron.

- *De dónde sale:* [experimento 3](03-que-estrategia-es-mejor/), veinte bolsas de 50 años; doce en las variantes.
- *Límite:* por qué gana se miró con el modelo 4, después de ver los resultados, y no se ha repetido. Es una explicación que encaja, no una prueba.

**5. Indexarse se queda 0,36 puntos por detrás del índice** (0,33 a 0,41), que no paga gastos, y le saca 0,89 al que compra al azar (0,69 a 1,09).

- *Límite:* se había dicho que casi todo lo que pierde era por invertir un día tarde. Al corregirlo se vio que no: de dónde salen unos 0,26 puntos no se sabe.

**6. Comprar barato (*value*) no gana con las reglas normales.** El PER se queda 0,90 puntos por detrás del índice (0,59 a 1,19) y 0,53 por detrás de indexarse (0,24 a 0,81). Si todos leen igual las noticias y las olvidan enseguida, gana al índice por 0,49.

- *Límite:* **depende de cómo se enteren los inversores de las noticias,** y el premio a lo barato es exagerado en este modelo: unos 10 puntos al año entre las baratas y las caras; en Estados Unidos, unos 5. El modelo 5 no lo ha corregido.

**7. Momentum, growth, calidad, baja volatilidad y varios factores a la vez pierden contra el índice; FOMO, stop-loss y medias móviles se arruinan.** Las primeras pierden entre 2,7 y 4,6 puntos al año, y las otras tres, entre 8,6 y 14,1. En tres de cada cuatro bolsas, o más, no queda nadie con las tres últimas.

- *Límite:* se mezcla lo que eligen con el dinero que tienen parado. En la bolsa real, el momentum ha dado buenos resultados en muchas épocas: que aquí pierda puede decir más del modelo que del momentum.

## Crashes

**8. Sin noticias fuertes casi no hay crashes, y sin estrategias hay muchos menos.**

| Qué hay | Crashes por siglo, en bolsas de 20 años |
|---|---|
| Noticias y estrategias | 26,5 (19 a 33,5) |
| Las mismas noticias, y todos comprando al azar | 5 (0,5 a 11,5) |
| Estrategias, sin las noticias que más mueven los precios | 3 (0,6 a 5,5) |
| Estrategias, sin ninguna noticia | 1 (0 a 4) |

- *De dónde sale:* [experimento 7](07-por-que-hay-crashes/), diez bolsas (cinco sin ninguna noticia). El experimento 1 dice lo mismo con otras veinte, más flojo: 20,4 crashes por siglo con estrategias y 7,6 al azar, en 50 años.
- *Límite:* las noticias se hicieron así de fuertes para que la bolsa se moviera como la real.

**9. No se ha podido señalar a un culpable dentro.** Al quitar a la vez el crédito, la moda, las ventas automáticas, los cambios de tipos y las quiebras desaparecen 6,5 crashes por siglo de 26,5 (2 a 11,5). Por separado, ninguna de las cinco pasa la prueba cuando se tiene en cuenta que se han hecho quince comparaciones. Las que asoman son el crédito (2,6; 0,9 a 4,2) y la moda (2,4; 0,8 a 4,0).

- *Límite:* lo que falta por explicar es la mayor parte: los crashes necesitan a los inversores (hallazgo 8), pero no se sabe qué hacen para traerlos. Y aquí los inversores FOMO casi no tienen dinero: cuando lo tienen, la cosa cambia (hallazgo 13).

**10. Con las mismas noticias y la misma gente, el crash casi siempre vuelve, y no se ve venir.** Se repitieron 12 crashes desde tres meses antes. Con las mismas noticias volvieron el 95 % de las veces (80 a 100); con noticias nuevas, el 21 % (12 a 32), lo mismo que desde un día cualquiera (22 %).

- *Límite:* son 12 crashes de solo cinco bolsas. En las repeticiones los inversores siguen con sus mismas estrategias: no quiere decir que dé igual lo que hagan.

## Moda y banco central

**11. El banco central no hincha burbujas por las vías que tiene aquí.** Con el dinero barato la mitad del tiempo y rescates, las tres medidas de burbuja dan −3,0 (−4,5 a −1,7), −0,7 (−1,8 a 0,4) y −0,5 (−1,8 a 1,0). Los tipos justificarían que la bolsa subiera un 5,6 %, y a la larga no sube.

- *De dónde sale:* [experimento 8](08-moda-o-banco-central/), cinco bolsas de 20 años (con el modelo 4 fueron quince) y, para lo principal, otras cinco más.
- *Límites:* la prueba de control sigue sin dar cero: cuando nadie mira los tipos, el dinero barato abarata la bolsa un 2,9 % (1,1 a 5,2), porque los depósitos pagan menos. Y faltan vías por las que podría hincharlas en la realidad.

**12. Un cambio de tipos por sorpresa mueve ahora la bolsa en el acto.** Si bajan 1 punto y se quedan ahí, sube un 5,7 % el primer día (5,3 a 6,0), un 8,6 % en un mes (5,6 a 11,7) y un 6,8 % en un año (5,8 a 7,9). En Estados Unidos, el primer día, alrededor de un 4 % por punto (Bernanke y Kuttner, 2005).

- *Límite:* el primer día está puesto en las reglas: que salga no es un logro. Se pasa un poco y sigue subiendo durante semanas. Son 55 bajadas en diez bolsas.

**13. La moda multiplica los crashes cuando tiene dinero, no cuando tiene gente.**

| Qué hay | Dinero en manos FOMO | Crashes por siglo |
|---|---|---|
| Sin moda | 0 % | 29,5 |
| 25 % de la gente | 1,7 % | 28,5 |
| 40 % de la gente | 2,2 % | 35 |
| 10 % de la gente y del dinero | 10 % | 101,5 |
| 25 % de la gente y del dinero | 25 % | 125 |
| Control: 25 % del dinero en manos de quien compra al azar | 0 % | 29,5 |

Y las burbujas: con el 40 % del dinero suben las tres medidas (entre 9 y 18 puntos). Con el 25 %, solo una, la que compara cada bolsa con su nivel habitual (8,9; 6,7 a 11,3).

- *De dónde sale:* [experimento 8](08-moda-o-banco-central/), diez bolsas de 20 años.
- *Límites:* para que los FOMO conserven el dinero hay que devolvérselo cada mes, porque lo pierden. Una bolsa así no se parece a la real: se mueve un 26 % al año y tiene seis veces más crashes. No se ha probado nada entre el 2 y el 10 % del dinero, que es donde está el salto.

## Lo que une a todos

- **No son cinco pruebas independientes.** Los experimentos 1, 2 y 3 comparten simulaciones.
- **Se han usado menos bolsas que con el modelo 4** en las variantes de los experimentos 3 y 8 y en las repeticiones del 7, por falta de tiempo. Los intervalos ya lo cuentan, pero con cinco bolsas son aproximados.
- **Son bolsas de unas 40 empresas y 1000 inversores**, ajustadas con datos de Estados Unidos.
- **Las reglas y sus puntos flojos** están en la [especificación](../ESPECIFICACION.md), sobre todo en el apartado 14.
- **Lo que habría que hacer para contestar lo que falta** está en [IDEAS.md](IDEAS.md).

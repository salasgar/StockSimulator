# Hallazgos

Lo que se ha visto en los experimentos hechos hasta ahora, con su cifra y su límite. Lo ha escrito Claude, que también ha hecho el programa y los experimentos. **Sin revisar por el autor.**

Todo lo que sigue pasa **en una bolsa inventada**. No predice la de verdad y no es un consejo de inversión. Entre paréntesis va el intervalo del 95 %: lo que puede variar la cifra por la suerte de las bolsas simuladas.

**Todo lo que sigue está medido con el modelo 5, salvo donde se dice otra cosa.** Los cinco primeros experimentos (1, 2, 3, 7 y 8) se hicieron con el modelo 4 y se han repetido con el 5, que corrige cuatro fallos que ellos mismos señalaron, con bolsas nuevas y los mismos criterios. Los demás (5, 6 y del 9 al 15) se han hecho solo con el 5. Qué ha cambiado está en [la tabla](#del-modelo-4-al-modelo-5). Lo que se decía antes se guarda en [HALLAZGOS-modelo-4](HALLAZGOS-modelo-4.md).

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

## Otras tres preguntas

Las opciones, los futuros, el dinero prestado para todos y el oro y la plata vienen apagados. Lo de arriba está medido sin ellos.

### ¿Las opciones y los futuros dan estabilidad o provocan crashes?

**No dan estabilidad.** Con las reglas de fábrica casi no se nota que existan: 25 crashes por siglo si quien vende los contratos se cubre comprando y vendiendo acciones en la bolsa, y 24 si se cubre fuera (+0,9; −0,7 a 2,4). Sin las noticias que llegan de fuera sí se ve algo: de 11 a 13 (+2,0; 0,7 a 3,4). **Pero depende de una regla del modelo:** ese vendedor no opera a cualquier precio, y en pleno hundimiento sus órdenes no se hacen. Si se le obliga a operar cueste lo que cueste, hay 5,7 crashes más por siglo (1,3 a 10,3). Por eso aquí no puede repetirse un 1987. *(Hallazgo 14)*

### ¿Compensa endeudarse para invertir? ¿Provoca crashes?

**Con poco crédito, algo; con mucho, no, salvo dentro de una burbuja que no es creíble.** Con el crédito de fábrica se ganan 0,3 puntos más al año (0,1 a 0,4). Si el banco presta mucho más y deja llegar hasta 2 veces lo que se tiene, se pierden 1,8 (1,3 a 2,2), y se arruina el 66 % de los que quieren deuda frente al 39 % de los que no. Con 5 veces no se sabe. Con 10 se ganan 6,6, pero porque los precios se disparan y nada los frena: es un fallo del modelo. *(Hallazgo 15)*

**Trae más crashes, y más hondos, cuando se juntan dos cosas:** que cualquiera pueda endeudarse y que el banco preste mucho. De 27 por siglo se pasa a 40 (+13; 7 a 20). Frente a las reglas de fábrica, cada cosa por separado no se nota. **Esa tanda se añadió después de ver los primeros resultados,** porque la prevista tenía un fallo de montaje: es un indicio fuerte, no una prueba hecha como estaba escrito. *(Hallazgo 16)*

### ¿Protege el oro cuando la bolsa cae?

**No cae con ella, pero tampoco la compensa.** Mientras la bolsa pierde un 28 %, el oro gana un 1,1 % (0,1 a 2,3), y lo que se ve con claridad lo ponen los inversores de aquí, no el resto del mundo. Un 10 % de oro mejora algo una cartera, sobre todo porque se ha supuesto que el oro rinde algo a la larga. Y poder comprar metal en vez de guardar efectivo apenas cambia la bolsa. **Pero aquí nadie de fuera huye al oro cuando cae esta bolsa**, y en la realidad parece que sí. *(Hallazgos 23 a 25)*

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

## Opciones y futuros

**14. Los derivados no estabilizan esta bolsa, y con las reglas de fábrica apenas se notan.**

| La mesa que vende los contratos se cubre en la bolsa, y no fuera | Crashes por siglo sin eso | Cuánto cambia | Bolsas |
|---|---|---|---|
| Todo de fábrica | 23,9 | +0,9 (−0,7 a 2,4) | 40 |
| Sin las noticias que llegan de fuera | 10,8 | +2,0 (0,7 a 3,4) | 40 |
| La mesa opera a cualquier precio | 25,7 | +5,7 (1,3 a 10,3) | 12 |
| Además, puede vender el triple de contratos | 25,7 | +7,0 (3,7 a 10,3) | 12 |

La bolsa se mueve algo menos de un día para otro (−0,6 puntos al año) y algo más de un mes para otro (+0,5).

- *De dónde sale:* [experimento 13](13-derivados/), modelo 5, bolsas de 25 años.
- *Límites:* los topes y el precio límite de la mesa los puso quien diseñó el modelo, y mandan más que los propios derivados. El mercado es creíble a medias: las opciones cuestan algo más de la cuenta, el índice del miedo sube cuando la bolsa baja, pero un día tarde y la mitad de lo real, y quien vende seguros arriesga mucho menos que en la realidad.
- **Los futuros salen demasiado baratos** (visto al revisar, después del experimento): casi siempre están cerca de un 4 % al año por debajo de lo que tocaría, y quien cambia el fondo por un futuro gana unos 3 puntos al año casi sin riesgo (sin contar la comisión de vender y recomprar el fondo). En una bolsa de verdad eso duraría poco. Por eso no se saca ninguna conclusión sobre qué estrategia de derivados gana. De la que apuesta a la baja tampoco: casi nunca opera.

## Dinero prestado

**15. Endeudarse compensa un poco si hay poco crédito, y no compensa si hay mucho.** Dentro de cada estrategia se compara a gente igual, con deuda y sin ella:

| Cuánto deja pedir el banco | Gana de más al año, en puntos | Arruinados con deuda | Arruinados sin deuda |
|---|---|---|---|
| Hasta 2 veces, poco crédito (de fábrica) | +0,3 (0,1 a 0,4) | 37 % | 37 % |
| Hasta 2 veces, mucho crédito | −1,8 (−2,2 a −1,3) | 66 % | 39 % |
| Hasta 5 veces, mucho crédito | +1,0 (−2,4 a 4,4): no se sabe | 75 % | 60 % |
| Hasta 10 veces, mucho crédito | +6,6 (4,0 a 8,0), en plena burbuja | 62 % | 74 % |

La selección natural dice lo mismo: castiga la deuda con 2 veces, la favorece con 10 y con 5 no se sabe. De fábrica no se nota.

- *De dónde sale:* [experimento 14](14-apalancamiento/), modelo 5, 12 o 16 bolsas de 25 años.
- *Límites:* **las burbujas de 5 y de 10 veces son un fallo del modelo.** Si la bolsa sube, los que deben valen más, el banco les deja más y compran más, y aquí nada lo para: el índice llega a multiplicarse por cientos. Los 0,3 puntos de fábrica son poco más de lo que da la suerte (repartiendo a la gente al azar salen 0,1; 0,0 a 0,3). Y en las tres filas de mucho crédito, el crédito estaba abierto también en los años de preparación; al repetirlo sin eso, con 2 y con 10 veces sale parecido, y con 5 no compensa (−3,0; −4,7 a −0,6).
- *Los tipos (añadido después, 24 bolsas):* con el dinero barato compensa algo más, y no cambia ninguna respuesta. Con el préstamo al 4,4 % en vez de al 6,3 %, la ventaja sube 0,34 puntos (0,25 a 0,44) con el poco crédito de fábrica (de +0,10 a +0,45) y 0,42 (0,19 a 0,63) con mucho crédito y hasta 2 veces (de −2,1 a −1,7: no compensa con ninguno). Con 5 veces sigue sin saberse (+1,0; −2,1 a 4,0). Pesa más que la bolsa rinda más con el dinero barato que el interés que se ahorra.
- *Dónde deja de compensar (añadido después, 24 bolsas):* con el poco crédito de fábrica, alrededor del 6,8 % de préstamo (6,0 a más del 7,4 %) si lo encarecen los tipos del banco central, y del 11 % (8,5 a 14,2 %) si lo encarece solo el banco que presta. Cada punto de tipos quita 0,16 puntos de ventaja, y cada punto de lo que cobra el banco, 0,037, porque con los tipos altos la bolsa rinde menos. Con mucho crédito y hasta 2 veces no compensa ni con el préstamo al 1,3 % (−1,6; −1,8 a −1,3).
- *Si solo se endeuda el 5 % (añadido después, 16 bolsas de 200 años):* con el préstamo de fábrica (5,2 %) compensa +0,20 puntos (0,10 a 0,31), y deja de compensar alrededor del 8,2 % (7,1 a 10,2 %). Deben poco aunque nadie los raciona: de media llevan 1,03 veces lo que tienen, y con el tope del banco al 50 % sale igual. Cada punto de préstamo quita 0,055 puntos; se esperaban entre 0,2 y 0,4.

**16. Mucho crédito para todos trae más crashes y más hondos.**

| Frente a las reglas de fábrica, desde que acaban los años de preparación | Crashes de más por siglo | Peor caída en 25 años |
|---|---|---|
| Más gente que puede endeudarse, con el mismo crédito | −1,7 (−4,7 a 1,7) | de −57 a −55 % |
| Mucho crédito, solo para quien ya se endeudaba (hasta 2 veces) | +1,0 (−2,0 a 4,3) | de −57 a −62 % |
| **Mucho crédito para todos** (media de 2, 5 y 10 veces) | **+13,0** (7,3 a 20,1) | de −57 a −81 % |

- *De dónde sale:* [experimento 14](14-apalancamiento/), 12 bolsas.
- *Límites:* **las dos últimas filas son de una tanda añadida después de ver resultados.** En la prevista salía +7,2 (2,4 a 11,1) frente a que nadie se endeude, pero +6,3 salían ya sin abrir el crédito a todos: venían del fallo de montaje. Hasta el poco crédito de fábrica trae alguno más que no tener ninguno (+4,7; 1,7 a 8,0). «Mucho crédito» es mucho: entre el 6 y el 20 % de lo que vale la bolsa, cuando en Estados Unidos ronda el 2 %. No se sabe cuántos se deben a las ventas que obliga el banco. Con el dinero más barato no se ve que haya más ni menos (−3,8 por siglo; −14 a 7; 24 bolsas, con hasta 5 veces).
- **El banco no quiebra por esto** (0 de 36 bolsas), pero aquí se da de baja a quien debe más de lo que tiene ese mismo día. Uno de verdad podría no aguantar.

## Más preguntas

Experimentos hechos solo con el modelo 5, después de juntar los derivados. Las opciones, los futuros y el dinero prestado para todos siguen apagados, salvo en el 10. **Falta una comprobación en los seis:** repetirlos sin las noticias de fuera, o, en el 5, con todos metiendo en bolsa la misma parte de su dinero. Es una regla de estos experimentos y no se ha hecho: no se sabe si lo que dicen aguanta esos cambios.

**17. Que casi todos se indexen aleja poco los precios de lo que valen las empresas, y trae más crashes.** Con el 90 % de la gente indexada, los precios se apartan de lo que vale cada empresa un 4,5 % más que con el 10 % (0,3 a 9 %): por debajo del 5 % que se fijó para decir que empeoran. Si ese 90 % compra unas pocas empresas y no las toca, quedan un 14 % más cerca (5 a 23 %) que con indexados. Con más pasivos hay más crashes: de 3,1 a 4,3 por década con indexados, y de 3,3 a 5,8 con comprar y mantener. No se ve que los que miran lo que valen las empresas ganen más con más indexados.

- *De dónde sale:* [experimento 6](06-cuanta-indexacion/), diez bolsas de 20 años, sin que nazca ni muera nadie.
- *Límites:* no se sabe por qué los precios quedan más cerca con comprar y mantener que con indexados; no es que comprar y mantener los acerque, porque con más gente así no se sabe si cambian. Y la gente no se mueve: en una bolsa de verdad, si indexarse dejara de compensar, se irían a otra cosa.

**18. El rescate del banco central evita crashes, y aquí no los agranda.** Si baja los tipos cuando la bolsa cae un 10 % o más, hay unos 7 crashes menos por siglo, de 24 (entre 2,5 y 12,5 menos según la variante), y la peor caída en 20 años pasa del 57 % a alrededor del 50 %. Las burbujas no crecen. La caída se para antes: hay más caídas de entre el 10 y el 20 % y menos de más.

- *De dónde sale:* [experimento 11](11-rescate-del-banco-central/), doce bolsas de 20 años.
- *Límites:* lo más probable es que funcione porque en el modelo 5 una bajada de tipos por sorpresa sube la bolsa en el acto, y eso está puesto en las reglas. Falta la vía por la que podría agrandar crashes futuros: aquí nadie se arriesga más sabiendo que el banco central acudirá. Y el control que tenía que dejar igual el tipo medio se quedó corto (0,3 y 0,7 puntos por debajo): que no sea solo por el dinero barato es un indicio, no una prueba.

**19. Con mucho crédito para todos, basta con dejar pedir 1,5 veces lo que se tiene para que haya más crashes.** Sobre 24,5 por siglo sin deuda: con 1,25 veces, +2 (−1,5 a 6); con 1,5, +8,5 (3,5 a 14); con 2, +13,5; con 3 y con 4, unos +19. La peor caída en 20 años pasa del 60 % a casi el 90 % con 2 veces, y se arruina la mitad de la gente, en vez de un tercio. No parece que sea porque el banco obligue a vender a quien debe demasiado: sin esas ventas no se ven menos crashes. Con 3 y 4 veces no aparece la burbuja sin freno del hallazgo 15.

- *De dónde sale:* [experimento 10](10-cuanto-credito/), diez bolsas de 20 años, con el crédito abierto al acabar la preparación.
- *Límites:* «mucho crédito» es que el banco preste todo lo que se le pida hasta el 50 % de lo que vale la bolsa; con 1,5 veces el crédito llega al 5 %, y en Estados Unidos ronda el 2 %. Con el poco crédito de fábrica aquí no se ve ningún crash de más (0; −3 a 3,5), y en el experimento 14 salían 4,7 (1,7 a 8,0): no está claro. Lo de las ventas obligadas es firme con 2 veces o más; con 1,5, podrían explicar algo más de la mitad de los crashes de más. Qué trae los crashes no se sabe.

**20. Las estrategias buenas entran en las bolsas de las malas, y las malas no entran en las de las buenas.** Con el 80 % de la gente en una estrategia y las otras nueve llegando con el 2 % cada una, las cinco que ganan al índice o quedan cerca (comprar y mantener, indexarse, PER, valor intrínseco y el mono) le sacan a la residente entre 1,4 y 14 puntos al año en las bolsas de las cinco que pierden (contraria, momentum, growth, multifactor y FOMO): 25 de 25. Al revés, 0 de 25: en 21 ganan claramente menos y en 4 no se sabe. Entre las malas, algunas sí entran en las bolsas de otras. De las 45 parejas, en 23 una domina a la otra, en 7 parece que conviven (cada una entra en la bolsa de la otra) y en ninguna gana la que llegó primero; 15 no se saben. Ninguna entra en las nueve bolsas: comprar y mantener, el PER y el mono, en ocho.

- *De dónde sale:* [experimento 5](05-invasion/), 12 bolsas de 10 años por residente, sin que nazca ni muera nadie.
- *Límites:* «invadir» es ganar más en minoría durante 10 años, no llegar a quedarse con la bolsa. Las nueve llegan a la vez, no una sola. Contando con que se han hecho 90 comparaciones, de las 25 aguantan 22, y de las siete parejas que conviven, ninguna en los dos sentidos: eso es un indicio. En dos bolsas (contraria y FOMO) un grupo pequeño de la residente ya gana distinto que el grande; contra ese grupo pequeño cambian 5 de 90 comparaciones, y lo de arriba no.

**21. El FOMO se queda sin dinero con selección y sin ella, y las burbujas no se van con él.** Con la selección natural 150 años, el dinero de los inversores con FOMO pasa del 0,7 % en la primera década al 0,08 % en la segunda, y a casi nada desde los 100 años. Pero sin selección (nadie nace ni muere) también llega a casi nada: lo pierde operando. Las burbujas no desaparecen: la bolsa se encarece con los años en todas las variantes y las mayores son las del final. Con selección, en los últimos 50 años, la bolsa está algo menos cara que sin ella y hay más crashes (24 por siglo frente a 14; +10, de 4 a 19): hacia el final bajan en las dos, y sin ella más. Las oleadas de novatos traen gente, pero no dinero al FOMO.

- *De dónde sale:* [experimento 9](09-se-extingue-el-fomo/), cinco bolsas de 150 años.
- *Límites:* el control no sirvió para lo que se pensó: sin selección el FOMO también se extingue, así que no se puede decir qué hace la selección con él. Lo que cambia al final no es por el FOMO, y no se sabe por qué es. Se iban a hacer 200 años y seis bolsas; el motor no llega (las acciones y el dinero pasan de sus límites) y se recortó antes de mirar resultados.

**22. La selección lleva a tener más empresas, a endeudarse menos y a hacer menos caso de las noticias; a operar menos, no se ve.** En 150 años, con comisiones del 0 al 1 %, el número de empresas en cartera sube de unas 5,6 a unas 7-7,6, la estrategia que invierte a crédito pasa de pedir 2 veces lo que tiene a 1,2-1,4, y la atención a las noticias baja de 0,49 a unos 0,41 (de 0 a 1). Las tres se mueven más que unos genes testigo que no hacen nada. El periodo entre revisiones no sube, ni siquiera con una comisión del 1 %, aunque con ella se negocia menos (el 14 % de la bolsa al año, frente al 24 % sin comisión).

- *De dónde sale:* [experimento 12](12-hacia-donde-van-los-genes/), seis bolsas de 150 años por comisión.
- *Límites:* que un gen suba no dice por qué: tener más empresas puede ser solo una forma de no arruinarse. El colchón de efectivo baja en las cuatro variantes, pero no se distingue de la deriva con seis bolsas. Con la comisión del 0 % la atención a las noticias no llega a pasar el listón. Y el listón no es el que decía la ficha al pie de la letra, sino uno más bajo, elegido antes de tener resultados: con el de la ficha solo pasaría el apalancamiento. Lo del periodo se ha comprobado con otro control, añadido al revisar, y tampoco sube.

## Oro y plata

Con el modelo 5 y los metales encendidos: los inversores de aquí pueden comprar lingotes de oro y de plata, que se guardan pagando la custodia y no dan nada. Su precio sale cada día de lo que compran ellos y el resto del mundo, que tiene casi todo el metal y cambia de opinión por noticias propias. **Lo que rinde el oro a la larga (un 1,3 % al año sobre la inflación) es un dato de entrada, no un resultado.**

**23. El oro no cae con la bolsa en los crashes, pero tampoco la compensa: sube un poco, y lo que se ve con claridad lo ponen los inversores de aquí.** Mientras la bolsa pierde una mediana del 28 %, el oro gana un 1,1 % (de 0,1 a 2,3); en 57 de cada 100 crashes sube y en 43 baja. Los inversores de esta bolsa lo apartan del precio que pondría el resto del mundo en +0,8 puntos (0,5 a 1,0); lo del resto del mundo, +0,2, no se distingue de cero (de −0,6 a 1,7). Sin las sorpresas de tipos de interés y del ciclo no se ve diferencia, aunque con 12 bolsas el margen es ancho.

- *De dónde sale:* [experimento 15](15-oro-y-plata/), modelo 5, 40 bolsas de 25 años con oro y plata, 273 crashes.
- *Límites:* nadie de fuera huye al oro cuando cae esta bolsa (se dejó fuera a propósito: habría puesto la respuesta a mano), y en la realidad parece que sí pasa. La parte de los de aquí depende de cuánto metal hay fuera, que no tiene dato: va del 0,3 % con el triple al 1,6 % con un tercio (12 bolsas). Se cumple el criterio de «protege», pero es no perder, no ganar: en los peores días la pendiente del oro frente a la bolsa es negativa y diminuta (un día que la bolsa cae un 2 %, el oro sube un 0,03 %; en el 1 % de los peores días no se distingue de cero). Lo de las ventas que obliga el banco no se pudo medir: el brazo pensado para eso no podía dar distinto. De qué estrategia sale la parte de dentro no se ha aislado.

**24. Un poco de oro mejora algo una cartera, sobre todo porque se ha supuesto que el oro rinde algo.** Con un 10 % de oro, el índice de Sharpe del fondo índice (lo que rinde por cada unidad de riesgo) sube de 0,285 a 0,297 (+0,012; de 0,009 a 0,014); la rentabilidad casi no cambia. Si el oro no rindiera nada a la larga, la mejora se queda en +0,004 (−0,001 a 0,010) y ya no se puede decir que mejore; con lo que rindió desde 1971 (4,7 % real), +0,031. La peor caída baja del 50 al 46 %, pero eso no es cosa del oro: con un 10 % en el depósito baja lo mismo.

- *De dónde sale:* [experimento 15](15-oro-y-plata/), modelo 5, carteras de papel con los precios de 40 bolsas (12 en las variantes), reequilibradas cada mes y pagando la custodia.
- *Límites:* se dijo antes de mirar que sería casi mecánico: lo que rinde el oro (1,3 % real) es un dato de entrada y su correlación anual con la bolsa sale en 0,01, menos negativa que la real (−0,22). Son carteras que no mueven el precio. Lo del depósito se comprobó al revisar, después de ver los resultados.

**25. Tener metal en vez de efectivo apenas cambia la bolsa.** Con la misma gente, poder comprar metal en vez de guardar efectivo da 2,1 crashes más por siglo (de 0,3 a 4,0) sobre 25, y la bolsa algo más cara y movida, en décimas (el PER, +0,13 sobre 14; la volatilidad, +0,1 puntos). Las burbujas de metal salen casi solo en la plata (4,7 por siglo; 4,0 a 5,5), vienen de las noticias del resto del mundo sobre el metal (sin ellas no hay ninguna) y los inversores de aquí las frenan. Qué estrategia es mejor no cambia. Por el camino salió una pista, que no es un resultado: cuando dos estrategias de metal pasaban parte de su dinero al efectivo en vez de quedarse en la bolsa, hubo más crashes.

- *De dónde sale:* [experimento 15](15-oro-y-plata/), modelo 5, 40 bolsas por brazo.
- *Límites:* los 2,1 crashes de más van por poco: sin las noticias de fuera de la bolsa no se puede responder (+1,1; de −1,0 a 3,2), y contando con que se miraron seis medidas de la bolsa, solo aguanta la del PER. Si el metal quita dinero a la bolsa no se mide: con la misma gente, lo que no va al metal va al efectivo. La pista salió por un fallo: en la primera tanda, dos estrategias de metal no salían nunca de la bolsa en el control. Arreglarlas (una pasa al efectivo cuando la bolsa cae o se agita; la otra, cuando el tipo de interés real está bajo; entre las dos, unas 4 de cada 100 personas al empezar) trajo 5,4 crashes más por siglo (de 3,5 a 7,3), sobre 20, en las mismas bolsas. Es una comparación hecha después de mirar, con un control que no se diseñó para eso, y no separa huir de la bolsa cuando cae de moverse por los tipos: una pista para un experimento, no un resultado.

## Lo que une a todos

- **No son pruebas independientes.** Los experimentos 1, 2 y 3 comparten simulaciones.
- **Se han usado menos bolsas que con el modelo 4** en las variantes de los experimentos 3 y 8 y en las repeticiones del 7, por falta de tiempo. Los intervalos ya lo cuentan, pero con cinco bolsas son aproximados.
- **Son bolsas de unas 40 empresas y 1000 inversores**, ajustadas con datos de Estados Unidos.
- **Las reglas y sus puntos flojos** están en la [especificación](../ESPECIFICACION.md), sobre todo en el apartado 14.
- **Lo que habría que hacer para contestar lo que falta** está en [IDEAS.md](IDEAS.md).

# La respuesta

**Gana quien compra unas cuantas empresas y no las toca.** Es la misma respuesta que con la versión anterior del programa, y ahora más clara: le saca al índice 0,90 puntos al año (0,74 a 1,07), y es la primera en las 20 bolsas. El índice es toda la bolsa junta, con sus dividendos y sin gastos.

**No parece que sea porque sepa elegir.** Con la versión anterior se vio que una copia de la bolsa entera, sin tocarla, también ganaba al índice. La explicación que mejor encaja es cómo se calcula el índice y lo mucho que esta bolsa premia a las empresas baratas, más del doble que la de verdad. Eso no se ha corregido.

- **Indexarse** (tener un fondo con toda la bolsa): se queda 0,36 puntos por detrás del índice, que no paga gastos, pero gana al que compra al azar y a la mayoría.
- **Value** (comprar barato): **depende de las reglas del modelo**. Con las normales, las dos estrategias value pierden contra el índice y contra indexarse, aunque por menos de lo que puede restar la mala suerte. Si todos leen igual las noticias y las olvidan enseguida, la del PER gana.
- **Smart beta**: dar a todas las empresas el mismo peso no se distingue de indexarse. Calidad, baja volatilidad y varios factores a la vez pierden.
- **Growth** y **momentum** (comprar lo que crece y lo que sube): pierden, y el momentum algo más que antes.
- **FOMO, stop-loss y medias móviles** (entrar y salir según se mueve el precio): se arruinan. En tres de cada cuatro bolsas, o más, no queda ni uno.

# Qué ha cambiado al arreglar el modelo

El programa ha pasado del modelo 4 al 5: se corrigieron cuatro fallos, el índice tiene menos inercia y un cambio de tipos por sorpresa mueve la bolsa el mismo día. Todo se ha repetido con bolsas nuevas. Puntos al año frente al índice:

| Estrategia | Modelo 4 | Modelo 5 | ¿Aguanta? |
|---|---|---|---|
| Comprar y mantener | +0,74 | +0,90 | Sí: gana |
| Aportación periódica | +0,11 | +0,29 | Era un empate; ahora queda por delante, pero podría ser suerte |
| Esperar la caída | −0,08 | −0,03 | Sí: empate |
| Equiponderada | −0,55 | −0,33 | Sí, por poco: en seis variantes ya no se distingue |
| Indexado | −0,63 | −0,36 | Sí: algo por detrás |
| Apalancado | −1,42 | −0,49 | Pierde por mucho menos: ya no se distingue de indexarse |
| PER | −0,80 | −0,90 | Sí. Frente a indexarse empataba; ahora pierde (−0,53) |
| Mono (al azar) | −1,30 | −1,25 | Sí: pierde |
| Growth | −2,69 | −2,87 | Sí: pierde |
| Momentum | −3,30 | −4,00 | Sí: pierde |
| FOMO | −9,55 | −10,94 | Sí: pierde |
| Stop-loss | −10,08 | −14,08 | Sí: pierde más, porque ya no se le escapan las compras a medias |

**De las 23 estrategias que con el modelo 4 ganaban o perdían claramente frente al índice, las 23 aguantan con el mismo signo.** Las bolsas son otras, así que en las diferencias pequeñas entre las dos columnas hay también suerte. Una sí cambia de lado, frente al mono: la que mira los tipos del banco central le ganaba por 0,69 y ahora empata.

# Qué se ha hecho

Veinte bolsas inventadas, de 50 años cada una. Las 25 estrategias empiezan con 40 inversores cada una y el mismo dinero. Quien se arruina desaparece; a quien le va muy bien se divide en dos.

Lo que se mira, decidido antes de empezar, es cuánto gana al año el dinero de cada estrategia, pagados los costes, comparado con el índice. Para decir que una gana tiene que cumplir dos cosas: que no pueda ser casualidad, contando con que se comparan 25 a la vez, y que gane más de 0,40 puntos al año, que es lo que puede sacar por pura suerte el mejor de 25 monos (0,30 con el modelo 4).

Todo se ha repetido con diez cambios en las reglas. **En esas variantes hay 12 bolsas y no 20**, por falta de tiempo. Las reglas normales y la liga de monos sí tienen las 20.

# Lo que ha salido con las reglas normales

Puntos al año. Entre paréntesis, el margen de error (95 %). «Empate» quiere decir que no se distingue de la suerte, no que las dos ganen lo mismo.

| Estrategia | Frente al índice | Frente a indexarse | Frente al mono |
|---|---|---|---|
| Comprar y mantener | **+0,90** (0,74 a 1,07) | **+1,27** (1,10 a 1,45) | **+2,16** (1,83 a 2,49) |
| Aportación periódica | +0,29 (0,17 a 0,39): podría ser suerte | +0,65 (0,54 a 0,75): podría ser suerte | **+1,54** (1,27 a 1,81) |
| Esperar la caída | −0,03 (−0,23 a 0,14): empate | +0,34 (0,11 a 0,52): podría ser suerte | **+1,23** (1,00 a 1,44) |
| Equiponderada (mismo peso para todas) | −0,33 (−0,53 a −0,14): podría ser suerte | +0,04 (−0,17 a 0,22): empate | **+0,93** (0,83 a 1,02) |
| Indexado | −0,36 (−0,41 a −0,33): podría ser suerte | — | **+0,89** (0,69 a 1,09) |
| Apalancado (con dinero prestado) | −0,49 (−0,74 a −0,27): podría ser suerte | −0,12 (−0,37 a 0,08): empate | +0,77 (0,43 a 1,08): podría ser suerte |
| PER (value) | −0,90 (−1,19 a −0,59): podría ser suerte | −0,53 (−0,81 a −0,24): podría ser suerte | +0,36 (−0,10 a 0,82): empate |
| Valor intrínseco (value) | −0,92 (−1,30 a −0,53): podría ser suerte | −0,55 (−0,92 a −0,18): podría ser suerte | +0,33 (−0,15 a 0,85): empate |
| Mono (al azar) | **−1,25** (−1,46 a −1,05) | **−0,89** (−1,09 a −0,69) | — |
| Banco central (mira los tipos) | **−1,29** (−1,46 a −1,12) | **−0,93** (−1,10 a −0,74) | −0,04 (−0,31 a 0,23): empate |
| Permabear o pánico | **−1,38** (−1,49 a −1,26) | **−1,01** (−1,12 a −0,90) | −0,12 (−0,37 a 0,12): empate |
| 60/40 | **−1,90** (−2,05 a −1,76) | **−1,53** (−1,66 a −1,40) | **−0,64** (−0,90 a −0,38) |
| Calidad | **−2,67** (−2,99 a −2,38) | **−2,31** (−2,60 a −2,03) | **−1,42** (−1,86 a −1,00) |
| Growth | **−2,87** (−3,09 a −2,64) | **−2,50** (−2,71 a −2,28) | **−1,62** (−1,92 a −1,32) |
| Imitador | **−3,00** (−3,48 a −2,50) | **−2,64** (−3,12 a −2,12) | **−1,75** (−2,35 a −1,11) |
| Dividendos | **−3,36** (−3,89 a −2,92) | **−3,00** (−3,51 a −2,57) | **−2,11** (−2,67 a −1,60) |
| Multifactor | **−3,49** (−3,84 a −3,17) | **−3,12** (−3,48 a −2,81) | **−2,24** (−2,52 a −1,97) |
| Aprendiz | **−3,62** (−3,81 a −3,42) | **−3,26** (−3,44 a −3,06) | **−2,37** (−2,60 a −2,15) |
| Momentum | **−4,00** (−4,33 a −3,72) | **−3,64** (−3,99 a −3,35) | **−2,75** (−3,20 a −2,41) |
| Rotación sectorial | **−4,07** (−4,68 a −3,55) | **−3,70** (−4,29 a −3,21) | **−2,81** (−3,49 a −2,24) |
| Baja volatilidad | **−4,56** (−4,95 a −4,20) | **−4,19** (−4,59 a −3,84) | **−3,30** (−3,66 a −2,99) |
| Contraria (lo que lleva años cayendo) | **−4,97** (−5,28 a −4,67) | **−4,61** (−4,92 a −4,31) | **−3,72** (−3,98 a −3,46) |
| Medias móviles | **−8,60** (−9,51 a −7,68) | **−8,23** (−9,15 a −7,33) | **−7,34** (−8,29 a −6,41) |
| FOMO (miedo a quedarse fuera) | **−10,94** (−12,13 a −9,85) | **−10,58** (−11,77 a −9,48) | **−9,69** (−10,87 a −8,60) |
| Stop-loss | **−14,08** (−15,24 a −12,87) | **−13,72** (−14,86 a −12,53) | **−12,83** (−13,92 a −11,68) |

Nadie empata con la primera: comprar y mantener queda por encima de todas las demás sin que parezca casualidad.

**«Podría ser suerte»** es un aviso muy exigente: la diferencia se repite de una bolsa a otra, pero es menor que la que saca, en una sola, el mejor (o el peor) de 25 monos. Indexarse, por ejemplo, queda por detrás del índice en las 20.

# Qué aguanta al cambiar las reglas

Puntos al año frente al índice:

| Qué se cambia | Comprar y mantener | Indexado | Esperar la caída | PER | Growth | Momentum |
|---|---|---|---|---|---|---|
| Nada (20 bolsas) | +0,90 | −0,36 | −0,03 | −0,90 | −2,87 | −4,00 |
| Operar no cuesta nada | +0,84 | −0,32 | +0,29 | −0,70 | −2,62 | −3,77 |
| Comisión del 0,1 % | +0,83 | −0,41 | −0,03 | −1,16 | −3,06 | −4,16 |
| Comisión del 0,5 % | +0,81 | −0,58 | −0,53 | −1,70 | −3,74 | −4,63 |
| Se gasta en proporción a lo que se tiene | +0,90 | −0,38 | +0,40 | −0,72 | −3,03 | −4,83 |
| Todas ponen en bolsa lo que pide su estrategia | +0,81 | −0,40 | +0,28 | −0,29 | −2,21 | −3,30 |
| Un inversor se divide al triplicar la media | +0,83 | −0,40 | +0,03 | −1,39 | −2,97 | −4,06 |
| Quien siempre ofrece comprar y vender no mira las noticias | +0,86 | −0,37 | +0,11 | −0,73 | −1,82 | −3,10 |
| Quien siempre ofrece comprar y vender mira cada empresa por separado | +0,85 | −0,43 | +0,13 | −0,97 | −3,05 | −3,88 |
| Todos leen igual las noticias y las olvidan | +0,52 | −0,52 | −0,66 | **+0,49** | −1,71 | −2,82 |
| Lo mismo, y además noticias más tranquilas y sin rachas, y sin ver el precio de hoy | +0,52 | −0,52 | −1,19 | **+1,30** | −1,15 | −2,01 |

**Aguantan en las diez:** comprar y mantener gana al índice, a indexarse y al mono; indexarse gana al mono y pierde contra el índice; growth, momentum, calidad, multifactor, dividendos, baja volatilidad, contraria y FOMO pierden contra el índice.

**No aguantan:**

- **«El PER pierde».** En las dos últimas se da la vuelta. En la última es la mejor de las 25; en la penúltima empata con comprar y mantener.
- **«Esperar la caída es mejor que indexarse».** Con la comisión del 0,5 % no se distingue, y en las dos últimas deja de ser cierto.
- **«Growth y calidad son peores que el mono».** En la última variante, no.

Con el modelo 4 fallaban las mismas tres.

# Lo que no se puede concluir

- **Que en la bolsa de verdad pase lo mismo.** En la real, el momentum y comprar barato han dado buenos resultados en muchas épocas. Que aquí el momentum pierda puede decir más de esta bolsa inventada que del momentum.
- **Por qué gana comprar y mantener.** La explicación, con sus programas y sus tablas, está en [por-que-gana](por-que-gana/) y en la [descripción de entonces](modelo-4/descripcion.md). Es del modelo 4, se pensó después de ver los resultados y no se ha repetido. El premio exagerado a lo barato sigue en el modelo 5.
- **Que valga para cualquier reparto.** Todas empiezan con el mismo dinero. No se ha probado cuánto aguanta cada una cuando la sigue mucha más gente.
- **Que una estrategia sea mala en todas sus versiones.** Aquí se mide el conjunto de sus inversores, cada uno con sus propios números, no la mejor versión de cada una.
- **Que todo sea por elegir bien o mal.** Unas estrategias tienen más dinero parado que otras, y eso resta cuando la bolsa sube.
- **Que esto confirme otros experimentos.** El de la liga de monos y el de si se parece a una bolsa comparten simulaciones con este.
- **Quién gana en una sola bolsa.** Estos resultados son medias de veinte.

**Una corrección a lo que se dijo con el modelo 4.** Se escribió que el fondo índice perdía 0,30 puntos al año por invertir un día tarde. Al arreglar ese retraso se vio que solo explicaba 0,05. El fondo sigue perdiendo unos 0,26 frente a su índice, y de dónde sale el resto no se sabe. Por eso ya no se «devuelve» nada en las comparaciones.

Es una bolsa inventada para aprender y **no es un consejo de inversión**.

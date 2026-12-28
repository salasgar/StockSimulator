# Experimentos por hacer y ampliaciones

Lo que se podría estudiar y todavía no se ha hecho. Lo que ya se sabe está en [HALLAZGOS.md](HALLAZGOS.md). Los números de las características son los de
[FILOSOFIA.md](../FILOSOFIA.md). Este documento lo ha redactado Claude a partir del diseño del proyecto.

Las hipótesis se escriben aquí solo cuando ayudan a entender la pregunta. **Nada de lo que sigue es un resultado.**

## Los que ya tienen carpeta

| Experimento | Pregunta | Características |
|---|---|---|
| [E1](01-se-parece-a-una-bolsa/) | ¿Se parece a una bolsa? | 1 |
| [E2](02-liga-de-monos/) | ¿Cuánto gana la mejor por pura suerte? | 2 y 6 |
| [E3](03-que-estrategia-es-mejor/) | ¿Qué estrategia es mejor? | 2 y 6 |
| [E7](07-por-que-hay-crashes/) | ¿Por qué hay crashes? | 3 y 9 |
| [E8](08-moda-o-banco-central/) | ¿Qué hincha más las burbujas: la moda o el banco central? | 4, 5 y 7 |
| [E13](13-derivados/) | ¿Las opciones y los futuros dan estabilidad o provocan crashes? | 3 |
| [E14](14-apalancamiento/) | ¿Compensa endeudarse para invertir, y provoca crashes? | 6 y 9 |

## Reglas comunes

- Las variantes se comparan **por parejas con la misma semilla**, con 5 años de rodaje que no cuentan.
- Pregunta, control, medida principal e hipótesis se escriben en `experimento.json` **antes** de lanzar.
- Semillas que no se hayan usado para calibrar (la del modelo 4 usó de la 11 a la 18 y de la 101 a la 108; la del modelo 5, de la 31 a la 36 y de la 401 a la 408; la de los derivados, de la 1201 a la 1206).
- Si la conclusión habla de crashes o de burbujas, se repite con las noticias de fuera apagadas (`economia.prima` y
  `economia.rachas` a cero). Si solo sale con ellas, se dice.
- Si compara estrategias, se repite con la misma exposición para todas (`exposicion.base` a 1 y `exposicion.v` a 0) y sin diferencias de opinión ni memoria
  de las noticias (`atencion.dispersion` y `atencion.memoria` a 0).

## Experimentos que se pueden hacer con el programa actual

### E4. ¿Cuándo deja de funcionar una estrategia por ser demasiados?

*Característica 8.* Se pone a cada estrategia con el 1, 5, 10, 20, 40 y 60 % del dinero, y se deja diez años sin selección natural (ni nacimientos ni
ruinas).

- **Control:** el mono con las mismas partes. Lo que pierda él se debe al tamaño (mover mucho dinero cuesta), no a la idea.
- **Se mide:** cuánto baja la ventaja al subir la parte, y con qué parte se anula.
- **Coste:** es el más largo de la lista. Se puede empezar por diez estrategias.

### E5. ¿Quién desplaza a quién?

*Característica 2.* Diez estrategias, de dos en dos: una tiene el 80 % del dinero, la otra llega con el 2 % y el resto son monos, para que haya con quién negociar.
Después, al revés. Son 90 combinaciones.

- **Control:** un mono que invade a otro mono.
- **Se mide:** si la que llega gana ventaja. Hay tres finales posibles: una domina siempre, conviven (cada una crece cuando es rara) o gana la que estaba antes.

### El torneo largo

*Característica 2.* Todas las estrategias a la vez, con selección, durante 200 años.

- **Control:** la liga de monos, igual de larga.
- **Se mide:** cuántas estrategias de peso quedan al final y si son las mismas en todas las semillas.

### E6. ¿Cuánta indexación aguanta un mercado?

*Característica 10.* Con un 10, 30, 50, 70 y 90 % del dinero indexado.

- **Control:** lo mismo, pero con inversores que compran y mantienen en vez de indexarse. Así se separa «indexarse» de «no operar».
- **Se mide:** cuánto se separan los precios de lo que valen las empresas, cuánto ganan de más quienes las analizan, cuánto se negocia y cuántos crashes hay
  por década.

### E9. ¿Se extingue el FOMO?

*Características 4, 6 y 7.* Si quien compra por miedo a quedarse fuera pierde dinero, la selección debería acabar con él, y quizá con las burbujas. ¿O vuelve con
las mutaciones y con cada generación de inversores nuevos? Selección encendida, 200 años, con y sin oleadas de gente nueva cuando la bolsa sube.

- **Control:** el mismo mercado con las partes de cada estrategia sujetas.
- **Se mide:** la parte del dinero en manos del FOMO y lo que se paga de más, década a década, y cuál de las dos va por delante.

### E10. ¿Cuánto crédito es demasiado?

*Característica 9.* Se deja pedir prestado hasta 1; 1,25; 1,5; 2; 3 y 4 veces lo propio. El [experimento 14](14-apalancamiento/) contesta una parte: mucho crédito para todos trae más crashes. Falta saber si hay un escalón o una cuesta, y cuántos se deben a las ventas forzosas. Hay que subir los topes del crédito cuando acaben los años de preparación, no antes.

- **Control:** los mismos préstamos, pero sin ventas forzosas. Si el peligro está en la obligación de vender, y no en la deuda, tiene que notarse.
- **Se mide:** crashes por siglo, ventas forzosas, ruinas y pérdidas del banco. Se busca si hay un escalón o una cuesta.

### E11. ¿El rescate del banco central evita los crashes o los agranda?

*Característica 5.* Con y sin un banco central que baja los tipos cuando la bolsa cae, **con el mismo tipo medio** en los dos casos. Si no, se confundiría
rescatar con tener el dinero barato.

- **Se mide:** cuántos crashes hay **y** cuánto caen, el crédito medio y lo que se paga de más.

### E12. ¿Hacia dónde evolucionan los genes?

*Característica 6.* 200 años con comisiones del 0, 0,1, 0,5 y 1 %. ¿Se acaba operando menos cuando operar es caro? ¿Cuántos meses de gastos conviene guardar? ¿Qué PER se
considera barato?

- **Control:** los genes testigo, que no sirven para nada.
- **Se mide:** la media de cada gen a lo largo del tiempo, frente a lo que se mueven los testigos.

## Lo que han dejado abierto los experimentos hechos

Los cuatro fallos que señalaron los primeros experimentos se corrigieron en el modelo 5, y los cinco experimentos se han repetido con él. Lo que sigue es lo que queda por contestar.

| Qué queda | Qué se ve | Qué habría que hacer |
|---|---|---|
| **Las baratas rinden demasiado** | El modelo 5 no lo ha corregido: entre las empresas baratas y las caras hay unos 10 puntos al año; en la bolsa real, unos 5 | Averiguar por qué nadie corrige esa diferencia. Afecta a lo que se dice de comprar barato y de comprar y mantener |
| **Por qué gana comprar y mantener** | Con el modelo 4, una copia de la bolsa entera, sin tocarla, también le ganaba al índice. Con el 5 no se ha repetido | Repetir esa copia con el modelo 5 y probar qué pasa si lo hace la mitad de la gente |
| **El dinero barato quita dinero** | Si nadie mira los tipos, bajarlos abarata la bolsa casi un 3 %: los depósitos pagan menos | Añadir a quien le pasa lo contrario: gente y empresas que deben dinero |

### E8 ter. ¿Cuánto dinero FOMO hace falta?

El [experimento 8](08-moda-o-banco-central/) dice que con un 2 % del dinero en manos de inversores FOMO no se nota nada y que con un 10 % los crashes se multiplican por tres. ¿Es un escalón o una cuesta?

- **Variantes:** el 2, 3, 4, 6 y 8 % del dinero, mantenido durante toda la simulación.
- **Control:** la misma parte del dinero en manos de quien compra al azar.
- **Se mide:** crashes por siglo y las tres medidas de burbuja. Y qué parte se acerca más a los 20 crashes por siglo de la bolsa de Estados Unidos.

### E8 quater. Un banco central con todas sus vías

Aquí el dinero barato no hincha burbujas, pero faltan dos caminos por los que podría hacerlo.

- **Hace falta** que alguien busque más riesgo cuando los depósitos no pagan nada, y que endeudarse más barato anime a comprar.
- **Control:** esas dos cosas apagadas, y una bolsa en la que nadie mire los tipos.
- **Se mide:** lo mismo que en el experimento 8.

### E7 bis. ¿Qué parte de lo que hacen los inversores trae los crashes?

Con las mismas noticias y todos comprando al azar hay cinco veces menos crashes. Pero al quitar el crédito, la moda, las ventas automáticas, los tipos y las quiebras siguen quedando tres de cada cuatro. ¿Qué es lo que falta?

- **Control:** la bolsa de monos con las mismas noticias, a la que se va añadiendo una cosa cada vez: que miren las noticias, que ajusten cuánta bolsa tienen, que sigan tendencias, que comparen precios.
- **Se mide:** crashes por siglo y la inercia del índice, por si son lo mismo.

### E13 bis. Los derivados, con los futuros a su precio y sin red

Los futuros salen demasiado baratos, y la mesa que vende los contratos no opera en los hundimientos.

- **Hace falta** corregir el precio de los futuros, y que el precio límite de la mesa sea una regla que se pueda cambiar.
- **Se mide:** lo mismo que en el [experimento 13](13-derivados/), y qué parte de lo que gana cada estrategia venía del precio de los futuros.

### E14 bis. Una burbuja que se pueda pinchar

Con 5 o 10 veces de crédito la bolsa sube sin parar y nada la frena. Es un fallo del modelo.

- **Hace falta** que el banco mire lo que valen las empresas y no solo su precio, o que alguien pueda apostar en contra (ventas en corto).
- **Se mide:** si con ese freno sigue compensando endeudarse con 10 veces, y cuántos crashes hay.

### Lo que no se ha repetido con el modelo 5

Los experimentos 7 y 8 se probaron con el modelo 4 cambiando otras reglas (cómo se leen las noticias, cuántos inversores value hay, sin rachas agitadas). Con el modelo 5 no se ha hecho, y las partes secundarias del 8 tienen cinco bolsas en vez de quince.

## Ampliaciones: piden reglas nuevas

Cada una entraría como una opción que, apagada, no cambia nada. Y cada una obliga a **volver a mirar los 17 hechos** antes de sacar conclusiones, porque el modelo se
ajustó sin ella.

| Ampliación | Qué permitiría preguntar | Qué hace falta |
|---|---|---|
| **Ventas en corto** | ¿Pinchan antes las burbujas cuando se puede apostar a la baja? ¿Hay subidas violentas cuando los bajistas tienen que recomprar? | Prestar acciones, cobrar por ello, exigir garantías y cerrar posiciones a la fuerza. Un corto puede perder más de lo que puso, y eso cambia qué es arruinarse. |
| **Bonos** | ¿Protege una cartera 60/40 de verdad? ¿Qué pasa cuando bolsa y bonos caen a la vez? | Un mercado de deuda pública a varios plazos. Hoy lo que no está en acciones está en la cuenta del banco. |
| **Varios países y divisas** | ¿Se contagian los crashes? ¿Cuánto protege repartir entre países? | Varias bolsas, varios bancos centrales y un mercado de cambios. |
| **Mercado durante la sesión** | ¿Hay crashes de minutos? ¿Qué hacen los operadores rápidos? | Sustituir la subasta diaria por un libro de órdenes continuo. Es otro motor, mucho más lento. |
| **Desigualdad y linajes** | ¿Cuánta desigualdad sale solo de la suerte? | Una reproducción que no parta la fortuna. Hoy nadie puede ser mucho más rico que la media. |
| **Estrategias que nacen de reglas al azar** | ¿Encuentra la selección estrategias que nadie ha escrito? ¿Llega siempre a las mismas? | Un genoma de reglas (qué mirar, cómo combinarlo, cuándo operar) en vez de 25 estrategias fijas. |
| **Una economía que responde a la bolsa** | ¿Puede un crash traer una recesión, y esta otro crash? | Que la riqueza cambie el consumo, y que el banco dañado preste menos a las empresas. |
| **Días movidos que nacen dentro** | ¿Por qué vienen juntos los días movidos? Hoy está puesto en las noticias. | Un mecanismo de los inversores: por ejemplo, que un susto haga mirar la cartera más a menudo durante semanas. Se probaría con las rachas de noticias apagadas. |
| **Otro patrón que no sea EE. UU.** | ¿Dependen las conclusiones de haber ajustado con esa bolsa? | Series largas de otros países y una calibración aparte. |

## Lo que se sabe flojo en el modelo

Son buenos sitios por donde empezar a mejorarlo. La lista completa está en el apartado 14 de [ESPECIFICACION.md](../ESPECIFICACION.md).

- En un día normal, que el precio se mueva mucho apenas hace que se negocie más. En las bolsas reales, sí.
- Las acciones apenas caen más juntas en los crashes que en los días tranquilos. En la realidad se nota mucho.
- La bolsa simulada está barata, y va de cara a barata menos que una real.
- El índice tiene todavía algo de inercia de semanas y meses. En la bolsa real casi no hay.
- Con una bajada de tipos por sorpresa, la bolsa se pasa un poco: un 5,7 % por punto el primer día, y en la real un 4.
- Las empresas baratas rinden demasiado.
- El dinero sin invertir va bajando durante toda la simulación.

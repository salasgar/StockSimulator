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

## Reglas comunes

- Las variantes se comparan **por parejas con la misma semilla**, con 5 años de rodaje que no cuentan.
- Pregunta, control, medida principal e hipótesis se escriben en `experimento.json` **antes** de lanzar.
- Semillas que no se hayan usado para calibrar (la calibración usó de la 101 a la 108).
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

*Característica 9.* Se deja pedir prestado hasta 1; 1,25; 1,5; 2; 3 y 4 veces lo propio.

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

## Lo primero: arreglar el modelo y repetir

Los experimentos hechos señalan cuatro cosas que hay que arreglar. Todas cambian los números, así que obligan a volver a ajustar el modelo, a mirar otra vez los 17 hechos y a repetir los experimentos.

| Qué falla | Qué se ve | Qué habría que hacer |
|---|---|---|
| **El índice tiene inercia de semanas** | Medido mes a mes se mueve mucho más que medido día a día. En la bolsa real, casi lo mismo | Averiguar de dónde sale (se probaría con todos comprando al azar, sin memoria de las noticias y sin moda) y añadir a la lista de hechos cuánto se mueve la bolsa a un mes y a un año |
| **La bolsa responde mal a los tipos** | Tarda meses en subir cuando bajan; la de Estados Unidos lo hace el mismo día. Y, a la larga, el dinero barato la abarata por otro camino | Que el precio recoja la noticia de los tipos como las demás, ajustar la fuerza con la reacción medida por Bernanke y Kuttner (2005) y averiguar cuál es ese otro camino |
| **Las baratas rinden demasiado** | Casi 12 puntos al año entre baratas y caras; en la real, unos 5 | Averiguar por qué nadie corrige esa diferencia |
| **Tres detalles del programa** | Stop-loss y FOMO pierden compras a medias, y eso cambia una conclusión del experimento 7; el fondo índice invierte un día tarde; el 60/40 casi no corrige | Corregirlos |

### E8 bis. ¿La moda o el banco central?

El [experimento 8](08-moda-o-banco-central/) no pudo contestar. Para que pueda hacen falta dos cosas:

- **Medir la moda en dinero, no en gente.** Que los inversores FOMO tengan el 5, 10, 20 y 40 % del **dinero**, y que se mantenga durante toda la simulación.
- **Una bolsa que reaccione a los tipos como la real:** alrededor de un 4 % por cada punto que bajan por sorpresa, y el mismo día.

- **Control:** lo mismo, con ese dinero en manos de monos en vez de FOMO, para que los demás inversores tengan la misma parte en los dos casos. Y, para el banco central, una bolsa en la que nadie mire los tipos: el efecto tiene que salir cerca de cero, y si no, averiguar por qué antes de seguir.
- **Se mide:** las tres medidas de burbuja y los crashes. Si no coinciden, la respuesta es «depende».

### E7 bis. ¿Qué parte de lo que hacen los inversores trae los crashes?

Con las mismas noticias y todos comprando al azar casi no hay crashes, y al quitar el crédito, la moda, las ventas automáticas, los tipos y las quiebras siguen quedando dos de cada tres o más. ¿Qué es lo que falta?

- **Control:** la bolsa de monos con las mismas noticias, a la que se va añadiendo una cosa cada vez: que miren las noticias, que ajusten cuánta bolsa tienen, que sigan tendencias, que comparen precios.
- **Se mide:** crashes por siglo y la inercia del índice, por si son lo mismo.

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
- El índice tiene inercia de semanas y meses, que la bolsa real casi no tiene.
- La bolsa tarda meses en reaccionar a los tipos de interés, y las empresas baratas rinden demasiado.
- El dinero sin invertir va bajando durante toda la simulación.

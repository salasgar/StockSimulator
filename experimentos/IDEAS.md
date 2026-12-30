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
| [E5](05-invasion/) | ¿Quién desplaza a quién? | 2 |
| [E6](06-cuanta-indexacion/) | ¿Cuánta indexación aguanta un mercado? | 10 |
| [E7](07-por-que-hay-crashes/) | ¿Por qué hay crashes? | 3 y 9 |
| [E8](08-moda-o-banco-central/) | ¿Qué hincha más las burbujas: la moda o el banco central? | 4, 5 y 7 |
| [E9](09-se-extingue-el-fomo/) | ¿Se extingue el FOMO? | 4, 6 y 7 |
| [E10](10-cuanto-credito/) | ¿Cuánto crédito es demasiado? | 9 |
| [E11](11-rescate-del-banco-central/) | ¿El rescate del banco central evita los crashes o los agranda? | 5 |
| [E12](12-hacia-donde-van-los-genes/) | ¿Hacia dónde evolucionan los genes? | 6 |
| [E13](13-derivados/) | ¿Las opciones y los futuros dan estabilidad o provocan crashes? | 3 |
| [E14](14-apalancamiento/) | ¿Compensa endeudarse para invertir, y provoca crashes? | 6 y 9 |
| [E15](15-oro-y-plata/) | ¿Protege el oro en los crashes? ¿Es creíble un mercado de oro y plata? | 3 y 4 |

## Reglas comunes

- Las variantes se comparan **por parejas con la misma semilla**, con 5 años de rodaje que no cuentan.
- Pregunta, control, medida principal e hipótesis se escriben en `experimento.json` **antes** de lanzar.
- Semillas que no se hayan usado para calibrar (la del modelo 4 usó de la 11 a la 18 y de la 101 a la 108; la del modelo 5, de la 31 a la 36 y de la 401 a la 408; la de los derivados, de la 1201 a la 1206; la del oro y la plata, de la 3751 a la 3758).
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

### El torneo largo

*Característica 2.* Todas las estrategias a la vez, con selección, durante 200 años. El programa no llega: hacia los 120-180 años, el dinero o las acciones pasan de los números que admite. Habría que ampliarlo o quedarse en 100.

- **Control:** la liga de monos, igual de larga.
- **Se mide:** cuántas estrategias de peso quedan al final y si son las mismas en todas las semillas.

## Lo que han dejado abierto los experimentos hechos

Los cuatro fallos que señalaron los primeros experimentos se corrigieron en el modelo 5, y los cinco primeros experimentos se han repetido con él. Lo que sigue es lo que queda por contestar.

| Qué queda | Qué se ve | Qué habría que hacer |
|---|---|---|
| **Las baratas rinden demasiado** | El modelo 5 no lo ha corregido: entre las empresas baratas y las caras hay unos 10 puntos al año; en la bolsa real, unos 5 | Averiguar por qué nadie corrige esa diferencia. Afecta a lo que se dice de comprar barato y de comprar y mantener |
| **Por qué gana comprar y mantener** | Con el modelo 4, una copia de la bolsa entera, sin tocarla, también le ganaba al índice. Con el 5 no se ha repetido | Repetir esa copia con el modelo 5 y probar qué pasa si lo hace la mitad de la gente |
| **El dinero barato quita dinero** | Si nadie mira los tipos, bajarlos abarata la bolsa casi un 3 %: los depósitos pagan menos | Añadir a quien le pasa lo contrario: gente y empresas que deben dinero |
| **Los experimentos 5, 6 y 9 a 12, sin las noticias de fuera** | Se han hecho solo con las reglas normales, y las reglas comunes de arriba piden repetirlos | Repetir lo principal de cada uno con las noticias apagadas y, en el 5, con la misma exposición para todos |
| **Qué hace la selección con el FOMO** | Sin selección también se queda sin dinero, así que el control del experimento 9 no sirve para saberlo | Otro control, en el que el FOMO no pueda perder su parte |
| **Por qué el crédito trae crashes** | No parece que sea porque el banco obligue a vender (experimento 10) | Mirar si quien debe reduce su deuda por su cuenta cuando la bolsa baja, y qué pasa con lo que venden los que se arruinan |
| **Si el rescate funciona solo por la sorpresa** | El rescate evita crashes, y una bajada por sorpresa sube la bolsa en el acto (experimento 11) | Repetirlo con los inversores sin mirar los tipos, y con gente que se arriesgue más porque cuenta con el rescate |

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

### E15 bis. ¿Trae crashes huir de la bolsa cuando cae?

En el [experimento 15](15-oro-y-plata/) salió por un fallo, sin buscarlo: que unas 4 de cada 100 personas salgan de la bolsa cuando cae, al efectivo o al oro, trajo unos 5 crashes más por siglo. Es una comparación hecha después de mirar, con un control que no se diseñó para eso.

- **Variantes:** una estrategia que pasa a efectivo una parte de lo suyo cuando la bolsa cae, con el 2, 4 y 8 % de la gente; y la misma con salida al oro.
- **Control:** la misma gente con esa estrategia quieta (la parte fija en el fondo), en las mismas bolsas. Y todo, también sin las noticias de fuera.
- **Se mide:** crashes por siglo y su profundidad, y si la huida llega antes o después de que empiece la caída.

### Lo que han dejado los metales

- **La relación entre el oro y la plata tiende a subir** desde 63 en casi todas las bolsas del ajuste: la plata se abarata frente al oro. No se ha buscado por qué; una posibilidad es que las sorpresas del ciclo no tengan media cero.
- **El metal de fuera pesa cada vez más frente a la bolsa** (1,45 veces más a los 25 años), porque crece con la economía y la bolsa crece menos. En bolsas largas, lo que puedan mover los de aquí irá a menos.
- **El oro casi no va con la bolsa** (correlación anual de 0,01; en la realidad, −0,22). Si se quiere estudiar la huida al oro, el modelo no la trae: habría que ponerla (ver la tabla de ampliaciones).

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
| **Huida al oro de fuera** | ¿Protege el oro porque en los crashes todo el mundo lo quiere? | Que el resto del mundo quiera más oro cuando cae esta bolsa. Se dejó fuera a propósito: pondría a mano la respuesta a si el oro protege. Sería un brazo con un mando nuevo |
| **Fondos de oro y de plata** | Lo mismo que los lingotes, con otra forma de comprarlos | Dos fondos más con su precio, y vigilar que no den arbitrajes frente al metal |
| **Futuros y opciones sobre metales** | ¿Cambian las burbujas de la plata si se puede apostar a la baja? | Que la mesa que vende los contratos se cubra en un mercado que no es la bolsa |
| **Minas que cotizan** | ¿Amplifican las minas lo que hace el oro? | Empresas cuyo beneficio dependa del precio del metal: otro modelo de empresa |
| **Cobre, petróleo y demás materias primas** | ¿Qué pasa con algo que se gasta en vez de guardarse? | Un precio que dependa de las existencias, que aquí no importan |
| **Un banco central que compra oro** | Ninguna clara: los bancos centrales del mundo ya están en lo de fuera | Un mando más; solo si aparece una pregunta |
| **Rachas propias de los metales** | ¿Vienen juntos los días movidos del oro sin atarlos a los de la bolsa? | Otro proceso de noticias para los metales, con su ajuste |
| **Ponerse corto en metal y prestarlo** | Como los cortos en acciones | Prestar el metal, cobrar por ello y cerrar posiciones a la fuerza |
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

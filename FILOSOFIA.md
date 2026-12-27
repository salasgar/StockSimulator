# Filosofía del simulador de bolsa

Es el criterio para decidir qué experimentos merece la pena hacer y cómo plantearlos.

**Quién ha escrito qué.** La idea de la aplicación, las reglas del juego (muchas estrategias, quien se arruina
desaparece, quien prospera se parte en dos con mutaciones, gastos fijos, un banco que embarga y que además cotiza) y las
tres preguntas de partida son del autor del proyecto. El método viene de un proyecto hermano suyo sobre ecosistemas
virtuales, Ecosystems2027, y aquí está adaptado a la bolsa. **Todo lo demás lo ha redactado Claude** (la IA de Anthropic), que también
ha escrito el programa: «Cómo se aplica el método», las diez características, «Cómo sabremos que lo hemos conseguido», «En qué
orden» y «Otras características posibles». Son una propuesta, y el autor puede cambiarla.

## Las preguntas de partida

1. ¿Qué estrategia de inversión es mejor cuando hay que convivir con inversores que siguen otras: comprar lo barato
   (*value*), lo que sube (*momentum*), todo el índice (indexación), una cesta con reglas (*smart beta*), lo que crece
   (*growth*)…?
2. ¿Se producen crashes? ¿Por qué?
3. ¿Qué papel tiene el banco central en las burbujas? ¿Qué influye más: la moda y el miedo a quedarse fuera (FOMO), o el
   banco central?

## El método

1. **Observamos** una característica de los mercados. Por ejemplo, que de vez en cuando la bolsa se hunde sin que haya
   una noticia que lo justifique.
2. **Diseñamos** un mercado virtual lo más sencillo posible que reproduzca de forma «natural» la característica que
   hemos observado.
3. **Estudiamos** cómo responde a cambios en las reglas o en los parámetros.
4. **Sacamos conclusiones.**

## Cómo se aplica el método

Primero, tres principios que cumple el programa entero:

- **Ninguna regla escribe en el precio.** El precio de cada acción sale de una subasta entre quienes quieren comprar y
  quienes quieren vender. Una regla puede cambiar lo que alguien está dispuesto a pagar, nunca el precio.
- **El dinero y las acciones se conservan,** al céntimo. Lo que uno gana ha salido de algún sitio, y se puede seguir.
- **Todo mecanismo se puede apagar.** Apagado, no cambia la suerte de los demás. Así se sabe a qué se debe lo que
  aparece.

Y después, la forma de trabajar:

- **«Natural» quiere decir que la característica no está escrita en las reglas.** Las reglas dicen qué puede hacer un
  inversor y cuánto le cuesta. Un crash programado para el año 20 no es un crash; uno que sale de que muchos venden a la
  vez, sí.
- **Lo que viene de fuera se dice.** Aquí hay cosas que no nacen de los inversores: las noticias, y que lleguen a rachas.
  Que los días movidos vengan juntos, por ejemplo, está puesto en las noticias. El simulador lo enseña, pero **no lo
  explica**, y no se presenta como un hallazgo.
- **Ajustar y comprobar son cosas distintas.** Los números del modelo se han movido hasta que salieran once hechos típicos
  de las bolsas (la volatilidad, el PER, los días extremos…). Que esos once se cumplan no demuestra nada. La prueba son los
  otros seis, que no se usaron para ajustar, y aun así un mercado de puro azar cumple también algunos de ellos.
- **Una regla nueva cada vez,** y siempre como una opción que se puede quitar.
- **Cada medida lleva su control.** Para saber si una estrategia es buena, se compara con la *liga de monos*: las mismas
  etiquetas, pero todos compran al azar. Siempre hay un ganador, también entre los monos. Para saber si una regla es la causa de algo, se repite
  sin ella con las mismas semillas.
- **Varias semillas.** Una semilla es un mundo: el número del que sale todo el azar. Lo que pasa en una sola es una anécdota.
- **Lo que se va a medir se decide antes de mirar los resultados,** y se escribe en la ficha del experimento.
- **Un resultado negativo también cuenta.** Si algo no aparece, o no se puede distinguir de la suerte, se anota con la
  misma precisión. En la ficha se separa lo medido de lo que es una hipótesis.
- **No es un consejo de inversión.** Lo que gana aquí gana entre estos inversores y con estas reglas.

## Las características que queremos reproducir

### 1. Se mueve como una bolsa

Lo que hizo la bolsa ayer casi no dice nada de lo que hará hoy, pero los días movidos vienen juntos, y los sustos son
mucho mayores de lo que predice una campana de Gauss. Son rasgos que se repiten en casi todas las bolsas y todas las
épocas. ¿Cuántos salen aquí? ¿Cuáles nacen de los inversores y cuáles hay que ponerlos desde fuera?

### 2. Conviven estrategias distintas

En una bolsa de verdad hay quien compra lo barato, quien compra lo que sube y quien compra todo. Llevan mucho
tiempo conviviendo, y ninguna ha echado a las demás. Es la biodiversidad de los mercados. ¿Se mantiene cuando a las
estrategias les toca competir? ¿Protege ser raro, porque nadie más busca lo mismo que tú?

### 3. Los crashes

A veces la bolsa pierde una quinta parte en unas semanas. Unas veces hay un motivo (una crisis, una guerra) y otras nadie
sabe explicarlo ni años después. ¿Qué parte de una caída estaba en las noticias y qué parte la pusieron los propios
inversores? ¿Qué regla hay que quitar para que dejen de ocurrir?

### 4. Las burbujas

El precio se aleja durante años de lo que valen las empresas, y vuelve. ¿Cuánto dura? ¿Estalla siempre de golpe, o se
puede desinflar despacio?

### 5. El banco central

Aquí no hay nada que conseguir, sino que comparar: la misma economía con distinta política. Con el dinero más barato, lo
mismo vale más, y eso no es una burbuja. ¿Se paga además de más? ¿Un banco central que acude al rescate evita los crashes o los
aplaza y los agranda?

### 6. La selección natural actúa

Quien lo hace mal se arruina y desaparece; quien lo hace bien se parte en dos, y las mitades heredan su manera de invertir con
pequeños cambios. ¿Mejoran con eso los inversores, o solo sobreviven los afortunados? Para distinguirlo, cada inversor
lleva también *genes testigo*, que no sirven para nada: lo que cambien ellos es puro azar.

### 7. Contagio y modas

La gente mira cómo les va a los demás, y el dinero llega tarde a lo que ya ha subido. Por eso quienes invierten en un
fondo suelen ganar menos que el propio fondo. ¿Sale solo? ¿Cuánto cuesta seguir la moda?

### 8. Lo que funciona deja de funcionar

Una buena idea pierde valor cuando la copian muchos: todos quieren comprar lo mismo a la vez y lo encarecen. ¿A partir
de qué parte del dinero deja de compensar cada estrategia?

### 9. El crédito amplifica

Quien compra con dinero prestado tiene que vender si el precio baja, y al vender lo baja más. ¿Hay un nivel de deuda a
partir del cual el mercado se vuelve inestable? ¿Qué pasa cuando las pérdidas llegan al banco, que también cotiza?

### 10. Los precios nunca son perfectos

Si los precios fueran perfectos, nadie se molestaría en estudiar empresas, y entonces dejarían de serlo. Si casi todos se
indexan, ¿vuelve a compensar analizar? ¿Dónde está el equilibrio?

## Cómo sabremos que lo hemos conseguido

Para cada característica, qué tendría que verse y qué se mide. Las cifras concretas (cuántos años, cuántas semillas, qué
diferencia) se fijan en la ficha de cada experimento.

| Nº | Característica | Qué tendría que verse | Qué se mide |
|---|---|---|---|
| 1 | Se mueve como una bolsa | Que ayer no sirva para adivinar hoy, que los días movidos vengan juntos y que haya sustos mucho mayores que los de una campana de Gauss. | Los 17 hechos de la pantalla «Realismo», con su rango y con el dato de la bolsa real. Los hechos 1 a 9, 14 y 15 sirvieron para ajustar; la prueba son el 10, el 11, el 12, el 13, el 16 y el 17. |
| 2 | Conviven estrategias distintas | Después de 200 años siguen varias con una parte apreciable del dinero, y ser rara protege. | Cuántas estrategias de peso quedan, frente a las que quedan en la liga de monos. Parejas en las que cada una crece cuando es la minoritaria. |
| 3 | Los crashes | Caídas bruscas sin una noticia que las justifique, además de las crisis con motivo. | Crashes por siglo. Qué parte de cada caída explican las noticias. Cuántos desaparecen al quitar cada mecanismo y repetir el mismo futuro. |
| 4 | Las burbujas | El precio se separa durante años de lo que valen las empresas, y vuelve. | Cuánto se paga de más, de media en el tiempo; episodios por década; qué parte acaba en crash. |
| 5 | El banco central | La misma economía da bolsas distintas según la política de tipos. | Lo que se paga de más, los crashes y las ruinas, por parejas de simulaciones con la misma semilla. Aparte, lo que suben los precios porque el dinero está más barato, que no es burbuja. |
| 6 | La selección natural actúa | Los que lo hacen mal desaparecen, y los genes que importan se apartan de los testigos. | Lo que gana cada estrategia de más, frente a lo que crece su parte del dinero. Los genes frente a los genes testigo. |
| 7 | Contagio y modas | El dinero llega tarde a lo que ya ha subido. | La diferencia entre lo que rinde una estrategia y lo que gana de verdad quien entra y sale de ella. Cuánto tarda el dinero en llegar tras una buena racha. |
| 8 | Lo que funciona deja de funcionar | Una buena estrategia pierde ventaja cuando la copian muchos. | Cuánto baja su ventaja al subir su parte del dinero, y con qué parte se anula. |
| 9 | El crédito amplifica | Una caída obliga a vender, las ventas traen más caída, y las pérdidas llegan al banco. | Las ventas forzosas, las pérdidas del banco y el nivel de deuda a partir del cual hay más crashes. |
| 10 | Los precios nunca son perfectos | Si casi todos se indexan, vuelve a compensar analizar empresas. | Cuánto se separan los precios de lo que valen las empresas, según cuántos se indexan. |

## En qué orden

- **La 1 va antes que todas.** Si el mercado no se mueve como una bolsa, lo que se concluya de las demás no vale.
- **La 2 va antes que la 6.** Para saber si la selección actúa, antes hay que saber qué hace el azar solo (la liga de
  monos).
- **La 3 y la 4 van antes que la 5.** Para saber qué efecto tiene el banco central en los crashes y las burbujas, primero hay
  que saber medirlos.
- **La 7, la 8 y la 9 van por libre.**
- **La 10 se apoya en la 8:** es la misma pregunta hecha a la indexación.

## Otras características posibles

Van sin número porque el programa todavía no puede estudiarlas. Si alguna se hace, se numera y sube a la lista.

- **Las ventas en corto.** Aquí nadie puede apostar a que una acción baja: quien la ve cara solo puede no comprarla. ¿Pinchan
  antes las burbujas cuando se puede?
- **La desigualdad y los linajes.** En la realidad, unos pocos tienen casi todo. Aquí no puede ocurrir, porque quien se hace
  rico se parte en dos.
- **Estrategias que nacen solas.** Hoy las 25 estrategias están escritas de antemano y solo cambian sus números. ¿Y si se siembran
  reglas al azar y la selección encuentra las suyas?
- **Varios países y divisas.** ¿Se contagian los crashes de una bolsa a otra?
- **Una economía que responde a la bolsa.** Hoy la economía influye en la bolsa y apenas al revés. En la realidad, un crash
  puede traer una recesión.
- **Rachas que nacen dentro.** Que los días movidos vengan juntos está puesto en las noticias. ¿Qué tendrían que hacer los inversores
  para que saliera solo?

## Dónde está cada una

- Lo que se ha visto hasta ahora, con las respuestas a las preguntas de partida, en [experimentos/HALLAZGOS.md](experimentos/HALLAZGOS.md).
- Los experimentos que faltan y las ampliaciones, en [experimentos/IDEAS.md](experimentos/IDEAS.md).
- Las fichas y los resultados de los que están en marcha o hechos, en [experimentos/](experimentos/), y también en la pantalla «Experimentos»
  de la aplicación.
- Cómo funciona el modelo, qué viene de fuera y qué no se cumple, en [ESPECIFICACION.md](ESPECIFICACION.md).

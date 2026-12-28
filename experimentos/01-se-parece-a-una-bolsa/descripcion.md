# La respuesta

**Bastante, pero no del todo.** Miramos 17 rasgos, y la bolsa de en medio de las veinte pasa 16. El que falla es que **hay demasiadas caídas grandes**: 34 de más del 20 % por siglo, cuando el límite es 33. Las bolsas que cumplen los 17 a la vez son **5 de 20**.

**Un mercado donde todos compran al azar ya cumple 14 de los 17.** Así que la mayoría de esos parecidos no necesitan que haya estrategias. Lo que queda cuando se quitan son las noticias que el programa inventa y la forma de cruzar las órdenes. Cuál de las dos pone cada rasgo no se ha probado aquí.

Lo que sí aportan las estrategias: que se negocie más los días agitados, que las bajadas grandes sean más bruscas que las subidas y que, después de una caída, la bolsa se mueva más. **También los crashes** (caer un 20 % en dos meses o menos): 20,4 por siglo con estrategias y 7,6 con las mismas noticias y todos comprando al azar.

# Qué ha cambiado al arreglar el modelo

Se ha repetido con el modelo 5, que corrige cuatro fallos, y con veinte bolsas nuevas. La pregunta y los límites son los mismos.

| Conclusión del modelo 4 | Con el modelo 5 |
|---|---|
| La bolsa de en medio cumple los 17 rasgos | **Cambia:** cumple 16. Las caídas del 20 % se pasan del límite (34,3 por siglo; antes, 32,5) |
| Solo 2 de 20 bolsas cumplen los 17 a la vez | **Mejora:** 5 de 20 |
| El índice tiene inercia: cada mes se parece al anterior en 0,23 | **Corregido casi del todo:** 0,09. En la bolsa real, entre −0,04 y 0,09 |
| Comprando al azar se cumplen 13 rasgos | **Cambia un poco:** 14. Ahora también así la bolsa se mueve lo bastante y las acciones van bastante juntas |
| Con estrategias hay ocho veces más crashes que al azar | **Cambia:** algo menos de tres veces más. Al azar hay más que antes (7,6 por siglo en vez de 2,2) |
| Los crashes van a menos con los años | **Casi se retira:** hay más en los primeros diez años (30 por siglo), y después ya no bajan (unos 18) |

# Qué se ha hecho

Veinte bolsas inventadas de 50 años cada una, ninguna usada para ajustar el programa. Cada bolsa se ha simulado dos veces, con las mismas noticias: una con las 25 estrategias y otra en la que los 1000 inversores son «monos», que compran y venden al azar. En las dos hay alguien que siempre ofrece comprar y vender un poco, como en las bolsas reales.

Los límites de cada rasgo se fijaron antes, a partir de datos de la bolsa de Estados Unidos. Hay una excepción: el de «lo de ayer no sirve para adivinar lo de hoy» se ensanchó cuando ya se sabía que una versión anterior daba valores altos. La de ahora cumple también el límite de partida. Se da por bueno un rasgo si lo cumple la bolsa que queda en medio de las veinte (en las caídas, la media).

# Lo que ha salido

| Rasgo | Se da por bueno | Con todas las estrategias | Bolsas que lo cumplen | Solo con monos |
|---|---|---|---|---|
| Cuánto se mueve la bolsa en un año | 12 a 22 % | 16,7 % | 20 de 20 | 14,5 % |
| Cuánto se mueve una acción en un año | 22 a 45 % | 33,1 % | 20 de 20 | 27,9 % |
| Las acciones se mueven juntas (0 = nada, 1 = del todo) | 0,15 a 0,50 | 0,19 | 20 de 20 | 0,19 |
| Lo de ayer no sirve para adivinar lo de hoy (0 = nada) | −0,10 a 0,20 | −0,02 | 20 de 20 | 0,01 |
| Los días agitados vienen juntos (0 = nada) | 0,15 a 0,50 | 0,17 | 19 de 20 | 0,17 |
| Después de una caída, la bolsa se mueve más (negativo = sí) | hasta −0,02 | −0,03 | 19 de 20 | **−0,019: no, por poco** |
| Se negocia más cuando el precio se mueve (0 = da igual) | desde 0,15 | 0,17 | 15 de 20 | **−0,06: no** |
| Las bajadas son más bruscas que las subidas (negativo = sí) | hasta 0 | −0,20 | 17 de 20 | **0,14: no** |
| PER: años de beneficios que se pagan | 12 a 22 | 14,7 | 20 de 20 | 17,4 |
| Lo que gana la bolsa al año, sin inflación | 4 a 9 % | 5,1 % | 20 de 20 | 5,0 % |
| Caídas de más del 20 %, por siglo | 8 a 33 | **34,3 (32,1 a 36,6): no** | 7 de 20 | 23,2 |
| Caídas de más del 50 %, por siglo | 0 a 5 | 2,4 | 20 de 20 | 1,7 |
| Cada mes se parece al anterior (0 = nada; no es uno de los 17) | −0,10 a 0,15 | 0,09 | 16 de 20 | 0,07 |
| Crashes, por siglo (no es uno de los 17) | – | 20,4 (17,9 a 23,0) | – | 7,6 (6,0 a 9,2) |

Los cinco rasgos que no están en la tabla se cumplen en los dos casos. Entre paréntesis, el intervalo del 95 %: lo que puede variar la media por la suerte de las veinte bolsas.

**Con los crashes acierta en cuántos hay.** Contados igual, en la bolsa de Estados Unidos salen 20 por siglo desde 1926. No es una prueba independiente: el modelo se ajustó mirando cuánto se mueve y cuánto cae esa bolsa.

**Lo que se esperaba y no ha salido.** Antes de lanzar se escribió que la bolsa de en medio cumpliría los 17 y que con los monos fallarían los mismos cuatro rasgos que con el modelo 4. No ha sido así en ninguna de las dos cosas.

# Lo que no se puede concluir

- **Que el modelo explique la bolsa.** Que dos cosas se parezcan no significa que funcionen igual. Que los días agitados vengan juntos, por ejemplo, está puesto desde fuera: las noticias del programa ya llegan a rachas.
- **Que las caídas del 20 % fallen por mucho.** El límite es 33 y sale 34,3, con un intervalo que lo incluye (32,1 a 36,6). Con las ocho bolsas que se usaron para comprobar el modelo salían 32. Está en la raya, y del lado malo. En la bolsa de Estados Unidos salen entre 17 y 38, según la época.
- **Que la inercia haya desaparecido.** Está dentro del límite en 16 de las 20 bolsas y es menos de la mitad que antes, pero queda en la parte alta de lo que se ve en la bolsa real. El modelo 5 se ajustó mirándola, con otras bolsas.
- **Que se negocie como en la bolsa real.** La relación entre lo que se negocia y lo que se mueve el precio es mucho más débil (0,17 frente a 0,28-0,63).
- **Que los 17 aciertos sean 17 pruebas.** Once de los rasgos se usaron para ajustar el programa (con otras semillas). Solo seis son una comprobación limpia, y cuatro de esos seis los cumple a menudo hasta una serie de números al azar.

Lo que salió con el modelo 4 está en [modelo-4](modelo-4/descripcion.md). Es una bolsa inventada para aprender. No sirve para predecir la de verdad ni es un consejo de inversión.

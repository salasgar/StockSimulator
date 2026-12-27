# La respuesta

**Bastante, pero no del todo.** Miramos 17 rasgos, y la bolsa de en medio de las veinte los pasa todos. Pero **solo 2 de las 20 bolsas cumplen los 17 a la vez**: lo normal es cumplir 15 o 16.

**Un mercado donde todos compran al azar ya cumple 13 de los 17.** Así que la mayoría de esos parecidos no necesitan que haya estrategias. Lo que queda cuando se quitan son las noticias que el programa inventa y la forma de cruzar las órdenes. Cuál de las dos pone cada rasgo no se ha probado aquí.

Lo que sí aportan las estrategias: que la bolsa se mueva tanto como una de verdad, que las acciones suban y bajen más juntas, que se negocie más los días agitados y que las bajadas grandes sean más bruscas que las subidas. **También las caídas:** el doble de las de más del 20 %, y ocho veces más crashes (caer un 20 % en dos meses o menos), con las mismas noticias.

# Qué se ha hecho

Veinte bolsas inventadas de 50 años cada una, ninguna usada para ajustar el programa. Cada bolsa se ha simulado dos veces, con las mismas noticias: una con las 25 estrategias y otra en la que los 1000 inversores son «monos», que compran y venden al azar. En las dos hay alguien que siempre ofrece comprar y vender un poco, como en las bolsas reales.

Los límites de cada rasgo se fijaron antes, a partir de datos de la bolsa de Estados Unidos. Hay una excepción: el de «lo de ayer no sirve para adivinar lo de hoy» se ensanchó cuando ya se sabía que una versión anterior daba valores altos. La de ahora cumple también el límite de partida. Se da por bueno un rasgo si lo cumple la bolsa que queda en medio de las veinte (en las caídas, la media).

# Lo que ha salido

| Rasgo | Se da por bueno | Con todas las estrategias | Bolsas que lo cumplen | Solo con monos |
|---|---|---|---|---|
| Cuánto se mueve la bolsa en un año | 12 a 22 % | 14,4 % | 19 de 20 | **10,5 %: no** |
| Cuánto se mueve una acción en un año | 22 a 45 % | 30,2 % | 20 de 20 | 22,3 % |
| Las acciones se mueven juntas (0 = nada, 1 = del todo) | 0,15 a 0,50 | 0,18 | 16 de 20 | **0,14: no** |
| Lo de ayer no sirve para adivinar lo de hoy (0 = nada) | −0,10 a 0,20 | 0,02 | 20 de 20 | 0,00 |
| Los días agitados vienen juntos (0 = nada) | 0,15 a 0,50 | 0,18 | 18 de 20 | 0,18 |
| Se negocia más cuando el precio se mueve (0 = da igual) | desde 0,15 | 0,17 | 13 de 20 | **−0,07: no** |
| Las bajadas son más bruscas que las subidas (negativo = sí) | hasta 0 | −0,45 | 20 de 20 | **0,09: no** |
| PER: años de beneficios que se pagan | 12 a 22 | 14,3 | 20 de 20 | 17,5 |
| Lo que gana la bolsa al año, sin inflación | 4 a 9 % | 5,2 % | 20 de 20 | 4,7 % |
| Caídas de más del 20 %, por siglo | 8 a 33 | 32,5 | **8 de 20** | 15,9 |
| Caídas de más del 50 %, por siglo | 0 a 5 | 2,8 | 18 de 20 | 1,9 |
| Crashes, por siglo (no es uno de los 17) | – | 17,6 (15,4 a 20,0) | – | 2,2 (1,4 a 3,0) |

Los seis rasgos que no están en la tabla se cumplen en los dos casos. Entre paréntesis, el intervalo del 95 %: lo que puede variar la media por la suerte de las veinte bolsas.

**Con los crashes acierta más o menos en cuántos hay.** Contados igual, en la bolsa de Estados Unidos salen 20 por siglo desde 1926.

**Y van a menos con los años.** En los primeros veinte años hay unos 27 por siglo, y a partir de ahí bastantes menos. Por eso la cifra cambia según cuántos años se miren.

**Lo que se esperaba y no ha salido.** Se esperaba que los monos fallaran también en tres o cuatro rasgos más, como que lo de ayer no sirva para adivinar lo de hoy o cuánto cambian de manos las acciones. No fallan.

# Lo que no se puede concluir

- **Que el modelo explique la bolsa.** Que dos cosas se parezcan no significa que funcionen igual. Que los días agitados vengan juntos, por ejemplo, está puesto desde fuera: las noticias del programa ya llegan a rachas.
- **Que se mueva como una bolsa a cualquier plazo.** Este es un rasgo que no estaba en la lista, se miró después **y no se cumple**. En ocho bolsas aparte, el índice se mueve de un día a otro como el de Estados Unidos (13,9 y 14,7 % al año), pero de un año a otro, bastante más (21,6 y 16,3 %). Es porque tiene inercia: cada mes se parece algo al anterior (0,23, cuando en la real es casi 0). «Lo de ayer no sirve para adivinar lo de hoy» no lo ve, porque solo mira un día.
- **Que cumpla de sobra.** Hay demasiadas caídas del 20 %: en 12 de las 20 bolsas se pasa del límite, y el rasgo se da por bueno solo porque en las caídas se mira la media. Con la bolsa de en medio, 34, no pasaría. Y la relación entre lo que se negocia y lo que se mueve el precio es mucho más débil que en la bolsa real (0,17 frente a 0,28-0,63).
- **Que los 17 aciertos sean 17 pruebas.** Once de los rasgos se usaron para ajustar el programa (con otras semillas). Solo seis son una comprobación limpia, y cuatro de esos seis los cumple a menudo hasta una serie de números al azar.

Es una bolsa inventada para aprender. No sirve para predecir la de verdad ni es un consejo de inversión.

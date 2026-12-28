# La respuesta

**¿Desaparecen los inversores con FOMO (el miedo a quedarse fuera) si la selección natural actúa mucho tiempo?** Su dinero, sí: en la primera década tienen el 0,7 % del dinero de la bolsa, en la segunda el 0,08 %, y a partir de los 100 años menos de 5 euros de cada 100 000. **Pero pasa lo mismo sin selección.** En el control, donde no nace ni muere nadie, el FOMO también se queda sin dinero, algo más despacio: lo pierde operando. Así que, con la regla escrita antes de lanzar, **la selección no lo hace retroceder**: ya se extingue solo.

**¿Y con él las burbujas y los crashes?** No. En los tres casos la bolsa se va encareciendo con los años y las burbujas de los últimos 50 años son las mayores. Con selección, al final, la bolsa está algo menos cara que sin ella, y eso es lo que la regla escrita llamaba «acaba con las burbujas»; pero las burbujas no acaban, y no puede ser cosa del FOMO, que ya no tiene dinero en ninguno de los dos. **Con selección hay más crashes al final que sin ella**: 24 por siglo frente a 14 (+10; de 4 a 19). En los dos casos bajan hacia el final, y sin selección bajan más.

**¿Vuelven con las oleadas de novatos?** Las oleadas traen gente, unos 200 vivos más, pero no traen dinero al FOMO: en los últimos 50 años su parte se queda entre el 0,01 y el 0,03 %. No se sabe si traen más burbujas o crashes que la selección sola.

**¿Era lo que se esperaba?** Que el FOMO perdiera casi todo su dinero en las primeras décadas, sí; que la mutación lo mantuviera vivo, solo en número de personas. Que las burbujas y los crashes casi no cambiaran, no: cambian mucho con los años, pero no por el FOMO. Que con oleadas su parte subiera y bajara con la bolsa, no. Y que no hubiera un desfase claro entre el FOMO y las burbujas, sí.

# Qué se ha hecho

Bolsas inventadas de 1000 inversores y 40 empresas, con todas las estrategias, 5 años de preparación y **150 que se miden**. Tres variantes:

- **Selección:** como viene de fábrica. Los que se arruinan salen, los que prosperan se dividen en dos y los hijos heredan los genes con alguna mutación.
- **Oleadas:** lo mismo, y además, de vez en cuando, llega una tanda de novatos (el 10 %).
- **Sujeta (el control):** no nace ni muere nadie, y cada uno gasta la misma parte de lo que tiene.

Cinco bolsas por variante (semillas 2901-2905), las mismas en las tres. Lo que se iba a medir y qué contaría como cada respuesta se escribió antes de lanzar.

**Cómo se mide la burbuja:** cada semana se compara lo que vale en bolsa toda la bolsa con lo que valen de verdad las empresas (el simulador lo sabe; los inversores no), en logaritmos. Lo normal es la mediana de esa cifra en la bolsa sujeta con la misma semilla. La burbuja es lo que se pasa de lo normal, contando solo cuando se pasa. Una burbuja media de 0,25 es estar, de media, un 28 % por encima de lo normal; una de 0,45, un 57 %.

**Dos cambios antes de mirar resultados.** Se pensó en 200 años y 6 bolsas. A los 177 años, el número de acciones de una empresa no cabe en los enteros que usa el motor, así que se quedó en 150. Y la bolsa sujeta de la sexta semilla se para siempre en el mismo sitio, a los 121 años, porque el dinero total pasa del tope que el motor comprueba para que las sumas sigan siendo exactas. Sin ella esa semilla no tiene control, y se quitó entera. Las dos cosas son límites del motor, que no se ha tocado.

# Lo que ha salido

## La parte del dinero que tiene el FOMO

Media de las cinco bolsas, en cada década:

| Década | 1 | 2 | 3 | 4 | 5 | 6-10 | 11-15 |
|---|---|---|---|---|---|---|---|
| Selección | 0,69 % | 0,08 % | 0,02 % | 0,01 % | 0,00 % | 0,00-0,03 % | 0,00 % |
| Oleadas | 0,66 % | 0,05 % | 0,00 % | 0,01 % | 0,03 % | 0,00-0,02 % | 0,01-0,03 % |
| Sujeta | 0,89 % | 0,32 % | 0,18 % | 0,11 % | 0,07 % | 0,01-0,04 % | 0,00 % |

En la primera década la selección ya le quita al FOMO 0,2 puntos más que la sujeta (de 0,1 a 0,3). En la última, los tres están en cero: la diferencia es 0.

## Burbujas y crashes en los últimos 50 años (décadas 11 a 15)

| | Burbuja media | Frente a la sujeta | Crashes por siglo | Frente a la sujeta |
|---|---|---|---|---|
| Selección | 0,25 | −0,20 (−0,29 a −0,15) | 24 | +10 (4 a 19) |
| Oleadas | 0,32 | −0,13 (−0,22 a 0,01) | 34 | +20 (2 a 36) |
| Sujeta | 0,45 | | 14 | |

- **Oleadas frente a selección sola:** burbuja +0,07 (−0,08 a 0,23) y +10 crashes por siglo (−5 a 31). No se sabe.
- **En los primeros 50 años** las tres variantes tienen los mismos crashes (selección frente a sujeta, −0,4 por siglo; −5,6 a 4,4). Con oleadas la burbuja es algo mayor que con selección sola (+0,05; 0,03 a 0,10).

## Cómo cambian con los años

| Década | 1 | 3 | 5 | 7 | 9 | 11 | 13 | 15 |
|---|---|---|---|---|---|---|---|---|
| Burbuja, selección | 0,08 | 0,01 | 0,01 | 0,05 | 0,11 | 0,14 | 0,17 | 0,46 |
| Burbuja, sujeta | 0,06 | 0,00 | 0,00 | 0,01 | 0,11 | 0,24 | 0,37 | 0,76 |
| Crashes por siglo, selección | 28 | 14 | 10 | 36 | 42 | 36 | 22 | 14 |
| Crashes por siglo, sujeta | 22 | 22 | 16 | 46 | 28 | 20 | 14 | 4 |

En las tres variantes la bolsa se encarece con el tiempo frente a lo que valen las empresas, y más sin selección: en los últimos diez años, de media, un 54 % por encima de lo que valen con selección, un 67 % con oleadas y un 108 % sin selección (en la primera década, entre un 8 % por debajo y un 3 % por encima). **No se sabe por qué.** Se miró si sin selección se acumula más dinero, y no: el dinero total crece parecido en las tres (se multiplica por entre 124 y 285 en los 150 años).

## El desfase entre el FOMO y las burbujas

Año a año, la correlación entre la parte del FOMO y la burbuja, adelantando o retrasando una de las dos hasta 5 años, es casi nula (mediana −0,07 con selección y 0,06 con oleadas), y el retraso con más correlación cambia de una bolsa a otra. Con tan poco dinero en el FOMO no podía salir otra cosa.

# Hasta dónde llega

- **Cinco bolsas.** Los intervalos son aproximados.
- **El control no era lo que se creía.** Se pensó que, sin nacimientos ni muertes, el FOMO no podría extinguirse. Pero la medida es su parte del dinero, y esa se pierde operando mal. Para separar el efecto de la selección habría hecho falta otra variante, por ejemplo una en que el FOMO no pueda perder su parte.
- **Lo que cambia en las burbujas y los crashes al final no es por el FOMO**, que ya no tiene dinero. Es por algo más de lo que cambia la selección (qué estrategias quedan, con qué genes y con cuánto dinero), y no se ha separado.
- **150 años son muchos para este motor.** Las acciones y el dinero crecen hasta rozar los límites de los números que usa. Las burbujas grandes de los últimos años pueden tener que ver con ese crecimiento; no se ha comprobado.
- El FOMO empieza con muy poco dinero (menos del 1 %), como viene de fábrica. Con más dinero, la respuesta podría ser otra (hallazgo 13).

# Cómo repetirlo

- `node experimentos/09-se-extingue-el-fomo/lote.mjs --experimento 09`: las 15 simulaciones, unos 30 minutos con 3 procesos.
- `node experimentos/09-se-extingue-el-fomo/analizar.mjs`: escribe `resultados.json`.

Es una bolsa inventada para aprender y no es un consejo de inversión.

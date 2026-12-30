# La respuesta

**El oro no cae con la bolsa en los crashes, pero tampoco la compensa: sube un poco.** Mientras la bolsa pierde (mediana) un 28 %, el oro gana un 1,1 % (de 0,1 a 2,3). Según el criterio escrito antes, eso es «protege»; en la práctica, es no perder.

- **Lo poco que sube lo ponen los inversores de aquí** (+0,8 %; de 0,5 a 1,0), no el resto del mundo (+0,2 %). Las sorpresas de tipos y del ciclo no cambian nada que se pueda medir, y el orden de las ventas forzosas no llegó a importar nunca.
- **Un 10 % de oro mejora la cartera, pero poco y porque se ha supuesto que el oro rinde algo**: el Sharpe pasa de 0,285 a 0,297, y la peor caída, del 50 al 46 %. Si el oro no rindiera nada a la larga, ya no se puede decir que mejore.
- **Tener metal en vez de efectivo cambia muy poco la bolsa**: 2,1 crashes más por siglo (de 0,3 a 4,0) sobre 25, que según el criterio es «más», y la bolsa algo más cara y movida, en cantidades de décimas.
- **Hay burbujas de plata (unas 5 por siglo) y vienen de fuera**: sin noticias de fuera no hay ninguna, y los inversores de aquí las frenan. De oro, casi ninguna.
- **Qué estrategia es mejor no cambia.**

**¿Era lo que se esperaba?** En lo del oro y la cartera, sí. Que la bolsa notara el metal, no; y lo que se vio por el camino (abajo, «Un fallo en el control») tampoco: que unas pocas estrategias que huyen de la bolsa cuando cae, al efectivo o al oro, traen más crashes.

Lo de abajo, hasta «Lo que ha salido», se escribió y se comiteó antes de lanzar.

# Qué se ha hecho

Bolsas inventadas de 1000 inversores y 40 empresas, 25 años cada una (después de 5 de rodaje, que no se miden), en las que se puede comprar oro y plata: lingotes guardados en una cámara, que pagan custodia y no dan
nada. Su precio sale cada día de una subasta entre los inversores de esta bolsa y **el resto del mundo**, que tiene casi todo el metal, quiere menos cuanto más caro está, y cambia de opinión por noticias propias, por
las sorpresas en el tipo de interés real y, la plata, por las del ciclo de la economía. Lo que rinde el metal a la larga (un 1,3 % al año sobre la inflación, lo del oro de 1900 a hoy) **es un dato de entrada, no
un resultado**. Cómo funciona todo: `ESPECIFICACION.md`, apartado 18.

**El ajuste, antes de esto.** Solo se ajustaron el tamaño de las noticias de fuera del oro y de la plata, cuánto van juntas y cuánto duran, contra cinco hechos de los metales reales (M1-M5, abajo), con otras
semillas (3751-3758) y **sin nadie de aquí en metal**: con el precio que pone solo el resto del mundo. Así el ajuste no se come lo que nace dentro, que es lo que se quiere medir. Nada de la bolsa se tocó.

**Lo que salió del ajuste** (`ajuste-metales/hechos.json`, 8 bolsas por punto; mediana de las 8). Con los valores de partida del diseño se cumplían M1, M2, M3 y M5, pero la relación oro/plata se abría demasiado: su percentil 95 quedaba en 138, y se pide
126 como mucho. Más ruido en la plata la abría más (169) y menos correlación no la cerraba (134). Lo que la cierra es que las noticias de fuera duren menos: con una vida media de 7 años, 123; con 5, 110. **Se cambió solo eso: `metales.memoria`, de 10 a 5 años.**
Con 5 años, en diez queda una cuarta parte de una noticia, que encaja con «vuelve a la media en unos 10 años» (Erb y Harvey) tan bien o mejor que 10. Lo demás no cambia: volatilidad del oro 15,9 % al año, la plata 1,9 veces más, correlación
semanal 0,66, relación mediana 74 (percentiles 5 y 95: 40 y 110), peor caída real del oro en 25 años 49 %. **M4 es el que va más justo**: con 5 años lo cumplen 7 de las 8 bolsas en la mediana y 5 de 8 en los percentiles.
La relación tiende a subir desde 63 (la plata se abarata frente al oro) en casi todos los puntos; no se ha buscado por qué.

## Los brazos

La misma bolsa (la misma semilla) se repite cambiando una cosa:

| Brazo | Qué es | Semillas | Para qué |
|---|---|---|---|
| **B** | Sin metales, **con la misma gente que D**: las seis estrategias de metal guardan su parte de metal en efectivo | 3701-3740 | El control |
| **D** | Con oro y plata, todo de fábrica | 3701-3740 | |
| B0 y D0 | B y D sin las noticias de fuera de la bolsa (prima exterior y rachas a 0) | 3701-3740 | Lo que dependa de esas noticias |
| A | Sin metales y con la gente de siempre | 3701-3712 | Referencia: D − A mezclaría gente nueva y metal |
| E1 | D sin sorpresas de tipos ni del ciclo en el metal | 3701-3712 | Cuánto del oro en los crashes viene de ahí |
| E2 · E3 | D con el metal sin tendencia (0 %) · con la del oro desde 1971 (4,7 %) | 3701-3712 | Cuánto depende la pregunta 2 de un dato de entrada |
| E4 | D sin que «Persigue a los metales» compre metal (la misma gente) | 3701-3712 | De dónde salen las burbujas de metal |
| E5 | D sin noticias de fuera del metal | 3701-3712 | Burbujas sin nada de fuera |
| E6a · E6b | D con un tercio · el triple de metal fuera | 3701-3712 | Cuánto depende todo de un tamaño que no tiene dato |
| E7 | D con el metal vendido lo último en las ventas forzosas | 3701-3712 | Cuánto del oro en los crashes viene de esas ventas |

268 simulaciones. Los brazos E se comparan con D en sus mismas 12 semillas, por parejas.

## Criterios, escritos antes de lanzar

Intervalos del 95 % remuestreando semillas (la unidad es la bolsa: los crashes de una misma bolsa no son independientes). No se añaden semillas después de mirar.

1. **¿Protege el oro en los crashes?** En D, por cada crash (caída de un 20 % o más en 42 sesiones o menos), lo que hace el oro entre el pico y el suelo de la bolsa. Mediana de todos.
   - *Protege*: el intervalo, entero sobre 0. *Cae con la bolsa*: entero bajo 0. *Ni una cosa ni otra*: contiene el 0 y es más estrecho que ±5 puntos. Si es más ancho: *no se puede responder con estas semillas*.
   - **Lo que se presenta como resultado del modelo es la parte de dentro**: lo que se aparta el precio del de fuera entre el pico y el suelo, que ponen los inversores de aquí (ventas forzosas incluidas; E7 − D dice cuánto es de ellas). La parte de fuera (sorpresas de tipos y del ciclo, noticias del metal) es consecuencia de las entradas, y se presenta así (E1 − D).
   - Tercera lectura: la regresión de Baur y Lucey (2010): rendimiento diario del oro contra el de la bolsa, con la pendiente de los días bajo el percentil 5, 2,5 y 1 de la bolsa.
   - Todo, también con D0.
2. **¿Mejora el oro una cartera?** Carteras de papel con las series de D (no mueven el precio): fondo índice con un 0, 5, 10, 15, 20, 25 o 30 % de oro (y aparte, de plata), reequilibradas cada mes, pagando la custodia. Rentabilidad
   real, Sharpe sobre el depósito y peor caída.
   - *Mejora* si con un 10 % (declarado antes: una sola comparación, no la mejor de seis) la diferencia de Sharpe con 0 % tiene el intervalo entero sobre 0. Los demás pesos solo se describen.
   - **Se dice antes de mirar que es casi mecánico**: añadir algo mejora el Sharpe si su Sharpe pasa de su correlación con la bolsa por el Sharpe de la bolsa, y aquí lo que rinde el oro (la tendencia) y parte de su correlación (el ciclo) son entradas. Se repite con E1, E2 y E3: si cambia de signo entre E2 y E3, la respuesta es «depende de lo que se suponga que rinde el oro a la larga, y eso aquí es un dato de entrada».
3. **¿Quita dinero a la bolsa y cambia los crashes o las burbujas?** D − B, semilla a semilla: crashes por siglo, su profundidad, la burbuja media (con un b0 común, la mediana de los de B), PER mediano y volatilidad del índice.
   *Más* o *menos* si el intervalo está entero a un lado del 0; *no se nota* si contiene el 0 y es más estrecho que ±20 % de la media de B; si no, *no se puede responder*. Se repite con D0 − B0.
4. **¿Hay burbujas de metal y de dónde salen?** Burbuja: el precio real se multiplica al menos por 2 en 504 sesiones o menos y después cae al menos a la mitad (la plata de 1979-80). Se cuentan por siglo en D, E4 y E5. En el máximo de cada una, qué parte de la subida es de dentro.
   *Nacen dentro* si la mediana de esa parte pasa del 50 % y en E5 sigue habiendo (intervalo de las de E5 por siglo entero sobre 0); *vienen de fuera*, al revés. Con menos de 10 en total, solo se describen.
5. **¿Cambia qué estrategia es mejor?** Ventaja de las 25 de siempre. Las semillas se parten 1000 veces al azar en dos mitades: *cambia* si la correlación de rangos entre B (una mitad) y D (la otra) es menor que entre B y B en el 95 % de las particiones.

Además se dan: los hechos de los metales en D (y con el precio de fuera, para ver cuánto añaden los de aquí); los 17 hechos de la bolsa en D frente a B; cuánto metal tienen los de aquí y lo que se aparta el precio del de fuera (como mucho y como poco: nada fuera de 1/50 a 50 veces); el coste en tiempo.

# Lo que ha salido

Con todo de fábrica (D), 40 bolsas. Entre paréntesis, el intervalo del 95 %. **El control B se rehízo después de ver la primera tanda**, porque no era el que decía el diseño: está contado abajo, en «Un fallo en el control». Las cifras de esta sección son con el control arreglado;
los brazos con metal salieron idénticos, bit a bit, en las dos tandas.

## 1. ¿Protege el oro en los crashes?

273 crashes en las 40 bolsas; la bolsa cae en ellos una mediana del 28 %.

| Qué hace el oro entre el pico y el suelo de la bolsa | D | Sin noticias de fuera de la bolsa (D0, 106 crashes) |
|---|---|---|
| **Todo** | **+1,1 % (0,1 a 2,3): protege** | +2,2 % (0,1 a 4,7): protege |
| La parte de dentro (lo que se aparta el precio del de fuera) | **+0,8 % (0,5 a 1,0)** | +1,6 % (1,2 a 1,9) |
| La parte de fuera | +0,2 % | +0,2 % |
| La plata, todo | −0,9 % (−3,8 a 1,8) | −1,9 % (−4,1 a 2,2) |

- **La parte de fuera no es la que protege.** Sin sorpresas de tipos ni del ciclo (E1), el oro hace lo mismo en los crashes: +0,4 puntos (−1,2 a 2,0) respecto a D en las mismas 12 bolsas.
- **Las ventas forzosas no cuentan**: con el metal vendido lo último (E7), las 12 bolsas salen idénticas a D, bit a bit. Ninguna llamada de margen ni ningún embargo tuvo que elegir entre metal y acciones.
- **La parte de dentro depende de cuánto metal haya fuera**, que no tiene dato: con el triple, el oro hace 1,5 puntos menos en los crashes (de −2,5 a −0,6); con un tercio, la parte de dentro sube 1,7 puntos (0,8 a 3,0).
- De quién es la parte de dentro no se ha aislado. Lo más probable, sin comprobar: «Al oro cuando hay miedo», la única que compra oro cuando cae la bolsa. No es «Persigue a los metales»: sin que compre (E4), la parte de dentro no baja.
- Sin noticias del oro (E5), +1,5 % (0,8 a 2,0). Con la tendencia a 0 (E2), −0,5 % (−2,4 a 1,4); con la de 1971 (E3), +2,0 % (0,2 a 4,3): la tendencia se nota en cualquier tramo, también en un crash.

**Tercera lectura, la de Baur y Lucey.** Pendiente del rendimiento diario del oro frente al de la bolsa: −0,008 un día cualquiera (−0,012 a −0,004); en el 5 % de peores días de la bolsa, −0,015 (−0,027 a −0,003); en el 2,5 %, −0,019 (−0,033 a −0,005); en el 1 %, −0,002 (−0,013 a 0,008).
Negativa, que es lo que en su artículo se llama refugio, pero diminuta: un día que la bolsa cae un 5 %, el oro sube un 0,1 %. Sin noticias de fuera de la bolsa (D0) solo queda la de un día cualquiera (−0,014; −0,020 a −0,008).

## 2. ¿Mejora el oro una cartera?

Fondo índice con algo de oro o de plata, reequilibrado cada mes, pagando la custodia (carteras de papel con los precios de D). Media de las 40 bolsas.

| Parte en oro | 0 % | 5 % | **10 %** | 20 % | 30 % |
|---|---|---|---|---|---|
| Rentabilidad real al año | 3,65 % | 3,69 % | 3,71 % | 3,70 % | 3,61 % |
| Sharpe | 0,285 | 0,291 | **0,297** | 0,308 | 0,317 |
| Peor caída | 50 % | 48 % | 46 % | 42 % | 39 % |

- **Con un 10 % de oro, el Sharpe sube 0,012 (0,009 a 0,014): mejora.** Con plata, 0,016 (0,011 a 0,020). Se dijo antes que sería casi mecánico: el oro rinde lo que se le ha dado (1,3 % real) y casi no va con la bolsa (correlación anual 0,01).
- **Depende de ese dato de entrada.** Con la tendencia a 0 (E2): +0,004 (−0,001 a 0,010), *no se puede decir que mejore*. Con la de 1971, un 4,7 % (E3): +0,031 (0,027 a 0,037). No cambia de signo, pero sin tendencia el efecto se queda en nada.
  Sin sorpresas de tipos ni del ciclo (E1): +0,011 (0,005 a 0,016), lo mismo.
- Lo que gana sobre todo es la peor caída: del 50 al 46 % con un 10 % de oro. La rentabilidad casi no cambia.

## 3. ¿Quita dinero a la bolsa, y cambia los crashes o las burbujas?

La misma gente, con metal (D) o con esa parte en efectivo (B).

| | B | D − B | Según el criterio |
|---|---|---|---|
| **Crashes por siglo** | 25,2 | **+2,1 (0,3 a 4,0)** | más |
| Su profundidad | 31 % | −0,1 puntos (−1,0 a 0,8) | no se nota |
| Burbuja media | 0,101 | +0,004 (0,001 a 0,008) | más |
| PER mediano | 14,2 | +0,13 (0,04 a 0,22) | más |
| Volatilidad del índice | 16,3 % | +0,10 puntos (0,01 a 0,19) | más |
| Rentabilidad real | 3,98 % | 0,00 (−0,08 a 0,09) | no se nota |

Sin noticias de fuera de la bolsa (D0 − B0): crashes +1,1 (−1,0 a 3,2) sobre 9,5, *no se puede responder*; la burbuja media, el PER y la volatilidad, «más», en las mismas décimas.
**Todo va en el sentido de más bolsa, no de menos**, pero en cantidades muy pequeñas: el PER, un 1 % más; la volatilidad, una décima. Una explicación posible, sin comprobar: el oro cotiza por encima de lo que valdría sin los de aquí, y sus dueños tienen algo más de dinero que con efectivo.
D − A no se presenta: mezcla la gente nueva con el metal.

## 4. ¿Hay burbujas de metal, y de dónde salen?

Una burbuja: el precio real se multiplica al menos por 2 en dos años o menos y después cae a la mitad.

| | Oro, por siglo | Plata, por siglo | Parte de dentro de la subida (plata) |
|---|---|---|---|
| D | 0,2 (2 en total) | **4,7 (4,0 a 5,5)** | **−10 % (−13 a −8)** |
| Sin que «Persigue a los metales» compre (E4) | 0 | 3,7 (2,0 a 5,3) | −8 % |
| Sin noticias de fuera del metal (E5) | 0 | **0** | — |
| Con un tercio de metal fuera (E6a) | 0 | 1,0 | — |
| Con el triple (E6b) | 0 | 6,3 (4,0 a 8,7) | −4 % |

**Vienen de fuera.** La parte de dentro es negativa: en el máximo, la plata está menos subida de lo que la habría puesto el resto del mundo solo; los de aquí venden cuando sube y la frenan. Sin noticias de fuera no hay ninguna. Por eso hay menos cuanto menos metal hay fuera: los de aquí pesan más y frenan más.
La plata de 1980, que nació de dos compradores, aquí no tiene con qué nacer: nadie de aquí compra tanto (el tope de cada uno es el 5 % del metal, y entre todos nunca tuvieron más del 2 % de su dinero en plata).

## 5. ¿Cambia qué estrategia es mejor?

No se ha visto. La correlación del orden de las 25 de siempre entre B y D (0,990) es la misma que entre dos mitades de B (0,990); solo en el 36 % de las particiones es menor (se pedía el 95 %).

## Un fallo en el control, y lo que enseñó

*Añadido después de ver los resultados.* En la primera tanda, D − B daba **+7,5 crashes por siglo (de 5,4 a 9,6)**, y todas las variantes con metal daban lo mismo, también sin noticias del metal o con el triple de metal fuera. No era el metal. Era que, en B, dos de las seis estrategias nuevas
(«Al oro cuando hay miedo» y «Oro según los tipos reales») no pasaban su parte a efectivo, como decía el diseño, sino que la dejaban en el fondo: en B nunca salían de la bolsa. Se arregló en el motor (con el metal encendido no cambia nada), se repitió el lote entero y los brazos con metal salieron idénticos. La primera tanda está en `resultados-control-con-fallo.json`.

**Lo que enseñó, sin estar previsto:** que esas dos estrategias salgan de la bolsa cuando cae, al efectivo, trae **5,4 crashes más por siglo (de 3,5 a 7,3)** sobre 20, en las mismas 40 bolsas; sin noticias de fuera de la bolsa, 5,5 (de 3,4 a 7,7) sobre 4. Son unas 4 de cada 100 personas. **Lo que provoca crashes es huir, sea al efectivo o al oro**, no el oro.
Es una comparación hecha después de mirar, con un control que no se diseñó para esto: es una pista para un experimento, no un resultado.

## Lo que hay que saber antes de creerse nada

- **Lo que rinde el oro a la larga es un dato de entrada** (1,3 % real al año). La pregunta 2 depende de él.
- **Nadie de fuera huye al oro cuando cae esta bolsa**: si se hubiera puesto, la pregunta 1 estaría contestada de antemano. En la realidad parece que sí pasa (el oro sube en las caídas fuertes); aquí, el que el oro suba un poco sale solo de los de aquí.
- **Cuánto metal hay fuera no tiene dato**, y cambia cuánto mueven el precio los de aquí: en los crashes, la parte de dentro va del 0,3 % con el triple al 1,6 % con un tercio.
- **La correlación anual del oro con la bolsa sale en 0,01**, y la real es −0,22: aquí el oro va menos al revés de la bolsa que en la realidad.
- **El metal de fuera pesa cada vez más frente a la bolsa**: 1,45 veces más a los 25 años, porque crece con la economía y la bolsa sin dividendos crece menos.
- Los brazos E son de 12 bolsas y, en los crashes, compararlos con D por parejas ayuda poco: cualquier cambio da otra historia. En esas 12, D salió alto por azar (31,7 crashes por siglo), y todos los E salen algo por debajo.

## Coste

Con los metales, la simulación tarda un 4,4 % más que con la misma gente sin ellos (0,9 s más sobre 19,7; primera tanda). En la segunda, el Mac entró en reposo varias veces y los tiempos no valen.

## Hechos de los metales

Contra los que se ajusta (M1-M5) y los que solo se comprueban (M6-M9). Fuentes en el diseño, apartado 10.

| # | En la realidad | Creíble aquí |
|---|---|---|
| M1 | El oro se mueve un 16-20 % al año | 14-22 %, con rendimientos mensuales |
| M2 | La plata, unas dos veces más | 1,5-2,5 veces |
| M3 | Correlación semanal oro-plata 0,58-0,67 | 0,5-0,8 |
| M4 | Relación oro/plata: mediana 62,9 desde 1971, entre 16,7 y 125,7 | mediana 40-90; percentiles 5-95 dentro de 16-126 |
| M5 | Peor caída real del oro: 83 % (1980-2001) | mediana de la peor caída real en 25 años, 30-85 % |
| M6 | Correlación anual oro-bolsa −0,22 (1972-2024) | −0,4 a +0,2; no se ajusta |
| M8 | Un punto más de tipo real, un 13 % menos de oro | solo se describe: aquí entran las sorpresas, no el nivel |
| M9 | El oro rinde un 1,3 % real al año desde 1900 | es una entrada |

## Cómo repetirlo

```
node experimentos/15-oro-y-plata/lote.mjs --experimento experimentos/15-oro-y-plata/ajuste-metales/experimento.json     # el ajuste (5 puntos × 8 semillas)
node experimentos/15-oro-y-plata/analizar.mjs --experimento experimentos/15-oro-y-plata/ajuste-metales/experimento.json > experimentos/15-oro-y-plata/ajuste-metales/hechos.json
node experimentos/15-oro-y-plata/lote.mjs                    # el experimento (268 simulaciones, ~1 h 20 min con 2 procesos)
node experimentos/15-oro-y-plata/analizar.mjs --ver          # escribe resultados.json
```

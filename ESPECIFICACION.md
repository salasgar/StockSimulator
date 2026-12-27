# Especificación del modelo

Qué simula este programa, con qué reglas y con qué números, para que cualquiera pueda entenderlo, repetirlo o rebatirlo. Describe la versión 4 del
modelo (`VERSION_MODELO` en `js/motor/contratos.js`). Si el texto y el código no coinciden, es un error: manda el código y hay que corregir el texto.

**Es una simulación educativa. No predice la bolsa y no es consejo de inversión.**

Índice: 1. La idea · 2. Qué viene de fuera y qué nace de los inversores · 3. Un día de bolsa · 4. El dinero · 5. Empresas y economía · 6. Bancos · 7. Inversores ·
8. De la decisión al precio · 9. La moda · 10. La selección natural · 11. Cómo se ha ajustado · 12. ¿Se parece a una bolsa? · 13. Qué debe cada hecho a cada regla ·
14. Lo que no se cumple y otras limitaciones · 15. Cómo repetirlo · 16. Fuentes · Apéndice: todos los parámetros

## 1. La idea

Mil inversores compran y venden acciones de unas 40 empresas. Cada uno sigue una de 25 estrategias (comprar lo barato, lo que sube, el índice, al azar…), con sus propios
números («genes»). Quien se arruina desaparece; quien dobla el patrimonio medio se parte en dos, y una de las mitades sale un poco cambiada. Nadie decide qué estrategia es
buena: lo decide la bolsa que forman entre todas.

Tres principios:

1. **Ninguna regla escribe en el precio.** El precio de cada acción sale de una subasta diaria entre órdenes de compra y de venta. Si algo lo mueve, es porque alguien ha
   cambiado lo que está dispuesto a pagar. (Hay un participante, el creador de mercado, que cambia su cotización con cada noticia por norma: ver 8.3 y el control que se publica
   sin eso.)
2. **El dinero y las acciones se conservan.** Todo se cuenta en céntimos y en acciones enteras, y cada pago sale de una cuenta y entra en otra. La suma se comprueba y tiene
   que dar exactamente cero.
3. **Todo mecanismo se puede apagar**, y al apagarlo no cambia la suerte de los demás. Así se puede medir qué hace cada uno.

## 2. Qué viene de fuera y qué nace de los inversores

Es lo primero que hay que preguntar a un modelo así, porque casi cualquier curva se puede fabricar metiéndola desde fuera.

**Viene de fuera** (lo pone el programa con números al azar; ningún inversor lo causa):

| Qué | Parámetro | Qué aporta a la bolsa simulada |
|---|---|---|
| Noticias de cada empresa, de su sector y de toda la economía, que cambian el beneficio que se espera | `empresas.noticiaPropia`, `empresas.noticiaComun` | Buena parte del movimiento diario |
| Sorpresas al publicar resultados, suerte en el negocio, empresas que se quedan anticuadas o dan con un gran producto | `empresas.sorpresa`, `empresas.ruido`, `empresas.giros` | Saltos de una empresa; las quiebras |
| Noticias que cambian **lo que se pide a la bolsa** por encima del dinero seguro (la prima) | `economia.prima` | Más de la mitad de la varianza del índice (sin ellas, su volatilidad baja del 13,9 al 9,4 %), la mitad de la correlación entre acciones (hecho 8) y **casi todas las caídas de más del 50 %**: de 4,7 por siglo a 0,6 |
| **Rachas de noticias**: épocas en que las noticias generales son más grandes, sobre todo tras las malas | `economia.rachas`, `economia.rachasMalas` | **Que los días movidos vengan juntos (hecho 6) y que las bajadas traigan más nervios (hecho 7) se deben a esto.** Sin las rachas, los dos desaparecen. También una parte de los días extremos del índice (hecho 3) |
| Producción, inflación, recesiones | `economia.choques`, `economia.recesiones` | El ciclo de los beneficios y de los tipos |

**Nace de los inversores** (sale de sus órdenes, y se puede apagar cambiando cómo deciden):

- cuánto se negocia, y que se negocie más cuando hay noticias;
- cuánto tarda el precio en recoger una noticia, y cuánta deja de recoger;
- que las acciones caras o baratas lo sean durante años (el PER) y las modas;
- casi todos los crashes, pero solo si llegan noticias fuertes: con las mismas noticias y todos comprando al azar hay ocho veces menos (17,6 y 2,2 por siglo en bolsas de 50 años);
- que la bolsa tenga inercia de una semana a otra, más que una real (apartado 14);
- qué estrategias crecen y cuáles desaparecen.

**Depende de las reglas de la subasta, y no de las estrategias,** que lo que hizo la bolsa ayer apenas diga nada de lo que hará hoy: con todos los inversores comprando al azar sale igual, y si el creador de mercado no pone la noticia en
su cotización el mismo día, deja de salir tan bien (apartado 13).

Por eso **este modelo no explica por qué la volatilidad se agrupa**: lo da por hecho en las noticias. Y las caídas más grandes necesitan casi siempre noticias de fuera sobre
la prima; el programa separa esa parte en cada caso y la dice. Cualquier conclusión sobre crashes o burbujas hay que repetirla con `economia.prima` y `economia.rachas` a cero.

## 3. Un día de bolsa

El año tiene 252 sesiones, el mes 21 y el trimestre 63. Cada sesión, en este orden:

1. **Economía:** producción, inflación, noticias, tipos de interés, resultados y dividendos de quien publica, quiebras, salidas a bolsa, ampliaciones y *splits*.
2. **Pagos:** intereses, sueldos y gastos (una vez al mes, cada inversor en su día). Llamadas de margen, descubiertos y embargos.
3. **Indicadores públicos:** rentabilidades, medias, PER, volatilidades…, con los cierres de ayer.
4. **Moda:** a una quinta parte de los inversores le toca ver cómo les va a sus conocidos.
5. **Decisiones:** deciden aquellos a quienes les toca revisar su cartera, y algunos a los que les ha llamado la atención una noticia.
6. **Órdenes de los que no son inversores:** fondos, recompras, ampliaciones, salidas a bolsa y banco central.
7. **Subastas**, una por empresa: precio, volumen y cambio de manos.
8. **Cierre:** patrimonios, índices, y lo que aprende el creador de mercado.
9. **Selección:** ruinas; a fin de mes, nacimientos.

## 4. El dinero

Las cuentas son: la de cada inversor, la de cada empresa, el banco, el banco central, el creador de mercado, dos fondos y la «economía real» (familias, Estado y empresas que no
cotizan), que es la única que puede quedar en negativo sin consecuencias. La suma de todas es siempre cero, al céntimo.

A la bolsa **entra** dinero con los dividendos, las recompras, los sueldos y los intereses; **sale** con los gastos de los inversores, las comisiones, las ampliaciones y las
salidas a bolsa. Cada inversor cobra al año un 5 % y gasta un 8 % de `L`, el nivel de vida: la media lenta (2 años) del patrimonio medio. La diferencia, un
3 %, es lo que los inversores sacan de la bolsa para vivir. **Ese número pesa mucho en el precio**: a la larga, la bolsa vale lo que haga falta para que los dividendos y las
recompras paguen esa diferencia. Por eso el PER medio (hecho 9) es, en buena parte, consecuencia de un parámetro, y no un descubrimiento.

## 5. Empresas y economía

**La economía** sigue la forma de Rudebusch y Svensson (1999), con coeficientes redondeados. Cada trimestre la brecha de producción es
`y' = 1,16·y − 0,25·y₋₁ − 0,1·(tipo largo real − neutral) + azar` (desviación 0,7 puntos), con un 2 % de probabilidad de un golpe de hasta 3 puntos. La inflación,
`π' = 0,25·2 % + 0,75·π + 0,1·y + azar`. El PIB crece un 2 % real. Que la bolsa afecte a la economía (efecto riqueza) está previsto y apagado.

**Los sectores** son ocho, con distinta sensibilidad al ciclo (β), rentabilidad normal del capital, parte del beneficio que reparten y deuda sobre recursos propios:

| Sector | β | Rentabilidad | Reparto | Deuda |
|---|---|---|---|---|
| Tecnología | 1,3 | 16 % | 25 % | 0,1 |
| Consumo básico | 0,4 | 13 % | 60 % | 0,4 |
| Consumo cíclico | 1,5 | 11 % | 45 % | 0,5 |
| Salud | 0,5 | 14 % | 45 % | 0,3 |
| Industria | 1,2 | 10 % | 50 % | 0,5 |
| Energía | 1,0 | 9 % | 55 % | 0,4 |
| Servicios públicos | 0,3 | 8 % | 70 % | 1,0 |
| Finanzas | 1,4 | 10 % | 45 % | – |

**Cada trimestre**, cada empresa publica (cada una en su día). Su rentabilidad recorre el 10 % del camino hacia la suya de fondo, corregida por la competencia (un sector que crece
más que la economía rinde menos), más una cuarta parte de las noticias que había pendientes, más su suerte (`empresas.ruido`). Con un 5 % de probabilidad al año, su rentabilidad de
fondo cambia de golpe, a mejor o a peor. Del beneficio salen los intereses de su deuda, un 25 % de impuestos y el dividendo, que va despacio hacia la parte que quiere repartir
(Lintner, 1956). Con lo demás invierte; lo que le sobra de caja lo dedica a recomprar acciones, hasta el 25 % de lo que se negocia.

**Las noticias.** El beneficio que se espera es público: un 60 % del último año y un 40 % de lo que sería normal en esa empresa, todo multiplicado por `exp(X)`. Cada sesión
`X' = 0,996·X + propia + β·general + del sector`, con sorteos de colas anchas (t de Student de 4 grados): desviación diaria de 0,8 % la propia, 0,65 % la general y 0,4 % la del
sector (0,8 % en energía). Al publicar se añade la sorpresa (`empresas.sorpresa`, 2 %).

**La prima exigida.** Hay además noticias generales que no cambian los beneficios, sino lo que se pide por tener bolsa en vez de dinero seguro. Cambia unos 2,1 puntos al año y se deshace
a medias en 6 años; con eso oscila unos 4 puntos (desviación típica, medida: 3,9), por debajo de los 5,5 que estima Cochrane (2011) para EE. UU. Cada punto más quita alrededor de un 6,4 % del valor. A veces la prima total
sale negativa, cosa difícil de defender.

**Las rachas.** El tamaño de las noticias generales y de la prima se multiplica por un factor que cambia despacio (la mitad se pasa en 50 sesiones) y que sube sobre todo tras las malas
noticias, como la incertidumbre tras los grandes golpes en Bloom (2009). La media de su cuadrado es 1 (la del factor, 0,88): hay épocas más agitadas y más tranquilas, no más varianza en total.

**Las dos cosas anteriores, multiplicadas por la β de cada empresa:** una noticia general, o sobre la prima, mueve más a una tecnológica que a una eléctrica. El 6,4 % por punto es para una empresa con β 1.

**Un pasado inventado.** Cada empresa nace, también las que salen a bolsa después, con diez años de resultados que el programa se inventa, porque hay estrategias que miran años atrás. Durante un tiempo, growth, valor intrínseco, dividendos,
contraria y calidad eligen en parte sobre ese pasado.

**Quiebra** la empresa que debe más de lo que tiene o que lleva 4 trimestres sin poder pagar los intereses: el accionista lo pierde todo y los acreedores, el 55 %. **Salen a bolsa**
empresas nuevas, alrededor de un 1,2 % al año, más cuanto más cara está la bolsa. **Amplían capital** las que deben demasiado y las que cotizan muy por encima de lo habitual (Baker y
Wurgler, 2002). Hay *splits* por encima de 500 € y contrasplits por debajo de 2 €.

**El valor de referencia, solo para medir.** Para hablar de burbujas hace falta comparar el precio con algo. El programa calcula dos valores de cada empresa, con los dividendos y recompras que se esperan según las propias reglas del modelo:
uno descontado con los tipos de hoy y otro con el tipo neutral, los dos con una prima fija de 3,75 puntos. Ningún inversor los ve. Como la prima es fija, **un cambio en la prima exigida también aparece en esta medida**, y no es una burbuja.

## 6. Bancos

**El banco central** se reúne cada 31 sesiones y va despacio (un 25 % del camino) hacia lo que pide la regla de Taylor: `1 % + π + 0,5·(π − 2 %) + 0,5·y`, en pasos de 0,25 puntos y sin bajar de
0. Todos sus demás instrumentos (sesgo, rescatar la bolsa, ir contra las burbujas, comprar deuda o acciones) están apagados de fábrica: se encienden en los experimentos. El tipo largo tiende a la
media del oficial y el neutral (3 %) más 1,2 puntos.

**El banco comercial** es una de las empresas que cotizan (4 % de la bolsa al empezar). Paga por los depósitos el 80 % del tipo oficial menos 0,2 puntos, presta a la economía y a las
empresas, cobra las comisiones y sufre la morosidad, las quiebras y las ruinas. Si se queda sin capital, amplía, y si nadie compra lo rescata el Estado.

- **Crédito para comprar** (`banco.margen`). La regla tiene tres posiciones: nadie, **solo la estrategia apalancada (de fábrica)** o todos. Se presta hasta 2 veces el patrimonio (`banco.apalancamiento`, hasta 10), al
  tipo oficial más 2,5 puntos. Si el patrimonio baja del 30 % de la cartera, el banco vende hasta que vuelve al 45 %. En total no presta más del 3 % de la bolsa ni más de una vez su propio capital. Quien acaba debiendo
  más de lo que tiene se arruina, y el agujero lo paga el banco.
- **Con «todos»**, cada inversor lleva un rasgo heredable que dice con cuántas veces su patrimonio quiere jugar, entre 1 (nada prestado; la mitad empieza ahí) y el máximo del banco. Su estrategia decide como si ese dinero fuera
  suyo: primero gasta lo que tiene y luego pide. La estrategia apalancada sigue con su propia regla. Con un máximo mayor de 2, las dos garantías se rebajan en proporción (con 5, 12 % y 18 %). Empieza a contar al
  acabar el rodaje. Todo lo medido en este documento es con la posición de fábrica.
- **Descubierto:** quien se queda en números rojos paga el tipo oficial más 20 puntos. A las 63 sesiones, embargo: el banco vende hasta cubrir 1,1 veces la deuda, con un 3 % de costas.
- **No hay bonos ni ventas en corto.** Lo que no está en bolsa es efectivo remunerado. Sin cortos, quien cree que algo está caro solo puede no comprarlo, y eso favorece las burbujas (Miller, 1977).

## 7. Inversores

Cada inversor representa a un grupo. Todos empiezan con 1 000 000 €: un 65 % en una porción idéntica de toda la bolsa y un 35 % en efectivo. Hay 40 por estrategia. Las primeras
decisiones se reparten a lo largo del primer año.

**Lo que ven** es público e igual para todos: precios y volúmenes hasta ayer, resultados publicados, beneficio esperado, dividendos, tipos, y cada trimestre las carteras de los más ricos. **Nadie ve** el valor de
referencia con el que el programa mide las burbujas.

**Genes comunes.** Al principio se sortean por igual en todo su rango (los marcados con *, en escala logarítmica):

| Gen | Rango | Qué hace |
|---|---|---|
| Colchón* | 1 a 24 meses de gasto | Efectivo que no invierte |
| Periodo* | 1 a 252 sesiones (cada estrategia, en su tramo) | Cada cuánto revisa la cartera |
| Tolerancia | 0 a 0,5 de una posición | Cambio mínimo para molestarse en operar |
| Número de empresas* | 1 a 30 | Posiciones que quiere tener |
| Prisa* | 0,6 % a 2,4 % | Cuánto deja que se le escape el precio con tal de operar |
| Nervio | 0 a 1 | Cuánto reduce su bolsa cuando hay agitación |
| Atención a los tipos | 0 a 1 | Cuánto compara la bolsa con el tipo de interés |
| Atención a las noticias | 0 a 1 | Cuánto le hacen actuar las noticias |
| Gregarismo | 0 a 1 | Cuánto se contagia de los demás |
| Testigos 1 y 2 | – | Nada. Sirven para saber cuánto cambia un gen solo por azar |

**Las 25 estrategias.** «Las n mejores» son n empresas a partes iguales; se conservan las que ya se tienen mientras cumplan (calidad, multifactor y aprendiz, no: venden lo que deja de estar entre las n primeras, y por eso operan más). «Per.» es el tramo de sesiones en que se siembra el periodo.

| Estrategia | Regla en cada revisión | Genes propios | Per. |
|---|---|---|---|
| Mono | Compra empresas al azar hasta tener n. Después, a veces cambia una por otra, también al azar | rotación 0-1 | 21-63 |
| Indexado | Todo en el fondo índice | – | 21-252 |
| Equiponderada | Todo en el fondo que da a todas las empresas el mismo peso | – | 21-252 |
| Aportación periódica | Pasa su efectivo al fondo índice en cuotas mensuales; el dinero nuevo abre otro plan. No vende | meses 3-60 | 21 |
| Comprar y mantener | Sortea n empresas (las grandes salen más), las compra y no las vende. Reinvierte en la que menos pesa | – | 63-252 |
| 60/40 | Una parte fija en el fondo índice y el resto en efectivo; corrige si se desvía. Algo más de bolsa si el tipo está bajo el neutral | acciones 0,3-0,8; tolerancia 0,02-0,15; búsqueda 0-0,1 | 21-126 |
| PER | Las n de menor PER, si es menor que su tope; vende por encima de otro | PER de compra 5-25; venta 1,1-3 veces ese | 21-252 |
| Valor intrínseco | Valora con la fórmula de Graham, `BPA·(8,5 + 2g)·4,4/(tipo + prima)`, con el beneficio medio entre el último y el de 10 años. Compra con margen de seguridad y vende si el precio supera el valor | margen 0-0,5; tope de g 0-10; prima 1-6 | 63-252 |
| Dividendos | Las n de mayor rentabilidad por dividendo que no lo hayan bajado en unos años ni repartan casi todo; vende si lo recortan | años 1-10; reparto máximo 0,4-1 | 63-252 |
| Growth | Las n que más crecen, si su PER entre el crecimiento no pasa de un tope; vende si dejan de crecer | tope 0,7-6; salida 0-0,1 | 21-126 |
| Calidad | Las n con más rentabilidad, menos deuda y beneficios más estables, si no están carísimas | PER máximo 15-100 | 63-252 |
| Baja volatilidad | Las n más tranquilas, con más peso cuanto más tranquilas | ventana 63-504 | 21-126 |
| Multifactor | Las n con mejor nota sumando valor, tendencia, calidad, calma y tamaño pequeño | cinco pesos 0-1 | 21-126 |
| Momentum | Las n que más han subido sin contar el último mes; las mantiene mientras sigan entre las 2n primeras | ventana 126-378 | 21-63 |
| Medias móviles | De sus n empresas, sorteadas, tiene las que llevan la media corta por encima de la larga | corta 5-60; larga 60-300; filtro 0-0,03 | 1-21 |
| Stop-loss | Compra lo que marca un máximo; vende si cae un tanto desde lo más alto, y no lo vuelve a mirar en 21 sesiones | ventana 20-252; stop 0,03-0,25 | 1-5 |
| FOMO | Si la bolsa sube, con cierta probabilidad mete todo en lo que más ha subido; vende lo que cae un tanto desde su máximo | ventana 5-126; ansia 0,1-3; miedo 0,03-0,25 | 1-10 |
| Contraria | Las n que peor lo han hecho durante años, si a la larga ganan dinero; las aguanta un tiempo mínimo | ventana 504-1260; espera 126-756 | 63-252 |
| Esperar la caída | Compra lo que cae más de un tanto desde su máximo del año; vende al ganar lo que se propuso | caída 0,1-0,6; objetivo 0,1-2 | 1-21 |
| Rotación sectorial | Los k sectores que más suben y menos caros están | k 1-4; ventana 42-252; peso 0-1 | 21-126 |
| Apalancado | El fondo índice con dinero prestado; reajusta si se sale de su tolerancia | veces 1,1-3; tolerancia 0,05-0,3 | 1-21 |
| Permabear o pánico | Casi todo en efectivo hasta que la bolsa se hunde; o, con el gen «pánico», dentro hasta que se hunde y entonces fuera un tiempo | suelo 0-0,4; hundido 0,15-0,6; pánico sí/no; castigo 21-504 | 5-21 |
| Seguidor del banco central | Dentro si los tipos bajan o el dinero está barato; en parte fuera si suben. Si se dan las dos cosas, dentro | umbral −2 a 3 %; defensa 0-0,6; memoria 3-24 meses | 5-21 |
| Imitador de los ricos | Copia las n mayores posiciones del grupo más rico, con los datos de cada trimestre | parte copiada 0,01-0,05 | 63 |
| Aprendiz | Ocho señales, a favor y en contra; da más peso a las que han acertado desde la última revisión. Los hijos heredan lo aprendido | velocidad 0,1-5 | 21-63 |

Hay tres más que solo se siembran si se piden: CAPE, Graham estricto y fórmula mágica.

**Interpretaciones** (la regla no lo decía y hubo que elegir). Lo que cada uno recibe al nacer y su regla no compraría, lo vende (FOMO no: lo conserva hasta que se asusta). En FOMO, la señal es la del índice; la elección, por empresa. En dividendos,
el dato de años sin recorte llega a 9. En multifactor y aprendiz, una empresa sin beneficios puntúa neutro en valor. Contraria cuenta la espera desde que eligió la empresa. Stop-loss solo conserva
lo que compró por su regla. Permabear se rearma cuando la bolsa recupera la mitad de su caída de disparo.

**Cuánto tener en bolsa.** Las estrategias dicen *qué* comprar. Una capa común decide *cuánto* de ese dinero va a bolsa, salvo en las cuatro que no miran nada (mono, indexado, aportación, comprar y mantener) y en la
equiponderada:

`parte = [0,85 + 3·(prima percibida − 3,5 %) + 0,35·entusiasmo] · [1 − 0,4·nervio·agitación]`

La prima percibida es el beneficio esperado entre el precio, más un 2 % de crecimiento, menos el tipo largo (o un 4,5 % fijo, según el gen de atención a los tipos). La agitación es la volatilidad reciente del índice
sobre un 1 % diario, menos 1. En las estrategias que ya fijan su parte en bolsa (60/40, apalancado, permabear, banco central, medias móviles) el 0,85 es 1. Tres detalles de la cuenta: la prima percibida se queda entre −5 y 12 %; la agitación, entre
−0,5 y 1,2, así que en épocas tranquilas el nervioso lleva algo más de bolsa; y el beneficio esperado entre el precio se corrige con las noticias de fuera sobre la prima, de modo que **quien pasa por esta capa nota que ahora se le pide más a la bolsa**
y no la ve barata solo porque haya caído por eso. Es lo único de «dentro» del programa que llega a una decisión, y afecta a cuánta bolsa se tiene, no a qué empresas.

**El efectivo sin invertir no es igual para todas**, y no solo por esta capa. A PER, valor intrínseco, dividendos y growth, si les faltan empresas que cumplan su regla, les queda dinero parado; calidad, momentum, multifactor y aprendiz
lo reparten entre las que hay. Stop-loss, FOMO, esperar la caída y medias móviles también esperan con dinero parado. En tres simulaciones, stop-loss tenía sin invertir entre el 75 y el 84 % de lo suyo; medias móviles, entre el 58 y el 74; FOMO, entre el
53 y el 58; valor intrínseco, entre el 38 y el 59; PER, entre el 23 y el 26; indexado, entre el 2 y el 3. **Al comparar estrategias, eso se mezcla con lo bien o mal que eligen.** Poner `exposicion.base` a 1 y `exposicion.v` a 0 no lo quita.

**La tolerancia común frena las reglas propias.** Quien lo tiene todo en un fondo solo opera si la diferencia es grande. Por eso el 60/40 corrige sus porcentajes mucho menos de lo que dice su regla (en una simulación, dejó pasar el 83 % de las veces que
le tocaba), el apalancado reajusta menos y la aportación mensual se junta en pagos más grandes.

## 8. De la decisión al precio

### 8.1 Las órdenes

Lo que quiere el inversor se compara con lo que tiene; si la diferencia pasa de su tolerancia, se convierte en un encargo. Cada sesión manda la parte que cabe: hasta la mitad del volumen medio diario, sin pasar del 5 % de las
acciones de una empresa y sin gastar lo que no tiene. El encargo vale 21 sesiones o hasta la siguiente revisión, que lo sustituye por otro, y **su precio límite no persigue al mercado**, salvo en stops y ventas para gastos; sí se corrige con las noticias, según lo atento que esté cada uno. Los que no
miran nada lo renuevan.

**Un fallo conocido:** stop-loss y FOMO no vuelven a pedir lo que les quedó a medias, así que pierden esas compras en su siguiente revisión (cada 1 a 10 sesiones) y tienen más dinero parado del que les toca. Se han repetido sin el fallo las variantes principales de tres experimentos: el orden de las
estrategias no cambia, la moda sigue disparando los crashes cuando es mucha, y una conclusión se cae: que el crédito, la moda, las ventas automáticas, los tipos y las quiebras juntos añadan crashes ya no se distingue de la suerte. Se corregirá cuando se vuelva a tocar el modelo, porque obliga a repetir los experimentos.

Una orden es una rampa: se ejecuta entera hasta cierto precio y va a menos hasta su límite. La anchura es la prisa del inversor multiplicada por un sorteo de Pareto (exponente 1,5): casi siempre poca prisa,
de vez en cuando muchísima. Paga un 0,05 % de comisión y una horquilla del 0,15 % más un 5 % de la volatilidad diaria.

### 8.2 La atención, las noticias y las opiniones

Fuera de su revisión, un inversor puede fijarse en una empresa: más probable si publica, si hay una noticia grande o si ayer se movió sin motivo (no lo hacen los que no miran nada). Entonces:

- **Diferencias de opinión** (`atencion.dispersion` 0,5). Cada uno lee la misma noticia a su manera, exagerándola o rebajándola: la mitad por carácter y la mitad por azar. Quien la ve mejor que la cotización
  aumenta esa posición (como mucho, el doble de lo que pide su estrategia); quien la ve peor, la reduce. Así hay quien compra y quien vende el mismo día (Harris y Raviv, 1993; Kandel y Pearson, 1995).
- **Memoria** (`atencion.memoria`, 42 sesiones). Compara las noticias recientes con lo que se ha movido el precio, y compra si se ha quedado corto. Hace que una noticia no se deshaga en un mes. También frena,
  por construcción, a quien se aparta de las noticias.
- **Cotización de hoy** (`ejecucion.cotizacion`). Quien pone una orden hoy ve el precio de hoy, no el cierre de ayer.

### 8.3 La subasta y el creador de mercado

Una subasta al día por empresa. Se busca el precio que iguala compras y ventas; si valen varios, el más cercano a la referencia del creador. El precio no puede moverse más de un 25 % en un día (en logaritmo).

El **creador de mercado**, filial del banco, ofrece siempre comprar y vender un poco, con caja y acciones limitadas (capital objetivo, 4 % de la bolsa). Su oferta crece con la distancia al precio de referencia de forma que mover
el precio el doble cuesta hasta unas cuatro veces más volumen en los movimientos grandes, y de dos a tres veces en los normales (cerca de la ley de la raíz cuadrada del impacto). Si pierde dinero, ofrece menos. Además:

- **pone cada noticia en su cotización** el mismo día (`creador.noticias` 1);
- **supone que una venta general tiene una causa común**: si recibe ventas de todas las acciones, baja la cotización de todas (`creador.rho` 0,75);
- aprende qué parte de cada movimiento suele deshacerse.

Las dos primeras son discutibles: acercan el precio a la noticia y mueven juntas las acciones casi mecánicamente. Por eso las tablas de este documento incluyen siempre qué pasa sin ellas.

### 8.4 Los fondos

Hay dos, uno que pesa las empresas por su tamaño y otro que las pesa por igual. Se compran y se venden al valor de cierre; el fondo manda después sus órdenes a la subasta. Cobran un 0,10 % y un 0,25 % al año.

**Entrar y salir de un fondo es gratis para quien lo hace:** no paga comisión ni horquilla, y lo que cuestan las operaciones del fondo lo pagan entre todos sus partícipes. Favorece un poco a las siete estrategias que usan fondos (indexado, equiponderada,
aportación, 60/40, apalancado, permabear y banco central), sobre todo a las que entran y salen.

**Invertir un día tarde cuesta.** El dinero que entra al cierre no se invierte hasta la sesión siguiente, y tras las entradas grandes la bolsa suele subir. El fondo índice pierde por eso unos **0,30 puntos al año** (± 0,11; veinte simulaciones). Hay que
tenerlo en cuenta en cualquier comparación con «indexarse».

## 9. La moda

Cada inversor mira a otros ocho; uno de cada cinco es «un famoso» (del 2 % que más ha ganado en el último año). Una vez por semana su entusiasmo `e`, entre −1 y 1, cambia:

`e' = 0,97·e + F·2·gregarismo·[0,03·tanh(8·(lo que ganan − lo que suelen ganar)) + 0,03·(entusiasmo de ellos − costumbre propia)]`

El entusiasmado tiene más bolsa y carga más lo que está de moda. La resta de la costumbre es el hartazgo: agota las modas. `moda.F` (1) lo gradúa, y 0 lo apaga. La estrategia FOMO es otra cosa: mira precios, no a los
demás.

## 10. La selección natural

- **Ruina:** desaparece quien se queda sin patrimonio o con menos de un mes de gasto. El creador se queda sus acciones al precio de cierre.
- **Nacimiento:** quien cierra tres meses seguidos con 2 veces el patrimonio medio de referencia (el total entre 1000) se parte en dos mitades exactas. No se crea ni se vende nada. Una mitad conserva los genes; la otra los
  cambia un poco (un 10 % del rango de cada uno; los de sí o no, con probabilidad 0,05) y, el 2 % de las veces, cambia de estrategia a otra cualquiera.
- **El gasto es el mismo para todos, en euros.** A quien va perdiendo le pesa cada vez más, y a quien va ganando, menos. Agranda las ventajas del principio, también las que son suerte: que una estrategia sobreviva no es lo mismo que sea la mejor.
- **Nadie entra de fuera** en los experimentos. En la aplicación hay un rescate si quedan menos de 300.
- **Rodaje:** los 5 primeros años no hay ruinas ni nacimientos, y no se miden.

La población se regula sola en torno a 2/u veces la de referencia. Que se quede cerca de 1000 es, casi, consecuencia de la definición: **no es un logro del modelo**. El umbral pasó de 3 a 2 **después** de medir la población (con 3
bajaba a unos 700); el criterio, entre 0,7 y 1,3 veces la de referencia, era anterior. Las conclusiones importantes hay que repetirlas con 3.

## 11. Cómo se ha ajustado

Calibrar no es hacer trampas si se sabe contra qué, cuándo y qué se ha mirado:

- Los 17 hechos y sus rangos aceptables se escribieron **antes** de ajustar. Se ajustó contra los hechos 1 a 9, 14 y 15. Los demás (10 a 13, 16 y 17) son comprobación.
- **Nunca se ha mirado qué estrategia gana** mientras se ajustaba: el programa de calibrar no lo calcula. (Antes, al integrar las piezas, sí se vio en una simulación que dos estrategias, el imitador y las medias móviles, desaparecían; se comprobó que cumplían su regla y se
  dejaron como estaban.)
- Los mecanismos se desarrollaron con otras semillas (de la 1 a la 7, sobre todo). Ajuste final, con las semillas 11 a 18; la tabla de más abajo, con las semillas 101 a 108, que nadie había mirado. Los números se congelaron antes de verla.

**Lo que se cambió por el camino, y hay que saber:**

1. **El hecho 5 tenía de partida un rango de ±0,10 y se amplió a [−0,10, 0,20]**, porque la bolsa de EE. UU. da entre 0,12 y 0,20 en cuatro ventanas de 40 años entre 1937 y 2006. Se hizo sabiendo ya que el prototipo daba
   autocorrelaciones altas. El modelo cumple también el ±0,10 de partida: en las ocho simulaciones finales está entre 0,014 y 0,072.
2. **El hecho 14 era de comprobación y pasó a calibración**, porque dos mecanismos (diferencias de opinión y cotización de hoy) se añadieron pensando en él.
3. Las rachas de noticias se añadieron porque ningún mecanismo de los inversores daba agrupación (hecho 6). La prima exigida se añadió, y las noticias generales se agrandaron de un 0,5 a un 0,65 % diario, porque el índice se movía poco (hecho 1). El tamaño de la
   prima se fijó por debajo de la estimación de Cochrane (2011); el de las rachas no tiene una fuente que lo mida.
4. Las quiebras y las recompras se ajustaron mirando sus propias frecuencias: que salgan parecidas a las reales no prueba nada.

**Mandos movidos en el ajuste final:**

| Parámetro | Antes | Ahora | Por qué |
|---|---|---|---|
| `empresas.sorpresa` (sorpresa al publicar; antes era un número fijo) | 0,05 | 0,02 | Los días de resultados, 4 al año, daban el 25 % de la varianza de una acción. En EE. UU., los cuatro anuncios juntos explican entre un 5 y un 9 % de lo que se mueve en el año (Ball y Shivakumar, 2008). Ahora son alrededor del 16 %: menos, pero todavía demasiado |
| `empresas.ruido` (suerte en el negocio) | 0,012 | 0,006 | Lo mismo |
| `empresas.noticiaPropia` | 0,010 | 0,008 | Las acciones tenían demasiado movimiento propio frente al común. Con los tres cambios la volatilidad de una acción pasa del 33 al 31 % (30 % en Campbell y otros, 2001) y la correlación entre acciones sube de 0,13 a 0,18 (hecho 8) sin añadir noticias generales |
| `banco.sueldo` | 4 % | 5 % | Lo que los inversores sacan de la bolsa baja del 4 al 3 % de `L` al año, y el PER mediano sube de 11,4 a 13,5 (hecho 9). El 4 % era un valor de partida, sin fuente |
| `atencion.fuerza` | 1 | 2 | Con sorpresas más pequeñas se negociaba poco los días de movimiento (hecho 14: de 0,13 a 0,18). No tiene fuente: es un número ajustado |

Se probaron y se descartaron, porque no mejoraban nada: `ejecucion.colaPrisa` 2 y `atencion.discrepar` 0,4. En total, 9 combinaciones de 8 simulaciones.

## 12. ¿Se parece a una bolsa?

Ocho simulaciones (semillas 101 a 108) de 40 años cada una, después de 5 de rodaje. «Cumplen» cuenta las simulaciones que cumplen el hecho por separado; el criterio fijado de antemano se aplica a la mediana. Los mismos datos
están en `datos/realismo.json`.

| Hecho | Qué se mide | Aceptable | Bolsa real | Mediana | Mínimo y máximo | Cumplen | ¿Se cumple? |
|---|---|---|---|---|---|---|---|
| 1. Volatilidad del índice | desviación típica anual | 12,0 a 22,0 % | 11,6 a 18,2 % | 13,9 % | 12,3 % a 15,8 % | 8 de 8 | sí |
| 2. Volatilidad de una acción | desviación típica anual, mediana de las empresas | 22,0 a 45,0 % | 23,0 a 30,0 % | 30,1 % | 28,4 % a 31,8 % | 8 de 8 | sí |
| 3. Días extremos del índice | curtosis en exceso (0 = campana de Gauss) | 4,00 a 30,0 | 5,10 a 40,0 | 10,2 | 5,14 a 15,6 | 8 de 8 | sí |
| 4. Exponente de cola | Hill, 2,5 % de días más movidos (menor = más extremos) | 2,20 a 4,50 | 2,80 a 3,80 | 3,19 | 2,76 a 3,74 | 8 de 8 | sí |
| 5. Lo de ayer no predice lo de hoy | autocorrelación de la rentabilidad diaria, 1 día | −0,100 a 0,200 | −0,043 a 0,200 | 0,046 | 0,014 a 0,072 | 8 de 8 | sí |
| 6. Los días movidos vienen juntos | autocorrelación del tamaño del movimiento diario, a 1 día | 0,150 a 0,500 | 0,190 a 0,350 | 0,195 | 0,126 a 0,245 | 7 de 8 | sí |
|  | a 20 días | desde 0,080 | 0,120 a 0,250 | 0,129 | 0,064 a 0,174 |  |  |
|  | a 60 días | desde 0,030 | 0,045 a 0,190 | 0,072 | 0,018 a 0,106 |  |  |
| 7. Las bajadas traen más nervios que las subidas | correlación entre lo que hace hoy el índice y el tamaño de sus movimientos en los 5 días siguientes | −0,250 a −0,020 | −0,110 a −0,081 | −0,041 | −0,075 a −0,030 | 8 de 8 | sí |
| 8. Las acciones se mueven juntas | correlación semanal media entre pares de empresas | 0,150 a 0,500 | 0,150 a 0,430 | 0,168 | 0,151 a 0,229 | 8 de 8 | sí |
|  | de más en las caídas | desde 0,000 | 0,240 | 0,057 | 0,030 a 0,203 |  |  |
| 9. PER del mercado | mediana | 12,0 a 22,0 | 12,4 a 21,4 | 13,1 | 12,5 a 16,1 | 7 de 8 | sí |
|  | p90 / p10 | desde 1,50 | 2,10 a 3,30 | 1,70 | 1,37 a 1,97 |  |  |
| 10. Rentabilidad real de la bolsa *(comprobación)* | anual compuesta, con dividendos y sin inflación | 4,0 a 9,0 % | 5,5 a 8,1 % | 5,5 % | 4,2 % a 6,3 % | 8 de 8 | sí |
| 11. Lo que la bolsa da de más sobre las letras *(comprobación)* | anual compuesta | 2,0 a 7,0 % | 4,8 a 8,0 % | 4,1 % | 3,5 % a 5,6 % | 8 de 8 | sí |
| 12. Caídas de más del 20 % *(comprobación)* | por siglo (media) | 8,33 a 33,3 | 17,0 a 38,0 | 31,3 | 22,5 a 47,5 | 6 de 8 | sí |
|  | profundidad media | −50,0 a −25,0 % | −35,0 a −29,0 % | −34,2 % | −46,5 % a −29,5 % |  |  |
| 13. Caídas de más del 50 % *(comprobación)* | por siglo, desde el máximo histórico (media) | 0,00 a 5,00 | 2,30 a 5,00 | 4,69 | 2,50 a 5,00 | 8 de 8 | sí |
| 14. Se negocia más cuando el precio se mueve | correlación entre el volumen y el tamaño del movimiento, mediana de las empresas | 0,150 a 1,000 | 0,280 a 0,630 | 0,163 | 0,115 a 0,199 | 6 de 8 | sí |
| 15. Rotación | negociado al año entre capitalización | 0,30 a 3,00 | 0,51 a 4,10 | 0,68 | 0,60 a 0,76 | 8 de 8 | sí |
| 16. Al mes, menos extremos que al día *(comprobación)* | curtosis mensual menos diaria | hasta 0,00 | −31,0 a −3,60 | −5,88 | −11,4 a −0,58 | 8 de 8 | sí |
| 17. Las bajadas son más bruscas que las subidas *(comprobación)* | asimetría de la rentabilidad diaria del índice | hasta 0,00 | −1,60 a −0,14 | −0,43 | −1,13 a −0,22 | 8 de 8 | sí |

**Cuánto vale cumplirlos.** Un paseo al azar sin nada dentro cumple a menudo los hechos 1, 5, 12, 13, 16 y 17: cumplirlos dice poco. Los que distinguen una bolsa del ruido son 3, 4, 6, 7, 8 y 14. Y la propia bolsa de EE. UU. incumple alguno
en varias ventanas de 40 años.

Además: 

- las cuentas cuadran al céntimo todos los años en todas las simulaciones comprobadas;
- la población se queda entre 0,97 y 1,04 veces la de referencia en los años 20 a 55 (3 simulaciones), y entre 0,92 y 1,01 en los años 70 a 100 (otras 3, dos de ellas con un parámetro todavía sin ajustar del todo);
- quiebra entre un 0,4 y un 0,75 % de las empresas al año (4 simulaciones), algo menos del 1 % que se buscaba;
- el creador de mercado no ha necesitado que el banco lo rescate en ninguna de esas 4 simulaciones.

## 13. Qué debe cada hecho a cada regla

Las mismas ocho semillas, apagando una cosa cada vez, sin volver a ajustar lo demás. En cada casilla, la mediana y cuántas simulaciones cumplen; en negrita, las medianas que se salen del rango.

**Lo que viene de fuera, y las dos reglas discutibles del creador de mercado**

| Hecho | **Todo puesto** | Sin prima ni rachas | Sin prima | Sin rachas | Sin sorpresas al publicar | El creador no lee noticias | Sin inferencia entre acciones | Sin las dos, ni cotización de hoy |
|---|---|---|---|---|---|---|---|---|
| 1. Volatilidad del índice | 13,9 % · 8 | **9,6 %** · 0 | **9,4 %** · 0 | 13,8 % · 8 | 14,0 % · 8 | 12,2 % · 4 | 14,0 % · 8 | **11,7 %** · 4 |
| 2. Volatilidad de una acción | 30,1 % · 8 | 27,0 % · 8 | 26,8 % · 8 | 30,4 % · 8 | 29,6 % · 8 | 27,0 % · 8 | 30,9 % · 8 | 27,4 % · 8 |
| 3. Días extremos del índice | 10,2 · 8 | 6,29 · 5 | 8,88 · 8 | 6,64 · 6 | 9,93 · 8 | 9,55 · 8 | 10,2 · 8 | 10,6 · 8 |
| 4. Exponente de cola | 3,19 · 8 | 4,21 · 7 | 3,44 · 8 | 4,12 · 8 | 3,29 · 8 | 3,25 · 8 | 3,17 · 8 | 3,06 · 8 |
| 5. Lo de ayer no predice lo de hoy | 0,046 · 8 | 0,063 · 8 | 0,067 · 8 | 0,036 · 8 | 0,051 · 8 | 0,139 · 8 | 0,053 · 8 | 0,123 · 7 |
| 6. Los días movidos vienen juntos | 0,195 / 0,129 / 0,072 · 7 | **0,069 / 0,001 / 0,008** · 0 | **0,137 / 0,077 / 0,052** · 2 | **0,052 / 0,002 / 0,008** · 0 | 0,191 / 0,127 / 0,078 · 7 | 0,186 / 0,111 / 0,065 · 7 | 0,183 / 0,131 / 0,077 · 7 | 0,249 / 0,164 / 0,096 · 8 |
| 7. Las bajadas traen más nervios que las subidas | −0,041 · 8 | **−0,009** · 1 | **−0,009** · 1 | **−0,004** · 0 | −0,042 · 8 | −0,048 · 8 | −0,042 · 8 | −0,075 · 8 |
| 8. Las acciones se mueven juntas | 0,168 / 0,057 · 8 | **0,092 / 0,019** · 0 | **0,082 / 0,034** · 0 | 0,163 / 0,013 · 5 | 0,175 / 0,062 · 8 | 0,172 / 0,069 · 7 | 0,166 / 0,068 · 8 | **0,147 / 0,076** · 4 |
| 9. PER del mercado | 13,1 / 1,70 · 7 | 14,8 / 1,53 · 5 | 14,7 / 1,55 · 5 | 13,6 / 1,62 · 7 | 13,4 / 1,78 · 7 | 13,4 / 1,72 · 7 | 13,3 / 1,77 · 7 | 13,4 / 1,72 · 7 |
| 10. Rentabilidad real de la bolsa | 5,5 % · 8 | 4,4 % · 7 | 4,8 % · 8 | 5,1 % · 8 | 5,5 % · 8 | 5,3 % · 8 | 5,4 % · 8 | 5,6 % · 8 |
| 11. Lo que la bolsa da de más sobre las letras | 4,1 % · 8 | 3,6 % · 8 | 3,8 % · 8 | 4,0 % · 8 | 4,2 % · 8 | 4,3 % · 8 | 4,2 % · 8 | 4,3 % · 8 |
| 12. Caídas de más del 20 % | 31,3 / −34,2 % · 6 | 15,6 / −30,2 % · 7 | 16,9 / −29,0 % · 7 | 32,8 / −32,0 % · 6 | 31,9 / −34,0 % · 5 | 30,0 / −33,2 % · 6 | 32,5 / −34,1 % · 6 | 28,4 / −33,6 % · 7 |
| 13. Caídas de más del 50 % | 4,69 · 8 | 0,31 · 8 | 0,63 · 8 | 1,88 · 8 | 4,06 · 8 | 3,13 · 8 | 3,75 · 8 | 3,44 · 8 |
| 14. Se negocia más cuando el precio se mueve | 0,163 · 6 | 0,168 · 6 | 0,163 · 6 | 0,152 · 4 | 0,159 · 6 | **0,108** · 0 | 0,149 · 4 | **0,126** · 2 |
| 15. Rotación | 0,68 · 8 | 0,67 · 8 | 0,68 · 8 | 0,70 · 8 | 0,67 · 8 | 0,80 · 8 | 0,65 · 8 | 0,75 · 8 |
| 16. Al mes, menos extremos que al día | −5,88 · 8 | −4,84 · 8 | −6,22 · 8 | −4,94 · 8 | −7,79 · 7 | −6,29 · 7 | −7,07 · 8 | −6,57 · 8 |
| 17. Las bajadas son más bruscas que las subidas | −0,43 · 8 | −0,27 · 8 | −0,36 · 5 | −0,28 · 7 | −0,49 · 8 | −0,57 · 8 | −0,53 · 8 | −0,89 · 8 |

**Lo que hacen los inversores**

| Hecho | **Todo puesto** | Sin diferencias de opinión | Sin memoria de las noticias | Sin ver la cotización de hoy | Nadie reacciona a las noticias | Sin moda | Sin nervio | Sin mirar la prima ni los tipos | Sin crédito | Umbral de reproducción 3 |
|---|---|---|---|---|---|---|---|---|---|---|
| 1. Volatilidad del índice | 13,9 % · 8 | 14,0 % · 8 | 13,9 % · 7 | 12,1 % · 6 | 13,5 % · 8 | 13,6 % · 8 | 13,5 % · 8 | 14,3 % · 8 | 13,6 % · 8 | 13,5 % · 8 |
| 2. Volatilidad de una acción | 30,1 % · 8 | 30,7 % · 8 | 27,6 % · 8 | 28,3 % · 8 | 26,4 % · 8 | 30,8 % · 8 | 29,9 % · 8 | 31,0 % · 8 | 29,7 % · 8 | 29,6 % · 8 |
| 3. Días extremos del índice | 10,2 · 8 | 9,77 · 8 | 10,4 · 8 | 11,0 · 8 | 8,00 · 8 | 9,56 · 8 | 9,79 · 8 | 8,83 · 8 | 10,3 · 8 | 10,1 · 8 |
| 4. Exponente de cola | 3,19 · 8 | 3,23 · 8 | 3,18 · 8 | 3,30 · 8 | 3,31 · 8 | 3,12 · 8 | 3,23 · 8 | 3,30 · 8 | 3,24 · 8 | 3,16 · 8 |
| 5. Lo de ayer no predice lo de hoy | 0,046 · 8 | 0,048 · 8 | 0,008 · 8 | 0,105 · 8 | 0,020 · 8 | 0,064 · 8 | 0,047 · 8 | 0,063 · 8 | 0,057 · 8 | 0,042 · 8 |
| 6. Los días movidos vienen juntos | 0,195 / 0,129 / 0,072 · 7 | 0,194 / 0,130 / 0,079 · 7 | 0,184 / 0,128 / 0,086 · 7 | 0,195 / 0,105 / 0,061 · 6 | 0,202 / 0,124 / 0,084 · 7 | 0,187 / 0,114 / 0,078 · 7 | 0,194 / 0,116 / 0,075 · 7 | 0,201 / 0,124 / 0,072 · 6 | 0,192 / 0,129 / 0,072 · 7 | 0,195 / 0,130 / 0,076 · 7 |
| 7. Las bajadas traen más nervios que las subidas | −0,041 · 8 | −0,040 · 8 | −0,041 · 8 | −0,042 · 8 | −0,035 · 8 | −0,037 · 8 | −0,025 · 7 | −0,047 · 8 | −0,038 · 8 | −0,035 · 8 |
| 8. Las acciones se mueven juntas | 0,168 / 0,057 · 8 | 0,169 / 0,060 · 6 | 0,183 / 0,078 · 6 | 0,164 / 0,072 · 7 | 0,189 / 0,093 · 8 | 0,157 / 0,052 · 6 | 0,165 / 0,040 · 7 | 0,189 / 0,074 · 8 | 0,171 / 0,059 · 7 | 0,155 / 0,067 · 6 |
| 9. PER del mercado | 13,1 / 1,70 · 7 | 13,4 / 1,75 · 7 | 13,7 / 1,60 · 5 | 13,5 / 1,72 · 7 | 13,9 / 1,62 · 8 | 14,2 / 1,78 · 7 | 13,7 / 1,66 · 7 | 12,9 / 1,97 · 5 | 14,0 / 1,70 · 7 | 14,9 / 1,71 · 7 |
| 10. Rentabilidad real de la bolsa | 5,5 % · 8 | 5,3 % · 8 | 5,4 % · 8 | 5,3 % · 8 | 5,4 % · 8 | 5,1 % · 8 | 5,5 % · 8 | 6,0 % · 8 | 5,5 % · 8 | 5,4 % · 8 |
| 11. Lo que la bolsa da de más sobre las letras | 4,1 % · 8 | 4,1 % · 8 | 4,3 % · 8 | 4,0 % · 8 | 4,3 % · 8 | 4,0 % · 8 | 4,3 % · 8 | 5,1 % · 8 | 4,4 % · 8 | 4,1 % · 8 |
| 12. Caídas de más del 20 % | 31,3 / −34,2 % · 6 | 33,4 / −33,5 % · 5 | 31,6 / −34,3 % · 6 | 30,3 / −33,6 % · 6 | 32,8 / −36,8 % · 4 | 31,6 / −30,7 % · 5 | 29,7 / −32,6 % · 6 | **35,6 / −35,5 %** · 3 | 31,6 / −32,4 % · 6 | 28,4 / −34,0 % · 7 |
| 13. Caídas de más del 50 % | 4,69 · 8 | 4,38 · 8 | 2,81 · 7 | 3,75 · 8 | 4,69 · 7 | 2,50 · 8 | 2,81 · 8 | **6,56** · 5 | 2,81 · 8 | 3,44 · 8 |
| 14. Se negocia más cuando el precio se mueve | 0,163 · 6 | **0,137** · 2 | **0,118** · 0 | **0,133** · 0 | **−0,081** · 0 | 0,169 · 6 | 0,174 · 6 | 0,152 · 5 | 0,156 · 5 | **0,131** · 2 |
| 15. Rotación | 0,68 · 8 | 0,60 · 8 | 0,47 · 8 | 0,69 · 8 | 0,32 · 6 | 0,72 · 8 | 0,68 · 8 | 0,58 · 8 | 0,67 · 8 | 0,66 · 8 |
| 16. Al mes, menos extremos que al día | −5,88 · 8 | −6,92 · 8 | −5,31 · 7 | −7,71 · 8 | −4,57 · 8 | −6,44 · 8 | −7,14 · 8 | −5,36 · 7 | −7,24 · 8 | −5,56 · 8 |
| 17. Las bajadas son más bruscas que las subidas | −0,43 · 8 | −0,32 · 8 | −0,58 · 8 | −0,59 · 8 | −0,22 · 8 | −0,53 · 8 | −0,35 · 8 | −0,46 · 8 | −0,48 · 8 | −0,36 · 8 |

Con dos o más números en una casilla, son los del apartado 12, en el mismo orden. Con ocho simulaciones, una diferencia pequeña entre dos columnas puede ser azar.

**Qué dice la tabla:**

- **La volatilidad del índice (1) necesita noticias de fuera.** Sin la prima baja al 9,4 % y ninguna simulación cumple. Lo mismo pasa con que las acciones se muevan juntas (8), que baja de 0,17 a 0,08.
- **La agrupación (6) es entera de las rachas:** sin ellas queda en 0,05, 0,00 y 0,01. **Que las bajadas traigan más nervios (7)** necesita las rachas y la prima; el nervio de los inversores pone una parte (de −0,025 a −0,041).
- **Las caídas de más del 50 % (13) son casi todas de la prima:** 4,7 por siglo con ella y 0,6 sin ella. Las de más del 20 % (12) se quedan en la mitad.
- **Que lo de ayer no prediga lo de hoy (5)** se cumple siempre, pero es la media de dos épocas (en los primeros veinte años, en torno a 0,12; en los siguientes, un poco por debajo de cero, y no sabemos por qué), y depende de que alguien ponga la noticia en la cotización el mismo día: si el creador no lo hace, sube de 0,05 a 0,14.
- **Que se negocie más los días movidos (14) nace de cómo se reacciona a las noticias.** Si nadie se fija en ellas la relación se vuelve negativa (−0,08), y se cae del rango quitando solo las opiniones distintas, la memoria, la cotización de hoy o las noticias del creador. Es
  un hecho frágil: hacen falta todas las piezas.
- **La rotación (15)** baja a la mitad si nadie reacciona a las noticias.
- **Comparar la bolsa con los tipos estabiliza:** sin eso hay más caídas grandes (hechos 12 y 13 fuera del rango).
- **La moda, el crédito y la inferencia entre acciones apenas cambian estos 17 números.** Eso no dice que no importen en un crash concreto: hay que medirlo aparte.
- **Con el umbral de reproducción en 3** el PER sube a 14,9 y el hecho 14 se sale (0,13).

## 14. Lo que no se cumple y otras limitaciones

**Con este criterio, los 17 hechos se cumplen en la mediana.** Eso no significa que el modelo sea una bolsa. **Y hay otro, que no estaba en la lista y se miró después, que no se cumple: el índice tiene inercia de semanas y meses.** Medida día a día, la
bolsa simulada se mueve como una real; medida mes a mes, bastante más, porque las subidas y las bajadas se encadenan:

| Volatilidad anual del índice, según el plazo con que se mida | Simulador: mediana (mínimo a máximo de 8) | EE. UU.: mediana (mínimo a máximo de 7 ventanas de 40 años, 1927-2026) |
|---|---|---|
| De un día a otro | 13,9 % (12,3 a 15,9) | 14,7 % (11,6 a 18,2) |
| De un mes a otro | 18,9 % (16,6 a 22,9) | 16,1 % (14,2 a 20,2) |
| De un trimestre a otro | 21,8 % (18,9 a 27,7) | 16,0 % (14,5 a 21,5) |
| De un año a otro | 21,6 % (16,1 a 30,0) | 16,3 % (15,2 a 22,8) |
| **Cuánto se parece un mes al anterior** (autocorrelación) | **0,23 (0,18 a 0,31)** | **0,01 (−0,04 a 0,09)** |

Es de los inversores y de la subasta, no de las noticias de fuera: sin la prima ni las rachas sigue ahí. No sabemos qué pieza la causa. **A qué afecta:**

- **A las caídas.** Una bajada que se encadena durante semanas llega antes al 20 %. La frecuencia de los crashes se parece a la real (17,6 por siglo en veinte bolsas de 50 años; 20 en EE. UU. desde 1926, contados igual), pero es fácil que aquí salga en parte de esta inercia, y no por
  las mismas razones que allí. No se ha medido cuánto.
- **A quien entra y sale del mercado.** La inercia ayuda a quien sigue la tendencia del índice (medias móviles, FOMO, «permabear o pánico») y perjudica a quien compra lo que cae (esperar la caída, contraria). Las primeras pierden aquí **a pesar de** esa ayuda; de las segundas no se puede decir
  que en una bolsa sin inercia vayan igual de mal.
- **A cualquier cuenta de riesgo a meses o años.** La volatilidad diaria se queda corta: a un año, la bolsa simulada se mueve la mitad más de lo que esa cifra hace pensar; la real, solo una décima parte más.

Las mismas cuentas, simulación a simulación, están en `datos/inercia.json`.

Lo demás que se sabe:

1. **Que los días movidos vengan juntos viene puesto desde fuera** (hechos 6 y 7). El modelo no lo explica.
2. **El hecho 14 se cumple por los pelos, y casi solo por los días de resultados.** La relación entre volumen y movimiento es de 0,16, cuando en la bolsa real es de 0,48. En una simulación de 20 años, juntando todas
   las empresas, es de 0,15 con todos los días y de 0,08 sin los de resultados. En un día cualquiera, que el precio se mueva mucho apenas hace que se negocie más.
3. **Los días de resultados pesan demasiado:** alrededor del 16 % de la varianza de una acción, frente al 5-9 % de Ball y Shivakumar.
4. **Cumplir los 17 en la mediana no es cumplirlos siempre.** De las ocho simulaciones, dos fallan en el hecho 12 y otras dos en el 14, y una en el 6 y en el 9. Hay más caídas grandes de la cuenta: las de más del 20 % (31 por siglo) y las de más del 50 % (4,7 por
   siglo) están cerca del máximo aceptable.
5. **Las acciones se mueven juntas lo justo** (0,17; en EE. UU., de 0,15 a 0,43 según la época), y la diferencia entre épocas de caída y épocas tranquilas (0,06) es mucho menor que la real (0,24).
6. **La bolsa está barata y cambia poco de precio:** PER mediano de 13, cerca del mínimo, y una distancia entre lo caro y lo barato de 1,7 veces, cuando la real es de 2,1 a 3,3. El nivel, además, depende del parámetro del sueldo (apartado 4).
7. **El efectivo de los inversores baja despacio** durante toda la simulación: de unas 0,2-0,3 veces `L` en los años 10 a 20 a unas 0,1 en los años 70 a 100. No hay un estado de equilibrio del todo quieto.
8. **La prima exigida total sale negativa** algo más de uno de cada cinco días, si lo normal es 3,5 puntos. Es difícil de defender.
9. **Las empresas baratas rinden demasiado.** La cuarta parte más barata (más beneficio esperado para lo que cuesta) rinde 5,3 puntos más que el índice al año siguiente, y la más cara, 6,6 menos: casi 12 puntos entre unas y otras. En EE. UU., de 1952 a 2025, la quinta
   parte más barata rindió 3,6 puntos más que el mercado (± 2,2) y la más cara 1,2 menos (± 1,7): 5 puntos (Kenneth French, carteras por beneficio entre precio). Y la real va por épocas: desde 2007 han ido mejor las caras. Aun con ese premio, la estrategia del PER no gana al índice:
   sus acciones sí lo hacen, por 1,7 puntos, pero tiene más de una cuarta parte del dinero esperando y paga por operar.
10. **La bolsa tarda en reaccionar a los tipos de interés.** Si el tipo baja 1 punto por sorpresa y se queda ahí, el índice sube 0,0 % el primer día, 1,1 % en una semana, 2,9 % en un mes y 5,3 % en un año (43 pruebas en nueve bolsas). En EE. UU., una
   bajada por sorpresa de un cuarto de punto se asocia a una subida de alrededor del 1 % el mismo día (Bernanke y Kuttner, 2005), un 4 % por punto. Además, el dinero barato baja los precios por otra vía que no se ha averiguado: si ningún inversor mira los tipos, tenerlos más bajos
   deja la bolsa un 4,5 % más barata a la larga, cuando debería dejarla igual. Las dos cosas casi se compensan. Lo que diga este modelo sobre dinero barato y burbujas hay que
   leerlo con eso delante.
11. **Los crashes van a menos con los años.** Con las mismas reglas hay 34 por siglo en la primera década medida y unos 10 a partir de la cuarta (veinte simulaciones de 50 años). La frecuencia depende de cuántos años se miren.
12. **No hay ventas en corto, ni bonos, ni mercado durante la sesión.** Son 40 empresas y un millar de inversores que representan a grupos: cada uno pesa mucho más que en una bolsa de verdad.
13. **La partición en dos impide la desigualdad:** nadie llega a ser mucho más rico que la media. El modelo no dice nada sobre desigualdad de riqueza.
14. **El patrón es la bolsa de EE. UU.**, que es de donde hay datos largos. Otras bolsas pueden ser distintas.
15. **Dos de los números ajustados no tienen fuente**: el sueldo y la fuerza de la atención. Valen lo que valen porque con ellos salen los hechos 9 y 14.

**Para comparar estrategias**, además: la capa que decide cuánto tener en bolsa, las diferencias de opinión y la memoria de las noticias solo actúan en las estrategias que miran algo, y les cuestan más comisiones. Una comparación seria se repite con
`exposicion.base` = 1 y `exposicion.v` = 0, y con `atencion.dispersion` y `atencion.memoria` a cero. Aun así queda la diferencia de efectivo que viene de cómo está escrita cada estrategia (apartado 7).

## 15. Cómo repetirlo

Con Node (probado con la versión 26), desde la raíz del repositorio:

```
node --test                                                                                          # las pruebas, con las huellas del modelo congelado
node laboratorio/calibrar.mjs --nombre final --puntos 0 --semillas 101-108 --anios 40 --informe datos/realismo.json      # la tabla del apartado 12
node laboratorio/calibrar.mjs --nombre sin-rachas --puntos 0 --semillas 101-108 --anios 40 --base '{"economia.rachas":0}'  # una columna del 13
```

Con la misma versión, la misma semilla y los mismos parámetros, el resultado tiene que ser idéntico bit a bit (el motor lleva sus propias exponenciales y logaritmos y todo su azar sale de la semilla). Se ha comprobado entre Node y Chrome en un mismo ordenador. `tests/motor/huellas.test.js`
falla si alguien cambia el comportamiento o un valor de fábrica sin subir la versión.

## 16. Fuentes

Comprobadas para este proyecto (el trabajo, su resumen o los datos): Ball y Shivakumar (2008), *How Much New Information Is There in Earnings?* (resumen) · Bernanke y Kuttner (2005), *What Explains the Stock Market's Reaction to Federal Reserve Policy?* (resumen) · Bloom (2009), *The Impact of Uncertainty Shocks* · Campbell (1991), *A Variance Decomposition
for Stock Returns* · Campbell, Lettau, Malkiel y Xu (2001), *Have Individual Stocks Become More Volatile?* · Cochrane (2011), *Discount Rates* · Gabaix y Koijen (2021), *In Search of the Origins of Financial Fluctuations* (resumen) · Harris y Raviv
(1993) y Kandel y Pearson (1995), sobre diferencias de opinión (resúmenes) · Kenneth R. French, *Data Library* (factores diarios y carteras por beneficio entre precio) · Schwert (1989), *Why Does Stock Market Volatility Change Over Time?* Los datos de la bolsa real y sus fuentes, una a una, están en `datos/referencia-real.json`.

Citadas de memoria, sin contrastar: Baker y Wurgler (2002), Brunnermeier y Pedersen (2009), Campbell y Shiller (1988), Lintner (1956), Miller (1977), Rudebusch y Svensson (1999), y las que inspiran cada estrategia.

## Apéndice: todos los parámetros

Generado a partir del código. «De fábrica» es el valor congelado en esta versión.

| Parámetro | De fábrica | Qué es |
|---|---|---|
| `atencion.discrepar` | 0,2 | Lo que se actúa por una opinión. Cuánto cambia su posición, en partes de ella, quien cree que la acción vale un 1 % más o menos de lo que dice el mercado |
| `atencion.dispersion` | 0,5 | Diferencias de opinión. Cuánto se aparta la lectura que hace cada inversor de una noticia de la que hace el conjunto (0 = todos leen lo mismo; 0,5 = lo normal es la mitad de la noticia, arriba o abajo) |
| `atencion.fuerza` | 2 | Fuerza de la atención. Cuánto hacen reaccionar las noticias y los saltos de precio a quien no le tocaba decidir (0 = nadie reacciona) |
| `atencion.memoria` | 42 | Memoria de las noticias. Sesiones que tarda en olvidarse la mitad de una noticia. Mientras se recuerda, quien se fija en la empresa compra si el precio se ha quedado corto y vende si se ha pasado (0 = solo cuenta la de hoy) |
| `atencion.propias` | 0,5 | Mirar lo propio. Parte de las veces que uno se fija en una empresa de las que tiene y no en una cualquiera |
| `banco.apalancamiento` | 2 | Apalancamiento máximo. Cartera, en veces el patrimonio, que deja tener el banco al comprar a crédito: con 2, por cada euro tuyo te presta otro |
| `banco.capitalMinimo` | 0,04 | Capital mínimo. Por debajo de esta parte del activo, el banco tiene que ampliar capital |
| `banco.costasEmbargo` | 0,03 | Costas del embargo. Parte de la deuda que se añade al embargar |
| `banco.costeOperar` | 0,0003 | Coste de cada operación. Lo que le cuesta al banco tramitar la compraventa, en partes del importe negociado |
| `banco.costes` | 0,01 | Costes del banco. Al año, en partes de sus préstamos |
| `banco.fuga` | fija | Cómo se gasta. Fija: todos el mismo sueldo y el mismo gasto. Proporcional: sin sueldo, y cada uno gasta esa misma diferencia, pero de SU patrimonio (control sin trampa de la pobreza) |
| `banco.gasto` | 0,08 | Gasto. Gasto fijo anual de cada inversor, en partes del nivel de vida L |
| `banco.impuesto` | 0,25 | Impuesto del banco. Parte del beneficio; las pérdidas se compensan con las ganancias siguientes |
| `banco.interesDescubierto` | 0,2 | Interés del descubierto. Lo que se suma al tipo oficial cuando un inversor está en números rojos |
| `banco.interesMargen` | 0,025 | Interés del crédito para comprar. Lo que se suma al tipo oficial |
| `banco.mantenimiento` | 0,3 | Garantía mínima. Si el patrimonio baja de esta parte de la cartera, el banco vende (llamada de margen). 0 = nunca. Vale para un máximo de 2 veces; con uno mayor se rebaja en proporción (con 10, a la quinta parte) |
| `banco.margen` | solo la estrategia Apalancado | Quién puede endeudarse para invertir. Con «Todos», cada uno sigue su estrategia y además lleva un rasgo que dice cuánto quiere endeudarse. La mitad empieza sin querer nada; se hereda con pequeños cambios |
| `banco.margenPrestamo` | 0,018 | Margen de los préstamos. Lo que cobra a la economía real sobre el tipo oficial |
| `banco.mora` | 0,004 | Morosidad normal. Parte de los préstamos que se pierde al año en tiempos normales |
| `banco.moraCiclo` | 0,6 | Morosidad en recesión. Lo que se añade por cada punto que la economía está por debajo de su nivel normal |
| `banco.palanca` | 8 | Préstamos del banco. Préstamos en veces su capital al empezar; después crecen con el PIB |
| `banco.plazoEmbargo` | 63 | Plazo del embargo. Sesiones seguidas en descubierto que aguanta el banco antes de embargar |
| `banco.restitucion` | 0,45 | Garantía tras la llamada. El banco vende hasta que el patrimonio vuelve a ser esta parte de la cartera. Se rebaja igual que la garantía mínima |
| `banco.sueldo` | 0,05 | Sueldo. Ingreso anual de cada inversor, en partes del nivel de vida L |
| `banco.sueldoCiclico` | 0 | Sueldo cíclico. Cuánto cambia el sueldo con la economía: 1 = un 1 % por cada 1 % de brecha de producción |
| `banco.topeCreditoBolsa` | 0,03 | Tope del crédito (bolsa). Todo lo que presta el banco para comprar, en partes de lo que vale la bolsa. Si todos pueden endeudarse, este tope y el siguiente son los que mandan: para ver una bolsa muy endeudada hay que subir los dos |
| `banco.topeCreditoCapital` | 1 | Tope del crédito (banco). Todo lo que presta el banco para comprar, en veces su capital: si pierde dinero, recorta el crédito y obliga a vender |
| `central.faseSesgo` | 0 | Duración de las fases de sesgo. Años con sesgo que siguen a otros tantos sin él. 0 = siempre con sesgo |
| `central.modo` | taylor | Banco central. Regla de Taylor (reacciona a la inflación y a la economía), tipo fijo o una trayectoria impuesta |
| `central.neutralReal` | 0,01 | Tipo real neutral. Tipo, descontada la inflación, que ni frena ni acelera la economía |
| `central.objetivo` | 0,02 | Objetivo de inflación. Inflación anual que persigue |
| `central.prima` | 0,012 | Prima de plazo. Lo que el tipo largo paga de más sobre los tipos cortos esperados |
| `central.qe` | 0 | Compra de deuda (QE). Parte de la deuda pública que compra al año mientras el tipo está en 0: baja el tipo largo |
| `central.qeAcciones` | 0 | Compra de acciones (QE). Parte de la bolsa que compra al año, con el fondo índice, mientras el tipo está en 0 |
| `central.rescate` | 0 | Rescate de la bolsa. Puntos que baja el tipo por cada 10 % que ha caído la bolsa en 6 meses (si ha caído al menos un 10 %) |
| `central.sesgo` | 0 | Sesgo. Puntos que se desvía de la regla de Taylor: negativo = dinero barato |
| `central.tipoFijo` | 0,03 | Tipo fijo. Tipo oficial cuando el banco central no reacciona |
| `central.trayectoria` | – | Trayectoria del tipo. Lista de [sesión, tipo]: cada tipo vale desde su sesión hasta la siguiente. Antes de la primera manda la regla de Taylor |
| `central.viento` | 0 | Contra el viento. Puntos que sube el tipo por cada 10 % que la bolsa sube en un año por encima del primer 10 % |
| `contrafactual.anularStops` | apagado | ¿Y si nadie tuviera stops?. Las ventas automáticas por caída no se envían |
| `contrafactual.congelarCredito` | apagado | ¿Y si no hubiera crédito para comprar?. Ni préstamos nuevos ni ventas forzosas por margen: la deuda que hay se queda |
| `contrafactual.congelarTipo` | apagado | ¿Y si los tipos no se hubieran movido?. El tipo oficial y el largo se quedan como están |
| `contrafactual.pararFomo` | apagado | ¿Y si no hubiera FOMO?. Quien compra por miedo a perdérselo deja de operar y se queda con lo que tiene; la moda se detiene |
| `contrafactual.sinQuiebras` | apagado | ¿Y si no quebrara ninguna empresa?. La empresa que iba a quebrar sigue, con el resultado que se esperaba |
| `creador.activo` | encendido | Creador de mercado. Alguien que siempre ofrece comprar y vender un poco. Sin él, solo hay precio si se encuentran compradores y vendedores |
| `creador.aprende` | 0,01 | Aprendizaje del creador. Velocidad con que aprende qué parte de cada movimiento es pasajera (0 = no aprende) |
| `creador.capital` | 0,04 | Capital del creador. Caja más acciones que debe tener, en partes de la capitalización. Con menos, da menos profundidad |
| `creador.impacto` | 2,5 | Impacto en el precio. Cuánto se mueve el precio al comprar mucho de golpe (Y) |
| `creador.inventario` | 0,02 | Inventario del creador. Parte de las acciones de cada empresa que quiere tener (nunca pasa del doble) |
| `creador.noticias` | 1 | Noticias en la cotización. Qué parte de una noticia pública (lo que cambia el beneficio esperado) recoge el creador en el precio al que ofrece comprar y vender |
| `creador.phiMax` | 0,98 | Tope de lo pasajero. Parte máxima de un movimiento que el creador puede llegar a tomar por pasajera |
| `creador.rho` | 0,75 | Inferencia entre acciones. Si todas las acciones reciben ventas, el creador supone que la causa es común y baja todas (0 = mira cada una por separado) |
| `creador.sesgo` | 0,4 | Prisa por volver a su inventario. Cuánto encarece lo que le falta y abarata lo que le sobra |
| `creador.sigma0` | 0,012 | Agitación de referencia. Volatilidad diaria normal de una acción |
| `creador.theta` | 0,8 | Memoria de la agitación. Cuánto se aparta el creador cuando la acción está agitada (0 = nada; menos de 1 siempre) |
| `economia.choques` | 1 | Agitación de la economía. Tamaño de los imprevistos trimestrales de producción e inflación (1 = normal, 0 = ninguno) |
| `economia.crecimiento` | 0,02 | Crecimiento real. Lo que crece la economía al año, sin contar la inflación |
| `economia.efectoTipo` | 0,1 | Efecto del tipo de interés. Cuánto frena la economía cada punto que el tipo largo real pasa del neutral (0 = nada) |
| `economia.prima` | 0,021 | Noticias sobre lo que se pide a la bolsa. Cuánto cambia en un año, por las noticias generales, lo que se pide ganar en bolsa por encima del dinero seguro (0 = no hay noticias de esas) |
| `economia.primaMemoria` | 6 | Duración de esos cambios. Años que tarda en deshacerse la mitad de un cambio en lo que se pide a la bolsa |
| `economia.rachas` | 0,5 | Rachas de noticias. Cuánto cambia de unas épocas a otras el tamaño de las noticias generales, sin que cambie su tamaño medio (0 = apagado: siempre igual de grandes) |
| `economia.rachasMalas` | 0,6 | Las malas noticias traen más. Parte de la incertidumbre nueva que viene de las malas noticias generales (0 = la incertidumbre llega por su cuenta) |
| `economia.rachasMemoria` | 50 | Duración de una racha. Sesiones que tarda en pasarse la mitad de una racha |
| `economia.recesiones` | 0,02 | Golpes. Probabilidad de que un trimestre traiga un golpe de hasta 3 puntos a la producción |
| `economia.riqueza` | 0 | Efecto riqueza. Cuánto anima la economía que la bolsa suba: 0,03 = tres céntimos por euro ganado en el año (0 = apagado) |
| `ejecucion.colaPrisa` | 1,5 | Cola de la prisa. Exponente del sorteo de Pareto de la prisa de cada orden: cuanto más bajo, más órdenes muy impacientes |
| `ejecucion.cotizacion` | encendido | Ver el precio de hoy. Quien pone hoy una orden parte de la cotización de hoy, que ya recoge las noticias, y no del cierre de ayer |
| `ejecucion.limitadas` | apagado | Órdenes limitadas de reajuste. Quien revisa su cartera y la deja como está, deja puestas órdenes para vender un poco si sube y comprar un poco si baja |
| `ejecucion.maxAccionista` | 0,05 | Tope de accionista. Parte máxima de una empresa que puede tener un inversor |
| `ejecucion.parteVolumen` | 0,5 | Tope de una orden. Parte del volumen medio diario que puede pedir un inversor en un día |
| `ejecucion.vigencia` | 21 | Vida de un encargo. Sesiones que un inversor insiste en lo que decidió, si no lo ha conseguido (1 = solo ese día) |
| `empresas.ampliaciones` | encendido | Ampliaciones de capital. Las empresas emiten acciones cuando deben demasiado o cuando su acción está por las nubes |
| `empresas.competencia` | 0,5 | Competencia. Cuánto baja la rentabilidad de un sector cuando crece más que la economía |
| `empresas.giros` | 0,05 | Giros de fortuna. Probabilidad al año de que una empresa se quede anticuada o dé con un gran producto (mitad y mitad) |
| `empresas.impuesto` | 0,25 | Impuesto de sociedades. Parte del beneficio |
| `empresas.margenDeuda` | 0,015 | Margen de la deuda. Lo que pagan las empresas por encima del tipo largo |
| `empresas.noticiaComun` | 0,0065 | Tamaño de las noticias de la economía. Lo que cambia en un día normal, por una noticia general, el beneficio que se espera de todas las empresas |
| `empresas.noticiaPropia` | 0,008 | Tamaño de las noticias de una empresa. Lo que cambia en un día normal, por una noticia suya, el beneficio que se espera de ella |
| `empresas.noticias` | encendido | Noticias. Cada día llegan noticias de cada empresa, de su sector y de toda la economía que cambian el beneficio que se espera |
| `empresas.opv` | encendido | Salidas a bolsa. Salen a cotizar empresas nuevas, más cuanto más cara está la bolsa |
| `empresas.quiebras` | encendido | Quiebras. La empresa que debe más de lo que tiene, o que lleva un año pidiendo prestado para pagar intereses, desaparece y sus acciones valen 0. Apagado: los acreedores le perdonan la deuda |
| `empresas.recompras` | encendido | Recompras de acciones. La empresa a la que le sobra caja compra sus propias acciones y las amortiza. Apagado: reparte lo que le sobra como dividendo |
| `empresas.ruido` | 0,006 | Suerte en el negocio. Cuánto cambia por azar la rentabilidad de una empresa en un trimestre |
| `empresas.sorpresa` | 0,02 | Tamaño de esas sorpresas. Lo que cambia en un trimestre normal, por la sorpresa al publicar, el beneficio que se espera de una empresa |
| `empresas.sorpresas` | encendido | Sorpresas en los resultados. Al publicar, lo que se aparta de lo previsto cambia también lo que se espera después |
| `empresas.splits` | encendido | Splits. Una acción de más de 500 € se parte en 10, y 10 de menos de 2 € se juntan en una |
| `empresas.tasaOpv` | 0,012 | Frecuencia de las salidas a bolsa. Empresas nuevas al año, en partes de las que cotizan, con la bolsa a su precio habitual |
| `evolucion.biparticion` | encendido | Bipartición. Quien pasa de u veces el patrimonio medio tres cierres de mes seguidos se parte en dos (apagada: se puede estudiar la desigualdad) |
| `evolucion.cierres` | 3 | Cierres seguidos. Cierres de mes seguidos por encima del umbral que hacen falta para partirse |
| `evolucion.control` | ninguno | Ejecución de control. Liga de monos: todas las estrategias son el mono con otra etiqueta (cuánto gana la mejor por suerte). Etiqueta gemela: una estrategia partida en dos etiquetas iguales |
| `evolucion.gemela` | momentum | Estrategia gemela. La que se parte en dos etiquetas en la ejecución de control «etiqueta gemela» |
| `evolucion.goteo` | 0 | Goteo de inversores. Inversores nuevos al año, en partes de la población de referencia, con estrategias por igual. Traen dinero nuevo |
| `evolucion.horizonteL` | 2 | Memoria del nivel de vida. Años de la media lenta del patrimonio medio (L) con que se miden gastos, sueldo y ruina |
| `evolucion.oleada` | 0 | Oleada de novatos. Inversores nuevos al año con la moda al máximo, en partes de la población de referencia; copian a un famoso. Crece con la fuerza de la moda y el entusiasmo medio |
| `evolucion.rescate` | apagado | Rescate de la población. Si quedan menos inversores que el umbral, entran nuevos al azar (para que la app no se quede vacía) |
| `evolucion.rescateUmbral` | 0,3 | Umbral del rescate. En partes de la población de referencia |
| `evolucion.rodaje` | 5 | Rodaje. Años del principio sin nacimientos ni muertes, que no se miden |
| `evolucion.ruina` | encendido | Ruina. Desaparece quien se queda sin patrimonio o con menos de un mes de gastos |
| `evolucion.u` | 2 | Umbral de reproducción. Patrimonio para partirse, en veces el patrimonio medio por inversor de referencia (W̄). Con 2, cada mitad nace con el patrimonio medio y la población ronda la de referencia; en general, 2/u de ella |
| `exposicion.a` | 3 | Sensibilidad a la prima. Cuánto cambia la parte en bolsa por cada punto de prima frente al tipo de interés |
| `exposicion.base` | 0,85 | Parte en bolsa en calma. Parte del dinero invertible que se destina a la estrategia cuando nada empuja ni a más ni a menos |
| `exposicion.calor` | 0,5 | Efecto de la moda en la elección. Cuánto carga el entusiasmado las empresas de moda, de entre las que ya quería |
| `exposicion.moda` | 0,35 | Efecto de la moda en la parte en bolsa. Cuánto sube la parte en bolsa de quien está entusiasmado del todo |
| `exposicion.v` | 0,4 | Aversión a la volatilidad. Cuánto se retiran los nerviosos cuando la bolsa se agita |
| `fondos.gastoEqui` | 0,0025 | Gasto del fondo equiponderado. Parte del fondo que cobra el banco cada año por gestionarlo |
| `fondos.gastoIndice` | 0,001 | Gasto del fondo índice. Parte del fondo que cobra el banco cada año por gestionarlo |
| `mercado.comision` | 0,0005 | Comisión. Parte del importe que cobra el banco por cada operación |
| `mercado.horquilla` | 0,0015 | Media horquilla. Parte del importe que cobra el creador de mercado |
| `mercado.horquillaVol` | 0,05 | Horquilla por agitación. Lo que se suma a la media horquilla por cada punto de volatilidad diaria de la acción |
| `moda.F` | 1 | Fuerza de la moda. Cuánto se contagian los inversores unos a otros (0 = nada; 1 = calibrado; 2 = exagerado) |
| `moda.famosos` | 0,2 | Peso de los famosos. Parte de a quién mira cada uno que son los famosos: los de mayor rentabilidad del último año |
| `moda.habito` | encendido | Costumbre. Lo que ganan los demás se compara con lo que suelen ganar, no con cero |
| `moda.hartazgo` | encendido | Hartazgo. Las modas se agotan: cuenta menos el entusiasmo ajeno si uno ya lleva tiempo entusiasmado |
| `moda.olvido` | 0,03 | Olvido del entusiasmo. Parte del entusiasmo que se pierde cada semana si nada lo alimenta |
| `mundo.casillas` | 3000 | Casillas de inversor. Tope de inversores vivos a la vez |
| `mundo.casillasEmpresas` | 60 | Casillas de empresa. Tope de empresas cotizadas a la vez |
| `mundo.composicion` | – | Composición inicial. Peso de cada estrategia: { id: peso }. Vacía = todas a partes iguales |
| `mundo.empresas` | 40 | Empresas. Empresas cotizadas al empezar |
| `mundo.inversores` | 1000 | Inversores. Población de partida y de referencia (N*). Cada inversor representa a un grupo |
| `mundo.llegada` | 1 | Llegada de los inversores. Años en que se reparten las primeras decisiones de los inversores del principio (0 = cada uno, dentro de su periodo de revisión) |
| `mundo.patrimonioInicial` | 1000000 | Patrimonio inicial. El mismo para todos |
| `mundo.pesoBolsa` | 0,65 | Parte en bolsa al empezar. Porción idéntica del mercado con la que nacen todos; el resto, en efectivo |
| `mutacion.estrategia` | 0,02 | Cambio de estrategia. Probabilidad de que una hija cambie de estrategia, a otra cualquiera por igual |
| `mutacion.sigma` | 0,1 | Tamaño de la mutación. Desviación típica del cambio de cada gen, en partes de su rango |
| `valor.prima` | 0,0375 | Prima de riesgo del valor de referencia. Lo que se suma al tipo largo para descontar los dividendos. Solo afecta a la medida de burbuja, no a los inversores |

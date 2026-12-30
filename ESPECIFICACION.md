# Especificación del modelo

Qué simula este programa, con qué reglas y con qué números, para que cualquiera pueda entenderlo, repetirlo o rebatirlo. Describe la versión 5 del
modelo (`VERSION_MODELO` en `js/motor/contratos.js`). Si el texto y el código no coinciden, es un error: manda el código y hay que corregir el texto.

**Es una simulación educativa. No predice la bolsa y no es consejo de inversión.**

Índice: 1. La idea · 2. Qué viene de fuera y qué nace de los inversores · 3. Un día de bolsa · 4. El dinero · 5. Empresas y economía · 6. Bancos · 7. Inversores ·
8. De la decisión al precio · 9. La moda · 10. La selección natural · 11. Cómo se ha ajustado · 12. ¿Se parece a una bolsa? · 13. Qué debe cada hecho a cada regla ·
14. Lo que no se cumple y otras limitaciones · 15. Cómo repetirlo · 16. Fuentes · 17. Opciones y futuros · 18. Oro y plata · Apéndice: todos los parámetros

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
| Noticias que cambian **lo que se pide a la bolsa** por encima del dinero seguro (la prima) | `economia.prima` | Cuatro décimas partes de la varianza del índice (sin ellas, su volatilidad baja del 16,1 al 12,3 %) y un tercio de la correlación entre acciones (hecho 8). Con las rachas, **la mayoría de las caídas de más del 50 %**: de 2,5 por siglo a 0,6 sin las dos |
| **Rachas de noticias**: épocas en que las noticias generales son más grandes, sobre todo tras las malas | `economia.rachas`, `economia.rachasMalas` | **Que los días movidos vengan juntos (hecho 6) y que las bajadas traigan más nervios (hecho 7) se deben a esto.** Sin las rachas, los dos desaparecen. También una parte de los días extremos del índice (hecho 3) |
| Producción, inflación, recesiones | `economia.choques`, `economia.recesiones` | El ciclo de los beneficios y de los tipos |

**Nace de los inversores** (sale de sus órdenes, y se puede apagar cambiando cómo deciden):

- cuánto se negocia, y que se negocie más cuando hay noticias;
- cuánto tarda el precio en recoger una noticia, y cuánta deja de recoger;
- que las acciones caras o baratas lo sean durante años (el PER) y las modas;
- casi todos los crashes, pero solo si llegan noticias fuertes: con las mismas noticias y todos comprando al azar hay ocho veces menos (17,6 y 2,2 por siglo en bolsas de 50 años, con la versión 4);
- que la bolsa tenga algo de inercia de una semana a otra, más que una real (apartado 14);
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

**La prima exigida.** Hay además noticias generales que no cambian los beneficios, sino lo que se pide por tener bolsa en vez de dinero seguro. Cambia unos 1,6 puntos al año y se deshace
a medias en 6 años; con eso oscila unos 3 puntos (desviación típica), por debajo de los 5,5 que estima Cochrane (2011) para EE. UU. Cada punto más quita alrededor de un 6,4 % del valor. A veces la prima total
sale negativa, cosa difícil de defender.

**Las rachas.** El tamaño de las noticias generales y de la prima se multiplica por un factor que cambia despacio (la mitad se pasa en 50 sesiones) y que sube sobre todo tras las malas
noticias, como la incertidumbre tras los grandes golpes en Bloom (2009). La media de su cuadrado es 1 (la del factor, 0,88): hay épocas más agitadas y más tranquilas, no más varianza en total.

**Las dos cosas anteriores, multiplicadas por la β de cada empresa:** una noticia general, o sobre la prima, mueve más a una tecnológica que a una eléctrica. El 6,4 % por punto es para una empresa con β 1.

**Un pasado inventado.** Cada empresa nace, también las que salen a bolsa después, con diez años de resultados que el programa se inventa, porque hay estrategias que miran años atrás. Durante un tiempo, growth, valor intrínseco, dividendos,
contraria y calidad eligen en parte sobre ese pasado.

**Quiebra** la empresa que debe más de lo que tiene o que lleva 4 trimestres sin poder pagar los intereses: el accionista lo pierde todo y los acreedores, el 55 %. **Salen a bolsa**
empresas nuevas, alrededor de un 1,2 % al año, más cuanto más cara está la bolsa. **Amplían capital** las que deben demasiado y las que cotizan muy por encima de lo habitual (Baker y
Wurgler, 2002). Hay *splits* por encima de 500 € y contrasplits por debajo de 2 €, o si una empresa pasa de 1000 millones de acciones; una que sale a bolsa lo hace más cara si a 10-30 € no le cabrían (en bolsas de más de 170 años, cuando la economía ha crecido tanto que una empresa nueva necesitaría miles de millones de acciones, que no caben en las posiciones).

**El valor de referencia, solo para medir.** Para hablar de burbujas hace falta comparar el precio con algo. El programa calcula dos valores de cada empresa, con los dividendos y recompras que se esperan según las propias reglas del modelo:
uno descontado con los tipos de hoy y otro con el tipo neutral, los dos con una prima fija de 3,75 puntos. Ningún inversor los ve. Como la prima es fija, **un cambio en la prima exigida también aparece en esta medida**, y no es una burbuja.

## 6. Bancos

**El banco central** se reúne cada 31 sesiones y va despacio (un 25 % del camino) hacia lo que pide la regla de Taylor: `1 % + π + 0,5·(π − 2 %) + 0,5·y`, en pasos de 0,25 puntos y sin bajar de
0. Todos sus demás instrumentos (sesgo, rescatar la bolsa, ir contra las burbujas, comprar deuda o acciones) están apagados de fábrica: se encienden en los experimentos. El tipo largo tiende a la
media del oficial y el neutral (3 %) más 1,2 puntos.

**Un cambio de tipos con el que nadie contaba es noticia** (`central.noticias` 1): un tipo impuesto, un sesgo que empieza o acaba, un rescate de la bolsa. El tipo largo recoge ese mismo día la mitad del cambio, y el valor de las acciones varía un 5 %
por cada punto de sorpresa: el tipo largo se mueve medio punto y los beneficios se cobran, de media, a unos diez años. En EE. UU. se ha medido alrededor de un 4 % por punto (Bernanke y Kuttner, 2005). Lo que sigue la regla de Taylor es público y lento, y no se
cuenta como noticia. Tampoco «ir contra el viento».

**El banco comercial** es una de las empresas que cotizan (4 % de la bolsa al empezar). Paga por los depósitos el 80 % del tipo oficial menos 0,2 puntos, presta a la economía y a las
empresas, cobra las comisiones y sufre la morosidad, las quiebras y las ruinas. Si se queda sin capital, amplía, y si nadie compra lo rescata el Estado.

- **Crédito para comprar** (`banco.margen`). La regla tiene tres posiciones: nadie, **solo la estrategia apalancada (de fábrica)** o todos. Se presta hasta 2 veces el patrimonio (`banco.apalancamiento`, hasta 10), al
  tipo oficial más 2,5 puntos. Si el patrimonio baja del 30 % de la cartera, el banco vende hasta que vuelve al 45 %. En total no presta más del 3 % de la bolsa ni más de una vez su propio capital. Quien acaba debiendo
  más de lo que tiene se arruina, y el agujero lo paga el banco.
- **Con «todos»**, cada inversor lleva un rasgo heredable que dice con cuántas veces su patrimonio quiere jugar, entre 1 (nada prestado; de fábrica, la mitad empieza ahí: `banco.parteDeuda`) y el máximo del banco. Su estrategia decide como si ese dinero fuera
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

`parte = [0,85 + 3·(prima percibida − 3,5 %) + 0,2·entusiasmo] · [1 − 0,4·nervio·agitación]`

La prima percibida es el beneficio esperado entre el precio, más un 2 % de crecimiento, menos el tipo largo (o un 4,5 % fijo, según el gen de atención a los tipos). La agitación es la volatilidad reciente del índice
sobre un 1 % diario, menos 1. En las estrategias que ya fijan su parte en bolsa (60/40, apalancado, permabear, banco central, medias móviles) el 0,85 es 1. Tres detalles de la cuenta: la prima percibida se queda entre −5 y 12 %; la agitación, entre
−0,5 y 1,2, así que en épocas tranquilas el nervioso lleva algo más de bolsa; y el beneficio esperado entre el precio se corrige con las noticias de fuera sobre la prima, de modo que **quien pasa por esta capa nota que ahora se le pide más a la bolsa**
y no la ve barata solo porque haya caído por eso. Es lo único de «dentro» del programa que llega a una decisión, y afecta a cuánta bolsa se tiene, no a qué empresas.

**El efectivo sin invertir no es igual para todas**, y no solo por esta capa. A PER, valor intrínseco, dividendos y growth, si les faltan empresas que cumplan su regla, les queda dinero parado; calidad, momentum, multifactor y aprendiz
lo reparten entre las que hay. Stop-loss, FOMO, esperar la caída y medias móviles también esperan con dinero parado. En tres simulaciones, stop-loss tenía sin invertir entre el 75 y el 84 % de lo suyo; medias móviles, entre el 58 y el 74; FOMO, entre el
53 y el 58; valor intrínseco, entre el 38 y el 59; PER, entre el 23 y el 26; indexado, entre el 2 y el 3. **Al comparar estrategias, eso se mezcla con lo bien o mal que eligen.** Poner `exposicion.base` a 1 y `exposicion.v` a 0 no lo quita.

**Cuánto se dejan desviar.** La mayoría tiene una tolerancia común, el gen de la tabla del apartado 7. El 60/40 y el apalancado usan la de su propia regla, y la aportación periódica paga cada cuota entera, sin tolerancia. (Hasta la versión 4 la común mandaba
sobre todas, y esas tres hacían mucho menos de lo que dice su regla.)

## 8. De la decisión al precio

### 8.1 Las órdenes

Lo que quiere el inversor se compara con lo que tiene; si la diferencia pasa de su tolerancia, se convierte en un encargo. Cada sesión manda la parte que cabe: hasta la mitad del volumen medio diario, sin pasar del 5 % de las
acciones de una empresa y sin gastar lo que no tiene. El encargo vale 21 sesiones o hasta la siguiente revisión, que lo sustituye por otro, y **su precio límite no persigue al mercado**, salvo en stops y ventas para gastos. Sí se corrige con las noticias: acompaña a la cotización, que es
pública, y sobre eso, a la lectura de cada uno, según lo atento que esté. Los que no
miran nada lo renuevan.

**Una compra a medias sigue en pie.** Si en su siguiente revisión la estrategia no dice nada nuevo de esa empresa, lo que faltaba se vuelve a pedir. Importa sobre todo en stop-loss y FOMO, que revisan cada 1 a 10 sesiones. (Hasta la versión 4 lo perdían.)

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

Hay dos, uno que pesa las empresas por su tamaño y otro que las pesa por igual. Se compran y se venden al valor de cierre. Lo que entra o sale ese día se pide en la subasta del mismo día, con un límite un 2 % más allá de la cotización. Cobran un 0,10 % y un 0,25 % al año.

**Entrar y salir de un fondo es gratis para quien lo hace:** no paga comisión ni horquilla, y lo que cuestan las operaciones del fondo lo pagan entre todos sus partícipes. Favorece un poco a las siete estrategias que usan fondos (indexado, equiponderada,
aportación, 60/40, apalancado, permabear y banco central), sobre todo a las que entran y salen.

**Indexarse rinde un poco menos que el índice.** El fondo índice se queda **0,26 puntos al año** por debajo (± 0,02; ocho simulaciones de 40 años): 0,10 son su gasto, y el resto, lo que cuesta operar y el efectivo que guarda, que no se han medido por separado. (Hasta la
versión 4 el dinero que entraba se invertía un día tarde; con las mismas ocho semillas perdía 0,31.) Hay que tenerlo en cuenta en cualquier comparación con «indexarse».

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

- Los 17 hechos y sus rangos aceptables se escribieron **antes** de ajustar. Se ajustó contra los hechos 1 a 9, 14 y 15. Los demás (10 a 13, 16 y 17) son comprobación. En la versión 5 se
  añadió el 18, que un mes no predice el siguiente, con su rango también escrito antes de ajustar.
- **Nunca se ha mirado qué estrategia gana** mientras se ajustaba: el programa de calibrar no lo calcula. (Antes, al integrar las piezas, sí se vio en una simulación que dos estrategias, el imitador y las medias móviles, desaparecían; se comprobó que cumplían su regla y se
  dejaron como estaban.)
- Los mecanismos se desarrollaron con otras semillas (de la 1 a la 7, sobre todo). Ajuste de la versión 4, con las semillas 11 a 18, y comprobación con las 101 a 108. Ajuste de la versión 5, con las 31 a 36; las tablas de más
  abajo, con las semillas 401 a 408, que nadie había mirado. Los números se congelaron antes de verlas.

**Lo que se cambió por el camino, y hay que saber:**

1. **El hecho 5 tenía de partida un rango de ±0,10 y se amplió a [−0,10, 0,20]**, porque la bolsa de EE. UU. da entre 0,12 y 0,20 en cuatro ventanas de 40 años entre 1937 y 2006. Se hizo sabiendo ya que el prototipo daba
   autocorrelaciones altas. El modelo cumple también el ±0,10 de partida: en las ocho simulaciones finales está entre −0,026 y 0,037.
2. **El hecho 14 era de comprobación y pasó a calibración**, porque dos mecanismos (diferencias de opinión y cotización de hoy) se añadieron pensando en él.
3. Las rachas de noticias se añadieron porque ningún mecanismo de los inversores daba agrupación (hecho 6). La prima exigida se añadió, y las noticias generales se agrandaron de un 0,5 a un 0,65 % diario, porque el índice se movía poco (hecho 1). El tamaño de la
   prima se fijó por debajo de la estimación de Cochrane (2011); el de las rachas no tiene una fuente que lo mida.
4. Las quiebras y las recompras se ajustaron mirando sus propias frecuencias: que salgan parecidas a las reales no prueba nada.

**Mandos movidos en el ajuste de la versión 4:**

| Parámetro | Antes | Ahora | Por qué |
|---|---|---|---|
| `empresas.sorpresa` (sorpresa al publicar; antes era un número fijo) | 0,05 | 0,02 | Los días de resultados, 4 al año, daban el 25 % de la varianza de una acción. En EE. UU., los cuatro anuncios juntos explican entre un 5 y un 9 % de lo que se mueve en el año (Ball y Shivakumar, 2008). Ahora son alrededor del 16 %: menos, pero todavía demasiado |
| `empresas.ruido` (suerte en el negocio) | 0,012 | 0,006 | Lo mismo |
| `empresas.noticiaPropia` | 0,010 | 0,008 | Las acciones tenían demasiado movimiento propio frente al común. Con los tres cambios la volatilidad de una acción pasa del 33 al 31 % (30 % en Campbell y otros, 2001) y la correlación entre acciones sube de 0,13 a 0,18 (hecho 8) sin añadir noticias generales |
| `banco.sueldo` | 4 % | 5 % | Lo que los inversores sacan de la bolsa baja del 4 al 3 % de `L` al año, y el PER mediano sube de 11,4 a 13,5 (hecho 9). El 4 % era un valor de partida, sin fuente |
| `atencion.fuerza` | 1 | 2 | Con sorpresas más pequeñas se negociaba poco los días de movimiento (hecho 14: de 0,13 a 0,18). No tiene fuente: es un número ajustado |

Se probaron y se descartaron, porque no mejoraban nada: `ejecucion.colaPrisa` 2 y `atencion.discrepar` 0,4. En total, 9 combinaciones de 8 simulaciones.

**La versión 5** corrige cuatro errores (compras a medias que se perdían, fondos que invertían un día tarde, tolerancias propias que no mandaban y carteras con un hueco sin invertir), hace que las órdenes ya puestas acompañen a la cotización cuando llega una noticia, y que un
cambio de tipos por sorpresa sea noticia. Con eso se movieron dos mandos:

| Parámetro | Antes | Ahora | Por qué |
|---|---|---|---|
| `economia.prima` | 0,021 | 0,016 | Las órdenes puestas con el precio viejo absorbían una cuarta parte de cada noticia general el primer día. Al dejar de hacerlo, el índice se movía de más, y las noticias de fuera pueden ser más pequeñas |
| `exposicion.moda` | 0,35 | 0,2 | La moda sigue lo que se ha ganado en el último trimestre y encadenaba unos meses con otros (hecho 18). Su fuerza no tenía fuente |

Se probaron cinco combinaciones de 6 simulaciones de 30 años. La elegida cumplía 17 de los 18 hechos; la versión 4, con las mismas semillas, 16.

**Versión 4 y versión 5, con las mismas ocho semillas (401 a 408):** las dos cumplen los 18 hechos en la mediana. Lo que cambia:

| | Versión 4 | Versión 5 | |
|---|---|---|---|
| Lo que el índice recoge de una noticia general el primer día | 75 % | 98 % | mejor |
| Cuánto se parece una semana a la anterior | 0,20 | 0,12 | mejor |
| Cuánto se parece un mes al anterior | 0,14 (4 de 8 cumplen) | 0,09 (6 de 8) | mejor. Con estas ocho la diferencia (−0,03 ± 0,02) no descarta el azar; con las 101 a 108, que se miraron después, pasa de 0,23 a 0,12 (−0,09 ± 0,03) |
| Correlación entre acciones | 0,17 | 0,19 | mejor |
| Lo que pierde el fondo índice frente al índice, al año | 0,31 puntos | 0,26 puntos | mejor |
| Volatilidad diaria del índice, al año | 13,6 % | 16,1 % | las dos, dentro de lo real |
| Al mes, menos extremos que al día | 7 de 8 cumplen | 6 de 8 | peor |
| Las bajadas, más bruscas que las subidas | 7 de 8 | 6 de 8 | peor |
| Rentabilidad real | 5,0 % | 4,7 % | peor: más lejos de la real |
| Crashes por siglo (media) | 17 | 20 | parece que más: +2,7 ± 1,4 con las dieciséis semillas (EE. UU. desde 1926: 20) |

## 12. ¿Se parece a una bolsa?

Ocho simulaciones (semillas 401 a 408) de 40 años cada una, después de 5 de rodaje. «Cumplen» cuenta las simulaciones que cumplen el hecho por separado; el criterio fijado de antemano se aplica a la mediana. Los mismos datos
están en `datos/realismo.json`.

| Hecho | Qué se mide | Aceptable | Bolsa real | Mediana | Mínimo y máximo | Cumplen | ¿Se cumple? |
|---|---|---|---|---|---|---|---|
| 1. Volatilidad del índice | desviación típica anual | 12,0 a 22,0 % | 11,6 a 18,2 % | 16,1 % | 14,8 % a 17,1 % | 8 de 8 | sí |
| 2. Volatilidad de una acción | desviación típica anual, mediana de las empresas | 22,0 a 45,0 % | 23,0 a 30,0 % | 32,2 % | 31,5 % a 34,6 % | 8 de 8 | sí |
| 3. Días extremos del índice | curtosis en exceso (0 = campana de Gauss) | 4,00 a 30,0 | 5,10 a 40,0 | 8,04 | 4,26 a 14,9 | 8 de 8 | sí |
| 4. Exponente de cola | Hill, 2,5 % de días más movidos (menor = más extremos) | 2,20 a 4,50 | 2,80 a 3,80 | 3,29 | 3,21 a 3,66 | 8 de 8 | sí |
| 5. Lo de ayer no predice lo de hoy | autocorrelación de la rentabilidad diaria, 1 día | −0,100 a 0,200 | −0,043 a 0,200 | −0,007 | −0,026 a 0,037 | 8 de 8 | sí |
| 6. Los días movidos vienen juntos | autocorrelación del tamaño del movimiento diario, a 1 día | 0,150 a 0,500 | 0,190 a 0,350 | 0,176 | 0,157 a 0,213 | 6 de 8 | sí |
|  | a 20 días | desde 0,080 | 0,120 a 0,250 | 0,110 | 0,040 a 0,124 |  |  |
|  | a 60 días | desde 0,030 | 0,045 a 0,190 | 0,058 | 0,033 a 0,071 |  |  |
| 7. Las bajadas traen más nervios que las subidas | correlación entre lo que hace hoy el índice y el tamaño de sus movimientos en los 5 días siguientes | −0,250 a −0,020 | −0,110 a −0,081 | −0,044 | −0,054 a −0,021 | 8 de 8 | sí |
| 8. Las acciones se mueven juntas | correlación semanal media entre pares de empresas | 0,150 a 0,500 | 0,150 a 0,430 | 0,190 | 0,159 a 0,220 | 8 de 8 | sí |
|  | de más en las caídas | desde 0,000 | 0,240 | 0,066 | 0,038 a 0,108 |  |  |
| 9. PER del mercado | mediana | 12,0 a 22,0 | 12,4 a 21,4 | 14,1 | 12,2 a 15,4 | 8 de 8 | sí |
|  | p90 / p10 | desde 1,50 | 2,10 a 3,30 | 1,87 | 1,50 a 2,00 |  |  |
| 10. Rentabilidad real de la bolsa *(comprobación)* | anual compuesta, con dividendos y sin inflación | 4,0 a 9,0 % | 5,5 a 8,1 % | 4,7 % | 3,9 % a 5,6 % | 7 de 8 | sí |
| 11. Lo que la bolsa da de más sobre las letras *(comprobación)* | anual compuesta | 2,0 a 7,0 % | 4,8 a 8,0 % | 3,9 % | 3,2 % a 4,5 % | 8 de 8 | sí |
| 12. Caídas de más del 20 % *(comprobación)* | por siglo (media) | 8,33 a 33,3 | 17,0 a 38,0 | 31,6 | 22,5 a 40,0 | 4 de 8 | sí |
|  | profundidad media | −50,0 a −25,0 % | −35,0 a −29,0 % | −32,8 % | −35,3 % a −29,0 % |  |  |
| 13. Caídas de más del 50 % *(comprobación)* | por siglo, desde el máximo histórico (media) | 0,00 a 5,00 | 2,30 a 5,00 | 2,50 | 0,00 a 5,00 | 8 de 8 | sí |
| 14. Se negocia más cuando el precio se mueve | correlación entre el volumen y el tamaño del movimiento, mediana de las empresas | 0,150 a 1,000 | 0,280 a 0,630 | 0,171 | 0,136 a 0,227 | 6 de 8 | sí |
| 15. Rotación | negociado al año entre capitalización | 0,30 a 3,00 | 0,51 a 4,10 | 0,61 | 0,54 a 0,68 | 8 de 8 | sí |
| 16. Al mes, menos extremos que al día *(comprobación)* | curtosis mensual menos diaria | hasta 0,00 | −31,0 a −3,60 | −3,23 | −11,3 a 5,34 | 6 de 8 | sí |
| 17. Las bajadas son más bruscas que las subidas *(comprobación)* | asimetría de la rentabilidad diaria del índice | hasta 0,00 | −1,60 a −0,14 | −0,27 | −0,46 a 0,50 | 6 de 8 | sí |
| 18. Un mes no predice el siguiente *(añadido en la versión 5)* | autocorrelación de la rentabilidad de 21 sesiones | −0,100 a 0,150 | −0,039 a 0,094 | 0,093 | 0,022 a 0,235 | 6 de 8 | sí |

**Cuánto vale cumplirlos.** Un paseo al azar sin nada dentro cumple a menudo los hechos 1, 5, 12, 13, 16 y 17: cumplirlos dice poco. Los que distinguen una bolsa del ruido son 3, 4, 6, 7, 8 y 14. Y la propia bolsa de EE. UU. incumple alguno
en varias ventanas de 40 años.

Además: 

- las cuentas cuadran al céntimo todos los años en todas las simulaciones comprobadas;
- el creador de mercado no ha necesitado que el banco lo rescate en ninguna de las ocho.

Y, medido solo con la versión 4:

- la población se queda entre 0,97 y 1,04 veces la de referencia en los años 20 a 55 (3 simulaciones), y entre 0,92 y 1,01 en los años 70 a 100 (otras 3, dos de ellas con un parámetro todavía sin ajustar del todo);
- quiebra entre un 0,4 y un 0,75 % de las empresas al año (4 simulaciones), algo menos del 1 % que se buscaba.

## 13. Qué debe cada hecho a cada regla

Las mismas ocho semillas, apagando una cosa cada vez, sin volver a ajustar lo demás. En cada casilla, la mediana y cuántas simulaciones cumplen; en negrita, las medianas que se salen del rango.

**Lo que viene de fuera, y las dos reglas discutibles del creador de mercado**

| Hecho | **Todo puesto** | Sin prima ni rachas | Sin prima | Sin rachas | Sin sorpresas al publicar | El creador no lee noticias | Sin inferencia entre acciones | Sin las dos, ni cotización de hoy |
|---|---|---|---|---|---|---|---|---|
| 1. Volatilidad del índice | 16,1 % · 8 | 12,6 % · 8 | 12,3 % · 6 | 15,8 % · 8 | 16,1 % · 8 | **11,8 %** · 4 | 15,6 % · 8 | **11,0 %** · 2 |
| 2. Volatilidad de una acción | 32,2 % · 8 | 29,5 % · 8 | 29,4 % · 8 | 32,1 % · 8 | 31,9 % · 8 | 25,5 % · 8 | 31,7 % · 8 | 26,7 % · 8 |
| 3. Días extremos del índice | 8,04 · 8 | 4,36 · 5 | 9,60 · 8 | **2,65** · 1 | 7,71 · 8 | 7,87 · 8 | 8,58 · 8 | 9,43 · 8 |
| 4. Exponente de cola | 3,29 · 8 | 4,19 · 7 | 3,57 · 8 | 4,30 · 7 | 3,38 · 8 | 3,42 · 8 | 3,27 · 8 | 3,33 · 8 |
| 5. Lo de ayer no predice lo de hoy | −0,007 · 8 | −0,002 · 8 | −0,001 · 8 | −0,011 · 8 | −0,006 · 8 | 0,082 · 8 | 0,012 · 8 | 0,089 · 8 |
| 6. Los días movidos vienen juntos | 0,176 / 0,110 / 0,058 · 6 | **0,056 / 0,008 / 0,004** · 0 | 0,158 / 0,080 / 0,037 · 4 | **0,050 / 0,007 / 0,003** · 0 | 0,171 / 0,114 / 0,059 · 6 | 0,204 / 0,094 / 0,045 · 5 | 0,174 / 0,123 / 0,051 · 7 | 0,234 / 0,125 / 0,074 · 8 |
| 7. Las bajadas traen más nervios que las subidas | −0,044 · 8 | **−0,009** · 0 | **−0,013** · 3 | **−0,004** · 0 | −0,044 · 7 | −0,049 · 8 | −0,045 · 7 | −0,080 · 8 |
| 8. Las acciones se mueven juntas | 0,190 / 0,066 · 8 | **0,125 / 0,012** · 0 | **0,122 / 0,040** · 0 | 0,183 / 0,005 · 5 | 0,187 / 0,071 · 8 | **0,146 / 0,063** · 4 | 0,180 / 0,057 · 7 | **0,117 / 0,051** · 1 |
| 9. PER del mercado | 14,1 / 1,87 · 8 | 14,5 / 1,63 · 7 | 14,8 / 1,68 · 8 | 14,2 / 1,72 · 8 | 14,0 / 1,78 · 8 | 14,5 / 1,86 · 7 | 14,2 / 1,79 · 8 | 14,4 / 1,83 · 8 |
| 10. Rentabilidad real de la bolsa | 4,7 % · 7 | 4,6 % · 8 | 4,8 % · 8 | 4,7 % · 7 | 4,8 % · 8 | 4,9 % · 8 | 4,8 % · 8 | 5,0 % · 7 |
| 11. Lo que la bolsa da de más sobre las letras | 3,9 % · 8 | 3,6 % · 8 | 3,8 % · 8 | 3,7 % · 8 | 4,1 % · 8 | 4,1 % · 8 | 3,9 % · 8 | 4,2 % · 8 |
| 12. Caídas de más del 20 % | 31,6 / −32,8 % · 4 | 18,1 / −29,9 % · 8 | 20,3 / −29,1 % · 8 | **34,7 / −28,5 %** · 4 | 31,9 / −32,1 % · 3 | 23,8 / −29,9 % · 8 | 32,5 / −31,3 % · 3 | 24,4 / −31,3 % · 7 |
| 13. Caídas de más del 50 % | 2,50 · 8 | 0,63 · 8 | 1,56 · 8 | 1,25 · 8 | 2,19 · 8 | 1,56 · 8 | 3,13 · 7 | 1,56 · 8 |
| 14. Se negocia más cuando el precio se mueve | 0,171 · 6 | 0,193 · 7 | 0,190 · 7 | 0,173 · 6 | 0,164 · 5 | **0,123** · 3 | 0,177 · 6 | **0,144** · 4 |
| 15. Rotación | 0,61 · 8 | 0,61 · 8 | 0,60 · 8 | 0,60 · 8 | 0,60 · 8 | 0,75 · 8 | 0,60 · 8 | 0,76 · 8 |
| 16. Al mes, menos extremos que al día | −3,23 · 6 | −1,78 · 6 | −4,69 · 8 | −1,82 · 6 | −3,41 · 6 | −2,48 · 7 | −3,09 · 7 | −4,73 · 6 |
| 17. Las bajadas son más bruscas que las subidas | −0,27 · 6 | −0,14 · 7 | −0,11 · 5 | −0,02 · 4 | −0,26 · 6 | −0,38 · 8 | −0,17 · 6 | −0,78 · 8 |
| 18. Un mes no predice el siguiente | 0,093 · 6 | 0,044 · 8 | 0,110 · 5 | 0,042 · 8 | 0,109 · 7 | 0,119 · 6 | 0,105 · 5 | 0,144 · 5 |

**Lo que hacen los inversores**

| Hecho | **Todo puesto** | Sin diferencias de opinión | Sin memoria de las noticias | Sin ver la cotización de hoy | Nadie reacciona a las noticias | Sin moda | Sin nervio | Sin mirar la prima ni los tipos | Sin crédito | Umbral de reproducción 3 |
|---|---|---|---|---|---|---|---|---|---|---|
| 1. Volatilidad del índice | 16,1 % · 8 | 16,3 % · 8 | 15,6 % · 8 | **11,6 %** · 1 | 16,3 % · 8 | 15,8 % · 8 | 15,5 % · 8 | 16,3 % · 8 | 15,6 % · 8 | 15,7 % · 8 |
| 2. Volatilidad de una acción | 32,2 % · 8 | 31,9 % · 8 | 30,0 % · 8 | 26,2 % · 8 | 30,7 % · 8 | 32,0 % · 8 | 32,1 % · 8 | 32,7 % · 8 | 31,8 % · 8 | 31,6 % · 8 |
| 3. Días extremos del índice | 8,04 · 8 | 7,46 · 7 | 7,43 · 7 | 7,13 · 7 | 7,57 · 7 | 7,62 · 8 | 7,28 · 7 | 6,97 · 7 | 7,19 · 8 | 7,26 · 7 |
| 4. Exponente de cola | 3,29 · 8 | 3,36 · 8 | 3,48 · 8 | 3,57 · 8 | 3,43 · 8 | 3,39 · 8 | 3,34 · 8 | 3,45 · 8 | 3,42 · 8 | 3,45 · 8 |
| 5. Lo de ayer no predice lo de hoy | −0,007 · 8 | 0,006 · 8 | −0,009 · 8 | 0,071 · 8 | −0,008 · 8 | −0,001 · 8 | −0,002 · 8 | 0,006 · 8 | −0,026 · 8 | −0,009 · 8 |
| 6. Los días movidos vienen juntos | 0,176 / 0,110 / 0,058 · 6 | 0,184 / 0,111 / 0,047 · 6 | 0,176 / 0,104 / 0,063 · 6 | **0,207 / 0,069 / 0,034** · 2 | 0,181 / 0,110 / 0,059 · 6 | 0,167 / 0,116 / 0,052 · 6 | 0,168 / 0,105 / 0,051 · 6 | 0,176 / 0,105 / 0,061 · 7 | 0,172 / 0,113 / 0,047 · 6 | 0,173 / 0,109 / 0,058 · 7 |
| 7. Las bajadas traen más nervios que las subidas | −0,044 · 8 | −0,042 · 7 | −0,044 · 8 | −0,053 · 8 | −0,041 · 8 | −0,039 · 7 | −0,032 · 5 | −0,051 · 7 | −0,037 · 7 | −0,038 · 7 |
| 8. Las acciones se mueven juntas | 0,190 / 0,066 · 8 | 0,188 / 0,061 · 8 | 0,201 / 0,091 · 8 | **0,146 / 0,053** · 4 | 0,214 / 0,081 · 8 | 0,180 / 0,063 · 8 | 0,181 / 0,026 · 7 | 0,207 / 0,091 · 8 | 0,171 / 0,061 · 8 | 0,176 / 0,060 · 7 |
| 9. PER del mercado | 14,1 / 1,87 · 8 | 14,2 / 1,80 · 7 | 14,4 / 1,76 · 7 | 14,5 / 1,90 · 8 | 14,4 / 1,83 · 8 | 14,6 / 1,79 · 7 | 14,4 / 1,88 · 8 | 13,8 / 1,89 · 8 | 14,1 / 1,72 · 8 | 16,1 / 1,77 · 7 |
| 10. Rentabilidad real de la bolsa | 4,7 % · 7 | 4,6 % · 8 | 5,1 % · 8 | 4,8 % · 8 | 5,0 % · 8 | 4,9 % · 8 | 4,8 % · 8 | 5,0 % · 8 | 4,9 % · 8 | 4,9 % · 7 |
| 11. Lo que la bolsa da de más sobre las letras | 3,9 % · 8 | 3,9 % · 8 | 4,3 % · 8 | 3,9 % · 8 | 4,3 % · 8 | 4,2 % · 8 | 3,9 % · 8 | 4,1 % · 8 | 4,1 % · 8 | 4,1 % · 8 |
| 12. Caídas de más del 20 % | 31,6 / −32,8 % · 4 | **36,6 / −30,7 %** · 3 | 30,6 / −32,5 % · 6 | 22,8 / −31,8 % · 8 | **40,3 / −32,6 %** · 1 | 32,8 / −29,9 % · 4 | **34,1 / −28,5 %** · 4 | **34,7 / −34,0 %** · 3 | 29,4 / −30,2 % · 5 | 29,7 / −32,0 % · 4 |
| 13. Caídas de más del 50 % | 2,50 · 8 | 2,50 · 8 | 2,50 · 8 | 1,56 · 8 | 2,81 · 8 | 1,88 · 8 | 1,56 · 8 | 4,06 · 8 | 1,25 · 8 | 2,19 · 8 |
| 14. Se negocia más cuando el precio se mueve | 0,171 · 6 | **0,134** · 2 | **0,146** · 3 | **0,121** · 3 | **−0,065** · 0 | 0,189 · 7 | 0,176 · 6 | 0,169 · 5 | 0,169 · 6 | **0,143** · 4 |
| 15. Rotación | 0,61 · 8 | 0,56 · 8 | 0,44 · 8 | 0,67 · 8 | 0,31 · 4 | 0,59 · 8 | 0,62 · 8 | 0,57 · 8 | 0,65 · 8 | 0,60 · 8 |
| 16. Al mes, menos extremos que al día | −3,23 · 6 | −1,04 · 6 | −1,90 · 6 | −1,81 · 7 | −1,86 · 6 | −2,65 · 6 | −4,86 · 7 | −0,68 · 4 | −3,96 · 7 | −2,68 · 6 |
| 17. Las bajadas son más bruscas que las subidas | −0,27 · 6 | −0,13 · 5 | −0,24 · 7 | −0,39 · 7 | −0,07 · 5 | −0,16 · 6 | −0,06 · 5 | −0,20 · 6 | −0,13 · 5 | −0,17 · 6 |
| 18. Un mes no predice el siguiente | 0,093 · 6 | 0,099 · 7 | **0,156** · 4 | 0,144 · 4 | 0,137 · 5 | 0,052 · 7 | 0,038 · 8 | **0,193** · 1 | 0,068 · 7 | 0,104 · 7 |

Con dos o más números en una casilla, son los del apartado 12, en el mismo orden. Con ocho simulaciones, una diferencia pequeña entre dos columnas puede ser azar.

**Qué dice la tabla:**

- **La volatilidad del índice (1) viene en buena parte de fuera.** Sin la prima baja del 16,1 al 12,3 %, justo por encima del mínimo. Que las acciones se muevan juntas (8) baja de 0,19 a 0,12 y se sale.
- **La agrupación (6) es entera de las rachas:** sin ellas queda en 0,05, 0,01 y 0,00. Los días extremos (3) también se salen sin ellas. **Que las bajadas traigan más nervios (7)** necesita las rachas y la prima; el nervio de los inversores pone una parte pequeña (de −0,032 a −0,044).
- **Las caídas de más del 50 % (13) necesitan las noticias de fuera:** 2,5 por siglo con todo, 1,6 sin la prima, 1,3 sin las rachas y 0,6 sin las dos. Las de más del 20 % (12) bajan de 32 a 18.
- **La inercia de un mes a otro (18) sale de la moda y del nervio:** sin moda baja de 0,09 a 0,05, y sin nervio, a 0,04. La frena quien compara la bolsa con los tipos: si nadie mira la prima ni los tipos, sube a 0,19. También parece frenarla que se recuerden las noticias (0,16 sin memoria).
- **Que lo de ayer no prediga lo de hoy (5)** se cumple siempre, pero es la media de dos épocas (en los primeros veinte años, 0,07; en los siguientes, −0,06, y no sabemos por qué), y depende de que alguien ponga la noticia en la cotización el mismo día: si el creador no lo hace, sube a 0,08.
- **Que quien pone una orden vea la cotización de hoy** importa más que en la versión 4: sin eso, las órdenes ya puestas tampoco la siguen, el índice se mueve poco (11,6 %) y se caen los hechos 1, 6, 8 y 14.
- **Que se negocie más los días movidos (14) nace de cómo se reacciona a las noticias.** Si nadie se fija en ellas la relación se vuelve negativa (−0,07), y se cae del rango quitando solo las opiniones distintas, la memoria, la cotización de hoy o las noticias del creador. Es
  un hecho frágil: hacen falta todas las piezas.
- **La rotación (15)** baja a la mitad si nadie reacciona a las noticias.
- **El hecho 12 está al borde:** cinco de las dieciséis variantes se pasan del máximo, y con cuatro de ocho simulaciones cumpliendo en la de fábrica no se puede decir que ninguna de esas piezas lo arregle o lo estropee.
- **El crédito y la inferencia entre acciones apenas cambian estos números.** Eso no dice que no importen en un crash concreto: hay que medirlo aparte.
- **Con el umbral de reproducción en 3** el PER sube a 16,1 y el hecho 14 se sale (0,14).

## 14. Lo que no se cumple y otras limitaciones

**Con este criterio, los 18 hechos se cumplen en la mediana de las ocho simulaciones de comprobación. Con otras veinte, más largas, falla uno:** las caídas del 20 % (punto 4). Eso no significa que el modelo sea una bolsa. **El que se añadió en la versión 5 se cumple a medias: el índice tiene algo de inercia de semanas y meses.** Medida mes a mes, la bolsa simulada se mueve más que día a día,
porque algunas subidas y bajadas se encadenan. A la real también le pasa, pero menos:

| Volatilidad anual del índice, según el plazo con que se mida | Simulador: mediana (mínimo a máximo de 8) | EE. UU.: mediana (mínimo a máximo de 7 ventanas de 40 años, 1927-2026) |
|---|---|---|
| De un día a otro | 16,1 % (14,9 a 17,2) | 14,7 % (11,6 a 18,2) |
| De un mes a otro | 18,9 % (15,8 a 22,1) | 16,1 % (14,2 a 20,2) |
| De un trimestre a otro | 20,1 % (14,9 a 24,4) | 16,0 % (14,5 a 21,5) |
| De un año a otro | 17,5 % (13,2 a 23,2) | 16,3 % (15,2 a 22,8) |
| **Cuánto se parece un mes al anterior** (autocorrelación) | **0,09 (0,01 a 0,24)** | **0,01 (−0,04 a 0,09)** |

**De dónde sale.** En la versión 4 era mayor (0,23 con sus semillas, 0,14 con estas) y tenía dos causas. Las órdenes ya puestas se quedaban en el precio de antes de la noticia y la retrasaban: está corregido. Y la moda y el nervio, que hacen comprar tras las subidas y vender en las
sacudidas: siguen ahí, con la moda más floja, y son lo que queda. **A qué afecta:**

- **A las caídas.** Una bajada que se encadena durante semanas llega antes al 20 %. Parte de los crashes puede salir de ahí, y no por las mismas razones que en una bolsa real. No se ha medido cuánto.
- **A quien entra y sale del mercado.** La inercia ayuda a quien sigue la tendencia del índice (medias móviles, FOMO, «permabear o pánico») y perjudica a quien compra lo que cae (esperar la caída, contraria). Lo que se vio de unas y otras con la versión 4 hay que volver a mirarlo.
- **A cualquier cuenta de riesgo a unos meses.** La volatilidad diaria se queda corta: a un trimestre, la bolsa simulada se mueve una cuarta parte más de lo que esa cifra hace pensar; la real, una décima parte más. A un año, las dos se parecen.

Las mismas cuentas, simulación a simulación, están en `datos/inercia.json`.

Lo demás que se sabe:

1. **Que los días movidos vengan juntos viene puesto desde fuera** (hechos 6 y 7). El modelo no lo explica.
2. **El hecho 14 se cumple por los pelos, y casi solo por los días de resultados.** La relación entre volumen y movimiento es de 0,17, cuando en la bolsa real es de 0,48. En una simulación de 20 años con la versión 4, juntando todas
   las empresas, es de 0,15 con todos los días y de 0,08 sin los de resultados. En un día cualquiera, que el precio se mueva mucho apenas hace que se negocie más.
3. **Los días de resultados pesan demasiado:** alrededor del 16 % de la varianza de una acción (medido con la versión 4), frente al 5-9 % de Ball y Shivakumar.
4. **Hay demasiadas caídas grandes.** En veinte simulaciones nuevas de 50 años (semillas 501 a 520, versión 5, experimento 1) las de más del 20 % son 34,3 por siglo (32,1 a 36,6), y el máximo aceptable es 33,3: el hecho 12 no se cumple. Los otros 16 de la lista de partida y el 18, sí. Solo 5 de las
   veinte cumplen a la vez los 17 de partida. En las ocho del apartado 12, también de la versión 5, cuatro fallan en el hecho 12, dos en el 6, el 14, el 16, el 17 y el 18, y una en el 10. Ahí las caídas del 20 % se quedaban en 32
   por siglo, y con las semillas de ajuste ya pasaban del máximo (36).
5. **Las acciones se mueven juntas lo justo** (0,19; en EE. UU., de 0,15 a 0,43 según la época), y la diferencia entre épocas de caída y épocas tranquilas (0,07) es mucho menor que la real (0,24).
6. **La bolsa está barata y cambia poco de precio:** PER mediano de 14, cerca del mínimo, y una distancia entre lo caro y lo barato de 1,9 veces, cuando la real es de 2,1 a 3,3. El nivel, además, depende del parámetro del sueldo (apartado 4).
7. **El efectivo de los inversores baja despacio** durante toda la simulación: de unas 0,2-0,3 veces `L` en los años 10 a 20 a unas 0,1 en los años 70 a 100. No hay un estado de equilibrio del todo quieto.
8. **La prima exigida total sale negativa** alrededor de uno de cada ocho días, si lo normal es 3,5 puntos (calculado con lo que oscila; en la versión 4, medido, más de uno de cada cinco). Es difícil de defender.
9. **Las empresas baratas rinden demasiado.** La cuarta parte más barata (más beneficio esperado para lo que cuesta) rinde 5,3 puntos más que el índice al año siguiente, y la más cara, 6,6 menos: casi 12 puntos entre unas y otras. En EE. UU., de 1952 a 2025, la quinta
   parte más barata rindió 3,6 puntos más que el mercado (± 2,2) y la más cara 1,2 menos (± 1,7): 5 puntos (Kenneth French, carteras por beneficio entre precio). Y la real va por épocas: desde 2007 han ido mejor las caras. Aun con ese premio, la estrategia del PER no gana al índice:
   sus acciones sí lo hacen, por 1,7 puntos, pero tiene más de una cuarta parte del dinero esperando y paga por operar. Son cifras de la versión 4; en la 5 sigue
   casi igual (de 11 puntos a 10, medido de otra manera y con las mismas semillas las dos). La causa: un precio que se aparta de lo que gana la empresa solo vuelve un 3 % al año, nadie puede vender en corto para acercarlo y las caras no acaban creciendo más que las baratas.
10. **Con los tipos, la bolsa se pasa de frenada, y el dinero barato la abarata.** Si el tipo baja 1 punto por sorpresa y se queda ahí, el índice sube un 5,7 % el primer día (5,3 a 6,0), un 8,6 % en un mes (5,6 a 11,7) y un 6,8 % en un año (5,8 a 7,9). Son 55 bajadas
   en diez bolsas, con la versión 5 (experimento 8). En EE. UU., una bajada por sorpresa de un cuarto de punto se asocia a una subida de alrededor del 1 % el mismo día (Bernanke y Kuttner, 2005), un 4 % por punto. El primer día está puesto por la regla del apartado 6: que salga no es un logro. Aparte, si ningún
   inversor mira los tipos, tenerlos más bajos deja la bolsa un 2,9 % más barata a la larga (1,1 a 5,2; versión 5), cuando debería dejarla igual. Es porque los depósitos pagan menos y los inversores acaban con menos dinero; con los depósitos pagando siempre lo mismo, no pasa (esto último, comprobado con la versión 4). En el mundo real alguien gana
   lo que ellos pierden (quien debe), y aquí esos están fuera. Lo que diga este modelo sobre dinero barato y burbujas hay que leerlo con eso delante.
11. **Hay más crashes al principio.** Con las mismas reglas hay unos 30 por siglo en los primeros diez años medidos y unos 18 después, ya sin bajar más (veinte simulaciones de 50 años, versión 5). La frecuencia depende de cuántos años se miren. Con la versión 4 seguían bajando.
12. **Con mucho crédito, la bolsa hace burbujas irreales.** De fábrica no pasa. Si se suben los topes del crédito y el máximo a 5 o 10 veces, los precios pueden multiplicarse por cientos (en 9 de 16 y en 16 de 16 simulaciones): el banco presta según el precio y nadie puede apostar en contra. Además, durante el
   rodaje nadie desaparece, así que con los topes subidos desde el primer día los de la estrategia Apalancado se arruinan en bloque al acabarlo y a menudo hay que rescatar al banco. Hay que subirlos después (experimento 14, versión 5).
13. **No hay ventas en corto, ni bonos, ni mercado durante la sesión.** Son 40 empresas y un millar de inversores que representan a grupos: cada uno pesa mucho más que en una bolsa de verdad.
14. **La partición en dos impide la desigualdad:** nadie llega a ser mucho más rico que la media. El modelo no dice nada sobre desigualdad de riqueza.
15. **El patrón es la bolsa de EE. UU.**, que es de donde hay datos largos. Otras bolsas pueden ser distintas.
16. **Dos de los números ajustados no tienen fuente**: el sueldo y la fuerza de la atención. Valen lo que valen porque con ellos salen los hechos 9 y 14.

**Para comparar estrategias**, además: la capa que decide cuánto tener en bolsa, las diferencias de opinión y la memoria de las noticias solo actúan en las estrategias que miran algo, y les cuestan más comisiones. Una comparación seria se repite con
`exposicion.base` = 1 y `exposicion.v` = 0, y con `atencion.dispersion` y `atencion.memoria` a cero. Aun así queda la diferencia de efectivo que viene de cómo está escrita cada estrategia (apartado 7).

## 15. Cómo repetirlo

Con Node (probado con la versión 26), desde la raíz del repositorio:

```
node --test                                                                                          # las pruebas, con las huellas del modelo congelado
node laboratorio/calibrar.mjs --nombre final --puntos 0 --semillas 401-408 --anios 40 --informe datos/realismo.json      # la tabla del apartado 12
node laboratorio/calibrar.mjs --nombre sin-rachas --puntos 0 --semillas 401-408 --anios 40 --base '{"economia.rachas":0}'  # una columna del 13
```

Con la misma versión, la misma semilla y los mismos parámetros, el resultado tiene que ser idéntico bit a bit (el motor lleva sus propias exponenciales y logaritmos y todo su azar sale de la semilla). Se ha comprobado entre Node y Chrome en un mismo ordenador. `tests/motor/huellas.test.js`
falla si alguien cambia el comportamiento o un valor de fábrica sin subir la versión.

## 16. Fuentes

Comprobadas para este proyecto (el trabajo, su resumen o los datos): Ball y Shivakumar (2008), *How Much New Information Is There in Earnings?* (resumen) · Bernanke y Kuttner (2005), *What Explains the Stock Market's Reaction to Federal Reserve Policy?* (resumen) · Bloom (2009), *The Impact of Uncertainty Shocks* · Campbell (1991), *A Variance Decomposition
for Stock Returns* · Campbell, Lettau, Malkiel y Xu (2001), *Have Individual Stocks Become More Volatile?* · Cochrane (2011), *Discount Rates* · Gabaix y Koijen (2021), *In Search of the Origins of Financial Fluctuations* (resumen) · Harris y Raviv
(1993) y Kandel y Pearson (1995), sobre diferencias de opinión (resúmenes) · Kenneth R. French, *Data Library* (factores diarios y carteras por beneficio entre precio) · Schwert (1989), *Why Does Stock Market Volatility Change Over Time?* Los datos de la bolsa real y sus fuentes, una a una, están en `datos/referencia-real.json`.

Citadas de memoria, sin contrastar: Baker y Wurgler (2002), Brunnermeier y Pedersen (2009), Campbell y Shiller (1988), Lintner (1956), Miller (1977), Rudebusch y Svensson (1999), y las que inspiran cada estrategia.

## 17. Opciones y futuros (apagados de fábrica)

Se encienden con `derivados.activo`, al empezar una simulación. Apagados no existe nada de esto y los números de los apartados anteriores son los que valen. Encendidos, el mercado abre al acabar los 5 años de rodaje.

### 17.1 Las reglas

- **Contratos:** futuro del índice a tres meses; opciones de compra y de venta del índice, a uno, dos y tres meses y seis precios pactados (del 80 al 110 %); opciones y futuros de las cuatro empresas mayores. Se pagan por diferencias, en dinero, y solo al vencer.
- **Al otro lado de todos está la mesa**, un solo creador de derivados con capital finito. La volatilidad que cobra parte de lo que la bolsa se ha movido (cada día y cada mes), sube cuando los clientes le compran opciones y baja cuando se las venden. La sonrisa (cobrar
  más por lo que está lejos) tiene un mínimo puesto a mano, `derivados.colas`, y lo demás sale de lo que piden los clientes.
- **La mesa se cubre comprando y vendiendo acciones en la misma subasta que todos.** Es la única vía por la que un derivado mueve la bolsa. Sus órdenes llevan un precio límite entre un 0,4 y un 3 % peor que la cotización.
- **Tiene topes**: el neto de los clientes en futuros, y aparte en opciones, no pasa del 1 % de la bolsa; lo que tendría que comprar o vender si la bolsa se mueve un 1 %, del 5 % del volumen de un día. Lo que se pide de más se recorta a todos por igual.
- **Garantías:** quien puede perder más de lo que ha pagado tiene dinero bloqueado y liquida cada noche. Si no puede pagar, responden por este orden él, el fondo de la cámara y la mesa. El banco, nunca.
- **Nueve estrategias nuevas**, unas 15 de cada 100 personas: lotería, alquila sus acciones, asegurado, aseguradora, seguro dinámico (el de 1987), valor sin bolsa, arbitraje, apuesta a la baja y tendencia con futuros. **La de apostar a la baja casi nunca opera:** pide un PER que las cuatro
  empresas mayores rara vez tienen. De ella no se puede concluir nada.

### 17.2 El ajuste

Los números salieron del diseño y solo se ha cambiado uno, antes del experimento y con otras seis semillas (1201-1206): `derivados.capital`, del 2 al 4 % de lo que vale la bolsa. Con el 2 %, la mesa se quedaba corta de capital y cobraba las opciones 8 puntos por encima de lo que la bolsa se
movía después, cuando lo real son unos 4.

### 17.3 Lo que se cumple y lo que no

Medido en el experimento 13 con 40 bolsas nuevas (semillas 1301 a 1340) de 25 años, contados desde que abre el mercado. Entre paréntesis, el intervalo del 95 %.

| Lo que se ve en las bolsas de verdad | Se daba por bueno | Aquí | ¿Se cumple? |
|---|---|---|---|
| La volatilidad que se cobra pasa de la que hay después (4,2 puntos en EE. UU., 1990-2018) | 0,5 a 6 puntos | 6,7 (6,0 a 7,6); sin prima exterior, 4,6 (4,1 a 5,1) | se pasa un poco |
| El índice del miedo sube cuando la bolsa baja (−0,70) | −0,3 o menos | −0,38 (−0,41 a −0,35) con el miedo del día siguiente; −0,01 el mismo día, porque se calcula con los cierres hasta la víspera | a medias |
| Las opciones del índice son más caras cuanto más abajo | la mayoría de los días | todos | sí |
| En las empresas, la sonrisa se inclina menos | menos que en el índice | −0,003 frente a 0,022 | sí |
| La inclinación sube con las compras de seguros | relación positiva | 0,14 (0,09 a 0,19) | sí, poco |
| Vender opciones de venta da una beta de 0,56 | 0,3 a 0,8 | 0,07 (0,07 a 0,08) | **no**: los topes dejan vender muy pocas |
| Quien compra opciones baratas pierde | pierde | −0,5 % de su patrimonio al año | sí |
| La mesa quiebra | 0 a 10 veces por siglo | 0,2 | sí |
| Cobertura, sobre lo que se negocia | menos del 25 % | 3,4 %; 7 % en el peor año | sí |

Nadie dejó de pagar en 2000 años simulados, y el precio de la bolsa no se disparó ni se hundió del todo en ninguna.

**Los hechos del apartado 12, con los derivados encendidos.** Deja de cumplirse el **14** (se negocia más cuando el precio se mueve): 0,14, y se pide 0,15; sin derivados, en las mismas semillas, 0,17. El 12 no se cumple, pero tampoco sin derivados cuando se mide desde el año 6. La
inercia de un mes a otro queda en 0,148, al borde del 0,15, pero eso viene de la gente nueva y no de los contratos. Los demás se cumplen. Quien use la bolsa con derivados tiene que saber que está algo peor calibrada que la de fábrica.

**Lo que se vio al revisar el motor, después del experimento, y sigue así:**

- **El futuro del índice está casi siempre barato:** de media, entre un 3,5 y un 3,8 % al año por debajo de lo que tocaría, pegado al máximo que se permite (4 %) seis o siete de cada diez días. Hay más gente que quiere venderlos que comprarlos, y la estrategia de arbitraje no da abasto. En papel, cambiar el fondo por un futuro
  y un depósito gana unos 3 puntos al año, pagando lo que cuesta el futuro pero sin contar la comisión de vender y recomprar el fondo. Salió bien en más del 99 % de las entradas probadas (cuatro simulaciones de 20 años; se entraba si la víspera el descuento pasaba del 3 %, más de ocho de cada diez días). Es dinero casi seguro, y en una bolsa de verdad no duraría. Favorece a las estrategias que compran futuros y perjudica a las que los venden.
- **Con mandos muy lejos de los de fábrica** hay tres flecos: una opción pedida que luego no se consigue comprar puede rebajar la garantía que se exige por un futuro; quien opera mucho de golpe no paga el efecto de su propio pedido en la sonrisa hasta el día siguiente; y un cierre forzoso cierra lo justo, así que puede repetirse
  al día siguiente. Con las estrategias que hay y los valores de fábrica no se ha visto ninguno.
- **Lo que se buscó y no apareció:** dinero o contratos que se crean o se pierden. En 154 mundos con los mandos al azar, con quiebras e impagos por medio, las cuentas cuadraron todos los días.

### 17.4 ¿Estabilizan?

No. Se compara la misma bolsa con la mesa cubriéndose dentro y fuera de ella. Crashes por siglo: +0,9 (−0,7 a 2,4) sobre 24, que según el criterio escrito antes es «no se nota»; sin la prima exterior, +2,0 (0,7 a 3,4) sobre 11, que es «desestabilizan».
La bolsa se mueve menos de un día para otro (−0,6 puntos de volatilidad anual) y algo más de un mes para otro (+0,5).

**El resultado depende de dos decisiones de diseño.** Con los topes al triple, +3,3 (−0,3 a 7,3). Si además la mesa opera a cualquier precio, +7,0 (3,7 a 10,3); solo con esto último, +5,7 (1,3 a 10,3). De fábrica, en los cinco peores días de cada bolsa la cobertura es el 0,05 % de las ventas: el
precio límite impide que se repita un 1987. Está todo en `experimentos/13-derivados/`.

### 17.5 Los parámetros

| Parámetro | De fábrica | Qué es |
|---|---|---|
| `derivados.activo` | no | Mercado de opciones y futuros. Contratos que cobran o pagan según lo que haga la bolsa. Abre al acabar los años de rodaje y, con él, entran las estrategias que los usan |
| `derivados.futuros` | sí | Futuros del índice. Compromiso de comprar o vender el fondo índice dentro de tres meses al precio de hoy: se cobra o se paga la diferencia. Al apagarlo en marcha no salen contratos nuevos y los que hay siguen hasta que vencen |
| `derivados.opciones` | sí | Opciones del índice. Derecho a comprar o a vender el fondo índice a un precio pactado: el seguro contra las caídas es una opción de venta. Al apagarlo en marcha no salen contratos nuevos y los que hay siguen hasta que vencen |
| `derivados.opcionesEmpresas` | sí | Opciones de empresas. Lo mismo, sobre las acciones de las empresas mayores. Al apagarlo en marcha no salen contratos nuevos y los que hay siguen hasta que vencen |
| `derivados.futurosEmpresas` | sí | Futuros de empresas. La forma de ganar si una empresa baja. Al apagarlo en marcha no salen contratos nuevos y los que hay siguen hasta que vencen |
| `derivados.empresas` | 4 | Empresas con contratos. Cuántas empresas, las mayores, tienen opciones y futuros |
| `derivados.peso` | 1 | Gente que usa derivados. Peso de cada estrategia de derivados al empezar, frente a 2 de cada una de las demás (0 = no hay ninguna, pero hay mercado) |
| `derivados.desde` | 5 | Año en que abre el mercado. Nunca antes de acabar el rodaje |
| `derivados.capital` | 0,04 | Capital del creador de derivados. Lo que pone al abrir, en partes de lo que vale la bolsa. Es la contrapartida de todos: con menos, encarece antes las opciones y quiebra más |
| `derivados.aguante` | 0,2 | Aguante del creador de derivados. Cuántas opciones le tienen que comprar para que suba el precio: riesgo de volatilidad, en veces su capital, con el que la prima sube un 100 % (en logaritmo) |
| `derivados.horizonte` | 0,8 | Peso del movimiento mensual. Al calcular cuánto espera que se mueva la bolsa, cuánto cuenta lo que se mueve en un mes frente a lo que se mueve cada día |
| `derivados.colas` | 0,04 | Sonrisa de partida. Cuánto más caras son, de salida, las opciones de precio pactado lejano |
| `derivados.horquilla` | 0,05 | Media horquilla de las opciones. Lo que cobra de más al comprar y paga de menos al vender, en partes de lo que cuesta la opción |
| `derivados.cobertura` | `subasta` | Cómo se cubre el creador. Para no apostar, el creador compra y vende acciones. En la bolsa: es lo que hace que los derivados la muevan. Fuera: se cubre igual, pero sin tocar los precios (para comparar). No se cubre: apuesta contra sus clientes |
| `derivados.topeDelta` | 0,01 | Tope de contratos. Lo que pueden mover los contratos, descontando unos con otros, en partes de lo que vale la bolsa (o la empresa). Uno para los futuros y otro igual para las opciones |
| `derivados.topeGamma` | 0,05 | Tope de reajuste. Lo que el creador tendría que comprar o vender si la bolsa se mueve un 1 %, en partes del volumen de un día |
| `derivados.topePendiente` | 0,25 | Tope sin cubrir. Lo que el creador puede tener aún sin cubrir, en partes del volumen de un día (el doble, si son opciones) |
| `derivados.garantiaIndice` | 0,12 | Garantía (índice). La cámara bloquea a cada uno el dinero que perdería si el índice se moviera esto |
| `derivados.garantiaEmpresa` | 0,25 | Garantía (empresas). Lo mismo, si se moviera esto la acción de la empresa |
| `derivados.maxVeces` | 5 | Apalancamiento con contratos. Tope de lo que mueven todos los contratos de un inversor, en veces su patrimonio |

## 18. Oro y plata (apagados de fábrica)

Se encienden con `metales.activo`, al empezar una simulación, y cada metal con su interruptor. Apagados no existe nada de esto y los números de los apartados anteriores son los que valen. Encendidos, se pueden comprar desde el primer día; los cinco años de rodaje, como siempre, no se miden.

### 18.1 Las reglas

- **Qué se compra:** lingotes de oro y de plata, en onzas enteras, guardados en una cámara. No dan nada y guardarlos cuesta (un 0,12 % al año el oro y un 0,48 % la plata). Una onza de oro empieza a 1 500 € y la plata, 63 veces más barata. Nadie puede ponerse corto ni tener más del 5 % del metal que hay.
- **El precio sale de una subasta diaria por metal** entre los inversores de esta bolsa y **el resto del mundo** (joyería, industria, bancos centrales, inversores de fuera), que tiene casi todo el metal y quiere menos cuanto más caro está. Ninguna regla escribe el precio: si los de aquí compran, sube hasta que fuera les vende lo que piden. El metal cotiza todos los días, aunque aquí no lo toque nadie.
- **Lo que quiere tener fuera** se mueve con la inflación, con una tendencia real fija (un 1,3 % al año: lo del oro de 1900 a hoy; **lo que rinde el metal a la larga es un dato de entrada, no un resultado**) y con noticias propias, de colas anchas, que se deshacen con una vida media de 5 años. En esas noticias entran también **las sorpresas** del tipo de interés real (un punto más de lo esperado, un 13 % menos de metal) y, en la plata, las del ciclo de la economía. Solo las sorpresas: lo que sigue la regla del banco central ya se sabía.
  Ninguna noticia del metal va con las de la bolsa salvo por esas sorpresas, y **nadie de fuera huye al oro cuando cae esta bolsa**: si el oro protege en los crashes, tiene que salir de las estrategias o de los tipos.
- **No se va a cero ni al infinito:** fuera compra sin límite cuando está barato, y lo que hay es finito cuando está caro. El metal de fuera crece con la economía, de modo que pese siempre lo mismo frente a ella; las minas sacan un 1,6 % al año y lo que sobra se lo llevan joyería e industria.
- **Dinero y riesgos:** el metal cuenta en el patrimonio y como garantía, como cualquier activo. En una llamada de margen o un embargo se vende lo primero (con `metales.ventaForzosa`, lo último), y quien se arruina se lo deja a fuera al precio del día. Quien hereda metal con una estrategia que no lo usa, lo vende.
- **Seis estrategias nuevas**, unas 11 de cada 100 personas: siempre algo de oro, cartera permanente (25 % bolsa, 25 % oro, 50 % efectivo, porque aquí no hay bonos), al oro cuando hay miedo, relación oro/plata, persigue a los metales y oro según los tipos reales. Ninguna de las de siempre cambia.

### 18.2 El ajuste

Los números salieron del diseño y solo se ha cambiado uno, antes del experimento, con otras ocho semillas (3751-3758) y **sin nadie de aquí en metal**, para que el ajuste no se comiera lo que hacen los inversores, que es lo que se quiere medir: `metales.memoria`, la vida media de las noticias de fuera, **de 10 a 5 años**.
Con 10, la relación oro/plata se abría demasiado (su percentil 95, en la mediana de las 8 bolsas, quedaba en 138, y lo real es 126 como mucho); con 7, en 123; con 5, en 110. Más ruido en la plata la abría más y menos correlación no la cerraba. Con 5 años, en diez queda una cuarta parte de una noticia: encaja con «vuelve a la media en unos 10 años» (Erb y Harvey) tan bien como 10 o mejor.
Las cifras reales, con su fuente, están en `datos/metales-reales.json`; el ajuste, en `experimentos/15-oro-y-plata/ajuste-metales/`.

### 18.3 Lo que se cumple y lo que no

Medido en el experimento 15 con 40 bolsas nuevas (semillas 3701 a 3740) de 25 años, contados desde el año 6, con la gente de fábrica: unas 11 de cada 100 personas usan metales. Mediana de las 40 y, entre paréntesis, la más baja y la más alta.

| Lo que se ve en los metales de verdad | Se daba por bueno | Aquí | ¿Se cumple? |
|---|---|---|---|
| M1. El oro se mueve un 16-20 % al año | 14-22 % | 16,1 % (14,6 a 18,9) | sí, en las 40 |
| M2. La plata, unas dos veces más | 1,5-2,5 veces | 1,73 (1,49 a 1,94) | sí, en 39 de 40 |
| M3. Correlación semanal oro-plata, 0,58-0,67 | 0,5-0,8 | 0,63 (0,57 a 0,72) | sí, en las 40 |
| M4. Relación oro/plata: mediana 63, entre 17 y 126 | mediana 40-90; percentiles 5-95 dentro de 16-126 | mediana 56 (26 a 115); percentiles 36 y 82 | sí, en 33 y 38 de 40 |
| M5. Peor caída real del oro, 83 % (1980-2001) | 30-85 % en 25 años | 51 % (35 a 68) | sí, en las 40 |
| M6. Correlación anual oro-bolsa, −0,22 | −0,4 a +0,2 | 0,01 (−0,35 a 0,55) | sí en la mediana, en 33 de 40; **menos negativa que la real** |
| M8. Un punto más de tipo real, un 13 % menos de oro | solo se describe | −12 % por punto de cambio del tipo real que se espera | es casi una entrada |
| M9. El oro rinde un 1,3 % real al año | es una entrada | 1,3 % (−1,6 a 3,5) | — |

**Lo que ponen los inversores de aquí**, comparando el precio con el de fuera en las mismas bolsas: el oro cotiza de media un 4 % por encima de lo que valdría sin ellos (como mucho, un 25 %), y la plata, un 17 % (como mucho, el doble). Hacen la plata algo menos movida (del 30 al 28 % al año) y la relación oro/plata algo más baja (de 63 a 56).
Tienen de media el 1,9 % de su dinero en oro y el 0,5 % en plata. Ningún precio se acercó a los topes del diseño (de 1/50 a 50 veces el de fuera).

**El metal de fuera pesa cada vez más frente a la bolsa**: 1,45 veces más al cabo de los 25 años (mediana). Está hecho para que pese lo mismo frente a la economía, y la bolsa sin dividendos crece menos que ella. Con los años, lo que compran los de aquí mueve algo menos el precio.

**Los hechos del apartado 12, con los metales encendidos.** En la mediana de las 40 bolsas se cumplen 16 de los 17, los mismos que con la misma gente sin metales: falla el **12** (caídas de más del 20 %: 43 por siglo, y se piden 33 como mucho; sin metales, 42), que con
25 años medidos desde el año 6 tampoco se cumple con la gente de siempre (38). Los metales no rompen ninguno.

### 18.4 ¿Protege el oro en los crashes?

**No cae con la bolsa, pero no la compensa.** En los 273 crashes de las 40 bolsas, la bolsa cae una mediana del 28 % y el oro gana un 1,1 % (de 0,1 a 2,3), que según el criterio escrito antes es «protege». Los inversores de aquí apartan el precio del de fuera 0,8 puntos (0,5 a 1,0); lo que pone el resto del mundo, +0,2, no se distingue de cero (de −0,6 a 1,7).
Sin las sorpresas de tipos y del ciclo no se ve diferencia (con 12 bolsas, margen ancho), y si las ventas que obliga el banco venden metal no se pudo medir: quien tiene metal solo tiene además el fondo, y el fondo se vende antes en las dos variantes. En los peores días de la bolsa la pendiente del oro es negativa, como en Baur y Lucey (2010), pero diminuta.

Lo demás, con su intervalo, en `experimentos/15-oro-y-plata/`: un 10 % de oro sube el Sharpe de una cartera de 0,285 a 0,297, sobre todo por la tendencia supuesta (sin ella ya no se puede decir que mejore); tener metal en vez de efectivo trae 2,1 crashes más por siglo (de 0,3 a 4,0) sobre 25, por poco; las burbujas de plata (unas 5 por siglo) vienen de fuera y los de aquí las frenan; y qué estrategia es mejor no cambia.


### 18.5 Los parámetros

| Parámetro | De fábrica | Qué es |
|---|---|---|
| `metales.activo` | no | Oro y plata. Lingotes de oro y de plata que se compran, se guardan pagando la custodia y se venden. Su precio sale cada día de lo que compran y venden los inversores de esta bolsa y el resto del mundo, que tiene casi todo el metal. Con ellos entran las estrategias que los usan |
| `metales.oro` | sí | Oro. Se puede comprar oro |
| `metales.plata` | sí | Plata. Se puede comprar plata |
| `metales.peso` | 1 | Gente que usa metales. Peso de cada estrategia de metales al empezar, frente a 2 de cada una de las demás (0 = no hay ninguna, pero se puede comprar) |
| `metales.profundidadOro` | 0,5 | Oro del resto del mundo. Lo que vale el oro de fuera al empezar, en partes de lo que vale la bolsa. Con más, lo que compren los de aquí mueve menos el precio. No hay ningún dato que lo fije |
| `metales.profundidadPlata` | 0,04 | Plata del resto del mundo. Lo mismo con la plata: unas doce veces menos que el oro, como el dinero que mueve cada una en un año |
| `metales.elasticidad` | 0,9 | Cuánto responde el resto del mundo al precio. Cuánto menos metal quiere tener fuera cuando sube el precio: con 0,9, un 10 % más caro, un 9 % menos (la joyería de oro, −0,87) |
| `metales.ruidoOro` | 0,15 | Noticias del oro. Tamaño de las noticias de fuera que cambian el oro que quiere tener el resto del mundo, al año |
| `metales.ruidoPlata` | 0,3 | Noticias de la plata. Lo mismo con la plata |
| `metales.correlacion` | 0,65 | Noticias juntas. Cuánto van juntas las noticias del oro y de la plata (1 = son las mismas) |
| `metales.memoria` | 5 | Memoria de las noticias. Años en que se deshace la mitad de una noticia de fuera del metal (con 5, en diez años queda una cuarta parte) |
| `metales.tipoReal` | 13 | Efecto de los tipos reales. Cuánto baja el precio de fuera del metal cuando sube por sorpresa el tipo de interés real: con 13, un punto más, un 13 % menos |
| `metales.ciclo` | 0,6 | La plata y la economía. Cuánto sube el precio de fuera de la plata por cada punto que la economía va mejor de lo esperado (la industria gasta el 59 % de la plata) |
| `metales.tendenciaOro` | 0,013 | Lo que rinde el oro a la larga. Lo que sube al año el precio de fuera, descontada la inflación: lo que hizo el oro de 1900 a hoy. Es un dato de entrada, no un resultado |
| `metales.tendenciaPlata` | 0,013 | Lo que rinde la plata a la larga. Lo mismo con la plata. Sin dato propio, el del oro: así la relación entre los dos no tiene tendencia |
| `metales.minasOro` | 0,016 | Oro de las minas. Oro que sale de las minas al año, en partes del que hay. Lo que no se queda el resto del mundo se lo llevan la joyería y la industria |
| `metales.minasPlata` | 0,016 | Plata de las minas. Lo mismo con la plata (sin dato de la plata que hay) |
| `metales.custodiaOro` | 0,0012 | Custodia del oro. Lo que cuesta al año guardar el oro en una cámara, en partes de lo que vale |
| `metales.custodiaPlata` | 0,0048 | Custodia de la plata. Lo mismo con la plata, que abulta mucho más por euro |
| `metales.horquilla` | 0,0005 | Media horquilla del metal. Lo que se paga de más al comprar y se cobra de menos al vender metal, en partes del importe |
| `metales.ventaForzosa` | `primero` | El metal en las ventas forzosas. Cuando el banco vende por una llamada de margen o un embargo, si vende el metal antes o después que las acciones |
| `metales.sinTendencia` | no | ¿Y si nadie persiguiera al metal? La estrategia que compra el metal que sube deja de comprarlo y guarda esa parte en efectivo |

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
| `banco.margen` | solo la estrategia Apalancado | Quién puede endeudarse para invertir. Con «Todos», cada uno sigue su estrategia y además lleva un rasgo que dice cuánto quiere endeudarse. Una parte empieza sin querer nada (de fábrica, la mitad); se hereda con pequeños cambios |
| `banco.margenPrestamo` | 0,018 | Margen de los préstamos. Lo que cobra a la economía real sobre el tipo oficial |
| `banco.mora` | 0,004 | Morosidad normal. Parte de los préstamos que se pierde al año en tiempos normales |
| `banco.moraCiclo` | 0,6 | Morosidad en recesión. Lo que se añade por cada punto que la economía está por debajo de su nivel normal |
| `banco.palanca` | 8 | Préstamos del banco. Préstamos en veces su capital al empezar; después crecen con el PIB |
| `banco.parteDeuda` | 0,5 | Parte que quiere endeudarse. Con «Todos»: parte de los inversores que empieza queriendo deuda. Los demás empiezan sin querer nada, y el rasgo se hereda con pequeños cambios |
| `banco.plazoEmbargo` | 63 | Plazo del embargo. Sesiones seguidas en descubierto que aguanta el banco antes de embargar |
| `banco.restitucion` | 0,45 | Garantía tras la llamada. El banco vende hasta que el patrimonio vuelve a ser esta parte de la cartera. Se rebaja igual que la garantía mínima |
| `banco.sueldo` | 0,05 | Sueldo. Ingreso anual de cada inversor, en partes del nivel de vida L |
| `banco.sueldoCiclico` | 0 | Sueldo cíclico. Cuánto cambia el sueldo con la economía: 1 = un 1 % por cada 1 % de brecha de producción |
| `banco.topeCreditoBolsa` | 0,03 | Tope del crédito (bolsa). Todo lo que presta el banco para comprar, en partes de lo que vale la bolsa. Si todos pueden endeudarse, este tope y el siguiente son los que mandan: para ver una bolsa muy endeudada hay que subir los dos |
| `banco.topeCreditoCapital` | 1 | Tope del crédito (banco). Todo lo que presta el banco para comprar, en veces su capital: si pierde dinero, recorta el crédito y obliga a vender |
| `central.faseSesgo` | 0 | Duración de las fases de sesgo. Años con sesgo que siguen a otros tantos sin él. 0 = siempre con sesgo |
| `central.modo` | taylor | Banco central. Regla de Taylor (reacciona a la inflación y a la economía), tipo fijo o una trayectoria impuesta |
| `central.neutralReal` | 0,01 | Tipo real neutral. Tipo, descontada la inflación, que ni frena ni acelera la economía |
| `central.noticias` | 1 | Los tipos son noticia. Cuánto recoge la bolsa el mismo día un cambio de tipos con el que nadie contaba (1 = lo que cambia el valor de unos beneficios descontados con el nuevo tipo largo; 0 = nada: cada inversor lo nota cuando le toca revisar su cartera) |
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
| `economia.prima` | 0,016 | Noticias sobre lo que se pide a la bolsa. Cuánto cambia en un año, por las noticias generales, lo que se pide ganar en bolsa por encima del dinero seguro (0 = no hay noticias de esas) |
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
| `exposicion.moda` | 0,2 | Efecto de la moda en la parte en bolsa. Cuánto sube la parte en bolsa de quien está entusiasmado del todo |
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

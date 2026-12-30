# Simulador de bolsa

Una bolsa inventada que funciona en el navegador. Mil inversores compran y venden acciones de unas 40 empresas, cada uno con
su estrategia. **Ningún precio está escrito de antemano:** salen de lo que unos y otros están dispuestos a pagar.

**▶ [Abrir el simulador](https://salasgar.github.io/StockSimulator/)** (sin instalar nada, también en el móvil)

![Pantalla del mercado: el índice de una bolsa simulada durante 30 años, con varios crashes marcados en rojo](docs/mercado.jpg)

Sirve para hacerse preguntas y probarlas: ¿es mejor comprar lo barato, lo que sube o todo el índice? ¿Por qué hay crashes? ¿Qué
hincha más una burbuja, la moda o el banco central? ¿Compensa invertir con dinero prestado? ¿Protege el oro cuando la bolsa cae? Lo que se ha visto hasta ahora, con sus límites, está en
**[HALLAZGOS](experimentos/HALLAZGOS.md)**.

> **Es un juguete para aprender, no un consejo de inversión.** Las empresas, los inversores y los bancos son inventados. Lo que gana
> aquí gana entre estos inversores y con estas reglas.

## Qué pasa dentro

- **Hay 25 estrategias:** quien compra al azar (el «mono»), quien solo mira el PER, quien espera a que algo caiga, quien se
  indexa, quien compra porque los demás compran…
- **Hay selección natural.** Todos tienen gastos fijos cada mes. Quien se arruina desaparece. Quien se hace rico se parte
  en dos, como una ameba, y las mitades heredan su estrategia con pequeños cambios.
- **Hay un banco** que presta, cobra muy caros los descubiertos, embarga a los tres meses y además cotiza en bolsa. Y hay **un banco central**
  que decide el tipo de interés.
- **Todo se puede tocar.** En «Reglas» se cambian los números: la comisión, el crédito, la fuerza de la moda, lo que hace el banco
  central… Con la misma semilla y las mismas reglas sale siempre la misma historia, y se puede compartir con un enlace.
- **Hay opciones y futuros, si se encienden.** Vienen apagados. Son tratos sobre lo que hará la bolsa: sirven para asegurarse o para apostar, y con ellos entran nueve estrategias
  más. La pantalla **Derivados** los explica con ejemplos en euros.
- **Se puede invertir con dinero prestado.** De fábrica solo lo hace una estrategia, hasta 2 veces lo que tiene. En «Reglas» se puede dejar a todos y subir hasta 10 veces. Con mucho
  crédito, el modelo hace burbujas que no son creíbles, y la propia pantalla lo avisa.
- **Hay oro y plata, si se encienden.** Vienen apagados. Son lingotes que se guardan pagando la custodia, con un precio que sale de lo que compran los inversores
  de aquí y el resto del mundo, y con ellos entran seis estrategias más. La pantalla **Oro y plata** enseña qué hizo cada metal en los crashes.

En la pantalla **Crashes** se ve de dónde salió cada caída, y con «¿Y si…?» se vuelve atrás y se repite el futuro sin ese
mecanismo.

![Pantalla de un crash: cuánto de la caída encaja con las noticias y cuánto queda sin explicar](docs/crash.jpg)

## ¿Se parece a una bolsa de verdad?

En parte. Se ha medido con 17 rasgos que se repiten en las bolsas reales, en veinte simulaciones de 50 años que no se habían usado para ajustar nada. **La de en medio
cumple 16 de los 17.** Falla el de las caídas de más del 20 %: hay 34,3 por siglo, y el tope que se había puesto es 33,3. Hay que leerlo con cuidado:

- **Once rasgos se usaron para ajustar el modelo** (la volatilidad, el PER, los días extremos…). Que se cumplan no demuestra nada.
- **Seis no se usaron, y son la prueba:** la rentabilidad descontada la inflación, lo que da la bolsa por encima del dinero seguro,
  cada cuánto cae un 20 % (el que falla) y un 50 %, y dos sobre la forma de las subidas y las bajadas. Algunos los cumple también una bolsa de
  puro azar.
- **Con todos comprando al azar ya se cumplen 14 de los 17.**
- **Hay otro rasgo, que se añadió después: que un mes no diga nada del siguiente.** La de en medio lo cumple, pero en 4 de las veinte
  simulaciones las subidas y las bajadas se encadenan más de la cuenta.
- **Cada simulación suelta puede fallar alguno.** Solo 5 de las veinte cumplen los 17 a la vez. Los que más fallan son el de las caídas del 20 % y el de que se negocie más
  cuando el precio se mueve.

| Con el modelo 5 y las reglas de fábrica | Simulador | Bolsa de EE. UU. |
|---|---|---|
| Volatilidad del índice, al año | 16,7 % | 11,6 a 18,2 % |
| Cuánto se parece un mes al anterior (0 = nada) | 0,09 | −0,04 a 0,09 |
| Volatilidad de una acción, al año | 33,1 % | 23 a 30 % |
| PER (años de beneficios que se pagan) | 14,7 | 12,4 a 21,4 |
| Rentabilidad al año, descontada la inflación | 5,1 % | 5,5 a 8,1 % |
| Caídas de más del 20 %, por siglo | 34,3 | 17 a 38 |

Con los derivados encendidos se parece algo menos: deja de cumplirse que se negocie más cuando el precio se mueve.
Con el oro y la plata encendidos se parece lo mismo que sin ellos (en bolsas de 25 años), y los metales cumplen los cinco rasgos de los reales con los que se ajustaron.

### Qué viene puesto desde fuera

Hay cosas que **no nacen de los inversores**, porque el programa las inventa al azar:

- las noticias de cada empresa, de su sector y de la economía;
- las que cambian lo que se le pide a la bolsa a cambio del riesgo. Junto con las rachas, traen **la mayoría de las caídas de más del 50 %**;
- que las noticias lleguen a rachas. Por eso los días movidos vienen juntos: **el simulador lo enseña, pero no lo explica**.
- con el oro y la plata encendidos, lo que rinden a la larga (un 1,3 % al año sobre la inflación) y las noticias que mueven lo que quiere el resto del mundo.

De los inversores nace lo demás: cuánto se negocia, que una acción esté cara o barata durante años y qué estrategias crecen o
desaparecen. Los crashes necesitan las dos cosas: con las mismas noticias, pero con todos comprando al azar, hay muchos menos.

### Qué no se cumple

- En un día cualquiera, que el precio se mueva mucho apenas hace que se negocie más. En la realidad, sí.
- En los crashes, las acciones apenas caen más juntas que en los días tranquilos. En la realidad se nota mucho.
- La bolsa simulada está más bien barata, y va de cara a barata menos que una real.
- Cuando los tipos de interés cambian por sorpresa, la bolsa reacciona el mismo día, como la real, pero se pasa de frenada y tarda
  meses en volver. Y el dinero barato, a la larga, la abarata.
- Da algo menos de rentabilidad que la bolsa de EE. UU.
- Las empresas baratas rinden mucho más que las caras: unos 10 puntos al año, cuando en la real son unos 5.
- No hay ventas en corto. Con los derivados encendidos se puede apostar a la baja, pero la estrategia que lo hace casi nunca opera.
- Los futuros salen casi siempre demasiado baratos.
- Con mucho crédito, los precios pueden dispararse sin que nada los frene.
- No hay bonos ni mercado durante el día: una subasta por sesión.
- Quien se hace rico se parte en dos, así que no dice nada sobre desigualdad.

La lista completa, con todas las cifras, está en [ESPECIFICACION.md](ESPECIFICACION.md), y la pantalla **Realismo** la mide en la
simulación que tengas abierta.

## Abrirlo en tu ordenador

Hace falta un servidor local, porque los navegadores no dejan cargar módulos desde un archivo suelto:

```
git clone https://github.com/salasgar/StockSimulator.git
cd StockSimulator
python3 laboratorio/servir.py
```

y abrir la dirección que escribe. Vale cualquier otro servidor de archivos. No hay nada que compilar.

Para las pruebas hace falta Node: `node --test`. Para la prueba en el navegador, además, `npm install`, Google Chrome y `npm run humo`.

## Cómo está hecho

JavaScript sin dependencias ni compilación. El motor (`js/motor/`) corre en un *worker* y no sabe nada de la pantalla: el mismo código
hace los experimentos con Node. Todo el azar sale de la semilla, y el dinero se cuenta en céntimos: la suma de todas las cuentas se
comprueba y tiene que dar cero.

| Dónde | Qué hay |
|---|---|
| [ESPECIFICACION.md](ESPECIFICACION.md) | Las reglas del modelo, cómo se ajustó, qué cumple y qué no, y las fuentes |
| [FILOSOFIA.md](FILOSOFIA.md) | Qué se quiere estudiar y con qué método |
| [experimentos/](experimentos/) | Los experimentos: pregunta, controles y resultados. [HALLAZGOS.md](experimentos/HALLAZGOS.md): lo que se ha visto. [IDEAS.md](experimentos/IDEAS.md): los que faltan |
| `js/motor/` | El motor: mercado, estrategias, bancos, economía, derivados, oro y plata, selección natural |
| `js/ui/` | La interfaz y las gráficas, dibujadas en `canvas` |
| `laboratorio/` | Programas para lanzar muchas simulaciones y para calibrar |
| `datos/` | Cifras de bolsas reales, con su fuente, y las medidas del modelo |
| `tests/` | Las pruebas |

La idea y las reglas del juego son del autor del repositorio. El código, los textos y el diseño del modelo los ha hecho Claude, la IA
de Anthropic.

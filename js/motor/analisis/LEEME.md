# El análisis: guía de una página

Funciones puras sobre arrays: valen en la página, en el worker y en Node. No leen el mundo, solo la **entrada**.

```js
import { entradaAnalisis } from '../registro/entrada.js';
const e = entradaAnalisis(reg, { desde: 5 * 252, empresas: true });   // sin el rodaje
resumenSimulacion(e, { b0, estrategias: false })                      // resumen.js: lo que guarda el laboratorio, ≤ 15 KB
hechosEstilizados(e)            // hechos.js → { medidas, hechos: [{ n, id, nombre, valor, cumple, aceptable, real, tambien, calibra, fiabilidad, azar }] }
juntarSemillas([medidas, …])    // hechos.js → { medidas, rango, hechos }: el criterio se aplica a la mediana (a la media, en los recuentos)
detectarCaidas(e)               // crashes.js → { crashes, bajistas, correcciones, desplomes, sectoriales }
explicarCrash(e, crash, { b0 }) // explicar.js → { descomposicion, tramos, ventas, antes, detonante, frases }
analizarBurbujas(e, { b0 })     // burbujas.js → { B, T, episodios, medidas }
clasificacion(e); descomponerCuota(s, e, a, b); numeroEfectivo(pesos)     // metricas.js
compararEstrategias({ etiqueta: [ventaja de cada semilla] }, { mejorMono }); emparejar(a, b); holm(p); intervalo(v)   // inferencia.js
```

## La entrada

Series sueltas **diarias, del mismo largo y con el mismo primer día** (`desde`). `NaN` = sin dato. Dinero en euros; tipos, inflación y rentabilidades en tanto por uno.

| Campo | Qué es | Quién lo usa |
|---|---|---|
| `global` | índice sin dividendos. Lo único obligatorio | todo |
| `total`, `precios`, `tipo` | índice con dividendos, nivel de precios, tipo oficial anual | rentabilidad real, prima, ventaja |
| `per`, `volumen`, `capitalizacion` | del mercado | hechos 9 y 15 |
| `empresas: [{ cierre, volumen }]` | ajustados por splits; `NaN` cuando no cotiza | hechos 2, 8 y 14 |
| `sectores: { id: serie }` | índices | crashes sectoriales |
| `valorR`, `valorN` | V_r y V_n de **las mismas empresas** que `capitalizacion` | φ y burbujas |
| `estrategias: [{ etiqueta, familia, inversores, patrimonio, rentNeta, rentBruta, flujo, mutaEntra, mutaSale, costes, nacimientos, muertes }]` | el «fondo» de cada una; `flujo` incluye las mutaciones y las ruinas | métricas |
| `grupos`, `compras`, `ventas: { grupo: { MOTIVO: serie } }` | importes | quién vendió |
| `creditoMargen`, `volatilidad`, `concentracion`, `amplitud` | | estado antes de un crash |
| `sucesos: [{ dia, tipo, … }]` | con el día absoluto; se usan `quiebra` (`valor`) y `ruina` (`estrategia`, `patrimonio`) | detonante, cuota |

Los días que devuelven las funciones son **posiciones en la serie**: súmales `e.desde`. En el resumen ya van sumados.

## Cuánto fiarse de cada hecho

Con 40 años de **el mismo** proceso (GARCH asimétrico con t de 6 grados, 200 semillas), entre qué valores baila la medida, percentiles 5 y 95; y qué parte de 200 paseos
gaussianos (volatilidad del 17 %, sin colas ni memoria: algo que no es una bolsa) cumple el hecho.

| Hecho | Una simulación | Mediana de 8 | El azar lo cumple | Fiabilidad |
|---|---|---|---|---|
| 1 volatilidad del índice | 13-21 % | 15-17 % | 100 % | alta |
| 3 curtosis | **5-48** | 8-18 | 0 % | baja: la deciden dos o tres días |
| 4 Hill | 2,2-3,7 | 2,9-3,5 | 0 % | media |
| 5 autocorrelación | ±0,04 | ±0,013 | 100 % | alta |
| 6 agrupación, 1 / 20 / 60 días | 0,18-0,38 / 0,12-0,34 / 0,04-0,23 | 0,21-0,31 / 0,14-0,23 / 0,07-0,14 | 0 % | media |
| 7 apalancamiento | −0,06 a −0,01 | −0,04 a −0,03 | 0 % | media |
| 10 y 11 rentabilidad y prima | el error típico es 17 %/√40 ≈ **2,7 puntos** | | | baja |
| 12 caídas del 20 % por siglo | 10-38 | 15-26 | **90 %** | baja |
| 13 caídas del 50 % por siglo | 0-5 | 0-2,5 | **100 %** | baja |
| 16 curtosis mensual menos diaria | −31 a +5 | −8 a −3 | **63 %** | baja |
| 17 asimetría | **−0,5 a 0,8** | 0 a 0,3 | **48 %** | baja: aquí el proceso es simétrico |

- Los hechos que **distinguen una bolsa del ruido** son 3, 4, 6 y 7 (y, entre empresas, 8 y 14). Cumplir 1, 5, 12, 13, 16 y 17 no prueba nada por sí solo (`azar: true`).
- **La bolsa real tampoco los cumple siempre.** En ventanas de 40 años falla el 5 en las cuatro de 1937 a 2006 (0,12 a 0,20), el 3 en 1957-1996 (curtosis de 40), el 12 en 1927-1966, el 1 por poco en
  1947-1986 y el 11 en 1987-2026. Un hecho incumplido por poco no condena al modelo.
- Hecho 8, parte de las caídas: con correlación constante, la diferencia sale entre −0,03 y +0,02. Un `corrExtraCaidas` de +0,01 «cumple», pero es ruido.
- Hecho 14: se excluyen los días sin operaciones (precio quieto y volumen cero darían una relación falsa).
- Rangos reales, con fuente: `datos/referencia-real.json`. Se rehacen con `node datos/medir-real.mjs <carpeta con los datos>`, que usa estas mismas funciones.

## Trampas

- **Calibrar**: `resumenSimulacion(e, { estrategias: false })`. No sale nada que diga cómo le va a cada estrategia.
- **`b0` común.** Para comparar celdas de un experimento, `b0` = el de la celda de referencia (la mediana de sus semillas). Sin él, cada simulación se mide contra su propia mediana
  (`b0Propio: true`) y una bolsa siempre cara parece normal.
- **«Mercado bajista»** es la regla de siempre: acaba al subir un 20 % desde el mínimo. **«Hundimiento»** (> 50 %) se mide desde el máximo histórico, y es uno hasta que se recupera.
- **φ** compara capitalización y valor el mismo día: ampliaciones, OPV y quiebras no lo descuadran. Puede salir menor que 0 (el valor subió) o mayor que 1.
- **`valorPrima`** (opcional en la entrada): lo que las noticias de fuera sobre la prima exigida cambian el valor de la bolsa. `descomposicion.prima` es la parte del ánimo que se debe a eso: no la llames
  «ánimo de los inversores» sin decirlo. **B la incluye**: una burbuja puede venir de que se pide poca prima. Para medir solo lo que nace dentro, `economia.prima` = 0, o restar `valorPrima`.
- **Ventas**: el grupo `fondos` no se cuenta (ya está en quien pidió el reembolso). Los porcentajes son de ventas **netas**; `forzadas`, de las brutas.
- **Detonante**: mira de 10 sesiones antes del pico a una después (la noticia que rompe el máximo sale al día siguiente). Solo señala algo que pase en menos del 5 % de las ventanas; como son cuatro
  intentos, por azar señalaría algo en 1 de cada 5 crashes. En la entrada no hay resultados de empresas sueltas: su efecto conjunto se ve en `economia`.
- **TIR**: es la del fondo de la estrategia, no la media de la de cada inversor (en estas series no está). Sirve igual para ver si el dinero entra a destiempo.
- **Pocas semillas**: con n semillas la menor p posible es 2/2ⁿ. Con 25 estrategias y Holm hacen falta **10 como mínimo**; con 8 nada puede salir concluyente. El intervalo cubre un 94-95 % desde
  8 semillas y un 91 % con 5.

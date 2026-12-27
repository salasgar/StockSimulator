# El motor: guía de una página

`motor.js` es la única puerta para lo de fuera. Un mundo `m` es un objeto con arrays: nada de clases ni de estado en los módulos.

```js
import { crearMundo, avanzarDia, cuadre, serializar, restaurar } from './js/motor/motor.js';
const m = crearMundo({ 'mundo.inversores': 500 }, 7);          // solo lo que cambie, y la semilla
for (let d = 0; d < 252; d++) avanzarDia(m, reg);              // reg opcional: { dia(m) {} }, solo lee
cuadre(m)                                                      // { ok, dinero, errores }
```

Qué simula, con qué números y qué no cumple: `ESPECIFICACION.md`, en la raíz. **El modelo está congelado** (`VERSION_MODELO`): si cambias una regla o un valor de fábrica, `tests/motor/huellas.test.js` falla y dice
qué hay que rehacer.

## Reglas

- Los módulos de una carpeta solo importan de la suya y de `contratos.js`, `mates.js`, `azar.js`, `libro.js` y `mundo.js` (que
  reexporta lo útil de `historia.js` y `plantel.js`). `mercado/`, `evolucion/` y `derivados/` pueden además `contexto.js`. Lo demás se lee en `m`.
- El dinero se mueve con `mover(m, de, a, centimos, CONCEPTO.X)`, siempre entero (`Math.floor`/`round` antes). Dinero «nuevo» = `CTA.REAL`, que puede ser negativa: `dotar(m, cuenta, centimos, concepto)`.
- Caja de una empresa: **`cuentaEmpresa(m, j)`**, nunca `K+N+j` a pelo (la del banco es `CTA.BANCO`).
- Azar: `const r = azar(m, FLUJO.ECONOMIA)` → `r.uniforme()`, `r.normal()`, `r.student(4)`, `r.entero(n)`. Por inversor, `azarInversor(m, m.idInv[i], USO.X)`.
- `m.tmp` es para cachés (no se guarda: hay que poder rehacerlas). Todo lo demás que se cuelgue de `m.econ`, `m.banca`… se guarda solo (números, textos, objetos planos, arrays tipados).
- Un fichero nuevo con `export const PARAMETROS = [...]`, o una estrategia nueva: `npm run indices`. En el motor, `m.p['modulo.clave']`. Lo que aún no exista vale `undefined`.
- `contratos.js`, `mundo.js`, `libro.js`, `historia.js`, `contexto.js`, `indicadores.js` y `dia.js` son de todos: solo se añade, con cambios mínimos.

## Quién escribe qué (los demás solo leen)

| Qué | Lo escribe | Lo lee |
|---|---|---|
| `m.macro.{y, pi, ipc, pib}`, `m.econ.{Vr, Vn}` (céntimos por la empresa entera; solo para medir) | `economia/ciclo`, `economia/valor` | todos; `Vr`/`Vn`, solo el registro |
| `m.macro.{prima, valorPrima, noticiaPrima}`: puntos de más que se piden hoy a la bolsa, lo que eso cambia su valor (logaritmo) y lo que ha cambiado hoy; `m.macro.racha`: tamaño de las noticias generales (1 = lo normal). **Vienen de fuera** | `economia/prima` | `decisiones`, `exposicion`, `empresas`, registro |
| `m.macro.noticiaTipo`: lo que cambia hoy el valor de la bolsa (logaritmo) un movimiento de tipos **por sorpresa**: tipo impuesto, sesgo o rescate; los de la regla de Taylor se dan por sabidos | `banca/central` | `decisiones` |
| `m.macro.{i, iL, iNeutral, iDeposito, ultimoMov, diaUltimoMov, diaUltimaSubida, diaUltimaBajada}` | `banca/central` | todos |
| `m.macro.{L, Wmedio}` (céntimos por inversor) | `evolucion/poblacion`, a fin de mes | banca, ejecución |
| `m.fund`, `m.emitidas`, `m.viva`…, `m.econ.divHoy` | `economia/*` | indicadores, cierre, registro |
| `m.econ.{recompraQ, ampliacionQ, ampliacionLim, opvQ, opvLim}` | `economia/*` (el banco, su ampliación) los pone | `mercado/institucional` los convierte en órdenes; `liquidacion` descuenta lo ejecutado |
| `m.econ.opvQ[j]` = todo lo que `CTA.REAL` tenga de la empresa j, cada día; `opvLim[j]` > 0 solo mientras dura la salida a bolsa | `economia/sucesos` (con `empresas.opv` encendido) | quien deje acciones en `CTA.REAL` (ruinas) no tiene que venderlas: salen a mercado solas |
| `m.banca.beneficio` | `banca/banco` suma cada día | `economia/empresas`: al publicar el banco, lo usa como beneficio y lo pone a 0 |
| `m.banca.perdidas` | quien deje una deuda sin pagar (`+=`) | banca, registro |
| `m.banca.qeCompra` (céntimos de hoy) | `banca/central` | `mercado/institucional` |
| `m.lineaMargen` (crédito total), `m.diasRojo`, `m.embargado` (1 embargo, 2 llamada de margen) | `banca/*` | `mercado/*` (con 1 o 2 no decide) |
| `econ.{recompraQ, ampliacionQ, opvQ}[m.banco]`, `fund` VC del banco, `m.banca.vetoDividendo` | `banca/banco`, cada día | `economia/empresas` no los toca: el beneficio del banco ya está en su caja (`CTA.BANCO` = su capital) y es neto de impuestos |
| `m.p['contrafactual.*']` | se declaran en `banca/central` | `congelarTipo` y `congelarCredito`, la banca; `anularStops` y `pararFomo`, `mercado` y `moda`; `sinQuiebras`, `economia` |
| `m.proxima` | `mercado/decisiones`; al nacer, `evolucion` | |
| `m.entus`, `m.habito`, `m.moda.calor[a]` | `moda/moda` | `mercado/exposicion` |
| `m.moda.{famosos, famCasilla, nFamosos}` (el 2 % con más `rAnio`) | `moda/moda`, cada 5 sesiones | `evolucion` (oleada) |
| `m.evol.{rTrim, rAnio}`: rentabilidad de la cartera (posiciones de antes de la subasta, con dividendos, sin flujos), sumas de ~63 y 252 días; solo con `moda.F` > 0 | `evolucion/cartera` | `moda` |
| `m.evol.gen` (genealogía: una fila por id, solo crece), `m.cierresAltos`, `m.macro.{L, Wmedio}` | `evolucion/*` | registro, vistas, banca |
| `m.precio[a < M]`, `m.mercado.volumen` | `mercado/subasta` | todos |
| `m.precio[a ≥ M]`, `m.patr`, `m.maxCompra`, `m.mercado.{indGlobal, indTotal, indEqui, indSector, capitalizacion}` | `mercado/cierre` | todos |
| `m.mercado.previo` (cierre anterior) | `mercado/cierre` al acabar; los splits lo ajustan | |
| `m.mercado.curso` (encargos en curso), `m.creador.*` (`sigma`, `sigmaInd`, `rescates` y `retirado`, en céntimos acumulados) | `mercado/ejecucion`, `mercado/creador` | registro |
| `m.mercado.noticia[j]` (cuánto ha cambiado hoy, en logaritmo, lo que vale una acción: el beneficio esperado, más `beta` × (`macro.noticiaPrima` + `macro.noticiaTipo`); como mucho ±0,2 al día, y el resto queda para mañana), `m.mercado.espera` (quién no ha tomado aún su primera decisión) | `mercado/decisiones` | `creador`, `ejecucion`, `institucional` |
| `m.mercado.{reciente, pendiente}[j]`: las noticias que aún se recuerdan, y esas menos lo que se ha movido el precio (`falta(m, j)` junta las dos) | `mercado/opinion`, desde `decisiones` | `mercado/opinion` |
| `m.ind`, `m.hist`, `m.ricos` | `indicadores`, `historia` | todos |
| `m.flujo[concepto]`, `m.flujoEstr[e·CONCEPTO_N + concepto]` (con signo), `m.sucesos` | `mover`, `anotarSuceso`; **solo lo de hoy** | registro |

## Recetas

- **Órdenes.** `anadirOrden(m, t, a, cant, pLim, delta, motivo)`; `cant > 0` compra. Las de un activo: `for (let o = l.cabeza[a]; o >= 0; o = l.sig[o])`. `l.ejec[o]` lleva
  el signo de `cant`. Si `t = K+N+j`, la empresa opera con sus acciones: vender es **emitir** y comprar, **amortizar** (cambia `emitidas`, no `pos`). En los fondos (`a ≥ M`) es una suscripción o un reembolso, al liquidativo del cierre.
- **OPV.** `j = altaEmpresa(m, sector, nombre, simbolo)` → precio, `emitidas`, `fund`; todas las acciones a `pos[CTA.REAL*A + j]`; `opvQ[j]` = las que se venden; `iniciarHistoria(m, j)`.
- **Resultados.** `anotarResultados(m, j, beneficio, ventas, dividendo)` con totales del trimestre, **después** de pagar; `repartirPorAcciones(m, cuentaEmpresa(m, j), j, total, CONCEPTO.DIVIDENDO)` paga sin perder un céntimo.
- **Split.** Cambiar `pos` y `emitidas` (pagando los picos) y `ajustarPorSplit(m, j, factor)`. Con `empresas.splits`, `quiebras`, `opv`, `ampliaciones` y `recompras` en `false` el módulo no toca nada y se puede hacer a mano (pruebas). **Quiebra:** caja a cero y `bajaEmpresa(m, j)`.
- **Bipartición y ruina de verdad:** `bipartir(m, i)` (`evolucion/nacimientos.js`) y `arruinar(m, i, causa)` (`evolucion/poblacion.js`): las acciones del arruinado se las queda el creador pagándolas al cierre, sin pasar por la subasta (las que no pueda pagar, `CTA.REAL`, que las va vendiendo); el suceso `ruina` lleva `acciones: 0` porque todo sale como efectivo (`CONCEPTO.RUINA`).
- **Nace un inversor.** `i = altaInversor(m, estr, casillaPadre)`; copiar o partir saldo, posiciones, `coste`, `maxCompra`, genes y memoria. Si cambia de estrategia: `sembrarGenes(m, i, azar, false)` y `nacerInversor(m, i)` (de `contexto.js`). **Muere:** saldo y posiciones a cero y `bajaInversor(m, i)`.
- **Genes.** El gen `k` está en `m.genes[i*GEN_N + k]`; `genesDe(m, e)[k]` lo describe; `unidadGen`/`valorGen` pasan a [0, 1] y vuelven. `m.estr[i]` es un índice en `m.plantel` (etiquetas: `mono`, `mono#2`…), no en `INDICE.js`.
- **Apalancamiento** (`apalancamiento.js`, reexportado por `mundo.js`). `banco.margen` = `false` (nadie), `true` (solo las estrategias con `apalanca: true`; de fábrica) o `'todos'` (a partir del rodaje). Con «todos», el último hueco de
  genes (`GEN_DEUDA`, de −1 a 1; 0 = sin sembrar) dice cuánto quiere cada uno, y `apalancamientoDe(m, i)` lo da en veces. `cargarYo` ya entrega a la estrategia `patrimonio`, `caja` y pesos sobre ese dinero: para el patrimonio
  de verdad, `patrimonio(m, i)`. **`riesgoTotal(m, i)` → `{ expuesto, neto, deuda, veces, vendible, prestable }` es la única cuenta con la que el banco mira las garantías**; con derivados, `expuesto` incluye lo que mueven sus futuros y las opciones que ha vendido.
- **Parámetro.** `{ clave: 'banco.x', nombre, ayuda, defecto, min, max, cambio: 'nada' }` (`'reiniciar'` si solo se lee al crear el mundo). Interruptor: `defecto: true`. Opcionales: `grupo` (apartado del panel, si no es el de la clave), `visible(p)` y, con `opciones`, `aLaVista: true` (botones en vez de desplegable).

## De la decisión a la orden (`mercado/`)

- Decide quien tiene revisión, quien lo pide con `vigilar` y, solo en las `matizable`, quien se fija en una empresa que publica, tiene noticias o se movió ayer: en ese
  caso se llama a `decidir` fuera de turno y **solo se hace caso a lo que diga de esa empresa** (no cuentes revisiones en `mem` para medir el tiempo: usa `ctx.dia`).
- Lo decidido queda como encargo hasta cumplirse, hasta la siguiente revisión o 21 sesiones (las que no son `matizable` lo renuevan al precio del día). Su precio límite se fija al decidir y no persigue al mercado, salvo
  motivo STOP o GASTO. **Con cada noticia se corrige:** acompaña a la cotización del creador, que es pública, y sobre eso lo mueve la lectura de su dueño, tanto como diga su gen `atencion`.
- **Una compra a medias sigue en pie** mientras la estrategia diga `NaN` de esa empresa en su revisión (solo las `matizable`); 0 la anula, y un peso nuevo la sustituye. `porComprar(m, i, a)` dice cuánto le falta.
- **Noticias.** El creador pone en su cotización `creador.noticias` de cada una; el resto del ajuste lo hacen las órdenes. Quien se fija en una empresa fuera de turno elige con más probabilidad la que más llama la atención.
- **Quien se fija en una empresa que ya tiene** (solo las `matizable`) cambia el tamaño de esa posición, no la elección: por cómo lee la noticia de hoy (`atencion.dispersion`) y por lo que las recientes dicen que le falta al precio (`atencion.memoria`).
  Nunca pasa del doble de lo que pide su estrategia. Quien pone una orden nueva parte de la cotización de hoy (`ejecucion.cotizacion`).
- La `banda` se mide sobre lo que pesa de media una posición de la cartera deseada, tenga una o muchas. Una estrategia con su propia regla de reajuste la cambia con `tolerancia: (yo) => …`, en partes del dinero invertible (60/40, apalancado; 0 en la aportación periódica).
- Las primeras decisiones se reparten por `mundo.llegada` años; hasta la suya, cada inversor se queda con la cartera igual que traía. Aun así, los 2-3 primeros años son de arranque: no los enseñes ni los midas (`evolucion.rodaje`).
- Si `salida.motivo[a]` se deja en 0, se pone solo: SENAL (entra o sale del todo), REBALANCEO (ajusta lo que ya tenía), MODA o GASTO. Los stops tienen que poner `MOTIVO.STOP`.
- Un cierre sin operaciones repite el de ayer: `volumen` = 0 implica precio igual.

## Una estrategia

`estrategias/<id>.js`, con `export default {…}`; modelos: `mono.js`, `indexado.js` (fondo), `momentum.js` (elige empresas). Después, `npm run indices`: la prueba de contrato la comprueba sola.

- `yo.g[0]` es su primer gen propio; los comunes, `yo.gc.n`, `yo.gc.colchon`… `yo.acciones[a]`, `yo.peso[a]` (parte del patrimonio), `yo.coste[a]`, `yo.maxCompra[a]`; `yo.mem[0..23]` se guarda y se hereda; `yo.edad` en sesiones; `yo.reserva` es el colchón que la ejecución no gasta (lo invertible es `yo.patrimonio - yo.reserva`).
- `salida.peso[a]` es la parte del dinero invertible (patrimonio menos colchón) que quiere en `a`; **empieza en NaN = no lo toco**; 0 = véndelo. `vaciar(ctx, salida)` lo pone todo a 0. Opcionales: `salida.motivo[a]` y `salida.limite[a]` (precio máximo de compra, en céntimos).
- Datos: `ctx.dato(a, IND.PER)`, `ctx.ranking(IND.X)` (de mayor a menor, sin fondos ni empresas sin dato; para el menor, desde el final), `ctx.z(IND.X)[a]` (sin dato = 0), `ctx.rentabilidad(a, h, saltando)`,
  `ctx.media(a, h)`, `ctx.maximo(a, h)`, `ctx.volatilidad(a, h)`, `ctx.ventana(a, h)`, `ctx.carterasRicos(cabeza)[a]`. **El índice global es el activo `ctx.FONDO_INDICE`**: su PER, su caída o su media son los del mercado.
- `NaN` = no hay dato; `PER = Infinity` si no hay beneficios. Las caídas son positivas (0,3 = 30 % por debajo) y las volatilidades, diarias.
- Para ordenar por algo propio: rellenar `ctx.puntos[j]` y llamar a `carteraDeMejores(ctx, yo, salida, n, aguanta)` o a `mejores(ctx)`.
- `prepararDia(ctx)` deja lo que calcule en `ctx.comun` y lo rehace **entero cada día** (no se guarda). `porDefecto: false` = no se siembra si no se pide.
- `fijaExposicion: true` si la regla ya dice qué parte del dinero va en bolsa (60/40, banco central, apalancado…): entonces la capa común no la multiplica por `exposicion.base`.

## Opciones y futuros (`derivados/`)

Apagado de fábrica. **Con `derivados.activo` en `false` no hay `m.deriv` ni claves `derivados.*` en `m.p`**: en el motor se pregunta por `m.deriv`, nunca por el parámetro. Solo se enciende al crear el mundo.

- Al otro lado de todos los contratos está **la mesa** (`mesa(m)`), y en medio **la cámara** (`camara(m)`): son las dos últimas casillas de inversor, con `vivo = 0`. Quien recorra inversores sin mirar `vivo` tiene que parar en `nInversores(m)`.
  La mesa puede tener acciones **en negativo** (hasta un 2 % de la empresa). `saldo[camara] === m.deriv.fondo` después de cada paso, y `cuadre` lo comprueba.
- `derivadosComun.js` (reexportado por `mundo.js`): estado, posiciones, garantía, cobros y pagos, ruina y bipartición. En `derivados/`: `contratos` (salidas, splits, quiebras), `cotizacion` (volatilidad, sonrisa, Black 76), `mesa` (topes, subasta de volatilidad, cobertura, capital, quiebra),
  `camara` (pedidos, liquidación, impagos), `vista` (lo que ven las estrategias) y `derivados` (los tres pasos del día).
- Tres pasos en `dia.js`: `abrirDerivados` (tras los sucesos), `negociarDerivados` (antes de la subasta: ahí pone la mesa sus órdenes, `MOTIVO.COBERTURA`) y `cerrarDerivados` (tras el cierre). No gastan sorteos ni tocan un precio.
- **Qué vale cada cosa** (`w`, `cot`: céntimos enteros por contrato): `w[c]` es el valor al último cierre, y es con lo que están hechas las cuentas (`valor[i]`, `patrimonio`); `cot[c]`, el de esta mañana. En un futuro, `w` es el precio a plazo por el tamaño y la posición vale 0: se liquida cada noche.
- Quien mueva dinero entre un cliente y la mesa: `cobraCliente(m, i, x)` y `pagaCliente(m, i, x)`, nunca `mover` a pelo. Las posiciones, con `cambiarPosicion(d, i, c, q)`, y después `medirCliente(m, i)`.

**Una estrategia de derivados** lleva `derivados: true, porDefecto: false, matizable: false, fijaExposicion: true, apalanca: false`. A quien tenga contratos con una estrategia sin `derivados: true` se le cierran.

- `ctx.deriv` es `null` si están apagados, si aún no han abierto o si la mesa ha quebrado: hay que mirarlo siempre. No se guarda de un día a otro.
- `const c = ctx.deriv.buscar(u, DER.VENTA, 60, 0.9)`: el contrato más parecido (sesiones, precio pactado / precio de hoy), o −1. `u`: 0, el índice; `ctx.deriv.de(a)` da el de un activo y `ctx.deriv.activo(u)` al revés (−1, casilla vacía; hay `1 + 3·derivados.empresas`).
- Por contrato: `prima(c, 1)` lo que cuesta comprarlo y `prima(c, −1)` lo que dan por venderlo, `nocional`, `delta` (con signo), `sigma`, `quedan` (la de hoy cuenta), `garantia(c, signo)`, `precioPactado`. Por subyacente: `coste`, `ventaja` (> 0: conviene tener el fondo y vender el futuro) y `real` (volatilidad de un mes). Y `miedo`.
- `salida.contrato(c, objetivo, volLimite)`: la **posición** que quiere tener, con signo (0 = cerrar). No nombrar un contrato es dejarlo como está. `yo.tiene(c)`, `yo.contratos` (`{ n, c, pos }`) y `yo.valorContratos`, lo que ya hay.
- Un pedido insiste 5 sesiones y a menudo se hace a trozos, por los topes de la mesa: no vuelvas a pedir lo mismo en otro contrato si `yo.tiene` aún va por la mitad. Caben 8 contratos distintos y 4 pedidos. Se paga **al cierre** de hoy, no al precio que se ve. El día que vence no se hace nada: se deja vencer.
- Lo invertible en bolsa es `yo.patrimonio − yo.reserva`, y la reserva ya incluye la garantía, lo pedido y lo que valen sus opciones: los pesos se dicen sobre el resto.
- `m.deriv.rechazos` cuenta, por motivos (`RECHAZO`), los contratos pedidos y no hechos: lo primero que hay que mirar si una estrategia no opera.

## El registro (`registro/`)

```js
import { crearRegistro } from './js/motor/registro/registro.js';
const reg = crearRegistro(m, { modo: 'resumen' });     // 'completo' en la aplicación; 'resumen' en el laboratorio
for (…) avanzarDia(m, reg);
reg.serie('indices', 'global'); reg.x('indices'); reg.cierres(3); reg.serie('estrategias', 'rentNeta:momentum');
entradaAnalisis(reg, { empresas: true })               // registro/entrada.js: las series que pide el análisis
```

Solo lee: con registro y sin él, la huella es la misma. Saca todo el dinero en **euros**. Un canal nuevo es un fichero en `registro/canales/` y `npm run indices` (con `hay: (m) => …` si no siempre existe); las claves de cada canal, en `js/trabajador/LEEME.md`.
Quien haga desaparecer a un inversor anota `SUCESO.RUINA` con `{ inversor, casilla, causa, acciones }` **antes** de `bajaInversor`: `acciones` son los céntimos que valían las que se le quitan, y sin ellos la rentabilidad de su estrategia sale mal ese día.

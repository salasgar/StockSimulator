# El worker: qué se le puede pedir

La simulación entera vive en un Web Worker. La página nunca ve el mundo: manda mensajes y recibe series ya reducidas, tablas y fichas.

```js
const w = new Worker(new URL('js/trabajador/trabajador.js', document.baseURI), { type: 'module' });
w.postMessage({ tipo: 'crear', id: 1, parametros: { 'mundo.empresas': 30 }, semilla: 7 });
w.onmessage = ({ data }) => { /* { tipo: 'creado', id: 1, … } */ };
```

**Convenios.** Un mensaje con `id` recibe una respuesta con el mismo `id` (o `{ tipo: 'error', id, mensaje, pila }`). Dinero en **euros**, tipos y porcentajes en
**tanto por uno** (unidad `'%1'`: 0,03 = 3 %), PER en veces. `NaN` = no hay dato; un PER `Infinity` = no hay beneficios. El tiempo son **sesiones** (252 al año, 21 al mes,
63 al trimestre); el primer día es el 0. `estado.dia` es cuántas se han simulado: el último dato de las series es el de `dia − 1`. Las empresas se nombran por su
**`id`** (un número que no se reutiliza), los fondos por `'indice'` y `'equi'`, los inversores por su `id` y las estrategias por su **etiqueta** (`'momentum'`, `'mono#2'`).

## Mensajes

| tipo | datos | respuesta |
|---|---|---|
| `crear` | `parametros, semilla`, y si acaso `experimento, brazo` (se devuelven tal cual), `intervenciones: [{ anio \| dia, cambios }]`, `esconderRodaje` (el trabajador recorta lo que se pide con `desde` y los sucesos para que no se vea nada anterior al rodaje) | `creado` |
| `marcha`, `pausa` | | `estado` |
| `ritmo` | `diasPorSegundo` (0 = lo más deprisa que pueda). Se puede mandar antes de `crear` | — |
| `paso` | `dias`: avanza a toda velocidad, sin mirar el ritmo | `estado`, **al llegar** (o al pararse antes) |
| `paradas` | `{ dia, crash, quiebraBanco, extincion }`; lo que no se diga queda apagado. `quiebraBanco` = el Estado tiene que rescatarlo | — |
| `parametros` | `cambios` en caliente | `parametros { aplicados, reiniciar, avisos, parametros }`: los de `reiniciar` no se han aplicado |
| `suscribir` | `consultas: [...], cadaMs` (250). Con el mismo `id` se sustituye; sin consultas, se anula | `datos { suscripcion: true, dia, datos: [una por consulta] }` ahora y según avance |
| `consultar` | `consulta` o `consultas: [...]` | `datos { dia, datos }` (con `consultas`, un array) |
| `ficha` | `clase, clave` | `ficha { ficha }` |
| `seguir` | `inversor, activo` (8 como mucho): patrimonio a diario y todas sus operaciones | `seguidos { seguidos: [ids] }` |
| `contrafactual` | `desdeDia, hastaDia` (126 sesiones después), `cambios, replicas` (10) | `progreso { hechas, total }`… y `contrafactual` |
| `cancelar` | el `id` del contrafactual | `cancelado` |
| `guardar` | | `guardado { buffer, nombre, dia }` (`.bolsa`, comprimido, con todas las series) |
| `cargar` | `buffer` | `creado { cargado: true, … }` |
| `exportar` | `que`: `indices, banca, precios, estrategias, clasificacion, empresas, sucesos` (`formato`: `'csv'` o `'json'`) o `parametros` | `exportado { nombre, tipo, texto }` |
| `comprobar` | | `comprobado { huella, ok, errores, memoria, instantaneas }` |

`creado` trae `ocultoHasta` (día hasta el que se esconde, 0 si nada; se guarda en el `.bolsa`), `version` (compárala con la de `js/version.js`: si no coincide, hay módulos viejos en la caché), `dia, semilla, parametros` (todos), `avisos, cambios, empresas,
sectores, estrategias: [{ etiqueta, id, nombre, familia, descripcion, representa }], familias, motivos, canales` (las series que hay, con nombre y unidad). `crear` y `cargar` anulan las suscripciones.

Sin que nadie los pida llegan `estado` (4 por segundo: `dia, enMarcha, diasPorSegundo` medidos, `vivos, empresas, indice, variacion, variacionAnual, tipoInteres, inflacion,
motivoParada: null | { tipo: 'objetivo' | 'dia' | 'crash' | 'quiebraBanco' | 'extincion' | 'sinInversores' | 'error', … }`) y `sucesos { sucesos: [{ dia, tipo, … }], omitidos }` (quiebras,
salidas a bolsa, splits, ampliaciones, tipos, rescates, `crash`, `extincion`).

## Series: `{ serie, claves, desde, hasta, puntos, reduce }`

Respuesta: `{ x: Float64Array, y: { clave: Float32Array }, paso, unidades, nombres }`. Para la gráfica: `g.poner({ x: r.x, series: r.y })`. `desde` y `hasta` son días, los dos incluidos.

- **`puntos`**: cuántos caben (unos dos por píxel). Si hay más, se agrupan en cajas de `paso` sesiones: si todas las claves son valores a un día (precios, índices), quedan el mínimo y el
  máximo de cada caja, en su orden, y no se pierde ningún pico; si alguna es una suma (volumen, ventas), un punto por caja (las sumas se suman, de lo demás queda el último valor). Se fuerza con
  `reduce: 'minmax' | 'ultimo' | 'suma' | 'media'`. Pide aparte lo que quieras reducir de otra manera.
- **`*`** = todas: `'cuota:*'`, `'patrimonio:*'`.

| `serie` | claves (ejemplos) | qué es |
|---|---|---|
| `indices` | `global, total` (con dividendos), `equi, sector:energia, volumen, capitalizacion, per, per10, dividendo, amplitud, sobreMedia, volatilidad, concentracion, valorR, valorN, empresas` | el mercado, a diario |
| `empresas` | `cierre:3, volumen:3, per:3, cierre:indice` | cada empresa, a diario. Ajustado por splits; `ajuste: 'dividendos'` o `'ninguno'` |
| `fundamentales` | `capitalizacion:3, bpa:3, dpa:3, valorR:3, valorN:3, pvc:3, roe:3, deuda:3, beta:3, peso:3`… | a fin de mes |
| `accionariado` | `parte:momentum:3, parte:*:3` | de quién es cada empresa, a fin de mes (suman 1; hay también `fondo-indice, fondo-equi, creador, real, banco, central`) |
| `estrategias` | `inversores:e, patrimonio:e, cuota:e, indice:e` (valor de 1000 € en su «fondo»), `indiceBruto:e` (antes de costes), `flujo, costes, nacimientos, muertes, mutaEntra, mutaSale, efectivo, deuda` | a diario |
| `familias` | `patrimonio:valor, cuota:*, inversores:*, ventas:tendencia, ventas:tendencia:STOP` | lo mismo, sumado por familias |
| `flujos` | `compras:momentum:SENAL, ventas:fondos:FONDO` | importes por grupo y motivo. Grupos: las estrategias, `fondos, empresas, central, real`. No sumes `fondos` a los inversores: es su mismo dinero |
| `genes` | `p10:momentum:periodo, p50:…, p90:…, media:…, media:mono:testigo1` y, si la simulación empezó con el crédito abierto a todos, `media:mono:apalancamiento` (en veces) | a fin de mes |
| `banca` | `tipo, tipoLargo, tipoNeutral, inflacion, brecha, credito, creditoMargen, prestamos, depositos, enDescubierto, embargados, forzosas, perdidas, ayudas, cajaBanco` (su capital), `compraCentral, carteraCentral`… | a diario |
| `derivados` | `miedo, real21, prima, iv80…iv110, coste, futuro, volumenFuturos/Compra/Venta, abiertosFuturos/Compra/Venta, putcall, delta, gamma, vega, capital, fondo, coberturaCompra, coberturaVenta, impagos, recortado, puesto, quiebras, resultado:momentum, primas:momentum` | a diario, **solo si la simulación nació con derivados** (mira `info.canales`). Volúmenes y contratos abiertos, en partes de la bolsa. `NaN` mientras el mercado está cerrado. `gamma` < 0: la mesa, al cubrirse, compra cuando sube y vende cuando baja. `impagos`, `recortado`, `puesto`, `quiebras`, `resultado` y `primas` son acumulados desde que abrió |
| `metales` | `oro:precio, oro:ref, oro:volumen, oro:inversores, oro:parte, oro:deFuera, oro:fuera, oro:minado, oro:consumido, oro:custodia, oro:profundidad` (y lo mismo con `plata:`), `relacion, tipoReal` | a diario, también en el modo resumen, **solo si la simulación nació con algún metal** (y solo los encendidos). Precios y custodia en euros; cantidades en onzas. `ref`: lo que valdría si los inversores de aquí no tuvieran ninguno (**no lo ve ninguna estrategia**). `parte`: lo que vale su metal sobre lo de todos los inversores; `deFuera`: parte del metal que tiene el resto del mundo; `fuera`: lo que vende hoy (en negativo, compra); `profundidad`: lo de fuera a precio `ref` sobre la bolsa. Quién tiene metal por estrategia: el canal `accionariado` |
| `inversor` | `[5, 17]` | patrimonio a fin de mes, y a diario desde que se le sigue. Cada uno con su propia x: `xDe[5]` |

**Velas:** `{ serie: 'velas', quien: 3 | 'indice' | 'global' | 'sector:energia', periodo: 'semana' | 'mes' | 'trimestre' | 'anio', desde, hasta, puntos, ajuste }` → `{ x, desde, y: { a, max, min, c, v }, periodo,
paso, unidad, nombre }`. Si no caben en `puntos`, sale el periodo siguiente: mira `periodo`. `x` es el último día de cada vela y `desde`, el primero. Con una subasta al día no hay vela diaria: a diario, línea.

## Tablas: `{ lista, … }`

| `lista` | opciones | qué devuelve |
|---|---|---|
| `empresas` | `mini: 40` (puntos de una minigráfica del último año), `quebradas: true` | `{ dia, filas, fondos }`: precio, `variacion: { d1, d5, d21, d63, d252, d1260 }`, capitalización, PER, dividendo… |
| `estrategias` | `desde, hasta` | `{ filas, indice }`: inversores, cuota, `rentabilidad` anual, `brutaAnual, volatilidad, caidaMaxima, ventaja` (media anual del logaritmo menos la del índice con dividendos), ruinas, costes. **Es una sola simulación: no dice qué estrategia es mejor** |
| `inversores` | `orden: 'ricos' \| 'pobres' \| 'antiguos' \| 'nuevos' \| 'arruinados' \| 'azar', estrategia, linaje, limite` | `{ total, filas }` |
| `sucesos` | `tipos, empresa, inversor, desde, hasta, limite` | del más nuevo al más viejo; sin `tipos` no salen ruinas, nacimientos, márgenes, embargos, ni los `vencimiento` e `impago` de los derivados |
| `genes` | `genes: ['periodo', 'nervio'], estrategia` | un valor por inversor vivo, para histogramas y dispersiones, con `patrimonio, estr` y `definiciones` |
| `genealogia` | `vivas: true, linaje` | columnas `id, padre, linaje, estr, nace, muere, causa, maximo` |
| `resultados` | `empresa, limite` | cuentas trimestrales publicadas |
| `derivados` | | `{ hay: false }` si no los hay. Si no: `{ abierto, abreDia, porQuiebra, miedo, bolsa, volumenBolsa, subyacentes: [{ u, id, nombre, simbolo, precio, sigma, coste }], contratos: [{ c, u, subyacente, simbolo, tipo: 'futuro' \| 'compra' \| 'venta', vence, quedan, precioPactado, tamano, prima, compra, vende, sigma, delta, abiertos, neto, volumen }], mesa: { capital, objetivo, delta, gamma, vega, coberturaHoy, quiebras, ultimaQuiebra, puesto, devuelto }, camara: { fondo, impagos, cuantosImpagos, adelantos, recortado }, resultados: [{ estrategia, inversores, primas, resultado }] }`. `prima`, `compra` y `vende`, por contrato entero (dividir entre `tamano` para verlo por acción) |
| `metales` | `desde` (para los crashes; sin él, todo) | `{ hay: false }` si no los hay. Si no: `{ dia, metales: [{ cual: 'oro' \| 'plata', a, nombre, simbolo, precio, ref, relacion, onzasInversores, onzasFuera, parteInversores, custodiaAnual, custodiaOnza }], quien: [{ estrategia, oro, plata }]` (euros), `crashes: [{ pico, suelo, bolsa, oro: { rend, fuera, dentro }, plata }] }`: lo de `metalesEnCrashes`, con los días absolutos; `fuera` y `dentro`, en logaritmo |
| `instantaneas` | | días desde los que se puede lanzar un contrafactual sin repetir mucho |
| `entrada` | `desde, hasta, empresas: true` | la entrada de las funciones de `js/motor/analisis/`, que son puras y se pueden llamar en la página (ver `js/motor/registro/entrada.js`). Pide solo el tramo que haga falta |

## Fichas: `{ tipo: 'ficha', clase, clave }`

- `empresa` (id, `'indice'` o `'equi'`): lo de la tabla más `cuentas, valor, accionistas` (los 10 mayores), `resultados, sucesos`. De una quebrada quedan nombre, fechas, resultados y sucesos.
- `inversor` (id): `patrimonio, efectivo, deuda, gastoMensual, mesesDeColchon, diasEnDescubierto, embargado, puestoPorRiqueza: { puesto, de }, cartera: [{ nombre, peso, coste, ganancia, porque }], genes: [{ nombre, ayuda, valor, media, min,
  max, escala, comun }], apalancamiento: { hoy, garantia, maximo, quiere }` (en veces; `quiere: null` si no se endeuda por su cuenta), `enLlamada, llamadasMargen, ultimaLlamada, operaciones` (32 últimas; todas, si se le sigue), `padre, hijas, hermanas`. Si ya no vive: `vive: false`, `muere, causa`. Con derivados, además `contratos: [{ c, u, subyacente, simbolo, tipo, vence, quedan, precioPactado, tamano, posicion, valor }], garantia, debeCamara`; su `patrimonio` ya cuenta lo que valen sus opciones. Con metales, `metales: [{ cual, onzas, valor, parte, custodiaMes }]`; en la cartera, el metal lleva `id: 'oro'` o `'plata'`, y en las operaciones, `activo: 'oro'` o `'plata'`.
- `estrategia` (etiqueta): textos, genes, cartera conjunta y sus 5 más ricos.
- `banco`: `balance: { prestamos, creditoMargen, descubiertos, depositos, capital }, solvencia, beneficioPorMes, embargados`, su cotización y `credito: { quien, activoParaTodos, maximo, interes, endeudados, quieren, mediaVeces, sobreBolsa, topeSobreBolsa, llamadasUltimoAnio, arruinadosConDeuda, perdidoConArruinados }`. `central`: tipos, inflación, `modo, mandos, movimientos`, cartera.

## Contrafactual: ¿habría pasado sin…?

`{ tipo: 'contrafactual', id, desdeDia, cambios: { 'contrafactual.congelarTipo': true }, replicas: 10 }` vuelve a `desdeDia` y sortea de nuevo el futuro 10 veces, con y sin el cambio y con los mismos sorteos en cada
pareja. Responde `{ x, con: [10 series], sin: [10], real, crashCon: [bool], crashSin, p1, p0, intervalo1, intervalo0, diferencia, intervaloDiferencia, atribuible, intervaloAtribuible, malaSuerte }`: series del índice (1000 el
primer punto), `p1` = fracción con crash (−20 % en 42 sesiones) sin tocar nada, `p0` = con el cambio, `atribuible = 1 − p0/p1`. Con 10 réplicas es **orientativo**: enseña los intervalos. Los mecanismos que se pueden quitar son los
parámetros `contrafactual.*` (`congelarTipo, congelarCredito, anularStops, pararFomo, sinQuiebras`). Va en otro worker y no para la simulación. Después de `cargar` un archivo solo se puede volver hasta el día en que se guardó.

El laboratorio puede llamar a `contrafactual()` de `contrafactual.js` directamente desde Node, con una instantánea de `serializar(m)`.

## Pruebas

`tests/registro/trabajador.test.js` (en Node, sin worker) y `node tests/registro/navegador.mjs` (en Chrome: misma huella que Node). Sin `page.route` de Playwright: impide abrir el segundo worker.

# La interfaz y cómo se le añade una vista

`index.html` → `js/ui/app.js` (arranque), `cliente.js` (el worker), `controles.js` (cabecera y piezas), `panel.js` (reglas),
`archivos.js`, `rutas.js` (dirección), `historial.js` (entradas del navegador), `estado.js` (tema y preferencias). Gráficas: `graficas/LEEME.md`. Datos: `../trabajador/LEEME.md`.

## Añadir una vista sin tocar ningún fichero compartido

1. Un fichero `js/ui/vistas/<id>.js` con `export default {…}` (abajo).
2. `npm run indices` (reescribe `vistas/INDICE.js`; es generado: nunca se edita a mano) y comitear tu fichero y el índice.
3. Si necesitas estilos, tu propio CSS y `estilos: 'css/vistas-xxx.css'` en la vista (la app lo carga sola).

Nada más: la pestaña, la barra del móvil, la dirección y los botones de bienvenida salen solos.

**Cuidado: todo `.js` que haya directamente en `js/ui/vistas/` se toma por una vista.** Los ficheros auxiliares van en una
subcarpeta (`js/ui/vistas/mercado/tabla.js`), que el índice no mira. Y el fichero de la vista no toca el DOM al cargarse
(solo dentro de `montar`): `tests/ui/armazon.test.js` los importa en Node. No dejes en `vistas/` un fichero a medias: un
solo `import` roto deja la aplicación sin las demás.

```js
export default {
  id: 'empresa', nombre: 'Empresa', orden: 2,      // mercado 1, empresa 2, estrategias 3, evolucion 4, inversor 5, banca 6, crashes 7, realismo 8, experimentos 9
  icono: 'M4 20V6h16v14M9 10h2M13 10h2',           // el `d` de un <path> de 24×24, solo trazo
  estilos: 'css/vistas-mercado.css',                // opcional; ruta desde la raíz, sin «/» delante
  montar(cont, cliente) {},                         // cont: <main> vacío (flex en columna, con hueco entre hijos)
  desmontar() {},                                   // destruye tus gráficas (g.destruir()) y temporizadores
};
```

`montar` se llama siempre con una simulación ya creada (`cliente.info` existe), quizá en el día 0 (series vacías: aguántalo).
Al reiniciar, cargar o cambiar de experimento la app hace `desmontar()` y `montar()` otra vez: no guardes en el módulo nada
de la simulación. Al desmontar se anulan solas las suscripciones, los `al(…)` y los contrafactuales, y se vacía `cont`.

## `cliente` (el de la vista)

| | |
|---|---|
| `info` | la respuesta `creado`: `semilla, parametros, empresas, sectores, estrategias, familias, motivos, canales`. La lista de empresas es la del momento de crear: para la de hoy, `lista('empresas')` |
| `estado` | el último `estado` (`dia, enMarcha, vivos, indice, tipoInteres…`); puede ser `null` |
| `suscribir(consultas, fn, { cadaMs })` | `fn(datos, dia)`; `datos` **siempre es un array**, en el orden de las consultas (series, `{lista}` o `{ficha, clave}`). Devuelve `{ cambiar(consultas), parar() }`. Es la forma normal de pintar: llega al momento y cada vez que avanza |
| `consultar(c)`, `lista(nombre, ops)`, `ficha(clase, clave)` | promesas, una sola vez |
| `al(tipo, fn)` | `'estado'`, `'sucesos'`, `'parametros'` |
| `seguir(id)`, `exportar(que, formato)`, `marcha()`, `pausa()`, `paso(dias)`, `parametros(cambios)` | como en el worker. Para cambios de reglas del usuario, `cambiarReglas(cambios)` o `abrirPanel()`: los que se hagan con `parametros` no quedan en el enlace |
| `contrafactual(op, alProgreso)` | `{ promesa, cancelar() }`; la promesa da `null` si se cancela |
| `params` | los parámetros de la dirección que son tuyos (`{ e: '3', rango: '20-25' }`), en texto |
| `fijar({ e: 7 })` | anota el estado de la vista en la dirección (para compartir), sin remontar. No uses las claves `exp, brazo, semilla, p, comp, int, dia, auto, rodaje, vista` |
| `ir('empresa', { e: 7 })` | cambia de vista (queda en el historial). `vistas` = `[{ id, nombre }]` de las que existen: no enlaces a una que no esté |
| `simular({ exp, brazo, semilla, propios, composicion }, { seguir, hastaDia })` | simulación nueva desde el día 0 (la vista se desmonta y se vuelve a montar). `exp` es el `id` o la carpeta de `experimentos/indice.json`; la app lee su `experimento.json` (`base`, `poblacion`, `brazos[].cambios`, `intervenciones`; las claves son las de `PARAMETROS`) |
| `abrirPanel()`, `avisar(texto)`, `alSalir(fn)` | el panel de reglas, un aviso flotante, algo que hacer al desmontar |

Sin experimento, la app enciende `evolucion.rescate` (`DE_LA_APP` en `rutas.js`).

## Piezas

De `../controles.js`: `h(etiqueta, atributos, …hijos)`, `boton(texto, fn, atributos)`, `seleccion(etiqueta, opciones, valor, fn)`,
`segmentado(etiqueta, opciones, valor, fn)`, `dialogo(titulo, clase, …contenido)`, `avisar`. De `../formato.js`: números, dinero y fechas.
Clases de `css/componentes.css`: `tarjeta`, `explica`, `cifras` (un `<dl>` con `<div><dt><dd>`), `desplazable` + `tabla`,
`fila-botones`, `segmentado`, `boton`, `boton-primario`, `campo`, `etiqueta`, `punto` (color de familia: `var(--fam-<familia>)`).
De `css/disposicion.css`: `rejilla-2` (dos columnas desde 1.100 px; `.ancha` ocupa las dos).

Textos y cifras: `h()` y las gráficas ponen solos un espacio duro entre la cifra y su `%` o `€` (`pegarUnidades`). El color de subida o
bajada se pide con `claseCambio(v, decimales)`, que no colorea lo que se lee como 0,0. Las etiquetas internas (`valor-intrinseco`, `crashesDecada`)
no se enseñan nunca: los nombres salen de `cliente.info.estrategias` y de `vistas/experimentos/medidas.js` (`medida(clave)`; una medida
nueva en los resúmenes necesita ahí su nombre, y `tests/ui/vistas-crashes.test.js` falla si no lo tiene).
Tablas de varias columnas en el móvil: `tablaSimple(columnas, filas, { apilada: true })` (`vistas/crashes/comun.js`) convierte cada fila en una ficha;
la primera columna es el título, y si no tiene nombre (un icono), el título es la segunda.

Experimentos: la vista enseña `experimento.json`, `descripcion.md` si existe (títulos, listas, tablas, negrita y enlaces: `vistas/experimentos/markdown.js`)
y `resultados.json`. Realismo: qué hechos vienen de fuera está en `DE_FUERA` (`vistas/crashes/realismo-calculos.js`); si cambia el modelo, hay que revisarlo
con el apartado 13 de `ESPECIFICACION.md`.

Móvil desde 360 px: nada de desplazamiento horizontal de la página (las tablas anchas, dentro de `.desplazable`). Rutas
**siempre relativas** (se publica en una subcarpeta). Texto de usuario y nombres entran con `h()` o `textContent`, no con `innerHTML`.

## Pruebas

`node tests/navegador/humo.mjs [--salida carpeta] [--url dirección]` recorre **todas las vistas del índice** en 1280 y 390 px,
claro y oscuro, falla con cualquier error de consola o desplazamiento horizontal y deja una captura de cada una. No hay que tocarlo.
Para una prueba, `#auto=0` evita que arranque sola y `document.documentElement.dataset.listo` dice que ha arrancado.

## El rodaje

Los primeros `evolucion.rodaje` años (5) se simulan al crear la bolsa sin enseñarlos: una tarjeta con barra («Preparando la bolsa») y después un aviso con «Enseñarlos». Las vistas, el ranking y los crashes empiezan en el año 6. La numeración de días y la fecha de la cabecera siguen siendo las de siempre (el año 6 es el año 6). La clave de enlace `rodaje=1` y la casilla «Enseñar también los años de rodaje» del panel lo muestran todo; la preferencia se recuerda en el navegador salvo que el enlace diga otra cosa. `auto&dia=N` cuenta días desde el principio, rodaje incluido, así que el mismo enlace da la misma bolsa con o sin rodaje visible. Al ocultar la pestaña la simulación se pausa; en el móvil además se guarda en el navegador.

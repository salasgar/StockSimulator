# Biblioteca de gráficas

Canvas propio, sin dependencias. Todo se importa de `js/ui/graficas/graficas.js`; los números y fechas, de
`js/ui/formato.js`. Necesita `css/base.css` (variables del tema y estilo de `.gr`). La demostración con todas las
gráficas es `demo-graficas.html`, y su humo, `node tests/navegador/graficas.humo.mjs [--salida carpeta]`.

Reglas que ya cumple la biblioteca y que una vista no debe romper:

- **Color por entidad, nunca por puesto.** Sin `color`, una serie toma `--serie-k` según su posición en la lista de
  `series` (fija aunque se oculten otras). Las familias de estrategias usan siempre `--fam-<familia>`
  (`azar, indexada, valor, crecimiento, tendencia, contraria, factores, otras`). No hay 9.º color: lo que pase de 8 va a
  «Otras» o a otra gráfica.
- **Un eje Y por panel.** Dos magnitudes distintas van en dos paneles, nunca en dos ejes. `eje: 'der'` solo cambia el
  lado de las etiquetas.
- **Sube/baja** usan `--sube` y `--baja`, y además se distinguen sin color (vela hueca/rellena, signo «+/−» en el texto).
- **Texto en tinta, nunca del color de la serie.** Leyenda siempre con 2 series o más; tabla siempre (botón «Tabla»).
- Solo se dibuja en `requestAnimationFrame` y si está a la vista; el cambio de tema (`<html data-tema>` o el del
  sistema) redibuja todas solo.

## `crearGrafica(contenedor, opciones)` — series temporales en paneles alineados

```js
const g = crearGrafica(cont, {
  titulo: 'Hidrovia', descripcion: 'texto bajo la gráfica', alto: 420,   // px de la zona de dibujo (o CSS .gr-zona)
  paneles: [
    { id: 'precio', alto: 3, escala: 'log', formato: 'dinero', titulo: 'Precio', eje: 'der' },
    { id: 'volumen', alto: 1, formato: 'compacto', titulo: 'Volumen' },
  ],
  series: [
    { id: 'cierre', panel: 'precio', tipo: 'linea', nombre: 'Cierre', color: '--serie-1', rotular: true },
    { id: 'mm200', panel: 'precio', tipo: 'linea', nombre: 'Media 200', grosor: 1.5, discontinua: false },
    { id: 'vol', panel: 'volumen', tipo: 'barras', nombre: 'Volumen', color: '--tinta-apagada', leyenda: false },
  ],
  marcas: [{ dia: 1300, tipo: 'opv', icono: '+', texto: 'OPV de Hidrovia', color: '--serie-2' }],
  franjas: [{ desde: 2770, hasta: 2800, clase: 'crash' /* 'burbuja' | 'recesion' | otra */, texto: 'Crash del año 11' }],
  grupo: 'tiempo',                         // misma cadena = mismo cursor y mismo zoom
  alPedir(desde, hasta, puntos) {},        // zoom o desplazamiento (150 ms de calma): pedir datos de ese tramo
  alPulsar(dia, serieId) {},               // clic, toque o Intro sobre un día
  ejeX: 'tiempo' /* o 'numero' */, formatoX: undefined,   // con 'numero', formato de `formatear`
  botones: true,                           // «Todo», «PNG», «Tabla»
});
g.poner({ x: sesiones, series: { cierre: Float64Array, mm200: [...], vol: [...] } });
```

- **Tipos**: `linea`, `area` (velo del 10 % desde 0), `barras` (`signo: true` → positivas «sube», negativas «baja»),
  `apilada` (en el orden de la lista; con `apilado: '100'` en el panel, en proporción), `banda`
  (`{ x?, inf, sup, y? }`: franja entre percentiles y mediana opcional) y `velas` (`{ x, a, max, min, c }`).
- **Datos**: cada serie es un array alineado con `x` o un objeto con su propio `x` (las velas semanales tienen el suyo).
  `NaN` = hueco. Crecientes en `x`. Las velas se hacen fuera (DISENO §1: semanales, mensuales o trimestrales con los
  cierres diarios; el registro las da).
- **Escalas del panel**: `'lineal'` (por defecto; `cero: true` obliga a incluir el 0; `min`, `max` fijos),
  `'log'` y `'porcentaje'` (variación desde el primer valor visible de cada serie: «base 100 en el inicio visible»).
- **Formatos** (`formato` del panel; mandan en ejes, rótulo y tabla): `'numero'`, `'compacto'`, `'dinero'` (céntimos),
  `'euros'`, `'porcentaje'` (tanto por uno), `'variacion'` (con signo) o una función `(v, paso) → texto`.
- **Métodos**: `poner(datos)` (si el usuario estaba viendo el final, lo sigue al llegar datos nuevos),
  `rango(desde, hasta)` / `rango()`, `todo()`, `escala(panelId, escala)`, `opciones({ ...cambios })`,
  `cursor(dia | null)`, `png()` → Promise<Blob>, `descargarPng(nombre?)`, `tabla()` → `<table>`,
  `mostrarTabla(bool?)`, `redibujar()`, `destruir()`, `raiz`, `msDibujo` (ms del último dibujo).
- **Manos**: rueda o pellizco = zoom (desplazamiento horizontal del panel táctil = mover); arrastrar = mover; doble clic
  o doble toque = todo; teclado con el foco en la gráfica: ← → cursor (Mayús: de 10 en 10), ↑ ↓ + − zoom, Re Pág/Av
  Pág, Inicio/Fin, 0 = todo, Intro = pulsar, Esc. La leyenda es pulsable: oculta o muestra series.
- **Rendimiento** medido: 50 400 puntos en una serie, 2-4 ms por dibujo (reducción mínimo-máximo por píxel; el cursor va
  en un lienzo aparte y no redibuja los datos).

## Las demás

Todas devuelven `{ raiz, poner(datos), png(), descargarPng(), tabla(), mostrarTabla(), destruir() }` y aceptan
`titulo`, `descripcion`, `alto`, `alPulsar(objeto)` y `botones`.

| Función | Datos de `poner` | Opciones propias |
|---|---|---|
| `crearDispersion` | `{ x, y, grupo?, valor?, tam?, etiqueta? }` (arrays) | `ejeX`/`ejeY: { nombre, escala, formato, min, max, cero }`, `grupos: [{ id, nombre, color }]`, `nombreValor`, `formatoValor` (con `valor`, color de un tono de claro a oscuro) |
| `crearCalor` | `{ valores, filas?, columnas? }` (por filas) | `filas`, `columnas`, `formato`, `divergente` (por defecto; negativo rojo, positivo azul), `centro`, `invertir` |
| `crearMapaMercado` | `{ items: [{ id, nombre, grupo, valor, cambio }], grupos: { id: nombre } }` | `limite` (variación que satura el color, 0,05), `formato` del valor (`'dinero'`) |
| `crearHistograma` | `{ valores, min?, max? }` | `cubos`, `formato` del eje X, `nombreX`, `curva` (normal con la misma media y desviación), `logY` |
| `crearArbol` | `{ nodos: [{ id, padre, nace, muere, patrimonio, familia?, color?, nombre? }], hoy }` | `plegar` (ramas extinguidas, por defecto sí), `formato` |
| `minigrafica(valores, { ancho, alto, color, etiqueta })` | — | devuelve un `<canvas>` para meter en una celda |

Funciones puras que se pueden usar aparte: `cuadricular(valores, rect)` (treemap), `disponerArbol(nodos)`,
`formatear(v, formato, paso)`, `colorCalor(tema, t, divergente)`.

## Colores (validados con la skill `dataviz` el 27-12-2026)

Las 8 familias, en claro y en oscuro, pasan todas las comprobaciones con pares contiguos. En claro, `valor`,
`crecimiento` y `tendencia` quedan por debajo de 3:1 contra el fondo: por eso toda gráfica lleva leyenda y tabla.
**Con más de 3 grupos en una dispersión** (todos los pares a la vista) los colores no bastan a todos los daltónicos:
la leyenda pulsable permite aislar grupos; si la vista depende de distinguirlos, que muestre 3 o menos a la vez.
`--sube`/`--baja` (verde azulado y rojo) también pasan; el rojo y el verde puros no.

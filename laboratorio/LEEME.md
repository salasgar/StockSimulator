# El laboratorio: guía de una página

Node, desde la raíz del repositorio. Antes de lanzar nada largo, mira si hay otros lotes: `pgrep -fl laboratorio/`.

## Lanzar un experimento

```
node laboratorio/lote.mjs --experimento 03                     # la carpeta experimentos/03-*/ (o la ruta a su experimento.json)
node laboratorio/lote.mjs --experimento 03 --semillas 1-20 --anios 50 --procesos 2
node laboratorio/agregar.mjs --experimento 03                  # rehace resultados.json con lo que haya (con las mismas --semillas y --anios)
npm run indices                                                # tras añadir un experimento.json o su primer resultados.json
```

Otras opciones: `--calentamiento 5`, `--brazos a,b` (no escribe resultados.json), `--max-sims n`, `--sin-agregar`, `--salidas carpeta`.

- **Reanudable:** repite la misma orden. Cada simulación es un JSON en `laboratorio/salidas/<carpeta>/<brazo>-s<semilla>.json` con su huella (código
  de `js/motor/`, parámetros completos, semilla, años, rodaje, intervenciones y b0). Si coincide, se salta; si no, se rehace. Un corte (Ctrl-C,
  `kill`, apagón) solo pierde lo que estaba a medias. Un cerrojo impide dos lotes iguales a la vez.
- **Versiones:** al empezar se copia `js/motor/` a `salidas/.motor/<huella>/` y el lote entero corre con esa copia. Editar el motor a mitad no mezcla
  nada; al reanudar con otro código (aunque sea un comentario) **se repite todo**. `agregar` se niega a juntar salidas de dos códigos, y marca
  `codigoDistinto` si las salidas no son del motor de ahora.
- **Procesos:** 2 por defecto; como mucho 5 simulaciones en todo el ordenador, contando las de otros lotes (espera). Prioridad 10. Con carga > 12 no añade, pero uno corre siempre.
- `resultados.json` (va a git, ≤ 100 KB) solo se escribe al completar el lote. Sin fechas: mismas salidas, mismo fichero.

## experimento.json

```json
{ "id": "03-tipos", "titulo": "…", "pregunta": "…", "hipotesis": "…", "version": 1,
  "base": { "mundo.inversores": 1000, "mundo.empresas": 40 },
  "poblacion": { "mono": 1, "momentum": 1 },
  "brazos": [ { "id": "control", "nombre": "Regla normal", "cambios": {} },
              { "id": "sin-moda", "nombre": "Sin moda", "cambios": { "moda.F": 0 } } ],
  "intervenciones": [ { "anio": 20, "cambios": { "moda.F": 2 } } ],
  "semillas": 20, "anios": 50, "calentamiento": 5,
  "medidas": ["crashesDecada", "perP90", "estrategias.momentum.ventaja"], "principal": "crashesDecada" }
```

- `brazos[0]` (o el de `"control"`) es el de referencia. Un brazo puede llevar su propia `poblacion` e `intervenciones`. `poblacion` es `mundo.composicion`; sin ella, todas las estrategias.
- `semillas`: un número n (1 a n), una lista o `"1-4,9"`. Todos los brazos usan **las mismas**, y `diferencias` se calcula semilla a semilla.
- `anios` son los útiles; antes van `calentamiento` (si falta, `evolucion.rodaje`). El `anio` de una intervención cuenta desde el día 0, rodaje incluido (como en la app).
- `b0` (burbujas): un número, o `"control"` / id de un brazo: ese brazo se corre antes una vez con su propia mediana (`_ref-*.json`) y la mediana de sus b0 vale para todos, él incluido.
- `ligaMonos`: id del brazo cuyos monos ponen el listón de `comparacion[].superaMonos`.
- Nombres de las medidas: los de `medidas` (`analisis/hechos.js`) sin prefijo; `recuento.crashes`, `burbujas.x`, `contexto.tipo`, `numeroEfectivo.final`,
  `estrategias.<etiqueta>.<columna>`, `cuota.<etiqueta>.<parte>`. Las que no existan salen en `desconocidas`.

`resultados.json`: `brazos[]` con `medidas` (media, mediana e intervalo del 95 % de la media; las declaradas y la principal, además `valores` por semilla en el orden de
`semillas`), `hechos`, `columnas` + `estrategias: { etiqueta: [[media, bajo, alto], …] }`, `comparacion` (ventaja: p de Holm, liga de monos) y `cuota: [total, ventaja,
fuga, mutación, ruina]`; `diferencias[]` (brazo − control: media, intervalo, p, `aFavor`). Si no cabe, recorta y lo dice en `recortado` (1-4). El detalle está siempre en las salidas.

## Calibrar

```
node laboratorio/calibrar.mjs --nombre r1 --parametros exposicion.base:0.6:1,creador.impacto:1:5 --puntos 30 --semillas 1-4 --anios 20
node laboratorio/calibrar.mjs --nombre final --puntos 0 --semillas 1-8 --anios 40 --informe datos/realismo.json
```

- Hipercubo latino. `p000` es siempre el punto actual. Sin `:min:max`, los límites del parámetro. `--base '{"clave":valor}'` fija otros; `--semilla-diseno` cambia el dibujo;
  `--config fichero.json` lleva las mismas claves. Una ronda nueva, con otro `--nombre`.
- Puntúa **solo** los hechos 1-9, 14 y 15 contra `datos/referencia-real.json` (0 = todo dentro del rango real); los demás salen en `comprobacion`. Menor es mejor.
- No calcula nada sobre estrategias. Salida: `laboratorio/salidas/calibrar-<nombre>/clasificacion.json` (todos los puntos, con mediana y rango de cada hecho).
- `--informe` guarda la tabla de `p000` (o del mejor, si no está). Reanudable como un lote. No escribe en `js/motor/`: los valores se cambian a mano.

## Cuánto cuesta

`node laboratorio/velocidad.mjs` (una simulación, ms por año). Medido el 27-12 con el modelo calibrado (versión 4), 1000 × 40, en un portátil M3 con otros programas trabajando (carga 5-15):
**un punto de 8 semillas × (40 + 5) años = 190-245 s de CPU, unos 100 s de reloj con 2 procesos** (22-32 s por simulación).

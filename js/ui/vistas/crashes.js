// Vista «Crashes»: todas las caídas, qué pasó en cada una (asociaciones) y, con el contrafactual, qué mecanismo las causa de verdad.
import { h, boton, seleccion, segmentado } from '../controles.js';
import { crearGrafica } from '../graficas/graficas.js';
import { fecha, fechaCorta, anio, numero, porcentaje, puntos, duracion } from '../formato.js';
import { detectarCaidas } from '../../motor/analisis/crashes.js';
import { explicarCrash } from '../../motor/analisis/explicar.js';
import { analizarBurbujas } from '../../motor/analisis/burbujas.js';
import { explica, seccion, barras, tablaSimple, primerDia, ejeDias, alAvanzar, bandaDe } from './crashes/comun.js';
import { TIPOS, listaCaidas, ganadoresPerdedores, cascada, conNombres, ventasEnFilas, ESTADO_PREVIO, mecanismosPosibles, ventanaContrafactual } from './crashes/calculos.js';

const FILTROS = [{ valor: 'crash', nombre: 'Crashes' }, { valor: 'bajista', nombre: '+ bajistas' }, { valor: 'sector', nombre: '+ sectores' }, { valor: 'correccion', nombre: 'Todas' }];
const TIPOS_DE = { crash: ['crash'], bajista: ['crash', 'bajista'], sector: ['crash', 'bajista', 'sector'], correccion: ['crash', 'bajista', 'sector', 'correccion'] };
const GLOSARIO = [['Crash', 'La bolsa pierde el 20 % o más en 42 sesiones (unos dos meses) o menos.'], ['Mercado bajista', 'Caída del 20 % desde un máximo, hasta que se sube otro 20 % desde el mínimo.'],
  ['Corrección', 'Lo mismo, pero con el 10 %.'], ['Un sector', 'Cae el índice de un sector (por ejemplo, la energía) sin que cayera el de toda la bolsa.']];

let sesion = null;

export default {
  id: 'crashes', nombre: 'Crashes', orden: 7,
  icono: 'M3 6l6 6 4-4 8 8M21 11v5h-5',
  estilos: 'css/vistas-crashes.css',
  montar(cont, cliente) {
    const s = sesion = { grafs: [], vivo: true, e: null, cliente };
    const info = cliente.info, rodaje = info.parametros['evolucion.rodaje'] ?? 0;
    let filtro = FILTROS.some((f) => f.valor === cliente.params.f) ? cliente.params.f : 'crash', elegido = cliente.params.c || null;
    const cuerpo = h('div', { class: 'cr-bloque' }), detalle = h('div', { class: 'cr-bloque' });
    cont.append(h('div', {}, h('h2', {}, '¿Por qué se cae la bolsa?'),
      explica('Una caída fuerte puede tener varias causas a la vez. Aquí se ve cuándo ha pasado, qué estaba pasando a la vez y, para comprobar si algo la causó de verdad, se vuelve atrás y se repite el futuro sin ese mecanismo.')),
    h('p', { class: 'cr-rotulo', role: 'note' }, h('strong', {}, 'Asociación, no causa. '), 'Lo que se cuenta debajo de cada crash es lo que ocurrió a la vez. Para saber qué lo provocó, usa «¿Y si…?» al final.'),
    cuerpo, detalle,
    h('details', { class: 'cr-glosario' }, h('summary', {}, 'Qué es cada tipo de caída'), h('dl', {}, GLOSARIO.map(([t, d]) => [h('dt', {}, t), h('dd', {}, d)]))));

    const pintar = (e) => {
      s.e = e; s.grafs.forEach((g) => g.destruir()); s.grafs = [];
      cuerpo.replaceChildren();
      if (e.dias < 63) { cuerpo.append(explica('Todavía no ha pasado el tiempo suficiente para hablar de caídas. Dale a «reproducir» y vuelve.')); detalle.replaceChildren(); return; }
      const caidas = detectarCaidas(e), bur = analizarBurbujas(e), hoy = cliente.estado?.dia ?? e.desde + e.dias;
      const todas = listaCaidas(caidas, e.desde, TIPOS_DE[filtro]), crashes = listaCaidas(caidas, e.desde, ['crash']);
      const sel = todas.find((c) => c.id === elegido) ?? null;
      // línea temporal
      const g = crearGrafica(h('div'), { titulo: 'El índice de la bolsa', descripcion: `Franjas rojas: crashes. Franjas amarillas: burbujas (la bolsa, mucho más cara de lo normal en esta simulación respecto a lo que valen sus empresas; parte de esa subida puede venir de las noticias generales y no de los inversores). Se mide desde el ${anio(e.desde)}${e.desde ? ' (los primeros años son de rodaje y no cuentan)' : ''}.`,
        paneles: [{ id: 'i', formato: 'numero', escala: 'log', titulo: 'Índice global' }], series: [{ id: 'g', panel: 'i', tipo: 'linea', nombre: 'Índice global' }],
        franjas: [...crashes.map((c) => ({ desde: c.picoAbs, hasta: c.suelo, clase: 'crash', texto: `Crash: ${porcentaje(c.caida, { signo: true })}` })),
          ...bur.episodios.map((b) => ({ desde: e.desde + b.inicio, hasta: e.desde + (b.fin ?? e.dias - 1), clase: 'burbuja', texto: 'Burbuja' }))],
        alPulsar: (dia) => { const c = todas.find((x) => dia >= x.picoAbs && dia <= x.suelo); if (c) elegir(c.id); }, alto: 260 });
      s.grafs.push(g); g.poner({ x: ejeDias(e), series: { g: e.global } });
      const caja = h('div'); caja.append(g.raiz);
      cuerpo.append(seccion('Todas las caídas',
        h('div', { class: 'fila-botones' }, segmentado('Qué caídas ver', FILTROS, filtro, (v) => { filtro = v; cliente.fijar({ f: v }); pintar(s.e); }),
          boton('Actualizar', () => repetir.ya())),
        caja, resumen(crashes, bur), listado(todas, sel, elegir, info)));
      detalle.replaceChildren();
      if (sel) pintarDetalle(sel, e, bur, caidas);
    };
    const elegir = (id) => { elegido = id; cliente.fijar({ c: id }); pintar(s.e); detalle.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); };

    function pintarDetalle(c, e, bur) {
      const caja = h('div', { class: 'cr-bloque' }), sector = c.tipo === 'sector';
      detalle.append(h('section', { class: 'tarjeta cr-seccion cr-detalle' }, h('h2', {}, `${TIPOS[c.tipo]}${sector ? ` de ${nombreSector(info, c.sector)}` : ''}: ${fecha(c.picoAbs)}`), caja));
      const serie = sector ? e.sectores[c.sector] : e.global;
      const g = crearGrafica(h('div'), { titulo: sector ? `Índice del sector (y el de toda la bolsa, base 100 en el máximo)` : 'La caída, de cerca', paneles: [{ id: 'i', formato: 'numero', titulo: 'Base 100 en el máximo', escala: 'lineal' }],
        series: [{ id: 'v', panel: 'i', tipo: 'linea', nombre: sector ? 'Sector' : 'Índice global' }, ...(sector ? [{ id: 'b', panel: 'i', tipo: 'linea', nombre: 'Toda la bolsa', discontinua: true }] : [])],
        franjas: [{ desde: c.picoAbs, hasta: c.suelo, clase: 'crash', texto: `${porcentaje(c.caida, { signo: true })}` }], alto: 260 });
      s.grafs.push(g);
      const base = (x) => Float32Array.from(x, (v) => 100 * v / x[c.picoPos]), a = Math.max(0, c.picoPos - 126), b = Math.min(e.dias - 1, c.sueloPos + 252);
      g.poner({ x: ejeDias(e).subarray(a, b + 1), series: { v: base(serie).subarray(a, b + 1), ...(sector ? { b: base(e.global).subarray(a, b + 1) } : {}) } });
      caja.append(g.raiz, h('dl', { class: 'cifras' },
        cifra('Caída', porcentaje(c.caida, { signo: true }), 'Del máximo al mínimo'), cifra('Duración', duracion(c.duracion), 'Del máximo al mínimo'),
        cifra('Mínimo', fechaCorta(c.suelo), 'Donde acaba esta caída'), cifra('Recuperación', c.recuperacion === null || c.recuperacion === undefined ? 'Aún no' : fechaCorta(e.desde + c.recuperacion), 'Volver al máximo anterior')));
      if (sector) { caja.append(explica('Es la caída de un solo sector: el índice de toda la bolsa no cayó el 20 % a la vez, así que el análisis de «qué pasó» (que es del índice global) no se aplica.')); return; }

      const x = explicarCrash(e, { pico: c.picoPos, suelo: c.sueloPos, caida: c.caida, duracion: c.duracion }, { b0: bur.b0 });
      caja.append(seccion('Qué pasó', h('ol', { class: 'cr-frases' }, x.frases.map((f) => h('li', {}, conNombres(f, info.estrategias)))),
        bur.b0Propio ? explica('«Cara» o «barata» se mide contra la propia historia de esta simulación: sirve para mirarla, no para comparar dos.') : null));
      const cas = cascada(x.descomposicion);
      caja.append(seccion('De dónde sale la caída', explica(`El mercado perdió ${porcentaje(-c.caida)}. Se reparte así, en puntos logarítmicos (se usan porque se pueden sumar: el total es ${numero(100 * x.descomposicion.total, 1)}). Son cuentas, no causas. Los beneficios y las noticias generales llegan de fuera, el tipo lo pone el banco central, y lo último es lo que queda sin explicar:`),
        barras(cas.map((q) => ({ nombre: q.nombre, parte: q.valor, texto: `${numero(q.valor, 1, { signo: true })} puntos`, clase: q.valor < 0 ? 'baja' : 'sube' })), { maximo: Math.max(...cas.map((q) => Math.abs(q.valor)), Math.abs(100 * x.descomposicion.total)) }),
        h('ul', { class: 'cr-ayudas' }, cas.map((q) => h('li', {}, h('strong', {}, `${q.nombre}: `), q.ayuda)))));
      const fam = info.familias || {};
      caja.append(seccion('Quién vendió', explica(`${x.ventas.forzadas >= 0.0005 ? `De todo lo vendido, el ${porcentaje(x.ventas.forzadas)} fueron ventas forzosas (el banco obliga a vender a quien debe demasiado)` : 'Apenas hubo ventas forzosas (las que impone el banco a quien debe demasiado)'}. Parte de las ventas netas, entre el máximo y el mínimo:`),
        h('div', { class: 'cr-dos' }, h('div', {}, h('h4', {}, 'Por familia de estrategias'), barras(ventasEnFilas(x.ventas.porFamilia, 'familia', fam).map((f) => ({ ...f, texto: porcentaje(f.parte) })))),
          h('div', {}, h('h4', {}, 'Por motivo de la venta'), barras(ventasEnFilas(x.ventas.porMotivo, 'motivo').map((f) => ({ ...f, texto: porcentaje(f.parte) })))))));
      caja.append(seccion('Cómo estaba la bolsa justo antes', estadoPrevio(x.antes)));
      const quienes = h('div', {}, explica('Cargando empresas…')); caja.append(seccion('Quién ganó y quién perdió', quienes));
      s.cliente.lista('entrada', { desde: c.picoAbs, hasta: c.suelo, empresas: true }).then((en) => { if (s.vivo && s.e === e) quienes.replaceChildren(ganadores(ganadoresPerdedores(en.empresas), info)); });
      caja.append(contrafactual(c, cliente, s));
    }

    const repetir = alAvanzar(cliente, async (vigente) => {
      const dia = cliente.estado?.dia ?? 0, e = await cliente.lista('entrada', { desde: primerDia(dia, rodaje) });
      if (vigente() && e) pintar(e);
    }, 504);
  },
  desmontar() { if (sesion) { sesion.vivo = false; sesion.grafs.forEach((g) => g.destruir()); } sesion = null; },
};

function nombreSector(info, id) { return (info.sectores || []).find((x) => x.id === id)?.nombre ?? id; }
const cifra = (nombre, valor, ayuda) => h('div', {}, h('dt', {}, nombre), h('dd', {}, valor), ayuda ? h('dd', { class: 'cr-ayuda' }, ayuda) : null);

function resumen(crashes, bur) {
  const n = crashes.length;
  return explica(n ? `Hay ${n} crash${n === 1 ? '' : 'es'} en esta simulación y ${bur.episodios.length} burbuja${bur.episodios.length === 1 ? '' : 's'}${bur.episodios.length ? ' (en amarillo)' : ''}. Pulsa una fila de la tabla o una franja roja para ver qué pasó.` : 'Todavía no ha habido ningún crash. Cuantos más años simules, más posibilidades hay.');
}

function listado(todas, sel, elegir, info) {
  if (!todas.length) return null;
  return tablaSimple(['Cuándo', 'Tipo', 'Caída', 'Duración', 'Se recuperó'], todas.map((c) => [
    h('button', { type: 'button', class: 'cr-fila', 'aria-current': sel?.id === c.id ? 'true' : null, onclick: () => elegir(c.id) }, h('strong', {}, fechaCorta(c.picoAbs)), c.sector ? h('span', {}, nombreSector(info, c.sector)) : null),
    TIPOS[c.tipo], porcentaje(c.caida, { signo: true }), duracion(c.duracion), c.recuperacion === null || c.recuperacion === undefined ? 'Aún no' : 'Sí']));
}

function estadoPrevio(antes) {
  const f = (q, v) => (q === 'exceso' ? porcentaje(Math.exp(v) - 1, { signo: true }) : q === 'veces' ? `${numero(v, 1)} veces` : q === 'puntos' ? puntos(v, { decimales: 2, signo: true }) : q === 'variacion' ? porcentaje(v, { signo: true }) : porcentaje(v));
  const filas = ESTADO_PREVIO.filter((q) => antes[q.clave] && antes[q.clave].valor === antes[q.clave].valor);
  return [explica('Cada cifra, el día antes del máximo. «Días por debajo»: en qué parte de los días anteriores de esta simulación era más baja; cerca del 100 % es que estaba más alta que casi nunca.'),
    tablaSimple(['Qué', 'Valor', 'Días por debajo'], filas.map((q) => { const a = antes[q.clave]; return [h('span', {}, q.nombre, q.ayuda ? h('span', { class: 'cr-ayuda' }, ` (${q.ayuda})`) : null), f(q.formato, a.valor), a.percentil === null ? 'poca historia' : porcentaje(a.percentil)]; }))];
}

function ganadores({ total, mejores, peores, sectores }, info) {
  if (!total) return explica('No hay datos de empresas para estas fechas.');
  const fila = (f) => ({ nombre: `${f.nombre} (${f.simbolo})`, parte: f.cambio, texto: porcentaje(f.cambio, { signo: true }), clase: f.cambio < 0 ? 'baja' : 'sube' });
  const tope = Math.max(...[...mejores, ...peores].map((f) => Math.abs(f.cambio)), 1e-9);
  return h('div', { class: 'cr-dos' }, h('div', {}, h('h4', {}, 'Las que menos bajaron'), barras(mejores.map(fila), { maximo: tope })), h('div', {}, h('h4', {}, 'Las que más bajaron'), barras(peores.map(fila), { maximo: tope })),
    h('div', { class: 'cr-ancho' }, h('h4', {}, 'Por sectores (media de sus empresas)'), barras(sectores.map((s) => ({ nombre: `${nombreSector(info, s.sector)} (${s.n})`, parte: s.cambio, texto: porcentaje(s.cambio, { signo: true }), clase: s.cambio < 0 ? 'baja' : 'sube' })), { maximo: Math.max(...sectores.map((s) => Math.abs(s.cambio)), 1e-9) })));
}

/** «¿Y si…?»: vuelve atrás, repite el futuro con y sin un mecanismo, y da la probabilidad de crash de cada uno. */
function contrafactual(c, cliente, s) {
  const mecs = mecanismosPosibles(cliente.info.parametros), v = ventanaContrafactual(c, cliente.estado?.dia ?? 0);
  const rotulo = h('p', { class: 'cr-rotulo', role: 'note' }, h('strong', {}, 'Asociación, no causa. '), 'Hasta aquí es lo que pasó a la vez. Elige un mecanismo y lo comprobamos de verdad.');
  const salida = h('div', { class: 'cr-bloque', 'aria-live': 'polite' }), caja = seccion('¿Y si…?', rotulo, salida);
  if (!mecs.length || !v) { salida.append(explica(!mecs.length ? 'Esta versión de la simulación no permite quitar mecanismos.' : 'Este crash es demasiado reciente (o está muy al principio) para repetir lo que pasó antes. Avanza unos meses más.')); return caja; }
  let mec = mecs[0], tarea = null;
  const estado = h('p', { class: 'explica' }), grafica = h('div'), cuentas = h('div');
  const cancelar = boton('Cancelar', () => tarea?.cancelar(), { hidden: true, class: 'boton boton-suave' });
  const lanzar = boton('Comprobarlo (10 historias con y 10 sin)', async () => {
    tarea?.cancelar(); lanzar.disabled = true; cancelar.hidden = false; estado.textContent = 'Preparando… (tarda entre 10 y 30 segundos; la simulación sigue donde está)'; grafica.replaceChildren(); cuentas.replaceChildren();
    tarea = cliente.contrafactual({ desdeDia: v.desdeDia, hastaDia: v.hastaDia, cambios: { [mec.clave]: mec.valor ?? true }, replicas: 10 }, (n, t) => { estado.textContent = `Simulando… ${n} de ${t} parejas de historias`; });
    try { const r = await tarea.promesa; if (r && s.vivo) mostrar(r); else if (!r) estado.textContent = 'Cancelado.'; } catch (e) { estado.textContent = `No se ha podido: ${e.message}`; }
    lanzar.disabled = false; cancelar.hidden = true;
  }, { class: 'boton boton-primario' });
  function mostrar(r) {
    estado.textContent = '';
    const conCrash = r.crashCon.filter(Boolean).length, pocas = conCrash < 3;
    rotulo.replaceChildren(h('strong', {}, `Tal como era: crash en el ${porcentaje(r.p1)} de las historias. Si ${mec.nombre}, en el ${porcentaje(r.p0)}. `),
      `Intervalos del 95 %: ${intervalo(r.intervalo1)} y ${intervalo(r.intervalo0)}. Con 10 historias es una orientación, no una prueba.`);
    const g = crearGrafica(h('div'), { titulo: 'Los dos futuros posibles, desde el mismo punto', descripcion: 'Cada franja es el rango de las 10 historias; la línea, su mediana. Base 1.000 al empezar.',
      paneles: [{ id: 'i', formato: 'numero', titulo: 'Índice' }], alto: 240,
      series: [{ id: 'con', panel: 'i', tipo: 'banda', nombre: 'Tal como era' }, { id: 'sin', panel: 'i', tipo: 'banda', nombre: `Si ${mec.nombre}`, color: '--serie-3' }, { id: 'real', panel: 'i', tipo: 'linea', nombre: 'Lo que pasó de verdad', color: '--tinta', discontinua: true }] });
    s.grafs.push(g); grafica.replaceChildren(g.raiz);
    g.poner({ x: r.x, series: { con: bandaDe(r.con), sin: bandaDe(r.sin), real: r.real } });
    cuentas.replaceChildren(h('dl', { class: 'cifras' }, cifra('Crash tal como era', porcentaje(r.p1), `${intervalo(r.intervalo1)}`), cifra(`Crash sin eso`, porcentaje(r.p0), `${intervalo(r.intervalo0)}`),
      cifra('Parte de los crashes que evita', Number.isFinite(r.atribuible) && !pocas ? porcentaje(r.atribuible) : 'no se puede saber', Number.isFinite(r.atribuible) && !pocas ? intervalo(r.intervaloAtribuible) : `solo hubo crash en ${conCrash} de ${r.crashCon.length} historias`),
      cifra('Historias sin crash, tal como era', `${r.crashCon.filter((q) => !q).length} de ${r.crashCon.length}`, 'Si hubo pocos crashes, no se puede concluir')));
    if (r.malaSuerte) cuentas.append(explica('En este punto casi ninguna historia tiene crash, ni con ni sin el mecanismo: prueba con otro crash o con más réplicas desde el laboratorio.'));
  }
  salida.append(h('div', { class: 'fila-botones' }, seleccion('Qué mecanismo quitar', mecs.map((m) => ({ valor: m.clave, nombre: m.pregunta })), mec.clave, (k) => { mec = mecs.find((m) => m.clave === k); }), lanzar, cancelar), estado, grafica, cuentas);
  return caja;
}
const intervalo = (i) => (Array.isArray(i) ? `${porcentaje(i[0])} a ${porcentaje(i[1])}` : 'sin intervalo');

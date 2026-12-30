// Vista «Oro y plata»: el precio de cada metal frente a la bolsa y frente al «precio de fuera», quién tiene metal, minas e industria, y qué hizo en los crashes.
// Con los metales apagados explica para qué se compra oro y ofrece encenderlos. Datos: serie y lista «metales» (js/trabajador/LEEME.md).
import { h, boton } from '../controles.js';
import { crearGrafica } from '../graficas/graficas.js';
import { numero, porcentaje, fechaCorta, fecha } from '../formato.js';
import { ESTRATEGIAS } from '../../motor/motor.js';
import { F, contexto, tarjeta, cifra, cifras, tabla } from './mercado/comun.js';
import { queSon } from './metales/explica.js';
import { conOroYPlata } from './metales/arranque.js';
import { eur, aBase100, alineada, sumaFinal, fraseRef, enElCrash, custodiaDe } from './metales/textos.js';

const PUNTOS = 60000, ANIO = 252;
const ID = { oro: 'Oro', plata: 'Plata' };
let ctx = null;

export default {
  id: 'metales', nombre: 'Oro y plata', orden: 6.6,
  icono: 'M5 17l2-6h10l2 6zM9 11l1-4h4l1 4',
  estilos: 'css/vistas-metales.css',

  montar(cont, cliente) {
    ctx = contexto();
    const caja = h('div', { class: 'vo' });
    cont.append(caja);
    if (cliente.info.canales && 'metales' in cliente.info.canales) encendidos(caja, cliente, ctx);
    else apagados(caja, cliente);
  },
  desmontar() { ctx?.destruir(); ctx = null; },
};

function apagados(cont, cliente) {
  const deMetal = ESTRATEGIAS.filter((e) => e.metales).map((e) => e.id);
  const desde = cliente.info.parametros['evolucion.rodaje'] ?? 5;
  const empezar = () => cliente.simular(conOroYPlata(location.hash, cliente.info.semilla, deMetal), { hastaDia: (desde + 5) * ANIO });
  cont.append(
    tarjeta('Oro y plata: para qué se compra y qué pasa si se compran aquí',
      'En esta simulación el oro y la plata están apagados: nadie los puede comprar. Con ellos encendidos, los inversores de esta bolsa pueden guardar lingotes y se ve si protegen cuando la bolsa cae.',
      h('div', { class: 'fila-botones' }, boton('Empezar con oro y plata', empezar, { class: 'boton boton-primario', id: 'vo-empezar' })),
      h('p', { class: 'explica' }, `Crea otra simulación con la misma semilla y las mismas reglas, con los metales encendidos (no se pueden encender a mitad). Se simula directamente hasta el año ${numero(desde + 5, 0)}, unos segundos.`)),
    queSon());
}

function encendidos(cont, cliente, ctx) {
  const est = new Map(cliente.info.estrategias.map((e) => [e.etiqueta, e]));
  const linea = (donde, o) => ctx.g(crearGrafica(donde, { alto: 220, grupo: 'metales', ...o }));
  const g1 = h('div', { class: 'vm-graficas' }), g2 = h('div', { class: 'vm-graficas' }), g3 = h('div', { class: 'vm-graficas' }), g4 = h('div', { class: 'vm-graficas' });
  const frente = linea(g1, {
    titulo: 'Oro y plata frente a la bolsa (el primer día = 100)', alto: 300,
    descripcion: 'Cuánto valdría hoy lo que valían 100 € el primer día de la gráfica en cada cosa. La bolsa lleva sus dividendos; los metales no dan nada, solo lo que suba su precio. Escala logarítmica: la misma distancia es siempre el mismo tanto por ciento.',
    paneles: [{ id: 'b', formato: 'numero', escala: 'log' }],
    series: [{ id: 'bolsa', panel: 'b', nombre: 'Bolsa', color: '--tinta-2' }, { id: 'oro', panel: 'b', nombre: 'Oro', color: '--serie-3' }, { id: 'plata', panel: 'b', nombre: 'Plata', color: '--serie-1' }],
  });
  const precioOro = linea(g2, {
    titulo: 'Una onza de oro: su precio y el «precio de fuera»', descripcion: 'La línea fina es lo que valdría si los inversores de esta bolsa no tuvieran ninguno. La diferencia es lo que han puesto ellos.',
    paneles: [{ id: 'p', formato: 'euros' }], series: [{ id: 'oro', panel: 'p', nombre: 'Precio', color: '--serie-3' }, { id: 'oroRef', panel: 'p', nombre: 'Precio de fuera', color: '--tinta-apagada', discontinua: true }],
  });
  const precioPlata = linea(g3, {
    titulo: 'Una onza de plata: su precio y el «precio de fuera»', descripcion: 'Lo mismo con la plata.',
    paneles: [{ id: 'p', formato: 'euros' }], series: [{ id: 'plata', panel: 'p', nombre: 'Precio', color: '--serie-1' }, { id: 'plataRef', panel: 'p', nombre: 'Precio de fuera', color: '--tinta-apagada', discontinua: true }],
  });
  const relacion = linea(g4, {
    titulo: 'Relación oro/plata', descripcion: 'Cuántas onzas de plata valen lo que una de oro. En la historia real, entre 16,7 y 125,7, con una mediana de 63.',
    paneles: [{ id: 'r', formato: 'numero' }], series: [{ id: 'relacion', panel: 'r', nombre: 'Onzas de plata por onza de oro', color: '--serie-7', leyenda: false }],
  });
  const hoy = h('div'), fuera = h('div'), minas = h('div'), quien = h('div', { class: 'vo-quien' }), crashes = h('div', { class: 'vo-crashes' });
  const ayuda = h('details', { class: 'tarjeta vo-ayuda' }, h('summary', {}, h('strong', {}, '¿Qué es una onza? ¿Para qué se compra oro? (con ejemplos)')), queSon());

  cont.append(
    h('p', { class: 'vo-dato' }, h('strong', {}, 'Ojo: '), 'lo que rinde el oro a la larga aquí es un dato de entrada (un 1,3 % real al año, lo de 1900 a hoy), no un resultado. Lo que sí se puede mirar es si protege cuando la bolsa cae.'),
    tarjeta('Hoy', null, hoy), g1,
    tarjeta('El «precio de fuera»', 'Es lo que valdría el metal si los inversores de esta bolsa no tuvieran ninguno: el resto del mundo (joyería, industria, bancos centrales, inversores de otros países) se quedaría con todo al precio que quiere. Ningún inversor de aquí lo ve. Lo que haya entre el precio y este precio es lo que han movido ellos.', fuera),
    h('div', { class: 'rejilla-2' }, g2, g3), g4,
    tarjeta('Quién tiene metal', 'Valor de lo que guardan los inversores vivos de cada estrategia, en euros de hoy. Es una sola simulación.', quien),
    tarjeta('Lo que entra de las minas y lo que se llevan la joyería y la industria', 'Onzas del último año. Lo que no se queda el resto del mundo lo compran o lo venden los inversores de aquí, y eso mueve el precio.', minas),
    tarjeta('Qué hizo cada metal en los crashes de la bolsa', 'Desde el máximo de la bolsa hasta su mínimo. «De fuera» es lo que habría hecho el precio sin los inversores de aquí; «de dentro», lo que añaden ellos. Los dos se multiplican para dar lo que hizo el metal. Un crash o dos no prueban nada: un metal puede subir en uno y bajar en el siguiente.', crashes),
    ayuda);

  let abierta = false;
  const sub = cliente.suscribir([{ lista: 'metales' }, { serie: 'metales', claves: ['oro:precio', 'oro:ref', 'plata:precio', 'plata:ref', 'oro:minado', 'oro:consumido', 'oro:fuera', 'plata:minado', 'plata:consumido', 'plata:fuera', 'relacion'], puntos: PUNTOS }, { serie: 'indices', claves: ['total'], puntos: PUNTOS }], ([d, s, ind]) => {
    if (!d.hay) return;
    if (!abierta) { abierta = true; ayuda.open = false; }
    const y = (k) => s.y[k] && s.y[k].length ? s.y[k] : null;
    const bolsa = ind.y.total ? aBase100(alineada(s.x, ind.x, ind.y.total)) : [];
    frente.poner({ x: s.x, series: { bolsa, oro: y('oro:precio') ? aBase100(y('oro:precio')) : [], plata: y('plata:precio') ? aBase100(y('plata:precio')) : [] } });
    precioOro.poner({ x: s.x, series: { oro: y('oro:precio') ?? [], oroRef: y('oro:ref') ?? [] } });
    precioPlata.poner({ x: s.x, series: { plata: y('plata:precio') ?? [], plataRef: y('plata:ref') ?? [] } });
    relacion.poner({ x: s.x, series: { relacion: y('relacion') ?? [] } });
    for (const [g, ok] of [[g2, y('oro:precio')], [g3, y('plata:precio')], [g4, y('oro:precio') && y('plata:precio')]]) g.hidden = !ok;
    pintarHoy(d); pintarFuera(d); pintarMinas(d, s); pintarQuien(d); pintarCrashes(d);
  }, { cadaMs: 1500 });
  ctx.g({ destruir: () => sub.parar() });

  function pintarHoy(d) {
    hoy.replaceChildren(cifras(...d.metales.flatMap((x) => [
      cifra(`${ID[x.cual]}: una onza`, eur(x.precio), `Guardarla cuesta ${eur(custodiaDe(x.precio, x.custodiaAnual))} al año`),
      cifra(`${ID[x.cual]}: lo que tienen los inversores`, `${numero(x.onzasInversores, 0)} onzas`, `El ${porcentaje(x.parteInversores, { decimales: 1 })} del que hay; el resto es del resto del mundo`),
    ]), d.metales.length === 2 ? cifra('Relación oro/plata', numero(d.metales[0].relacion, 1), 'Onzas de plata que valen lo que una de oro') : null));
  }

  function pintarFuera(d) {
    fuera.replaceChildren(...d.metales.map((x) => h('p', {}, h('strong', {}, `${ID[x.cual]}: `), `una onza vale ${eur(x.precio)} y su precio de fuera es ${eur(x.ref)}. ${fraseRef(x.precio, x.ref)}`)));
  }

  function pintarMinas(d, s) {
    const filas = d.metales.map((x) => {
      const m = sumaFinal(s.y[`${x.cual}:minado`] ?? [], ANIO), c = sumaFinal(s.y[`${x.cual}:consumido`] ?? [], ANIO), f = sumaFinal(s.y[`${x.cual}:fuera`] ?? [], ANIO);
      return [ID[x.cual], `${numero(m, 0)}`, `${numero(c, 0)}`, f === 0 ? '—' : `${f > 0 ? 'vende' : 'compra'} ${numero(Math.abs(f), 0)}`];
    });
    minas.replaceChildren(tabla(['Metal', 'Minas (onzas)', 'Joyería e industria (onzas)', 'Resto del mundo (onzas)'], filas, 'Todavía no hay un año.'));
  }

  function pintarQuien(d) {
    const nombre = (e) => est.get(e)?.nombre ?? e;
    quien.replaceChildren(tabla(['Estrategia', 'Oro', 'Plata'], d.quien.sort((a, b) => b.oro + b.plata - a.oro - a.plata).map((r) => [nombre(r.estrategia), r.oro > 0 ? F.eur(r.oro) : '—', r.plata > 0 ? F.eur(r.plata) : '—']),
      'Todavía nadie tiene metal. En esta simulación puede no haber estrategias que lo usen: mira «Reglas», apartado «Oro y plata».'));
  }

  function pintarCrashes(d) {
    const pct = (v) => (v === undefined || v === null || !Number.isFinite(v) ? '—' : porcentaje(v, { signo: true, decimales: 0 }));
    const filas = d.crashes.flatMap((c) => ['oro', 'plata'].filter((k) => c[k]).map((k) => {
      const e = enElCrash(c[k]);
      return [`${fechaCorta(c.pico)} → ${fechaCorta(c.suelo)}`, ID[k], pct(c.bolsa), pct(e.rend), pct(e.fuera), pct(e.dentro)];
    }));
    crashes.replaceChildren(tabla(['Crash', 'Metal', 'Bolsa', 'Metal', 'De fuera', 'De dentro'], filas, 'Todavía no ha habido ningún crash.'));
  }
}

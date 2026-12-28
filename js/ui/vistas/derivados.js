// Vista «Derivados»: qué son las opciones y los futuros, qué cuestan hoy, el índice del miedo, quién está al otro lado y quién gana.
// Con el mercado apagado explica qué son y ofrece encenderlo. Datos: serie y lista «derivados» (js/trabajador/LEEME.md).
import { h, boton } from '../controles.js';
import { crearGrafica } from '../graficas/graficas.js';
import { numero, porcentaje, fecha, fechaCorta } from '../formato.js';
import { F, contexto, tarjeta, cifra, cifras, tabla } from './mercado/comun.js';
import { queSon } from './derivados/explica.js';
import { crearOpciones } from './derivados/opciones.js';
import { conDerivados } from './derivados/arranque.js';
import { eur, enUnMes } from './derivados/textos.js';

const PUNTOS = 60000, ANIO = 252;
const CLAVES = ['miedo', 'real21', 'futuro', 'abiertosFuturos', 'abiertosCompra', 'abiertosVenta', 'capital', 'coberturaCompra', 'coberturaVenta'];
let ctx = null;

export default {
  id: 'derivados', nombre: 'Derivados', orden: 6.5,
  icono: 'M4 18c4 0 5-12 8-12s4 12 8 12M4 21h16M12 3v1',
  estilos: 'css/vistas-derivados.css',

  montar(cont, cliente) {
    ctx = contexto();
    const caja = h('div', { class: 'vd' });
    cont.append(caja);
    if (cliente.info.canales && 'derivados' in cliente.info.canales) encendidos(caja, cliente, ctx);
    else apagados(caja, cliente);
  },
  desmontar() { ctx?.destruir(); ctx = null; },
};

function apagados(cont, cliente) {
  const derivadas = cliente.info.estrategias.filter((e) => e.derivados).map((e) => e.id);
  const desde = Math.max(cliente.info.parametros['derivados.desde'] ?? 5, cliente.info.parametros['evolucion.rodaje'] ?? 5);
  const empezar = () => {
    const nueva = conDerivados(location.hash, cliente.info.semilla, derivadas);
    cliente.simular(nueva, { hastaDia: (desde + 5) * ANIO });
  };
  cont.append(
    tarjeta('Opciones y futuros: apostar o asegurarse sobre lo que haga la bolsa',
      'Se llaman «derivados» porque su valor se deriva de otra cosa: del precio del fondo índice (toda la bolsa junta) o de una acción. No compras la acción: compras un trato sobre lo que valdrá. En esta simulación ahora están apagados.',
      h('div', { class: 'fila-botones' }, boton('Empezar con derivados', empezar, { class: 'boton boton-primario', id: 'vd-empezar' })),
      h('p', { class: 'explica' }, `Crea otra simulación con la misma semilla y las mismas reglas, con el mercado de derivados encendido (no se puede encender a mitad). El mercado abre al acabar el año ${numero(desde, 0)}; se simula directamente hasta el año ${numero(desde + 5, 0)}, unos segundos.`)),
    queSon(),
    tarjeta('¿Y pedir dinero prestado para invertir?', 'Es otra cosa (apalancamiento): quién puede hacerlo se elige en «Reglas», arriba del todo.',
      h('div', { class: 'fila-botones' }, boton('Abrir las reglas', () => cliente.abrirPanel()))));
}

function encendidos(cont, cliente, ctx) {
  const est = new Map(cliente.info.estrategias.map((e) => [e.etiqueta, e]));
  const p = () => cliente.info.parametros;
  const estado = h('div'), ayuda = h('details', { class: 'tarjeta vd-ayuda', open: true }, h('summary', {}, h('strong', {}, '¿Qué es una opción? ¿Y un futuro? (con ejemplos)')), queSon());
  const miedoCifras = h('div'), futuroCifras = h('div'), mesa = h('div'), sucesos = h('div'), quien = h('div', { class: 'vd-quien' });
  const g1 = h('div', { class: 'vm-graficas' }), g2 = h('div', { class: 'vm-graficas' }), g3 = h('div', { class: 'vm-graficas' }), g4 = h('div', { class: 'vm-graficas' }), g5 = h('div', { class: 'vm-graficas' });
  const linea = (donde, o) => ctx.g(crearGrafica(donde, { alto: 220, grupo: 'derivados', ...o }));
  const miedo = linea(g1, {
    titulo: 'El índice del miedo y la bolsa', alto: 320,
    descripcion: 'Arriba: cuánto se espera que se mueva la bolsa (miedo) y cuánto se ha movido de verdad en el último mes, las dos al año. Abajo: la bolsa con sus dividendos.',
    paneles: [{ id: 'm', alto: 3, formato: 'porcentaje', cero: true, titulo: 'Movimiento al año' }, { id: 'b', alto: 2, formato: 'numero', escala: 'log', titulo: 'Bolsa' }],
    series: [{ id: 'miedo', panel: 'm', nombre: 'Índice del miedo', color: '--serie-2' }, { id: 'real21', panel: 'm', nombre: 'Lo que se ha movido', color: '--serie-1' }, { id: 'bolsa', panel: 'b', nombre: 'Bolsa', color: '--tinta-2' }],
  });
  const futuro = linea(g2, {
    titulo: 'El futuro frente al precio de hoy', alto: 180,
    descripcion: 'Cuánto más caro (+) o más barato (−) se pacta el precio a futuro que el del fondo ahora mismo.',
    paneles: [{ id: 'f', formato: 'porcentaje' }], series: [{ id: 'futuro', panel: 'f', nombre: 'Futuro frente a contado', color: '--serie-7', leyenda: false }],
  });
  const abiertos = linea(g3, {
    titulo: 'Contratos abiertos', descripcion: 'Lo que mueven los contratos que hay vivos, comparado con lo que vale toda la bolsa. 1 % quiere decir: como 1 de cada 100 € de bolsa.',
    paneles: [{ id: 'a', formato: 'porcentaje', cero: true }],
    series: [{ id: 'abiertosFuturos', panel: 'a', nombre: 'Futuros' }, { id: 'abiertosCompra', panel: 'a', nombre: 'Opciones de compra' }, { id: 'abiertosVenta', panel: 'a', nombre: 'Opciones de venta' }],
  });
  const cobertura = linea(g4, {
    titulo: 'Cuánto mueve la bolsa el creador al cubrirse', descripcion: 'De cada 100 € que se negocian ese día en la bolsa, cuántos son compras o ventas suyas para protegerse.',
    paneles: [{ id: 'c', formato: 'porcentaje', cero: true }],
    series: [{ id: 'coberturaCompra', panel: 'c', nombre: 'Compra', color: '--sube' }, { id: 'coberturaVenta', panel: 'c', nombre: 'Vende', color: '--baja' }],
  });
  const capital = linea(g5, {
    titulo: 'El dinero del creador', descripcion: 'Su colchón para pagar, comparado con lo que vale la bolsa. Si llega a cero, quiebra.',
    paneles: [{ id: 'k', formato: 'porcentaje', cero: true }], series: [{ id: 'capital', panel: 'k', nombre: 'Capital del creador', color: '--serie-3', leyenda: false }],
  });

  const opc = crearOpciones(cliente);
  const cuerpo = h('div', { class: 'vd' },
    tarjeta('El índice del miedo', 'Se saca de lo que cuestan las opciones: cuanto más caros los seguros, más movimiento se espera. No es la fórmula del VIX de verdad, sino una media de los precios de las opciones a un mes.', miedoCifras), g1,
    tarjeta('Comprar ahora o comprar para más adelante (futuro frente a contado)', null, futuroCifras), g2,
    tarjeta('Las opciones de hoy', 'Una opción de compra o de venta da derecho a comprar o vender a un «precio pactado» (strike) en una fecha; «te cuesta» (la prima) es lo que se paga por ella. Los precios van por una participación o una acción.',
      opc.mandos, opc.ejemplo, opc.tablas),
    tarjeta('La «sonrisa»: unos seguros salen más caros que otros', 'El mismo movimiento esperado debería dar la misma cifra en todos los precios pactados. No la da: la «volatilidad que espera el mercado» (implícita) que sale de cada precio es distinta. Cuanto más larga la barra, más caro ese seguro para lo que cubre.', opc.sonrisa),
    g3,
    tarjeta('El creador de derivados: quien está al otro lado', 'Todos compran y venden contratos a un solo intermediario. Para no apostar, compra y vende acciones de verdad: así es como los derivados llegan a mover la bolsa. Por ejemplo, si te vende un seguro contra caídas, vende acciones por si tiene que pagarte, y si la bolsa baja vende más.', mesa),
    h('div', { class: 'rejilla-2' }, g4, g5), sucesos,
    tarjeta('Quién gana y quién pierde con los derivados', 'Acumulado desde que abrió el mercado, sumando los inversores de cada estrategia (con comisiones). Lo que uno gana lo pierde otro. Es una sola simulación: no dice qué estrategia es mejor.', quien),
    ayuda);
  cont.append(estado, cuerpo);

  let mostradoAyuda = false;
  const sub = cliente.suscribir([{ lista: 'derivados' }, { serie: 'derivados', claves: CLAVES, puntos: PUNTOS }, { serie: 'indices', claves: ['total'], puntos: PUNTOS }, { lista: 'sucesos', tipos: ['mesa'], limite: 20 }], ([d, s, ind, suc]) => {
    pintarEstado(d, (cliente.estado?.dia ?? 1) - 1);
    // Antes de abrir no hay nada que enseñar: se queda la explicación, a la vista.
    const hubo = d.abierto || d.porQuiebra;
    for (const x of cuerpo.children) x.hidden = !hubo && x !== ayuda;
    if (!hubo) return;
    if (!mostradoAyuda) { mostradoAyuda = true; ayuda.open = false; }
    miedo.poner({ x: s.x, series: { miedo: s.y.miedo, real21: s.y.real21, bolsa: ind.y.total } });
    futuro.poner({ x: s.x, series: { futuro: s.y.futuro } });
    abiertos.poner({ x: s.x, series: s.y });
    cobertura.poner({ x: s.x, series: s.y });
    capital.poner({ x: s.x, series: s.y });
    pintarMiedo(d);
    pintarFuturo(d);
    opc.poner(d);
    pintarMesa(d);
    pintarQuien(d);
    const PASO = { apertura: 'Abre el mercado de derivados', quiebra: 'El creador quiebra: se cierran todos los contratos', reapertura: 'Reabre con un creador nuevo' };
    sucesos.replaceChildren(tarjeta('Historia del mercado de derivados', null, tabla(['Fecha', 'Qué pasó'], suc.filas.map((x) => [fechaCorta(x.dia), PASO[x.quien] ?? x.quien]), 'Sin novedades.')));
  }, { cadaMs: 1500 });
  ctx.g({ destruir: () => sub.parar() });

  function pintarEstado(d, hoy) {
    if (d.abierto) { estado.replaceChildren(); return; }
    const falta = Math.max(1, (d.abreDia ?? hoy) - hoy);
    estado.replaceChildren(tarjeta(d.porQuiebra ? 'El mercado de derivados está cerrado' : 'El mercado de derivados todavía no ha abierto',
      d.porQuiebra ? `El creador de derivados ha quebrado. Reabre con uno nuevo el ${fecha(d.abreDia)}.` : `Abre el ${fecha(d.abreDia)}, cuando ya hay una bolsa rodada. Hasta entonces nadie puede comprar ni vender contratos.`,
      h('div', { class: 'fila-botones' }, boton(`Avanzar hasta que abra (${numero(falta, 0)} ${falta === 1 ? 'día' : 'días'} de bolsa)`, () => cliente.paso(falta + 30), { class: 'boton boton-primario' }))));
  }

  function pintarMiedo(d) {
    if (!d.abierto) { miedoCifras.replaceChildren(h('p', { class: 'explica' }, 'Con el mercado cerrado no hay precios de los que sacarlo.')); return; }
    const mes = enUnMes(d.miedo);
    miedoCifras.replaceChildren(h('p', { class: 'vd-grande' }, porcentaje(d.miedo, { decimales: 1 })),
      h('p', {}, `La bolsa espera moverse un ${porcentaje(d.miedo, { decimales: 0 })} en un año: unas idas y venidas de un ${porcentaje(mes, { decimales: 0 })} al mes. De cada 100 € en el fondo, lo normal (dos de cada tres meses) sería acabar el mes entre ${numero(100 * (1 - mes), 0)} € y ${numero(100 * (1 + mes), 0)} €.`));
  }

  function pintarFuturo(d) {
    const s = d.subyacentes.find((x) => x.u === 0), c = d.contratos.filter((x) => x.u === 0 && x.tipo === 'futuro' && x.quedan > 1).sort((a, b) => a.vence - b.vence)[0];
    if (!s || !c) { futuroCifras.replaceChildren(h('p', { class: 'explica' }, 'Ahora no hay ningún futuro del fondo índice a la venta: salen cada tres meses.')); return; }
    const f = c.prima / c.tamano, dif = f / s.precio - 1;
    futuroCifras.replaceChildren(cifras(
      cifra('Comprar hoy', eur(s.precio), 'Una participación del fondo índice, al contado'),
      cifra('Pactar para más adelante', eur(f), `El futuro que vence el ${fechaCorta(c.vence)}`),
      cifra('Diferencia', porcentaje(dif, { signo: true, decimales: 2 }), dif >= 0 ? 'El futuro está más caro que el contado' : 'El futuro está más barato que el contado')),
      h('p', { class: 'explica' }, `Ejemplo: compras hoy un futuro a ${eur(f)} sin pagar el precio, solo dejas en garantía unos ${eur(f * (p()['derivados.garantiaIndice'] ?? 0.12))}. Si al vencer el fondo vale un 10 % más (${eur(f * 1.1)}), ganas ${eur(f * 0.1)} por participación; si vale un 10 % menos, pierdes lo mismo. En una bolsa de verdad suele estar algo más caro que el contado, porque quien lo compra conserva su dinero, que le renta intereses. Aquí sale a menudo más barato de la cuenta: hay más gente que quiere vender futuros que comprarlos.`));
  }

  function pintarMesa(d) {
    const x = d.mesa, hoy = x.coberturaHoy, g = x.gamma, parte = d.volumenBolsa > 0 ? Math.abs(hoy) / d.volumenBolsa : 0;
    mesa.replaceChildren(...[cifras(
      cifra('Estado', d.porQuiebra ? 'Cerrado por quiebra' : d.abierto ? 'Abierto' : 'Sin abrir', `${x.quiebras === 1 ? 'Ha quebrado 1 vez' : `Ha quebrado ${numero(x.quiebras, 0)} veces`}${x.ultimaQuiebra === null ? '' : `, la última el ${fechaCorta(x.ultimaQuiebra)}`}`),
      cifra('Su colchón', F.eur(x.capital), `Intenta tener ${F.eur(x.objetivo)}`),
      cifra('Hoy, para cubrirse', hoy === 0 ? 'No opera' : `${hoy > 0 ? 'Compra' : 'Vende'} ${F.eur(Math.abs(hoy))}`, hoy === 0 ? 'en la bolsa' : `en acciones: el ${porcentaje(parte, { decimales: 1 })} de lo que se negocia en un día normal`),
      cifra('Si la bolsa se mueve un 1 %', g === 0 ? 'No tiene que hacer nada' : `${F.eur(Math.abs(g))} en acciones`,
        g === 0 ? '' : g < 0 ? 'Compra si sube y vende si baja: empuja en la misma dirección' : 'Vende si sube y compra si baja: frena el movimiento'),
      cifra('Impagos', F.eur(d.camara.impagos), `${numero(d.camara.cuantosImpagos, 0)} veces alguien no pudo pagar; lo cubren un fondo común y el creador`),
      d.camara.recortado > 0 && cifra('Sin cobrar', F.eur(d.camara.recortado), 'Ganancias que no se pudieron pagar al quebrar el creador'),
      cifra('Puesto desde fuera', F.eur(x.puesto - x.devuelto), 'Dinero de la economía de fuera para su colchón y el fondo común (al abrir y al reponerlos), menos lo devuelto')),
      p()['derivados.cobertura'] !== 'subasta' ? h('p', { class: 'explica' }, p()['derivados.cobertura'] === 'fuera' ? 'En esta simulación se cubre fuera de la bolsa: no mueve los precios (se elige en Reglas, «Opciones y futuros»).' : 'En esta simulación no se cubre: apuesta contra sus clientes (se elige en Reglas, «Opciones y futuros»).') : null].filter(Boolean));
  }

  function pintarQuien(d) {
    const filas = d.resultados.filter((r) => r.resultado !== 0 || r.primas !== 0).sort((a, b) => b.resultado - a.resultado);
    quien.replaceChildren(tabla(['Estrategia', 'Resultado', 'Primas', 'Con contratos hoy'], filas.map((r) => [
      est.get(r.estrategia)?.nombre ?? r.estrategia,
      h('span', { class: r.resultado >= 0.5 ? 'sube' : r.resultado <= -0.5 ? 'baja' : '' }, `${r.resultado >= 0.5 ? 'gana ' : r.resultado <= -0.5 ? 'pierde ' : ''}${F.eur(Math.abs(r.resultado))}`),
      r.primas === 0 ? '—' : `${r.primas > 0 ? 'pagó' : 'cobró'} ${F.eur(Math.abs(r.primas))}`,
      F.inversores(r.inversores)]), 'Todavía nadie ha usado ningún contrato. En esta simulación puede no haber estrategias que los usen.'));
  }
}

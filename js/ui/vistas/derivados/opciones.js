// La tabla de opciones de hoy (por cosa y por vencimiento), su ejemplo y la «sonrisa» de volatilidades.
import { h, seleccion, segmentado } from '../../controles.js';
import { numero, porcentaje, fechaCorta } from '../../formato.js';
import { tabla } from '../mercado/comun.js';
import { eur, cuentaOpcion, ejemploSeguro } from './textos.js';

export function crearOpciones(cliente) {
  let u = Number(cliente.params.su ?? 0) || 0, vence = null, lado = cliente.params.lado === 'compra' ? 'compra' : 'venta', datos = null, firma = '';
  const mandos = h('div', { class: 'fila-botones' }), ejemplo = h('p', { class: 'vd-ejemplo' }), tablas = h('div', { class: 'vd-tablas' }), sonrisa = h('div');

  const nombre = (s) => (s.u === 0 ? 'El fondo índice (toda la bolsa)' : s.nombre);
  const suyas = () => datos.contratos.filter((c) => c.u === u && c.tipo !== 'futuro' && c.quedan > 1);

  function pintar() {
    const con = datos.subyacentes.filter((s) => datos.contratos.some((c) => c.u === s.u && c.tipo !== 'futuro' && c.quedan > 1));
    if (!con.length) { mandos.replaceChildren(); ejemplo.textContent = 'Todavía no hay opciones a la venta: salen una vez al mes.'; tablas.replaceChildren(); sonrisa.replaceChildren(); return; }
    if (!con.some((s) => s.u === u)) u = con[0].u;
    const s = con.find((x) => x.u === u), vencen = [...new Set(suyas().map((c) => c.vence))].sort((a, b) => a - b);
    if (!vencen.includes(vence)) vence = vencen.find((v) => suyas().find((c) => c.vence === v).quedan > 10) ?? vencen[0];
    const de = (tipo) => suyas().filter((c) => c.vence === vence && c.tipo === tipo).sort((a, b) => a.precioPactado - b.precioPactado);

    const nueva = JSON.stringify([con.map((x) => x.u), vencen, u, vence]);
    if (nueva !== firma) {
      firma = nueva;
      mandos.replaceChildren(
        seleccion('Sobre qué', con.map((x) => ({ valor: x.u, nombre: nombre(x) })), u, (v) => { u = Number(v); vence = null; cliente.fijar({ su: u }); pintar(); }),
        seleccion('Hasta cuándo', vencen.map((v) => ({ valor: v, nombre: `Vence el ${fechaCorta(v)}` })), vence, (v) => { vence = Number(v); pintar(); }),
        h('div', { class: 'vd-solo-movil' }, segmentado('Qué opciones se ven', [{ valor: 'venta', nombre: 'De venta' }, { valor: 'compra', nombre: 'De compra' }], lado,
          (v) => { lado = v; cliente.fijar({ lado: v }); tablas.dataset.lado = v; })));
    }

    const seguro = de('venta').reduce((m, c) => (!m || Math.abs(c.precioPactado - 0.95 * s.precio) < Math.abs(m.precioPactado - 0.95 * s.precio) ? c : m), null);
    if (seguro) {
      const e = ejemploSeguro(seguro, s.precio), que = u === 0 ? 'una participación del fondo' : `una acción de ${s.nombre}`;
      ejemplo.replaceChildren(h('strong', {}, 'Ejemplo con los precios de hoy. '),
        `Ahora ${que} vale ${eur(s.precio)}. Pagando ${eur(e.paga)} compras el derecho a venderla a ${eur(seguro.precioPactado)} el ${fechaCorta(vence)} (quedan ${numero(seguro.quedan, 0)} días de bolsa). Si ese día vale ${eur(e.malo)} (un 20 % menos), cobras ${eur(e.cobra)}: ${e.gana >= 0 ? 'ganas' : 'pierdes'} ${eur(Math.abs(e.gana))} contando lo que pagaste. Si vale ${eur(seguro.precioPactado)} o más, pierdes los ${eur(e.paga)}. Un contrato entero son ${numero(seguro.tamano, Number.isInteger(seguro.tamano) ? 0 : 2)} ${u === 0 ? 'participaciones' : 'acciones'}: cuesta ${eur(seguro.compra)}.`);
    } else ejemplo.textContent = '';

    const una = (tipo, titulo, frase) => h('div', { class: 'vd-tabla', 'data-tipo': tipo },
      h('h3', {}, titulo), h('p', { class: 'explica' }, frase),
      tabla(['Precio pactado', 'Te cuesta', tipo === 'venta' ? 'Ganas si acaba bajo' : 'Ganas si acaba sobre', 'Abiertas'], de(tipo).map((c) => {
        const k = cuentaOpcion(c);
        return [h('span', {}, eur(c.precioPactado), h('small', {}, `${porcentaje(c.precioPactado / s.precio, { decimales: 0 })} del precio de hoy`)), eur(k.paga), eur(k.empata), numero(c.abiertos, 0)];
      }), 'No hay ninguna con ese vencimiento.'));
    tablas.dataset.lado = lado;
    tablas.replaceChildren(
      una('venta', 'Opciones de venta (seguros contra caídas)', 'Cobran si el precio termina por debajo del pactado.'),
      una('compra', 'Opciones de compra (apuestas a que sube)', 'Cobran si el precio termina por encima del pactado.'));

    const puntos = de('venta').filter((c) => Number.isFinite(c.sigma)), max = Math.max(1e-9, ...puntos.map((c) => c.sigma));
    sonrisa.replaceChildren(...puntos.map((c) => h('div', { class: 'vd-barra-fila' },
      h('span', {}, `Precio pactado al ${porcentaje(c.precioPactado / s.precio, { decimales: 0 })}`),
      h('div', { class: 'vd-barra' }, h('i', { style: `width:${(c.sigma / max * 100).toFixed(1)}%` })),
      h('strong', {}, porcentaje(c.sigma, { decimales: 1 })))));
  }

  return { mandos, ejemplo, tablas, sonrisa, poner(d) { datos = d; pintar(); } };
}

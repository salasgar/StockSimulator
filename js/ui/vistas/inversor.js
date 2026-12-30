// Vista «Inversor»: la vida de uno solo, con su cartera, sus deudas, sus genes, su familia y lo que ha hecho.
import { h, boton, avisar } from '../controles.js';
import { numero, euros, porcentaje, fechaCorta, fecha, duracion, claseCambio } from '../formato.js';
import { crearGrafica } from '../graficas/graficas.js';
import { estrategiasDe, explica, seccion, cifra, punto, valorGen } from './inversores/comun.js';
import { MOTIVO_TEXTO, CAUSA_TEXTO } from './inversores/textos.js';
import { eur, fraseContrato, unidadesDe } from './derivados/textos.js';
import { fraseMetal } from './metales/textos.js';

let limpiar = [];

/** Lo que tiene en bolsa entre lo que es suyo, y cuánto querría. */
function textoApalancamiento({ quiere, maximo }) {
  const que = 'lo que tiene en bolsa entre lo que es suyo; más de 1 es con dinero prestado';
  if (quiere === null) return que;
  return `${que}. ${quiere > 1 ? `Quiere llegar a ${numero(quiere, 2)} y el banco deja hasta ${numero(maximo, Number.isInteger(maximo) ? 0 : 1)}` : 'No quiere pedir prestado'}`;
}

export default {
  id: 'inversor', nombre: 'Inversor', orden: 5,
  icono: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4 3.5-6 8-6s8 2 8 6',
  estilos: 'css/vistas-inversores.css',

  montar(cont, cliente) {
    const est = estrategiasDe(cliente.info), nombres = Object.fromEntries((cliente.info.empresas ?? []).map((e) => [e.id, e.nombre]));
    let id = cliente.params.i !== undefined && cliente.params.i !== '' ? Number(cliente.params.i) : null, sub = null, grafica = null, turno = 0;

    const entrada = h('input', { class: 'campo campo-corto cifra', inputmode: 'numeric', 'aria-label': 'Número de inversor', placeholder: 'n.º' });
    const atajo = (texto, orden) => boton(texto, async () => {
      const r = await cliente.lista('inversores', { orden, limite: 1 });
      if (r.filas.length) elegir(r.filas[0].id); else avisar(orden === 'arruinados' ? 'Todavía no se ha arruinado nadie.' : 'No hay inversores.');
    });
    const cuerpo = h('div', { class: 'vi-inversor' });
    cont.append(h('div', {}, h('h2', {}, 'La vida de un inversor'),
      explica('Elige uno para ver su dinero, lo que tiene comprado y por qué. Recuerda que un solo inversor puede haber tenido mucha suerte o muy mala: su historia no dice si su estrategia es buena.')),
    seccion('Buscar',
      h('form', { class: 'fila-botones', onsubmit: (e) => { e.preventDefault(); const n = Number(entrada.value); if (entrada.value !== '' && Number.isInteger(n) && n >= 0) elegir(n); } },
        entrada, h('button', { type: 'submit', class: 'boton' }, 'Buscar'),
        atajo('El más rico', 'ricos'), atajo('El más antiguo', 'antiguos'), atajo('El último arruinado', 'arruinados'), atajo('Uno al azar', 'azar'))),
    cuerpo);

    function elegir(n) { id = n; cliente.fijar({ i: n }); mostrar(); }

    // Partes que no se rehacen al avanzar (la gráfica conserva su zoom) y partes que sí.
    async function mostrar() {
      sub?.parar(); grafica?.destruir(); grafica = null;
      const t = ++turno;
      // Se pregunta antes de suscribirse: un número que no existe no debe llegar al worker como suscripción.
      const hay = await cliente.ficha('inversor', id).then(() => true, () => false);
      if (t !== turno) return;
      entrada.value = id;
      if (!hay) { cuerpo.replaceChildren(explica(`No existe el inversor ${id}.`)); return; }
      const arriba = h('div', {}), zonaGrafica = h('div', {}), abajo = h('div', { class: 'vi-inversor' });
      cuerpo.replaceChildren(arriba, seccion('Su dinero frente a la bolsa',
        explica('Patrimonio: lo que tiene menos lo que debe, en euros. La línea discontinua dice qué habría tenido si el día en que empieza la gráfica hubiera puesto todo en el índice (toda la bolsa junta) sin pagar gastos ni cobrar sueldo. Si su línea cae de golpe a la mitad, no ha perdido nada: ese día se dividió en dos y le dio la mitad a su hija (la línea del índice no lo descuenta). Las marcas son sus últimas compras (▲) y ventas (▼).'),
        zonaGrafica), abajo);
      grafica = crearGrafica(zonaGrafica, {
        titulo: `Patrimonio del inversor ${id}`, alto: 280, paneles: [{ id: 'p', formato: 'euros', cero: true }],
        series: [{ id: 'suyo', panel: 'p', nombre: 'Su patrimonio', color: '--serie-1' }, { id: 'indice', panel: 'p', nombre: 'Lo mismo en el índice', color: '--tinta-apagada', discontinua: true }],
      });
      sub = cliente.suscribir([{ ficha: 'inversor', clave: id }, { serie: 'inversor', claves: [id] }, { serie: 'indices', claves: ['total'] }], ([f, s, ind]) => {
        if (t !== turno) return;
        f = f.ficha ?? f;
        pintarCabeza(arriba, f);
        pintarSerie(f, s, ind);
        pintarDetalle(abajo, f);
      }, { cadaMs: 1500 });
    }

    function pintarSerie(f, s, ind) {
      const x = s.xDe?.[id] ?? s.x, y = s.y[id];
      if (!x || !x.length) return;
      const k = (dia) => { let a = 0, b = ind.x.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (ind.x[m] <= dia) a = m; else b = m - 1; } return a; };
      const base = ind.y.total[k(x[0])];
      const marcas = f.operaciones.slice(0, 32).map((o) => ({ dia: o.dia, tipo: 'op', icono: o.cantidad > 0 ? '▲' : '▼', color: o.cantidad > 0 ? '--sube' : '--baja',
        texto: `${o.cantidad > 0 ? 'Compra' : 'Vende'} ${numero(Math.abs(o.cantidad), 0)} de ${o.nombre} a ${euros(o.precio)}` }));
      // Una marca por día basta: varias seguidas se pisan.
      const vistas = new Set();
      grafica.opciones({ marcas: marcas.filter((m) => { const c = `${Math.floor(m.dia / 63)}${m.icono}`; if (vistas.has(c)) return false; vistas.add(c); return true; }) });
      grafica.poner({ x, series: { suyo: y, indice: Array.from(x, (d) => y[0] * ind.y.total[k(d)] / base) } });
    }

    function pintarCabeza(donde, f) {
      const e = est[f.estrategia];
      donde.replaceChildren(seccion(`Inversor ${f.id}`,
        h('p', {}, punto(f.familia), h('strong', {}, f.estrategiaNombre), '. ', e?.descripcion ?? ''),
        f.vive ? null : h('p', { class: 'vi-aviso' }, `Se arruinó el ${fecha(f.muere)}: ${CAUSA_TEXTO[f.causa] ?? f.causa}. Vivió ${duracion(f.muere - f.nace)}.`),
        f.vive && f.embargado ? h('p', { class: 'vi-aviso' }, 'Embargado: lleva demasiado tiempo en números rojos y el banco está vendiendo sus acciones para cobrarse.') : null,
        f.vive && f.enLlamada ? h('p', { class: 'vi-aviso' }, 'Llamada de margen: ha perdido demasiado con dinero prestado y el banco está vendiendo sus acciones hasta que lo suyo vuelva a cubrir bastante parte de la cartera.') : null,
        h('dl', { class: 'cifras' },
          cifra(f.vive ? 'Patrimonio' : 'Llegó a tener', euros(f.vive ? f.patrimonio : f.maximo), f.vive ? 'lo que tiene menos lo que debe' : 'su máximo'),
          cifra('Nació', fechaCorta(f.nace), f.padre < 0 ? 'uno de los primeros' : `hija del inversor ${f.padre}`),
          f.vive ? [
            cifra('Puesto por riqueza', `${numero(f.puestoPorRiqueza.puesto, 0)}.º de ${numero(f.puestoPorRiqueza.de, 0)}`, 'entre los vivos'),
            cifra('Dinero sin invertir', euros(f.efectivo), 'en su cuenta del banco'),
            cifra('Deuda', euros(f.deuda), 'lo que le debe al banco'),
            cifra('Apalancamiento', f.apalancamiento.hoy === null ? 'sin patrimonio' : `${numero(f.apalancamiento.hoy, 2)} veces`, textoApalancamiento(f.apalancamiento)),
            cifra('Gastos al mes', euros(f.gastoMensual), 'los paga sí o sí'),
            cifra('Sueldo al mes', euros(f.sueldoMensual), 'lo que ingresa sin invertir'),
            cifra('Colchón', `${numero(f.mesesDeColchon, 1)} meses`, 'de gastos que cubre su cuenta'),
            cifra('En números rojos', `${numero(f.diasEnDescubierto, 0)} sesiones`, 'seguidas; a los 3 meses, embargo'),
          ] : null,
          f.llamadasMargen > 0 ? cifra('Llamadas de margen', numero(f.llamadasMargen, 0), `veces que el banco le ha obligado a vender; la última, el ${fechaCorta(f.ultimaLlamada)}`) : f.vive ? cifra('Llamadas de margen', 'ninguna', 'el banco nunca le ha obligado a vender por su deuda') : null),
        f.vive ? h('div', { class: 'fila-botones' }, boton(f.seguido ? 'Dejar de seguir' : 'Seguir (anotar cada día)', async () => {
          try { await cliente.seguir(f.id, !f.seguido); avisar(f.seguido ? 'Ya no se sigue.' : 'Se anotarán su patrimonio diario y todas sus operaciones desde hoy.'); } catch (err) { avisar(err.message); }
        })) : null));
    }

    let firma = '';
    function pintarDetalle(donde, f) {
      const nueva = JSON.stringify([f.id, f.vive, f.cartera, f.contratos, f.metales, f.garantia, f.debeCamara, f.operaciones.length, f.operaciones[0]?.dia, f.hijas, f.hermanas, f.genes]);
      if (nueva === firma && donde.childElementCount) return;
      firma = nueva;
      const tablaDe = (cabeceras, filas, clase = '') => h('div', { class: 'desplazable vi-alta' }, h('table', { class: `tabla ${clase}` },
        h('thead', {}, h('tr', {}, cabeceras.map((c) => h('th', { scope: 'col' }, c)))), h('tbody', {}, filas.map((celdas) => h('tr', {}, celdas.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, c)))))));
      const pariente = (p) => boton(`${p.id} · ${est[p.estrategia]?.nombre ?? p.estrategia}${p.vive ? '' : ' (arruinado)'}`, () => elegir(p.id));
      const grupo = (titulo, lista) => h('div', { class: 'vi-pila' }, h('h3', {}, titulo), lista.length
        ? h('div', { class: 'fila-botones' }, lista.slice(0, 12).map(pariente), lista.length > 12 ? h('span', { class: 'explica' }, `y ${lista.length - 12} más`) : null)
        : explica('Ninguna.'));
      donde.replaceChildren(...[
        f.vive ? seccion('Qué tiene comprado',
          f.cartera.length ? h('ul', { class: 'vi-cartera' }, f.cartera.map((c) => h('li', {},
            h('div', { class: 'vi-linea' }, h('strong', {}, c.nombre), h('span', {}, `${porcentaje(c.peso)} de su patrimonio`)),
            h('div', { class: 'vi-linea explica' }, h('span', {}, `${numero(c.acciones, 0)} ${c.id === 'oro' || c.id === 'plata' ? (c.acciones === 1 ? 'onza' : 'onzas') : 'acciones'} · ${euros(c.valor)}`),
              Number.isFinite(c.ganancia) ? h('span', { class: claseCambio(c.ganancia) }, `${porcentaje(c.ganancia, { signo: true })} sobre lo que pagó (${euros(c.coste)} por acción)`) : null),
            c.porque ? h('p', { class: 'explica' }, c.porque) : null))) : explica('Ahora no tiene ninguna acción: todo está en dinero.')) : null,
        f.vive && f.contratos ? seccion('Sus opciones y futuros',
          explica('Contratos sobre lo que hará la bolsa (en la pestaña «Derivados» se explican con ejemplos).'),
          f.contratos.length ? h('ul', { class: 'vi-cartera' }, f.contratos.map((c) => h('li', {},
            h('p', {}, fraseContrato(c, nombres)),
            h('div', { class: 'vi-linea explica' }, h('span', {}, unidadesDe(c)), h('span', {}, c.tipo === 'futuro' ? 'Se liquida cada noche' : c.valor >= 0 ? `Hoy valen ${eur(c.valor)}` : `Recomprarlas le costaría ${eur(-c.valor)}`))))) : explica('Ahora no tiene ningún contrato.'),
          f.garantia > 0 ? explica(`La cámara le tiene bloqueados ${eur(f.garantia)} de su dinero como garantía de que podrá pagar. No lo puede gastar mientras tanto.`) : null,
          f.debeCamara > 0 ? h('p', { class: 'vi-aviso' }, `Debe ${eur(f.debeCamara)} a la cámara: perdió más de lo que tenía en la cuenta.`) : null) : null,
        f.vive && f.metales ? seccion('Su oro y su plata',
          explica('Lingotes guardados en una cámara. No dan dividendos ni intereses y guardarlos cuesta un poco cada mes (en la pestaña «Oro y plata» se explican con ejemplos).'),
          f.metales.length ? h('ul', { class: 'vi-cartera' }, f.metales.map((x) => h('li', {}, h('p', {}, fraseMetal(x))))) : explica('Ahora no tiene ni oro ni plata.')) : null,
        !f.genes ? null : seccion('Sus genes frente a los de su estrategia',
          explica('Los números de su regla, comparados con la media de los inversores vivos que siguen la misma.'),
          tablaDe(['Gen', 'El suyo', 'Media'], f.genes.filter((g) => !g.clave.startsWith('testigo')).map((g) => [h('span', { class: 'vi-ajusta' }, h('strong', {}, g.nombre), h('small', { class: 'vi-gen-ayuda' }, g.ayuda)), valorGen(g.clave, g.valor), Number.isFinite(g.media) ? valorGen(g.clave, g.media) : '—']))),
        seccion('Familia', f.padre < 0 ? explica('Es uno de los primeros: no tiene madre.') : h('div', { class: 'vi-pila' }, h('h3', {}, 'Madre'), boton(`Inversor ${f.padre}`, () => elegir(f.padre))),
          grupo('Hijas', f.hijas), f.padre < 0 ? null : grupo('Hermanas', f.hermanas)),
        seccion('Diario de operaciones',
          explica(f.seguido ? 'Sus operaciones desde que se le sigue.' : 'Solo se recuerdan las 32 últimas; pulsa «Seguir» para guardarlas todas.'),
          f.operaciones.length ? tablaDe(['Fecha', 'Qué hace', 'Cuántas', 'Precio', 'Por qué'], f.operaciones.map((o) => [fechaCorta(o.dia),
            h('span', { class: o.cantidad > 0 ? 'sube' : 'baja' }, `${o.cantidad > 0 ? 'Compra' : 'Venta'} de ${o.nombre}`),
            `${numero(Math.abs(o.cantidad), 0)} acc.`, euros(o.precio), MOTIVO_TEXTO[o.motivo] ?? o.motivo]), 'tabla-diario') : explica('Todavía no ha comprado ni vendido nada.'))].filter(Boolean));
    }

    limpiar = [() => { turno++; grafica?.destruir(); grafica = null; }];
    if (id !== null && Number.isFinite(id)) mostrar();
    else cliente.lista('inversores', { orden: 'ricos', limite: 1 }).then((r) => { if (r.filas.length && id === null) { id = r.filas[0].id; mostrar(); } });
  },
  desmontar() { for (const f of limpiar) f(); limpiar = []; },
};

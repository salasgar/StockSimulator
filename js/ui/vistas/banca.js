// El banco cotizado (su balance, sus apuros y los de sus clientes) y el banco central (tipos, inflación y compras).
import { h, boton, segmentado } from '../controles.js';
import { crearGrafica } from '../graficas/graficas.js';
import { fechaCorta, porcentaje, puntos, numero } from '../formato.js';
import { F, contexto, tarjeta, cifra, cifras, tabla, variacion, selectorRango, aplicarRango, franjasDe } from './mercado/comun.js';

const PUNTOS = 60000;
const PARTIDAS = {
  activo: [['prestamos', 'Préstamos a empresas y a la economía', 'Dinero prestado fuera de la bolsa; cobra intereses por él.'],
    ['creditoMargen', 'Crédito para comprar acciones', 'Prestado a inversores para que compren más de lo que tienen.'],
    ['descubiertos', 'Descubiertos', 'Lo que deben los inversores que se han quedado en números rojos al pagar sus gastos.']],
  pasivo: [['depositos', 'Depósitos', 'El dinero que los inversores tienen guardado en el banco. El banco se lo debe.'],
    ['capital', 'Capital propio', 'El colchón del banco: lo que aguanta las pérdidas antes de no poder pagar.']],
};

let ctx = null;

export default {
  id: 'banca', nombre: 'Bancos', orden: 6,
  icono: 'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18',
  estilos: 'css/vistas-mercado.css',
  montar(cont, cliente) {
    ctx = contexto();
    let cual = cliente.params.b === 'central' ? 'central' : 'banco';
    const cuerpo = h('div', { class: 'vm-bloque' });
    const mio = ctx;
    let hijo = null, subs = [];
    const mostrar = () => {
      for (const s of subs) s.parar();
      hijo?.destruir(); hijo = contexto(); subs = [];
      cuerpo.replaceChildren();
      (cual === 'banco' ? banco : central)(cuerpo, cliente, hijo, subs);
    };
    cont.append(segmentado('Qué banco', [{ valor: 'banco', nombre: 'El banco (cotiza en bolsa)' }, { valor: 'central', nombre: 'El banco central' }], cual,
      (v) => { cual = v; cliente.fijar({ b: v }); mostrar(); }), cuerpo);
    mio.g({ destruir: () => hijo?.destruir() });
    mostrar();
  },
  desmontar() { ctx?.destruir(); ctx = null; },
};

const rangoYGrafica = (cliente, graficas) => {
  let n = Number(cliente.params.r ?? 0) || 0;
  const hoy = () => Math.max(0, (cliente.estado?.dia ?? 1) - 1);
  const aplicar = () => graficas.forEach((g) => aplicarRango(g, n, hoy()));
  return { mandos: selectorRango(n, (v) => { n = v; cliente.fijar({ r: v }); aplicar(); }), aplicar };
};

const QUIEN = (c) => (c.quien === false ? 'Nadie' : c.quien !== 'todos' ? 'Solo la estrategia Apalancado' : c.activoParaTodos ? 'Todos' : 'Todos, al acabar el rodaje');

function banco(cont, cliente, ctx, subs) {
  const prestado = h('div'), col3 = h('div', { class: 'vm-graficas' });
  const cabeza = h('div'), balance = h('div'), clientes = h('div'), movidas = h('div'), cuentas = h('div');
  const col = h('div', { class: 'vm-graficas' }), col2 = h('div', { class: 'vm-graficas' });
  const credito = ctx.g(crearGrafica(col, {
    titulo: 'Lo que presta y lo que le han dejado', alto: 260, grupo: 'banca',
    descripcion: 'En euros, cada día. El crédito para acciones es dinero prestado para comprar en bolsa. Si las acciones bajan mucho, el banco obliga a vender a quien compró así. Las franjas rojas son los crashes.',
    paneles: [{ id: 'e', formato: F.eur }],
    series: [['prestamos', 'Préstamos a la economía'], ['creditoMargen', 'Crédito para acciones'], ['depositos', 'Depósitos'], ['cajaBanco', 'Capital del banco']]
      .map(([id, nombre]) => ({ id, panel: 'e', nombre })),
  }));
  const apuros = ctx.g(crearGrafica(col2, {
    titulo: 'Inversores en apuros', alto: 260, grupo: 'banca',
    descripcion: 'Cuántos inversores están en descubierto (deben dinero) y cuántos embargados (el banco les vende sus acciones porque llevan 3 meses sin pagar). Abajo, las ventas forzosas en euros de cada día.',
    paneles: [{ id: 'n', alto: 3, formato: F.inversores, titulo: 'Inversores' }, { id: 'f', alto: 2, formato: F.eur, titulo: 'Ventas forzosas (€)' }],
    series: [{ id: 'enDescubierto', panel: 'n', nombre: 'En descubierto' }, { id: 'embargados', panel: 'n', nombre: 'Embargados' },
      { id: 'forzosas', panel: 'f', tipo: 'barras', nombre: 'Ventas forzosas', color: '--serie-8', leyenda: false }],
  }));
  const deuda = ctx.g(crearGrafica(col3, {
    titulo: 'El crédito frente a la bolsa', alto: 220, grupo: 'banca',
    descripcion: 'De cada 100 € que vale la bolsa, cuántos se han comprado con dinero prestado por el banco. Si sube mucho y después la bolsa cae, muchos tienen que vender a la vez. Las franjas rojas son los crashes.',
    paneles: [{ id: 'c', formato: 'porcentaje', cero: true }], series: [{ id: 'parte', panel: 'c', nombre: 'Crédito / valor de la bolsa', color: '--serie-2', leyenda: false }],
  }));
  const cot = h('div', { class: 'vm-graficas' });
  const { mandos, aplicar } = rangoYGrafica(cliente, [credito]);
  cont.append(cabeza, tarjeta('El balance del banco', 'Primero, lo que el banco tiene a su favor (le deben); después, con qué dinero lo presta. Las barras comparan tamaños entre sí.', balance),
    tarjeta('El banco y sus clientes', null, clientes),
    tarjeta('Invertir con dinero prestado', 'Quien pide prestado gana más cuando la bolsa sube y pierde más cuando baja. Con 100 € tuyos y 100 € prestados, una caída del 30 % te quita el 60 %.', prestado), mandos, h('div', { class: 'rejilla-2' }, col, col2), col3, cot,
    h('div', { class: 'rejilla-2' }, tarjeta('Cuentas publicadas por el banco', 'Como toda empresa cotizada, publica cada tres meses.', cuentas),
      tarjeta('Embargos, ventas forzosas, ruinas y rescates', 'Los últimos problemas de los clientes. «Margen»: quien compró con dinero prestado y ha perdido demasiado tiene que vender.', movidas)));

  let precio = null, primera = true;
  subs.push(cliente.suscribir([{ serie: 'banca', claves: ['prestamos', 'creditoMargen', 'depositos', 'cajaBanco', 'enDescubierto', 'embargados', 'forzosas'], puntos: PUNTOS }, { lista: 'sucesos', tipos: ['crash'], limite: 300 },
    { serie: 'indices', claves: ['capitalizacion'], puntos: PUNTOS }], ([b, s, ind]) => {
    deuda.poner({ x: b.x, series: { parte: Array.from(b.y.creditoMargen, (v, k) => v / ind.y.capitalizacion[k]) } });
    deuda.opciones({ franjas: franjasDe(s.filas) });
    credito.poner({ x: b.x, series: b.y });
    apuros.poner({ x: b.x, series: b.y });
    credito.opciones({ franjas: franjasDe(s.filas) });
    if (primera && b.x.length > 1) { primera = false; aplicar(); }
  }, { cadaMs: 750 }));

  subs.push(cliente.suscribir([{ ficha: 'banco', clave: null }], ([f]) => {
    const hay = f.empresa !== null && f.empresa !== undefined;
    cabeza.replaceChildren(tarjeta(null, null,
      h('div', { class: 'vm-titulo' }, h('h2', {}, hay ? f.nombre : 'El banco'), hay && h('span', { class: 'etiqueta' }, f.simbolo),
        hay && boton('Ver como empresa', () => cliente.ir('empresa', { e: f.empresa }))),
      h('p', { class: 'explica' }, 'Guarda el dinero de los inversores, les presta para comprar acciones y les cobra intereses muy altos si se quedan en números rojos. Además cotiza en bolsa: se pueden comprar sus acciones.'),
      !hay && h('p', { class: 'explica' }, 'Ya no cotiza en bolsa.'),
      hay && cifras(
        cifra('Precio de la acción', F.precio(f.precio), 'Lo que cuesta una acción del banco'),
        cifra('Último año', variacion(f.variacion.d252), 'Cambio del precio'),
        cifra('Capitalización', F.eur(f.capitalizacion), 'Lo que vale el banco en bolsa'),
        cifra('Dividendo', F.pct(f.dividendo), f.sinDividendo ? 'Ahora no reparte: no le dejan' : 'Lo que reparte al año, sobre el precio'))));

    const B = f.balance, max = Math.max(1, ...Object.values(B).map(Math.abs));
    const lado = (titulo, lista) => h('div', {}, h('h3', {}, titulo), lista.map(([k, nombre, ayuda]) => h('div', { class: 'vm-partida' },
      h('div', {}, h('span', {}, nombre), h('strong', {}, F.eur(B[k]))),
      h('div', { class: 'vm-barra', style: `width:${Math.max(0, B[k]) / max * 100}%` }), h('p', {}, ayuda))));
    balance.replaceChildren(h('div', { class: 'vm-balance' }, lado('Lo que le deben', PARTIDAS.activo), lado('Con qué dinero', PARTIDAS.pasivo)));

    clientes.replaceChildren(cifras(
      cifra('Solvencia', porcentaje(f.solvencia), `Capital por cada euro prestado. El mínimo es ${porcentaje(f.capitalMinimo)}`),
      cifra('En descubierto', F.inversores(f.enDescubierto), 'Deben dinero en su cuenta'),
      cifra('Embargados', F.inversores(f.embargados), 'El banco les está vendiendo sus bienes'),
      cifra('Con deuda', F.inversores(f.conCredito), 'Han pedido prestado o están en rojo'),
      cifra('Interés del descubierto', `${porcentaje(f.interesDescubierto)} al año`, 'Lo que se cobra a quien está en rojo'),
      cifra('Interés de los depósitos', `${porcentaje(f.interesDepositos, { decimales: 2 })} al año`, 'Lo que se paga por guardar dinero'),
      cifra('Perdido por impagos', F.eur(f.perdidas), 'Deudas que ya no se cobrarán'),
      cifra('Ayudas públicas', F.eur(f.ayudasPublicas), 'Dinero que ha puesto el Estado para salvarlo'),
      cifra('Beneficio desde la última publicación', F.eur(f.beneficioDesdeUltimaPublicacion), 'Lo que ha ganado o perdido estos meses')));

    const c = f.credito;
    prestado.replaceChildren(cifras(
      cifra('Quién puede', QUIEN(c), 'Se cambia en Reglas, en «Apalancamiento»'),
      c.quien !== false && cifra('Máximo', `${numero(c.maximo, Number.isInteger(c.maximo) ? 0 : 1)} veces`, 'Cartera que deja tener el banco por cada euro propio'),
      c.quien !== false && cifra('Interés', `${porcentaje(c.interes)} al año`, 'Lo que paga quien pide para comprar'),
      cifra('Endeudados para invertir', F.inversores(c.endeudados), c.endeudados ? `De media tienen en bolsa ${numero(c.mediaVeces, 2)} veces lo suyo` : 'Ahora nadie debe dinero por comprar'),
      c.activoParaTodos && cifra('Querrían endeudarse', F.inversores(c.quieren), 'Muchos no llegan a pedir: antes gastan lo suyo, o el banco no presta más'),
      cifra('Crédito frente a la bolsa', porcentaje(c.sobreBolsa), c.quien !== false ? `El banco no pasa hoy del ${porcentaje(c.topeSobreBolsa)}` : 'De lo que vale la bolsa'),
      cifra('Llamadas de margen', numero(c.llamadasUltimoAnio, 0), 'En el último año: el banco les obligó a vender'),
      cifra('Perdido con arruinados', F.eur(c.perdidoConArruinados), `${F.inversores(c.arruinadosConDeuda)} debían más de lo que tenían; el resto lo pagó el banco`)));

    cuentas.replaceChildren(tabla(['Publicado', 'Ingresos', 'Beneficio', 'Dividendo'], (f.resultados ?? []).map((r) => [
      fechaCorta(r.dia), F.eur(r.ventas), h('span', { class: r.beneficio < 0 ? 'baja' : '' }, F.eur(r.beneficio)), F.eur(r.dividendo)]), 'Todavía no ha publicado resultados.'));
    const NOMBRE = { embargo: 'Embargo', margen: 'Venta forzosa (margen)', rescate: 'Rescate del banco', ruina: 'Ruina' };
    const hayInversor = cliente.vistas.some((v) => v.id === 'inversor');
    movidas.replaceChildren(tabla(['Fecha', 'Qué pasó', 'A quién', 'Cuánto'], f.sucesos.map((s) => [fechaCorta(s.dia), NOMBRE[s.tipo] ?? s.tipo,
      s.inversor !== undefined ? (hayInversor ? boton(`Inversor ${s.inversor}`, () => cliente.ir('inversor', { i: s.inversor }), { class: 'enlace' }) : `Inversor ${s.inversor}`) : s.quien === 'creador' ? 'Creador de mercado' : 'El banco',
      typeof s.valor === 'number' ? F.eur(s.tipo === 'ruina' ? s.patrimonio ?? s.valor : s.valor) : '—']), 'Ningún problema todavía.'));

    if (hay && !precio) {
      precio = ctx.g(crearGrafica(cot, {
        titulo: 'La acción del banco', alto: 220, grupo: 'banca',
        descripcion: 'Precio de una acción del banco. Sus beneficios dependen de los intereses que cobra y de los impagos que sufre.',
        paneles: [{ id: 'p', escala: 'log', formato: F.precio }], series: [{ id: 'p', panel: 'p', nombre: f.simbolo }],
      }));
      subs.push(cliente.suscribir([{ serie: 'empresas', claves: [`cierre:${f.empresa}`], puntos: PUNTOS }], ([r]) => precio.poner({ x: r.x, series: { p: r.y[`cierre:${f.empresa}`] } }), { cadaMs: 1000 }));
    }
  }, { cadaMs: 1000 }));
}

const MODOS = { taylor: 'Sigue una regla (la de Taylor)', fijo: 'Tipo fijo', trayectoria: 'Sigue un guion marcado' };

function central(cont, cliente, ctx, subs) {
  const cabeza = h('div'), regla = h('div'), movs = h('div'), cartera = h('div');
  const col = h('div', { class: 'vm-graficas' }), col2 = h('div', { class: 'vm-graficas' });
  const tipos = ctx.g(crearGrafica(col, {
    titulo: 'Tipos de interés e inflación', alto: 280, grupo: 'central',
    descripcion: 'El tipo oficial es el precio del dinero a corto plazo; el de largo plazo, el de préstamos a muchos años; el neutral, el que ni frena ni acelera la economía. La inflación es la subida de precios en un año.',
    paneles: [{ id: 't', formato: 'porcentaje' }],
    series: [['tipo', 'Tipo oficial'], ['tipoLargo', 'Largo plazo'], ['tipoNeutral', 'Neutral'], ['inflacion', 'Inflación']].map(([id, nombre]) => ({ id, panel: 't', nombre })),
  }));
  const dinero = ctx.g(crearGrafica(col2, {
    titulo: 'El dinero frente a la bolsa', alto: 280, grupo: 'central',
    descripcion: 'El dinero que los inversores tienen en el banco y el valor de toda la bolsa, en euros (escala logarítmica). Sirve para ver si crecen a la vez; no dice cuál empuja a cuál.',
    paneles: [{ id: 'd', formato: F.eur, escala: 'log' }],
    series: [{ id: 'depositos', panel: 'd', nombre: 'Dinero de los inversores en el banco' },
      { id: 'capitalizacion', panel: 'd', nombre: 'Valor de la bolsa' }, { id: 'carteraCentral', panel: 'd', nombre: 'Cartera del banco central' }],
  }));
  const { mandos, aplicar } = rangoYGrafica(cliente, [tipos]);

  // ---------------- mandos
  const info = cliente.info.parametros;
  const valorTipo = h('strong', {}), tipoMano = h('input', { type: 'range', min: 0, max: 0.15, step: 0.0025, value: info['central.tipoFijo'] ?? 0.03, 'aria-label': 'Tipo de interés fijado a mano' });
  const pintaTipo = () => { valorTipo.textContent = porcentaje(Number(tipoMano.value), { decimales: 2 }); };
  tipoMano.addEventListener('input', pintaTipo); pintaTipo();
  const poner = async (cambios, texto) => {
    const r = await cliente.parametros(cambios).catch((e) => ({ avisos: [e.message], aplicados: [] }));
    for (const a of r.avisos ?? []) cliente.avisar(a);
    if (r.aplicados?.length) cliente.avisar(`${texto} Vale desde el día siguiente.`);
  };
  const compra = h('input', { type: 'range', min: 0, max: 0.05, step: 0.0025, value: info['central.qeAcciones'] ?? 0, 'aria-label': 'Compra de acciones al año' });
  const valorCompra = h('strong', {});
  const pintaCompra = () => { valorCompra.textContent = `${porcentaje(Number(compra.value))} de la bolsa al año`; };
  compra.addEventListener('input', pintaCompra); pintaCompra();
  const panelMandos = tarjeta('Ponte en el lugar del banco central',
    'Estos cambios se aplican en marcha a tu simulación. No quedan guardados en el enlace para compartir: para eso, cámbialos en «Reglas».',
    h('div', { class: 'vm-mando' }, h('span', {}, 'Tipo a mano:'), tipoMano, valorTipo,
      boton('Fijar este tipo', () => poner({ 'central.modo': 'fijo', 'central.tipoFijo': Number(tipoMano.value) }, `Tipo fijado en ${valorTipo.textContent}.`)),
      boton('Volver a la regla', () => poner({ 'central.modo': 'taylor' }, 'El banco central vuelve a seguir su regla.'))),
    h('div', { class: 'vm-mando' }, h('span', {}, 'Comprar acciones:'), compra, valorCompra,
      boton('Aplicar', () => poner({ 'central.qeAcciones': Number(compra.value) }, 'Compra de acciones cambiada.'))),
    h('p', { class: 'explica' }, 'Las compras de acciones solo ocurren mientras el tipo oficial está en 0 %: es el último recurso cuando ya no se puede bajar más.'),
    boton('Abrir las reglas', () => cliente.abrirPanel()));

  cont.append(cabeza, tarjeta('Cómo decide', null, regla), panelMandos, mandos, h('div', { class: 'rejilla-2' }, col, col2),
    h('div', { class: 'rejilla-2' }, tarjeta('Últimos cambios del tipo', 'Las cifras de al lado son las de ese día. Que coincidan no prueba que fueran la única razón.', movs), tarjeta('Lo que tiene comprado', null, cartera)));

  let ult = null, primera = true;
  subs.push(cliente.suscribir([
    { serie: 'banca', claves: ['tipo', 'tipoLargo', 'tipoNeutral', 'inflacion', 'brecha', 'depositos', 'carteraCentral'], puntos: PUNTOS },
    { serie: 'indices', claves: ['capitalizacion'], puntos: PUNTOS },
    { ficha: 'central', clave: null },
    { lista: 'sucesos', tipos: ['crash'], limite: 300 },
  ], ([b, i, f, s]) => {
    ult = f;
    tipos.poner({ x: b.x, series: b.y });
    dinero.poner({ x: b.x, series: { ...b.y, capitalizacion: { x: i.x, y: i.y.capitalizacion } } });
    tipos.opciones({ franjas: franjasDe(s.filas) });
    if (primera && b.x.length > 1) { primera = false; aplicar(); }
    pintar(f, b);
  }, { cadaMs: 750 }));

  function pintar(f, b) {
    const m = f.mandos, ultimo = f.ultimoMovimiento;
    cabeza.replaceChildren(tarjeta(null, null, h('h2', {}, 'El banco central'),
      h('p', { class: 'explica' }, 'No cotiza ni busca ganar dinero. Decide el tipo de interés para que los precios no suban demasiado ni la economía se pare. Aquí, un tipo más alto hace que lo mismo valga menos hoy, y también encarece las deudas.'),
      cifras(
        cifra('Tipo oficial', porcentaje(f.tipo, { decimales: 2 }), 'Al año'),
        cifra('Tipo a largo plazo', porcentaje(f.tipoLargo, { decimales: 2 }), 'Al año'),
        cifra('Inflación', porcentaje(f.inflacion), `Su objetivo es ${porcentaje(m['central.objetivo'])}`),
        cifra('Actividad económica', porcentaje(f.brecha, { signo: true }), 'Frente a lo normal: positivo, va a toda máquina'),
        cifra('Modo', MODOS[f.modo] ?? f.modo, 'Cómo decide'),
        cifra('Último cambio', ultimo ? `${ultimo.cambio > 0 ? '+' : ''}${puntos(ultimo.cambio, { decimales: 2 })}` : 'ninguno', ultimo ? fechaCorta(ultimo.dia) : 'El tipo no se ha movido'))));

    if (f.modo === 'taylor') {
      const t = m['central.neutralReal'] + f.inflacion + 0.5 * (f.inflacion - m['central.objetivo']) + 0.5 * f.brecha + (m['central.faseSesgo'] > 0 ? 0 : m['central.sesgo']);
      regla.replaceChildren(...[
        h('p', { class: 'explica' }, 'Se reúne unas 8 veces al año. Calcula el tipo que «tocaría» sumando el tipo real neutral, la inflación, la mitad de lo que la inflación se pasa del objetivo y la mitad de lo que la economía se sale de lo normal; y se acerca poco a poco (una cuarta parte cada vez), en pasos de 0,25 puntos.'),
        cifras(
          cifra('Tipo real neutral', porcentaje(m['central.neutralReal'], { decimales: 2 }), 'Ni frena ni acelera'),
          cifra('+ Inflación', porcentaje(f.inflacion, { decimales: 2 }), 'La de ahora'),
          cifra('+ Exceso de inflación', puntos(0.5 * (f.inflacion - m['central.objetivo']), { decimales: 2, signo: true }), 'La mitad de lo que se desvía'),
          cifra('+ Actividad', puntos(0.5 * f.brecha, { decimales: 2, signo: true }), 'La mitad de la brecha'),
          cifra('Sesgo', puntos(m['central.sesgo'], { decimales: 2, signo: true }), m['central.faseSesgo'] > 0 ? `Solo en fases de ${numero(m['central.faseSesgo'])} años` : 'Negativo = dinero barato a propósito'),
          cifra('Pide la regla', porcentaje(Math.max(0, t), { decimales: 2 }), 'Sin contar los ajustes por la bolsa')),
        (m['central.rescate'] > 0 || m['central.viento'] > 0) && h('p', { class: 'explica' },
          `Además mira la bolsa: ${m['central.rescate'] > 0 ? `baja ${puntos(m['central.rescate'])} por cada 10 % que ha caído en 6 meses. ` : ''}${m['central.viento'] > 0 ? `sube ${puntos(m['central.viento'])} por cada 10 % de subida anual por encima del primer 10 %.` : ''}`)].filter(Boolean));
    } else {
      regla.replaceChildren(h('p', { class: 'explica' }, f.modo === 'fijo' ? `El tipo está fijado en ${porcentaje(m['central.tipoFijo'], { decimales: 2 })} pase lo que pase.` : 'El tipo sigue el guion que marca el experimento, sin mirar la inflación ni la economía.'));
    }

    const enDia = (clave, dia) => {
      let k = b.x.length - 1;
      while (k > 0 && b.x[k] > dia) k--;
      return b.y[clave][k];
    };
    movs.replaceChildren(tabla(['Fecha', 'Cambio', 'Tipo nuevo', 'Inflación', 'Actividad'], f.movimientos.map((s) => [
      fechaCorta(s.dia), h('span', { class: s.cambio > 0 ? 'sube' : 'baja' }, `${s.cambio > 0 ? 'Sube' : 'Baja'} ${puntos(Math.abs(s.cambio), { decimales: 2 })}`),
      porcentaje(s.valor, { decimales: 2 }), porcentaje(enDia('inflacion', s.dia)), porcentaje(enDia('brecha', s.dia), { signo: true })]), 'El tipo no se ha movido todavía.'));

    cartera.replaceChildren(
      cifras(cifra('Dinero creado', F.eur(f.dineroCreado), 'Para comprar acciones'), cifra('Valor de la bolsa', F.eur(f.capitalizacion), 'Para comparar')),
      tabla(['Activo', 'Participaciones', 'Valor'], f.cartera.map((c) => [`${c.simbolo} · ${c.nombre}`, numero(c.acciones, 0), F.eur(c.valor)]), 'No ha comprado nada.'));
  }
}

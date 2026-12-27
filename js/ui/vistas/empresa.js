// Una empresa: su precio (línea o velas, con medias), volumen, PER, beneficios, ficha, accionistas y comparación con otras.
import { h, boton, seleccion, segmentado } from '../controles.js';
import { crearGrafica } from '../graficas/graficas.js';
import { fechaCorta, fecha, numero, porcentaje } from '../formato.js';
import { F, contexto, tarjeta, cifra, cifras, tabla, variacion, selectorRango, aplicarRango, franjasDe, marcasDe, casilla, media } from './mercado/comun.js';
import { accionariado } from './mercado/accionistas.js';

const PERIODOS = [{ valor: 'linea', nombre: 'Línea (día)' }, { valor: 'semana', nombre: 'Velas semana' }, { valor: 'mes', nombre: 'Velas mes' }, { valor: 'trimestre', nombre: 'Velas trimestre' }];
const ESCALAS = [{ valor: 'lineal', nombre: 'Lineal' }, { valor: 'log', nombre: 'Logarítmica' }, { valor: 'porcentaje', nombre: 'En %' }];
const MEDIAS = [20, 50, 200];
const PUNTOS = 60000;
const NEGOCIO = {
  'tecnologia': 'Vende tecnología. Crece deprisa, reparte poco dividendo y su precio se mueve mucho.',
  'consumo-basico': 'Vende cosas que se compran siempre, como comida o jabón. Suele aguantar bien las malas épocas.',
  'consumo-ciclico': 'Vende cosas que se pueden dejar para más adelante (coches, viajes, ropa). Sufre mucho en las crisis.',
  'salud': 'Se dedica a la salud: medicinas, clínicas o aparatos. Se nota poco en las crisis.',
  'industria': 'Fabrica o construye para otras empresas. Va como vaya la economía.',
  'energia': 'Vive de la energía y las materias primas, con precios muy cambiantes.',
  'servicios-publicos': 'Presta servicios básicos (luz, agua, teléfono). Tranquila, con mucho dividendo y bastante deuda.',
  'finanzas': 'Negocio de dinero: banca, seguros o inversión. Muy sensible a los tipos de interés y a las crisis.',
};

let ctx = null;

export default {
  id: 'empresa', nombre: 'Empresa', orden: 2,
  icono: 'M4 20V6h16v14M9 10h2M13 10h2M9 14h2M13 14h2M2 20h20',
  estilos: 'css/vistas-mercado.css',
  montar(cont, cliente) {
    ctx = contexto();
    const caja = h('div', { class: 'vm-bloque' }, h('p', { class: 'explica' }, 'Cargando…'));
    cont.append(caja);
    const mio = ctx;
    cliente.lista('empresas', { quebradas: true }).then((l) => {
      if (ctx !== mio) return;   // la vista se ha desmontado mientras tanto
      const pedido = Number(cliente.params.e);
      const vivas = l.filas.filter((f) => f.muere < 0).sort((a, b) => b.capitalizacion - a.capitalizacion);
      const emp = l.filas.find((f) => f.id === pedido && cliente.params.e !== undefined) ?? vivas[0];
      if (!emp) { caja.replaceChildren(h('p', { class: 'explica' }, 'No hay ninguna empresa cotizada.')); return; }
      caja.replaceChildren();
      pintar(caja, cliente, l.filas, emp);
    });
  },
  desmontar() { ctx?.destruir(); ctx = null; },
};

function pintar(cont, cliente, todas, emp) {
  const id = emp.id, sector = emp.sector, hoy = () => Math.max(0, (cliente.estado?.dia ?? 1) - 1);
  let velas = cliente.params.g || 'linea', escala = cliente.params.esc || 'log', rango = Number(cliente.params.r ?? 0) || 0;
  let conDividendos = cliente.params.div === '1';
  const otras = String(cliente.params.c ?? '').split('-').filter((x) => x === 'sector' || x === 'indice' || (x !== '' && Number(x) !== id && todas.some((f) => f.id === Number(x))));
  const abrir = (extra) => cliente.ir('empresa', { ...(velas !== 'linea' ? { g: velas } : {}), ...(rango ? { r: rango } : {}), e: id, c: otras.join('-'), ...extra });

  // ---------------- selector y cabecera
  const orden = [...todas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const elegir = seleccion('Empresa', orden.map((f) => ({ valor: f.id, nombre: `${f.simbolo} · ${f.nombre}${f.muere >= 0 ? ' (quebrada)' : ''}` })), id, (v) => cliente.ir('empresa', { e: v }));
  const cabecera = h('div'), datos = h('div');
  cont.append(h('div', { class: 'fila-botones' }, boton('← Mercado', () => cliente.ir('mercado')), elegir), cabecera, datos);

  const pintarCabecera = (f) => {
    cabecera.replaceChildren(tarjeta(null, null,
      h('div', { class: 'vm-titulo' }, h('h2', {}, `${f.nombre} (${f.simbolo})`), h('span', { class: 'etiqueta' }, f.sectorNombre),
        f.esBanco && h('span', { class: 'etiqueta etiqueta-aviso' }, 'el banco cotizado'),
        f.esBanco && cliente.vistas.some((v) => v.id === 'banca') && boton('Ver su balance', () => cliente.ir('banca'))),
      h('p', { class: 'explica' }, `Empresa inventada. ${NEGOCIO[f.sector] ?? ''} Cotiza desde el ${fecha(Math.max(0, f.nace))}.${f.muere >= 0 ? ` Quebró el ${fecha(f.muere)}: sus acciones ya no valen nada.` : ''}`)));
  };
  const pintarDatos = (f) => {
    if (f.muere >= 0) { datos.replaceChildren(); return; }
    datos.replaceChildren(tarjeta(null, null, cifras(
      cifra('Precio de una acción', F.precio(f.precio), 'Lo que costaría comprar un trocito de la empresa'),
      cifra('Hoy / mes / año', h('span', {}, variacion(f.variacion.d1), ' / ', variacion(f.variacion.d21), ' / ', variacion(f.variacion.d252)), 'Cambio del precio'),
      cifra('Capitalización', F.eur(f.capitalizacion), 'Lo que vale la empresa entera en bolsa'),
      cifra('Acciones', F.acc(f.acciones), 'Trozos en que está dividida'),
      cifra('PER', F.veces(f.per), 'Años de beneficios que se pagan al comprarla'),
      cifra('Precio / valor contable', F.veces(f.pvc), 'Precio frente a lo que tiene menos lo que debe'),
      cifra('Dividendo al año', `${F.pct(f.dividendo)} (${F.precio(f.dpa)} por acción)`, 'Dinero que reparte, sobre el precio'),
      cifra('Beneficio por acción', `${F.precio(f.bpa)} al año`, 'Lo ganado en los 4 últimos trimestres'),
      cifra('Rentabilidad de su capital', F.pct(f.roe), 'Beneficio anual sobre el dinero de los dueños (ROE)'),
      cifra('Deuda / recursos propios', F.veces(f.deuda), 'Cuánto debe por cada euro de los dueños'),
      cifra('Volatilidad al año', F.pct(f.volatilidad), 'Cuánto suele moverse el precio'),
      cifra('Por debajo de su máximo', F.pct(f.caidaMaxima), 'Cuánto le falta para su precio más alto de siempre'))));
  };
  pintarCabecera(emp); pintarDatos(emp);

  // ---------------- precio
  const medias = { 20: false, 50: true, 200: true };
  const cajaPrecio = h('div', { class: 'vm-graficas' });
  let precio = null, sub = null, sucesos = [], crashes = [];
  const marcar = () => precio?.opciones({ franjas: franjasDe(crashes), marcas: marcasDe(sucesos, ['split', 'ampliacion', 'quiebra', 'opv']) });
  function crearPrecio() {
    if (precio) ctx.quitar(precio);
    sub?.parar();
    const conVelas = velas !== 'linea';
    precio = ctx.g(crearGrafica(cajaPrecio, {
      titulo: `Precio de ${emp.nombre}`, alto: 420, grupo: 'empresa',
      descripcion: `Lo que costaba una acción cada día. ${conVelas ? 'Cada vela resume un periodo: el cuerpo va del primer al último precio (hueco si subió, relleno si bajó) y los palos marcan el máximo y el mínimo. ' : ''}La media de 20, 50 o 200 días suaviza los altibajos para ver la tendencia. Debajo, cuántas acciones se han comprado y vendido.`,
      paneles: [{ id: 'precio', alto: 3, escala, formato: F.precio }, { id: 'volumen', alto: 1, formato: 'compacto', titulo: 'Volumen (acciones)' }],
      series: [{ id: 'precio', panel: 'precio', nombre: 'Precio', tipo: conVelas ? 'velas' : 'linea' },
        ...MEDIAS.map((n, k) => ({ id: `mm${n}`, panel: 'precio', nombre: `Media de ${n} días`, color: `--serie-${[4, 2, 7][k]}`, grosor: 1.3 })).filter((x) => medias[x.id.slice(2)]),
        { id: 'volumen', panel: 'volumen', tipo: 'barras', nombre: 'Volumen', color: '--tinta-apagada', leyenda: false }],
    }));
    marcar();
    const ajuste = conDividendos ? 'dividendos' : undefined;
    const q = [{ serie: 'empresas', claves: [`cierre:${id}`, `volumen:${id}`], puntos: PUNTOS, ajuste }];
    if (conVelas) q.push({ serie: 'velas', quien: id, periodo: velas, puntos: 3000, ajuste });
    let primera = true;
    sub = cliente.suscribir(q, ([r, v]) => {
      const cierre = r.y[`cierre:${id}`];
      const series = { volumen: { x: r.x, y: r.y[`volumen:${id}`] }, precio: v ? { x: v.x, ...v.y } : { x: r.x, y: cierre } };
      for (const n of MEDIAS) if (medias[n]) series[`mm${n}`] = { x: r.x, y: media(cierre, n) };
      precio.poner({ x: r.x, series });
      if (primera && r.x.length > 1) { primera = false; aplicarRango(precio, rango, hoy()); }
    }, { cadaMs: 500 });
  }
  const mandos = h('div', { class: 'vm-mandos' },
    segmentado('Cómo dibujar el precio', PERIODOS, velas, (v) => { velas = v; cliente.fijar({ g: v }); crearPrecio(); }),
    segmentado('Escala', ESCALAS, escala, (v) => { escala = v; cliente.fijar({ esc: v }); precio.escala('precio', v); }),
    selectorRango(rango, (n) => { rango = n; cliente.fijar({ r: n }); aplicarRango(precio, n, hoy()); }),
    h('div', { class: 'fila-botones' }, h('span', { class: 'explica' }, 'Medias:'), MEDIAS.map((n) => casilla(`${n} días`, medias[n], (s) => { medias[n] = s; crearPrecio(); }))),
    casilla('contar los dividendos en el precio', conDividendos, (s) => { conDividendos = s; cliente.fijar({ div: s ? 1 : 0 }); crearPrecio(); }));
  cont.append(h('section', { class: 'vm-bloque' }, mandos, cajaPrecio));

  // ---------------- comparar
  const nombreDe = (x) => (x === 'sector' ? `Sector: ${emp.sectorNombre}` : x === 'indice' ? 'Índice global' : todas.find((f) => f.id === Number(x))?.simbolo ?? x);
  const anadir = (x) => { if (x === '' || otras.includes(x)) return; if (otras.length >= 7) { cliente.avisar('Se pueden comparar 8 empresas como mucho.'); return; } abrir({ c: [...otras, x].join('-') }); };
  const comparar = tarjeta('Comparar',
    `Pone varios precios a la misma escala: todos parten de 0 % al comienzo del periodo que se ve, así que la línea más alta es la que más ha subido desde entonces.`,
    h('div', { class: 'vm-chips' },
      seleccion('Añadir a la comparación', [{ valor: '', nombre: 'Añadir otra empresa…' }, ...orden.filter((f) => f.id !== id && f.muere < 0).map((f) => ({ valor: f.id, nombre: `${f.simbolo} · ${f.nombre}` }))], '', anadir),
      !otras.includes('sector') && boton('+ Su sector', () => anadir('sector')),
      !otras.includes('indice') && boton('+ El índice', () => anadir('indice')),
      otras.map((x) => boton(`${nombreDe(x)} ✕`, () => abrir({ c: otras.filter((y) => y !== x).join('-') }), { 'aria-label': `Quitar ${nombreDe(x)}` }))));
  cont.append(comparar);
  if (otras.length) {
    const cajaComp = h('div', { class: 'vm-graficas' });
    cont.append(cajaComp);
    const empresas = [String(id), ...otras.filter((x) => x !== 'sector' && x !== 'indice')];
    const indices = otras.filter((x) => x === 'sector' || x === 'indice').map((x) => (x === 'sector' ? `sector:${sector}` : 'global'));
    const comp = ctx.g(crearGrafica(cajaComp, {
      titulo: `${emp.simbolo} frente a lo elegido`, alto: 320, grupo: 'empresa', paneles: [{ id: 'c', escala: 'porcentaje' }],
      series: [...empresas.map((x, k) => ({ id: `cierre:${x}`, panel: 'c', nombre: nombreDe(x), color: `--serie-${k + 1}`, grosor: k ? 1.5 : 2.5 })),
        ...indices.map((x) => ({ id: x, panel: 'c', nombre: x === 'global' ? 'Índice global' : `Sector ${emp.sectorNombre}`, color: x === 'global' ? '--tinta' : '--tinta-apagada', discontinua: true }))],
    }));
    const q = [{ serie: 'empresas', claves: empresas.map((x) => `cierre:${x}`), puntos: PUNTOS }];
    if (indices.length) q.push({ serie: 'indices', claves: indices, puntos: PUNTOS });
    let primera = true;
    cliente.suscribir(q, ([r, i]) => {
      comp.poner({ x: r.x, series: { ...r.y, ...(i?.y ?? {}) } });
      if (primera && r.x.length > 1) { primera = false; aplicarRango(comp, rango, hoy()); }
    }, { cadaMs: 750 });
  }

  // ---------------- PER y beneficios
  const colPer = h('div', { class: 'vm-graficas' }), colBpa = h('div', { class: 'vm-graficas' });
  const per = ctx.g(crearGrafica(colPer, {
    titulo: 'PER: ¿cara o barata?', alto: 220, grupo: 'empresa',
    descripcion: 'El PER es el precio dividido por el beneficio anual por acción. La franja es lo que ha sido habitual en esta empresa (8 de cada 10 días). Por encima, está más cara que de costumbre. Si hay un hueco, la empresa perdía dinero o el PER pasaba de 100.',
    paneles: [{ id: 'per', formato: F.veces }],
    series: [{ id: 'banda', panel: 'per', nombre: 'Franja habitual', tipo: 'banda', color: '--tinta-apagada' }, { id: 'per', panel: 'per', nombre: 'PER', color: '--serie-1' }],
  }));
  const bpa = ctx.g(crearGrafica(colBpa, {
    titulo: 'Beneficio y dividendo por acción', alto: 220, grupo: 'empresa',
    descripcion: 'Lo que ha ganado la empresa en el último año por cada acción y la parte que ha repartido entre sus dueños, en euros.',
    paneles: [{ id: 'b', formato: F.precio }],
    series: [{ id: `bpa:${id}`, panel: 'b', nombre: 'Beneficio por acción' }, { id: `dpa:${id}`, panel: 'b', nombre: 'Dividendo por acción' }],
  }));
  cont.append(h('div', { class: 'rejilla-2' }, colPer, colBpa));

  // ---------------- accionistas
  const acc = accionariado(ctx, cliente, id);
  cont.append(acc.grafica, h('div', { class: 'rejilla-2' },
    tarjeta('Quién ha comprado y quién ha vendido', 'Cómo ha cambiado el reparto de las acciones en el último mes. «p. p.» son puntos porcentuales: pasar del 10 % al 12 % es subir 2 puntos.', acc.cambios),
    tarjeta('Los mayores accionistas', 'Los diez que más acciones tienen hoy. Cada inversor representa a un grupo de personas que invierten igual.', acc.mayores)));

  // ---------------- cuentas y sucesos
  const cuentas = h('div'), balance = h('div'), hechos = h('div');
  cont.append(tarjeta('Cuenta de resultados', 'Cada tres meses la empresa publica lo que ha vendido, lo que ha ganado y lo que reparte. El número de acciones baja si recompra las suyas y sube si amplía capital o divide las acciones.', balance, cuentas),
    tarjeta('Historia de la empresa', 'Desdoblamientos, ampliaciones de capital (vende acciones nuevas para conseguir dinero), salida a bolsa y quiebra.', hechos));

  let primerPer = true;
  cliente.suscribir([
    { serie: 'empresas', claves: [`per:${id}`], puntos: PUNTOS },
    { serie: 'fundamentales', claves: [`bpa:${id}`, `dpa:${id}`], puntos: 3000, reduce: 'ultimo' },
    acc.consulta,
  ], ([p, f, a]) => {
    const y = Float32Array.from(p.y[`per:${id}`], (v) => (v > 0 && v <= 100 ? v : NaN));
    const o = [...y].filter((v) => v === v).sort((x, z) => x - z);
    const q = (t) => (o.length ? o[Math.floor(t * (o.length - 1))] : NaN);
    const fija = (v) => new Float32Array(y.length).fill(v);
    per.poner({ x: p.x, series: { per: y, banda: { x: p.x, inf: fija(q(0.1)), sup: fija(q(0.9)) } } });
    bpa.poner({ x: f.x, series: f.y });
    acc.ponerSerie(a);
    if (primerPer && p.x.length > 1) { primerPer = false; aplicarRango(per, rango, hoy()); }
  }, { cadaMs: 1500 });

  cliente.suscribir([
    { ficha: 'empresa', clave: id },
    { lista: 'sucesos', empresa: id, tipos: ['split', 'ampliacion', 'opv', 'quiebra', 'rescate'], limite: 200 },
    { lista: 'sucesos', tipos: ['crash'], limite: 300 },
  ], ([f, s, c]) => {
    sucesos = s.filas; crashes = c.filas;
    marcar();
    if (f.muere < 0) { pintarDatos(f); acc.ponerFicha(f); } else datos.replaceChildren();
    if (f.cuentas) balance.replaceChildren(cifras(
      cifra('Dinero en caja', F.eur(f.cuentas.caja), 'Lo que tiene disponible'),
      cifra('Deuda', F.eur(f.cuentas.deuda), 'Lo que debe'),
      cifra('Recursos propios', F.eur(f.cuentas.recursosPropios), 'Lo que tiene menos lo que debe'),
      cifra('Parte que reparte', porcentaje(f.cuentas.reparto), 'Del beneficio, como dividendo')));
    cuentas.replaceChildren(tabla(['Publicado', 'Ventas', 'Beneficio', 'Dividendo pagado', 'Beneficio por acción', 'Acciones'], (f.resultados ?? []).map((r) => [
      fechaCorta(r.dia), F.eur(r.ventas), h('span', { class: r.beneficio < 0 ? 'baja' : '' }, F.eur(r.beneficio)), F.eur(r.dividendo), F.precio(r.bpa),
      r.bpa ? F.acc(Math.round(r.beneficio / r.bpa)) : '—']), 'Todavía no ha publicado resultados.'));
    hechos.replaceChildren(tabla(['Fecha', 'Qué pasó'], s.filas.map((x) => [fechaCorta(x.dia),
      x.tipo === 'split' ? `Cada acción se convierte en ${numero(x.valor)} (el precio baja en la misma proporción)` : x.tipo === 'ampliacion' ? `Ampliación de capital de ${F.eur(x.valor)}`
        : x.tipo === 'opv' ? 'Sale a bolsa' : x.tipo === 'quiebra' ? 'Quiebra' : 'Rescate']), 'Sin sobresaltos hasta ahora.'));
  }, { cadaMs: 1500 });

  crearPrecio();
}

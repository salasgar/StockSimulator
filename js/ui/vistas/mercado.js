// El mercado entero: índice global y sectoriales, PER, tipos, mapa de mercado y tabla de empresas.
import { h, segmentado } from '../controles.js';
import { crearGrafica, crearMapaMercado } from '../graficas/graficas.js';
import { F, contexto, tarjeta, cifra, cifras, variacion, selectorRango, aplicarRango, franjasDe, marcasDe, casilla } from './mercado/comun.js';
import { tablaEmpresas } from './mercado/tabla.js';

const PERIODOS = [{ valor: 'linea', nombre: 'Línea' }, { valor: 'semana', nombre: 'Velas semana' }, { valor: 'mes', nombre: 'Velas mes' }, { valor: 'trimestre', nombre: 'Velas trimestre' }];
const ESCALAS = [{ valor: 'lineal', nombre: 'Lineal' }, { valor: 'log', nombre: 'Logarítmica' }, { valor: 'porcentaje', nombre: 'En %' }];
const MAPA = [{ valor: 'd1', nombre: 'Día', limite: 0.03 }, { valor: 'd21', nombre: 'Mes', limite: 0.1 }, { valor: 'd252', nombre: 'Año', limite: 0.35 }];
const PUNTOS = 60000;   // sin reducir: la gráfica aguanta, y al hacer zoom no falta nada

let ctx = null;

export default {
  id: 'mercado', nombre: 'Mercado', orden: 1,
  icono: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  estilos: 'css/vistas-mercado.css',
  montar(cont, cliente) {
    ctx = contexto();
    const sectores = cliente.info.sectores;
    let velas = cliente.params.g || 'linea', escala = cliente.params.esc || 'log', rango = Number(cliente.params.r ?? 0) || 0;
    const hayDerivados = !!cliente.info.canales && 'derivados' in cliente.info.canales;
    let sucesos = [], vencimientos = [], ultimo = null, indice = null, suscripcion = null, verMarcas = { quiebra: true, opv: true, tipos: false, mesa: hayDerivados, vencimiento: false };
    const hoy = () => Math.max(0, (cliente.estado?.dia ?? 1) - 1);
    const irA = (n) => { rango = n; cliente.fijar({ r: n }); if (indice) aplicarRango(indice, n, hoy()); };

    // ---------------- cabecera: cifras de hoy
    const resumen = h('div');

    // ---------------- índice
    const cajaIndice = h('div', { class: 'vm-graficas' });
    const mandos = h('div', { class: 'vm-mandos' },
      segmentado('Cómo dibujar el índice', PERIODOS, velas, (v) => { velas = v; cliente.fijar({ g: v }); crearIndice(); }),
      segmentado('Escala', ESCALAS, escala, (v) => { escala = v; cliente.fijar({ esc: v }); indice.escala('precio', v); }),
      selectorRango(rango, irA),
      h('div', { class: 'fila-botones' }, h('span', { class: 'explica' }, 'Señalar:'),
        casilla('quiebras ✕', verMarcas.quiebra, (s) => { verMarcas.quiebra = s; marcar(); }),
        casilla('salidas a bolsa +', verMarcas.opv, (s) => { verMarcas.opv = s; marcar(); }),
        casilla('cambios de tipos ▲▼', verMarcas.tipos, (s) => { verMarcas.tipos = s; marcar(); }),
        hayDerivados && casilla('quiebra del creador de derivados !', verMarcas.mesa, (s) => { verMarcas.mesa = s; marcar(); }),
        hayDerivados && casilla('vencimientos de contratos, cada mes ◆', verMarcas.vencimiento, (s) => { verMarcas.vencimiento = s; marcar(); })));
    const marcar = () => indice?.opciones({ franjas: franjasDe(sucesos), marcas: marcasDe([...sucesos, ...vencimientos], Object.keys(verMarcas).filter((k) => verMarcas[k])) });

    function crearIndice() {
      if (indice) ctx.quitar(indice);
      suscripcion?.parar();
      const conVelas = velas !== 'linea';
      indice = ctx.g(crearGrafica(cajaIndice, {
        titulo: 'Índice global de la bolsa', alto: 380, grupo: 'mercado',
        descripcion: `Resume en un número cuánto valen juntas todas las empresas; empezó en 1000 puntos. Si sube, la bolsa en conjunto gana valor. Las franjas rojas son crashes (caídas de al menos un 20 % en dos meses). Debajo, el volumen: euros que han cambiado de manos cada día.${conVelas ? ' Cada vela resume un periodo: el cuerpo va del primer al último precio (hueco si subió, relleno si bajó) y los palos marcan el máximo y el mínimo.' : ''}`,
        paneles: [{ id: 'precio', alto: 3, escala, formato: F.puntos }, { id: 'volumen', alto: 1, formato: F.eur, titulo: 'Volumen (€)' }],
        series: [{ id: 'indice', panel: 'precio', nombre: 'Índice global', tipo: conVelas ? 'velas' : 'linea' },
          { id: 'volumen', panel: 'volumen', tipo: 'barras', nombre: 'Volumen negociado', color: '--tinta-apagada', leyenda: false }],
      }));
      marcar();
      const consultas = [{ serie: 'indices', claves: ['global', 'volumen'], puntos: PUNTOS }];
      if (conVelas) consultas.push({ serie: 'velas', quien: 'global', periodo: velas, puntos: 3000 });
      let primera = true;
      suscripcion = cliente.suscribir(consultas, ([i, v]) => {
        const series = { volumen: { x: i.x, y: i.y.volumen } };
        series.indice = v ? { x: v.x, ...v.y } : { x: i.x, y: i.y.global };
        indice.poner({ x: i.x, series });
        if (primera && i.x.length > 1) { primera = false; aplicarRango(indice, rango, hoy()); }
      }, { cadaMs: 500 });
    }

    // ---------------- sectores, PER y tipos
    const col = h('div', { class: 'vm-graficas' }), col2 = h('div', { class: 'vm-graficas' });
    const grafSectores = ctx.g(crearGrafica(col, {
      titulo: 'Sectores frente al índice', alto: 340, grupo: 'mercado',
      descripcion: 'Cada línea es el índice de un sector (empresas del mismo tipo de negocio). Para poder compararlos, todos parten de 0 % al comienzo del periodo que estás viendo. Pulsa un nombre de la leyenda para ocultarlo.',
      paneles: [{ id: 'sec', escala: 'porcentaje' }],
      series: [...sectores.map((s, k) => ({ id: `sector:${s.id}`, panel: 'sec', nombre: s.nombre, color: `--serie-${k + 1}`, grosor: 1.5 })),
        { id: 'global', panel: 'sec', nombre: 'Índice global', color: '--tinta', grosor: 2 }],
    }));
    const grafPer = ctx.g(crearGrafica(col2, {
      titulo: 'PER del mercado', alto: 190, grupo: 'mercado',
      descripcion: 'El PER dice cuántos años de beneficios hay que pagar para comprar las empresas. Alto = la bolsa está cara respecto a lo que gana.',
      paneles: [{ id: 'per', formato: F.vecesEje }], series: [{ id: 'per', panel: 'per', nombre: 'PER del mercado' }],
    }));
    const grafTipos = ctx.g(crearGrafica(col2, {
      titulo: 'Tipo de interés e inflación', alto: 190, grupo: 'mercado',
      descripcion: 'El tipo lo decide el banco central: es el precio del dinero. La inflación es lo que suben los precios en un año.',
      paneles: [{ id: 'tipos', formato: 'porcentaje' }],
      series: [{ id: 'tipo', panel: 'tipos', nombre: 'Tipo oficial' }, { id: 'inflacion', panel: 'tipos', nombre: 'Inflación' }],
    }));
    let primera = true;
    cliente.suscribir([
      { serie: 'indices', claves: ['global', 'per', ...sectores.map((s) => `sector:${s.id}`)], puntos: PUNTOS },
      { serie: 'banca', claves: ['tipo', 'inflacion'], puntos: PUNTOS },
    ], ([i, b]) => {
      grafSectores.poner({ x: i.x, series: i.y });
      grafPer.poner({ x: i.x, series: { per: Float32Array.from(i.y.per, (v) => (v === Infinity ? NaN : v)) } });
      grafTipos.poner({ x: b.x, series: b.y });
      if (primera && i.x.length > 1) { primera = false; aplicarRango(grafSectores, rango, hoy()); }
    }, { cadaMs: 750 });

    // ---------------- mapa y tabla
    let periodoMapa = 'd21', mapa = null;
    const cajaMapa = h('div');
    const nombres = Object.fromEntries(sectores.map((s) => [s.id, s.nombre]));
    function crearMapa() {
      if (mapa) ctx.quitar(mapa);
      const p = MAPA.find((x) => x.valor === periodoMapa);
      mapa = ctx.g(crearMapaMercado(cajaMapa, {
        titulo: 'Mapa del mercado', alto: 360, limite: p.limite, formato: 'euros',
        descripcion: `Cada rectángulo es una empresa, agrupadas por sector. Cuanto más grande, más vale en bolsa (capitalización). El color dice cuánto ha cambiado su precio en el último ${p.nombre.toLowerCase()}: cuanto más intenso, más. Pulsa una para abrir su ficha.`,
        alPulsar: (e) => cliente.ir('empresa', { e: e.id }),
      }));
      pintarMapa();
    }
    const pintarMapa = () => ultimo && mapa.poner({ grupos: nombres, items: ultimo.filas.map((f) => ({ id: f.id, nombre: f.simbolo, grupo: f.sector, valor: f.capitalizacion, cambio: f.variacion[periodoMapa] })) });

    const lista = tablaEmpresas(sectores, {
      alAbrir: (id) => cliente.ir('empresa', { e: id }),
      alComparar: (ids) => cliente.ir('empresa', { e: ids[0], c: ids.slice(1).join('-') }),
    });

    const pintarResumen = () => {
      if (!ultimo) return;
      const f = ultimo.filas, suben = f.filter((x) => x.variacion.d1 > 0).length, e = cliente.estado, crashes = sucesos.filter((s) => s.tipo === 'crash').length;
      resumen.replaceChildren(tarjeta(null, null, cifras(
        cifra('Índice global', e ? F.puntos(e.indice) : '—', 'La bolsa entera en un número'),
        cifra('Último año', variacion(e?.variacionAnual), 'Cambio del índice en 252 días de bolsa'),
        cifra('Empresas cotizadas', `${f.length} empresas`, 'Las que se pueden comprar hoy'),
        cifra('Suben hoy', `${suben} de ${f.length} empresas`, 'Las que han subido desde ayer'),
        cifra('Valor de la bolsa', F.eur(f.reduce((a, x) => a + x.capitalizacion, 0)), 'Lo que valen juntas todas'),
        cifra('Crashes vistos', `${crashes} crash${crashes === 1 ? '' : 'es'}`, 'Caídas del 20 % en dos meses, contadas sobre la marcha. En «Crashes» se repasan y puede salir alguna menos'))));
    };
    cliente.suscribir([{ lista: 'empresas', mini: 40 }, { lista: 'sucesos', tipos: ['crash', 'quiebra', 'opv', 'tipos'], limite: 1500 }], ([emp, suc]) => {
      ultimo = emp;
      const cambiados = suc.filas.length !== sucesos.length;
      sucesos = suc.filas;
      if (cambiados) marcar();
      lista.poner(emp.filas); pintarMapa(); pintarResumen();
    }, { cadaMs: 1000 });

    if (hayDerivados) {
      cliente.suscribir([{ lista: 'sucesos', tipos: ['mesa'], limite: 200 }, { lista: 'sucesos', tipos: ['vencimiento'], limite: 1500 }], ([mesa, vence]) => {
        const nuevos = [...mesa.filas, ...vence.filas];
        if (nuevos.length === vencimientos.length) return;
        vencimientos = nuevos;
        marcar();
      }, { cadaMs: 1000 });
    }

    cont.append(resumen, h('section', { class: 'vm-bloque' }, mandos, cajaIndice), h('div', { class: 'rejilla-2' }, col, col2),
      h('div', { class: 'vm-bloque' }, segmentado('Periodo del color del mapa', MAPA.map(({ valor, nombre }) => ({ valor, nombre })), periodoMapa, (v) => { periodoMapa = v; crearMapa(); }), cajaMapa),
      lista.raiz);
    cliente.al('estado', () => pintarResumen());   // las cifras de arriba van a la par de la cabecera
    crearIndice();
    crearMapa();
  },
  desmontar() { ctx?.destruir(); ctx = null; },
};

// Una simulación del experimento 14. Lo mismo que laboratorio/obrero.mjs (misma huella, mismo resumen) y además, en `extra`: cómo les va a los que quieren deuda frente a los
// de su misma estrategia que no, cuántos se arruinan, hacia dónde va el rasgo de endeudarse comparado con 200 genes testigo que no sirven para nada, las ventas que obliga el
// banco y cómo le va al banco. Solo lee el mundo: la simulación es la misma que sin mirar.
import os from 'node:os';
import { join } from 'node:path';
import { DIAS_ANIO, escribirAtomico, importarDe } from '../../laboratorio/comun.mjs';

process.on('disconnect', () => process.exit(1));
try { os.setPriority(10); } catch { /* sin permiso: se sigue igual */ }
const R = (x, c = 5) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : null), media = (v) => { let s = 0, n = 0; for (const x of v) if (x === x) { s += x; n++; } return n ? s / n : NaN; };
const TESTIGOS = 200, GRUPOS = 6;                    // grupos: 0 sin deuda (g ≤ 0); 1, 2 y 3, los tercios de g > 0; 4 y 5, las dos mitades del primer testigo (la suerte sola)
const CON = [1, 2, 3], COMPARAN = { con: [CON, 0], poca: [[1], 0], media: [[2], 0], mucha: [[3], 0], testigo: [[5], 4] };
/** Azar propio (mulberry32): no toca el del motor. */
function dado(s) { let a = s >>> 0; const u = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { u, z: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()) }; }

process.once('message', async ({ trabajo: t, motorDir, destino }) => {
  try {
    const inicio = Date.now();
    const [motor, registro, entrada, resumen, crashes, explicar, contratos, plantel, mutacion] = await Promise.all(['motor.js', 'registro/registro.js', 'registro/entrada.js', 'analisis/resumen.js',
      'analisis/crashes.js', 'analisis/explicar.js', 'contratos.js', 'plantel.js', 'evolucion/mutacion.js'].map((f) => importarDe(motorDir, f)));
    const m = motor.crearMundo(t.cambios, t.semilla), reg = registro.crearRegistro(m, { modo: 'resumen' });
    if (m.avisos.length) throw new Error(m.avisos.join('; '));
    const { K, CTA, GEN_N, GEN_DEUDA, MOTIVO, SUCESO } = contratos, p = m.p, E = m.plantel.length, N = m.N, NI = m.deriv ? N - 2 : N;     // las dos últimas casillas son de la mesa y la cámara de los derivados
    const dias = Math.round((t.calentamiento + t.anios) * DIAS_ANIO), desde = Math.round(t.calentamiento * DIAS_ANIO), D0 = Math.round(p['evolucion.rodaje'] * DIAS_ANIO);
    if (D0 !== desde) throw new Error('el rodaje y el calentamiento tienen que durar lo mismo');
    if (p['banco.fuga'] !== 'fija' || p['banco.sueldoCiclico'] !== 0) throw new Error('la cuenta de los flujos supone sueldo y gasto fijos');
    const usa = m.plantel.map((_, e) => { const x = plantel.estrategiaDe(m, e); return x.apalanca !== true && x.derivados !== true; });        // ¿a esta estrategia se le aplica el rasgo?
    const cuadrar = () => { const c = motor.cuadre(m); if (!c.ok) throw new Error(`no cuadra el día ${m.dia}: ${c.errores.join('; ')}`); };

    // ---- lo que se recuerda de la víspera, por casilla
    const id = new Int32Array(N).fill(-1), es = new Uint8Array(N), wa = new Float64Array(N), sa = new Float64Array(N), li = new Float64Array(N), gen = new Float64Array(N), t0 = new Float64Array(N), casillaDe = new Map(), fundadorDe = new Map(), fundadores = [];
    const tes = new Float32Array(N * TESTIGOS), azar = dado(Math.imul(t.semilla, 7919) + 34);
    const Wg = new Float64Array(E * GRUPOS), Gg = new Float64Array(E * GRUPOS), Tg = new Float64Array(E * GRUPOS);
    const suma = Object.fromEntries(['dias', 'nacen', 'mueren', 'margen', 'w', 'cartera', 'interes', 'conDeuda'].map((k) => [k, new Float64Array(GRUPOS)]));
    const cmp = Object.fromEntries(Object.keys(COMPARAN).map((k) => [k, { con: 0, sin: 0, dias: 0 }])), porEstr = m.plantel.map(() => ({ con: 0, sin: 0, dias: 0, vive: true })), lnEstr = new Float64Array(E);
    const forzadas = { llamada: new Float64Array(dias), recorte: new Float64Array(dias), embargo: new Float64Array(dias), todo: new Float64Array(dias) }, foto = [], ruinas = {}, estado = { rescates: 0, quebrado: 0, puesto: 0, creador: 0 };
    let llamadas = 0, embargos = 0, empezado = false, cajaAntes = 0, inmigrantes = 0;
    const grupoDe = (g) => (g === 0 ? -1 : g <= 0 ? 0 : g <= 1 / 3 ? 1 : g <= 2 / 3 ? 2 : 3);
    const sembrar = (i) => { for (let k = i * TESTIGOS; k < (i + 1) * TESTIGOS; k++) tes[k] = azar.u(); };
    const heredar = (i, de) => { const s = p['mutacion.sigma']; for (let k = 0; k < TESTIGOS; k++) tes[i * TESTIGOS + k] = mutacion.rebotar(tes[de * TESTIGOS + k] + s * azar.z()); };
    const mirar = () => { for (let i = 0; i < N; i++) { if (!m.vivo[i]) { id[i] = -1; continue; } id[i] = m.idInv[i]; es[i] = m.estr[i]; wa[i] = m.patr[i]; sa[i] = m.saldo[K + i]; li[i] = m.lineaMargen[i]; gen[i] = m.genes[i * GEN_N + GEN_DEUDA]; t0[i] = tes[i * TESTIGOS]; } };
    /** Medias del rasgo y de los testigos entre los inversores a los que se les aplica, contando personas (y contando dinero). El rasgo, en la misma escala que los testigos: de 0 a 1. */
    const retratar = (anio) => {
      const s = new Float64Array(TESTIGOS), sw = new Float64Array(TESTIGOS); let n = 0, w = 0, g = 0, gw = 0, c = 0, cw = 0, n2 = 0;
      for (let i = 0; i < N; i++) { if (!m.vivo[i] || !usa[m.estr[i]]) continue; const q = Math.max(0, m.patr[i]), x = m.genes[i * GEN_N + GEN_DEUDA]; n++; w += q; for (let k = 0; k < TESTIGOS; k++) { s[k] += tes[i * TESTIGOS + k]; sw[k] += q * tes[i * TESTIGOS + k]; } if (x !== 0) { const u = (x + 1) / 2; n2++; g += u; gw += u * q; if (x > 0) { c++; cw += q; } } }
      foto.push({ anio, n, g: n2 ? R(g / n2) : null, gw: n2 ? R(gw / w) : null, con: n2 ? R(c / n2) : null, conW: n2 ? R(cw / w) : null, t: Array.from(s, (x) => R(x / n, 4)), tw: Array.from(sw, (x) => R(x / w, 4)) });
    };

    for (let dia = 0; dia < dias; dia++) {
      const L = m.macro.L;                             // el de la víspera: con ese se pagan hoy el sueldo y el gasto (evoluciona al cierre del mes)
      for (const v of t.intervenciones) if (v.dia === m.dia) motor.aplicarParametros(m, v.cambios);
      motor.avanzarDia(m, reg);
      if (dia === D0) {                                // el primer día con la regla: el rasgo acaba de sembrarse al azar
        for (let i = 0; i < N; i++) if (m.vivo[i]) { sembrar(i); if (usa[m.estr[i]]) { const f = { e: m.estr[i], g: m.genes[i * GEN_N + GEN_DEUDA], t: tes[i * TESTIGOS], x: 1, w: m.patr[i], fin: null, dia: null, id: m.idInv[i] }; fundadores.push(f); fundadorDe.set(m.idInv[i], f); } }
        mirar(); for (let i = 0; i < N; i++) if (m.vivo[i]) casillaDe.set(m.idInv[i], i);
        retratar(0); empezado = true; cajaAntes = m.saldo[CTA.BANCO]; continue;
      }
      const l = m.libro;                               // lo que venden los inversores (acciones y fondos) y lo que de eso les obliga a vender el banco
      for (let o = 0; o < l.n; o++) if (l.ejec[o] < 0 && l.t[o] >= K && l.t[o] < K + NI) { const v = -l.ejec[o] * m.precio[l.a[o]]; forzadas.todo[dia] += v; if (l.motivo[o] === MOTIVO.EMBARGO) forzadas.embargo[dia] += v; else if (l.motivo[o] === MOTIVO.MARGEN) (m.embargado[l.t[o] - K] === 2 || m.vivo[l.t[o] - K] === 0 ? forzadas.llamada : forzadas.recorte)[dia] += v; }
      if (!empezado) continue;
      // ---- quién ha nacido, quién ha muerto
      const muerto = new Map(), hija = new Map();
      for (const u of m.sucesos) {
        if (u.tipo === SUCESO.RUINA) { muerto.set(u.inversor, u); ruinas[u.causa] = (ruinas[u.causa] || 0) + 1; casillaDe.delete(u.inversor); }
        else if (u.tipo === SUCESO.NACIMIENTO) { const de = casillaDe.get(u.padre); hija.set(u.padre, u.casilla); heredar(u.casilla, de); casillaDe.set(u.inversor, u.casilla); }
        else if (u.tipo === SUCESO.INMIGRACION) { inmigrantes++; const de = u.copia >= 0 ? casillaDe.get(u.copia) : undefined; if (de === undefined) sembrar(u.casilla); else heredar(u.casilla, de); casillaDe.set(u.inversor, u.casilla); }
        else if (u.tipo === SUCESO.MARGEN) llamadas++;
        else if (u.tipo === SUCESO.EMBARGO) embargos++;
        else if (u.tipo === SUCESO.RESCATE) { if (u.quien === 'creador') estado.creador++; else { estado.rescates++; estado.puesto += u.valor / m.mercado.capitalizacion; if (cajaAntes < 0) estado.quebrado++; } }
      }
      cajaAntes = m.saldo[CTA.BANCO];
      // ---- lo que ha ganado hoy cada uno, sin contar sueldo ni gasto. Quien se arruina pierde lo que tenía, no más: lo que falte lo pone el banco (en Tg, sin ese alivio)
      const turno = dia % 21, flujo = Math.round(p['banco.sueldo'] * L / 12) - Math.round(p['banco.gasto'] * L / 12), i1 = (m.macro.i + p['banco.interesMargen']) / DIAS_ANIO, i2 = (m.macro.i + p['banco.interesDescubierto']) / DIAS_ANIO;
      Wg.fill(0); Gg.fill(0); Tg.fill(0);
      for (let i = 0; i < N; i++) {
        if (id[i] < 0) continue;
        const u = muerto.get(id[i]), h = hija.get(id[i]), w = u ? u.patrimonio : m.patr[i] + (h === undefined ? 0 : m.patr[h]), entero = w - wa[i] - (id[i] % 21 === turno ? flujo : 0), gana = u && u.patrimonio < 0 ? Math.max(entero, -wa[i]) : entero, e = es[i];
        const f = fundadorDe.get(id[i]);
        if (f) { f.x *= wa[i] > 0 ? Math.max(0, 1 + gana / wa[i]) : 1; if (u) { f.fin = u.causa; f.dia = dia - D0; f.x = 0; fundadorDe.delete(id[i]); } }
        if (!usa[e]) { Wg[e * GRUPOS + 4] += wa[i]; Tg[e * GRUPOS + 4] += entero; continue; }
        if (gen[i] === 0 && !u) gen[i] = m.genes[i * GEN_N + GEN_DEUDA];          // quien entró ayer de fuera se siembra hoy
        const deuda = Math.max(0, -sa[i]), interes = Math.min(deuda, li[i]) * i1 + Math.max(0, deuda - li[i]) * i2, k0 = e * GRUPOS;
        for (const q of [grupoDe(gen[i]), t0[i] > 0.5 ? 5 : 4]) {
          if (q < 0) continue;                           // sin la regla en «todos» nadie tiene el rasgo
          Wg[k0 + q] += wa[i]; Gg[k0 + q] += gana; Tg[k0 + q] += entero;
          suma.dias[q]++; suma.w[q] += wa[i]; suma.cartera[q] += wa[i] - sa[i]; suma.interes[q] += interes;
          if (deuda > 0) suma.conDeuda[q]++;
          if (h !== undefined) suma.nacen[q]++;
          if (u) { suma.mueren[q]++; if (u.causa === 'margen') suma.margen[q]++; }
        }
      }
      // ---- comparar dentro de cada estrategia: a cada euro con deuda le corresponde uno sin deuda en la misma estrategia
      for (const k of Object.keys(COMPARAN)) {
        const [A, b] = COMPARAN[k]; let W = 0, a = 0, s = 0;
        for (let e = 0; e < E; e++) { if (!usa[e]) continue; let w = 0, g = 0; for (const q of A) { w += Wg[e * GRUPOS + q]; g += Gg[e * GRUPOS + q]; } const v = Wg[e * GRUPOS + b]; if (!(w > 0) || !(v > 0)) continue; W += w; a += g; s += w * Gg[e * GRUPOS + b] / v;
          if (k === 'con') { const z = porEstr[e]; if (z.vive) { const x = 1 + g / w, y = 1 + Gg[e * GRUPOS + b] / v; if (x > 0 && y > 0) { z.con += Math.log(x); z.sin += Math.log(y); z.dias++; } else z.vive = false; } } }
        if (W > 0) { cmp[k].con += Math.log(1 + a / W); cmp[k].sin += Math.log(1 + s / W); cmp[k].dias++; }
      }
      for (let e = 0; e < E; e++) { const w = Wg[e * GRUPOS + 4] + Wg[e * GRUPOS + 5]; if (w > 0) lnEstr[e] += Math.log(1 + (Tg[e * GRUPOS + 4] + Tg[e * GRUPOS + 5]) / w); }
      mirar();
      if ((dia - D0) % (5 * DIAS_ANIO) === 5 * DIAS_ANIO - 1) retratar(Math.round((dia - D0 + 1) / DIAS_ANIO));
      if (dia % 21 === 20) await new Promise(setImmediate);        // para enterarse de que el padre ha muerto
      if (dia % DIAS_ANIO === DIAS_ANIO - 1) cuadrar();
    }
    cuadrar();

    // ---- los que estaban al acabar el rodaje, al final. Cada uno se compara con los de su estrategia
    const familia = new Map(); for (let i = 0; i < N; i++) if (m.vivo[i]) familia.set(m.linaje[i], (familia.get(m.linaje[i]) || 0) + m.patr[i]);
    for (const f of fundadores) f.familia = (familia.get(f.id) || 0) / f.w;
    const seguir = (con, sin) => {
      let n = 0; const s = { ruinaCon: 0, ruinaSin: 0, ruina10Con: 0, ruina10Sin: 0, margenCon: 0, xCon: 0, xSin: 0, familiaCon: 0, familiaSin: 0, supera: 0 }, xs = [];
      for (let e = 0; e < E; e++) {
        const a = fundadores.filter((f) => f.e === e && con(f)), b = fundadores.filter((f) => f.e === e && sin(f)); if (!a.length || !b.length) continue;
        const q = a.length, md = (v, h) => v.reduce((z, f) => z + h(f), 0) / v.length; n += q;
        const pares = [['ruina', (f) => (f.fin ? 1 : 0)], ['ruina10', (f) => (f.fin && f.dia < 10 * DIAS_ANIO ? 1 : 0)], ['x', (f) => f.x], ['familia', (f) => f.familia]];
        for (const [k, h] of pares) { s[`${k}Con`] += q * md(a, h); s[`${k}Sin`] += q * md(b, h); }
        s.margenCon += q * md(a, (f) => (f.fin === 'margen' ? 1 : 0));
        let g = 0; for (const x of a) for (const y of b) g += x.x > y.x ? 1 : x.x === y.x ? 0.5 : 0; s.supera += q * g / (q * b.length); xs.push(...a.map((f) => f.x));
      }
      return n ? { n, ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, R(v / n)])), medianaCon: R(xs.sort((x, y) => x - y)[xs.length >> 1]) } : null;
    };
    const gen0 = foto[0].g !== null, sinDeuda = (f) => f.g <= 0;
    const cohorte = { todos: { n: fundadores.length, ruina: R(media(fundadores.map((f) => (f.fin ? 1 : 0)))), x: R(media(fundadores.map((f) => f.x))), familia: R(media(fundadores.map((f) => f.familia))) }, testigo: seguir((f) => f.t > 0.5, (f) => f.t <= 0.5), ...(gen0 && { con: seguir((f) => f.g > 0, sinDeuda), poca: seguir((f) => f.g > 0 && f.g <= 1 / 3, sinDeuda), media: seguir((f) => f.g > 1 / 3 && f.g <= 2 / 3, sinDeuda), mucha: seguir((f) => f.g > 2 / 3, sinDeuda) }) };
    const porEstrategia = Object.fromEntries(m.plantel.map((k, e) => { const a = fundadores.filter((f) => f.e === e), c = a.filter((f) => f.g > 0), s = a.filter(sinDeuda), r = (v) => R(media(v.map((f) => (f.fin ? 1 : 0)))), z = porEstr[e];
      return [k, a.length && gen0 ? { con: R(z.con / z.dias * DIAS_ANIO), sin: R(z.sin / z.dias * DIAS_ANIO), anios: R(z.dias / DIAS_ANIO, 3), ruinaCon: r(c), ruinaSin: r(s) } : null]; }).filter((x) => x[1]));

    // ---- el rasgo contra los testigos: cuánto ha cambiado la media desde el principio
    const cambio = (f, g, t) => { if (f[g] === null || !gen0) return null; const v = f[t].map((x, k) => x - foto[0][t][k]), a = media(v), d = f[g] - foto[0][g]; return { cambio: R(d), testigos: R(a), sd: R(Math.sqrt(media(v.map((x) => (x - a) ** 2)))), porEncimaDe: R(v.filter((x) => d > x).length / v.length) }; };
    const seleccion = foto.map((f) => ({ anio: f.anio, n: f.n, con: f.con, conW: f.conW, media: f.g, ...(f.anio && gen0 ? { personas: cambio(f, 'g', 't'), dinero: cambio(f, 'gw', 'tw') } : {}) }));

    // ---- la bolsa, los crashes y el banco
    const e = entrada.entradaAnalisis(reg, { desde, empresas: true }), r = resumen.resumenSimulacion(e, { estrategias: t.estrategias, b0: t.b0 }), n = e.global.length, ret = new Float64Array(n), meses = [];
    const parte = (v, a, b) => { let x = 0, y = 0; for (let k = a; k <= b; k++) { x += v[k + desde]; y += forzadas.todo[k + desde]; } return y > 0 ? x / y : 0; };
    const lista = crashes.detectarCrashes(e.global).map((c) => { const y = explicar.descomponer(e, c.pico, c.suelo); let peor = 0; for (let k = c.pico; k <= c.suelo; k++) { const f = parte(forzadas.llamada, k, k) + parte(forzadas.recorte, k, k); if (f > peor) peor = f; }
      return { pico: c.pico + desde, suelo: c.suelo + desde, caida: R(c.caida), total: R(y.total), dentro: R(y.animo - y.prima), llamada: R(parte(forzadas.llamada, c.pico, c.suelo)), recorte: R(parte(forzadas.recorte, c.pico, c.suelo)), peorDia: R(peor), credito: R(e.creditoMargen[c.pico] / e.capitalizacion[c.pico]) }; });
    for (let k = 1; k < n; k++) ret[k] = Math.log(e.global[k] / e.global[k - 1]);
    for (let k = 21; k < n; k += 21) meses.push(Math.log(e.global[k] / e.global[k - 21]));
    const mm = media(meses), caja = reg.serie('banca', 'cajaBanco', desde, desde + n - 1), perdidas = reg.serie('banca', 'perdidas', desde, desde + n - 1), cred = Array.from(e.creditoMargen, (x, k) => x / e.capitalizacion[k]), cap = Array.from(caja, (x, k) => x / e.capitalizacion[k]);
    let perdido = 0; for (let k = 1; k < n; k++) perdido += (perdidas[k] - perdidas[k - 1]) / e.capitalizacion[k];
    const oa = [...cred].sort((a, b) => a - b), cuenta = (v) => { let s = 0; for (let k = desde; k < dias; k++) s += v[k]; return s; };
    const extra = { crashes: lista, volMensual: R(Math.sqrt(media(meses.map((x) => (x - mm) ** 2)) * 12)), peorDia: R(Math.min(...ret)), caidaMaxima: R((() => { let a = 0, c = 0; for (const x of e.global) { if (x > a) a = x; if (x / a - 1 < c) c = x / a - 1; } return c; })()), diario: Array.from(e.global, (x) => R(x, 6)),
      banco: { rescates: estado.rescates, quebrado: estado.quebrado, puesto: R(estado.puesto), rescatesCreador: estado.creador, diasBajoCero: caja.reduce((s, x) => s + (x < 0 ? 1 : 0), 0), capitalMinimo: R(Math.min(...cap)), capitalMedio: R(media(cap)), perdidoAlAnio: R(perdido / t.anios) },
      credito: { medio: R(media(cred)), pico: R(oa[n - 1]), p90: R(oa[Math.floor(0.9 * n)]), llamadas: R(llamadas / t.anios), embargos: R(embargos / t.anios) },
      forzadas: { llamada: R(cuenta(forzadas.llamada) / cuenta(forzadas.todo)), recorte: R(cuenta(forzadas.recorte) / cuenta(forzadas.todo)), embargo: R(cuenta(forzadas.embargo) / cuenta(forzadas.todo)) },
      ruinas, inmigrantes, comparacion: Object.fromEntries(Object.entries(cmp).filter(([, x]) => x.dias).map(([k, x]) => [k, { con: R(x.con / x.dias * DIAS_ANIO), sin: R(x.sin / x.dias * DIAS_ANIO), anios: R(x.dias / DIAS_ANIO, 3) }])), porEstrategia, cohorte, seleccion,
      grupos: Array.from({ length: GRUPOS }, (_, q) => (suma.dias[q] ? { aniosPersona: R(suma.dias[q] / DIAS_ANIO), nacen: R(suma.nacen[q] / suma.dias[q] * DIAS_ANIO), mueren: R(suma.mueren[q] / suma.dias[q] * DIAS_ANIO), porMargen: R(suma.margen[q] / suma.dias[q] * DIAS_ANIO), veces: R(suma.cartera[q] / suma.w[q]), interes: R(suma.interes[q] / suma.w[q] * DIAS_ANIO), conDeuda: R(suma.conDeuda[q] / suma.dias[q]) } : null)) };
    if (process.env.COMPROBAR) { const c = r.estrategias.columnas.indexOf('rpt'), a = r.estrategias.columnas.indexOf('anios'); extra.comprobacion = Object.fromEntries(m.plantel.map((k, q) => [k, r.estrategias.filas[k] ? [R(Math.log(1 + r.estrategias.filas[k][c]) * r.estrategias.filas[k][a], 5), R(lnEstr[q], 5)] : null])); }
    const segundos = (Date.now() - inicio) / 1000;
    escribirAtomico(join(destino, t.archivo), JSON.stringify({ huella: t.huella, definicion: t.definicion, codigo: t.codigo, modelo: t.modelo, experimento: t.experimento, brazo: t.brazo, semilla: t.semilla,
      anios: t.anios, calentamiento: t.calentamiento, b0: t.b0, segundos, resumen: r, extra }));
    process.send({ ok: true, segundos }, () => process.exit(0));
  } catch (x) { process.send({ ok: false, error: x.stack || String(x) }, () => process.exit(1)); }
});

// Una simulación del experimento 13. Lo mismo que laboratorio/obrero.mjs (misma huella, mismo resumen) y además, en `extra`, lo que el resumen no trae: cómo es el
// mercado de derivados, cuánto se cubre la mesa, qué hace la bolsa según lo que la mesa tenga que comprar o vender, y qué pasa en los peores días.
import os from 'node:os';
import { join } from 'node:path';
import { DIAS_ANIO, escribirAtomico, importarDe } from '../../laboratorio/comun.mjs';

process.on('disconnect', () => process.exit(1));
try { os.setPriority(10); } catch { /* sin permiso: se sigue igual */ }
const R = (x, c = 5) => (Number.isFinite(x) ? Number(x.toPrecision(c)) : null), MES = 21, PEORES = 5;
const media = (v) => { let s = 0, n = 0; for (const x of v) if (x === x) { s += x; n++; } return n ? s / n : NaN; };
const cuantil = (v, q) => { const o = Array.from(v).filter((x) => x === x).sort((a, b) => a - b); return o.length ? o[Math.min(o.length - 1, Math.floor(q * o.length))] : NaN; };
function correlacion(a, b) {
  let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i], y = b[i]; if (x !== x || y !== y) continue; n++; sa += x; sb += y; aa += x * x; bb += y * y; ab += x * y; }
  return (ab / n - sa / n * sb / n) / Math.sqrt((aa / n - (sa / n) ** 2) * (bb / n - (sb / n) ** 2));
}
const restas = (v, h = 1) => Array.from(v, (x, i) => (i < h ? NaN : x - v[i - h]));

process.once('message', async ({ trabajo: t, motorDir, destino }) => {
  try {
    const inicio = Date.now();
    const [motor, registro, entrada, resumen, crashes, explicar, mundo, contratos] = await Promise.all(['motor.js', 'registro/registro.js', 'registro/entrada.js', 'analisis/resumen.js',
      'analisis/crashes.js', 'analisis/explicar.js', 'mundo.js', 'contratos.js'].map((f) => importarDe(motorDir, f)));
    const m = motor.crearMundo(t.cambios, t.semilla), reg = registro.crearRegistro(m, { modo: 'resumen' });
    if (m.avisos.length) throw new Error(m.avisos.join('; '));
    const dias = Math.round((t.calentamiento + t.anios) * DIAS_ANIO), desde = Math.round(t.calentamiento * DIAS_ANIO), cada = t.cambios['derivados.activo'] && process.env.CUADRE_DIARIO ? 1 : DIAS_ANIO;
    const cuadrar = () => { const c = motor.cuadre(m); if (!c.ok) throw new Error(`no cuadra el día ${m.dia}: ${c.errores.join('; ')}`); };
    const d = m.deriv, { P, Q } = mundo, { DER, IND, IND_N } = contratos;
    // a diario: lo que ha comprado en futuros (en delta) seguro-dinamico; cada 5 sesiones, el estado del mercado
    const seguro = new Float64Array(dias), futSeguro = m.plantel.indexOf('seguro-dinamico'), foto = {}, sacar = (k, x) => (foto[k] || (foto[k] = [])).push(x);
    let antes = 0;
    for (let dia = 0; dia < dias; dia++) {
      motor.avanzarDia(m, reg);
      if (d && dia >= desde) {
        const abierto = d.fase === mundo.FASE.ABIERTO, n = mundo.nInversores(m), cap = m.mercado.capitalizacion;
        let suyo = 0;
        if (futSeguro >= 0) for (let i = 0; i < n; i++) if (m.estr[i] === futSeguro && m.vivo[i] && d.cuantos[i] > 0) for (let k = i * P; k < i * P + P; k++) if (d.pc[k] >= 0 && d.tipo[d.pc[k]] === DER.FUTURO && d.u[d.pc[k]] === 0) suyo += d.pn[k] * d.mult[d.pc[k]];
        seguro[dia] = (suyo - antes) * d.S[0] / cap; antes = suyo;
        if (dia % 5 === 0) {
          sacar('abierto', abierto ? 1 : 0);
          if (abierto) {
            let futuros = 0, opciones = 0, tiene = 0, falta = 0, putNeto = 0, usan = 0;
            for (let c = 0; c < d.u.length; c++) if (d.u[c] === 0) { const x = d.neto[c] * d.dn[c]; if (d.tipo[c] === DER.FUTURO) futuros += x; else opciones += x; if (d.tipo[c] === DER.VENTA) putNeto += d.neto[c] * d.mult[c] * d.S[0]; }
            for (let i = 0; i < n; i++) if (m.vivo[i]) {
              if (d.cuantos[i] > 0) { usan++; for (let k = i * P; k < i * P + P; k++) if (d.pc[k] >= 0) tiene += Math.abs(d.pn[k]) * d.mult[d.pc[k]] * d.S[d.u[d.pc[k]]]; }
              for (let k = i * Q; k < i * Q + Q; k++) if (d.oc[k] >= 0 && d.u[d.oc[k]] >= 0) falta += Math.abs(d.oq[k] - mundo.posicionDe(d, i, d.oc[k])) * d.mult[d.oc[k]] * d.S[d.u[d.oc[k]]];
            }
            const tope = m.p['derivados.topeDelta'], pend = (x) => Math.min(0.12, Math.max(0, x)), colas = m.p['derivados.colas'];
            sacar('usoFuturos', futuros / cap / tope); sacar('usoOpciones', opciones / cap / tope); sacar('tiene', tiene / cap); sacar('falta', falta / cap); sacar('usan', usan / n);
            sacar('x', d.x[0]); sacar('b', d.b[0]); sacar('alaAbajo', pend(colas + d.xA[0])); sacar('alaArriba', Math.max(-0.12, Math.min(0.12, colas + d.xB[0]))); sacar('putNeto', putNeto / cap);
            const e = []; for (let u = 1; u < d.activo.length; u++) if (d.activo[u] >= 0) e.push([pend(colas + d.xA[u]), Math.max(-0.12, Math.min(0.12, colas + d.xB[u])), d.x[u], d.b[u], m.ind[d.activo[u] * IND_N + IND.VOL21] * Math.sqrt(DIAS_ANIO)]);
            if (e.length) ['alaAbajoEmp', 'alaArribaEmp', 'xEmp', 'bEmp', 'realEmp'].forEach((k, q) => sacar(k, media(e.map((y) => y[q]))));
          }
        }
      }
      if (dia % 21 === 20) await new Promise(setImmediate);        // para enterarse de que el padre ha muerto
      if (dia % cada === cada - 1) cuadrar();
    }
    cuadrar();
    const e = entrada.entradaAnalisis(reg, { desde, empresas: true }), r = resumen.resumenSimulacion(e, { estrategias: t.estrategias, b0: t.b0 }), n = e.global.length;
    const lista = crashes.detectarCrashes(e.global).map((c) => {
      const y = explicar.descomponer(e, c.pico, c.suelo);
      return { pico: c.pico + desde, apertura: c.apertura + desde, suelo: c.suelo + desde, caida: R(c.caida), total: R(y.total), dentro: R(y.animo - y.prima) };
    });
    const ret = new Float64Array(n), meses = [];
    for (let k = 1; k < n; k++) ret[k] = Math.log(e.global[k] / e.global[k - 1]);
    for (let k = MES; k < n; k += MES) meses.push(Math.log(e.global[k] / e.global[k - MES]));
    const mm = media(meses), extra = { crashes: lista, volMensual: R(Math.sqrt(media(meses.map((x) => (x - mm) ** 2)) * 12)), peorDia: R(Math.min(...ret)), diario: Array.from(e.global, (x) => R(x, 6)) };
    // los peores días: quién vende
    const ventas = (k) => { let s = 0, c = 0; for (const g of Object.keys(e.ventas)) for (const [q, v] of Object.entries(e.ventas[g])) { s += v[k]; if (q === 'COBERTURA') c += v[k]; } return [s, c]; };
    extra.peores = [...ret.keys()].sort((a, b) => ret[a] - ret[b]).slice(0, PEORES).map((k) => { const [s, c] = ventas(k); return { dia: k + desde, ret: R(ret[k]), cobertura: R(c / s), seguro: R(-seguro[k + desde] * e.capitalizacion[k] / s) }; });
    if (d) {
      const s = (k) => reg.serie('derivados', k, desde, desde + n - 1), miedo = s('miedo'), prima = s('prima'), gamma = s('gamma'), compra = s('coberturaCompra'), venta = s('coberturaVenta'), cap = s('capital'), iv = Object.fromEntries([80, 90, 95, 100, 105, 110].map((k) => [k, s(`iv${k}`)]));
      const uso = Float64Array.from(compra, (x, k) => x + venta[k]), dm = restas(miedo), dm5 = restas(miedo, 5), dg5 = Array.from(ret, (_, k) => (k < 5 ? NaN : Math.log(e.global[k] / e.global[k - 5])));
      const der = extra.derivados = { miedo: R(media(miedo)), primaMedia: R(media(prima)), corrMiedo: R(correlacion(dm, ret)), corrMiedo5: R(correlacion(dm5, dg5)), corrMiedoSig: R(correlacion(dm.subarray ? dm.subarray(1) : dm.slice(1), ret.subarray(0, n - 1))),       // el miedo de hoy se calcula con los cierres hasta ayer
        miedoP10: R(cuantil(miedo, 0.1)), miedoP90: R(cuantil(miedo, 0.9)) };
      // ¿cobra lo bastante por lo que la bolsa se mueve en un mes? varianza que se paga entre la que hay
      let pagada = 0, habida = 0; for (let k = 0; k + MES < n; k++) if (miedo[k] === miedo[k]) { pagada += miedo[k] ** 2 * MES / DIAS_ANIO; habida += Math.log(e.total[k + MES] / e.total[k]) ** 2; }
      der.varianzaPagada = R(pagada / habida);
      const l = Array.from(iv[90], (x, k) => (x === x ? (x > iv[100][k] ? 1 : 0) : NaN)); der.masCaraAbajo = R(media(l));
      for (const k of Object.keys(iv)) der[`iv${k}`] = R(media(iv[k]));
      const parte = (v) => { let a = 0, b = 0; for (let k = 0; k < n; k++) { a += v[k] * e.volumen[k]; b += e.volumen[k]; } return a / b; };
      der.cobertura = R(parte(uso)); const anual = []; for (let y = 0; y + DIAS_ANIO <= n; y += DIAS_ANIO) anual.push(media(uso.subarray(y, y + DIAS_ANIO))); der.coberturaPeorAnio = R(Math.max(...anual));
      der.capital = R(cuantil(cap, 0.5)); der.capitalP10 = R(cuantil(cap, 0.1)); der.quiebras = d.quiebras; der.impagos = d.cuantosImpagos; der.adelantos = d.adelantos; der.recortado = R(d.recortado / m.mercado.capitalizacion); der.puesto = R((d.puesto - d.devuelto) / m.mercado.capitalizacion);
      der.volumen = Object.fromEntries(['Futuros', 'Compra', 'Venta'].map((k) => [k, [R(media(s(`volumen${k}`)) * DIAS_ANIO), R(media(s(`abiertos${k}`)))]])); der.ventaPorCompra = R(der.volumen.Venta[0] / der.volumen.Compra[0]);
      der.coste = R(media(s('coste'))); der.gammaMedia = R(media(gamma)); der.gammaNegativa = R(media(Array.from(gamma, (x) => (x === 0 ? NaN : x < 0 ? 1 : 0)))); der.rechazos = Array.from(d.rechazos);
      der.foto = Object.fromEntries(Object.entries(foto).map(([k, v]) => [k, R(media(v))]));
      der.enTope = { futuros: R(media(foto.usoFuturos.map((x) => (Math.abs(x) > 0.9 ? 1 : 0)))), opciones: R(media(foto.usoOpciones.map((x) => (Math.abs(x) > 0.9 ? 1 : 0)))), xAlto: R(media(foto.x.map((x) => (x > 0.99 ? 1 : 0)))), xBajo: R(media(foto.x.map((x) => (x < -0.69 ? 1 : 0)))) };
      der.corrInclinacion = R(correlacion(foto.alaAbajo, foto.putNeto));
      // según lo que la mesa tenía que comprar la víspera si la bolsa subía (gamma): tamaño del movimiento, frente a lo que se esperaba, y si sigue al día siguiente
      const grupo = (es) => { let q = 0, a = 0, r2 = 0, si = 0, no = 0; for (let k = 1; k < n; k++) if (miedo[k - 1] === miedo[k - 1] && es(gamma[k - 1])) { const z = ret[k] / (miedo[k - 1] / Math.sqrt(DIAS_ANIO)); q++; a += Math.abs(z); r2 += ret[k] ** 2; if (k > 1) { si += ret[k] * ret[k - 1]; no += ret[k - 1] ** 2; } } return { dias: q, tamano: R(a / q), vol: R(Math.sqrt(r2 / q * DIAS_ANIO)), sigue: R(si / no) }; };
      der.porGamma = { empuja: grupo((g) => g < 0), frena: grupo((g) => g > 0) };
      der.antesDeCrash = lista.map((c) => { const k = c.pico - desde; return [R(gamma[k]), R(media(uso.subarray(k, c.suelo - desde + 1))), R(media(venta.subarray(k, c.suelo - desde + 1)))]; });
      der.resultado = Object.fromEntries(m.plantel.map((k, q) => { const p = e.estrategias[q].patrimonio, w = media(p); return [k, d.resultado[q] ? [R(d.resultado[q] / 100), R(w), R(d.primas[q] / 100)] : null]; }).filter((x) => x[1]));
      der.sumaClientes = R(d.resultado.reduce((a, b) => a + b, 0) / 100 / media(e.capitalizacion) / t.anios);
    }
    const segundos = (Date.now() - inicio) / 1000;
    escribirAtomico(join(destino, t.archivo), JSON.stringify({ huella: t.huella, definicion: t.definicion, codigo: t.codigo, modelo: t.modelo, experimento: t.experimento, brazo: t.brazo, semilla: t.semilla,
      anios: t.anios, calentamiento: t.calentamiento, b0: t.b0, segundos, resumen: r, extra }));
    process.send({ ok: true, segundos }, () => process.exit(0));
  } catch (x) {
    process.send({ ok: false, error: x.stack || String(x) }, () => process.exit(1));
  }
});

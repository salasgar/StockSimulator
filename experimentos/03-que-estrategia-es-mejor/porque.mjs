// EXPLORATORIO, pensado después de ver los resultados: ¿de dónde sale la ventaja de cada estrategia? Repite simulaciones de la variante normal y separa
//   1) lo que se debe al dinero parado (o prestado) y lo que se debe a qué acciones tiene cada una y a cuándo;
//   2) cuánto rinden las empresas que ya cotizaban al empezar a medir y las que salen a bolsa después.
//   node experimentos/03-que-estrategia-es-mejor/porque.mjs --semillas 201-204      hace esas semillas (una detrás de otra)
//   node experimentos/03-que-estrategia-es-mejor/porque.mjs --juntar                junta las que haya en porque.json
import { readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SALIDAS, argumentos, congelarMotor, escribirAtomico, importarDe, leerJson, semillas } from '../../laboratorio/comun.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url)), DESTINO = join(SALIDAS, '03-que-estrategia-es-mejor', 'porque'), op = argumentos(process.argv.slice(2), ['semillas', 'juntar']);
const motor = congelarMotor(), de = (f) => importarDe(motor.dir, f), DESDE = 5 * 252, DIAS = 55 * 252;
if (op.semillas) {
  const [M, G, X] = await Promise.all([de('motor.js'), de('registro/registro.js'), de('registro/entrada.js')]);
  for (const semilla of semillas(op.semillas)) {
    const m = M.crearMundo({}, semilla), reg = G.crearRegistro(m, { modo: 'resumen' }), cap = new Map();
    for (let d = 0; d < DIAS; d++) {
      M.avanzarDia(m, reg);
      if (d < DESDE) continue;
      for (let j = 0; j < m.M; j++) if (m.viva[j]) { let v = cap.get(m.idEmp[j]); if (!v) cap.set(m.idEmp[j], v = new Float64Array(DIAS - DESDE)); v[d - DESDE] = m.precio[j] * m.emitidas[j]; }
    }
    const e = X.entradaAnalisis(reg, { desde: DESDE, empresas: true }), n = e.total.length, anios = (n - 1) / 252, r = { semilla, codigo: motor.codigo, estrategias: {}, empresas: {} };
    const indice = (t) => e.total[t] / e.total[t - 1] - 1;
    let lnI = 0; for (let t = 1; t < n; t++) lnI += Math.log(1 + indice(t));
    for (const s of e.estrategias) {
      const ef = reg.serie('estrategias', `efectivo:${s.etiqueta}`, DESDE, DIAS - 1), de = reg.serie('estrategias', `deuda:${s.etiqueta}`, DESDE, DIAS - 1);
      let neta = 0, inv = 0, ind = 0, dias = 0, parado = 0;
      for (let t = 1; t < n; t++) {
        const w = s.patrimonio[t - 1]; if (!(w > 0)) continue;
        const c = ef[t - 1] / w, b = de[t - 1] / w, bolsa = 1 - c + b; if (!(bolsa > 0.02)) continue;
        // lo que rinde la parte que está en bolsa, antes de costes: se quita el interés del efectivo y se devuelve el de la deuda (oficial + 2 puntos)
        const x = (s.rentBruta[t] - c * e.tipoDeposito[t - 1] / 252 + b * (e.tipo[t - 1] + 0.02) / 252) / bolsa;
        neta += Math.log(1 + s.rentNeta[t]); inv += Math.log(1 + x); ind += Math.log(1 + indice(t)); parado += c - b; dias++;
      }
      const a = 252 / dias;
      r.estrategias[s.etiqueta] = { ventaja: (neta - ind) * a, acciones: (inv - ind) * a, resto: (neta - inv) * a, parado: parado / dias };
    }
    // cohortes, con la rentabilidad con dividendos de cada empresa y el peso de la víspera
    const grupos = { deSiempre: (f) => f.nace <= DESDE, nuevas: (f) => f.nace > DESDE, nuevas5: (f, t) => f.nace > DESDE && DESDE + t - f.nace <= 5 * 252 };
    for (const [g, vale] of Object.entries(grupos)) {
      let ln = 0, li = 0, dias = 0, peso = 0;
      for (let t = 1; t < n; t++) {
        let c = 0, gana = 0, todo = 0;
        for (const f of e.empresas) {
          const k = cap.get(f.id)?.[t - 1]; if (!(k > 0)) continue;
          todo += k; if (!vale(f, t)) continue;
          const x = f.cierreTotal[t] / f.cierreTotal[t - 1] - 1; c += k; gana += k * (x === x ? x : -1);
        }
        if (!(c > 0)) continue;
        ln += Math.log(1 + gana / c); li += Math.log(1 + indice(t)); peso += c / todo; dias++;
      }
      r.empresas[g] = { frenteAlIndice: (ln - li) / dias * 252, peso: peso / dias, anios: dias / 252 };
    }
    escribirAtomico(join(DESTINO, `s${semilla}.json`), JSON.stringify(r)); console.log(semilla, 'hecha');
  }
}
if (op.juntar) {
  const { intervalo } = await de('analisis/inferencia.js'), l = readdirSync(DESTINO).filter((f) => /^s\d+\.json$/.test(f)).sort().map((f) => leerJson(join(DESTINO, f))).filter((x) => x.codigo === motor.codigo);
  const junta = (f) => { const i = intervalo(l.map(f)), R = (x) => (Number.isFinite(x) ? Number(x.toFixed(5)) : null); return { media: R(i.valor), bajo: R(i.bajo), alto: R(i.alto) }; };
  const r = { exploratorio: true, semillas: l.map((x) => x.semilla), estrategias: {}, empresas: {} };
  for (const c of ['estrategias', 'empresas']) for (const e of Object.keys(l[0][c])) r[c][e] = Object.fromEntries(Object.keys(l[0][c][e]).map((k) => [k, junta((x) => x[c][e][k])]));
  writeFileSync(join(AQUI, 'porque.json'), JSON.stringify(r) + '\n');
  const pt = (x) => `${(100 * x.media).toFixed(2)} [${(100 * x.bajo).toFixed(2)}, ${(100 * x.alto).toFixed(2)}]`;
  for (const [e, x] of Object.entries(r.estrategias).sort((a, b) => b[1].ventaja.media - a[1].ventaja.media)) console.log(e.padEnd(19), 'ventaja', pt(x.ventaja).padEnd(24), 'acciones', pt(x.acciones).padEnd(24), 'resto', pt(x.resto).padEnd(24), 'parado', (100 * x.parado.media).toFixed(1));
  console.log(JSON.stringify(r.empresas));
}

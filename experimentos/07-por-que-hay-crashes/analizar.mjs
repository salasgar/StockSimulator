// El análisis del experimento 07, escrito antes de tener resultados.   node experimentos/07-por-que-hay-crashes/analizar.mjs [--semillas 601-605] [--parcial si]
import { join } from 'node:path';
import { deCrashes, efecto, escribir, leer, leerSi, media, opciones, R } from './comun.mjs';

const MEC = { C: 'crédito', M: 'moda y FOMO', S: 'stops', T: 'cambios de tipos', Q: 'quiebras' }, L = Object.keys(MEC), GRUPOS = { '': 'todo', 'sp.': 'sin prima', 'sn.': 'sin prima ni rachas' };
const op = opciones(process.argv.slice(2)), d = await leer(op.experimento || '07', op), { inf, S, celda } = d;
const valores = new Map([...celda].map(([id, l]) => { const f = l.map(deCrashes); return [id, Object.fromEntries(Object.keys(f[0]).map((k) => [k, f.map((x) => x[k])]))]; }));
const impares = [...Array(32).keys()].map((k) => L.filter((_, i) => k >> i & 1).join('')).filter((x) => x.length % 2);
const y = (id, k, s) => valores.get(id)[k][s];

const analisis = { mecanismos: {}, fueraODentro: {}, reparto: {}, otrasReglas: {} };
for (const [p, nombre] of Object.entries(GRUPOS)) {
  const control = media(valores.get(`${p}todo`).crashesSiglo), g = analisis.mecanismos[nombre] = { control: R(control) };
  for (const medida of ['crashesSiglo', 'crashesDentroSiglo', 'bajistasSiglo']) {
    const de = (signo) => S.map((_, s) => media(impares.map((l) => signo(l) * y(`${p}sin-${l}`, medida, s))) * 2);
    const o = g[medida] = {};
    for (const m of L) o[MEC[m]] = efecto(inf, de((l) => (l.includes(m) ? -1 : 1)));
    if (medida !== 'crashesSiglo') continue;
    for (const m of L) {
      const e = o[MEC[m]], t = 0.2 * control;
      e.veredicto = e.bajo > 0 ? (e.media >= t ? 'causa' : 'influye poco') : e.alto < 0 ? 'los frena' : e.alto >= t || e.bajo <= -t ? 'no se sabe' : 'no se nota';
      e.quitandoSoloEse = efecto(inf, S.map((_, s) => y(`${p}todo`, medida, s) - y(`${p}sin-${m}`, medida, s)));
    }
    g.interacciones = Object.fromEntries(L.flatMap((a, i) => L.slice(i + 1).map((b) => [`${MEC[a]} × ${MEC[b]}`, efecto(inf, de((l) => (l.includes(a) ? -1 : 1) * (l.includes(b) ? -1 : 1)))])));
    for (const e of Object.values(g.interacciones)) delete e.valores;
  }
  g.quitandoLosCinco = efecto(inf, S.map((_, s) => y(`${p}todo`, 'crashesSiglo', s) - y(`${p}sin-CMSTQ`, 'crashesSiglo', s)));
}
// ¿De fuera o de dentro?
const baja = (a, b) => { const p = valores.get(a).crashesSiglo, q = valores.get(b).crashesSiglo; return Array.from({ length: Math.min(p.length, q.length) }, (_, s) => p[s] - q[s]); };
const fuera = baja('todo', 'sn.todo'), dentro = baja('todo', 'sin-CMSTQ'), dif = efecto(inf, fuera.map((x, i) => x - dentro[i]));
analisis.fueraODentro = { quitarPrima: efecto(inf, baja('todo', 'sp.todo')), quitarPrimaYRachas: efecto(inf, fuera), quitarLosCinco: efecto(inf, dentro), diferencia: dif,
  veredicto: dif.bajo > 0 ? 'sobre todo de fuera' : dif.alto < 0 ? 'sobre todo de dentro' : 'no se sabe' };
// ¿Hacen falta estrategias? ¿Y noticias fuertes? Al menos la mitad de los crashes que hay, con todo el intervalo por encima de 0.
const falta = (v, total) => { const e = efecto(inf, v); e.haceFalta = e.bajo > 0 && e.media >= total / 2; return e; };
const hacenFalta = (g) => { const total = media(valores.get(`${g}todo`).crashesSiglo); return { conTodo: efecto(inf, valores.get(`${g}todo`).crashesSiglo), monos: efecto(inf, valores.get(`${g}monos`).crashesSiglo), sinPrimaNiRachas: efecto(inf, valores.get(`${g}sn.todo`).crashesSiglo),
  estrategias: falta(baja(`${g}todo`, `${g}monos`), total), noticiasFuertes: falta(baja(`${g}todo`, `${g}sn.todo`), total) }; };
analisis.hacenFalta = hacenFalta(''); analisis.hacenFalta.monosSinPrimaNiRachas = efecto(inf, valores.get('sn.monos').crashesSiglo);
// Lo principal con exposicion.moda 0,35. Sin moda (sin-M, sin-CMSTQ) ese número no hace nada: valen las mismas simulaciones.
{
  const f = baja('m35.todo', 'm35.sn.todo'), q = baja('m35.todo', 'sin-CMSTQ'), z = efecto(inf, f.map((x, i) => x - q[i]));
  analisis.moda35 = { ...hacenFalta('m35.'), cambio: efecto(inf, baja('m35.todo', 'todo')), quitarLosCinco: efecto(inf, q), quitarSoloLaModa: efecto(inf, baja('m35.todo', 'sin-M')), diferencia: z, veredicto: z.bajo > 0 ? 'sobre todo de fuera' : z.alto < 0 ? 'sobre todo de dentro' : 'no se sabe' };
}
// Holm con las quince comparaciones de los mecanismos
{
  const l = Object.values(analisis.mecanismos).flatMap((g) => Object.values(g.crashesSiglo)), h = inf.holm(l.map((e) => inf.pSignos(e.valores)));
  l.forEach((e, i) => { e.pHolm = R(h[i]); });
}
// Reparto de la caída (contabilidad)
for (const id of ['todo', 'sin-CMSTQ', 'sp.todo', 'sn.todo', 'nn.todo']) {
  const l = celda.get(id).flatMap((x) => x.extra.crashes), parte = (k) => R(l.reduce((s, c) => s + c[k], 0) / l.reduce((s, c) => s + c.total, 0), 3);
  analisis.reparto[id] = l.length ? { crashes: l.length, beneficios: parte('beneficios'), tipos: parte('tipos'), prima: parte('prima'), dentro: parte('dentro') } : { crashes: 0 };
}
// ¿Los mismos crashes, en las mismas fechas, sin los cinco mecanismos? Contra lo que coincidiría por azar (las fechas de otra semilla).
const cerca = (a, b) => { let n = 0; for (const c of a) if (b.some((x) => Math.abs(x.suelo - c.suelo) <= 63)) n++; return n; };
for (const p of Object.keys(GRUPOS)) {
  const a = celda.get(`${p}todo`), b = celda.get(`${p}sin-CMSTQ`), n = a.reduce((s, x) => s + x.extra.crashes.length, 0);
  let si = 0, azar = 0;
  a.forEach((x, i) => { si += cerca(x.extra.crashes, b[i].extra.crashes); b.forEach((z, j) => { if (i !== j) azar += cerca(x.extra.crashes, z.extra.crashes) / (S.length - 1); }); });
  analisis.mecanismos[GRUPOS[p]].mismosCrashesSinLosCinco = { crashes: n, coinciden: R(si / n, 3), porAzar: R(azar / n, 3) };
}
for (const p of ['sr.', 'u3.', 'cn.', 'om.', 'nn.']) if (celda.has(`${p}todo`) && celda.has(`${p}sin-CMSTQ`)) analisis.otrasReglas[p.slice(0, -1)] = { todo: efecto(inf, valores.get(`${p}todo`).crashesSiglo), quitandoLosCinco: efecto(inf, baja(`${p}todo`, `${p}sin-CMSTQ`)) };
if (celda.has('sn.sin-nervio')) analisis.otrasReglas.sinNervio = { conTodo: efecto(inf, baja('todo', 'sin-nervio')), sinPrimaNiRachas: efecto(inf, baja('sn.todo', 'sn.sin-nervio')) };
const c = leerSi(join(d.destino, 'contrafactuales', 'resumen.json'));
if (c) analisis.contrafactuales = c;
escribir(d, valores, 'todo', analisis);
if (process.argv.includes('--ver') || process.stdout.isTTY) console.log(JSON.stringify(analisis, (k, v) => (k === 'valores' ? undefined : v), 1));

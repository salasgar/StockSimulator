// Economía y empresas en simulaciones largas, con una bolsa de mentira que siempre cotiza a PER 16 (ver pasos.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { crearMundo, avanzarDia, cuadre, aplicarParametros, clonar, huella } from '../../js/motor/motor.js';
import { FUND, FUND_N } from '../../js/motor/contratos.js';
import { mundo, dia, correr, medir, vivas, sumar, F } from './pasos.js';

const media = (v) => v.reduce((s, x) => s + x, 0) / v.length;

test('30 años a PER 16, 5 semillas: los beneficios siguen al PIB, quiebra el 0,5-2 % al año y el accionista cobra el 2,5-5 %', () => {
  const t = [];
  for (let s = 1; s <= 5; s++) {
    const m = mundo({}, s), r = medir(m, 30);
    assert.deepEqual(cuadre(m).errores, [], `semilla ${s}`);
    assert.ok(r.crece / r.pib > 0.6 && r.crece / r.pib < 1.6, `semilla ${s}: beneficios ×${r.crece}, PIB ×${r.pib}`);
    assert.ok(r.reparto > 0.025 && r.reparto < 0.05, `semilla ${s}: reparto ${r.reparto}`);
    assert.ok(vivas(m).length >= 20 && vivas(m).length <= 60);
    t.push(r);
  }
  const q = media(t.map((r) => r.quiebras)), g = media(t.map((r) => r.crece / r.pib));
  assert.ok(q > 0.005 && q < 0.02, `quiebras al año: ${q}`);
  assert.ok(g > 0.8 && g < 1.3, `beneficios / PIB: ${g}`);
  assert.ok(media(t.map((r) => r.yMin)) < -0.02, 'hay recesiones');
});

test('a PER 16 y con los tipos en su sitio, el valor de referencia es más o menos el precio; con tipos bajos, V_r sube y V_n no', () => {
  const m = mundo(), suma = (v) => vivas(m).reduce((s, j) => s + v[j], 0), cap = vivas(m).reduce((s, j) => s + m.precio[j] * m.emitidas[j], 0);
  assert.ok(Math.abs(suma(m.econ.Vr) / cap - 1) < 0.1 && Math.abs(suma(m.econ.Vn) / cap - 1) < 0.1, `${suma(m.econ.Vr) / cap}`);
  const n = clonar(m);
  aplicarParametros(m, { 'central.modo': 'fijo', 'central.tipoFijo': 0.03, 'economia.choques': 0, 'economia.recesiones': 0, 'economia.efectoTipo': 0 });
  aplicarParametros(n, { 'central.modo': 'fijo', 'central.tipoFijo': 0, 'economia.choques': 0, 'economia.recesiones': 0, 'economia.efectoTipo': 0 });
  correr(m, 250); correr(n, 250);
  const r = vivas(m).map((j) => n.econ.Vr[j] / m.econ.Vr[j]), v = vivas(m).map((j) => n.econ.Vn[j] / m.econ.Vn[j]);
  assert.ok(media(r) > 1.08 && media(r) < 1.3, `V_r ×${media(r)}`);
  assert.ok(Math.abs(media(v) - 1) < 0.05, `V_n ×${media(v)}`);
});

test('los valores de referencia solo miden: cambiarlos no mueve ni un céntimo ni una acción', () => {
  const P = { 'mundo.inversores': 60, 'mundo.casillas': 80 }, a = crearMundo(P, 3), b = crearMundo(P, 3);
  aplicarParametros(b, { 'valor.prima': 0.08 });
  for (let d = 0; d < 260; d++) { avanzarDia(a); avanzarDia(b); }
  assert.notDeepEqual(a.econ.Vr, b.econ.Vr);
  for (const c of ['saldo', 'pos', 'precio', 'emitidas', 'genes', 'memoria', 'proxima']) assert.deepEqual(a[c], b[c], c);
});

test('ni las estrategias ni ctx nombran los valores de referencia', () => {
  const raiz = new URL('../../js/motor/', import.meta.url), ficheros = readdirSync(new URL('estrategias/', raiz)).filter((f) => f.endsWith('.js')).map((f) => `estrategias/${f}`);
  for (const f of [...ficheros, 'contexto.js', 'indicadores.js', 'mercado/decisiones.js', 'mercado/exposicion.js']) {
    assert.ok(!/\bV[rn]\b|\.econ\b|\becon\s*[,}]/.test(readFileSync(new URL(f, raiz), 'utf8')), f);
  }
});

test('sin choques la economía se queda en su sitio y los precios suben un 2 % al año', () => {
  const m = mundo({ 'economia.choques': 0, 'economia.recesiones': 0 });
  correr(m, 252 * 10);
  assert.ok(Math.abs(m.macro.y) < 0.003 && Math.abs(m.macro.pi - 0.02) < 0.002);
  assert.ok(Math.abs(m.macro.ipc - 1.02 ** 10) < 0.01 && Math.abs(m.macro.pib - 1.04 ** 10) < 0.03, `${m.macro.ipc} ${m.macro.pib}`);
});

test('dinero caro frena la economía y dinero barato la anima; con el efecto apagado, nada', () => {
  const con = (tipo, efecto) => correr(mundo({ 'central.modo': 'fijo', 'central.tipoFijo': tipo, 'economia.efectoTipo': efecto }), 252 * 4).macro.y;
  assert.ok(con(0.08, 0.1) < con(0.03, 0.1) - 0.01 && con(0, 0.1) > con(0.03, 0.1) + 0.005);
  assert.equal(con(0.08, 0), con(0, 0));
});

test('efecto riqueza: solo si está encendido, una bolsa que sube anima la economía', () => {
  const sube = (riqueza) => correr(mundo({ 'economia.riqueza': riqueza }), 252 * 3, { mira: (x) => { x.precio[x.M] = Math.round(10000 * 1.001 ** x.dia); } }).macro.y;
  assert.ok(sube(0.1) > sube(0) + 0.01, `${sube(0.1)} ${sube(0)}`);
});

test('noticias y sorpresas: apagadas no cambian lo que se espera, y no tocan la economía', () => {
  const calla = { 'empresas.noticias': false, 'empresas.sorpresas': false, 'empresas.giros': 0 };
  const a = correr(mundo(), 300), b = correr(mundo(calla), 300);
  assert.equal(a.macro.y, b.macro.y);
  assert.ok(vivas(b).every((j) => F(b, j, 'X') === 0) && vivas(a).some((j) => Math.abs(F(a, j, 'X')) > 0.05));
});

test('la suerte de cada empresa es suya: que quiebre otra o que salgan nuevas no la cambia', () => {
  const a = correr(mundo({}, 2), 252 * 12), b = correr(mundo({ 'empresas.quiebras': false, 'empresas.opv': false }, 2), 252 * 12);
  assert.ok(a.econ.quiebras > 0 && a.econ.salidas > 0);
  assert.equal(b.econ.quiebras, 0); assert.equal(b.econ.salidas, 0); assert.equal(vivas(b).length, 40);
  let comunes = 0;
  for (const j of vivas(a)) { if (a.idEmp[j] >= 40 || j === a.banco) continue; comunes++; assert.equal(F(a, j, 'X'), F(b, j, 'X')); }
  assert.ok(comunes > 25);
});

test('contrafactual.sinQuiebras: ninguna quiebra', () => {
  const m = mundo({ 'empresas.giros': 0.3 }, 1), n = clonar(m);
  aplicarParametros(n, { 'contrafactual.sinQuiebras': true });
  correr(m, 252 * 8); correr(n, 252 * 8);
  assert.ok(m.econ.quiebras > 2); assert.equal(n.econ.quiebras, 0);
  assert.deepEqual(cuadre(n).errores, []);
});

test('sin recompras, lo que sobra se reparte como dividendo', () => {
  const a = medir(mundo({}, 4), 12), m = mundo({ 'empresas.recompras': false }, 4);
  const b = medir(m, 12, { mira: (x) => { for (const j of vivas(x)) if (j !== x.banco) assert.equal(x.econ.recompraQ[j], 0); } });
  assert.ok(b.dividendo / b.beneficio > a.dividendo / a.beneficio + 0.04, `${b.dividendo / b.beneficio} ${a.dividendo / a.beneficio}`);
});

test('salen más empresas a bolsa cuando está cara', () => {
  const salidas = (per) => [1, 2, 3].reduce((s, k) => { const m = correr(mundo({}, k), 252 * 3); return s + correr(m, 252 * 4, { per }).econ.salidas; }, 0);
  assert.ok(salidas(30) > salidas(9) + 2, `${salidas(30)} ${salidas(9)}`);
});

test('guardar y seguir = seguir sin parar, también con la economía', () => {
  const m = correr(mundo({}, 6), 700), n = clonar(m);
  correr(m, 400); correr(n, 400);
  assert.equal(huella(m), huella(n));
});

test('el histórico de resultados es por acción: BPA × acciones = beneficio publicado', () => {
  const m = correr(mundo({}, 1), 64);
  for (const j of vivas(m)) if (m.hist.publica[j] === m.dia - 1) {
    const u = m.hist.bpa[(j + 1) * 40 - 1] * m.emitidas[j];
    assert.ok(Math.abs(u / m.fund[j * FUND_N + FUND.BENEF_TRIM] - 1) < 0.02);
  }
  assert.ok(sumar(m, 'EN') > 0);
});

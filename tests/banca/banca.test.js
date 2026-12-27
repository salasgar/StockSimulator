// Banco, descubiertos, embargo y margen, con las cuentas hechas a mano. Solo corren los pasos de la banca: el mercado se
// sustituye por ejecutar(), que atiende las órdenes al precio de ayer, para no depender de los demás módulos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, avanzarDia, cuadre, clonar, huella } from '../../js/motor/motor.js';
import { estrategiaDe } from '../../js/motor/mundo.js';
import { mover, vaciarLibro } from '../../js/motor/libro.js';
import { K, CTA, CONCEPTO, FUND, FUND_N, IND, IND_N, MOTIVO } from '../../js/motor/contratos.js';
import { pasoCentral } from '../../js/motor/banca/central.js';
import { pasoPagos, pasoRiesgos } from '../../js/motor/banca/banco.js';

const P = { 'mundo.inversores': 100, 'mundo.casillas': 120, 'mundo.empresas': 16, 'mundo.casillasEmpresas': 18, 'mundo.composicion': { mono: 1 }, 'central.modo': 'fijo' };
/** Los pasos de la banca de un día, con lo que haga `antes` (otros módulos) entre el banco central y los pagos. */
function banca(m, antes) {
  vaciarLibro(m.libro); m.flujo.fill(0); m.flujoEstr.fill(0); m.sucesos.length = 0;
  pasoCentral(m);
  if (antes) antes(m);
  pasoPagos(m); pasoRiesgos(m);
}
/** El creador compra o vende todo lo que se pide, al precio de ayer. */
function ejecutar(m) {
  const l = m.libro;
  for (let o = 0; o < l.n; o++) {
    const f = l.t[o] * m.A + l.a[o], q = l.cant[o], x = Math.abs(q) * m.precio[l.a[o]];
    if (q > 0) mover(m, l.t[o], CTA.CREADOR, x, CONCEPTO.COMPRAVENTA); else mover(m, CTA.CREADOR, l.t[o], x, CONCEPTO.COMPRAVENTA);
    m.pos[f] += q; m.pos[CTA.CREADOR * m.A + l.a[o]] -= q;
  }
}
const dia = (m, antes) => { banca(m, antes); ejecutar(m); m.dia++; };
const ponerSaldo = (m, i, s) => { const d = s - m.saldo[K + i]; if (d > 0) mover(m, CTA.REAL, K + i, d); else mover(m, K + i, CTA.REAL, -d); };
const cartera = (m, i) => { let v = 0; for (let a = 0; a < m.A; a++) v += m.pos[(K + i) * m.A + a] * m.precio[a]; return v; };
const ordenes = (m, i) => { const r = []; for (let o = 0; o < m.libro.n; o++) if (m.libro.t[o] === K + i) r.push({ a: m.libro.a[o], q: m.libro.cant[o], motivo: m.libro.motivo[o] }); return r; };
const sumaOrdenes = (m, i) => ordenes(m, i).reduce((s, o) => s - o.q * m.precio[o.a], 0);
/** Todos los de la etiqueta usan crédito mientras dura f. */
function conCredito(m, f) {
  const e = estrategiaDe(m, 0), antes = e.apalanca;
  e.apalanca = true;
  try { f(); } finally { e.apalanca = antes; }
}
const bien = (m) => assert.deepEqual(cuadre(m).errores, []);

test('el descubierto paga cada día el tipo oficial más 20 puntos', () => {
  const m = crearMundo(P, 1), i = 5;               // su día de pagos es el 5; estamos en el 0
  ponerSaldo(m, i, -2520000);                      // 25 200 € en números rojos
  banca(m);
  assert.equal(m.saldo[K + i], -2520000 - 2300);   // 2 520 000 × 0,23 / 252 = 2 300 céntimos
  assert.equal(m.flujo[CONCEPTO.INTERES_DESCUBIERTO], 2300);
  assert.equal(m.diasRojo[i], 1);
  assert.equal(m.banca.descubiertos, 2522300);
  bien(m);
});

test('una vez al mes: sueldo, gasto e interés de los depósitos', () => {
  const m = crearMundo({ ...P, 'banco.sueldo': 0.04 }, 1), i = 0;
  ponerSaldo(m, i, 12000000);
  banca(m);
  // L = 1 000 000 €: sueldo 40 000 / 12 y gasto 80 000 / 12; depósito al 0,8 × 3 % − 0,2 % = 2,2 %
  assert.equal(m.saldo[K + i], 12000000 + Math.floor(12000000 * m.macro.iDeposito / 12) + 333333 - 666667);
  assert.ok(Math.abs(m.macro.iDeposito - 0.022) < 1e-12);
  const antes = m.saldo[K + i];
  m.dia++; banca(m);
  assert.equal(m.saldo[K + i], antes, 'al día siguiente, nada');
  bien(m);
});

test('fuga proporcional: sin sueldo, y cada uno gasta el 4 % anual de lo suyo', () => {
  const m = crearMundo({ ...P, 'banco.fuga': 'proporcional', 'banco.sueldo': 0.04 }, 1);
  ponerSaldo(m, 0, 0); m.patr[0] = 60000000;
  banca(m);
  assert.equal(m.saldo[K], -200000);
  assert.equal(m.flujo[CONCEPTO.SUELDO], 0);
});

test('embargo: nada hasta el día 63, el 64 vende el banco, y para al cubrir 1,1 veces la deuda', () => {
  const m = crearMundo({ ...P, 'banco.gasto': 0, 'banco.sueldo': 0 }, 2), i = 3, otro = 4;
  ponerSaldo(m, i, -10000000); ponerSaldo(m, otro, -10000000);
  for (let d = 1; d <= 63; d++) {
    dia(m);
    assert.equal(m.diasRojo[i], d); assert.equal(m.embargado[i], 0); assert.equal(ordenes(m, i).length, 0);
    if (d === 40) { ponerSaldo(m, otro, 0); dia(m); ponerSaldo(m, otro, -10000000); ponerSaldo(m, i, m.saldo[K + i]); m.diasRojo[i] = d; m.dia--; }
  }
  const deuda = -m.saldo[K + i];
  banca(m);                                        // día 64
  assert.equal(m.embargado[i], 1);
  assert.equal(m.embargado[otro], 0, 'quien salió un día de los números rojos vuelve a empezar la cuenta');
  assert.ok(m.sucesos.some((s) => s.tipo === 'embargo' && s.inversor === m.idInv[i]));
  assert.ok(ordenes(m, i).length > 0 && ordenes(m, i).every((o) => o.q < 0 && o.motivo === MOTIVO.EMBARGO));
  const conInteres = deuda + Math.round(deuda * 0.23 / 252), costas = Math.round(conInteres * 0.03);
  assert.equal(m.flujo[CONCEPTO.EMBARGO], costas);
  assert.equal(m.saldo[K + i], -conInteres - costas);
  for (const o of ordenes(m, i)) {
    const alDia = Math.max(1, Math.floor(0.1 * m.ind[o.a * IND_N + IND.VOLUMEN63]), Math.floor(0.0002 * m.emitidas[o.a]));
    assert.ok(-o.q <= alDia, 'troceado: como mucho el 10 % del volumen medio');
  }
  ejecutar(m); m.dia++;
  let d = 0, vendido = 0;
  for (; m.embargado[i] && d < 200; d++) { banca(m); vendido += sumaOrdenes(m, i); ejecutar(m); m.dia++; }
  assert.ok(d > 0 && d < 200, `dura ${d} días`);
  assert.ok(m.saldo[K + i] >= 0.1 * conInteres && m.saldo[K + i] < 0.13 * conInteres, `le queda un ${m.saldo[K + i] / conInteres}`);
  assert.ok(cartera(m, i) > 0 && vendido > 0, 'no lo vende todo');
  bien(m);
});

test('un embargado que no tiene nada que vender ni deuda queda libre; con deuda, espera a la ruina', () => {
  const m = crearMundo({ ...P, 'banco.plazoEmbargo': 1, 'banco.gasto': 0, 'banco.sueldo': 0 }, 2), i = 3;
  for (let a = 0; a < m.A; a++) { m.pos[CTA.CREADOR * m.A + a] += m.pos[(K + i) * m.A + a]; m.pos[(K + i) * m.A + a] = 0; }
  ponerSaldo(m, i, -1000000);
  for (let d = 0; d < 5; d++) dia(m);
  assert.equal(m.embargado[i], 1); assert.ok(m.saldo[K + i] < 0);
  ponerSaldo(m, i, 10);
  dia(m);
  assert.equal(m.embargado[i], 0);
  bien(m);
});

test('línea de margen: solo quien la usa, hasta 2 veces el patrimonio y sin pasar del tope del banco', () => {
  const m = crearMundo({ ...P, 'banco.topeCreditoCapital': 10, 'banco.topeCreditoBolsa': 0.2 }, 3);
  banca(m);
  assert.ok(m.lineaMargen.every((x) => x === 0), 'sin apalanca: true no hay crédito');
  conCredito(m, () => {
    for (let i = 50; i < 100; i++) { m.embargado[i] = 1; m.diasRojo[i] = 0; m.banca.deudaEmbargo[i] = 1e12; }   // solo piden 50
    m.dia++; banca(m);
    const suma = m.lineaMargen.reduce((s, x) => s + x, 0);
    assert.ok(suma > 0 && suma <= m.banca.topeCredito && suma > 0.999 * m.banca.topeCredito, `${suma} de ${m.banca.topeCredito}`);
    for (let i = 0; i < 50; i++) assert.ok(m.lineaMargen[i] <= cartera(m, i) + m.saldo[K + i]);
    assert.equal(m.lineaMargen[60], 0, 'a un embargado no se le presta');
    m.p['banco.margen'] = false;
    m.dia++; banca(m);
    assert.ok(m.lineaMargen.every((x) => x === 0));
  });
});

test('llamada de margen: salta por debajo del 30 % y vende hasta volver al 45 %', () => conCreditoEn(4, (m, i) => {
  const V = cartera(m, i);
  m.p['banco.topeCreditoCapital'] = 10;            // que no sea el tope del banco lo que le quite el crédito
  ponerSaldo(m, i, -Math.floor(0.69 * V)); m.lineaMargen[i] = 0.69 * V;
  banca(m);
  assert.equal(m.embargado[i], 0, 'con un 31 % de garantía no pasa nada'); assert.equal(ordenes(m, i).length, 0);
  assert.equal(m.lineaMargen[i], -m.saldo[K + i], 'su deuda está cubierta, pero no puede pedir más');
  assert.equal(m.diasRojo[i], 0, 'el crédito no es descubierto');
  const deuda = Math.floor(0.72 * V);
  ponerSaldo(m, i, -deuda); m.lineaMargen[i] = deuda; m.dia++; banca(m);
  assert.equal(m.flujo[CONCEPTO.INTERES_MARGEN], Math.round(deuda * 0.055 / 252), 'oficial más 2,5 puntos');
  assert.equal(m.flujo[CONCEPTO.INTERES_DESCUBIERTO], 0);
  assert.equal(m.embargado[i], 2);
  assert.ok(ordenes(m, i).every((o) => o.motivo === MOTIVO.MARGEN && o.q < 0) && ordenes(m, i).length > 0);
  // garantía e = E/V; hay que vender V − E/0,45
  const E = V + m.saldo[K + i], falta = V - E / 0.455;
  let pedido = sumaOrdenes(m, i), dias = 0;
  ejecutar(m);
  for (; m.embargado[i] && dias < 300; dias++) { m.dia++; banca(m); pedido += sumaOrdenes(m, i); ejecutar(m); }
  assert.ok(dias < 300);
  const g = (cartera(m, i) + m.saldo[K + i]) / cartera(m, i);
  assert.ok(g >= 0.45 && g < 0.47, `garantía final ${g}`);
  assert.ok(Math.abs(pedido / falta - 1) < 0.06, `vendido ${pedido}, a mano ${falta}`);
  bien(m);
}));

test('si el banco pierde capital recorta el crédito; con el crédito congelado no toca nada', () => conCreditoEn(5, (m, i) => {
  const V = cartera(m, i), deuda = Math.floor(0.4 * V);
  ponerSaldo(m, i, -deuda); m.lineaMargen[i] = deuda;
  m.p['banco.topeCreditoCapital'] = 0.5 * deuda / m.saldo[CTA.BANCO];
  const c = clonar(m);
  banca(m);
  assert.equal(m.embargado[i], 0);
  const espera = m.lineaMargen[i] * (1 - m.banca.topeCredito / m.lineaMargen[i]);
  assert.ok(sumaOrdenes(m, i) > 0 && sumaOrdenes(m, i) < espera + 1e5 && ordenes(m, i)[0].motivo === MOTIVO.MARGEN);
  c.p['contrafactual.congelarCredito'] = true;
  banca(c);
  assert.equal(c.libro.n, 0);
  assert.equal(c.lineaMargen[i], -c.saldo[K + i], 'la deuda que hay se queda');
  assert.ok(c.lineaMargen.every((x, k) => k === i || x === 0), 'ni un préstamo nuevo');
  ponerSaldo(c, i, -Math.floor(0.9 * V)); c.dia++; banca(c);
  assert.equal(c.embargado[i], 0); assert.equal(c.libro.n, 0, 'ni ventas por margen');
}));

function conCreditoEn(semilla, f) {
  const m = crearMundo({ ...P, 'banco.gasto': 0, 'banco.sueldo': 0 }, semilla);
  conCredito(m, () => f(m, 7));
}

// ---------------------------------------------------------------- el banco como empresa
const deudaEmpresas = (m) => { let s = 0; for (let j = 0; j < m.M; j++) if (j !== m.banco && m.viva[j]) s += m.fund[j * FUND_N + FUND.DEUDA]; return s; };
/** Un año con la brecha de producción fija; las empresas pagan un 5,5 % de su deuda y no quiebra ninguna. Devuelve beneficio / capital. */
function rentabilidad(y, semilla) {
  const m = crearMundo({ ...P, 'mundo.inversores': 200, 'mundo.casillas': 200 }, semilla), c0 = m.saldo[CTA.BANCO];
  m.macro.y = y;
  for (let d = 0; d < 252; d++) dia(m, () => mover(m, CTA.REAL, CTA.BANCO, Math.round(deudaEmpresas(m) * 0.055 / 252), CONCEPTO.INTERES_EMPRESA));
  bien(m);
  return m.banca.beneficio / c0;
}
test('el banco gana dinero en tiempos normales y lo pierde en una recesión fuerte', () => {
  for (const s of [1, 2, 3, 4]) {
    const normal = rentabilidad(0, s), floja = rentabilidad(-0.02, s), fuerte = rentabilidad(-0.08, s);
    assert.ok(normal > 0.05 && normal < 0.20, `normal: ${normal}`);
    assert.ok(floja < normal && fuerte < 0, `floja ${floja}, fuerte ${fuerte}`);
  }
});

test('todo lo que cambia la caja del banco es resultado o capital', () => {
  const m = crearMundo(P, 6), j = m.banco, c0 = m.saldo[CTA.BANCO];
  let capital = 0;
  for (let d = 0; d < 80; d++) {
    banca(m, () => {
      if (d === 10) { mover(m, CTA.BANCO, CTA.REAL, 5e6, CONCEPTO.QUIEBRA); m.banca.perdidas += 5e6; }
      if (d === 20) { mover(m, CTA.BANCO, K + 1, 7e6, CONCEPTO.DIVIDENDO); capital -= 7e6; }
    });
    // la subasta: comisiones, una ruina y una ampliación de 100 acciones del banco
    mover(m, K + 2, CTA.BANCO, 1234, CONCEPTO.COMISION);
    if (d === 30) { mover(m, CTA.BANCO, K + 1, 3e6, CONCEPTO.RUINA); m.banca.perdidas += 3e6; }
    if (d === 40) { mover(m, CTA.CREADOR, CTA.BANCO, 100 * m.precio[j], CONCEPTO.AMPLIACION); m.emitidas[j] += 100; m.pos[CTA.CREADOR * m.A + j] += 100; capital += 100 * m.precio[j]; }
    m.dia++;
  }
  pasoCentral(m);
  assert.equal(m.saldo[CTA.BANCO] - c0, m.banca.beneficio + capital);
  bien(m);
});

test('sin capital: veto al dividendo, amplía en bolsa y, si no basta, pone el dinero el Estado y luego vende', () => {
  const m = crearMundo(P, 7), j = m.banco, act = m.banca.prestamos;
  mover(m, CTA.BANCO, CTA.REAL, m.saldo[CTA.BANCO] - Math.round(0.02 * act), CONCEPTO.OTROS);
  banca(m); m.dia++;
  assert.equal(m.banca.vetoDividendo, 1);
  assert.ok(m.econ.ampliacionQ[j] > 0);
  for (let d = 0; d < 62; d++) { banca(m); m.dia++; }
  assert.equal(m.banca.rescates, 0);
  banca(m); m.dia++;                                // 64 sesiones sin capital
  assert.ok(m.banca.rescates > 0);
  const suyas = m.pos[CTA.REAL * m.A + j];
  assert.ok(suyas > 0 && m.saldo[CTA.BANCO] >= 0.079 * m.banca.prestamos);
  banca(m);
  assert.equal(m.econ.ampliacionQ[j], 0);
  assert.equal(m.econ.opvQ[j], Math.ceil(suyas / 504));
  mover(m, CTA.BANCO, CTA.REAL, 3 * m.saldo[CTA.BANCO], CONCEPTO.QUIEBRA);
  m.dia++; banca(m);
  assert.ok(m.saldo[CTA.BANCO] > 0, 'con capital negativo, el mismo día');
  bien(m);
});

test('si le sobra capital, recompra acciones', () => {
  const m = crearMundo(P, 8);
  mover(m, CTA.REAL, CTA.BANCO, m.saldo[CTA.BANCO], CONCEPTO.OTROS);
  banca(m);
  assert.ok(m.econ.recompraQ[m.banco] > 0);
});

test('mundo entero con crédito: cuadra cada día, y guardar y seguir da lo mismo', () => {
  const m = crearMundo({ ...P, 'central.modo': 'taylor', 'banco.topeCreditoCapital': 10, 'banco.topeCreditoBolsa': 0.2, 'central.rescate': 0.02 }, 9);
  conCredito(m, () => {
    for (let d = 0; d < 150; d++) { avanzarDia(m); bien(m); }
    const c = clonar(m);
    for (let d = 0; d < 60; d++) { avanzarDia(m); avanzarDia(c); }
    assert.equal(huella(c), huella(m));
  });
});

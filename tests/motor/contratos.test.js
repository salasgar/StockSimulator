// Los nombres de DISENO §3, §4 y §5 están y son del tipo acordado. Si algo de aquí cambia, se rompen otros módulos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as motor from '../../js/motor/motor.js';
import * as C from '../../js/motor/contratos.js';
import { prepararEstrategias, cargarYo } from '../../js/motor/contexto.js';

const F64 = Float64Array, F32 = Float32Array, I32 = Int32Array, U8 = Uint8Array;

test('motor.js exporta lo acordado', () => {
  for (const f of ['crearMundo', 'avanzarDia', 'cuadre', 'serializar', 'restaurar', 'clonar', 'huella', 'aplicarParametros']) assert.equal(typeof motor[f], 'function', f);
});

test('cada módulo exporta sus pasos con su nombre', async () => {
  const pasos = { 'economia/ciclo': ['crearEconomia', 'pasoEconomia'], 'banca/central': ['crearCentral', 'pasoCentral'], 'economia/empresas': ['crearEmpresas', 'pasoEmpresas'],
    'economia/sucesos': ['crearSucesos', 'pasoSucesos'], 'banca/banco': ['crearBanco', 'pasoPagos', 'pasoRiesgos'], indicadores: ['crearIndicadores', 'pasoIndicadores'],
    'moda/moda': ['crearModa', 'pasoModa'], 'mercado/decisiones': ['crearDecisiones', 'pasoDecisiones'], 'mercado/institucional': ['crearInstitucional', 'pasoInstitucional'],
    'mercado/subasta': ['crearSubastas', 'pasoSubastas'], 'mercado/cierre': ['crearCierre', 'pasoCierre'], 'evolucion/poblacion': ['crearEvolucion', 'pasoEvolucion'] };
  for (const [f, nombres] of Object.entries(pasos)) {
    const x = await import(`../../js/motor/${f}.js`);
    for (const n of nombres) assert.equal(typeof x[n], 'function', `${f}.js: ${n}`);
  }
});

test('cuentas, indicadores, motivos y genes en su orden', () => {
  assert.deepEqual({ ...C.CTA }, { REAL: 0, BANCO: 1, CENTRAL: 2, CREADOR: 3, FONDO_INDICE: 4, FONDO_EQUI: 5 });
  assert.equal(C.K, 6); assert.equal(C.F, 2);
  assert.deepEqual(Object.keys(C.IND), ('R1 R5 R10 R21 R63 R126 R252 R504 R756 R12_1 MM20 MM50 MM200 CAIDA252 CAIDA_MAX VOL21 VOL252 BETA PER PER10 BPA BPA10 BPAE '
    + 'PVC DIV DPA ANOS_SIN_RECORTE G5 ROE DEUDA VARBPA CAP PESO VOLUMEN63 VOLREL DIAS_COTIZA PUBLICA_HOY BPAV PERV').split(' '));
  assert.deepEqual(Object.keys(C.MOTIVO), 'SENAL REBALANCEO GASTO STOP MARGEN EMBARGO MODA CIERRE FONDO RECOMPRA AMPLIACION OPV CENTRAL'.split(' '));
  assert.deepEqual(Object.keys(C.GEN), 'colchon periodo banda n prisa nervio sensTipo atencion gregario testigo1 testigo2'.split(' '));
  assert.equal(C.SECTORES.length, 8);
});

test('el estado tiene todos los campos, con su tipo y tamaño', () => {
  const m = motor.crearMundo({ 'mundo.inversores': 50, 'mundo.casillas': 70 }, 1), { N, M, A } = m, T = C.K + N;
  assert.equal(A, M + C.F);
  const campos = { saldo: [F64, T + M], pos: [I32, T * A], emitidas: [F64, A], coste: [F32, N * A], maxCompra: [F32, N * A], vivo: [U8, N], estr: [U8, N],
    genes: [F32, N * 24], memoria: [F32, N * 24], idInv: [I32, N], padre: [I32, N], linaje: [I32, N], nace: [I32, N], proxima: [I32, N], diasRojo: [I32, N],
    embargado: [U8, N], cierresAltos: [U8, N], lineaMargen: [F64, N], entus: [F32, N], habito: [F32, N], patr: [F64, N], precio: [F64, A], viva: [U8, M],
    sector: [U8, M], beta: [F32, M], fund: [F64, M * C.FUND_N], ind: [F64, A * C.IND_N], flujo: [F64, C.CONCEPTO_N], flujoEstr: [F64, m.plantel.length * C.CONCEPTO_N] };
  for (const [c, [tipo, n]] of Object.entries(campos)) { assert.ok(m[c] instanceof tipo, c); assert.equal(m[c].length, n, c); }
  for (const c of ['y', 'pi', 'ipc', 'pib', 'i', 'iL', 'iNeutral', 'iDeposito', 'L', 'Wmedio', 'ultimoMov', 'diaUltimoMov', 'diaUltimaSubida', 'diaUltimaBajada']) assert.equal(typeof m.macro[c], 'number', c);
  for (const c of ['recompraQ', 'ampliacionQ', 'ampliacionLim', 'opvQ', 'opvLim', 'divHoy', 'Vr', 'Vn']) assert.equal(m.econ[c].length, M, `econ.${c}`);
  for (const c of ['beneficio', 'perdidas', 'creditoInversores', 'qeCompra']) assert.equal(typeof m.banca[c], 'number', `banca.${c}`);
  for (const c of ['indGlobal', 'indTotal', 'indEqui', 'capitalizacion']) assert.equal(typeof m.mercado[c], 'number', `mercado.${c}`);
  assert.equal(m.mercado.volumen.length, A); assert.equal(m.mercado.previo.length, A); assert.equal(m.mercado.indSector.length, 8);
  assert.equal(m.moda.calor.length, A); assert.equal(typeof m.creador.rescates, 'number');
  assert.equal(m.sector[m.banco], C.SECTOR.FINANZAS); assert.ok(m.saldo[C.CTA.BANCO] > 0);
});

test('ctx y yo traen lo acordado', () => {
  const m = motor.crearMundo({ 'mundo.inversores': 50, 'mundo.casillas': 70 }, 1), ctx = prepararEstrategias(m), yo = cargarYo(m, 3);
  for (const c of ['dia', 'M', 'A', 'FONDO_INDICE', 'FONDO_EQUI', 'precio', 'ind', 'viva', 'sector', 'macro']) assert.ok(ctx[c] !== undefined, c);
  for (const c of ['uniforme', 'normal', 'ranking', 'z', 'ventana', 'carterasRicos']) assert.equal(typeof ctx[c], 'function', c);
  assert.equal(ctx.FONDO_INDICE, m.M); assert.equal(ctx.FONDO_EQUI, m.M + 1);
  for (const c of ['caja', 'patrimonio']) assert.equal(typeof yo[c], 'number', c);
  for (const c of ['peso', 'coste', 'maxCompra', 'acciones']) assert.equal(yo[c].length, m.A, c);
  assert.equal(yo.g.length, C.PROPIOS_MAX); assert.equal(yo.mem.length, 24);
  assert.deepEqual(Object.keys(yo.gc), Object.keys(C.GEN));
  const suma = yo.peso.reduce((s, x) => s + x) + yo.caja / yo.patrimonio;
  assert.ok(Math.abs(suma - 1) < 1e-9);
});

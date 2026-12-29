// El orden del día. Cada tarea sustituye el contenido de sus módulos sin tocar este fichero.
import { crearEconomia, pasoEconomia } from './economia/ciclo.js';
import { crearEmpresas, pasoEmpresas } from './economia/empresas.js';
import { crearSucesos, pasoSucesos } from './economia/sucesos.js';
import { crearCentral, pasoCentral } from './banca/central.js';
import { crearBanco, pasoPagos, pasoRiesgos } from './banca/banco.js';
import { crearIndicadores, pasoIndicadores } from './indicadores.js';
import { crearModa, pasoModa } from './moda/moda.js';
import { crearDecisiones, pasoDecisiones } from './mercado/decisiones.js';
import { crearInstitucional, pasoInstitucional } from './mercado/institucional.js';
import { crearSubastas, pasoSubastas } from './mercado/subasta.js';
import { crearCierre, pasoCierre } from './mercado/cierre.js';
import { abrirDerivados, negociarDerivados, cerrarDerivados } from './derivados/derivados.js';
import { crearMetales, abrirMetales, subastaMetales } from './metales/metales.js';
import { crearEvolucion, pasoEvolucion } from './evolucion/poblacion.js';
import { vaciarLibro } from './libro.js';
import { repartoInicial } from './mundo.js';
import { nacerInversor } from './contexto.js';

/** Construye el mundo sobre un estado vacío. Al terminar, cada módulo tiene su objeto (m.econ, m.banca…) completo. */
export function crearModulos(m) {
  crearEconomia(m);        // m.econ, m.macro
  crearCentral(m);         // tipos de m.macro, m.banca
  crearEmpresas(m);        // empresas: precio, emitidas, fund, m.banco
  crearMetales(m);         // m.metal, solo si hay alguno encendido: precio, onzas (todas de fuera) e historia
  crearSucesos(m);
  crearBanco(m);           // m.banca, caja del banco
  crearInstitucional(m);   // m.fondos: participaciones y precio de los fondos
  crearSubastas(m);        // m.creador (inventario y caja del creador), m.mercado
  crearEvolucion(m);       // m.evol; inversores: casilla, id, estrategia y genes
  repartoInicial(m);       // acciones y efectivo de los inversores; m.macro.L y Wmedio
  crearIndicadores(m);     // historia inventada, m.ind, m.ricos
  crearModa(m);
  crearDecisiones(m);      // primera revisión de cada uno
  crearCierre(m);          // índices en su valor inicial
  for (let i = 0; i < m.N; i++) if (m.vivo[i]) nacerInversor(m, i);
  m.sucesos.length = 0;
}

/** Simula el día m.dia entero y lo deja en m.dia + 1. */
export function simularDia(m, reg) {
  vaciarLibro(m.libro);
  m.flujo.fill(0); m.flujoEstr.fill(0);
  m.sucesos.length = 0;
  pasoEconomia(m);
  pasoCentral(m);
  pasoEmpresas(m);
  pasoSucesos(m);
  if (m.deriv) abrirDerivados(m);
  if (m.metal) abrirMetales(m);
  pasoPagos(m);
  pasoRiesgos(m);
  pasoIndicadores(m);
  pasoModa(m);
  pasoDecisiones(m);
  pasoInstitucional(m);
  if (m.deriv) negociarDerivados(m);
  pasoSubastas(m);
  if (m.metal) subastaMetales(m);
  pasoCierre(m);
  if (m.deriv) cerrarDerivados(m);
  pasoEvolucion(m);
  if (reg) reg.dia(m);
  m.dia++;
}

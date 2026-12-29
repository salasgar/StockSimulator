// CONTRATOS DEL MOTOR: índices y constantes que comparten todos los módulos.
// Solo se AÑADE al final de cada lista; no se cambia el orden ni el significado de lo que ya está.

/** Sube solo cuando cambia el comportamiento del modelo (lo vigila la prueba de huellas). */
export const VERSION_MODELO = 5;

// ---------------------------------------------------------------- calendario
export const DIAS_ANIO = 252;
export const DIAS_MES = 21;
export const DIAS_TRIM = 63;

const enumerar = (nombres) => Object.freeze(Object.fromEntries(nombres.map((n, i) => [n, i])));

// ---------------------------------------------------------------- cuentas y activos
/** Cuentas institucionales [0, K). Después van los inversores [K, K+N) y las empresas [K+N, K+N+M). */
export const CTA = enumerar(['REAL', 'BANCO', 'CENTRAL', 'CREADOR', 'FONDO_INDICE', 'FONDO_EQUI']);
export const K = 6;
/** Fondos: activos M (índice) y M+1 (equiponderado). */
export const F = 2;

// ---------------------------------------------------------------- azar
/** Un flujo por módulo: apagar un mecanismo no cambia los sorteos de los demás. */
export const FLUJO = enumerar(['ECONOMIA', 'EMPRESAS', 'SUCESOS', 'MERCADO', 'EVOLUCION', 'MODA', 'HISTORIA', 'BANCA']);
export const FLUJO_N = 8;
/** Último ingrediente de la semilla del azar de un inversor: cada uso, su secuencia. */
export const USO = enumerar(['DECIDIR', 'NACER', 'GENES', 'ATENCION', 'VIGILAR', 'EXPLICAR', 'EJECUTAR', 'OPINION', 'DEUDA']);

// ---------------------------------------------------------------- indicadores públicos (m.ind[a * IND_N + IND.X])
// Se calculan una vez al día con los cierres hasta AYER. NaN = no hay dato todavía.
export const IND = enumerar([
  'R1', 'R5', 'R10', 'R21', 'R63', 'R126', 'R252', 'R504', 'R756', // rentabilidad simple de h sesiones (0,1 = +10 %)
  'R12_1',            // de hace 252 a hace 21 sesiones
  'MM20', 'MM50', 'MM200',  // medias móviles, en céntimos
  'CAIDA252', 'CAIDA_MAX',  // caída desde el máximo de 252 sesiones e histórico, POSITIVA (0,3 = un 30 % por debajo)
  'VOL21', 'VOL252',  // desviación típica DIARIA de la rentabilidad logarítmica
  'BETA',             // respecto al fondo índice, 252 sesiones
  'PER', 'PER10',     // precio / BPA y precio / BPA10. Infinity si el beneficio no es positivo
  'BPA',              // beneficio por acción de los 4 últimos trimestres publicados, céntimos
  'BPA10',            // media de 10 años en céntimos de hoy (sin inflación)
  'BPAE',             // beneficio por acción anual esperado (público: recoge las noticias)
  'PVC',              // precio / valor contable
  'DIV',              // rentabilidad por dividendo (0,03 = 3 %)
  'DPA',              // dividendo por acción de los 4 últimos trimestres, céntimos
  'ANOS_SIN_RECORTE', // años seguidos sin bajar el dividendo (tope 9)
  'G5',               // crecimiento anual de ventas y beneficio en 5 años
  'ROE', 'DEUDA',     // beneficio / recursos propios; deuda / recursos propios
  'VARBPA',           // desviación típica / media del BPA trimestral de 5 años
  'CAP', 'PESO',      // capitalización en céntimos; peso en el índice global (suman 1)
  'VOLUMEN63', 'VOLREL',    // acciones al día de media en 63 sesiones; volumen de ayer / esa media
  'DIAS_COTIZA',      // sesiones con precio (tope 1300)
  'PUBLICA_HOY',      // 1 si ha publicado resultados hoy
]);
export const IND_N = Object.keys(IND).length;
/** Sesiones que guarda el histórico de cierres y trimestres que guarda el de resultados. */
export const HIST_DIAS = 1300;
export const HIST_TRIM = 40;

// ---------------------------------------------------------------- contabilidad de cada empresa (m.fund[j * FUND_N + FUND.X])
// Importes TOTALES en céntimos (no por acción). La caja no está aquí: es el saldo de cuentaEmpresa(m, j).
export const FUND = enumerar([
  'K',           // capital productivo
  'ROIC', 'R0',  // rentabilidad actual del capital y la suya de largo plazo
  'REPARTO',     // parte del beneficio que reparte
  'DEUDA',       // lo que debe al banco
  'VC',          // recursos propios (valor contable)
  'BENEF_TRIM', 'VENTAS_TRIM', 'DIVID_TRIM', // último trimestre publicado
  'BENEF_ESP',   // beneficio ANUAL esperado (público)
  'EN',          // beneficio normalizado anual
  'X',           // noticias acumuladas (logaritmo)
  'FASE',        // publica cuando dia % 63 === FASE
  'TRIM_MALOS',  // trimestres seguidos sin poder pagar intereses
]);
export const FUND_N = 16;

// ---------------------------------------------------------------- por qué se da una orden
export const MOTIVO = enumerar(['SENAL', 'REBALANCEO', 'GASTO', 'STOP', 'MARGEN', 'EMBARGO', 'MODA', 'CIERRE',
  'FONDO', 'RECOMPRA', 'AMPLIACION', 'OPV', 'CENTRAL', 'COBERTURA']);
export const MOTIVO_N = Object.keys(MOTIVO).length;

// ---------------------------------------------------------------- por qué se mueve el dinero (último argumento de mover)
export const CONCEPTO = enumerar([
  'INICIAL', 'COMPRAVENTA', 'COMISION', 'HORQUILLA', 'FONDO',  // fondo: suscripciones y reembolsos
  'GASTO_FONDO', 'DIVIDENDO', 'SUELDO', 'GASTO', 'INTERES_DEPOSITO', 'INTERES_MARGEN', 'INTERES_DESCUBIERTO',
  'BENEFICIO', 'INVERSION', 'DEUDA', 'INTERES_EMPRESA', 'IMPUESTO', 'AMPLIACION', 'RECOMPRA', 'QUIEBRA',
  'PRESTAMO', 'MOROSIDAD', 'RESCATE', 'EMBARGO', 'RUINA', 'BIPARTICION', 'INMIGRACION', 'SPLIT', 'QE', 'OTROS']);
export const CONCEPTO_N = Object.keys(CONCEPTO).length;

/** Tipos de anotarSuceso(). */
export const SUCESO = Object.freeze({
  RESULTADOS: 'resultados', QUIEBRA: 'quiebra', OPV: 'opv', SPLIT: 'split', AMPLIACION: 'ampliacion',
  TIPOS: 'tipos', EMBARGO: 'embargo', MARGEN: 'margen', RUINA: 'ruina', NACIMIENTO: 'nacimiento',
  RESCATE: 'rescate', INMIGRACION: 'inmigracion',
  VENCIMIENTO: 'vencimiento', IMPAGO: 'impago', MESA: 'mesa',   // solo con derivados. MESA: quien = 'apertura', 'quiebra' o 'reapertura'
});

// ---------------------------------------------------------------- derivados
/** Tipos de contrato: futuro, opción de compra y opción de venta. */
export const DER = enumerar(['FUTURO', 'COMPRA', 'VENTA']);

// ---------------------------------------------------------------- sectores (doc. del modelo, 2.2)
export const SECTORES = Object.freeze([
  { id: 'tecnologia', nombre: 'Tecnología', beta: 1.3, r0: 0.16, reparto: 0.25, deuda: 0.1 },
  { id: 'consumo-basico', nombre: 'Consumo básico', beta: 0.4, r0: 0.13, reparto: 0.60, deuda: 0.4 },
  { id: 'consumo-ciclico', nombre: 'Consumo cíclico', beta: 1.5, r0: 0.11, reparto: 0.45, deuda: 0.5 },
  { id: 'salud', nombre: 'Salud', beta: 0.5, r0: 0.14, reparto: 0.45, deuda: 0.3 },
  { id: 'industria', nombre: 'Industria', beta: 1.2, r0: 0.10, reparto: 0.50, deuda: 0.5 },
  { id: 'energia', nombre: 'Energía', beta: 1.0, r0: 0.09, reparto: 0.55, deuda: 0.4 },
  { id: 'servicios-publicos', nombre: 'Servicios públicos', beta: 0.3, r0: 0.08, reparto: 0.70, deuda: 1.0 },
  { id: 'finanzas', nombre: 'Finanzas', beta: 1.4, r0: 0.10, reparto: 0.45, deuda: 0 },
].map(Object.freeze));
export const SECTOR = Object.freeze({ TECNOLOGIA: 0, CONSUMO_BASICO: 1, CONSUMO_CICLICO: 2, SALUD: 3, INDUSTRIA: 4,
  ENERGIA: 5, SERVICIOS_PUBLICOS: 6, FINANZAS: 7 });

// ---------------------------------------------------------------- familias de estrategias
export const FAMILIAS = Object.freeze({
  azar: 'Azar', indexada: 'Indexada', valor: 'Valor', crecimiento: 'Crecimiento', tendencia: 'Tendencia',
  contraria: 'Contraria', factores: 'Factores', otras: 'Otras',
});

// ---------------------------------------------------------------- genes
/** Huecos de genes y de memoria por inversor. */
export const GEN_N = 24;
export const MEM_N = 24;
/** Genes comunes: ocupan los primeros huecos, en este orden. El rango es siembra y tope de la mutación. */
export const GENES_COMUNES = Object.freeze([
  { clave: 'colchon', nombre: 'Colchón', ayuda: 'Meses de gastos que guarda en efectivo', min: 1, max: 24, escala: 'log', entero: false },
  { clave: 'periodo', nombre: 'Periodo', ayuda: 'Sesiones entre una revisión y la siguiente (cada estrategia se siembra en su tramo)', min: 1, max: 252, escala: 'log', entero: true },
  { clave: 'banda', nombre: 'Tolerancia', ayuda: 'Cambio mínimo para operar, en partes de una posición', min: 0, max: 0.5, escala: 'lineal', entero: false },
  { clave: 'n', nombre: 'Número de empresas', ayuda: 'Posiciones que quiere tener', min: 1, max: 30, escala: 'log', entero: true },
  { clave: 'prisa', nombre: 'Prisa', ayuda: 'Cuánto deja que se le escape el precio con tal de operar', min: 0.006, max: 0.024, escala: 'log', entero: false },
  { clave: 'nervio', nombre: 'Nervio', ayuda: 'Cuánto reduce su exposición cuando la bolsa se agita', min: 0, max: 1, escala: 'lineal', entero: false },
  { clave: 'sensTipo', nombre: 'Atención a los tipos', ayuda: 'Cuánto compara la bolsa con el tipo de interés', min: 0, max: 1, escala: 'lineal', entero: false },
  { clave: 'atencion', nombre: 'Atención a las noticias', ayuda: 'Cuánto le hacen actuar las noticias y los saltos de precio', min: 0, max: 1, escala: 'lineal', entero: false },
  { clave: 'gregario', nombre: 'Gregarismo', ayuda: 'Cuánto se deja contagiar por lo que hacen los demás', min: 0, max: 1, escala: 'lineal', entero: false },
  { clave: 'testigo1', nombre: 'Testigo 1', ayuda: 'No hace nada: mide la deriva', min: 0, max: 1, escala: 'lineal', entero: false },
  { clave: 'testigo2', nombre: 'Testigo 2', ayuda: 'No hace nada: mide la deriva', min: 1, max: 100, escala: 'log', entero: false },
].map(Object.freeze));
export const GEN = enumerar(GENES_COMUNES.map((g) => g.clave));
export const COMUNES_N = GENES_COMUNES.length;
/** El último hueco es el rasgo del apalancamiento (apalancamiento.js). No es un gen común más: metido entre ellos correría los de cada estrategia. 0 = sin sembrar. */
export const GEN_DEUDA = GEN_N - 1;
export const RASGO_DEUDA = Object.freeze({ clave: 'apalancamiento', min: -1, max: 1, escala: 'lineal', entero: false });
/** Genes propios que caben en una estrategia. */
export const PROPIOS_MAX = GEN_N - COMUNES_N - 1;

// ---------------------------------------------------------------- oro y plata (metales/, solo si metales.activo)
/** Los metales que se pueden encender, en este orden: `cual` 0 es el oro y 1 la plata. Su activo es M + F + g, con g su orden entre los encendidos. */
export const METALES = Object.freeze([
  { id: 'oro', nombre: 'Oro', simbolo: 'ORO', interruptor: 'metales.oro' },
  { id: 'plata', nombre: 'Plata', simbolo: 'PLATA', interruptor: 'metales.plata' },
].map(Object.freeze));

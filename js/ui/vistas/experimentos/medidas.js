// Los nombres de las medidas de resultados.json, en español y con su unidad. Las claves son las del laboratorio (aplanar() en agregar.mjs) y las que añaden
// los análisis propios de algunos experimentos. Una prueba comprueba que ninguna medida del análisis se queda sin nombre.
import { numero, porcentaje, puntos } from '../../formato.js';

/** unidad: 'pct' (tanto por uno), 'ln' (logaritmo de una razón, que se escribe en %), 'siglo', 'decada', 'veces', '' (número suelto), 'n' (recuento). */
const GRUPOS = {
  'Cuánto se mueve la bolsa': {
    volIndice: ['Volatilidad del índice', 'pct', 'Cuánto se mueve la bolsa entera en un año.'],
    volAccion: ['Volatilidad de una acción', 'pct', 'Cuánto se mueve una acción cualquiera en un año.'],
    curtosis: ['Días extremos del índice', '', 'Curtosis en exceso: 0 en una campana de Gauss; cuanto más alta, más días enormes.'],
    curtosisAccion: ['Días extremos de una acción', '', 'Curtosis en exceso, la de una empresa cualquiera.'],
    curtosisMensual: ['Meses extremos del índice', '', 'Curtosis en exceso, contando por meses en vez de por días.'],
    curtosisCambio: ['Extremos al mes menos extremos al día', '', 'Negativo: al juntar días en meses, los extremos se diluyen.'],
    hill: ['Exponente de cola del índice', '', 'Cuanto menor, más probable un día enorme. En las bolsas reales, alrededor de 3.'],
    hillAccion: ['Exponente de cola de una acción', '', 'Cuanto menor, más probable un día enorme.'],
    asimetria: ['Asimetría del índice', '', 'Negativa: las bajadas grandes son más bruscas que las subidas grandes.'],
    acf1: ['Lo que ayer dice de hoy (índice)', '', 'Correlación entre la rentabilidad de un día y la del siguiente: cerca de 0, ayer no ayuda a adivinar hoy.'],
    acf1Accion: ['Lo que ayer dice de hoy (una acción)', '', 'Lo mismo, en una empresa cualquiera.'],
    acfAbs1: ['Días movidos seguidos: a 1 día', '', 'Correlación entre el tamaño del movimiento de un día y el del siguiente. Positiva: los días movidos vienen juntos.'],
    acfAbs20: ['Días movidos seguidos: a 20 días', '', 'Lo mismo, con el de un mes después.'],
    acfAbs60: ['Días movidos seguidos: a 60 días', '', 'Lo mismo, con el de tres meses después.'],
    acfMes: ['Inercia de un mes a otro', '', 'Cuánto se parece lo que gana la bolsa un mes a lo que ganó el anterior. 0 = nada.'],
    palanca: ['Nervios tras las bajadas', '', 'Negativa: tras una bajada la bolsa se mueve más que tras una subida.'],
    corrPares: ['Cuánto se mueven juntas las acciones', '', 'Correlación semanal media entre parejas de empresas: 0, cada una a lo suyo; 1, todas a la vez.'],
    corrCaidas: ['Cuánto se mueven juntas en las caídas', '', 'Lo mismo, solo mientras la bolsa cae.'],
    corrExtraCaidas: ['Cuánto más juntas van en las caídas', '', 'Correlación en las caídas menos la del resto del tiempo.'],
  },
  'Caídas y crashes': {
    crashesSiglo: ['Crashes por siglo', 'siglo', 'Caídas de un 20 % o más en dos meses.'],
    crashesDecada: ['Crashes por década', 'decada', 'Caídas de un 20 % o más en dos meses.'],
    crashesDentroSiglo: ['Crashes que salen de la propia bolsa, por siglo', 'siglo', 'Más de la mitad de la caída no se explica por las noticias.'],
    crashesFueraSiglo: ['Crashes que vienen de fuera, por siglo', 'siglo', 'Las noticias explican al menos la mitad de la caída.'],
    bajistasSiglo: ['Caídas de más del 20 %, por siglo', 'siglo', 'Lentas o rápidas, desde un máximo.'],
    bajistasCaida: ['Cuánto baja en las caídas de más del 20 %', 'pct', 'Media de todas ellas.'],
    hundimientosSiglo: ['Caídas de más del 50 %, por siglo', 'siglo', 'Desde el máximo histórico.'],
    desplomesSiglo: ['Desplomes de un día, por siglo', 'siglo', 'Días en que la bolsa cae un 7 % o más.'],
    'recuento.crashes': ['Crashes en toda la simulación', 'n', 'Caídas de un 20 % o más en dos meses.'],
    'recuento.bajistas': ['Caídas de más del 20 % en toda la simulación', 'n', 'Lentas o rápidas.'],
    'recuento.correcciones': ['Caídas de más del 10 % en toda la simulación', 'n', 'Lentas o rápidas.'],
    'recuento.desplomes': ['Desplomes de un día en toda la simulación', 'n', 'Días en que la bolsa cae un 7 % o más.'],
    'recuento.sectoriales': ['Caídas de un solo sector', 'n', 'Cae un sector sin que caiga a la vez toda la bolsa.'],
  },
  Burbujas: {
    burbujaMedia: ['Tamaño medio de las burbujas', 'pct', 'Cuánto pasa el precio, de media en el tiempo, de lo normal para lo que valen las empresas con los tipos de interés de cada momento. La parte que se debe a unos tipos bajos no cuenta.'],
    carestiaMedia: ['Tamaño medio de las burbujas, contando los tipos', 'pct', 'Lo mismo, pero lo que el precio sube porque los tipos están bajos también cuenta como burbuja.'],
    burbujaSinPrima: ['Tamaño medio de las burbujas, sin las noticias generales', 'pct', 'Lo mismo, quitando la parte que se debe a las noticias que cambian lo que se le pide a la bolsa.'],
    oscilacion: ['Cuánto se aparta el precio de su nivel habitual', 'pct', 'Hacia arriba y de media, comparado con lo normal en su propia variante.'],
    nivelMedio: ['Lo cara que está la bolsa de media', 'pct', 'Frente a lo normal: positivo, más cara; negativo, más barata.'],
    efectoTipos: ['Lo que los tipos de interés suben el precio', 'pct', 'Cuánto más valen las empresas por tener los tipos por debajo de lo normal (negativo: por encima).'],
    episodiosDecada: ['Burbujas por década', 'decada', 'Épocas de al menos tres meses con la bolsa muy por encima de lo normal.'],
    cuotaFomo: ['Dinero en manos de inversores FOMO', 'pct', 'Los que compran por miedo a quedarse fuera.'],
    'burbujas.b0': ['Lo normal que vale la bolsa', '', 'Logaritmo del precio entre el valor: el punto desde el que se miden las burbujas.'],
    'burbujas.burbujaMedia': ['Tamaño medio de las burbujas', 'pct', 'Cuánto pasa el precio, de media en el tiempo, de lo normal para lo que valen las empresas.'],
    'burbujas.episodiosDecada': ['Burbujas por década', 'decada', 'Épocas de al menos tres meses con la bolsa muy por encima de lo normal.'],
    'burbujas.burbujaMaxima': ['Lo más alto de una burbuja', 'ln', 'Cuánto pasa el precio de lo normal en el peor momento de una burbuja típica.'],
    'burbujas.parteEstalla': ['Burbujas que estallan', 'pct', 'Las que pierden de golpe la mitad de su tamaño, en vez de deshincharse poco a poco.'],
    'burbujas.efectoTipos': ['Lo que los tipos de interés suben el precio', 'pct', 'Cuánto más valen las empresas por tener los tipos por debajo de lo normal.'],
    'burbujas.subidasDecada': ['Subidas bruscas por década', 'decada', 'Veces que la bolsa se dobla en dos años o menos.'],
  },
  'Precio, ganancias y volumen': {
    perMediano: ['PER habitual de la bolsa', 'veces', 'Años de beneficios que se pagan por las empresas; la mitad del tiempo está por debajo.'],
    perP10: ['PER con la bolsa barata', 'veces', 'Solo 1 de cada 10 días está por debajo.'],
    perP90: ['PER con la bolsa cara', 'veces', 'Solo 1 de cada 10 días está por encima.'],
    perAmplitud: ['Distancia entre bolsa cara y barata', '', 'PER de cuando está cara entre el de cuando está barata.'],
    rentReal: ['Lo que gana la bolsa al año', 'pct', 'Con dividendos y descontada la inflación.'],
    prima: ['Lo que gana de más sobre el dinero seguro', 'pct', 'Al año, frente a tenerlo a plazo corto.'],
    corrVolumen: ['Se negocia más cuando el precio se mueve', '', 'Correlación entre el volumen y el tamaño del movimiento de cada día.'],
    rotacion: ['Rotación', 'veces', 'Cuántas veces al año cambia de manos lo que vale la bolsa.'],
    'contexto.tipo': ['Tipo de interés medio', 'pct', 'El oficial, al año.'],
    tipoMedio: ['Tipo de interés medio', 'pct', 'El oficial, al año.'],
    'contexto.credito': ['Dinero prestado para comprar acciones', 'pct', 'Comparado con lo que vale la bolsa.'],
    'contexto.inflacion': ['Inflación media', 'pct', 'Lo que suben los precios al año.'],
  },
  'Las estrategias': {
    'numeroEfectivo.inicial': ['Variedad de estrategias al empezar', '', 'A cuántas estrategias iguales equivale el reparto del dinero: 1 = una lo tiene todo.'],
    'numeroEfectivo.final': ['Variedad de estrategias al acabar', '', 'A cuántas estrategias iguales equivale el reparto del dinero: 1 = una lo tiene todo.'],
  },
};
const DE_ESTRATEGIA = {
  ventaja: ['frente al índice, al año', 'pct', 'Lo que gana de más (+) o de menos (−) que tener toda la bolsa junta.'], rpt: ['lo que gana al año', 'pct', 'Pagadas las comisiones y sin descontar la inflación.'],
  rptBruta: ['lo que ganaría al año sin costes', 'pct', 'Antes de pagar comisiones.'], tir: ['lo que ganan sus inversores al año', 'pct', 'Cuenta cuándo entra y cuándo sale el dinero.'],
  volatilidad: ['vaivén anual', 'pct', 'Cuánto sube y baja en un año normal.'], sharpe: ['Sharpe', '', 'Lo ganado sobre el dinero seguro por cada punto de vaivén.'],
  beta: ['cuánto sigue a la bolsa', '', 'Beta: 1 = se mueve como el índice; 0 = va por su cuenta.'], alfa: ['lo que gana sin contar lo que sigue a la bolsa', 'pct', 'Alfa, al año.'],
  caidaMaxima: ['peor caída', 'pct', 'Del máximo al mínimo siguiente.'], peorAnio: ['peor año', 'pct', 'Los doce meses seguidos en que más perdió.'],
  costes: ['costes al año', 'pct', 'Comisiones y demás, sobre el dinero que tiene.'], ruinaAnual: ['inversores que se arruinan al año', 'pct', ''],
  descendencia: ['nacimientos menos ruinas al año', 'pct', 'Por cada inversor.'], ritmoCuota: ['cómo crece su parte del dinero, al año', 'pct', ''],
  cuotaInicial: ['parte del dinero al empezar', 'pct', ''], cuotaFinal: ['parte del dinero al acabar', 'pct', ''], inversoresFinal: ['inversores al acabar', 'n', ''], anios: ['años que ha durado', '', ''],
};
const DE_CUOTA = {
  total: ['cuánto cambia su parte del dinero', '', 'En logaritmos: suma de las cuatro causas.'], ventaja: ['cambio de su parte del dinero por lo que gana', '', ''], fuga: ['cambio de su parte del dinero por gastos y sueldos', '', ''],
  mutacion: ['cambio de su parte del dinero por las hijas que cambian de estrategia', '', ''], ruina: ['cambio de su parte del dinero por las ruinas', '', ''],
};
const TODAS = new Map(Object.entries(GRUPOS).flatMap(([grupo, l]) => Object.entries(l).map(([k, [nombre, unidad, ayuda]]) => [k, { nombre, unidad, ayuda, grupo }])));

/** Nombre de una estrategia por su etiqueta; las de los controles llevan apellido («mono#3», «momentum#gemela»). `estrategias`: info.estrategias. */
export function nombreEstrategia(etiqueta, estrategias = []) {
  const [id, sufijo] = String(etiqueta).split('#'), nombre = estrategias.find((e) => e.etiqueta === id)?.nombre ?? id;
  return !sufijo ? nombre : sufijo === 'gemela' ? `${nombre} (gemela)` : `${nombre} n.º ${sufijo}`;
}
/** { clave, nombre, unidad, ayuda, grupo, conocida } de cualquier medida de resultados.json. */
export function medida(clave, estrategias) {
  const m = TODAS.get(clave);
  if (m) return { clave, ...m, conocida: true };
  const [g, etiqueta, col] = clave.split('.'), que = g === 'estrategias' ? DE_ESTRATEGIA[col] : g === 'cuota' ? DE_CUOTA[col] : null;
  if (que) return { clave, nombre: `${nombreEstrategia(etiqueta, estrategias)}: ${que[0]}`, unidad: que[1], ayuda: que[2], grupo: 'Las estrategias', conocida: true };
  return { clave, nombre: `Otra medida («${clave}»)`, unidad: '', ayuda: '', grupo: 'Otras', conocida: false };
}
const suelto = (v, signo) => numero(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? 2 : 3, { signo });
/** Un valor con su unidad. `dif`: es una diferencia entre dos variantes (con signo y, si son porcentajes, en puntos). `corto`: sin «por siglo», para las gráficas. */
export function escribir(m, v, { dif = false, corto = false } = {}) {
  if (v === null || v === undefined || v !== v) return '—';
  const op = { signo: dif };
  if (m.unidad === 'pct') return dif ? puntos(v, { decimales: Math.abs(v) < 0.01 ? 2 : 1, signo: true }) : porcentaje(v, { decimales: Math.abs(v) < 0.01 ? 2 : 1 });
  if (m.unidad === 'ln') return dif ? puntos(v, { signo: true }) : porcentaje(Math.exp(v) - 1);
  if (m.unidad === 'siglo' || m.unidad === 'decada') return `${numero(v, 1, op)}${corto ? '' : m.unidad === 'siglo' ? ' por siglo' : ' por década'}`;
  if (m.unidad === 'veces') return `${numero(v, 1, op)} veces`;
  if (m.unidad === 'n') return numero(v, 1, op);
  return suelto(v, dif);
}
/** Las medidas para un desplegable, por grupos y en el orden de aquí: [{ grupo, medidas: [m, …] }]. */
export function porGrupos(claves, estrategias) {
  const l = claves.map((k) => medida(k, estrategias)), orden = [...Object.keys(GRUPOS), 'Otras'];
  return orden.map((grupo) => ({ grupo, medidas: l.filter((m) => m.grupo === grupo) })).filter((g) => g.medidas.length);
}

/** Los cambios de un brazo, en palabras: ['Fuerza de la moda: 0', …]. `parametros`: la lista PARAMETROS del motor. */
export function cambiosEnPalabras(cambios, parametros) {
  return Object.entries(cambios || {}).map(([k, v]) => {
    const q = parametros.find((x) => x.clave === k);
    if (!q) return `${k}: ${v}`;
    const opcion = q.opciones?.find((o) => o.valor === v)?.nombre;
    const parte = typeof v === 'number' && (/^Parte /.test(q.ayuda) || /^Parte /.test(q.nombre)) && !q.unidad;
    const texto = parte ? porcentaje(v, { decimales: v < 0.01 && v > 0 ? 2 : 0 }) : opcion ?? (typeof v === 'boolean' ? (v ? 'sí' : 'no') : (typeof v !== 'number' ? String(v) : q.unidad === 'puntos' ? `${numero(v * 100)} punto${Math.abs(v) === 0.01 ? '' : 's'}` : `${numero(v)}${q.unidad && !['puntos', 'trayectoria'].includes(q.unidad) ? ` ${q.unidad}` : ''}`));
    return `${q.nombre}${q.nombre.endsWith('?') ? ' ' : ': '}${texto}`;
  });
}

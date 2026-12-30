// Para quien no sabe nada de oro: qué es, para qué se compra, y lo que esta bolsa pone y lo que no.
import { h } from '../../controles.js';

const PIEZAS = [
  ['Qué se compra: onzas guardadas', 'Una onza es 31,1 gramos. Aquí se compran lingotes que se guardan en una cámara, como el oro que hay detrás de un fondo cotizado de oro.',
    'Una onza de oro cuesta 1 500 €. No da dividendos ni intereses, y guardarla cuesta 1,80 € al año (la custodia). Quien la compra espera que suba cuando otras cosas bajan, o que no pierda valor con la inflación.'],
  ['Para qué se compra', 'Para protegerse: porque a veces sube cuando la bolsa baja. A veces pasa y a veces no.',
    'De 1980 a 2001, el oro perdió el 83 % de su valor real: quien compró en 1980 tardó más de veinte años en notar que tenía menos poder de compra.'],
  ['De dónde sale el precio', 'Cada día se juntan los inversores de esta bolsa y «el resto del mundo» (joyeros, industria, bancos centrales, inversores de otros países), que tiene casi todo el metal y quiere tener menos cuanto más caro está.',
    'Si los de aquí compran 100 000 € de oro, el precio sube hasta que fuera acepta venderles esas onzas. Ninguna regla escribe el precio.'],
  ['La plata se parece al oro, pero se mueve más', 'La mayor parte de la plata (más de la mitad) se la lleva la industria, así que depende más de cómo vaya la economía.',
    'Relación oro/plata: cuántas onzas de plata valen lo mismo que una de oro. En la historia real, entre 17 y 126, con una mediana de 63.'],
];

export function queSon() {
  return h('div', { class: 'vo-piezas' }, PIEZAS.map(([titulo, frase, ejemplo]) => h('div', { class: 'vo-pieza' },
    h('h3', {}, titulo), h('p', {}, frase), h('p', { class: 'vo-ejemplo' }, h('strong', {}, 'Ejemplo: '), ejemplo))));
}

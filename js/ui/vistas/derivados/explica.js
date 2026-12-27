// Qué son los derivados, para quien no lo sabe: una frase y un ejemplo en euros por cada cosa.
import { h } from '../../controles.js';

const PIEZAS = [
  ['Opción de venta: un seguro contra las caídas', 'Pagas hoy un poco por el derecho a vender más adelante a un precio ya pactado.',
    'El fondo vale 100 €. Por 2 € compras el derecho a venderlo a 95 € dentro de un mes. Si cae a 80 €, cobras 15 €: has ganado 13 €. Si no baja de 95 €, pierdes los 2 €: has pagado un seguro que no hizo falta.'],
  ['Opción de compra: una apuesta a que sube', 'Pagas hoy un poco por el derecho a comprar más adelante a un precio ya pactado.',
    'El fondo vale 100 €. Por 2 € compras el derecho a comprarlo a 105 € dentro de un mes. Si sube a 120 €, cobras 15 €: has ganado 13 €. Si no pasa de 105 €, pierdes los 2 €.'],
  ['Vender una opción: hacer de aseguradora', 'Quien la vende cobra ese poco por adelantado y paga él si ocurre.',
    'Vendes aquella opción de venta y cobras 2 €. Si el fondo no baja de 95 €, te quedas los 2 €. Si cae a 80 €, pagas 15 €: has perdido 13 €.'],
  ['Futuro: comprar o vender ya, pagar después', 'Pactas hoy el precio; cada noche se ajusta la diferencia en dinero. No se paga nada al entrar, pero hay que dejar una garantía.',
    'Compras un futuro a 100 € dejando 12 € de garantía. Si el fondo acaba en 110 €, ganas 10 €; si acaba en 90 €, pierdes 10 €. Vendiendo el futuro pasa al revés: se gana cuando baja.'],
];

export function queSon() {
  return h('div', { class: 'vd-piezas' }, PIEZAS.map(([titulo, frase, ejemplo]) => h('div', { class: 'vd-pieza' },
    h('h3', {}, titulo), h('p', {}, frase), h('p', { class: 'vd-ejemplo' }, h('strong', {}, 'Ejemplo: '), ejemplo))));
}

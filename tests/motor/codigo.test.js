// Reglas del código de js/motor/: sin DOM, sin funciones que dependan del navegador, módulos independientes y ficheros cortos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { viejos } from '../../laboratorio/indices.mjs';

const MOTOR = join(dirname(fileURLToPath(import.meta.url)), '../../js/motor');
const ficheros = readdirSync(MOTOR, { recursive: true }).map(String).filter((f) => f.endsWith('.js')).sort();
const leer = (f) => readFileSync(join(MOTOR, f), 'utf8');
/** Quita comentarios y textos entre comillas (de las plantillas deja lo que va dentro de ${…}). */
const soloCodigo = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''")
  .replace(/`(?:[^`\\]|\\.)*`/g, (t) => (t.match(/\$\{[^}]*\}/g) || []).join(' ')).replace(/\/\/.*$/gm, ' ');

const MATH = new Set(['abs', 'floor', 'ceil', 'round', 'trunc', 'min', 'max', 'sqrt', 'sign', 'imul', 'fround', 'clz32', 'PI']);
const PROHIBIDO = /\b(Date|performance|Intl|window|document|localStorage|navigator|process|toLocaleString|localeCompare)\b|\*\*/;

test('nada de Math.random, exp, log, pow, sin… ni Date, DOM o **', () => {
  for (const f of ficheros) {
    const c = soloCodigo(leer(f));
    for (const [, fn] of c.matchAll(/\bMath\.(\w+)/g)) assert.ok(MATH.has(fn), `${f}: Math.${fn} (usa mates.js o azar.js)`);
    const mal = c.match(PROHIBIDO);
    assert.ok(!mal, `${f}: ${mal && mal[0]}`);
  }
});

test('ningún fichero del motor pasa de 400 líneas', () => {
  for (const f of ficheros) if (!f.includes('INDICE')) assert.ok(leer(f).split('\n').length <= 401, `${f}: ${leer(f).split('\n').length} líneas`);
});

test('los módulos hermanos no se importan entre sí', () => {
  const BASE = new Set(['contratos.js', 'mates.js', 'azar.js', 'libro.js', 'mundo.js']);
  for (const f of ficheros) {
    const [carpeta] = f.split('/');
    if (!['economia', 'banca', 'mercado', 'moda', 'evolucion', 'derivados', 'estrategias'].includes(carpeta)) continue;
    for (const [, r] of leer(f).matchAll(/\bfrom '([^']+)'/g)) {
      if (r.startsWith('./')) continue;
      const b = r.replace('../', '');
      const vale = carpeta === 'estrategias' ? ['contratos.js', 'mates.js'].includes(b)
        : BASE.has(b) || (['mercado', 'evolucion', 'derivados'].includes(carpeta) && b === 'contexto.js');
      assert.ok(vale, `${f} importa ${r}`);
    }
  }
});

test('las estrategias no guardan estado en el módulo', () => {
  for (const f of ficheros) if (f.startsWith('estrategias/')) assert.ok(!/^(let|var)\b/m.test(soloCodigo(leer(f))), `${f}: hay un let o var suelto`);
});

test('los índices generados están al día (npm run indices)', () => assert.deepEqual(viejos(), []));

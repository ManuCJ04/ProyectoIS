// Ejecuta: node tests/run.js  — carga la lógica de la app en un contexto vm (como el navegador) y lanza los tests.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const APP_FILES = ['js/store.js', 'js/model.js', 'js/gestores.js'].filter(f => fs.existsSync(path.join(ROOT, f)));

function fakeStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    clear: () => m.clear()
  };
}

function nuevoContexto() {
  const ctx = { console, localStorage: fakeStorage(), Date, Math, JSON };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of APP_FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  return ctx;
}

const tests = [];
global.test = (name, fn) => tests.push({ name, fn });
global.assert = assert;
global.nuevoContexto = nuevoContexto;
// Contexto nuevo con datos semilla cargados
global.app = () => { const c = nuevoContexto(); c.App.store.load(); return c.App; };

const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort();
for (const f of files) require(path.join(__dirname, f));

let ok = 0, ko = 0;
for (const t of tests) {
  try { t.fn(); ok++; console.log('  ✓ ' + t.name); }
  catch (e) { ko++; console.log('  ✗ ' + t.name + '\n      ' + (e && e.message)); }
}
console.log(`\n${ok} passed, ${ko} failed`);
process.exit(ko ? 1 : 0);

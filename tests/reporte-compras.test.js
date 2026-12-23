'use strict'
const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularImportesReporte } = require('../lib/reporte-compras');
const base = { tasaIva: 0.16, conciliacionValida: true };
test('B195837: reproduce fórmulas de las columnas G y H', () => {
  const r = calcularImportesReporte({ ...base, total: 216694.91998, iva: 29078.30 });
  assert.equal(r.subtotal, 181739.375);
  assert.ok(Math.abs(r.ieps - 5877.24498) < 1e-7);
});
test('B195839: no redondea el subtotal antes del IEPS', () => {
  const r = calcularImportesReporte({ ...base, total: 217240.03773, iva: 29151.45 });
  assert.equal(r.subtotal, 182196.5625);
  assert.ok(Math.abs(r.ieps - 5892.02523) < 1e-7);
});
test('rechaza datos sin conciliación fiscal, IVA distinto o importes inválidos', () => {
  for (const args of [
    { total: 100, iva: 16, tasaIva: 0.08, conciliacionValida: true },
    { total: 100, iva: 16, tasaIva: 0.16 },
    { ...base, total: 100, iva: 100 },
    { ...base, total: 100, iva: null }
  ]) assert.throws(() => calcularImportesReporte(args));
});

const test=require('node:test')
const assert=require('node:assert/strict')
const {sameMovement,validateSelection}=require('../facturas-pipas')
const item={id_inventario:1,etiqueta:'F1',importe:218831.78,litros:10000,fecha_emision:'2026-12-02'}
test('cada etiqueta representa un movimiento distinto incluso con importe igual',()=>{const other={...item,etiqueta:'F2'};assert.equal(validateSelection([item,other]).length,2);assert.equal(sameMovement(item,other),false)})
test('rechaza repetidos y datos inválidos',()=>{assert.throws(()=>validateSelection([item,item]));assert.throws(()=>validateSelection([{...item,importe:0}]));assert.throws(()=>validateSelection([{...item,importe:'1'}]))})
test('detecta modificación de importe, litros o fecha',()=>{assert.equal(sameMovement(item,{...item}),true);assert.equal(sameMovement(item,{...item,importe:1}),false);assert.equal(sameMovement(item,{...item,litros:1}),false);assert.equal(sameMovement(item,{...item,fecha_emision:'2026-12-03'}),false)})

test('rechaza movimientos sin litros facturados identificados',()=>{assert.throws(()=>validateSelection([{...item,litros:0}]))})

test('fecha de inicio fija y validación de configuración',()=>{const {fechaInicio}=require('../facturas-pipas');assert.equal(fechaInicio('2026-12-14'),'2026-12-14');assert.throws(()=>fechaInicio('2026-02-30'));assert.throws(()=>fechaInicio('ayer'))})

test('consulta histórica de una fecha o rango anterior al inicio sin mover el corte',()=>{const {rangoConsulta}=require('../facturas-pipas');const inicio='2026-12-14';assert.deepEqual(rangoConsulta({},inicio),{desde:inicio,hasta:null});assert.deepEqual(rangoConsulta({vista:'historial',desde:'2026-11-01'},inicio),{desde:'2026-11-01',hasta:'2026-11-15'});assert.deepEqual(rangoConsulta({vista:'historial',desde:'2026-11-01',hasta:'2026-11-30'},inicio),{desde:'2026-11-01',hasta:'2026-11-30'});assert.throws(()=>rangoConsulta({vista:'historial',desde:'2026-11-30',hasta:'2026-11-01'},inicio))})
test('limites de credito por estación',()=>{const {CREDITOS}=require('../facturas-pipas');assert.deepEqual(Object.values(CREDITOS),[3000000,3000000,2500000,3500000,3000000,6000000,8000000])})

test('periodo de quince días, cambio de mes y consulta de un solo día',()=>{const {rangoConsulta}=require('../facturas-pipas');const i='2026-12-14';assert.deepEqual(rangoConsulta({vista:'historial',desde:'2026-12-01'},i),{desde:'2026-12-01',hasta:'2026-12-15'});assert.deepEqual(rangoConsulta({vista:'historial',desde:'2026-12-28'},i),{desde:'2026-12-28',hasta:'2027-01-11'});assert.deepEqual(rangoConsulta({vista:'historial',desde:'2026-12-01',hasta:'2026-12-01'},i),{desde:'2026-12-01',hasta:'2026-12-01'})})

 test('notas acumuladas reducen el importe sin modificar el original',()=>{const {neto}=require('../facturas-pipas');assert.equal(neto(1000,[{importe:100},{importe:25.5},{importe:5}]),869.5);assert.equal(neto(1000,[]),1000)})

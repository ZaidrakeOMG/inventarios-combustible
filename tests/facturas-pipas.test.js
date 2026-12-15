const test=require('node:test')
const assert=require('node:assert/strict')
const {sameMovement,validateSelection}=require('../facturas-pipas')
const item={id_inventario:1,etiqueta:'F1',importe:218831.78,litros:10000,fecha_emision:'2026-12-02'}
test('cada etiqueta representa un movimiento distinto incluso con importe igual',()=>{const other={...item,etiqueta:'F2'};assert.equal(validateSelection([item,other]).length,2);assert.equal(sameMovement(item,other),false)})
test('rechaza repetidos y datos inválidos',()=>{assert.throws(()=>validateSelection([item,item]));assert.throws(()=>validateSelection([{...item,importe:0}]));assert.throws(()=>validateSelection([{...item,importe:'1'}]))})
test('detecta modificación de importe, litros o fecha',()=>{assert.equal(sameMovement(item,{...item}),true);assert.equal(sameMovement(item,{...item,importe:1}),false);assert.equal(sameMovement(item,{...item,litros:1}),false);assert.equal(sameMovement(item,{...item,fecha_emision:'2026-12-03'}),false)})

test('rechaza movimientos sin litros facturados identificados',()=>{assert.throws(()=>validateSelection([{...item,litros:0}]))})

test('fecha de inicio fija y validación de configuración',()=>{const {fechaInicio}=require('../facturas-pipas');assert.equal(fechaInicio('2026-12-14'),'2026-12-14');assert.throws(()=>fechaInicio('2026-02-30'));assert.throws(()=>fechaInicio('ayer'))})

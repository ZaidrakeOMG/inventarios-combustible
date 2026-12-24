const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizarMovimientos}=require('../lib/movimientos-xml');
test('un XML puede relacionarse a varios movimientos sin repetir etiquetas',()=>assert.deepEqual(normalizarMovimientos({movimientos:['F2','f1','F2','F10']}),['F1','F2','F10']));
test('compatibilidad con solicitudes anteriores',()=>assert.deepEqual(normalizarMovimientos({movimiento:'F1'}),['F1']));
test('rechaza asociaciones vacías, inválidas o texto inyectado',()=>{for(const v of [[],['F0'],['F1; DELETE'],[''],null,'F1',[1]])assert.throws(()=>normalizarMovimientos({movimientos:v}));});

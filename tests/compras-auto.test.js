'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const registrar=require('../lib/compras-api');
function harness(fail=false){
 const routes={},events=[], queries=[];
 class Transaction{constructor(pool){this.pool=pool}async begin(){events.push('begin')}async commit(){events.push('commit')}async rollback(){events.push('rollback')}}
 class Request{constructor(parent){this.parent=parent;this.params={}} input(k,t,v){this.params[k]=v;return this} async query(q){queries.push({q,params:this.params});if(q.includes('OBJECT_ID'))return {recordset:[{listo:1}]};if(fail)throw Error('error de SQL');return {recordset:[{ok:1}]}}}
 const sql={Transaction,Request,Int:'int',Date:'date',NVarChar:()=>{}};
 registrar({app:{post:(p,h)=>routes['POST '+p]=h,get:(p,h)=>routes['GET '+p]=h},sql,getPool:async()=>({})});
 return {routes,events,queries};
}
async function call(h,body){let status=200,result;const res={status(x){status=x;return this},json(x){result=x;return this}};await h({body},res);return {status,result}}
test('quitar valida el contexto de la factura y confirma la transacción',async()=>{
 const h=harness(),r=await call(h.routes['POST /api/facturas/quitar-movimiento'],{id_factura:7,fecha:'2026-11-04',estacion:1,producto:2,movimiento:'F1'});
 assert.equal(r.status,200);assert.deepEqual(h.events,['begin','commit']);const query=h.queries.at(-1);
 assert.deepEqual(query.params,{factura:7,estacion:1,producto:2,fecha:'2026-11-04',movimiento:'F1'});
 assert.match(query.q,/WHERE f.id_factura=@factura AND f.id_estacion=@estacion AND f.id_producto=@producto AND f.fecha_inventario=@fecha AND m.movimiento=@movimiento/);
});
test('un error al quitar revierte la transacción',async()=>{const h=harness(true),r=await call(h.routes['POST /api/facturas/quitar-movimiento'],{id_factura:7,fecha:'2026-11-04',estacion:1,producto:2,movimiento:'F1'});assert.equal(r.status,400);assert.deepEqual(h.events,['begin','rollback']);});
test('rechaza movimientos inválidos antes de abrir una transacción',async()=>{const h=harness(),r=await call(h.routes['POST /api/facturas/quitar-movimiento'],{id_factura:7,fecha:'2026-11-04',estacion:1,producto:2,movimiento:'F1; DELETE'});assert.equal(r.status,400);assert.deepEqual(h.events,[])});

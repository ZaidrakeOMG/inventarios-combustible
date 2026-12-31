const test=require('node:test')
const assert=require('node:assert/strict')
const {register}=require('../facturas-pipas')
const movement={id_inventario:1,etiqueta:'F1',importe:1000,importe_neto:1000,litros:50,fecha_emision:'2026-12-20',id_estacion:1,nombre_estacion:'ARY I',id_producto:1,nombre_producto:'MAGNA'}
const second={...movement,id_inventario:2,etiqueta:'F2'}
const pagoFecha='2026-12-29 09:00:00'
function harness({schema=true,prior=[]}={}){
 const paid=new Map(prior.map(x=>[x.id_inventario,{...x,fecha_pago:pagoFecha}])),tracking=new Map(),routes={},queries=[]
 let commits=0,rollbacks=0
 class Transaction{
  async begin(){this.paid=new Map(paid);this.tracking=new Map(tracking)}
  async commit(){commits++;paid.clear();tracking.clear();for(const x of this.paid)paid.set(...x);for(const x of this.tracking)tracking.set(...x)}
  async rollback(){rollbacks++}
 }
 class Request{
  constructor(executor){this.executor=executor;this.params={}}
  input(name,_type,value){this.params[name]=value;return this}
  async query(q){
   queries.push(q);const p=this.params,id=p.id,t=this.executor instanceof Transaction?this.executor:{paid,tracking};const out=recordset=>({recordset})
   if(q.includes('OBJECT_ID'))return out([{disponible:!q.includes('FacturasPipasNotas')&&(!q.includes('FacturasPipasComplementos')||schema)?1:0}])
   if(q.startsWith('SELECT id_inventario FROM dbo.Inventarios'))return out([{id_inventario:id}])
   if(q.startsWith('SELECT id_inventario,etiqueta,importe,litros'))return out(t.paid.has(id)?[t.paid.get(id)]:[])
   if(q.startsWith('SELECT i.id_inventario'))return out([id===1?movement:second])
   if(q.startsWith('INSERT INTO dbo.FacturasPipasPagadas')){t.paid.set(id,{...(id===1?movement:second),fecha_pago:pagoFecha});return out([])}
   if(q.startsWith('INSERT INTO dbo.FacturasPipasComplementos')){t.tracking.set(id,null);return out([])}
   if(q.startsWith('SELECT fecha_complemento'))return out(t.tracking.has(id)?[{fecha_complemento:t.tracking.get(id)}]:[])
   if(q.startsWith('UPDATE dbo.FacturasPipasComplementos')){t.tracking.set(id,'2026-12-29 10:00:00');return out([])}
   if(q.startsWith('DELETE FROM dbo.FacturasPipasComplementos')){const deleted=t.tracking.has(id)&&t.tracking.get(id)===null&&t.tracking.delete(id);return {rowsAffected:[deleted?1:0]}}
   if(q.startsWith('DELETE FROM dbo.FacturasPipasPagadas')){assert.equal(t.tracking.has(id),false);return {rowsAffected:[t.paid.delete(id)?1:0]}}
   if(q.startsWith('WITH movimientos'))return out([movement,second].map(x=>t.paid.has(x.id_inventario)?({...t.paid.get(x.id_inventario),estado:'Pagada',complemento_pendiente:t.tracking.has(x.id_inventario)&&!t.tracking.get(x.id_inventario),fecha_complemento:t.tracking.get(x.id_inventario)||null}):({...x,estado:'Pendiente',fecha_pago:null,complemento_pendiente:false,fecha_complemento:null})))
   if(q.startsWith('SELECT id_estacion,nombre_estacion'))return out([])
   throw new Error('Unexpected query: '+q)
  }
 }
 const pool={request:()=>new Request(pool)},sql={Transaction,Request,NVarChar:()=>null,Decimal:()=>null},app={get:(p,h)=>routes['GET '+p]=h,post:(p,h)=>routes['POST '+p]=h}
 register(app,sql,async()=>pool)
 async function call(method,path,items){const res={code:200,status(n){this.code=n;return this},set(){return this},json(data){this.data=data;return this}};await routes[method+' /api/facturas-pipas'+path]({body:{movimientos:items},query:{}},res);return res}
 return {paid,tracking,queries,call,get commits(){return commits},get rollbacks(){return rollbacks}}
}
test('pago individual o múltiple crea seguimiento de complemento; completar registra fecha sin tocar pago',async()=>{
 const h=harness();assert.equal((await h.call('POST','/pagadas',[movement,second])).code,200);assert.equal(h.paid.size,2);assert.equal(h.tracking.get(1),null);assert.equal(h.tracking.get(2),null)
 const list=await h.call('GET','');assert.equal(list.data.complementos_habilitados,true);assert.equal(list.data.rows[0].complemento_pendiente,true)
 assert.equal((await h.call('POST','/complementos',[movement])).code,200);assert.ok(h.tracking.get(1));assert.equal(h.tracking.get(2),null);assert.equal(h.paid.size,2)
 const completed=await h.call('GET','');assert.equal(completed.data.rows[0].complemento_pendiente,false);assert.ok(completed.data.rows[0].fecha_complemento)
 const count=h.queries.filter(q=>q.startsWith('UPDATE dbo.FacturasPipasComplementos')).length
 assert.equal((await h.call('POST','/complementos',[movement])).code,200);assert.equal(h.queries.filter(q=>q.startsWith('UPDATE dbo.FacturasPipasComplementos')).length,count)
})
test('no acepta complementos de facturas sin pago y no presupone seguimiento de pagos anteriores',async()=>{
 const h=harness({prior:[second]});assert.equal((await h.call('POST','/complementos',[movement])).code,409);assert.equal((await h.call('POST','/complementos',[second])).code,409);assert.equal(h.tracking.size,0)
 assert.equal((await h.call('POST','/pagadas',[movement])).code,200);assert.equal((await h.call('POST','/complementos',[movement,second])).code,409);assert.equal(h.tracking.get(1),null);assert.equal(h.rollbacks,3)
})
test('sin migración informa el requisito y no registra pagos ni complementos',async()=>{
 const h=harness({schema:false});const list=await h.call('GET','');assert.equal(list.code,200);assert.equal(list.data.complementos_habilitados,false);assert.equal((await h.call('POST','/pagadas',[movement])).code,503);assert.equal((await h.call('POST','/complementos',[movement])).code,503);assert.equal(h.paid.size,0)
})

test('quitar marca de pago vuelve la factura a pendiente y permite volver a marcarla',async()=>{
 const h=harness();assert.equal((await h.call('POST','/pagadas',[movement])).code,200)
 const marked=(await h.call('GET','')).data.rows[0];assert.equal(marked.estado,'Pagada')
 assert.equal((await h.call('POST','/desmarcar-pagadas',[marked])).code,200)
 assert.equal(h.paid.has(1),false);assert.equal(h.tracking.has(1),false)
 const list=(await h.call('GET','')).data.rows
 assert.equal(list[0].estado,'Pendiente');assert.equal(list[0].importe,movement.importe);assert.equal(list[0].fecha_pago,null)
 assert.equal(list.filter(x=>x.estado==='Pendiente').reduce((n,x)=>n+x.importe,0),2000)
 assert.equal((await h.call('POST','/pagadas',[movement])).code,200)
 assert.equal(h.paid.has(1),true);assert.equal(h.tracking.get(1),null)
})
test('desmarcar protege complementos registrados, pagos antiguos y solicitudes desactualizadas',async()=>{
 const h=harness({prior:[second]});await h.call('POST','/pagadas',[movement])
 const marked={...movement,fecha_pago:pagoFecha},old={...second,fecha_pago:pagoFecha}
 assert.equal((await h.call('POST','/desmarcar-pagadas',[{...marked,fecha_pago:'2026-12-28 09:00:00'}])).code,409)
 assert.equal((await h.call('POST','/desmarcar-pagadas',[marked,old])).code,409)
 assert.equal(h.paid.has(1),true);assert.equal(h.tracking.has(1),true)
 assert.equal((await h.call('POST','/complementos',[movement])).code,200)
 assert.equal((await h.call('POST','/desmarcar-pagadas',[marked])).code,409)
 assert.equal(h.paid.size,2);assert.ok(h.tracking.get(1))
})

test('plazo de ARY III es de 21 días y el resto de 15, para pendientes y pagadas',async()=>{
 const h=harness();const list=await h.call('GET','');assert.equal(list.code,200)
 const consulta=h.queries.find(q=>q.startsWith('WITH movimientos'))
 assert.ok(consulta)
 assert.match(consulta,/DATEADD\(day,CASE WHEN i\.id_estacion=3 THEN 21 ELSE 15 END,CONVERT\(date,i\.fecha\)\)/)
 assert.match(consulta,/DATEADD\(day,CASE WHEN f\.id_estacion=3 THEN 21 ELSE 15 END,f\.fecha_emision\)/)
})

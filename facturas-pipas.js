'use strict'
const SOURCE = [
  "SELECT i.id_inventario,d.id_detalle_precio,d.etiqueta,i.id_estacion,e.nombre_estacion,i.id_producto,p.nombre_producto,",
  "CONVERT(varchar(10),i.fecha,23) fecha_emision, CONVERT(varchar(10),DATEADD(day,CASE WHEN i.id_estacion=3 THEN 21 ELSE 15 END,CONVERT(date,i.fecha)),23) fecha_vencimiento,",
  "CAST(d.importe AS decimal(18,4)) importe, CAST(CASE WHEN s.n=1 AND s.litros>0 THEN s.litros ELSE 0 END AS decimal(18,3)) litros,",
  "CAST(d.importe / NULLIF(CASE WHEN s.n=1 AND s.litros>0 THEN s.litros ELSE 0 END,0) AS decimal(18,8)) precio_por_litro,",
  "CASE WHEN dc.n>1 OR s.n<>1 OR ISNULL(s.litros,0)<=0 THEN 1 ELSE 0 END ambiguo",
  "FROM dbo.DetallePrecioInventario d JOIN dbo.Inventarios i ON i.id_inventario=d.id_inventario",
  "JOIN dbo.Estaciones e ON e.id_estacion=i.id_estacion JOIN dbo.Productos p ON p.id_producto=i.id_producto",
  "OUTER APPLY (SELECT COUNT(*) n FROM dbo.DetallePrecioInventario x WHERE x.id_inventario=d.id_inventario AND x.etiqueta=d.etiqueta) dc",
  "OUTER APPLY (SELECT MAX(x.litros) litros,COUNT(*) n FROM dbo.DetalleSubLitrosCompraInventario x WHERE x.id_inventario=d.id_inventario AND x.etiqueta=d.etiqueta) s",
  "WHERE d.importe>0"
].join(' ')
// Fecha de arranque fija: las facturas pendientes no caducan al cambiar de día.
function fechaInicio(value=process.env.FACTURAS_PIPAS_FECHA_INICIO || '2026-12-14'){
  const fecha=String(value).trim()
  const d=new Date(fecha+'T00:00:00Z')
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==fecha)throw new Error('FACTURAS_PIPAS_FECHA_INICIO debe ser una fecha válida AAAA-MM-DD')
  return fecha
}
const CREDITOS=Object.freeze({1:3000000,2:3000000,3:2500000,4:3500000,5:3000000,6:6000000,7:8000000})
function rangoConsulta(query,inicio){
  if(query.vista!=='historial')return {desde:inicio,hasta:null}
  const parse=v=>{if(v===undefined||v==='')return null;if(typeof v!=='string')throw fail('Fecha inválida.',400);try{return fechaInicio(v)}catch(_){throw fail('Fecha inválida.',400)}}
  const d=parse(query.desde),h=parse(query.hasta)
  if(d&&h&&d>h)throw fail('La fecha inicial no puede ser posterior a la final.',400)
  if(d&&!h){const fin=new Date(d+'T00:00:00Z');fin.setUTCDate(fin.getUTCDate()+14);const hasta=fin.toISOString().slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(hasta))throw fail('Fecha fuera de rango.',400);return {desde:d,hasta}}
  return {desde:d||h||inicio,hasta:h||null}
}
function fail(message,status=409){const e=new Error(message);e.status=status;return e}
async function hasSchema(request){
  const r=await request.query("SELECT CASE WHEN OBJECT_ID(N'dbo.FacturasPipasPagadas',N'U') IS NULL THEN 0 ELSE 1 END disponible")
  return Boolean(r.recordset[0].disponible)
}
function sameMovement(a,b){
  return Number(a.id_inventario)===Number(b.id_inventario)&&a.etiqueta===b.etiqueta&&
    Number(a.importe)===Number(b.importe)&&Number(a.litros)===Number(b.litros)&&a.fecha_emision===b.fecha_emision
}
const PAID='SELECT id_inventario,etiqueta,importe,litros,CONVERT(varchar(10),fecha_emision,23) fecha_emision,CONVERT(varchar(19),fecha_pago,120) fecha_pago FROM dbo.FacturasPipasPagadas WHERE id_inventario=@id'
async function assertPaidUnchanged(sql,tx,id){
  const r=await new sql.Request(tx).input('id',sql.Int,id).query(PAID)
  if(!r.recordset.length)return
  const current=await new sql.Request(tx).input('id',sql.Int,id).query(SOURCE+' AND i.id_inventario=@id')
  for(const paid of r.recordset){
    if(current.recordset.filter(x=>sameMovement(x,paid)&&!x.ambiguo).length!==1)
      throw fail('No se puede modificar o eliminar una factura de pipa ya pagada: '+paid.etiqueta+'. Consulte Bitácora.')
  }
}
function validateSelection(items){
  if(!Array.isArray(items)||!items.length||items.length>200)throw fail('Seleccione entre 1 y 200 facturas.',400)
  const seen=new Set()
  for(const x of items){
    if(!x||!Number.isInteger(x.id_inventario)||x.id_inventario<1||x.id_inventario>2147483647||
       typeof x.etiqueta!=='string'||!x.etiqueta.trim()||x.etiqueta.length>20||
       typeof x.importe!=='number'||!Number.isFinite(x.importe)||x.importe<=0||
       typeof x.litros!=='number'||!Number.isFinite(x.litros)||x.litros<=0||
       typeof x.fecha_emision!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.fecha_emision))throw fail('Movimiento inválido.',400)
    const key=x.id_inventario+':'+x.etiqueta.toUpperCase()
    if(seen.has(key))throw fail('Movimiento repetido.',400)
    seen.add(key)
  }
  return [...items].sort((a,b)=>a.id_inventario-b.id_inventario||a.etiqueta.localeCompare(b.etiqueta))
}
async function complementosDisponibles(request){
  const r=await request.query("SELECT CASE WHEN OBJECT_ID(N'dbo.FacturasPipasComplementos',N'U') IS NULL THEN 0 ELSE 1 END disponible")
  return Boolean(r.recordset[0].disponible)
}
async function notasDisponibles(request){
  const r=await request.query("SELECT CASE WHEN OBJECT_ID(N'dbo.FacturasPipasNotas',N'U') IS NULL THEN 0 ELSE 1 END disponible")
  return Boolean(r.recordset[0].disponible)
}
async function notasMovimiento(sql,executor,id,et){
  return (await new sql.Request(executor).input('id',sql.Int,id).input('et',sql.NVarChar(20),et).query('SELECT id_nota,concepto,importe,CONVERT(varchar(19),creado_en,120) creado_en FROM dbo.FacturasPipasNotas WHERE id_inventario=@id AND etiqueta=@et ORDER BY id_nota')).recordset
}
function neto(importe,notas){
  return (Math.round(Number(importe)*10000)-notas.reduce((s,n)=>s+Math.round(Number(n.importe)*10000),0))/10000
}
function register(app,sql,getPool){
  const errorResponse=(res,e)=>{console.error('FACTURAS PIPAS:',e.message);res.status(e.status||500).json({ok:false,message:e.status?e.message:'No fue posible consultar o guardar las facturas.'})}
  app.get('/api/facturas-pipas',async(req,res)=>{
    try{
      const pool=await getPool(req)
      if(!await hasSchema(pool.request()))throw fail('Instale la migración SQL de Facturas Pipas en esta base.',503)
      const inicio=fechaInicio()
      const rango=rangoConsulta(req.query||{},inicio)
      const complementos=await complementosDisponibles(pool.request())
      const camposSinComplemento="CAST(NULL AS varchar(19)) fecha_complemento,CAST(0 AS bit) complemento_pendiente"
      const camposPagados=complementos?"CONVERT(varchar(19),c.fecha_complemento,120),CAST(CASE WHEN c.id_inventario IS NOT NULL AND c.fecha_complemento IS NULL THEN 1 ELSE 0 END AS bit)":camposSinComplemento
      const joinComplementos=complementos?' LEFT JOIN dbo.FacturasPipasComplementos c ON c.id_inventario=f.id_inventario AND c.etiqueta=f.etiqueta':''
      const query='WITH movimientos AS ('+SOURCE+' AND i.fecha>=@desde AND (@hasta IS NULL OR i.fecha<=@hasta)) '+
        "SELECT m.*,CAST(NULL AS varchar(19)) fecha_pago,CASE WHEN m.fecha_emision<CONVERT(varchar(10),@inicio,23) THEN 'Sin seguimiento' ELSE 'Pendiente' END estado,"+camposSinComplemento+" FROM movimientos m WHERE NOT EXISTS "+
        "(SELECT 1 FROM dbo.FacturasPipasPagadas f WHERE f.id_inventario=m.id_inventario AND f.etiqueta=m.etiqueta) UNION ALL "+
        "SELECT f.id_inventario,NULL,f.etiqueta,f.id_estacion,f.nombre_estacion,f.id_producto,f.nombre_producto,CONVERT(varchar(10),f.fecha_emision,23),"+
        "CONVERT(varchar(10),DATEADD(day,CASE WHEN f.id_estacion=3 THEN 21 ELSE 15 END,f.fecha_emision),23),f.importe,f.litros,CAST(f.importe/NULLIF(f.litros,0) AS decimal(18,8)),0,CONVERT(varchar(19),f.fecha_pago,120),'Pagada',"+camposPagados+" "+
        "FROM dbo.FacturasPipasPagadas f"+joinComplementos+" WHERE f.fecha_emision>=@desde AND (@hasta IS NULL OR f.fecha_emision<=@hasta) ORDER BY fecha_vencimiento,id_estacion,id_producto,etiqueta"
      const result=await pool.request().input('inicio',sql.Date,inicio).input('desde',sql.Date,rango.desde).input('hasta',sql.Date,rango.hasta).query(query)
      const habilitado=await notasDisponibles(pool.request())
      if(habilitado){
        const n=await pool.request().input('desde',sql.Date,rango.desde).input('hasta',sql.Date,rango.hasta).query("SELECT n.id_inventario,n.etiqueta,n.id_nota,n.concepto,n.importe,CONVERT(varchar(19),n.creado_en,120) creado_en FROM dbo.FacturasPipasNotas n WHERE EXISTS (SELECT 1 FROM dbo.Inventarios i WHERE i.id_inventario=n.id_inventario AND i.fecha>=@desde AND (@hasta IS NULL OR i.fecha<=@hasta)) OR EXISTS (SELECT 1 FROM dbo.FacturasPipasPagadas f WHERE f.id_inventario=n.id_inventario AND f.etiqueta=n.etiqueta AND f.fecha_emision>=@desde AND (@hasta IS NULL OR f.fecha_emision<=@hasta)) ORDER BY n.id_nota")
        const map=new Map()
        for(const x of n.recordset){const k=x.id_inventario+':'+x.etiqueta.toUpperCase();if(!map.has(k))map.set(k,[]);map.get(k).push(x)}
        for(const row of result.recordset){row.notas=map.get(row.id_inventario+':'+row.etiqueta.toUpperCase())||[];row.importe_neto=neto(row.importe,row.notas)}
      }
      const catalogo=await pool.request().query('SELECT id_estacion,nombre_estacion FROM dbo.Estaciones ORDER BY id_estacion')
      const estaciones=catalogo.recordset.map(e=>({...e,credito:CREDITOS[e.id_estacion]??null}))
      res.set('Cache-Control','no-store').json({ok:true,fecha_inicio:inicio,rango,rows:result.recordset,estaciones,notas_habilitadas:habilitado,complementos_habilitados:complementos})
    }catch(e){errorResponse(res,e)}
  })
  app.post('/api/facturas-pipas/notas',async(req,res)=>{
    let tx
    try{
      const item=validateSelection([req.body?.movimiento])[0], notas=req.body?.notas
      if(!Array.isArray(notas)||!notas.length||notas.length>100||notas.some(n=>!n||typeof n.importe!=='number'||!Number.isFinite(n.importe)||n.importe<=0||n.importe>1e10||Math.abs(n.importe*100-Math.round(n.importe*100))>0.001))throw fail('Capture el importe positivo de cada nota.',400)
      const pool=await getPool(req)
      if(!await hasSchema(pool.request())||!await notasDisponibles(pool.request()))throw fail('Ejecute la migración de notas de Facturas Pipas.',503)
      tx=new sql.Transaction(pool);await tx.begin()
      const parent=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).query('SELECT id_inventario FROM dbo.Inventarios WITH(UPDLOCK,HOLDLOCK) WHERE id_inventario=@id')
      if(!parent.recordset.length)throw fail('El inventario ya no existe.')
      const paid=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query(PAID+' AND etiqueta=@et')
      if(paid.recordset.length)throw fail('No se pueden agregar notas a facturas pagadas.')
      const current=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).input('inicio',sql.Date,fechaInicio()).query(SOURCE+' AND i.id_inventario=@id AND d.etiqueta=@et AND i.fecha>=@inicio')
      const row=current.recordset[0]
      if(current.recordset.length!==1||row.ambiguo||!sameMovement(row,item))throw fail('El movimiento cambió o es ambiguo. Actualice la vista.')
      const prior=await notasMovimiento(sql,tx,item.id_inventario,item.etiqueta)
      if(neto(row.importe,[...prior,...notas])<0)throw fail('Las notas superan el importe original.',400)
      for(const [i,n] of notas.entries())await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).input('concepto',sql.NVarChar(300),'Nota '+(prior.length+i+1)).input('importe',sql.Decimal(18,2),n.importe).query('INSERT INTO dbo.FacturasPipasNotas(id_inventario,etiqueta,concepto,importe) VALUES(@id,@et,@concepto,@importe)')
      await tx.commit();tx=null;res.json({ok:true})
    }catch(e){if(tx)try{await tx.rollback()}catch(_){}errorResponse(res,e)}
  })
  app.post('/api/facturas-pipas/pagadas',async(req,res)=>{
    let tx
    try{
      const items=validateSelection(req.body?.movimientos),inicio=fechaInicio(),pool=await getPool(req)
      if(items.some(x=>x.fecha_emision<inicio))throw fail('La factura es anterior al inicio del control de pagos.',400)
      if(!await hasSchema(pool.request()))throw fail('Instale la migración SQL en esta base.',503)
      if(!await complementosDisponibles(pool.request()))throw fail('Ejecute database_facturas_pipas_complementos.sql antes de registrar pagos.',503)
      const notasHabilitadas=await notasDisponibles(pool.request())
      tx=new sql.Transaction(pool);await tx.begin()
      for(const item of items){
        const parent=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).query(
          'SELECT id_inventario FROM dbo.Inventarios WITH (UPDLOCK,HOLDLOCK) WHERE id_inventario=@id')
        if(!parent.recordset.length)throw fail('El inventario ya no existe. Actualice la vista.')
        const prior=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query(PAID+' AND etiqueta=@et')
        if(prior.recordset.length){
          if(!sameMovement(prior.recordset[0],item))throw fail('Factura pagada con otros datos. Consulte Bitácora.')
          continue
        }
        const result=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).input('inicio',sql.Date,inicio).query(SOURCE+' AND i.id_inventario=@id AND d.etiqueta=@et AND i.fecha>=@inicio')
        const row=result.recordset[0]
        if(result.recordset.length!==1||row.ambiguo||!sameMovement(row,item))throw fail('El movimiento cambió, tiene etiquetas repetidas o no tiene litros facturados identificados. Revise Inventarios antes de pagar.')
        if(notasHabilitadas){
          const notas=await notasMovimiento(sql,tx,item.id_inventario,item.etiqueta), importeNeto=neto(row.importe,notas)
          if(importeNeto<0||Math.round(Number(item.importe_neto??item.importe)*10000)!==Math.round(importeNeto*10000))throw fail('El importe neto cambió. Actualice antes de pagar.')
        }
        await new sql.Request(tx).input('id',sql.Int,row.id_inventario).input('et',sql.NVarChar(20),row.etiqueta)
          .input('est',sql.Int,row.id_estacion).input('nomest',sql.NVarChar(200),row.nombre_estacion)
          .input('prod',sql.Int,row.id_producto).input('nomprod',sql.NVarChar(200),row.nombre_producto)
          .input('emision',sql.Date,row.fecha_emision).input('importe',sql.Decimal(18,4),row.importe).input('litros',sql.Decimal(18,3),row.litros)
          .query('INSERT INTO dbo.FacturasPipasPagadas (id_inventario,etiqueta,id_estacion,nombre_estacion,id_producto,nombre_producto,fecha_emision,importe,litros) VALUES (@id,@et,@est,@nomest,@prod,@nomprod,@emision,@importe,@litros)')
        await new sql.Request(tx).input('id',sql.Int,row.id_inventario).input('et',sql.NVarChar(20),row.etiqueta)
          .query('INSERT INTO dbo.FacturasPipasComplementos(id_inventario,etiqueta) VALUES(@id,@et)')
      }
      await tx.commit();tx=null;res.json({ok:true})
    }catch(e){if(tx)try{await tx.rollback()}catch(_){}errorResponse(res,e)}
  })
  // Deshacer una marca de pago equivocada, únicamente antes del complemento.
  // No se elimina la factura, el inventario ni sus notas.
  app.post('/api/facturas-pipas/desmarcar-pagadas',async(req,res)=>{
    let tx
    try{
      const items=validateSelection(req.body?.movimientos),pool=await getPool(req),inicio=fechaInicio()
      if(items.some(x=>x.fecha_emision<inicio||typeof x.fecha_pago!=='string'||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(x.fecha_pago)))throw fail('Datos del pago inválidos. Actualice la vista.',400)
      if(!await hasSchema(pool.request())||!await complementosDisponibles(pool.request()))throw fail('Ejecute database_facturas_pipas_complementos.sql en esta base.',503)
      tx=new sql.Transaction(pool);await tx.begin()
      for(const item of items){
        const parent=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).query('SELECT id_inventario FROM dbo.Inventarios WITH (UPDLOCK,HOLDLOCK) WHERE id_inventario=@id')
        if(!parent.recordset.length)throw fail('El inventario ya no existe. Actualice la vista.')
        const paid=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query(PAID+' AND etiqueta=@et')
        if(paid.recordset.length!==1||!sameMovement(paid.recordset[0],item)||paid.recordset[0].fecha_pago!==item.fecha_pago)throw fail('El registro de pago cambió. Actualice la vista.')
        const tracked=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query('SELECT fecha_complemento FROM dbo.FacturasPipasComplementos WITH (UPDLOCK,HOLDLOCK) WHERE id_inventario=@id AND etiqueta=@et')
        if(tracked.recordset.length!==1||tracked.recordset[0].fecha_complemento!==null)throw fail('No se puede quitar el pago: el complemento ya fue registrado o el pago es anterior al seguimiento.')
        const current=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).input('inicio',sql.Date,inicio).query(SOURCE+' AND i.id_inventario=@id AND d.etiqueta=@et AND i.fecha>=@inicio')
        if(current.recordset.length!==1||current.recordset[0].ambiguo||!sameMovement(current.recordset[0],item))throw fail('El movimiento original cambió. Revise Inventarios antes de quitar el pago.')
        const removed=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query('DELETE FROM dbo.FacturasPipasComplementos WHERE id_inventario=@id AND etiqueta=@et AND fecha_complemento IS NULL')
        if(removed.rowsAffected[0]!==1)throw fail('El complemento cambió. Actualice la vista.')
        const unmarked=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query('DELETE FROM dbo.FacturasPipasPagadas WHERE id_inventario=@id AND etiqueta=@et')
        if(unmarked.rowsAffected[0]!==1)throw fail('El registro de pago cambió. Actualice la vista.')
      }
      await tx.commit();tx=null;res.json({ok:true})
    }catch(e){if(tx)try{await tx.rollback()}catch(_){}errorResponse(res,e)}
  })
  app.post('/api/facturas-pipas/complementos',async(req,res)=>{
    let tx
    try{
      const items=validateSelection(req.body?.movimientos),pool=await getPool(req)
      if(!await hasSchema(pool.request())||!await complementosDisponibles(pool.request()))throw fail('Ejecute database_facturas_pipas_complementos.sql en esta base.',503)
      tx=new sql.Transaction(pool);await tx.begin()
      for(const item of items){
        const parent=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).query('SELECT id_inventario FROM dbo.Inventarios WITH (UPDLOCK,HOLDLOCK) WHERE id_inventario=@id')
        if(!parent.recordset.length)throw fail('El inventario ya no existe. Actualice la vista.')
        const paid=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query(PAID+' AND etiqueta=@et')
        if(paid.recordset.length!==1||!sameMovement(paid.recordset[0],item))throw fail('La factura no está pagada o cambió. Actualice la vista.')
        const tracked=await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query('SELECT fecha_complemento FROM dbo.FacturasPipasComplementos WITH (UPDLOCK,HOLDLOCK) WHERE id_inventario=@id AND etiqueta=@et')
        if(!tracked.recordset.length)throw fail('Este pago es de un registro anterior sin seguimiento de complemento.')
        if(tracked.recordset[0].fecha_complemento)continue
        await new sql.Request(tx).input('id',sql.Int,item.id_inventario).input('et',sql.NVarChar(20),item.etiqueta).query('UPDATE dbo.FacturasPipasComplementos SET fecha_complemento=SYSDATETIME() WHERE id_inventario=@id AND etiqueta=@et AND fecha_complemento IS NULL')
      }
      await tx.commit();tx=null;res.json({ok:true})
    }catch(e){if(tx)try{await tx.rollback()}catch(_){}errorResponse(res,e)}
  })
}
module.exports={register,hasSchema,assertPaidUnchanged,sameMovement,validateSelection,fechaInicio,rangoConsulta,CREDITOS,neto}

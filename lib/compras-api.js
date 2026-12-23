'use strict'
const { calcularImportesReporte } = require('./reporte-compras');

module.exports = function registrarCompras({app, sql, getPool}) {
  const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
  const id = v => Number.isSafeInteger(Number(v)) && Number(v)>0 && Number(v)<=2147483647;
  const error = (s) => { throw new Error(s); };
  const reqFor = p => new sql.Request(p);
  const endpoint = fn => async (req,res) => { try { await fn(req,res); } catch(e) { res.status(400).json({ok:false,message:e.message}); } };
  async function leer(p, item) {
    if (!id(item.id_estacion)||!id(item.id_producto)||!date(item.fecha_inventario)||!/^F[1-9]\d{0,3}$/.test(item.movimiento||'')) error('Estación, producto, fecha o movimiento inválidos');
    if(typeof item.xml!=='string'||item.xml.length>500000||/<!DOCTYPE|<!ENTITY/i.test(item.xml)) error('XML inválido o demasiado grande');
    const r = await reqFor(p).input('xml',sql.NVarChar(sql.MAX),item.xml.replace(/^\uFEFF/,'').replace(/^\s*<\?xml[^?]*\?>/i,''))
      .input('estacion',sql.Int,Number(item.id_estacion)).input('producto',sql.Int,Number(item.id_producto)).query(
      "DECLARE @d XML=TRY_CONVERT(XML,@xml); IF @d IS NULL THROW 50001,'XML no válido',1; "+
      "SELECT @d.value('(/*[local-name(.)=\"Comprobante\"]/@Version)[1]','nvarchar(10)') version, "+
      "@d.value('(/*[local-name(.)=\"Comprobante\"]/@TipoDeComprobante)[1]','nvarchar(5)') tipo, "+
      "@d.value('(/*[local-name(.)=\"Comprobante\"]/@Moneda)[1]','nvarchar(5)') moneda, "+
      "@d.value('(/*[local-name(.)=\"Comprobante\"]/@Fecha)[1]','nvarchar(30)') fecha, "+
      "@d.value('(/*[local-name(.)=\"Comprobante\"]/@Serie)[1]','nvarchar(50)') serie, "+
      "@d.value('(/*[local-name(.)=\"Comprobante\"]/@Folio)[1]','nvarchar(50)') folio, "+
      "@d.value('(//*[local-name(.)=\"TimbreFiscalDigital\"]/@UUID)[1]','nvarchar(80)') uuid, "+
      "TRY_CONVERT(decimal(19,6),@d.value('(/*[local-name(.)=\"Comprobante\"]/@Total)[1]','nvarchar(50)')) total, "+
      "TRY_CONVERT(decimal(19,6),@d.value('(/*[local-name(.)=\"Comprobante\"]/@SubTotal)[1]','nvarchar(50)')) subtotal_cfdi, "+
      "TRY_CONVERT(decimal(19,6),@d.value('(/*[local-name(.)=\"Comprobante\"]/@Descuento)[1]','nvarchar(50)')) descuento, "+
      "@d.exist('//*[local-name(.)=\"Retencion\" or local-name(.)=\"ImpuestosLocales\"]') otros, "+
      "e.nombre_estacion, pr.nombre_producto FROM dbo.Estaciones e CROSS JOIN dbo.Productos pr WHERE e.id_estacion=@estacion AND pr.id_producto=@producto; "+
      "SELECT c.n.value('(@ClaveProdServ)[1]','nvarchar(20)') clave,c.n.value('(@ClaveUnidad)[1]','nvarchar(20)') unidad,c.n.value('(@Descripcion)[1]','nvarchar(500)') descripcion, "+
      "TRY_CONVERT(decimal(18,3),c.n.value('(@Cantidad)[1]','nvarchar(50)')) litros,TRY_CONVERT(decimal(18,8),c.n.value('(@ValorUnitario)[1]','nvarchar(50)')) precio, "+
      "TRY_CONVERT(decimal(19,6),c.n.value('(@Descuento)[1]','nvarchar(50)')) descuento "+
      "FROM @d.nodes('/*[local-name(.)=\"Comprobante\"]/*[local-name(.)=\"Conceptos\"]/*[local-name(.)=\"Concepto\"]') c(n); "+
      "SELECT t.n.value('(@Impuesto)[1]','nvarchar(10)') impuesto,t.n.value('(@TipoFactor)[1]','nvarchar(10)') factor, "+
      "TRY_CONVERT(decimal(18,6),t.n.value('(@TasaOCuota)[1]','nvarchar(50)')) tasa,TRY_CONVERT(decimal(19,6),t.n.value('(@Importe)[1]','nvarchar(50)')) importe "+
      "FROM @d.nodes('/*[local-name(.)=\"Comprobante\"]/*[local-name(.)=\"Impuestos\"]/*[local-name(.)=\"Traslados\"]/*[local-name(.)=\"Traslado\"]') t(n);");
    const h=r.recordsets[0][0], conceptos=r.recordsets[1], taxes=r.recordsets[2];
    if(!h||!['3.3','4.0'].includes(h.version)||h.tipo!=='I'||h.moneda!=='MXN'||!date((h.fecha||'').slice(0,10))||!h.folio||!h.uuid||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(h.uuid)) error('Se requiere CFDI de ingreso timbrado en MXN');
    if(conceptos.length!==1) error('Esta versión requiere un concepto de combustible por XML; revisar factura mixta o múltiple');
    const c=conceptos[0];
    const claveEsperada={MAGNA:'15101514',PREMIUM:'15101515',DIESEL:'15101505'}[String(h.nombre_producto).trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')];
    if(!claveEsperada||c.clave!==claveEsperada||c.unidad!=='LTR'||!(c.litros>0)||!(c.precio>=0)) error('El producto/unidad del XML no coincide con el combustible seleccionado: '+c.descripcion+' ('+c.clave+'/'+c.unidad+')');
    if(h.otros||Number(h.descuento)||Number(c.descuento)||taxes.some(t=>!['002','003'].includes(t.impuesto)||t.importe===null||t.importe<0)) error('CFDI con descuentos, retenciones u otros impuestos: requiere revisión');
    const ivaRows=taxes.filter(t=>t.impuesto==='002');
    if(!ivaRows.length||ivaRows.some(t=>t.tasa!==0.16||t.factor!=='Tasa')) error('Solo se admite IVA al 16%');
    const iva=ivaRows.reduce((s,t)=>s+Number(t.importe),0);
    const calc=calcularImportesReporte({total:Number(h.total),iva,tasaIva:0.16,conciliacionValida:true});
    if(h.subtotal_cfdi===null||h.total===null||Math.abs(Number(h.subtotal_cfdi)+taxes.reduce((s,t)=>s+Number(t.importe),0)-Number(h.total))>0.05) error('Los importes fiscales no concilian');
    return {...calc, uuid:h.uuid, fecha_factura:h.fecha.slice(0,10), folio:(h.serie||'')+h.folio, subtotal_cfdi:h.subtotal_cfdi, litros_factura:c.litros, precio_litro:c.precio, descripcion:c.descripcion, nombre_estacion:h.nombre_estacion,nombre_producto:h.nombre_producto};
  }
  async function guardarFacturas(transaction, fecha, items) {
    if(!Array.isArray(items)||items.length>30) error('Máximo 30 XML por guardado');
    for(const item of items) {
      if(item.fecha_inventario!==fecha) error('El XML pertenece a otra fecha de inventario');
      const f=await leer(transaction,item);
      const r=reqFor(transaction).input('uuid',sql.UniqueIdentifier,f.uuid)
        .input('estacion',sql.Int,Number(item.id_estacion)).input('producto',sql.Int,Number(item.id_producto))
        .input('fecha',sql.Date,item.fecha_inventario).input('movimiento',sql.NVarChar(20),item.movimiento)
        .input('fechaFactura',sql.Date,f.fecha_factura).input('folio',sql.NVarChar(100),f.folio)
        .input('litros',sql.Decimal(18,3),f.litros_factura).input('precio',sql.Decimal(18,8),f.precio_litro)
        .input('subcfdi',sql.Decimal(19,6),f.subtotal_cfdi).input('iva',sql.Decimal(19,6),f.iva).input('total',sql.Decimal(19,6),f.total)
        .input('subtotal',sql.Decimal(19,6),f.subtotal).input('ieps',sql.Decimal(19,6),f.ieps).input('xml',sql.NVarChar(sql.MAX),item.xml);
      await r.query("IF EXISTS(SELECT 1 FROM dbo.FacturasCompraXML WITH(UPDLOCK,HOLDLOCK) WHERE uuid=@uuid) BEGIN IF NOT EXISTS(SELECT 1 FROM dbo.FacturasCompraXML WHERE uuid=@uuid AND id_estacion=@estacion AND id_producto=@producto AND fecha_inventario=@fecha AND movimiento=@movimiento AND archivo_xml=@xml) THROW 50001,'UUID duplicado: ya registrado con otra asociación',1; END ELSE INSERT INTO dbo.FacturasCompraXML(uuid,id_estacion,id_producto,fecha_inventario,movimiento,fecha_factura,folio,litros_factura,precio_litro,subtotal_cfdi,iva,total,subtotal_reporte,ieps_reporte,archivo_xml) VALUES(@uuid,@estacion,@producto,@fecha,@movimiento,@fechaFactura,@folio,@litros,@precio,@subcfdi,@iva,@total,@subtotal,@ieps,@xml)");
    }
  }
  app.post('/api/facturas/preview',endpoint(async(req,res)=>res.json(await leer(await getPool(req),req.body))));
  app.get('/api/facturas/reporte',endpoint(async(req,res)=>{
    const {desde,hasta}=req.query, estacion=Number(req.query.estacion||0),producto=Number(req.query.producto||0);
    if(!date(desde)||!date(hasta)||desde>hasta||(!id(estacion)&&estacion!==0)||(!id(producto)&&producto!==0)) error('Filtros inválidos');
    const p=await getPool(req);
    const r=await reqFor(p).input('desde',sql.Date,desde).input('hasta',sql.Date,hasta).input('estacion',sql.Int,estacion).input('producto',sql.Int,producto).query(
      "WITH f AS (SELECT id_factura,uuid,id_estacion,id_producto,fecha_inventario,movimiento,fecha_factura,folio,litros_factura,precio_litro,ieps_reporte,subtotal_reporte,iva,total,ROW_NUMBER() OVER(PARTITION BY id_estacion,id_producto,fecha_inventario,movimiento ORDER BY fecha_factura,id_factura) rn FROM dbo.FacturasCompraXML WHERE (@estacion=0 OR id_estacion=@estacion) AND (@producto=0 OR id_producto=@producto)) "+
      "SELECT f.id_factura,CONVERT(char(10),f.fecha_factura,23) fecha,CONVERT(char(10),f.fecha_inventario,23) fecha_inventario,f.movimiento,e.nombre_estacion,pr.nombre_producto,f.folio,CASE WHEN f.rn=1 THEN d.litros END litros_inventario,f.litros_factura,f.precio_litro,f.ieps_reporte,f.subtotal_reporte,f.iva,f.total,f.uuid FROM f JOIN dbo.Estaciones e ON e.id_estacion=f.id_estacion JOIN dbo.Productos pr ON pr.id_producto=f.id_producto OUTER APPLY(SELECT SUM(dc.litros) litros FROM dbo.Inventarios i JOIN dbo.DetalleCompraInventario dc ON dc.id_inventario=i.id_inventario WHERE i.id_estacion=f.id_estacion AND i.id_producto=f.id_producto AND CONVERT(date,i.fecha)=f.fecha_inventario AND dc.etiqueta=f.movimiento) d WHERE f.fecha_factura BETWEEN @desde AND @hasta ORDER BY e.id_estacion,f.fecha_factura,f.id_factura");
    res.json(r.recordset);
  }));
  app.get('/api/facturas/:id/xml',endpoint(async(req,res)=>{
    if(!id(req.params.id)) error('Factura inválida');
    const r=await reqFor(await getPool(req)).input('id',sql.Int,Number(req.params.id)).query('SELECT uuid,archivo_xml FROM dbo.FacturasCompraXML WHERE id_factura=@id');
    if(!r.recordset.length) return res.status(404).json({message:'Factura no encontrada'});
    const f=r.recordset[0];res.attachment(f.uuid+'.xml').type('application/xml').send(f.archivo_xml);
  }));
  app.get('/api/pipas/importes/:id',endpoint(async(req,res)=>{
    if(!id(req.params.id)) error('Movimiento inválido');
    const r=await reqFor(await getPool(req)).input('id',sql.Int,Number(req.params.id)).query("SELECT importe FROM dbo.PipasImportes WHERE id_movimiento=@id; SELECT id_nota,concepto,importe FROM dbo.PipasNotasImporte WHERE id_movimiento=@id ORDER BY id_nota");
    const importe=r.recordsets[0][0]?.importe??null, notas=r.recordsets[1];
    res.json({importe,notas,neto:importe===null?null:Math.round((importe-notas.reduce((s,n)=>s+n.importe,0))*100)/100});
  }));
  app.post('/api/pipas/importes/:id',endpoint(async(req,res)=>{
    const importe=req.body.importe, notas=req.body.notas||[];
    const centavos=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10000000000&&Math.abs(v*100-Math.round(v*100))<0.001;
    if(!id(req.params.id)||!centavos(importe)||!Array.isArray(notas)||notas.length>100||notas.some(n=>!centavos(n.importe)||n.importe<=0||typeof n.concepto!=='string'||!n.concepto.trim()||n.concepto.length>300)) error('Importe o notas inválidas');
    const tx=new sql.Transaction(await getPool(req));await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    try{
      const r=await reqFor(tx).input('id',sql.Int,Number(req.params.id)).query('SELECT id_pipas_compra_programada FROM dbo.PipasComprasProgramadas WITH(UPDLOCK,HOLDLOCK) WHERE id_pipas_compra_programada=@id; SELECT ISNULL(SUM(importe),0) total FROM dbo.PipasNotasImporte WITH(UPDLOCK,HOLDLOCK) WHERE id_movimiento=@id;');
      if(!r.recordsets[0].length) error('El movimiento ya no existe');
      if(Math.round((Number(r.recordsets[1][0].total)+notas.reduce((s,n)=>s+n.importe,0))*100)>Math.round(importe*100)) error('Las notas superan el importe original');
      await reqFor(tx).input('id',sql.Int,Number(req.params.id)).input('importe',sql.Decimal(19,2),importe).query('UPDATE dbo.PipasImportes SET importe=@importe,actualizado_en=SYSDATETIME() WHERE id_movimiento=@id; IF @@ROWCOUNT=0 INSERT INTO dbo.PipasImportes(id_movimiento,importe) VALUES(@id,@importe);');
      for(const n of notas) await reqFor(tx).input('id',sql.Int,Number(req.params.id)).input('concepto',sql.NVarChar(300),n.concepto.trim()).input('importe',sql.Decimal(19,2),n.importe).query('INSERT INTO dbo.PipasNotasImporte(id_movimiento,concepto,importe) VALUES(@id,@concepto,@importe)');
      await tx.commit();res.json({ok:true});
    }catch(e){try{await tx.rollback()}catch(_){}throw e;}
  }));
  return {guardarFacturas};
};

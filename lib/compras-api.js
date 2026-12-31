'use strict'
const { calcularImportesReporte } = require('./reporte-compras');
const { normalizarMovimientos } = require('./movimientos-xml');

module.exports = function registrarCompras({app, sql, getPool}) {
  const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
  const id = v => Number.isSafeInteger(Number(v)) && Number(v)>0 && Number(v)<=2147483647;
  const error = (s) => { throw new Error(s); };
  const reqFor = p => new sql.Request(p);
  const endpoint = fn => async (req,res) => { try { await fn(req,res); } catch(e) { res.status(400).json({ok:false,message:e.message}); } };
  async function leer(p, item) {
    if (!id(item.id_estacion)||!id(item.id_producto)||!date(item.fecha_inventario)) error('Estación, producto o fecha inválidos');
    normalizarMovimientos(item);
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
  async function exigirMovimientos(p) {
    const r=await reqFor(p).query("SELECT CASE WHEN OBJECT_ID(N'dbo.FacturasCompraXMLMovimientos',N'U') IS NULL THEN 0 ELSE 1 END listo");
    if(!r.recordset[0].listo)error('Ejecute database_facturas_xml_movimientos.sql en esta base');
  }
  async function guardarFacturas(transaction, fecha, items) {
    if(!Array.isArray(items)||items.length>30) error('Máximo 30 XML por guardado');
    if(items.length) await exigirMovimientos(transaction);
    for(const item of items) {
      const movimientos=normalizarMovimientos(item);
      if(item.fecha_inventario!==fecha) error('El XML pertenece a otra fecha de inventario');
      const f=await leer(transaction,item);
      const r=reqFor(transaction).input('uuid',sql.UniqueIdentifier,f.uuid)
        .input('estacion',sql.Int,Number(item.id_estacion)).input('producto',sql.Int,Number(item.id_producto))
        .input('fecha',sql.Date,item.fecha_inventario).input('movimiento',sql.NVarChar(20),movimientos[0])
        .input('fechaFactura',sql.Date,f.fecha_factura).input('folio',sql.NVarChar(100),f.folio)
        .input('litros',sql.Decimal(18,3),f.litros_factura).input('precio',sql.Decimal(18,8),f.precio_litro)
        .input('subcfdi',sql.Decimal(19,6),f.subtotal_cfdi).input('iva',sql.Decimal(19,6),f.iva).input('total',sql.Decimal(19,6),f.total)
        .input('subtotal',sql.Decimal(19,6),f.subtotal).input('ieps',sql.Decimal(19,6),f.ieps).input('xml',sql.NVarChar(sql.MAX),item.xml);
      const saved=await r.query("IF EXISTS(SELECT 1 FROM dbo.FacturasCompraXML WITH(UPDLOCK,HOLDLOCK) WHERE uuid=@uuid) BEGIN IF NOT EXISTS(SELECT 1 FROM dbo.FacturasCompraXML WHERE uuid=@uuid AND id_estacion=@estacion AND id_producto=@producto AND fecha_inventario=@fecha AND archivo_xml=@xml) THROW 50001,'UUID duplicado: ya registrado con otra asociación',1; END ELSE INSERT INTO dbo.FacturasCompraXML(uuid,id_estacion,id_producto,fecha_inventario,movimiento,fecha_factura,folio,litros_factura,precio_litro,subtotal_cfdi,iva,total,subtotal_reporte,ieps_reporte,archivo_xml) VALUES(@uuid,@estacion,@producto,@fecha,@movimiento,@fechaFactura,@folio,@litros,@precio,@subcfdi,@iva,@total,@subtotal,@ieps,@xml); SELECT id_factura FROM dbo.FacturasCompraXML WHERE uuid=@uuid");
      for(const movimiento of movimientos){
        await reqFor(transaction).input('factura',sql.Int,saved.recordset[0].id_factura).input('estacion',sql.Int,Number(item.id_estacion)).input('producto',sql.Int,Number(item.id_producto)).input('fecha',sql.Date,fecha).input('movimiento',sql.NVarChar(20),movimiento).query("IF NOT EXISTS(SELECT 1 FROM dbo.FacturasCompraXMLMovimientos WHERE id_factura=@factura AND movimiento=@movimiento) BEGIN IF (SELECT COUNT(*) FROM dbo.Inventarios i JOIN dbo.DetalleCompraInventario d ON d.id_inventario=i.id_inventario WHERE i.id_estacion=@estacion AND i.id_producto=@producto AND CONVERT(date,i.fecha)=@fecha AND d.etiqueta=@movimiento AND d.litros>0)<>1 THROW 50001,'Movimiento sin litros de compra o ambiguo: revise Inventarios',1; INSERT INTO dbo.FacturasCompraXMLMovimientos(id_factura,movimiento) VALUES(@factura,@movimiento); END");
      }
    }
  }
  // Independent transaction: only committed inventory movements can receive XMLs.
  app.post('/api/facturas/asociar',endpoint(async(req,res)=>{
    const item=req.body, pool=await getPool(req), transaction=new sql.Transaction(pool);
    await transaction.begin();
    try{await guardarFacturas(transaction,item.fecha_inventario,[item]);await transaction.commit();res.json({ok:true});}
    catch(e){try{await transaction.rollback();}catch{}throw e;}
  }));
  app.post('/api/facturas/quitar-movimiento',endpoint(async(req,res)=>{
    const {id_factura,fecha,estacion,producto,movimiento}=req.body||{};
    if(!id(id_factura)||!id(estacion)||!id(producto)||!date(fecha))error('Datos de factura inválidos');
    const [mov]=normalizarMovimientos({movimientos:[movimiento]});
    const pool=await getPool(req), transaction=new sql.Transaction(pool);await transaction.begin();
    try{
      await exigirMovimientos(transaction);
      const r=await reqFor(transaction).input('factura',sql.Int,Number(id_factura)).input('estacion',sql.Int,Number(estacion)).input('producto',sql.Int,Number(producto)).input('fecha',sql.Date,fecha).input('movimiento',sql.NVarChar(20),mov).query("IF NOT EXISTS (SELECT 1 FROM dbo.FacturasCompraXML f WITH(UPDLOCK,HOLDLOCK) JOIN dbo.FacturasCompraXMLMovimientos m ON m.id_factura=f.id_factura WHERE f.id_factura=@factura AND f.id_estacion=@estacion AND f.id_producto=@producto AND f.fecha_inventario=@fecha AND m.movimiento=@movimiento) THROW 50001,'Asociación no encontrada',1; DELETE FROM dbo.FacturasCompraXMLMovimientos WHERE id_factura=@factura AND movimiento=@movimiento; IF NOT EXISTS(SELECT 1 FROM dbo.FacturasCompraXMLMovimientos WHERE id_factura=@factura) DELETE FROM dbo.FacturasCompraXML WHERE id_factura=@factura; ELSE UPDATE dbo.FacturasCompraXML SET movimiento=(SELECT TOP 1 movimiento FROM dbo.FacturasCompraXMLMovimientos WHERE id_factura=@factura ORDER BY LEN(movimiento),movimiento) WHERE id_factura=@factura; SELECT 1 ok;");
      await transaction.commit();res.json({ok:true});
    }catch(e){try{await transaction.rollback();}catch{}throw e;}
  }));
  app.post('/api/facturas/preview',endpoint(async(req,res)=>res.json(await leer(await getPool(req),req.body))));
  app.get('/api/facturas/asociadas',endpoint(async(req,res)=>{
    const {fecha,estacion,producto}=req.query;
    if(!date(fecha)||!id(estacion)||!id(producto))error('Filtros inválidos');
    const p=await getPool(req);await exigirMovimientos(p);
    const r=await reqFor(p).input('fecha',sql.Date,fecha).input('estacion',sql.Int,Number(estacion)).input('producto',sql.Int,Number(producto)).query("SELECT f.id_factura,f.uuid,f.folio,f.litros_factura,f.total,m.movimiento FROM dbo.FacturasCompraXML f JOIN dbo.FacturasCompraXMLMovimientos m ON m.id_factura=f.id_factura WHERE f.fecha_inventario=@fecha AND f.id_estacion=@estacion AND f.id_producto=@producto ORDER BY f.id_factura,m.movimiento");
    const map=new Map();for(const row of r.recordset){if(!map.has(row.id_factura)){const {movimiento,...f}=row;map.set(row.id_factura,{...f,movimientos:[]});}map.get(row.id_factura).movimientos.push(row.movimiento);}
    res.json([...map.values()]);
  }));
  app.get('/api/facturas/reporte',endpoint(async(req,res)=>{
    const {desde,hasta}=req.query, estacion=Number(req.query.estacion||0),producto=Number(req.query.producto||0);
    if(!date(desde)||!date(hasta)||desde>hasta||(!id(estacion)&&estacion!==0)||(!id(producto)&&producto!==0)) error('Filtros inválidos');
    const p=await getPool(req);await exigirMovimientos(p);
    const r=await reqFor(p).input('desde',sql.Date,desde).input('hasta',sql.Date,hasta).input('estacion',sql.Int,estacion).input('producto',sql.Int,producto).query(
      "WITH f AS (SELECT id_factura,uuid,id_estacion,id_producto,fecha_inventario,fecha_factura,folio,litros_factura,precio_litro,ieps_reporte,subtotal_reporte,iva,total FROM dbo.FacturasCompraXML WHERE fecha_factura BETWEEN @desde AND @hasta AND (@estacion=0 OR id_estacion=@estacion) AND (@producto=0 OR id_producto=@producto)), "+
      "links AS (SELECT f.id_factura,f.id_estacion,f.id_producto,f.fecha_inventario,m.movimiento,ROW_NUMBER() OVER(PARTITION BY f.id_estacion,f.id_producto,f.fecha_inventario,m.movimiento ORDER BY f.fecha_factura,f.id_factura) rn FROM f JOIN dbo.FacturasCompraXMLMovimientos m ON m.id_factura=f.id_factura), "+
      "litros AS (SELECT l.id_factura,SUM(CASE WHEN l.rn=1 THEN d.litros END) litros_inventario FROM links l OUTER APPLY(SELECT SUM(dc.litros) litros FROM dbo.Inventarios i JOIN dbo.DetalleCompraInventario dc ON dc.id_inventario=i.id_inventario WHERE i.id_estacion=l.id_estacion AND i.id_producto=l.id_producto AND CONVERT(date,i.fecha)=l.fecha_inventario AND dc.etiqueta=l.movimiento) d GROUP BY l.id_factura) "+
      "SELECT f.id_factura,CONVERT(char(10),f.fecha_factura,23) fecha,CONVERT(char(10),f.fecha_inventario,23) fecha_inventario,STUFF((SELECT ', '+m.movimiento FROM dbo.FacturasCompraXMLMovimientos m WHERE m.id_factura=f.id_factura ORDER BY LEN(m.movimiento),m.movimiento FOR XML PATH(''),TYPE).value('.','nvarchar(max)'),1,2,'') movimiento,e.nombre_estacion,pr.nombre_producto,f.folio,l.litros_inventario,f.litros_factura,f.precio_litro,f.ieps_reporte,f.subtotal_reporte,f.iva,f.total,f.uuid FROM f JOIN dbo.Estaciones e ON e.id_estacion=f.id_estacion JOIN dbo.Productos pr ON pr.id_producto=f.id_producto LEFT JOIN litros l ON l.id_factura=f.id_factura ORDER BY e.id_estacion,f.fecha_factura,f.id_factura");
    res.json(r.recordset);
  }));
  app.get('/api/facturas/:id/xml',endpoint(async(req,res)=>{
    if(!id(req.params.id)) error('Factura inválida');
    const r=await reqFor(await getPool(req)).input('id',sql.Int,Number(req.params.id)).query('SELECT uuid,archivo_xml FROM dbo.FacturasCompraXML WHERE id_factura=@id');
    if(!r.recordset.length) return res.status(404).json({message:'Factura no encontrada'});
    const f=r.recordset[0];res.attachment(f.uuid+'.xml').type('application/xml').send(f.archivo_xml);
  }));
  return {guardarFacturas};
};

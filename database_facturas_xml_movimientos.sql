-- Ejecutar en la base InventariosCombustible después de un respaldo.
-- Si aún no existe FacturasCompraXML, ejecutar primero database_reporte_compras.sql.
SET XACT_ABORT ON;
BEGIN TRY
 BEGIN TRANSACTION;
 IF OBJECT_ID(N'dbo.FacturasCompraXML',N'U') IS NULL
   THROW 50001,'Ejecute primero database_reporte_compras.sql',1;
 IF OBJECT_ID(N'dbo.FacturasCompraXMLMovimientos',N'U') IS NULL
 BEGIN
   CREATE TABLE dbo.FacturasCompraXMLMovimientos (
     id_factura INT NOT NULL,
     movimiento NVARCHAR(20) NOT NULL,
     creado_en DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
     CONSTRAINT PK_FacturasCompraXMLMovimientos PRIMARY KEY(id_factura,movimiento),
     CONSTRAINT FK_FacturasCompraXMLMovimientos_Factura FOREIGN KEY(id_factura) REFERENCES dbo.FacturasCompraXML(id_factura)
   );
 END;
 INSERT INTO dbo.FacturasCompraXMLMovimientos(id_factura,movimiento)
 SELECT f.id_factura,f.movimiento
 FROM dbo.FacturasCompraXML f
 WHERE NOT EXISTS (
   SELECT 1 FROM dbo.FacturasCompraXMLMovimientos m
   WHERE m.id_factura=f.id_factura AND m.movimiento=f.movimiento
 );
 COMMIT;
END TRY
BEGIN CATCH
 IF @@TRANCOUNT>0 ROLLBACK;
 THROW;
END CATCH;

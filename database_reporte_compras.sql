-- Ejecutar en la base central InventariosCombustible tras respaldo.
-- No modifica ni borra las tablas operativas.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.FacturasCompraXML',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.FacturasCompraXML (
   id_factura INT IDENTITY PRIMARY KEY,
   uuid UNIQUEIDENTIFIER NOT NULL UNIQUE,
   id_estacion INT NOT NULL REFERENCES dbo.Estaciones(id_estacion),
   id_producto INT NOT NULL REFERENCES dbo.Productos(id_producto),
   fecha_inventario DATE NOT NULL,
   movimiento NVARCHAR(20) NOT NULL,
   fecha_factura DATE NOT NULL,
   folio NVARCHAR(100) NOT NULL,
   litros_factura DECIMAL(18,3) NOT NULL CHECK(litros_factura>0),
   precio_litro DECIMAL(18,8) NOT NULL CHECK(precio_litro>=0),
   subtotal_cfdi DECIMAL(19,6) NOT NULL,
   iva DECIMAL(19,6) NOT NULL,
   total DECIMAL(19,6) NOT NULL,
   subtotal_reporte DECIMAL(19,6) NOT NULL,
   ieps_reporte DECIMAL(19,6) NOT NULL,
   archivo_xml NVARCHAR(MAX) NOT NULL,
   creado_en DATETIME2 NOT NULL DEFAULT SYSDATETIME()
 );
 CREATE INDEX IX_FacturasCompraXML_Fecha ON dbo.FacturasCompraXML(fecha_factura,id_estacion,id_producto);
END;
IF OBJECT_ID(N'dbo.PipasImportes',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.PipasImportes (
   id_movimiento INT PRIMARY KEY,
   importe DECIMAL(19,2) NOT NULL CHECK(importe>=0),
   actualizado_en DATETIME2 NOT NULL DEFAULT SYSDATETIME()
 );
END;
IF OBJECT_ID(N'dbo.PipasNotasImporte',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.PipasNotasImporte (
   id_nota INT IDENTITY PRIMARY KEY,
   id_movimiento INT NOT NULL REFERENCES dbo.PipasImportes(id_movimiento),
   concepto NVARCHAR(300) NOT NULL,
   importe DECIMAL(19,2) NOT NULL CHECK(importe>0),
   creado_en DATETIME2 NOT NULL DEFAULT SYSDATETIME()
 );
 CREATE INDEX IX_PipasNotasImporte_Movimiento ON dbo.PipasNotasImporte(id_movimiento);
END;
COMMIT;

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

-- Ejecutar en la misma base de Facturas Pipas, previo respaldo.
-- Conserva pagos, capturas y tablas anteriores.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.FacturasPipasNotas',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.FacturasPipasNotas (
   id_nota INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
   id_inventario INT NOT NULL,
   etiqueta NVARCHAR(20) NOT NULL,
   concepto NVARCHAR(300) NOT NULL,
   importe DECIMAL(18,2) NOT NULL CHECK(importe>0),
   creado_en DATETIME2(0) NOT NULL DEFAULT SYSDATETIME()
 );
 CREATE INDEX IX_FacturasPipasNotas_Movimiento ON dbo.FacturasPipasNotas(id_inventario,etiqueta);
END;
COMMIT;

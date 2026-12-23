-- Ejecutar manualmente en la base de Inventarios, después de un respaldo.
-- No altera capturas existentes ni crea pagos históricos.
IF OBJECT_ID(N'dbo.FacturasPipasPagadas', N'U') IS NULL
BEGIN
 CREATE TABLE dbo.FacturasPipasPagadas (
  id_inventario int NOT NULL, etiqueta nvarchar(20) NOT NULL,
  id_estacion int NOT NULL, nombre_estacion nvarchar(200) NOT NULL,
  id_producto int NOT NULL, nombre_producto nvarchar(200) NOT NULL,
  fecha_emision date NOT NULL, importe decimal(18,4) NOT NULL CHECK (importe>0),
  litros decimal(18,3) NOT NULL CHECK (litros>=0),
  fecha_pago datetime2(0) NOT NULL DEFAULT SYSDATETIME(),
  CONSTRAINT PK_FacturasPipasPagadas PRIMARY KEY (id_inventario,etiqueta)
 );
 CREATE INDEX IX_FacturasPipasPagadas_EstacionFecha ON dbo.FacturasPipasPagadas(id_estacion,fecha_emision);
END;
GO

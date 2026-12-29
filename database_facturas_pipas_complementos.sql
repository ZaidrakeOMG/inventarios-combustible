-- Ejecutar una sola vez en la misma base que dbo.FacturasPipasPagadas, previo respaldo.
-- Los pagos anteriores se conservan intactos; no se presume que tengan complemento.
-- Las nuevas facturas pagadas tendrán seguimiento independiente del complemento.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID(N'dbo.FacturasPipasPagadas',N'U') IS NULL
        THROW 50001, 'Ejecute primero database_facturas_pipas.sql.', 1;

    IF OBJECT_ID(N'dbo.FacturasPipasComplementos',N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.FacturasPipasComplementos (
            id_inventario int NOT NULL,
            etiqueta nvarchar(20) NOT NULL,
            fecha_complemento datetime2(0) NULL,
            CONSTRAINT PK_FacturasPipasComplementos PRIMARY KEY (id_inventario, etiqueta),
            CONSTRAINT FK_FacturasPipasComplementos_Pagadas FOREIGN KEY (id_inventario, etiqueta)
                REFERENCES dbo.FacturasPipasPagadas (id_inventario, etiqueta)
        );
    END;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

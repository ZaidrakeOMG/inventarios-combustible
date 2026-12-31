# Inventarios Combustibles — Grupo ARY

Sistema interno para inventarios, costos y programación preventiva de pipas, con SQL Server y lecturas de tanque Polaris.

## Módulos y fuentes

| Módulo | Ruta | Fuente |
| --- | --- | --- |
| Inventarios | / | InventariosCombustible: inventario inicial/final, ventas, compras y precios capturados |
| Proyección de pipas | /pipas.html | Ventas e inventario contable desde Inventarios Combustibles; lectura, fecha y capacidad de tanque desde Polaris |
| Costos | /Costos.html | Inventarios Combustibles y fórmulas de costo existentes |

**No confundir:** el inventario inicial es un corte contable de una fecha; el tanque Polaris es una medición física de una hora. No tienen que coincidir exactamente.

## Reglas de programación de pipas

1. El promedio mostrado es la suma de ventas capturadas de los **7 días anteriores al reporte / 7**. Las ventas no se consultan a Polaris.
2. Para programar automáticamente exige al menos 3 días capturados; si faltan días, calcula una demanda operativa prudente sin cambiar el promedio mostrado.
3. La proyección desde hoy inicia en la medición válida de Polaris y sólo descuenta ventas posteriores a la hora de esa lectura. Con sensor antiguo o inválido puede mostrar un respaldo contable, pero no programar automáticamente el producto.
4. Las compras guardadas son **programaciones**, no entregas confirmadas. Los saldos que dependen de su recepción se distinguen en la tabla como **Sujeto a entrega**, con el escenario sin esa entrega disponible al pasar el cursor. La tabla supone que una compra de fecha D se recibe al inicio de **D+1**, únicamente para proyectar. Verificar este plazo con el proveedor.
5. El punto de reorden es la referencia. Se anticipa si la demanda prevista durante el tiempo de entrega más el fondaje requiere un margen mayor. La fecha de solicitud se decide por la existencia estimada **al llegar la pipa**, no cuando el tanque ya está por debajo del reorden.
6. Se sugiere sólo **una próxima pipa de 20,000 L por estación/combustible** por operación, no un calendario entero sin confirmar recepciones. Las compras pendientes se consideran; no se duplica el mismo día y se respeta el 95% de capacidad operativa.
7. El botón Programar guarda registros en la base central; **no envía pedidos al proveedor**. La inserción automática utiliza transacción y bloqueo SQL para evitar compras simultáneas duplicadas.
8. **Las compras de versiones anteriores se conservan.** Revisar y, cuando proceda, corregir manualmente las programaciones antiguas; no se cancelan solas.

**Limitaciones:** las ventas se distribuyen uniformemente en el día para estimar cierres. Puede haber picos por hora y festivos. D+1 no es un compromiso del proveedor. Punto de reorden, fondaje, capacidad, despacho y logística deben corroborarse con cada estación.

## Instalación

Node.js 20+ y conexión de red a SQL Server central y a las bases Polaris autorizadas.

~~~bash
npm ci
cp .env.example .env
# Completar .env con credenciales privadas y nombres de bases
npm test
npm start
~~~

En Windows, copia .env.example como .env y edítalo. Si ya está en ejecución como servicio, reinicia **ese proceso**, no abras una segunda instancia del puerto.

Variables destacadas:
- **SQL_SERVER, SQL_DATABASE:** base central Inventarios Combustibles.
- **SQL_SERVERS:** lista autorizada de servidores de estaciones.
- **POLARIS_DATABASE=Polaris:** base de lecturas físicas, **no** usar REMOTE_SQL_DATABASE si corresponde a inventarios.
- **POLARIS_MAX_EDAD_MINUTOS=20:** antigüedad máxima del sensor, ajustar sólo tras comprobar cómo transmite Polaris.
- **SSL_ENABLED, SSL_KEY_PATH, SSL_CERT_PATH:** HTTPS.

El archivo .env lleva las contraseñas y no debe subirse a GitHub. **El servidor no incorpora autenticación de operadores.** Mantener en VPN/red privada o detrás de un proxy con autenticación y HTTPS. No publicar estas APIs directamente a Internet.

### Actualizar una instalación existente

~~~bash
git pull --ff-only origin main
npm ci
npm test
~~~

Después reiniciar Node.js usando el procedimiento ya utilizado en el servidor y recargar con Ctrl+F5.

## Prueba de aceptación operativa

- Confirmar asociación de todas las estaciones por nombre/NoES y producto; no relacionarlas por orden de servidores.
- Verificar fecha del sensor, litros, capacidad y errores de cada conexión Polaris. Sin sensor confiable debe bloquear Programar.
- Comprobar el promedio de 7 días contra las ventas guardadas en Inventarios Combustibles.
- Contrastar la proyección con el tanque **a la hora de la medición**, sin volver a restar ventas ya reflejadas.
- Validar que la fecha sugerida permita recibir la pipa antes del reorden con el **plazo real** de entrega.
- Verificar que un pedido vigente no se duplique y que un pedido tardío permita anticipar sin eliminar el anterior.
- Revisar que ninguna propuesta exceda la capacidad segura y que el botón no suponga una orden entregada.
- **Revisar las programaciones antiguas** de versiones previas antes de usar nuevas propuestas.

## Pruebas automatizadas

**npm test** ejecuta pruebas aisladas sobre el motor JavaScript real de public/pipas.js, con fecha fija y datos simulados. Verifica decimales, nombres, proyección por hora, compras pasadas, punto de reorden, compras tardías, duplicados, ventas altas, sensores antiguos y falta de ventas. No toca SQL Server.

La prueba de integración contra bases y tanques reales sigue siendo indispensable. Hacer respaldo de InventariosCombustible antes de desplegar cambios que escriban compras.

### Integridad SQL opcional

El archivo database_extra.sql contiene una migración **manual** que propone un índice único por fecha/estación/combustible. Si ya hay duplicados, los muestra y no modifica ni elimina ninguno. No se ejecuta durante npm start ni durante git pull; revisar primero con un administrador de SQL Server y respaldo reciente.


## Facturas Pipas
- Ejecutar manualmente database_facturas_pipas.sql en cada base de inventarios utilizada, previa copia de seguridad. No altera capturas existentes.
- Ejecutar también `database_facturas_pipas_complementos.sql` antes de registrar nuevos pagos. La migración es idempotente y no cambia los pagos anteriores.
- /facturas-pipas.html: cada importe positivo de DetallePrecioInventario es un movimiento independiente; litros facturados exclusivamente de DetalleSubLitrosCompraInventario con el mismo id_inventario y etiqueta; nunca sustituir por litros recibidos. Emisión = fecha del inventario; vencimiento = 21 días naturales para ARY SUPER SERVICIOS III (id_estacion 3) y 15 días naturales para las demás estaciones.
- Inicio del control fijo: 2026-12-14, configurable en .env con FACTURAS_PIPAS_FECHA_INICIO=AAAA-MM-DD. Solo se muestran facturas emitidas desde ese día (incluido), pendientes o pagadas; las pendientes permanecen visibles incluso vencidas; las pagadas con complemento pendiente permanecen en la lista hasta registrar su recepción. No usar un filtro móvil de ayer. Las facturas previas se pueden consultar por fecha o rango en Bitácora como Sin seguimiento (salvo si ya tienen registro de pago), sin modificar el saldo ni permitir marcarlas pagadas. Conciliar cualquier deuda anterior por separado. El crédito disponible actual por estación es el límite menos todas las facturas pendientes desde el inicio, sin depender de filtros de Bitácora. Los límites corresponden a IDs 1–7 del catálogo central: 3M, 3M, 2.5M, 3.5M, 3M, 6M y 8M MXN; verificar el catálogo si se usa otra base. No realiza transferencias ni genera CFDI.
- Marcar Pagada conserva una instantánea y fecha de registro del pago en SQL, sin borrar el inventario. Desde Estado se puede marcar una factura pagada individualmente, o seleccionar varias (hasta 200 por operación) y usar Marcar pagadas. El pago libera el crédito y la factura permanece en la lista con complemento pendiente. Seleccionar las facturas ya pagadas y usar Complemento de pago registra su recepción y las retira de la lista activa. Mientras no se registre el complemento, se puede quitar el estado Pagada desde el selector Estado; se elimina únicamente el registro de marcado y su seguimiento pendiente, se conserva la factura y sus notas y se restaura la deuda al cálculo del crédito. La operación no afecta pagos anteriores ni los que tienen complemento registrado. Las fechas de pago y complemento se consultan en Bitácora. Los pagos anteriores a la migración permanecen en Bitácora sin fecha de complemento; no se presume que lo hayan recibido. No se permite alterar una factura pagada mediante el guardado normal de Inventarios. Las etiquetas duplicadas o sin un detalle positivo de litros facturados se muestran como pendientes de revisión y no pueden marcarse pagadas. No inferir equivalencias entre etiquetas históricas distintas.
- Mantener el acceso privado/protegido conforme al sistema existente. No hay autenticación individual de operadores.
- Antes de desplegar, ejecutar npm test y probar en una copia SQL real: varios importes de un producto, pago por lote, recarga, re-guardado sin duplicación y rechazo de modificación de factura pagada.
- El buscador de fechas está visible en ambas pestañas. Buscar abre Bitácora con el rango elegido (una sola fecha inicial consulta 15 días contando la fecha inicial); no modifica pendientes ni crédito. Las facturas anteriores al inicio se identifican como Sin seguimiento.

- Si se busca solo una fecha inicial, el rango histórico termina 14 días naturales después (15 fechas contando ambos extremos); para un solo día, indicar la misma fecha en ambos campos. El resumen del rango descuenta importes sin pago registrado y se distingue del crédito actual del control. Las facturas anteriores al inicio no tienen estado de pago confirmado y su crédito del periodo es solo estimado.

### Reporte de compras y notas de Facturas Pipas
Ejecutar database_facturas_pipas.sql si aún no existe el control de pagos, database_facturas_pipas_notas.sql para las notas, y database_reporte_compras.sql para XML y Reportes. Las notas reducen el neto de cada movimiento F1/F2 de Facturas Pipas y no alteran la captura de inventario. Las facturas pagadas conservan su historial. Las tablas PipasImportes/PipasNotasImporte de la versión anterior no se utilizan; no se borran automáticamente.

### XML de varios movimientos
En instalaciones existentes ejecutar database_facturas_xml_movimientos.sql después de respaldar la base. En instalaciones nuevas database_reporte_compras.sql ya incluye la migración. Un UUID conserva una única fila fiscal; puede tener varias etiquetas F1/F2 de la misma fecha, estación y producto. Reimportar el mismo XML añade etiquetas faltantes sin duplicar la factura. El reporte suma cada movimiento una sola vez entre las facturas del rango consultado; conserva una fila por UUID. No distribuye impuestos entre movimientos. Para asociar un movimiento nuevo debe existir una captura con litros de compra positivos.

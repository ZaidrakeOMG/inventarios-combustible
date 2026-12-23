'use strict'

// Calcula las columnas del formato de compras de ARY, no el SubTotal fiscal del CFDI.
// Solo aplica a documentos sin otros ajustes/impuestos y con IVA confirmado al 16%.
function calcularImportesReporte({ total, iva, tasaIva, conciliacionValida }) {
  if (tasaIva !== 0.16 || conciliacionValida !== true) {
    throw new Error('Revisar CFDI: se requiere IVA al 16% y ausencia de otros ajustes fiscales');
  }
  for (const [campo, valor] of Object.entries({ total, iva })) {
    if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) {
      throw new Error(campo + ' inválido');
    }
  }
  if (total <= 0 || iva <= 0) throw new Error('Total e IVA deben ser positivos');
  const subtotal = iva / tasaIva;
  const ieps = total - iva - subtotal;
  if (ieps < -0.01) throw new Error('El IEPS residual es negativo; revisar el CFDI');
  return { subtotal, ieps: Math.max(0, ieps), iva, total };
}

module.exports = { calcularImportesReporte };

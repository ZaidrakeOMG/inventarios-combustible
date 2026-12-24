'use strict';
function normalizarMovimientos(item) {
 const values=item?.movimientos===undefined?[item?.movimiento]:item.movimientos;
 if(!Array.isArray(values)||!values.length||values.length>100||values.some(v=>typeof v!=='string'||!/^F[1-9]\d{0,3}$/i.test(v.trim()))) throw Error('Selecciona de 1 a 100 movimientos válidos (F1, F2, etc.)');
 return [...new Set(values.map(v=>v.trim().toUpperCase()))].sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
}
module.exports={normalizarMovimientos};

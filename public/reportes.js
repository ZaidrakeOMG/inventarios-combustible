'use strict';
const $=id=>document.getElementById(id),{fields,headers,groups,spans,build}=window.AryReporteExcel;
let datos=[],consulta=null,solicitud=0;
const money=v=>Number(v).toLocaleString('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2,maximumFractionDigits:2});
const qty=v=>Number(v).toLocaleString('es-MX',{maximumFractionDigits:3});
const price=v=>Number(v).toLocaleString('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:6,maximumFractionDigits:6});
const fecha=v=>String(v||'').slice(0,10).split('-').reverse().join('/');
const add=(p,tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;p.append(n);return n};
const sum=(rows,k)=>rows.reduce((s,r)=>s+Number(r[k]||0),0);
function estado(text,error=false){$('estado').textContent=text;$('estado').classList.toggle('error',error);}
async function json(url){const r=await fetch(url,{cache:'no-store'}),j=await r.json();if(!r.ok)throw Error(j.message||'Error de consulta');return j;}
function mostrar(){
 const root=$('resultado');root.replaceChildren();$('totales').replaceChildren();$('totales').hidden=!datos.length;$('excel').disabled=!datos.length;$('pdf').disabled=!datos.length;
 if(!datos.length){if(consulta)add(root,'div','No hay facturas XML guardadas para los filtros seleccionados.','rp-empty');return;}
 for(const {name,rows} of groups(datos)){
  const card=add(root,'article',undefined,'station-card'),head=add(card,'header',undefined,'station-head');add(head,'h2',name);add(head,'small',fecha(consulta.desde)+' al '+fecha(consulta.hasta));
  const wrap=add(card,'div',undefined,'scroll'),table=add(wrap,'table',undefined,'report-table'),header=add(add(table,'thead'),'tr');headers.forEach(h=>add(header,'th',h));const body=add(table,'tbody'),merge=spans(rows);
  rows.forEach((r,i)=>{const tr=add(body,'tr');fields.forEach((k,j)=>{
    if(j===3&&merge.get(i)===0)return;const cell=add(tr,'td');
    if(j===3){cell.className='inventario';if(merge.get(i)>1)cell.rowSpan=merge.get(i);cell.title='Inventario '+r.fecha_inventario+' · '+r.movimiento;}
    if(j===2)cell.className='product';
    if(j===10){cell.className='uuid';const link=add(cell,'a',String(r[k]||'').toUpperCase());link.href='#';link.title='Descargar XML';link.onclick=async(e)=>{e.preventDefault();try{const response=await fetch('/api/facturas/'+r.id_factura+'/xml');if(!response.ok)throw Error('No se pudo descargar XML');download(await response.blob(),r.uuid+'.xml')}catch(err){estado(err.message,true)}};return;}
    const v=r[k];cell.textContent=v==null?'':j===0?fecha(v):j===3||j===4?qty(v):j===5?price(v):j>=6&&j<=9?money(v):String(v);
  });});
  const footer=add(add(table,'tfoot'),'tr');for(let j=0;j<11;j++)add(footer,'td',j>=6&&j<=9?money(sum(rows,fields[j])):'',j>=6&&j<=9?'money-total':'');
 }
 const summary=$('totales');for(const [label,value] of [['Facturas',datos.length],['Litros facturados',qty(sum(datos,'litros_factura'))],['Importe total',money(sum(datos,'total'))]]){const item=add(summary,'span',label+': ');add(item,'strong',value);}
}
async function buscar(){
 const id=++solicitud;const filtro=Object.fromEntries(['desde','hasta','estacion','producto'].map(k=>[k,$(k).value]));
 if(!filtro.desde||!filtro.hasta||filtro.desde>filtro.hasta){estado('Selecciona un rango válido de fechas.',true);return;}
 $('buscar').disabled=true;$('excel').disabled=true;$('pdf').disabled=true;estado('Consultando facturas…');
 try{const rows=await json('/api/facturas/reporte?'+new URLSearchParams(filtro));if(id!==solicitud)return;datos=rows;consulta=filtro;mostrar();estado('');}
 catch(e){if(id!==solicitud)return;datos=[];consulta=null;mostrar();estado(e.message,true);}
 finally{if(id===solicitud)$('buscar').disabled=false;}
}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('excel').onclick=()=>{if(!datos.length||!consulta)return;try{const bytes=build(datos);download(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'Reporte Compras '+consulta.desde+' al '+consulta.hasta+'.xlsx');}catch(e){estado('No se pudo exportar Excel: '+e.message,true);}};
$('pdf').onclick=()=>window.print();$('buscar').onclick=buscar;
for(const k of ['desde','hasta','estacion','producto'])$(k).addEventListener('change',()=>{solicitud++;$('buscar').disabled=false;datos=[];consulta=null;mostrar();estado('Filtros modificados. Presiona Buscar.');});
(async()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Monterrey',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));const today=p.year+'-'+p.month+'-'+p.day;$('desde').value=today.slice(0,8)+'01';$('hasta').value=today;try{const [est,prod]=await Promise.all([json('/api/estaciones'),json('/api/productos')]);for(const [k,arr,id,name] of [['estacion',est,'id_estacion','nombre_estacion'],['producto',prod,'id_producto','nombre_producto']])for(const row of arr){const option=add($(k),'option',row[name]);option.value=row[id];}await buscar();}catch(e){estado(e.message,true);}})();

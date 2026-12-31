'use strict';
(() => {
 const pending=[];
 const $=s=>document.querySelector(s);
 const source=()=>JSON.stringify(window.ArySqlSource?.getSelection()||{});
 const date=()=>$('#fecha')?.value||'';
 const fmt=n=>Number(n).toLocaleString('es-MX',{style:'currency',currency:'MXN'});
 const el=(tag,text)=>{const e=document.createElement(tag); if(text!==undefined)e.textContent=text;return e};
 const style=el('style');style.textContent='.ary-xml-btn,.ary-pipa-notas{padding:4px 8px!important;font-size:11px!important;min-width:0!important;background:#e7eef9!important;color:#173b69!important;border:1px solid #b9c9de!important;border-radius:6px!important;cursor:pointer}.documentos-compra-wrap{display:flex!important;gap:5px!important;width:auto!important;justify-content:center!important}.ary-compras-dialog{border:1px solid #d5dce5;border-radius:16px;width:min(640px,94vw);max-height:85vh;overflow:auto;padding:24px;color:#172033;background:#fff;box-shadow:0 20px 80px #17203340}.ary-compras-dialog::backdrop{background:#17203380}.ary-compras-dialog input{max-width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:7px;margin:5px 0}.ary-compras-dialog button{padding:8px 12px;margin:4px;border:1px solid #a7b8ca;border-radius:7px;background:#f0f5fa;color:#172033;cursor:pointer}.ary-compras-dialog .primary{background:#187444;color:white;border-color:#187444}.ary-compras-dialog p{margin:8px 0}.ary-compras-dialog .error{color:#b91c1c}.ary-compras-dialog .note{display:flex;gap:8px;flex-wrap:wrap;align-items:center}';
 document.head.append(style);
 async function json(url,opts={},central=false){const fetcher=central&&window.ArySqlSource?.nativeFetch||window.fetch.bind(window);const r=await fetcher(url,opts);const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.message||'No se pudo completar la operación');return j}
 const post=(url,body,central=false)=>json(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},central);
 function dialog(title){const d=el('dialog');d.className='ary-compras-dialog';d.append(el('h2',title));const close=el('button','Cerrar');close.type='button';close.onclick=()=>d.close();d.append(close);d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();return d}
 function refresh(){document.querySelectorAll('[data-xml-compra]').forEach(b=>{const r=b.closest('tr');const n=pending.filter(x=>x.source===source()&&x.fecha_inventario===date()&&x.id_estacion===Number(r.dataset.idEstacion)&&x.id_producto===Number(r.dataset.idProducto)).length;b.textContent=n?'XML ('+n+')':'XML'})}
 window.AryComprasXML={
   items(fecha){if(pending.some(x=>x.source!==source()||x.fecha_inventario!==fecha))throw Error('Hay XML pendientes de otra fecha/base. Vuelve a su selección y guarda antes de continuar.');return pending.map(({source,preview,...x})=>x)},
   limpiar(items){for(const item of items){const i=pending.findIndex(x=>x.xml===item.xml&&x.id_estacion===item.id_estacion&&x.id_producto===item.id_producto&&JSON.stringify(x.movimientos)===JSON.stringify(item.movimientos));if(i>=0)pending.splice(i,1)}refresh()}
 };
 window.addEventListener('beforeunload',e=>{if(pending.length){e.preventDefault();e.returnValue=''}});
 async function abrirXML(button){
   const r=button.closest('tr'),id_estacion=Number(r.dataset.idEstacion),id_producto=Number(r.dataset.idProducto),fecha_inventario=date(),src=source();
   const d=dialog('Facturas XML · '+r.querySelector('.producto')?.textContent.trim());
   d.append(el('p','Fecha de inventario: '+fecha_inventario+'. Selecciona los movimientos y elige el XML. Se guarda automáticamente. Los movimientos deben estar guardados en Inventarios.'));
   const movement=el('fieldset');movement.style.cssText='border:1px solid #dbe3ed;border-radius:8px;padding:10px;margin:8px 0';movement.append(el('legend','Movimientos de compra'));
   const disponibles=window.AryComprasXML.movimientos?.(id_estacion,id_producto)||[];
   const slots=new Map();
   for(const m of disponibles){
    const group=el('div'),label=el('label');label.style.cssText='display:flex;align-items:center;gap:8px;margin:3px 0';
    const check=el('input');check.type='checkbox';check.value=m.etiqueta;check.checked=disponibles.length===1;
    label.append(check,document.createTextNode(m.etiqueta+' · '+Number(m.litros).toLocaleString('es-MX')+' L'));const details=el('div');details.style.marginLeft='28px';group.append(label,details);movement.append(group);slots.set(m.etiqueta,details);
   }
   if(!disponibles.length)movement.append(el('p','Primero captura y guarda los litros de compra en Inventarios.'));
   const selected=()=>Array.from(movement.querySelectorAll('input:checked'),x=>x.value);
   const file=el('input');file.type='file';file.accept='.xml,application/xml,text/xml';file.multiple=true;file.setAttribute('aria-label','Facturas XML');
   const msg=el('p');msg.setAttribute('role','status');const orphans=el('div');d.append(movement,file,msg,orphans);
   const sameContext=()=>{if(src!==source()||fecha_inventario!==date())throw Error('Cambió la fecha o base; cierra y vuelve a abrir el diálogo')};
   async function load(){
    sameContext();const rows=await json('/api/facturas/asociadas?'+new URLSearchParams({fecha:fecha_inventario,estacion:id_estacion,producto:id_producto}));
    for(const slot of slots.values())slot.replaceChildren();orphans.replaceChildren();
    for(const x of rows)for(const mov of x.movimientos){
     const holder=slots.get(mov)||orphans;const line=el('div');line.className='note';
     line.append(el('span',(slots.has(mov)?'':mov+' · ')+x.folio+' · '+Number(x.litros_factura).toLocaleString('es-MX')+' L · '+fmt(x.total)));
     const remove=el('button','Quitar');remove.type='button';remove.onclick=async()=>{remove.disabled=true;try{sameContext();await post('/api/facturas/quitar-movimiento',{id_factura:x.id_factura,fecha:fecha_inventario,estacion:id_estacion,producto:id_producto,movimiento:mov});await load();msg.className='';msg.textContent='Asociación quitada.'}catch(e){msg.className='error';msg.textContent=e.message;remove.disabled=false}};line.append(remove);holder.append(line);
    }
   }
   file.onchange=async()=>{file.disabled=true;msg.className='';msg.textContent='Guardando XML…';let count=0;try{
    sameContext();const movimientos=selected();if(!movimientos.length)throw Error('Selecciona al menos un movimiento antes de elegir el XML.');
    for(const f of file.files){sameContext();if(f.size>500000)throw Error('XML demasiado grande: '+f.name);const xml=await f.text();sameContext();await post('/api/facturas/asociar',{id_estacion,id_producto,fecha_inventario,movimientos,xml});count++;}
    await load();msg.textContent=count===1?'XML guardado.':count+' XML guardados.';
   }catch(e){msg.className='error';msg.textContent=(count?count+' XML guardado(s). ':'')+e.message;try{await load()}catch{}}finally{file.value='';file.disabled=false}};
   load().catch(e=>{msg.className='error';msg.textContent=e.message});
 }
 async function abrirNotas(button){
   const id=Number(button.dataset.pipaImporte);if(!id)return;const d=dialog('Importe y notas del movimiento #'+id);const msg=el('p','Cargando…');msg.className='error';d.append(msg);
   try{const data=await json('/api/pipas/importes/'+id,{},true);msg.textContent='';const importe=el('input');importe.type='number';importe.min='0';importe.step='0.01';importe.placeholder='Importe original';importe.value=data.importe??'';importe.setAttribute('aria-label','Importe original');
   const history=el('div'),draft=el('div'),sum=el('p'),add=el('button','+ Agregar nota'),save=el('button','Guardar importe y notas');save.className='primary';
   d.append(el('p','Importe original (MXN)'),importe,el('h3','Notas guardadas'),history,el('h3','Nuevas notas'),draft,add,sum,save);
   for(const n of data.notas)history.append(el('p',n.concepto+' · −'+fmt(n.importe)));
   if(!data.notas.length)history.append(el('p','Sin notas.'));
   function update(){const total=data.notas.reduce((s,n)=>s+Number(n.importe),0)+Array.from(draft.querySelectorAll('[data-amount]')).reduce((s,n)=>s+(Number(n.value)||0),0);sum.textContent='Descuentos: '+fmt(total)+' | Neto: '+(importe.value===''?'—':fmt(Number(importe.value)-total))}
   importe.oninput=update;add.onclick=()=>{const row=el('div');row.className='note';const concepto=el('input');concepto.placeholder='Concepto / referencia';concepto.maxLength=300;concepto.dataset.concept='1';const amount=el('input');amount.type='number';amount.min='.01';amount.step='.01';amount.placeholder='Importe nota';amount.dataset.amount='1';amount.oninput=update;const del=el('button','Quitar');del.onclick=()=>{row.remove();update()};row.append(concepto,amount,del);draft.append(row);concepto.focus();update()};
   save.onclick=async()=>{save.disabled=true;try{if(importe.value==='')throw Error('Captura el importe original');const notas=Array.from(draft.children).map(r=>({concepto:r.querySelector('[data-concept]').value,importe:Number(r.querySelector('[data-amount]').value)}));await post('/api/pipas/importes/'+id,{importe:Number(importe.value),notas},true);d.close()}catch(e){msg.textContent=e.message;save.disabled=false}};update();
   }catch(e){msg.textContent=e.message}
 }
 document.addEventListener('click',e=>{const b=e.target.closest('[data-xml-compra],[data-pipa-importe]');if(!b)return;e.preventDefault();e.stopPropagation();if(b.hasAttribute('data-xml-compra'))abrirXML(b);else abrirNotas(b)},true);
})();

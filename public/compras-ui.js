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
   const r=button.closest('tr'), id_estacion=Number(r.dataset.idEstacion),id_producto=Number(r.dataset.idProducto),fecha_inventario=date(),src=source();
   const d=dialog('Facturas XML · '+r.querySelector('.producto')?.textContent.trim());
   d.append(el('p','Fecha de inventario: '+fecha_inventario+'. Selecciona uno o varios movimientos de compra por XML. Los XML se guardan al pulsar Guardar en Inventarios.'));
   const movement=el('fieldset');movement.style.cssText='border:1px solid #dbe3ed;border-radius:8px;padding:10px;margin:8px 0';
   movement.append(el('legend','Movimientos de compra'));
   const disponibles=window.AryComprasXML.movimientos?.(id_estacion,id_producto)||[];
   for(const m of disponibles){const label=el('label');label.style.cssText='display:flex;align-items:center;gap:8px;margin:3px 0';const check=el('input');check.type='checkbox';check.value=m.etiqueta;check.checked=disponibles.length===1;label.append(check,document.createTextNode(m.etiqueta+' · '+Number(m.litros).toLocaleString('es-MX')+' L'));movement.append(label);}
   if(!disponibles.length)movement.append(el('p','Primero captura los litros de compra en Inventarios.'));
   const selected=()=>Array.from(movement.querySelectorAll('input:checked'),x=>x.value);
   const file=el('input');file.type='file';file.accept='.xml,application/xml,text/xml';file.multiple=true;file.setAttribute('aria-label','Facturas XML');
   const add=el('button','Validar y agregar');add.className='primary';const msg=el('p');msg.className='error';const list=el('div');d.append(movement,file,add,msg,list);
   const saved=el('div');d.append(el('h3','Facturas guardadas'),saved);
   json('/api/facturas/asociadas?'+new URLSearchParams({fecha:fecha_inventario,estacion:id_estacion,producto:id_producto})).then(rows=>{if(!rows.length)saved.append(el('p','Sin facturas guardadas.'));for(const x of rows)saved.append(el('p',x.movimientos.join(' + ')+' · '+x.folio+' · '+x.litros_factura+' L · '+fmt(x.total)))}).catch(e=>{saved.textContent=e.message});
   function show(){list.replaceChildren();for(const x of pending.filter(x=>x.source===src&&x.fecha_inventario===fecha_inventario&&x.id_estacion===id_estacion&&x.id_producto===id_producto)){const line=el('p',x.movimientos.join(' + ')+' · '+x.preview.folio+' · '+x.preview.litros_factura+' L · '+fmt(x.preview.total)+' ');const del=el('button','Quitar');del.onclick=()=>{pending.splice(pending.indexOf(x),1);show();refresh()};line.append(del);list.append(line)}}
   add.onclick=async()=>{add.disabled=true;msg.textContent='';try{if(src!==source()||fecha_inventario!==date())throw Error('Cambió la fecha o base; vuelve a abrir el diálogo');if(!file.files.length)throw Error('Selecciona XML');const movimientos=selected();if(!movimientos.length)throw Error('Selecciona al menos un movimiento');for(const f of file.files){if(f.size>500000)throw Error('XML demasiado grande: '+f.name);if(pending.length>=30)throw Error('Máximo 30 XML por guardado');const xml=await f.text();const item={id_estacion,id_producto,fecha_inventario,movimientos,xml};const preview=await post('/api/facturas/preview',item);const prior=pending.find(x=>x.preview.uuid.toLowerCase()===preview.uuid.toLowerCase());if(prior){if(prior.source!==src||prior.fecha_inventario!==fecha_inventario||prior.id_estacion!==id_estacion||prior.id_producto!==id_producto||prior.xml!==xml)throw Error('UUID ya agregado con otros datos: '+preview.folio);prior.movimientos=[...new Set([...prior.movimientos,...movimientos])];}else pending.push({...item,source:src,preview});show();refresh()}file.value='';msg.textContent='Validación correcta. Pendiente de guardar.'}catch(e){msg.textContent=e.message}finally{add.disabled=false}};
   show();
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

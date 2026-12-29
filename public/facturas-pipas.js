'use strict'
const LOGO_SRC='/imagenes/ary.logo.png'
function notify(text){document.getElementById('message').textContent=text}
function crearMenuLateral() {
  if (document.querySelector('#menuLateralInventarios')) return

  const css = document.createElement('style')
  css.textContent = `
    :root {
      --ary-menu-w-cerrado: 78px;
      --ary-menu-w-abierto: 335px;
      --ary-menu-borde: #dbe5f0;
      --ary-menu-texto: #0f172a;
      --ary-menu-muted: #64748b;
      --ary-menu-azul: #2563eb;
      --ary-menu-cielo: #0ea5e9;
    }

    body {
      padding-left: var(--ary-menu-w-cerrado);
      transition: padding-left .25s ease;
      overflow-x: hidden;
    }

    body.ary-menu-fijo {
      padding-left: var(--ary-menu-w-abierto);
    }

    .ary-sidebar {
      position: fixed;
      top: 0;
      left: 0;
      z-index: 9999;
      width: var(--ary-menu-w-cerrado);
      min-width: var(--ary-menu-w-cerrado);
      height: 100vh;
      background: linear-gradient(180deg, #ffffff 0%, #f8fbff 52%, #eef6ff 100%);
      color: var(--ary-menu-texto);
      box-shadow: 18px 0 45px rgba(15, 23, 42, .18);
      overflow-x: hidden;
      overflow-y: auto;
      transition: width .25s ease, box-shadow .25s ease;
      display: flex;
      flex-direction: column;
      border-right: 1px solid var(--ary-menu-borde);
    }

    .ary-sidebar:hover,
    body.ary-menu-fijo .ary-sidebar {
      width: var(--ary-menu-w-abierto);
      min-width: var(--ary-menu-w-abierto);
      box-shadow: 22px 0 55px rgba(15, 23, 42, .20);
    }

    .ary-sidebar-header {
      min-height: 86px;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px 12px;
      border-bottom: 1px solid var(--ary-menu-borde);
      background: rgba(255, 255, 255, .92);
    }

    .ary-sidebar-logo {
      width: 46px;
      height: 46px;
      border-radius: 16px;
      background: linear-gradient(135deg, #fff7ed, #eff6ff);
      display: grid;
      place-items: center;
      flex: 0 0 auto;
      overflow: hidden;
      box-shadow: inset 0 0 0 1px #dbe5f0, 0 10px 22px rgba(15, 23, 42, .10);
    }

    .ary-sidebar-logo img {
      width: 38px;
      height: 38px;
      object-fit: contain;
    }

    .ary-sidebar-brand {
      width: 150px;
      min-width: 0;
      opacity: 0;
      transform: translateX(-8px);
      transition: opacity .2s ease, transform .2s ease;
      white-space: nowrap;
    }

    .ary-sidebar:hover .ary-sidebar-brand,
    body.ary-menu-fijo .ary-sidebar-brand {
      opacity: 1;
      transform: translateX(0);
    }

    .ary-sidebar-brand strong {
      display: block;
      font-size: 15px;
      letter-spacing: .12em;
      color: #0f172a;
    }

    .ary-sidebar-brand span {
      display: block;
      margin-top: 3px;
      font-size: 12px;
      color: var(--ary-menu-muted);
    }

    .ary-sidebar-pin {
      width: 38px;
      height: 38px;
      border: 1px solid #dbe5f0;
      border-radius: 14px;
      background: #ffffff;
      color: #1e3a8a;
      cursor: pointer;
      margin-left: 0;
      display: grid;
      place-items: center;
      opacity: 0;
      transform: scale(.9);
      transition: opacity .2s ease, transform .2s ease, background .2s ease, color .2s ease;
      flex: 0 0 auto;
      box-shadow: 0 8px 18px rgba(15, 23, 42, .08);
    }

    .ary-sidebar:hover .ary-sidebar-pin,
    body.ary-menu-fijo .ary-sidebar-pin {
      opacity: 1;
      transform: scale(1);
    }

    .ary-sidebar-pin:hover {
      background: #eff6ff;
      color: #1d4ed8;
    }

    body.ary-menu-fijo .ary-sidebar-pin {
      background: linear-gradient(135deg, var(--ary-menu-azul), var(--ary-menu-cielo));
      color: #ffffff;
      border-color: transparent;
    }

    .ary-sidebar-nav {
      padding: 16px 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: 1;
    }

    .ary-sidebar-link {
      min-height: 54px;
      border-radius: 18px;
      color: #334155;
      text-decoration: none;
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 0 14px;
      position: relative;
      transition: background .18s ease, color .18s ease, transform .18s ease, box-shadow .18s ease;
      outline: none;
      border: 1px solid transparent;
    }

    .ary-sidebar-link:hover {
      background: #f1f7ff;
      color: #0f172a;
      transform: translateX(2px);
      border-color: #dbeafe;
      box-shadow: 0 10px 22px rgba(15, 23, 42, .07);
    }

    .ary-sidebar-link.active {
      background: linear-gradient(135deg, var(--ary-menu-azul), var(--ary-menu-cielo));
      color: #ffffff;
      box-shadow: 0 14px 30px rgba(37, 99, 235, .30);
      border-color: transparent;
    }

    .ary-sidebar-icon {
      width: 32px;
      height: 32px;
      display: grid;
      place-items: center;
      font-size: 20px;
      flex: 0 0 32px;
      border-radius: 12px;
      background: #eef6ff;
      box-shadow: inset 0 0 0 1px #dbeafe;
    }

    .ary-sidebar-link.active .ary-sidebar-icon {
      background: rgba(255, 255, 255, .20);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .25);
    }

    .ary-sidebar-text {
      width: 150px;
      min-width: 0;
      opacity: 0;
      transform: translateX(-8px);
      transition: opacity .2s ease, transform .2s ease;
      white-space: nowrap;
      font-weight: 700;
      font-size: 14px;
    }

    .ary-sidebar:hover .ary-sidebar-text,
    body.ary-menu-fijo .ary-sidebar-text {
      opacity: 1;
      transform: translateX(0);
    }

    .ary-sidebar-badge {
      margin-left: auto;
      width: 74px;
      min-width: 74px;
      text-align: center;
      font-size: 10px;
      color: #1d4ed8;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 5px 6px;
      border-radius: 999px;
      opacity: 0;
      transition: opacity .2s ease;
      white-space: nowrap;
    }

    .ary-sidebar-link.active .ary-sidebar-badge {
      color: #ffffff;
      background: rgba(255, 255, 255, .18);
      border-color: rgba(255, 255, 255, .28);
    }

    .ary-sidebar:hover .ary-sidebar-badge,
    body.ary-menu-fijo .ary-sidebar-badge {
      opacity: 1;
    }

    .ary-sidebar-footer {
      padding: 14px;
      border-top: 1px solid var(--ary-menu-borde);
      color: var(--ary-menu-muted);
      font-size: 12px;
      white-space: nowrap;
      opacity: 0;
      transform: translateX(-8px);
      transition: opacity .2s ease, transform .2s ease;
      background: rgba(255, 255, 255, .86);
    }

    .ary-sidebar:hover .ary-sidebar-footer,
    body.ary-menu-fijo .ary-sidebar-footer {
      opacity: 1;
      transform: translateX(0);
    }

    @media (max-width: 760px) {
      body,
      body.ary-menu-fijo {
        padding-left: 0;
      }

      .ary-sidebar {
        width: 72px;
        transform: translateX(-100%);
      }

      body.ary-menu-mobile .ary-sidebar {
        transform: translateX(0);
        width: var(--ary-menu-w-abierto);
      }

      .ary-mobile-menu-btn {
        display: grid !important;
      }
    }

    .ary-mobile-menu-btn {
      position: fixed;
      left: 14px;
      bottom: 14px;
      z-index: 10000;
      width: 52px;
      height: 52px;
      border: 0;
      border-radius: 18px;
      color: #ffffff;
      background: linear-gradient(135deg, var(--ary-menu-azul), var(--ary-menu-cielo));
      box-shadow: 0 14px 34px rgba(37, 99, 235, .32);
      cursor: pointer;
      display: none;
      place-items: center;
      font-size: 25px;
    }
  `

  document.head.appendChild(css)

  const menu = document.createElement('aside')
  menu.id = 'menuLateralInventarios'
  menu.className = 'ary-sidebar'
  menu.innerHTML = `
    <div class="ary-sidebar-header">
      <div class="ary-sidebar-logo">
        <img src="${LOGO_SRC}" alt="ARY">
      </div>
      <div class="ary-sidebar-brand">
        <strong>ARY</strong>
        <span>Panel de control</span>
      </div>
      <button class="ary-sidebar-pin" type="button" data-menu-pin aria-label="Fijar menú">📌</button>
    </div>
    <nav class="ary-sidebar-nav" aria-label="Menú principal">
      <a class="ary-sidebar-link" href="/index.html" data-menu-link="index.html">
        <span class="ary-sidebar-icon">⛽</span>
        <span class="ary-sidebar-text">Inventarios</span>
      </a>
      <a class="ary-sidebar-link" href="/pipas.html" data-menu-link="pipas.html">
        <span class="ary-sidebar-icon">🚛</span>
        <span class="ary-sidebar-text">Programación de Pipas</span>
      </a>

      <a class="ary-sidebar-link" href="/Costos.html" data-menu-link="Costos.html">
        <span class="ary-sidebar-icon">💲</span>
        <span class="ary-sidebar-text">Costos Promedio</span>
      </a>
      <a class="ary-sidebar-link" href="/facturas-pipas.html" data-menu-link="facturas-pipas.html">
        <span class="ary-sidebar-icon">🧾</span>
        <span class="ary-sidebar-text">Facturas Pipas</span>
      </a>
      <a class="ary-sidebar-link" href="/reportes.html" data-menu-link="reportes.html"><span class="ary-sidebar-icon">▤</span><span class="ary-sidebar-text">Reportes</span></a>
      <a class="ary-sidebar-link" href="/ayuda.html" data-proximo="1">
        <span class="ary-sidebar-icon">❔</span>
        <span class="ary-sidebar-text">Ayuda</span>
      </a>
    </nav>
    <div class="ary-sidebar-footer">Inventarios de Combustible</div>
  `

  const mobile = document.createElement('button')
  mobile.className = 'ary-mobile-menu-btn'
  mobile.type = 'button'
  mobile.textContent = '☰'

  document.body.prepend(menu)
  document.body.appendChild(mobile)

  const fijado = localStorage.getItem('aryMenuFijo') === '1'

  if (fijado) {
    document.body.classList.add('ary-menu-fijo')
  }

  const ruta = location.pathname.split('/').pop() || 'index.html'

  menu.querySelectorAll('.ary-sidebar-link').forEach(link => {
    const href = link.getAttribute('href') || ''
    const archivo = href.split('/').pop() || 'index.html'

    if (archivo === ruta || (ruta === '' && archivo === 'index.html')) {
      link.classList.add('active')
    }

    link.addEventListener('click', event => {
      if (!link.dataset.proximo) return
      event.preventDefault()
      notify('Módulo próximamente disponible')
    })
  })

  menu.querySelector('[data-menu-pin]').addEventListener('click', () => {
    document.body.classList.toggle('ary-menu-fijo')
    localStorage.setItem('aryMenuFijo', document.body.classList.contains('ary-menu-fijo') ? '1' : '0')
  })

  mobile.addEventListener('click', () => {
    document.body.classList.toggle('ary-menu-mobile')
  })

  document.addEventListener('click', event => {
    if (!document.body.classList.contains('ary-menu-mobile')) return
    if (event.target.closest('.ary-sidebar') || event.target.closest('.ary-mobile-menu-btn')) return
    document.body.classList.remove('ary-menu-mobile')
  })
}

crearMenuLateral()
const $=id=>document.getElementById(id)
const source=window.ArySqlSource.getSelection()
const headers=source.server?{'X-SQL-Server':source.server,...(source.database?{'X-SQL-Database':source.database}:{})}:{}
async function api(path,options={}){
 const r=await window.ArySqlSource.nativeFetch(path,{...options,cache:'no-store',headers:{...headers,...options.headers}})
 const data=await r.json();if(!r.ok||!data.ok)throw Error(data.message||'Error de consulta');return data
}
const money=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'})
const qty=new Intl.NumberFormat('es-MX',{maximumFractionDigits:3})
const unit=new Intl.NumberFormat('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2})
function today(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Monterrey',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}
function finPeriodo(s){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+14);return d.toISOString().slice(0,10)}
function dateLabel(s){return s?s.slice(0,10).split('-').reverse().join('/'):'—'}
let rows=[],historyRows=[],stations=[],view='pending',selection=new Set(),busy=false,loaded=false,historyLoaded=false,historyRange=null,appliedDates={desde:'',hasta:''}
const key=r=>r.id_inventario+':'+r.etiqueta+':'+r.id_detalle_precio
const payable=r=>r.estado==='Pendiente'&&!r.ambiguo&&Number(r.litros)>0
const complementable=r=>r.estado==='Pagada'&&Boolean(r.complemento_pendiente)
const selectable=r=>complementosHabilitados&&(payable(r)||complementable(r))
const importeNeto=r=>Number(r.importe_neto??r.importe)
const totalOf=list=>list.reduce((a,r)=>a+Math.round(importeNeto(r)*10000),0)/10000
let notasHabilitadas=false,complementosHabilitados=false
function msg(text,error=false){$('message').textContent=text;$('message').className=error?'error':''}
function visible(){return (view==='history'?historyRows:rows.filter(r=>r.estado==='Pendiente'||complementable(r))).filter(r=>(!$('station').value||String(r.id_estacion)===$('station').value)&&(view!=='history'||!$('status').value||r.estado===$('status').value))}
function el(tag,value,cls){const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n}
function days(s){return Math.round((Date.parse(s+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000)}
function sync(){
 const eligible=visible().filter(selectable),selected=eligible.filter(r=>selection.has(key(r)))
 const paidCount=selected.filter(payable).length,complementCount=selected.filter(complementable).length
 $('markPaid').textContent='Marcar pagadas ('+paidCount+')';$('markPaid').disabled=busy||!paidCount
 $('pay').textContent='Complemento de pago ('+complementCount+')';$('pay').disabled=busy||!complementCount
 $('all').disabled=busy||!eligible.length;$('all').checked=eligible.length>0&&eligible.every(r=>selection.has(key(r)));$('all').indeterminate=selected.length>0&&!$('all').checked
 for(const id of ['refresh','pending','history','search','clearDates','from','to','station','status'])$(id).disabled=busy
}
function celdaImporte(r){
 const td=el('td',undefined,'num'), wrap=el('div',undefined,'fp-importe-wrap')
 wrap.append(el('strong',money.format(importeNeto(r))))
 if(notasHabilitadas&&(payable(r)||(r.notas||[]).length)){
  const b=el('button',payable(r)?'+ Nota':'Ver notas','fp-note-btn');b.type='button';b.disabled=busy;b.onclick=()=>abrirNotas(r);wrap.append(b)
 }
 td.append(wrap)
 if((r.notas||[]).length)td.append(el('small','Original: '+money.format(r.importe)+' · '+r.notas.length+' nota(s)','fp-note-summary'))
 return td
}
function abrirNotas(r){
 const d=el('dialog',undefined,'fp-notes-dialog'),saved=r.notas||[],draft=el('div'),summary=el('p'),message=el('p',undefined,'error'),add=el('button','+ Agregar nota'),save=el('button','Guardar notas'),close=el('button','Cerrar')
 d.append(el('h2','Notas · '+r.nombre_producto+' '+r.etiqueta),el('p','Importe original: '+money.format(r.importe)))
 saved.forEach((n,i)=>d.append(el('p','Nota '+(i+1)+' · −'+money.format(n.importe))))
 d.append(draft,summary,message,close)
 const calc=()=>{const total=[...draft.querySelectorAll('input[data-amount]')].reduce((s,x)=>s+(Number(x.value)||0),0);summary.textContent='Importe neto: '+money.format(importeNeto(r)-total)}
 const nueva=()=>{const line=el('div',undefined,'fp-note-line'),amount=el('input'),del=el('button','Quitar');amount.type='number';amount.step='0.01';amount.min='0.01';amount.placeholder='Importe de la nota';amount.setAttribute('aria-label','Importe de la nota');amount.dataset.amount='1';amount.oninput=calc;del.onclick=()=>{line.remove();calc()};line.append(amount,del);draft.append(line);calc()}
 if(payable(r)){d.append(add,save);add.onclick=nueva;nueva();save.onclick=async()=>{save.disabled=true;close.disabled=true;add.disabled=true;try{const notas=[...draft.children].map(x=>({importe:Number(x.querySelector('[data-amount]').value)}));await api('/api/facturas-pipas/notas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({movimiento:{id_inventario:r.id_inventario,etiqueta:r.etiqueta,importe:Number(r.importe),litros:Number(r.litros),fecha_emision:r.fecha_emision},notas})});d.close();await load();msg('Notas guardadas. Importe actualizado.')}catch(e){message.textContent=e.message;save.disabled=false;close.disabled=false;add.disabled=false}}}
 close.onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);calc();d.showModal()
}
function render(){
 const list=visible(),groups=new Map(),ready=view==='history'?historyLoaded:loaded
 const outstanding=rows.filter(r=>r.estado==='Pendiente')
 if(view==='pending'&&loaded)for(const station of stations){if(!$('station').value||String(station.id_estacion)===$('station').value)groups.set(station.id_estacion,[])}
 for(const r of list){if(!groups.has(r.id_estacion))groups.set(r.id_estacion,[]);groups.get(r.id_estacion).push(r)}
 $('tables').replaceChildren()
 for(const [id,group] of [...groups].sort((a,b)=>a[0]-b[0])){
  const station=stations.find(s=>s.id_estacion===id),credit=station?.credito
  const card=el('article',undefined,'station-card'),head=el('header',undefined,'station-head'),identity=el('div',undefined,'station-identity')
  identity.append(el('h2',station?.nombre_estacion||group[0]?.nombre_estacion||String(id)),el('span',credit==null?'Crédito sin configurar':'Monto de crédito: '+money.format(credit),'credit-limit'))
  const available=credit==null||!loaded?null:credit-totalOf(outstanding.filter(r=>r.id_estacion===id))
  const availableBox=el('div',undefined,'credit-available')
  availableBox.append(el('small','Crédito disponible actual del control'),el('strong',available==null?'—':money.format(available),available!=null&&available<0?'negative':''))
  head.append(identity,availableBox)
  const scroll=el('div',undefined,'scroll'),table=el('table'),thead=el('thead'),tr=el('tr')
  const cols=[...(view==='pending'?['✓']:[]),'F. emisión','F. vencimiento','Producto','Litros','Precio / L','Importe','Estado',...(view==='history'?['F. pago','F. complemento']:[])]
  table.className='invoice-table '+(view==='history'?'history-table':'pending-table')
  cols.forEach(c=>{const h=el('th',c);h.scope='col';tr.append(h)});thead.append(tr);table.append(thead)
  const body=el('tbody')
  for(const r of group){
   const line=el('tr')
   if(r.estado==='Pagada')line.classList.add('invoice-paid')
   if(view==='pending'){
    const td=el('td'),check=el('input');check.type='checkbox';check.checked=selection.has(key(r));check.disabled=busy||!selectable(r);check.setAttribute('aria-label','Seleccionar '+r.nombre_producto+' '+r.etiqueta)
    line.classList.toggle('invoice-selected',check.checked)
    check.onchange=()=>{if(check.checked)selection.add(key(r));else selection.delete(key(r));line.classList.toggle('invoice-selected',check.checked);sync()};td.append(check);line.append(td)
   }
   line.append(el('td',dateLabel(r.fecha_emision)),el('td',dateLabel(r.fecha_vencimiento)),el('td',r.nombre_producto),el('td',Number(r.litros)>0?qty.format(r.litros):'Sin litros','num'),el('td',r.precio_por_litro==null?'—':'$'+unit.format(r.precio_por_litro),'num'),celdaImporte(r))
   const state=el('td'),d=view==='pending'?days(r.fecha_vencimiento):null
   const label=r.estado==='Pagada'?'Pagada':r.estado==='Sin seguimiento'?'Sin seguimiento':r.ambiguo?'Revisar datos':d===null?'Pendiente':d<0?'Vencida':d===0?'Vence hoy':d<=3?'Próxima a vencer':'Pendiente'
   const style=r.estado==='Pagada'?'paid':r.estado==='Sin seguimiento'?'':r.ambiguo?'late':d===null?'':d<0?'late':d<=3?'soon':''
   if(view==='pending'&&(payable(r)||complementable(r))&&complementosHabilitados){
    const select=el('select',undefined,'pill fp-state-select '+style)
    select.setAttribute('aria-label','Estado de '+r.nombre_producto+' '+r.etiqueta)
    select.add(new Option(label,'actual'));select.add(new Option(complementable(r)?'Quitar estado de pagada':'Pagada',complementable(r)?'desmarcar-pagadas':'pagadas'));select.disabled=busy
    select.onchange=()=>{const accion=select.value;select.value='actual';if(accion!=='actual')registrar([r],accion,false)}
    state.append(select)
   }else state.append(el('span',label,'pill '+style))
   if(r.estado==='Pagada')state.append(el('small',r.complemento_pendiente?'Pendiente de complemento':r.fecha_complemento?'Complemento registrado':'Registro anterior','fp-complement-status'))
   line.append(state)
   if(view==='history')line.append(el('td',r.fecha_pago?dateLabel(r.fecha_pago)+' '+r.fecha_pago.slice(11,16):'—'),el('td',r.fecha_complemento?dateLabel(r.fecha_complemento)+' '+r.fecha_complemento.slice(11,16):'—'))
   body.append(line)
  }
  if(!group.length){const empty=el('tr'),td=el('td','Sin facturas pendientes','empty');td.colSpan=cols.length;empty.append(td);body.append(empty)}
  table.append(body);scroll.append(table)
  const footer=el('footer',undefined,'station-total')
  if(view==='pending'){
   const waiting=group.filter(complementable)
   if(waiting.length)footer.append(el('span','Pagadas sin complemento: '+waiting.length+' · '+money.format(totalOf(waiting)),'complement-total'))
   footer.append(el('span','Total facturas sin pagar'),el('strong',money.format(totalOf(group.filter(r=>r.estado==='Pendiente')))))
  }else footer.append(el('span','Total facturas consultadas'),el('strong',money.format(totalOf(group))))
  card.append(head,scroll,footer)
  if(view==='history'&&historyLoaded&&historyRange?.hasta&&credit!=null){
   const period=historyRows.filter(r=>r.id_estacion===id)
   const unpaid=period.filter(r=>r.estado==='Pendiente'||r.estado==='Sin seguimiento')
   const unknown=unpaid.some(r=>r.estado==='Sin seguimiento')
   const box=el('div',undefined,'period-credit')
   box.append(el('span','Importe del periodo sin pago registrado: '+money.format(totalOf(unpaid))),el('strong',(unknown?'Crédito estimado del periodo: ':'Crédito considerando solo este periodo: ')+money.format(credit-totalOf(unpaid))))
   if(unknown)box.append(el('small','Incluye facturas anteriores al inicio del control: su estado de pago no está confirmado. No representa el crédito real.'))
   card.append(box)
  }
  $('tables').append(card)
 }
 if(ready&&!groups.size)$('tables').append(el('p','No hay facturas para los filtros seleccionados.'));sync()
}
function setView(v){
 if(busy)return
 view=v;selection.clear();$('pending').classList.toggle('active',v==='pending');$('history').classList.toggle('active',v==='history');$('pending').setAttribute('aria-pressed',v==='pending');$('history').setAttribute('aria-pressed',v==='history');$('statusWrap').hidden=v!=='history';$('paymentTools').hidden=v!=='pending';$('dateTools').hidden=false;render()
 if(v==='history')load()
}
async function load(){
 if(busy)return;busy=true;selection.clear();sync();msg('Consultando inventarios…')
 try{
  const data=await api('/api/facturas-pipas');rows=data.rows;stations=data.estaciones||[];notasHabilitadas=Boolean(data.notas_habilitadas);complementosHabilitados=Boolean(data.complementos_habilitados);loaded=true
  const old=$('station').value
  $('station').replaceChildren(new Option('Todas las estaciones',''))
  for(const s of stations)$('station').add(new Option(s.nombre_estacion,String(s.id_estacion)))
  if(stations.some(s=>String(s.id_estacion)===old))$('station').value=old
  if(view==='history'){
   const params='vista=historial&desde='+encodeURIComponent(appliedDates.desde)+'&hasta='+encodeURIComponent(appliedDates.hasta)
   const history=await api('/api/facturas-pipas?'+params.toString());historyRows=history.rows;historyRange=history.rango;historyLoaded=true
  }
  msg(complementosHabilitados?'':'Ejecute la migración SQL de complementos de pago para habilitar el registro de pagos.',!complementosHabilitados)
 }catch(e){if(view==='history'){historyRows=[];historyLoaded=false}else{rows=[];loaded=false}msg(e.message,true)}finally{busy=false;render()}
}
$('pending').onclick=()=>setView('pending');$('history').onclick=()=>setView('history')
for(const id of ['station','status'])$(id).onchange=()=>{selection.clear();render()}
$('search').onclick=()=>{const desde=$('from').value,hasta=$('to').value||(desde?finPeriodo(desde):'');if(desde&&hasta&&desde>hasta){msg('La fecha inicial no puede ser posterior a la final.',true);return}appliedDates={desde,hasta};$('status').value='';historyLoaded=false;historyRows=[];setView('history')}
$('clearDates').onclick=()=>{$('from').value='';$('to').value='';appliedDates={desde:'',hasta:''};if(view==='history'){historyLoaded=false;historyRows=[];load()}else{msg('');render()}}
for(const id of ['from','to'])$(id).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('search').click()}})
$('all').onchange=()=>{selection=new Set($('all').checked?visible().filter(selectable).map(key):[]);render()}
$('refresh').onclick=load
$('markPaid').onclick=()=>registrar(visible().filter(r=>payable(r)&&selection.has(key(r))),'pagadas')
$('pay').onclick=()=>registrar(visible().filter(r=>complementable(r)&&selection.has(key(r))),'complementos')
async function registrar(selected,accion,confirmar=true){
 if(busy||view!=='pending'||!complementosHabilitados||!selected.length)return
 if(selected.length>200){msg('Seleccione como máximo 200 facturas por operación.',true);return}
 const complemento=accion==='complementos',desmarcar=accion==='desmarcar-pagadas'
 const total=money.format(totalOf(selected))
 const pregunta=desmarcar?'¿Quitar el estado de pagada de '+selected.length+' factura(s) por '+total+'? Volverán a estar pendientes y el importe se descontará del crédito disponible.':complemento?'¿Registrar como recibidos los complementos de '+selected.length+' factura(s) por '+total+'? Pasarán a Bitácora.':'¿Marcar '+selected.length+' factura(s) por '+total+' como pagadas? Quedarán pendientes de complemento. Esto no realiza una transferencia.'
 if(confirmar&&!window.confirm(pregunta))return
 busy=true;render();msg(desmarcar?'Quitando marca de pago…':complemento?'Registrando complementos…':'Registrando pagos…')
 try{
  await api('/api/facturas-pipas/'+accion,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({movimientos:selected.map(r=>({id_inventario:r.id_inventario,etiqueta:r.etiqueta,importe:Number(r.importe),importe_neto:importeNeto(r),litros:Number(r.litros),fecha_emision:r.fecha_emision,fecha_pago:r.fecha_pago}))})})
  selection.clear();historyLoaded=false;busy=false;await load()
  if(loaded)msg(desmarcar?'El estado de pagada se quitó. Crédito actualizado.':complemento?'Complementos registrados. Consulte Bitácora.':'Pagos registrados. Pendientes de complemento de pago.')
 }catch(e){busy=false;selection.clear();render();msg(e.message,true)}
}
load()

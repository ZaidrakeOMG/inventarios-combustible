'use strict';
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AryReporteExcel=api;})(typeof window!=='undefined'?window:globalThis,function(){
 const fields=['fecha','folio','nombre_producto','litros_inventario','litros_factura','precio_litro','ieps_reporte','subtotal_reporte','iva','total','uuid'];
 const headers=['Fecha','Folio factura','Producto','Litros Inventario','Litros factura','Precio por litro','IEPS','Subtotal','IVA','Total','Folio Fiscal'];
 const widths=[12.140625,11,13.5703125,21.85546875,18.7109375,15.7109375,17.140625,18.85546875,17.140625,18.85546875,47.28515625];
 const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships',PKG='http://schemas.openxmlformats.org/package/2006/relationships';
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const xml=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const letters='ABCDEFGHIJK';
 function groups(rows){const map=new Map();for(const r of rows){const k=r.nombre_estacion||'Estación';if(!map.has(k))map.set(k,[]);map.get(k).push(r);}return Array.from(map,([name,rows])=>({name,rows}));}
 function movimientosKey(r){return [r.fecha_inventario,r.nombre_producto,r.movimiento].join('|');}
 // Combine only unambiguous, consecutive rows that share the exact inventory association.
 function spans(rows){const result=new Map();for(let i=0;i<rows.length;i++){const r=rows[i];if(r.litros_inventario==null||!r.movimiento)continue;let j=i+1;while(j<rows.length&&rows[j].litros_inventario==null&&movimientosKey(rows[j])===movimientosKey(r))j++;if(j>i+1){result.set(i,j-i);for(let k=i+1;k<j;k++)result.set(k,0);i=j-1;}}return result;}
 function sheetName(name,used){let s=String(name||'Estación').replace(/ARY\s+SUPER\s+SERVICIOS\s*/i,'ARY ').replace(/[\[\]:*?\/\\]/g,' ').trim().replace(/^'+|'+$/g,'')||'Estación';s=s.slice(0,31);let result=s,n=2;while(used.has(result.toLowerCase())){const suffix=' '+n++;result=s.slice(0,31-suffix.length)+suffix;}used.add(result.toLowerCase());return result;}
 const text=(ref,v,style)=>'<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 const num=(ref,v,style)=>v==null||v===''||!Number.isFinite(Number(v))?'<c r="'+ref+'" s="'+style+'"/>':'<c r="'+ref+'" s="'+style+'"><v>'+Number(v)+'</v></c>';
 const formula=(ref,f,cached,style)=>'<c r="'+ref+'" s="'+style+'"><f>'+xml(f)+'</f><v>'+Number(cached||0)+'</v></c>';
 const dateSerial=s=>{const d=Date.parse(String(s).slice(0,10)+'T00:00:00Z');return Number.isFinite(d)?d/86400000+25569:null;};
 function sheet(rows){
  const headerStyles=[1,2,2,2,3,4,5,5,5,5,2],styles=[7,13,13,13,8,9,10,10,10,10,11],merge=spans(rows),m=[];
  let body='<row r="1" ht="20" customHeight="1">'+headers.map((h,i)=>text(letters[i]+'1',h,headerStyles[i])).join('')+'</row>';
  for(let i=0;i<rows.length;i++){
   const r=rows[i],n=i+2;const cells=fields.map((k,j)=>{const ref=letters[j]+n,s=styles[j];if(j===0){const d=dateSerial(r[k]);return d===null?text(ref,r[k],s):num(ref,d,s);}if(j===6)return formula(ref,'J'+n+'-I'+n+'-H'+n,r[k],s);if(j===7)return formula(ref,'I'+n+'/0.16',r[k],s);if([1,2,10].includes(j))return text(ref,r[k],s);return num(ref,r[k],s);});
   body+='<row r="'+n+'">'+cells.join('')+'</row>';if(merge.get(i)>1)m.push('D'+n+':D'+(n+merge.get(i)-1));
  }
  const last=rows.length+2;body+='<row r="'+last+'" ht="17.25" customHeight="1">'+[6,7,8,9].map(j=>formula(letters[j]+last,rows.length?'SUM('+letters[j]+'2:'+letters[j]+(last-1)+')':'0',rows.reduce((s,r)=>s+Number(r[fields[j]]||0),0),12)).join('')+'</row>';
  return decl+'<worksheet xmlns="'+NS+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:K'+last+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16.5"/><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData>'+(m.length?'<mergeCells count="'+m.length+'">'+m.map(v=>'<mergeCell ref="'+v+'"/>').join('')+'</mergeCells>':'')+'<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.25" footer="0.25"/><pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/></worksheet>';
 }
 const border=(style)=>'<'+style+' style="thin"><color rgb="FF000000"/></'+style+'>';
 const xfs=[[0,0,0,0],[14,1,2,1],[0,1,2,1],[3,1,2,1],[164,1,2,1],[165,1,2,1],[0,2,0,0],[14,2,0,0],[3,2,0,0],[164,2,0,0],[165,2,0,0],[0,2,0,0],[165,2,0,2],[0,2,0,0]];
 const font=(name,b)=>'<font>'+(b?'<b/>':'')+'<sz val="11"/><color rgb="FF000000"/><name val="'+name+'"/><family val="2"/></font>';
 const style=decl+'<styleSheet xmlns="'+NS+'"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.000000"/><numFmt numFmtId="165" formatCode="&quot;$&quot;#,##0.00"/></numFmts><fonts count="3">'+font('Aptos Narrow',false)+font('Century Gothic',true)+font('Century Gothic',false)+'</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2AA84"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border>'+['left','right','top','bottom'].map(border).join('')+'<diagonal/></border><border><left/><right/>'+border('top')+'<bottom style="double"><color rgb="FF000000"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="14">'+xfs.map(([n,f,fill,b],i)=>'<xf numFmtId="'+n+'" fontId="'+f+'" fillId="'+fill+'" borderId="'+b+'" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="'+(i===11?'left':'center')+'" vertical="center"/></xf>').join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 function parts(rows){
  const list=groups(rows);if(!list.length)list.push({name:'Compras',rows:[]});
  const used=new Set();const names=list.map(g=>sheetName(g.name,used));
  const p={};
  p['[Content_Types].xml']=decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+list.map((g,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
  p['_rels/.rels']=decl+'<Relationships xmlns="'+PKG+'"><Relationship Id="rId1" Type="'+REL+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  p['xl/workbook.xml']=decl+'<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+names.map((n,i)=>'<sheet name="'+xml(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
  p['xl/_rels/workbook.xml.rels']=decl+'<Relationships xmlns="'+PKG+'">'+list.map((g,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+REL+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(list.length+1)+'" Type="'+REL+'/styles" Target="styles.xml"/></Relationships>';
  p['xl/styles.xml']=style;list.forEach((g,i)=>{p['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(g.rows);});return p;
 }
 // ZIP store method: valid OOXML without third-party libraries or network requests.
 function utf8(s){const a=[];for(const ch of s){const c=ch.codePointAt(0);if(c<128)a.push(c);else if(c<2048)a.push(192|(c>>6),128|(c&63));else if(c<65536)a.push(224|(c>>12),128|((c>>6)&63),128|(c&63));else a.push(240|(c>>18),128|((c>>12)&63),128|((c>>6)&63),128|(c&63));}return Uint8Array.from(a);}
 const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?(0xEDB88320^(n>>>1)):(n>>>1);return n>>>0;});
 function crc32(b){let c=0xFFFFFFFF;for(const n of b)c=crcTable[(c^n)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
 function zip(p){
  let offset=0,centralSize=0;const local=[],central=[];
  const header=(size)=>{const b=new Uint8Array(size),v=new DataView(b.buffer);return {b,u16:(o,n)=>v.setUint16(o,n,true),u32:(o,n)=>v.setUint32(o,n,true)};};
  for(const [name,content] of Object.entries(p)){
   const n=utf8(name),d=utf8(content),crc=crc32(d),l=header(30),c=header(46);l.u32(0,0x04034b50);l.u16(4,20);l.u16(6,0x800);l.u16(12,33);l.u32(14,crc);l.u32(18,d.length);l.u32(22,d.length);l.u16(26,n.length);
   c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,33);c.u32(16,crc);c.u32(20,d.length);c.u32(24,d.length);c.u16(28,n.length);c.u32(42,offset);
   local.push(l.b,n,d);central.push(c.b,n);offset+=30+n.length+d.length;centralSize+=46+n.length;
  }
  const end=header(22),count=Object.keys(p).length;end.u32(0,0x06054b50);end.u16(8,count);end.u16(10,count);end.u32(12,centralSize);end.u32(16,offset);
  const out=new Uint8Array(offset+centralSize+22);let pos=0;for(const a of [...local,...central,end.b]){out.set(a,pos);pos+=a.length;}return out;
 }
 return {fields,headers,widths,groups,spans,parts,zip,build:rows=>zip(parts(rows))};
});

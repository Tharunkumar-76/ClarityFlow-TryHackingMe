const $=id=>document.getElementById(id),root=$('root'),dlg=$('modal')
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(a,t,p='')=>'<button class="'+p+'" data-a="'+a+'">'+t+'</button>'
const sample=['We need an online store with five pages, Stripe payments, a budget of INR 50,000 and no customer login.','The launch website should have eight pages and customer accounts. We want it to look modern and launch next month.']
const say=s=>$('notice').textContent=s
let token=location.hash.slice(1),owner=false,p,phase=0,busy=false,preview=0,reviewKey='',name='',demo=false
const cache=new Map()
const options=new URLSearchParams(location.search)
const embedded=options.has('embed') && window.parent!==window
const fromSample=options.get('stage')==='sample'
const projectId=options.get('project')||'standalone'
const ownerKey='cf-owner:'+projectId
const draftKey='cf-draft:'+projectId
if(embedded){
 document.body.classList.add('embedded')
 try{token=sessionStorage.getItem(ownerKey)||''}catch{}
}
function phaseKey(){return 'cf-phase:'+(token?token.slice(-16):projectId)}
function sheetDraftKey(){return 'cf-sheet:'+(token?token.slice(-16):projectId)}
function savePhase(){try{sessionStorage.setItem(phaseKey(),String(phase))}catch{}}
function readSavedPhase(){try{const v=sessionStorage.getItem(phaseKey());return v!==null&&/^[012]$/.test(v)?Number(v):null}catch{return null}}
function saveSourceDraft(){
 const boxes=[...document.querySelectorAll('.source')]
 if(!boxes.length)return
 try{sessionStorage.setItem(draftKey,JSON.stringify({demo:Boolean($('demoMode')?.checked),recipient:$('recipient')?.value||'',items:boxes.map(x=>({text:x.value,file:x.dataset.file||''}))}))}catch{}
}
function restoreSourceDraft(){
 try{
  const raw=sessionStorage.getItem(draftKey)
  if(!raw)return false
  const saved=JSON.parse(raw)
  if(!saved||!Array.isArray(saved.items)||!saved.items.some(x=>x.text&&x.text.trim()))return false
  $('inputs').innerHTML=saved.items.map(x=>source(x.text,x.file)).join('')
  if($('demoMode'))$('demoMode').checked=Boolean(saved.demo)
  demo=Boolean(saved.demo)
  if($('recipient')&&saved.recipient)$('recipient').value=saved.recipient
  syncDemoVisibility()
  syncSourceCards()
  return true
 }catch{return false}
}
function saveSheetDraft(){
 const f=$('sheet');if(!f)return
 try{sessionStorage.setItem(sheetDraftKey(),JSON.stringify(sheetData(f)))}catch{}
}
function restoreSheetDraft(){
 const f=$('sheet');if(!f)return
 try{
  const raw=sessionStorage.getItem(sheetDraftKey())
  if(!raw)return
  const saved=JSON.parse(raw)
  if(!saved||typeof saved!=='object')return
  for(const [k,v] of Object.entries(saved)){
   if(k==='tasks')continue
   if(f.elements[k]&&v!==undefined&&v!==null)f.elements[k].value=String(v)
  }
  if(Array.isArray(saved.tasks)){
   $('tasks').replaceChildren()
   saved.tasks.forEach(row=>{
    tasks(false)
    const fs=$('tasks').lastChild
    if(fs)for(const [k,v] of Object.entries(row)){const inp=fs.querySelector('[data-key="'+k+'"]');if(inp)inp.value=String(v??'')}
   })
  }
  f.dispatchEvent(new Event('input',{bubbles:true}))
 }catch{}
}
function resolveWorkspaceStorage(){
 const paramKey=options.get('storageKey'),paramMode=options.get('storageMode')
 if(paramKey)return {store:paramMode==='session'?sessionStorage:localStorage,key:paramKey}
 try{
  if(sessionStorage.getItem('cf21demo'))return {store:sessionStorage,key:'cf21sample'}
  const acct=sessionStorage.getItem('cf21account')
  if(acct)return {store:localStorage,key:'clarityflow_standalone_state_v1:user:'+acct}
 }catch{}
 return {store:localStorage,key:'clarityflow_standalone_state_v1'}
}
function prefill(){
 if(!embedded||projectId==='standalone')return
 try{
  const {store,key}=resolveWorkspaceStorage()
  const raw=store.getItem(key)
  if(!raw)return
  const workspace=JSON.parse(raw)
  const project=workspace?.projects?.find(x=>x.id===projectId&&!x.deletedAt)
  if(!project)return
  const entries=[]
  if(project.writtenRequest&&project.writtenRequest.trim())entries.push({text:project.writtenRequest,file:'Written Request'})
  ;(project.documents||[]).filter(d=>d.status==='ready'&&d.extractedText&&d.extractedText.trim()).forEach(d=>{
   entries.push({text:d.extractedText,file:d.filename||'Document'})
  })
  if(entries.length){
    $('inputs').innerHTML=entries.map(e=>source(e.text,e.file)).join('')
    $('inputs').insertAdjacentHTML('beforebegin','<p class="pill-note">Copied from '+esc(project.name)+' · '+entries.length+' source(s). Review the text before comparing. Approvals stay in this review.</p>')
    syncSourceCards()
  }
 }catch{say('Paste the original messages below.')}
}
async function api(path='',data){
 const r=await fetch('/round3'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-Review':token},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(12000)})
 let j={}
 try{j=await r.json()}catch{}
 if(!r.ok)throw Error(typeof j.detail==='string'?j.detail:(r.status===401||r.status===403?'Access refused or link expired.':'Check each field and try again.'))
 return j
}
function source(value='',file=''){
 const tag=file?'<span class="sr-file-chip">'+esc(file)+'</span>':''
 return '<article class="sr-sheet"><div class="sr-sheet-head"><span class="sr-sheet-title"><span class="sr-src-num">Source</span> '+tag+'</span><div class="sr-sheet-actions"><label class="sr-upload">Upload file<input type=file aria-label="Load document" accept=".txt,.md,.pdf,.docx,.csv,.json"></label><button type="button" class="sr-remove-src" data-a="rmsrc" aria-label="Remove source" hidden>Remove</button></div></div><textarea maxlength="24000" class="source" '+(file?'data-file="'+esc(file)+'" ':'')+'placeholder="Paste an email, WhatsApp chat, or spec excerpt…">'+esc(value)+'</textarea></article>'
}
function syncSourceCards(){
 const box=$('inputs');if(!box)return
 const cards=[...box.querySelectorAll('article.sr-sheet')]
 const canRemove=cards.length>2
 cards.forEach((c,i)=>{
  const numEl=c.querySelector('.sr-src-num')
  if(numEl)numEl.textContent='Source '+(i+1)
  const rm=c.querySelector('.sr-remove-src')
  if(rm)rm.hidden=!canRemove
 })
}
function accounts(){
 return '<details id=accounts class="sr-audit"><summary>Private review account</summary><p style="font-size:12px;margin-bottom:10px">Owner and reviewer use separate browser profiles.</p><div class="sr-form-grid"><label>Account name<input id=user autocomplete=username></label><label>Password (10+ chars)<input type=password id=pass autocomplete=current-password></label></div><div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">'+btn('register','Register')+btn('login','Sign in')+btn('logout','Sign out')+'</div></details>'
}
function syncDemoVisibility(){
 const isDemo=Boolean($('demoMode')?.checked)
 const recWrap=$('recipientWrap'),accts=$('accounts')
 if(recWrap)recWrap.hidden=isDemo
 if(accts){accts.hidden=isDemo;if(isDemo)accts.open=false}
}
function start(){
 root.innerHTML=`<div class="sr-intake-grid">
  <aside class="sr-intake-aside">
   <div>
    <span class="sr-kicker">${fromSample?'Interactive Store Demo':'Scope Review'}</span>
    <h1 style="margin-top:6px">${fromSample?'Compare two conflicting messages':'What did the client actually agree to?'}</h1>
    <p style="margin-top:8px;font-size:13px">${fromSample?'Edit either message or click Compare Sources to surface conflicts, approve wording, and price a change.':'Paste client messages or upload documents to find conflicts, record explicit approval, and price changes.'}</p>
   </div>
   <ol class="sr-intake-steps">
    <li><b>1</b><div><strong>Compare evidence</strong>Side-by-side verbatim quotes</div></li>
    <li><b>2</b><div><strong>Approve decisions</strong>Explicit reviewer sign-off</div></li>
    <li><b>3</b><div><strong>Lock &amp; price scope</strong>Version v1.0+ &amp; change math</div></li>
   </ol>
   <label class="sr-mode-toggle"><input id=demoMode type=checkbox checked><span><strong>Demo mode (instant review)</strong>Uncheck to require a registered reviewer account.</span></label>
   <div id=recipientWrap><label>Reviewer username (private review)<input id=recipient placeholder="Registered username"></label></div>
   ${accounts()}
   ${fromSample?'':btn('sample','Load store example →')}
   <small>Links expire in 24 hours. Keep your owner URL private. Records persist in SQLite.</small>
  </aside>
  <section class="sr-intake-main">
   <div class="sr-sheets-grid" id=inputs>${source()+source()}</div>
   <div class="sr-compose-bar">
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${btn('add','+ Add source')}<small>PDF, DOCX, TXT, MD, CSV or JSON · max 24k chars each</small></div>
    ${btn('compare','Compare sources →','primary')}
   </div>
  </section>
 </div>`
 demo=true
 syncDemoVisibility()
 syncSourceCards()
}
function evidence(r){
 if(!r.refs||!r.refs.length)return '<p class="sr-note">No verbatim source quote found — clarify directly with the client.</p>'
 return '<div class="sr-quotes">'+r.refs.map((x,i)=>'<div class="sr-quote-pane"><small>'+esc(p.documents?.[x.source]?.name||'Source '+(x.source+1))+(x.assumed?' · Launch assumed':'')+'</small>'+btn('jump:'+r.id+':'+i,'“'+esc(x.quote)+'” ↗','sr-quote-btn')+'</div>').join('')+'</div>'
}
function modal(title,content,action=''){
 dlg.innerHTML='<div class="sr-modal-head"><h2>'+esc(title)+'</h2>'+btn('close','×')+'</div>'+content+'<div class="sr-card-foot">'+btn('close','Cancel')+action+'</div>';dlg.showModal()
}
const questions={Hosting:'Who hosts the application?',Roles:'What permissions does each role have?',Platform:'Which platforms are included?',Maintenance:'What maintenance is included?',Checkout:'May guests check out?', Login:'Should customers sign in?',Pages:'How many pages are required?',Deadline:'When is delivery due?',Style:'What design criteria can we check?',Budget:'What budget is agreed?',Payments:'Which payment methods are included?',Product:'What are we delivering?', 'Asset owner':'Who supplies copy, logo and images?'}
function card(r){
 const options=[...new Set(r.refs.filter(x=>!x.tentative).map(x=>x.value))]
 if(r.field==='Deadline')options.push('Deferred')
 const rank=r.score>=8?'P1':r.score>=4?'P2':'P3'
 const dotCls=r.approved?'approved':r.status==='Conflict'?'conflict':'explicit'
 return `<article class="sr-card" id="${r.id}" data-rank="${rank}" data-status="${r.approved?'Approved':r.previous?'Reapproval':r.answer?'Draft':'Open'}">
  <div class="sr-card-top">
   <span class="sr-status"><span class="sr-dot ${dotCls}"></span>${r.id} · ${r.approved?'Approved':r.status}<span class="sr-badge ${rank.toLowerCase()}">${rank}</span></span>
   <span class="sr-meta">${r.phase} · Priority ${r.score}</span>
  </div>
  <h2>${questions[r.field]}</h2>
  ${evidence(r)}
  <p class="sr-meta">Affects: ${r.tasks.join(', ')}</p>
  ${r.previous&&!r.approved?'<p class="sr-note warn">Requires reapproval — previously '+esc(r.previous.answer)+'</p>':''}
  ${r.declined?'<p class="sr-note warn">Revision requested for '+esc(r.declined)+'</p>':''}
  ${r.answer?'<p class="sr-note '+(r.approved?'ok':'')+'"><strong>'+esc(r.answer)+'</strong> · '+(r.approved?'Approved by '+esc(r.by):'Draft saved — pending reviewer approval')+'</p>':''}
  ${p.versions.length?'':`${options.length?'<div class="sr-chips">'+options.map((v,i)=>btn('pick:'+r.id+':'+i,esc(v))).join('')+'</div>':''}
  <label>Exact wording ${r.field==='Deadline'?'(YYYY-MM-DD or Deferred)':r.field==='Pages'?'(e.g. 5 pages)':''}<input maxlength=300 id="answer${r.id}" value="${esc(cache.get(r.id)??r.answer)}"></label>
  <div class="sr-card-foot">${btn('draft:'+r.id,r.approved?'Revise & reopen':'Save draft')}${!owner&&!r.approved&&r.answer?btn('decline:'+r.id,'Request revision')+btn('approve:'+r.id,'Approve wording →','primary'):''}</div>`}
 </article>`
}

function sheetData(form){
 const data=Object.fromEntries(new FormData(form))
 data.tasks=[...form.querySelectorAll('fieldset')].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(x=>[x.dataset.key,x.value])))
 return data
}
function tasks(focusNew=true){
 const box=$('tasks')
 if(!box||box.childElementCount>=20)return
 box.insertAdjacentHTML('beforeend','<fieldset class=grid><legend>Additional task</legend>'+Object.entries({ref:'Requirement ID',task:'Task description',units:'Quantity',low:'Min hours',high:'Max hours',rate:'Hourly rate',dependency:'Depends on (optional)'}).map(([k,t])=>'<label>'+t+'<input data-key="'+k+'" '+(k==='dependency'?'maxlength=120':k==='ref'||k==='task'?'required maxlength='+(k==='ref'?40:120):'required type=number step='+(k==='units'?1:0.01)+' min='+(k==='low'?0:k==='units'?1:0.01))+'></label>').join('')+'<button type=button data-a="drop">Remove task</button></fieldset>')
 if(focusNew)box.lastChild.querySelector('input').focus()
}
function classify(msg){
 const lines=p.versions.at(-1).lines
 return msg.split(/,|;|\band\b/i).map(x=>x.trim()).filter(Boolean).map(x=>{
 const words=x.toLowerCase().match(/paypal|stripe|pages?|login|accounts?|checkout|shipping|hosting/g)||[]
 const found=lines.find(y=>words.some(w=>y.toLowerCase().includes(w)))
 const kind=/broken|fails|bug|defect/i.test(x)?'Defect':/remove|drop/i.test(x)?'Removal':/additional|extra/i.test(x)?'Addition':found&&!/\b(no|exclude|without|deferred)\b/i.test(found)?'Possible existing scope':/add|include/i.test(x)||words.length?'Addition':'Unresolved'
 return kind+' · '+x+' — '+(found||'No direct match')
 }).join('\n')
}
function downloadBlob(content,type,filename){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function csvCell(v){
 const s=String(v??'').replace(/"/g,'""')
 return '"'+s+'"'
}
function exportCsv(){
 const rows=[['ID','Field','Phase','Status','Approved','Answer','Approved By','Evidence Quotes']]
 p.items.forEach(r=>{
  const quotes=(r.refs||[]).map(x=>((p.documents?.[x.source]?.name||'Source '+(x.source+1))+': '+x.quote)).join(' | ')
  rows.push([r.id,r.field,r.phase,r.status,r.approved?'Yes':'No',r.answer||'',r.by||'',quotes])
 })
 if(p.versions.length){
  rows.push([])
  rows.push(['Version','Hash','Approved By','Scope Lines','Change Request','Change Total'])
  p.versions.forEach(v=>rows.push([v.label,v.hash||'',v.by||'',(v.lines||[]).join(' ; '),v.change?.sheet?.request||'',v.change?.total||'']))
 }
 downloadBlob(rows.map(r=>r.map(csvCell).join(',')).join('\n'),'text/csv;charset=utf-8','scope-review.csv')
}
function exportMarkdown(){
 const lines=['# ClarityFlow — Approved Scope Report','',`**Project:** ${p.project||'Scope review'}  `,`**Review Mode:** ${p.demo?'Demo (synthetic data)':'Private authenticated review'}  `,`**Approved Decisions:** ${p.items.filter(x=>x.approved).length} / ${p.items.length}`,'','## Decisions & Evidence','','| ID | Field | Phase | Status | Decision | Approved By | Evidence |','|---|---|---|---|---|---|---|']
 p.items.forEach(r=>{
  const ev=(r.refs||[]).map(x=>`“${String(x.quote).replace(/\|/g,'/')}” (${p.documents?.[x.source]?.name||'Source '+(x.source+1)})`).join('<br>')||'—'
  lines.push(`| ${r.id} | ${r.field} | ${r.phase} | ${r.approved?'Approved':r.status} | ${r.answer||'Pending'} | ${r.by||'—'} | ${ev} |`)
 })
 if(p.versions.length){
  lines.push('','## Frozen Scope Versions','')
  p.versions.forEach(v=>{
   lines.push(`### ${v.label}`+(v.hash?` (\`${v.hash.slice(0,12)}\`)`:''),'')
   ;(v.lines||[]).forEach(l=>lines.push(`- ${l}`))
   if(v.change)lines.push('',`**Change:** ${v.change.sheet.kind} — ${v.change.sheet.request}  `,`**Estimate:** ${v.change.total}`)
   lines.push('')
  })
 }
 lines.push('## Approval History','','| Rev | Time | Actor | Action | Item | Detail |','|---|---|---|---|---|---|')
 p.audit.forEach(e=>{
  const detail=typeof e.detail==='string'?e.detail:(e.detail?.sheet?.request?`${e.detail.sheet.kind}: ${e.detail.sheet.request} (${e.detail.total})`:e.detail?.total||'—')
  lines.push(`| ${e.rev} | ${new Date(e.time*1000).toISOString()} | ${e.actor} | ${e.action} | ${e.item||'—'} | ${String(detail).replace(/\|/g,'/')} |`)
 })
 downloadBlob(lines.join('\n'),'text/markdown;charset=utf-8','scope-review.md')
}
function report(){
 const latest=p.versions.at(-1)
 const reqRows=p.items.map(r=>'<tr><td>'+esc(r.id)+'</td><td>'+esc(r.field)+' ('+esc(r.phase)+')</td><td>'+esc(r.approved?'Approved':r.status)+'</td><td>'+esc(r.answer||'Pending')+'</td><td>'+esc(r.by||'—')+'</td><td>'+((r.refs||[]).map(x=>'<div><small>'+esc(p.documents?.[x.source]?.name||'Source '+(x.source+1))+'</small><br>“'+esc(x.quote)+'”</div>').join('')||'—')+'</td></tr>').join('')
 const verHtml=p.versions.map(v=>'<section class=box><h3>'+esc(v.label)+' <small>'+esc(v.hash?.slice(0,12)||'')+' · Approved by '+esc(v.by||'—')+'</small></h3><ul>'+v.lines.map(l=>'<li>'+esc(l)+'</li>').join('')+'</ul>'+(v.change?'<p><strong>'+esc(v.change.sheet.kind)+':</strong> '+esc(v.change.sheet.request)+'</p><p><strong>Estimated Impact:</strong> '+esc(v.change.total)+'</p>':'')+'</section>').join('')
 const auditRows=p.audit.map(e=>{
  const detail=typeof e.detail==='string'?e.detail:(e.detail?.sheet?.request?e.detail.sheet.kind+': '+e.detail.sheet.request+' ('+e.detail.total+')':'—')
  return '<tr><td>'+esc(e.rev)+'</td><td>'+esc(new Date(e.time*1000).toLocaleString())+'</td><td>'+esc(e.actor)+'</td><td>'+esc(e.action)+'</td><td>'+esc(e.item||'—')+'</td><td>'+esc(detail)+'</td></tr>'
 }).join('')
 const html='<!doctype html><html lang=en><meta charset=utf-8><title>ClarityFlow Scope Report</title><style>body{max-width:960px;margin:32px auto;padding:20px;font:15px/1.55 system-ui,sans-serif;color:#163731}h1,h2,h3{margin:0 0 10px}h2{margin-top:28px;border-bottom:2px solid #00665a;padding-bottom:6px}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:14px}th,td{border:1px solid #cbd5d1;padding:8px 10px;text-align:left;vertical-align:top}th{background:#e6f3ee;color:#0d3e37}.box{border:1px solid #cbd5d1;border-radius:10px;padding:14px 18px;margin:12px 0}.meta{color:#47605c;margin-bottom:20px}@media print{body{margin:0;padding:0}}</style><h1>ClarityFlow · Approved Scope Report</h1><p class=meta>Project: <strong>'+esc(p.project||'Scope review')+'</strong> · Current Version: <strong>'+esc(latest?latest.label:'Draft (unlocked)')+'</strong> · Approved Decisions: <strong>'+p.items.filter(x=>x.approved).length+'/'+p.items.length+'</strong> · Mode: '+esc(p.demo?'Demo (synthetic data)':'Private review')+'</p><h2>1. Requirements &amp; Verbatim Evidence</h2><table><thead><tr><th>ID</th><th>Field</th><th>Status</th><th>Approved Wording</th><th>Approved By</th><th>Source Evidence</th></tr></thead><tbody>'+reqRows+'</tbody></table><h2>2. Frozen Scope Versions &amp; Pricing</h2>'+(verHtml||'<p>No baseline locked yet.</p>')+'<h2>3. Approval History</h2><table><thead><tr><th>Rev</th><th>Time</th><th>Actor</th><th>Action</th><th>Item</th><th>Summary</th></tr></thead><tbody>'+auditRows+'</tbody></table></html>'
 downloadBlob(html,'text/html;charset=utf-8','scope-review.html')
}
function previewRevisedLines(baseLines,sheet){
 const lines=baseLines.slice()
 if(sheet.kind==='Addition'||sheet.kind==='Removal'){
  const delta=sheet.kind==='Addition'?Number(sheet.units):-Number(sheet.units)
  if(/\bpages?\b/i.test(sheet.request)){
   for(let i=0;i<lines.length;i++){
    if(lines[i].startsWith('Pages (Launch)')){
     const m=lines[i].match(/\b(\d+)\s+pages?\b/i)
     if(m){const next=Math.max(0,Number(m[1])+delta);lines[i]='Pages (Launch) — '+next+(next===1?' page':' pages')}
    }
   }
  }
 }
 return lines.concat([sheet.kind+' — '+sheet.request])
}
function scope(){
 let versions=p.versions,last=versions.at(-1),m=p.pending
 const remaining=p.items.filter(x=>!x.approved).length
 if(!last)return `<section class="sr-card">
  <div class="sr-card-top"><div><span class="sr-kicker">Baseline Lock</span><h2 style="margin-top:4px">Lock initial scope (v1.0)</h2></div><span class="sr-badge ${remaining?'open':'ok'}">${remaining?remaining+' pending':'Ready'}</span></div>
  <p style="font-size:13px">${remaining?remaining+' decision(s) still require explicit reviewer approval before locking v1.0.':'All decisions are explicitly approved. Freeze v1.0 to start pricing subsequent changes.'}</p>
  <ul class="sr-clause-list">${p.items.map(x=>'<li><strong>'+esc(x.field)+'</strong> <span class="sr-meta">('+esc(x.phase)+')</span> — '+esc(x.approved?x.answer+' · '+x.by:'Awaiting approval')+'</li>').join('')}</ul>
  <div class="sr-card-foot between">${remaining?'<span class="sr-badge open">Approve remaining items in step 2 first</span>'+btn('step:1','Finish decisions →','primary'):owner?'<span class="sr-badge ok">All approvals verified</span>'+btn('lock','Lock Scope v1.0 →','primary'):'<span class="sr-badge">Ask owner to lock v1.0</span>'}</div>
 </section>`
 const revised=m?previewRevisedLines(last.lines,m.sheet):null
 return `<section class="sr-card">
  <div class="sr-card-top"><div><span class="sr-kicker">Version History</span><h2 style="margin-top:4px">Current baseline: ${esc(last.label)}</h2></div><span class="sr-badge">${versions.length} version${versions.length===1?'':'s'}</span></div>
  <div class="sr-versions-grid">${versions.map(v=>`<article class="sr-version-sheet">
   <div>
    <div class="sr-card-top" style="margin-bottom:10px"><strong>${esc(v.label)}</strong><span class="sr-file-chip">${esc(v.hash?.slice(0,12)||'legacy')} · ${esc(v.by||'—')}</span></div>
    <ul class="sr-clause-list">${v.lines.map(l=>'<li>'+esc(l)+'</li>').join('')}</ul>
   </div>
   ${v.change?'<div><p class="sr-meta" style="margin-bottom:6px"><strong>'+esc(v.change.sheet.kind)+':</strong> '+esc(v.change.sheet.request)+'</p><div class="sr-impact">'+esc(v.change.total)+'</div></div>':''}
  </article>`).join('')}</div>
 </section>`+
 (m?`<section class="sr-card">
  <div class="sr-card-top"><div><span class="sr-kicker">Amendment Review</span><h2 style="margin-top:4px">${esc(last.label)} → proposed v1.${versions.length}</h2></div><span class="sr-badge open">Awaiting approval</span></div>
  <p style="font-size:13px">${esc(last.label)} stays frozen until the reviewer approves this amendment.</p>
  <div class="sr-diff-grid">
   <article class="sr-diff-col"><span class="sr-kicker">Original (${esc(last.label)})</span><ul class="sr-clause-list">${last.lines.map(l=>'<li>'+esc(l)+'</li>').join('')}</ul></article>
   <article class="sr-diff-col prop"><span class="sr-kicker" style="color:var(--sr-warn)">Proposed ${esc(m.sheet.kind)}</span><p style="font-size:13px;color:var(--sr-ink)"><strong>${esc(m.sheet.request)}</strong></p><p class="sr-meta">${esc(m.sheet.units+' unit(s) × '+m.sheet.low+'–'+m.sheet.high+' h at '+m.sheet.currency+' '+m.sheet.rate+'/h · '+m.sheet.capacity+' h/day')}</p>${(m.sheet.tasks||[]).map(t=>'<p class="sr-meta">'+esc(t.ref+' · '+t.task+': '+t.units+' × '+t.low+'–'+t.high+' h at '+t.rate+' '+m.sheet.currency+'/h'+(t.dependency?' · Depends on '+t.dependency:''))+'</p>').join('')}<div class="sr-impact">${esc(m.total)}</div></article>
   <article class="sr-diff-col rev"><span class="sr-kicker">Revised (v1.${versions.length})</span><ul class="sr-clause-list">${revised.map(l=>'<li>'+esc(l)+'</li>').join('')}</ul></article>
  </div>
  <div class="sr-card-foot">${owner?'<span class="sr-badge open">Open reviewer link to decide</span>':btn('reject','Reject Amendment')+btn('accept','Approve Revision →','primary')}</div>
 </section>`:!owner?'<section class="sr-card"><p style="font-size:13px">No pending changes. Refresh after the owner submits a proposal.</p></section>':`<section class="sr-card">
  <div class="sr-card-top"><div><span class="sr-kicker">Change Worksheet</span><h2 style="margin-top:4px">Calculate Impact &amp; Price One Change</h2></div><span class="sr-badge ok">Server-validated</span></div>
  <form id=sheet style="display:flex;flex-direction:column;gap:12px">
   <label>Client request<textarea name=request maxlength=500 required placeholder="Add three additional product pages" style="min-height:90px"></textarea></label>
   <p id=hint class="sr-note" style="white-space:pre-line" role=status>Classify against the latest version. Existing work and defects are outside this worksheet.</p>
   <div class="sr-form-grid">
    <label>Change type<select name=kind required><option value="">Choose type</option><option disabled>Existing scope · no charge</option><option disabled>Defect · review separately</option><option disabled>Unresolved · clarify first</option><option>Addition</option><option>Removal</option><option>Changed</option></select></label>
    <label>Currency<select name=currency><option>INR</option><option>USD</option><option>EUR</option></select></label>
    ${[['units','Units'],['low','Minimum hours per unit'],['high','Maximum hours per unit'],['rate','Hourly rate'],['capacity','Hours per working day']].map(([k,t])=>'<label>'+t+'<input name="'+k+'" type=number min="'+(k==='low'?0:k==='units'?1:0.01)+'" step="'+(k==='units'?1:0.01)+'" required></label>').join('')}
    <label>Requirement ID<input name=ref value="CR${versions.length}" required maxlength=40></label>
   </div>
   <div id=tasks></div>
   <div class="sr-impact" id=total role=status>Price pending</div>
   <div class="sr-card-foot between"><div style="display:flex;gap:8px;flex-wrap:wrap"><button type=button data-a="extra">+ Add task</button><button type=button data-a="clear">Reset</button></div><button class="primary" type=submit>Send for approval →</button></div>
   <small>Sequential work. Removal estimates represent effort, not automatic credits. Switching currency clears the rate.</small>
  </form>
 </section>`)
}
function draw(){
 const count=p.items.filter(x=>x.approved).length
 const conflictsCount=p.items.filter(r=>r.status==='Conflict').length
 const pct=p.items.length?Math.round((count/p.items.length)*100):0
 const rad=18,circ=2*Math.PI*rad,off=circ-(pct/100)*circ
 const savedLink=embedded&&owner?'<a class="sr-link-btn" style="width:100%" target="_blank" rel="noopener" href="/round3.html#'+encodeURIComponent(token)+'">Private owner link ↗</a>':''
 const link=p.revoked?'<span class="sr-badge open">Invitation revoked</span>':reviewKey?'<a class="sr-cta-full" target="_blank" rel="noopener" href="/round3.html#'+encodeURIComponent(reviewKey)+'">'+(p.demo?'Open demo reviewer ↗':'Open reviewer link ↗')+'</a>':''
 const steps=[
  ['1','Compare',conflictsCount],
  ['2','Decide',count+'/'+p.items.length],
  ['3','Scope',p.versions.at(-1)?.label||'v1.0']
 ]
 root.innerHTML=`<div class="sr-workbench">
  <aside class="sr-rail">
   <div class="sr-rail-section">
    <span class="sr-role-tag">${owner?'Owner':'Reviewer'} Session</span>
    <div class="sr-rail-progress">
     <svg width="46" height="46" viewBox="0 0 46 46" style="transform:rotate(-90deg);flex-shrink:0" aria-hidden="true">
      <circle cx="23" cy="23" r="${rad}" fill="none" stroke="var(--sr-line)" stroke-width="4"></circle>
      <circle cx="23" cy="23" r="${rad}" fill="none" stroke="var(--sr-accent)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"></circle>
     </svg>
     <div><strong>${pct}% approved</strong><span class="sub">${count} of ${p.items.length} decisions</span></div>
    </div>
   </div>
   <nav class="sr-rail-nav" aria-label="Review steps">
    ${steps.map(([n,lbl,cnt],i)=>'<button data-a="step:'+i+'" aria-current="'+(phase===i)+'"><span class="sr-nav-num">'+n+'</span><span>'+lbl+'</span><span class="sr-nav-count">'+cnt+'</span></button>').join('')}
   </nav>
   <div class="sr-rail-section">
    <span class="sr-rail-label">Collaboration</span>
    ${link}${savedLink}
    ${btn('refresh','Refresh state')}
    <small>${owner?'Share reviewer link in another tab or browser profile, then refresh.':'Save each draft answer first, then approve exact wording.'}</small>
   </div>
   <div class="sr-rail-section">
    <span class="sr-rail-label">Exports &amp; tools</span>
    <div class="sr-export-grid">${btn('report','HTML')}${btn('md','Markdown')}${btn('csv','CSV')}${btn('export','JSON')}${btn('transfer','Handoff')}${owner&&!p.revoked?btn('revoke','Revoke'):''}</div>
   </div>
  </aside>
  <section class="sr-canvas">
   ${phase===0?`<div class="sr-canvas-head"><div><h1>${conflictsCount} conflict${conflictsCount===1?'':'s'} detected</h1><p>Unstated phases compare against launch. Written phases (e.g. phase two) stay separate.</p><div class="sr-summary-line"><span><strong>${p.sources.length}</strong> sources</span><span><strong>${conflictsCount}</strong> conflicts</span><span><strong>${count}/${p.items.length}</strong> approved</span></div></div>${btn('step:1','Review decisions →','primary')}</div>`+
    p.items.map(r=>`<article class="sr-card"><div class="sr-card-top"><span class="sr-status"><span class="sr-dot ${r.status==='Conflict'?'conflict':r.approved?'approved':r.status==='Explicit'?'explicit':''}"></span><strong>${esc(r.field)}</strong><span class="sr-meta">· ${esc(r.phase)}</span></span><span class="sr-badge ${r.status==='Conflict'?'open':r.approved?'ok':''}">${esc(r.status)}</span></div>${evidence(r)}${owner&&r.refs.length===2?'<div class="sr-card-foot">'+btn('pair:'+r.id,'Ask local model · optional')+'</div>':''}</article>`).join('')+
    `<div class="sr-card-foot">${btn('step:1','Review decisions →','primary')}</div>`:
   phase===1?`<div class="sr-canvas-head"><div><h1>Decision inbox</h1><p>Priority adds 5 for conflicts, 3 for non-style dependencies, and 1 per affected task.</p></div>${btn('step:2','Review scope →','primary')}</div>
    <div class="sr-filter-bar"><input id=search placeholder="Search wording or evidence…"><select id=filter><option>All</option><option>P1</option><option>P2</option><option>P3</option><option>Open</option><option>Draft</option><option>Approved</option><option>Reapproval</option></select></div>
    <p role=status id=matches class="sr-meta"></p>`+p.items.map(card).join('')+`<div class="sr-card-foot">${btn('step:2','Review scope →','primary')}</div>`:scope()}
   <details class="sr-audit"><summary>Audit history · ${p.audit.length} event${p.audit.length===1?'':'s'}</summary><ol class="sr-timeline">${p.audit.map(e=>'<li><strong>'+esc(e.actor)+'</strong> · '+esc(e.action)+(e.item?' '+esc(e.item):'')+(e.detail?' — '+esc(typeof e.detail==='string'?e.detail:(e.detail?.sheet?.request||e.detail?.total||'')):'')+'<br><small>'+esc(new Date(e.time*1000).toLocaleString())+'</small></li>').join('')}</ol></details>
  </section>
 </div>`
 if(phase===2&&p.versions.length&&!p.pending&&owner)restoreSheetDraft()
}
async function load(){
 const res=await api()
 owner=res.owner;p=res.state
 const savedPhase=readSavedPhase()
 phase=savedPhase!==null?savedPhase:(p.versions.length?2:owner?0:1)
 try{if(owner)reviewKey=sessionStorage.getItem('invite:'+token)||''}catch{}
 draw()
}
async function write(action,fields={}){
 const payload={rev:p.rev,action,actor:name,...fields}
 const key=JSON.stringify(payload)
 if(!write.last||write.last.key!==key)write.last={key,id:crypto.randomUUID()}
 p=await api('/act',{...payload,request_id:write.last.id})
 write.last=null
 if(fields.item)cache.delete(fields.item)
 draw()
 if(fields.item)$(fields.item)?.scrollIntoView({block:'center'})
}
const identity=()=>!p.demo&&p.reviewer_name?'<input type=hidden id=actor value="'+esc(p.reviewer_name)+'"><p>Reviewer · '+esc(p.reviewer_name)+'</p>':'<label>Reviewer name<input id=actor maxlength=80 value="'+esc(name)+'"></label>'
document.onclick=async e=>{
 const act=e.target.closest('[data-a]')?.dataset.a
 if(!act||busy)return
 const [a,id,j]=act.split(':'),r=p?.items.find(x=>x.id===id)
 say('');busy=true;root.setAttribute('aria-busy','true')
 try{
 if(a==='pair'){
 const key='cf-pairs:'+token.slice(-12)
 const count=Number(sessionStorage.getItem(key)||0)
 if(count>=3)return say('Three reviews used. Compare the source passages manually.')
 sessionStorage.setItem(key,String(count+1))
 say('Comparing two quotes locally…')
 const result=await api('/pair',{item:id})
 modal('Optional comparison','<p>'+esc(result.advice)+'</p>');say('');return}
 if(a==='transfer'){
 const latest=p.versions.at(-1)
 openHandoff({'Review type':[p.demo?'Demo simulation only':'Private review'],'Decisions':p.items.map(x=>x.id+' '+x.field+' ['+(x.approved?'reviewed':'pending')+'] '+(x.answer||'Unanswered')), 'Frozen scope':latest?[latest.label,...latest.lines]:[]});return}
 if(a==='report'){report();return}
 if(a==='csv'){exportCsv();return}
 if(a==='md'){exportMarkdown();return}
 if(a==='extra'||a==='drop'||a==='clear'){
 if(a==='extra')tasks()
 else if(a==='drop')e.target.closest('fieldset').remove()
 else{$('sheet').reset();$('tasks').replaceChildren();try{sessionStorage.removeItem(sheetDraftKey())}catch{}}
 $('sheet').dispatchEvent(new Event('input',{bubbles:true}));return}
 if(['login','register','logout'].includes(a)){
 const res=await fetch('/auth/'+a,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:$('user').value.trim(),password:$('pass').value})})
 $('pass').value=''
 if(!res.ok)throw Error('Check account name, password length or existing registration.')
 if(a==='login'&&token)await load()
 say(a==='register'?'Registered. Sign in to continue.':a==='login'?'Signed in.':'Signed out.');return}
 if(a==='revoke'){if(confirm('Disable this reviewer link permanently?'))await write('revoke');return}
 if(a==='new'){
 if(embedded){
 if(!confirm('Start a separate review? Save the current owner link first to return to these decisions.'))return
 try{sessionStorage.removeItem(ownerKey)}catch{}
 location.replace(location.pathname+location.search)
 }else location.assign('/round3.html')
 return}
 if(a==='sample'){if([...document.querySelectorAll('.source')].some(el=>el.value.trim())&&!confirm('Replace your pasted sources with the sample?'))return;demo=true;$('demoMode').checked=true;syncDemoVisibility();$('inputs').innerHTML=sample.map((t,i)=>source(t,'Source '+(i+1))).join('');syncSourceCards();saveSourceDraft();return}
 if(a==='add'){if(document.querySelectorAll('.source').length<10){$('inputs').insertAdjacentHTML('beforeend',source());syncSourceCards();saveSourceDraft()}else say('Maximum 10 sources.');return}
 if(a==='rmsrc'){const cards=[...document.querySelectorAll('#inputs article.sr-sheet')];if(cards.length>2){const card=e.target.closest('article.sr-sheet');if(card){card.remove();syncSourceCards();saveSourceDraft()}}return}
 if(a==='compare'){
 let inputs=[...document.querySelectorAll('.source')].filter(x=>x.value.trim())
 let sources=inputs.map(x=>x.value),names=inputs.map((x,i)=>x.dataset.file||'Message '+(i+1))
 if(!sources.length)throw Error('Paste a source first.')
 demo=$('demoMode').checked;let res=await api('',{recipient:$('recipient').value,sources,demo,names,project:projectId||'standalone'});token=res.owner;reviewKey=res.reviewer;owner=true;p=res.state;phase=0
 try{sessionStorage.removeItem(draftKey)}catch{}
 savePhase()
 if(embedded){try{sessionStorage.setItem(ownerKey,token)}catch{}}else history.replaceState(null,'','#'+token)
 try{sessionStorage.setItem('invite:'+token,reviewKey)}catch{}
 draw();return}
 if(a==='step'){phase=+id;savePhase();draw();root.querySelector('nav button[aria-current=true]').focus();return}
 if(a==='refresh'){await load();cache.clear();draw();return}
 if(a==='close'){dlg.close();return}
 if(a==='jump'){let ref=r.refs[j],s=Array.from(p.sources[ref.source])
 if(s.slice(ref.start,ref.end).join('')!==ref.quote)throw Error('Source changed. Recheck evidence.')
 modal(p.documents?.[ref.source]?.name||'Source '+(ref.source+1),'<pre>'+esc(s.slice(0,ref.start).join(''))+'<mark>'+esc(s.slice(ref.start,ref.end).join(''))+'</mark>'+esc(s.slice(ref.end).join(''))+'</pre>');dlg.querySelector('mark').scrollIntoView({block:'center'});return}
 if(a==='pick'){cache.set(id,e.target.textContent);$('answer'+id).value=e.target.textContent;return}
 if(a==='draft'||a==='approve'||a==='decline'){
 let answer=$('answer'+id).value.trim()
 if(!owner){if(a!=='draft'&&answer!==r.answer)throw Error('Save the edited answer before approval.')
 modal(a==='draft'?'Save this answer?':a==='decline'?'Request a revised answer?':'Approve this exact wording?', '<h2>'+r.field+' · '+esc(answer)+'</h2><p>Affects '+r.tasks.join(', ')+'. '+(a==='draft'?'Approval remains pending.':'This is the exact text being reviewed.')+'</p>'+identity(),btn('confirm:'+id+':'+a,a==='draft'?'Save draft':a==='decline'?'Request revision':'Approve wording','primary'));return}
 await write(a,{item:id,answer});return}
 if(a==='accept'||a==='reject'){modal(a==='accept'?'Approve change?':'Reject change?', '<p>'+esc(p.pending.sheet.request)+'</p><p>'+esc(p.pending.total)+'</p>'+identity(),btn('confirm:x:'+a,'Confirm '+a,'primary'));return}
 if(a==='confirm'){name=$('actor').value.trim();if(!name){$('actor').required=true;$('actor').reportValidity();return}dlg.close();await write(j,id==='x'?{}:{item:id,answer:$('answer'+id).value.trim()});return}
 if(a==='lock'){await write('lock');return}
 if(a==='export'){let l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}));l.download='scope-review.json';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),2000)}
 }catch(err){say(err.message)}finally{busy=false;root.removeAttribute('aria-busy')}
}
document.onchange=async e=>{
 let el=e.target
 if(el.id==='demoMode'){demo=el.checked;syncDemoVisibility();saveSourceDraft();return}
 if(el.type==='file'&&el.files[0]){
 const f=el.files[0], t=el.closest('article').querySelector('textarea')
 if(busy){say('Wait for the current task to finish.');return}
 busy=true;el.disabled=true;say('Reading '+f.name+'…')
 try{
 if(f.size>8*1024*1024)throw Error('Use a file under 8 MB.')
 let text=''
 if(/\.pdf$/i.test(f.name)){
 pdfjsLib.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.js'
 const pdf=await pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise
 try{
 if(pdf.numPages>25)throw Error('Split the PDF into files of 25 pages or fewer.')
 const pages=[]
 for(let n=1;n<=pdf.numPages;n++){
 const page=await pdf.getPage(n), content=await page.getTextContent()
 const value=content.items.map(it=>it.str).join(' ').trim()
 if(!value)throw Error('No text on page '+n+'. Check for scanned pages and supply selectable text.')
 pages.push(value)
 }
 text=pages.join('\n')
 }finally{await pdf.destroy()}
 }else if(/\.docx$/i.test(f.name))text=(await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()})).value
 else if(/\.(txt|md|csv|json)$/i.test(f.name))text=await f.text()
 else throw Error('Choose a supported file type.')
 if(!text.trim()||text.length>24000)throw Error('Use 1–24,000 readable characters per source.')
 if(t.value.trim()&&!confirm('Replace this source with extracted text?'))return
 t.value=text;t.dataset.file=f.name;demo=false;say('Loaded '+f.name+' · '+text.length+' characters. Check the text before comparing.')
 }catch(err){say('File could not be read. '+err.message)}finally{el.disabled=false;el.value='';busy=false}
 }
}
document.oninput=e=>{
 const el=e.target
 if(['filter','search'].includes(el.id)){
 let count=0
 document.querySelectorAll('[data-rank]').forEach(row=>{
 row.hidden=!['All',row.dataset.rank,row.dataset.status].includes($('filter').value)||!row.textContent.toLowerCase().includes($('search').value.toLowerCase())
 if(!row.hidden)count++
 });$('matches').textContent=count+' matching decisions';return}
 if(el.classList.contains('source')){demo=Boolean($('demoMode')?.checked);delete el.dataset.file;saveSourceDraft()}
 if(el.id==='recipient'){saveSourceDraft();return}
 if(el.id.startsWith('answer'))cache.set(el.id.slice(6),el.value)
 const f=$('sheet');if(!f)return
 if(el.name==='currency')f.querySelectorAll('[name=rate],[data-key=rate]').forEach(x=>x.value='')
 saveSheetDraft()
 const i=++preview
 $('total').textContent='Price pending'
 const msg=f.elements.request.value
 $('hint').textContent=classify(msg)||'Check each item against the frozen scope. Submit one change at a time.'
 if(!f.checkValidity())return
 setTimeout(async()=>{if(i!==preview||!f.isConnected)return
 try{let res=await api('/quote',sheetData(f));if(i===preview&&f.isConnected)$('total').textContent=res.total}
 catch(err){if(i===preview&&f.isConnected)$('total').textContent=err.message}},220)
}
document.onsubmit=async e=>{
 e.preventDefault();if(busy)return;busy=true;say('')
 try{await write('propose',{sheet:sheetData(e.target)});try{sessionStorage.removeItem(sheetDraftKey())}catch{}}catch(err){say(err.message)}finally{busy=false;root.removeAttribute('aria-busy')}
}
if(token)load().then(()=>{
 if(embedded&&options.get('stage')&&options.get('stage')!=='sample'){phase=Number(options.get('stage'));savePhase();draw()}
}).catch(err=>{say(err.message);root.innerHTML=accounts();$('accounts').open=true});else{start();if(!restoreSourceDraft()){prefill();if(fromSample){demo=true;$('demoMode').checked=true;syncDemoVisibility();$('inputs').innerHTML=sample.map((t,i)=>source(t,'Source '+(i+1))).join('');syncSourceCards();saveSourceDraft()}}}

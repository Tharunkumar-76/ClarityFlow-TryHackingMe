const app=document.querySelector('#app'), notice=document.querySelector('#status')
const client=location.pathname==='/review.html'
const token=client?location.hash.slice(1):''
let pid=''
function el(tag,text,parent=app){const node=document.createElement(tag);node.textContent=text;parent.append(node);return node}
function field(parent,name,type='text'){const label=el('label',name,parent), input=el(type==='textarea'?'textarea':'input','',label);if(type!=='textarea')input.type=type;return input}
function action(parent,label,fn){const btn=el('button',label,parent);btn.onclick=async()=>{btn.disabled=true;notice.textContent='';try{await fn()}catch(e){notice.textContent=e.message}finally{btn.disabled=false}}}
async function api(path,data){
 const headers={'Content-Type':'application/json'}
 if(client)headers['X-Review-Token']=token
 const r=await fetch(path,{method:data===undefined?'GET':'POST',headers,body:JSON.stringify(data),signal:AbortSignal.timeout(75000)})
 const value=await r.json()
 if(!r.ok)throw Object.assign(new Error(typeof value.detail==='string'?value.detail:'Invalid request ('+r.status+')'),{status:r.status})
 return value
}
function credentials(){
 app.replaceChildren();const box=el('section',''),name=field(box,'Username'),password=field(box,'Password (at least 10 characters)','password')
 for(const mode of ['Sign in','Register'])action(box,mode,async()=>{const data={name:name.value,password:password.value};if(mode==='Register')await api('/auth/register',data);await api('/auth/login',data);await refresh()})
}
async function refresh(){
 try{
 const projects=client?[]:await api('/projects')
 if(client&&!token)throw new Error('Open the review link supplied by the freelancer.')
 if(!client&&!projects.includes(pid))pid=projects[0]||''
 const p=client?await api('/review'):pid?await api('/projects/'+pid):null
 app.replaceChildren()
 action(app,'Sign out',async()=>{await api('/auth/logout',{});credentials()})
 if(!client){
 const box=el('section','');el('h2','Projects',box)
 for(const id of projects)action(box,id,async()=>{pid=id;await refresh()})
 const id=field(box,'New project ID'),source=field(box,'Original client message','textarea')
 action(box,'Create project',async()=>{await api('/projects',{id:id.value,source:source.value});pid=id.value;await refresh()})
 }
 if(!p)return
 const path='/projects/'+p.id
 const source=el('section','');el('h2',p.id,source);el('blockquote',p.source,source)
 if(!client){
 for(const mode of ['Local extraction','AI extraction'])action(source,mode,async()=>{
 if(mode==='AI extraction'&&!confirm('Send the original client message to the configured Studio model? Provider charges may apply.'))return
 const report=mode==='AI extraction'?await api(path+'/ai-analysis',{}):await api(path+'/analyze',{})
 for(const r of report.requirements){if(!p.reqs[r.id])await api(path+'/requirements',{id:r.id,title:r.title,quote:r.verbatim_quote,evidence:r.status})}
 await refresh()
 })
 if(Object.keys(p.reqs).length){
 const assets=el('details','',source);el('summary','Asset dependencies',assets)
 const asset=field(assets,'Asset name'),responsible=field(assets,'Responsible party'),rid=field(assets,'Requirement ID')
 const state=el('select','',assets);state.setAttribute('aria-label','Asset status')
 for(const option of ['requested','received','approved'])el('option',option,state)
 action(assets,'Save asset',async()=>{await api(path+'/assets',{name:asset.value,responsible:responsible.value,state:state.value,requirement:rid.value});await refresh()})
 for(const a of Object.values(p.assets||{}))el('p',a.name+' · '+a.responsible+' · '+a.state+' · '+a.requirement,assets)
 }
 if(p.baselines.length)action(source,'Open approved scope in Builder',()=>{
 const latest=p.baselines[p.baselines.length-1]
 const brief={project:p.id,version:latest.version,requirements:latest.requirements.map(r=>({id:r.id,title:r.title,scope:r.answer||r.quote}))}
 const link='http://127.0.0.1:8765/#approved='+encodeURIComponent(JSON.stringify(brief))
 window.open(link,'_blank','noopener,noreferrer')
 })
 const invitee=field(source,'Registered client username'),hours=field(source,'Invitation lifetime (hours)','number');hours.value='24'
 action(source,'Create client review link',async()=>{const res=await api(path+'/invite',{name:invitee.value,hours:Number(hours.value)});const link=field(source,'Copy this review link');link.value=location.origin+res.url;link.readOnly=true;link.select()})
 action(source,'Revoke all project invitations',async()=>{await api(path+'/revoke',{});notice.textContent='Invitations revoked'})
 action(source,'Snapshot approved scope',async()=>{await api(path+'/baseline',{});await refresh()})
 }
 for(const r of Object.values(p.reqs)){
 const box=el('section','');el('h3',r.id+' · '+r.title,box);el('blockquote',r.quote||'No source quote',box)
 el('p',[r.evidence,r.agreement,r.delivery].join(' · '),box)
 if(r.answer)el('p','Client clarification: '+r.answer,box)
 if(r.verification)el('p','Verification: '+r.verification,box)
 if(client&&r.agreement==='awaiting'){
 const answer=field(box,'Clarification')
 for(const choice of ['approved','rejected'])action(box,choice,async()=>{await api(path+'/decisions',{req_id:r.id,agreement:choice,answer:answer.value});await refresh()})
 }
 if(r.agreement==='approved'){
 const next=({not_started:'in_progress',in_progress:'implemented',implemented:'verified',verified:'accepted'})[r.delivery]
 if(next&&client===(next==='accepted')){
 const note=next==='verified'?field(box,'Verification evidence'):null
 action(box,'Mark '+next,async()=>{await api(path+'/delivery',{req_id:r.id,to:next,evidence_note:note?.value||''});await refresh()})
 }
 }
 }
 if(p.baselines.length&&!client){
 const version=p.baselines.at(-1).version
 const box=el('section','');el('h2','Estimate approved work',box)
 const hours=field(box,'Hours','number'),rate=field(box,'Hourly rate','number'),currency=el('select','',box)
 currency.setAttribute('aria-label','Currency')
 for(const code of ['INR','USD','EUR','GBP'])el('option',code,currency)
 action(box,'Save estimate',async()=>{await api(path+'/estimates',{version,hours:Number(hours.value),hourly_cents:Math.round(Number(rate.value)*100),currency:currency.value});await refresh()})
 for(const e of p.estimates||[])el('p','Scope v'+e.version+' · '+e.hours+' hours · '+new Intl.NumberFormat(undefined,{style:'currency',currency:e.currency}).format(e.total_cents/100),box)
 const changes=el('section','');el('h2','Propose a scope change',changes)
 const msg=field(changes,'Original client message','textarea'),proposal=field(changes,'Proposed addition','textarea')
 action(changes,'Send for client review',async()=>{await api(path+'/changes',{version,message:msg.value,proposal:proposal.value});await refresh()})
 }
 for(const c of p.changes||[]){
 const box=el('section','');el('h3','Scope change · '+c.status,box);el('blockquote',c.message,box);el('p',c.proposal,box)
 if(client&&['awaiting','deferred'].includes(c.status))for(const decision of ['approved','deferred','rejected'])action(box,decision,async()=>{await api(path+'/changes/'+c.id+'/decision',{decision});await refresh()})
 }
 for(const b of p.baselines){const box=el('details','');el('summary','Approved scope v'+b.version,box);for(const r of b.requirements)el('p',r.id+' · '+r.title+' — '+(r.answer||r.quote),box)}
 }catch(e){if(e.status===401)credentials();else{app.replaceChildren();notice.textContent=e.message}}
}
refresh()

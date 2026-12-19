import { StudioBrand } from './components/Header'
import {QuickActions} from './QuickActions'
import {Scan,MonitorSmartphone,Save,Archive,Settings} from 'lucide-react'
import { Gallery } from './Gallery'
import { projectZip } from './archive'
import { ProviderSettings } from './ProviderSettings'
import type { Provider } from './ProviderSettings'
import { SAMPLE_CAFE_REQUEST } from './data/mockCafeData'
import {useState,useEffect,useRef} from 'react'
import {applyChanges,blank,documentFor,parseBlueprint,designNotes} from './builder'
import type {Blueprint,Files,Path} from './builder'
import App from './App'
import './studio.css'
type Version={request:string,files:Files,plan:string[]}
type Project={id:string,name:string,versions:Version[],files:Files}
const fresh=():Project=>({id:crypto.randomUUID(),name:'Untitled project',versions:[],files:{...blank}})
const sample:Files={'index.html':'<main><small>FIELD NOTES</small><h1>My reading list</h1><form><label>Book title <input required></label><button>Add book</button></form><ul></ul></main>','style.css':'body{font:17px system-ui;background:#f5f0e5;color:#24372e}main{max-width:540px;margin:10vh auto;padding:30px}h1{font:48px Georgia}button,input{padding:10px}button{background:#24372e;color:white}','app.js':"document.querySelector('form').onsubmit=e=>{e.preventDefault();const input=document.querySelector('input');const item=document.createElement('li');item.textContent=input.value;document.querySelector('ul').append(item);input.value=''}"}
function FileTree({files,onSelect,prefix=''}:{files:string[],onSelect:(path:string)=>void,prefix?:string}){
 const entries=[...new Set(files.map(file=>file.split('/')[0]))].sort()
 return <ul className="file-tree">{entries.map(entry=>{
   const children=files.filter(file=>file.startsWith(entry+'/')).map(file=>file.slice(entry.length+1))
   return <li key={entry}>{children.length?<details open><summary>{entry}</summary><FileTree files={children} prefix={prefix+entry+'/'} onSelect={onSelect}/></details>:<button onClick={()=>onSelect(prefix+entry)}>{entry}</button>}</li>
 })}</ul>
}
function readHandoff(){
 if(!location.hash.startsWith('#approved='))return null
 try{
   const data=JSON.parse(decodeURIComponent(location.hash.slice(10)))
   if(typeof data.project!=='string'||!Array.isArray(data.requirements)||!data.requirements.length)return null
   const project={...fresh(),name:data.project+' · scope v'+data.version}
   return {project,brief:JSON.stringify(data,null,2)}
 }catch{return null}
}
const incoming=readHandoff()
if(incoming)history.replaceState(null,'',location.pathname+location.search)
export default function Studio(){
 const [projects,setProjects]=useState<Project[]>(()=>{const s=localStorage.getItem('cf.projects.v1');const old:Project[]=s?JSON.parse(s):[];return incoming?[incoming.project,...old]:old.length?old:[fresh()]})
 const [id,select]=useState(projects[0].id),[path,setPath]=useState<Path>('index.html'),[request,setRequest]=useState(incoming?.brief??''),[message,status]=useState(''),[mobile,setMobile]=useState(false),[brief,setBrief]=useState(false),[busy,setBusy]=useState(false)
 const [clarification,setClarification]=useState({source:'',sample:false,revision:0})
 const [approvedBrief,setApprovedBrief]=useState(incoming?.brief??'')
 function clarify(source:string,sample=false){
   if(!sample&&!window.confirm('Send this request to the configured model for analysis? Provider usage charges may apply.'))return
   setClarification(previous=>({source,sample,revision:previous.revision+1}))
   setBrief(true)
 }
 const [provider,setProvider]=useState<Provider>(()=>JSON.parse(localStorage.getItem('cf.provider')??'{"provider":"openai","model":""}'))
 const [settings,setSettings]=useState(false)
 const [inspect,setInspect]=useState(false)
 const [element,setElement]=useState<{file:string,index:number,text:string|null,color:string,padding:string}|null>(null)
 const [draft,setDraft]=useState<Blueprint|null>(null)
 const [previewError,setPreviewError]=useState<{message:string,file?:string}|null>(null)
 const [entry,setEntry]=useState('index.html')
 const frame=useRef<HTMLIFrameElement>(null)
 const abort=useRef<AbortController|null>(null)
 const project=projects.find(p=>p.id===id)!
 function persist(next:Project[]){
   setProjects(next)
   try{localStorage.setItem('cf.projects.v1',JSON.stringify(next))}
   catch{status('Browser storage full. Export your changes before closing.')}
 }
 useEffect(()=>{
   if(incoming)localStorage.setItem('cf.projects.v1',JSON.stringify(projects))
 },[projects])
 const empty=!Object.values(project.files).some(Boolean)
 useEffect(()=>{
   function receive(event:MessageEvent){
     if(event.source!==frame.current?.contentWindow||event.origin!=='null')return
     const data=event.data
     if(inspect&&data?.type==='clarityflow-inspect'&&typeof data.file==='string'&&data.file.endsWith('.html')&&Object.hasOwn(project.files,data.file)&&Number.isSafeInteger(data.index)&&data.index>=0&&
        (data.text===null||typeof data.text==='string')&&typeof data.color==='string'&&typeof data.padding==='string'){
       setPath(data.file);setElement({file:data.file,index:data.index,text:data.text,color:data.color,padding:data.padding});return
     }
     if(data?.type!=='clarityflow-preview-error'||typeof data.message!=='string')return
     const file=typeof event.data.file==='string'&&Object.hasOwn(project.files,event.data.file)?event.data.file:undefined
     setPreviewError({message:event.data.message.slice(0,1000),file})
   }
   window.addEventListener('message',receive)
   return ()=>window.removeEventListener('message',receive)
 },[project.files,inspect])
 const change=(next:Project)=>{
   if(next.files!==project.files)setElement(null)
   if(next.files!==project.files)setPreviewError(null)
   persist(projects.map(p=>p.id===next.id?next:p))
 }
 function commit(files:Files,label:string,plan:string[]){change({...project,files,versions:[...project.versions,{files,request:label,plan}]});status('Checkpoint saved')}
 async function build(approve=false,repair=false,handoff=""){
   const repairFile=previewError?.file??(/\.(js|html)$/.test(path)?path:undefined)??'index.html'
   const prompt=repair?'Fix the reported preview error with a minimal change.':handoff||request
   if (!prompt.trim()||busy)return
   if(!window.confirm('Send this request and current project files to the configured model? Provider usage charges may apply.'))return
   const controller=new AbortController();abort.current=controller;setBusy(true);status(empty&&!approve&&!handoff?'Planning project…':'Generating changes…')
   const timer=setTimeout(()=>controller.abort(),65000)
   try{const r=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt,providerSettings:provider,files:project.files,approvedBrief:handoff||approvedBrief||undefined,error:repair&&previewError?{message:previewError.message,file:repairFile}:undefined,stage:repair?'repair':empty?(handoff?'brief':approve?'build':'blueprint'):'edit',blueprint:approve?parseBlueprint(draft):undefined}),signal:controller.signal})
     if(!r.headers.get('content-type')?.includes('application/json'))throw Error('AI requires the local ClarityFlow server. The sample, editor and export work offline.')
     const result=await r.json();if(!r.ok)throw Error(result.error||'Generation failed')
     if(empty&&!approve&&!handoff){setDraft(parseBlueprint(result));status('Review your blueprint');return}
     if(approve&&draft&&(!draft.files.every(file=>Object.hasOwn(result.changes??{},file))||Object.keys(result.changes??{}).some(file=>!draft.files.includes(file))))throw Error('Generated files must match the approved blueprint')
     if(!Array.isArray(result.plan)||!result.plan.every((x:unknown)=>typeof x==='string'))throw Error('Invalid model plan')
     if(repair&&Object.keys(result.changes??{}).some(file=>file!==repairFile))throw Error('Repair returned changes outside '+repairFile)
     const files=applyChanges(approve?{}:project.files,result.changes)
     if(!approve&&!Object.keys(files).some(file=>files[file]!==project.files[file])){status('The model returned no source changes');return}
     if(!repair&&!files['DESIGN.md'])files['DESIGN.md']=designNotes(files)
     commit(files,repair?'Repair '+repairFile:prompt,result.plan)
     setDraft(null)
     if(approve)setPath('index.html')
     if(!repair)setRequest('')
   }catch(e){status(e instanceof Error?e.message:'Generation failed')}finally{clearTimeout(timer);setBusy(false)}
 }
 const activeEntry=entry in project.files?entry:'index.html'
 function download(zip=false){
   const html=documentFor(project.files,false,activeEntry)
   const files={...project.files,'DESIGN.md':project.files['DESIGN.md']??designNotes(project.files),
     'README.md':project.files['README.md']??'# '+project.name+'\n\nOpen preview/standalone.html to run the bundled application. Source files are included for editing.\n'}
   const blob=zip?projectZip(files,html):new Blob([html],{type:'text/html'})
   const url=URL.createObjectURL(blob)
   const link=document.createElement('a');link.href=url;link.download=zip?'clarityflow-project.zip':'index.html';link.click()
   setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 function applyElement(){
   if(!element)return
   const template=document.createElement('template')
   template.innerHTML=project.files[element.file]??''
   const node=template.content.querySelectorAll('*')[element.index]
   if(!(node instanceof HTMLElement)&&!(node instanceof SVGElement))return
   if(element.text!==null&&!node.children.length)node.textContent=element.text
   if(CSS.supports('color',element.color))node.style.color=element.color
   if(CSS.supports('padding',element.padding))node.style.padding=element.padding
   commit({...project.files,[element.file]:template.innerHTML},'Inspect element edit',[])
   setElement(null)
 }
 function openProject(next:string){
   select(next);setInspect(false);setElement(null);setBrief(false);status('');setDraft(null);setApprovedBrief('');setPath('index.html');setEntry('index.html');setPreviewError(null);setRequest('')
   setClarification(previous=>({source:'',sample:false,revision:previous.revision+1}))
 }
 return <main className="studio" data-processing={busy}><header>
 <StudioBrand/>
 <nav aria-label="Workflow" data-step={brief?1:2}><button aria-pressed={brief} disabled={busy} onClick={()=>setBrief(true)}>1. Clarify &amp; Brief</button><button aria-pressed={!brief} disabled={busy} onClick={()=>setBrief(false)}>2. Build &amp; Preview</button></nav>
 <div className="header-actions"><button disabled={busy} onClick={()=>setSettings(true)}>Model settings</button><details><summary>Projects</summary><div className="project-menu"><select aria-label="Select project" value={id} disabled={busy} onChange={event=>openProject(event.target.value)}>{projects.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select><input aria-label="Project name" disabled={busy} value={project.name} onChange={event=>change({...project,name:event.target.value})}/><button disabled={busy} onClick={()=>{const p=fresh();persist([...projects,p]);openProject(p.id)}}>New project</button></div></details><button disabled={busy} onClick={()=>clarify(SAMPLE_CAFE_REQUEST,true)}>Load Sample</button></div></header>
 {settings&&<ProviderSettings value={provider} onClose={()=>setSettings(false)} onSave={value=>{
   const {key,...preferences}=value
   localStorage.setItem('cf.provider',JSON.stringify(preferences))
   setProvider({...preferences,key});setSettings(false)
 }}/>}
 <div hidden={!brief}><App provider={provider} key={clarification.revision} source={clarification.source} sample={clarification.sample} onApprove={value=>{setApprovedBrief(value);setRequest(value);setDraft(null);setBrief(false);void build(false,false,value)}}/></div>
 <fieldset hidden={brief} disabled={busy}>
 <div className={empty?"landing":"panels"}><section>{empty?<><h1>What will you <em>build?</em></h1><p>Describe an app to start building in ClarityFlow.</p></>:<h2>Build request</h2>}<textarea aria-label="Build request" placeholder="Build a reading tracker with a searchable shelf…" value={request} onChange={e=>setRequest(e.target.value)}/><div><button className="primary" disabled={!request.trim()} onClick={()=>empty&&!approvedBrief?clarify(request):void build(false,false,empty?approvedBrief:"")}>{empty?(approvedBrief?"Build approved brief":"Clarify request"):"Generate changes"}</button> <button disabled={Object.values(project.files).some(Boolean)} onClick={()=>commit(sample,'Reading list sample',['Add books to a list'])}>Load builder sample</button>{empty&&!approvedBrief&&<button disabled={!request.trim()} onClick={()=>void build()}>Quick Build</button>}</div>
 {draft&&empty&&<section className="blueprint"><h2>Project blueprint</h2>{(['pages','components','files'] as const).map(key=><label key={key}>{key}<textarea value={draft[key].join('\n')} onChange={event=>setDraft({...draft,[key]:event.target.value.split('\n')})}/></label>)}<button className="primary" onClick={()=>void build(true)}>Approve &amp; generate</button></section>}{empty&&<div className="starters">{["Task tracker","Portfolio","Recipe organizer"].map(name=><button key={name} onClick={()=>setRequest("Build a responsive "+name.toLowerCase()+" with useful sample data.")}>{name}</button>)}</div>}{!empty&&<><details className="motion-panel" open><summary>Source files</summary><FileTree files={Object.keys(project.files)} onSelect={file=>{setPath(file);if(file.endsWith('.html')){setEntry(file);setElement(null)}}}/></details><textarea className="code" aria-label={path} spellCheck={false} value={project.files[path]??''} onChange={e=>change({...project,files:{...project.files,[path]:e.target.value}})}/><button onClick={()=>commit(project.files,'Manual checkpoint',[])}>Save checkpoint</button></>}</section>
 {!empty&&<section><div className="bar"><h2>Live preview</h2><button onClick={()=>setMobile(!mobile)}>{mobile?'Desktop width':'Mobile width'}</button><button disabled={!project.files['index.html']} onClick={()=>download()}>Export HTML</button><button onClick={()=>download(true)}>Export ZIP</button><button aria-pressed={inspect} onClick={()=>{setInspect(!inspect);setElement(null)}}>Inspect Element</button></div>{project.files['index.html']?<iframe ref={frame} title="Generated application" sandbox="allow-scripts" style={{width:mobile?'min(375px,100%)':'100%'}} srcDoc={documentFor(project.files,true,activeEntry,inspect)}/>:<p className="empty">Generate a project or load the reading list to see it here.</p>}
 {Object.keys(project.files).filter(file=>file.endsWith('.html')).length>1&&<label>Preview page <select value={entry} onChange={event=>{setEntry(event.target.value);setElement(null);setPreviewError(null)}}>{Object.keys(project.files).filter(file=>file.endsWith('.html')).map(file=><option key={file}>{file}</option>)}</select></label>}
 {previewError&&<div className="preview-error" role="alert"><p>{previewError.file&&previewError.file+' · '}{previewError.message}</p>{!previewError.file&&<label>Repair file <select value={path} onChange={event=>setPath(event.target.value)}>{Object.keys(project.files).filter(file=>file.endsWith('.js')||file.endsWith('.html')).map(file=><option key={file}>{file}</option>)}</select></label>}<button className="primary" disabled={!previewError.file&&!/\.(js|html)$/.test(path)} onClick={()=>void build(false,true)}>Auto-Fix with AI</button></div>}
 {inspect&&element&&<div className="inspect-form">
 {element.text!==null&&<label>Text<input value={element.text} onChange={event=>setElement({...element,text:event.target.value})}/></label>}
 <label>Text color<input value={element.color} onChange={event=>setElement({...element,color:event.target.value})}/></label>
 <label>Padding<input value={element.padding} onChange={event=>setElement({...element,padding:event.target.value})}/></label>
 <button onClick={applyElement}>Apply to source</button></div>}
 <details className="motion-panel" open><summary>Version history</summary>{project.versions.map((v,i)=><details key={i}><summary>{i+1}. {v.request}</summary><p>{v.plan.join(' · ')}</p>{Object.keys(v.files).filter(k=>v.files[k]!== (project.versions[i-1]?.files[k]??'')).map(k=><details key={k}><summary>{k}</summary><pre>{v.files[k]}</pre></details>)}<button onClick={()=>{if(confirm('Restore this version over current edits?'))commit(v.files,'Restored version '+(i+1),v.plan)}}>Restore</button></details>)}</details></section>}</div>{empty&&<Gallery onRemix={prompt=>{setApprovedBrief('');setDraft(null);setRequest(prompt);document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Build request"]')?.focus()}}/>}</fieldset>
 {!empty&&!brief&&<QuickActions disabled={busy} actions={[
   {label:'Inspect Element',icon:Scan,active:inspect,run:()=>{setInspect(!inspect);setElement(null)}},
   {label:mobile?'Desktop viewport':'Mobile viewport',icon:MonitorSmartphone,active:mobile,run:()=>setMobile(!mobile)},
   {label:'Save checkpoint',icon:Save,run:()=>commit(project.files,'Manual checkpoint',[])},
   {label:'Export ZIP',icon:Archive,run:()=>download(true)},
   {label:'Model settings',icon:Settings,run:()=>setSettings(true)}
 ]}/>}
 <p role="status" aria-busy={busy}>{message}</p>{busy&&<button onClick={()=>abort.current?.abort()}>Cancel request</button>}</main>
}

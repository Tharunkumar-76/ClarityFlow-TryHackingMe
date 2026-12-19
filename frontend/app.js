const $ = (s) => document.querySelector(s);
const modal = $('#analysisModal'), results = $('#resultsView'), input = $('#requestInput');
let current = null, activeTab = 'audit';
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2300)}
function openModal(){modal.classList.add('open');modal.setAttribute('aria-hidden','false');input.focus()}
function closeModal(){modal.classList.remove('open');modal.setAttribute('aria-hidden','true')}
$('#startBtn').onclick=openModal;$('#newAnalysisNav').onclick=openModal;$('#closeModal').onclick=closeModal;$('#cancelBtn').onclick=closeModal;
$('#loadSample')?.remove();input.addEventListener('input',updateCount);function updateCount(){$('#charCount').textContent=input.value.length.toLocaleString()+' characters'}
$('#themeToggle').onclick=()=>document.body.classList.toggle('dark');
$('#viewAllBtn').onclick=()=>toast('You are viewing all recent analyses.');
$('#emptyStart')?.addEventListener('click',openModal);
$('#analyzeBtn').onclick=async()=>{
 if(uploadBusy){toast("Please wait until file preparation is complete.");return}
 if(!input.value.trim()&&!attachedDocumentText.trim()){toast('Add a client request or upload source files first.');input.focus();return}
 const btn=$("#analyzeBtn"),panel=$("#analysisProgress"),title=$("#analysisProgressTitle"),detail=$("#analysisProgressDetail");
 const started=Date.now();btn.disabled=true;btn.textContent="Analysing…";if(panel)panel.hidden=false;
 const stages=[
  ["Reading the request","Organising the source text and document context…"],
  ["Structuring requirements","Separating stated needs from background information…"],
  ["Preparing the review","Checking unclear details and possible conflicts…"]
 ];
 for(let i=0;i<stages.length;i++){if(title)title.textContent=stages[i][0];if(detail)detail.textContent=stages[i][1];await wait(760);}
 const remaining=Math.max(0,2500-(Date.now()-started));if(remaining)await wait(remaining);
 try{await runAnalysis();}finally{btn.disabled=false;btn.innerHTML='Analyze request <span>✦</span>';if(panel)panel.hidden=true;}
};
function makeAnalysis(text){
 const clean=String(text||"").replace(/\r/g,"").trim();
 // A structured dataset is not a requirements brief. Never turn data rows into fake confirmed requirements.
 const datasetMatch=clean.match(/SOURCE FILE:\s*([^\n]+\.(?:csv|xlsx?|xls))\b/i);
 const headerLine=clean.split(/\n/).find(line=>line.includes(","))||"";
 const looksLikeDataset=!!datasetMatch && ((/\b(author_id|dataset_title|dataset_ref|dataset_size|file_count|file_types|created_at|updated_at)\b/i.test(headerLine)) || (headerLine.split(",").length>=6 && (clean.match(/\n/g)||[]).length>=5));
 if(looksLikeDataset){
   const rows=clean.split(/\n/).filter(line=>line.includes(","));
   const preview=rows.slice(0,7).join("\n");
   const req=[
    {id:"REQ-01",title:"What outcome should this dataset support?",desc:"The uploaded file contains structured records. It does not state the client’s intended product outcome or business problem.",status:"missing",quote:null,category:"Project objective"},
    {id:"REQ-02",title:"Who are the intended users or stakeholders?",desc:"Target users cannot be reliably inferred from dataset metadata.",status:"missing",quote:null,category:"Users"},
    {id:"REQ-03",title:"Which fields are inputs, identifiers, and target values?",desc:"Column headings are visible, but their roles and business meaning need confirmation.",status:"unclear",quote:headerLine.slice(0,500)||null,category:"Data context"},
    {id:"REQ-04",title:"What defines a successful deliverable?",desc:"No measurable acceptance criteria or delivery timeline are stated in this dataset.",status:"missing",quote:null,category:"Delivery"}
   ];
   const questions=[
    {priority:"P1",text:"What problem are we solving with this dataset?",context:"Please provide the original client brief or intended analysis objective."},
    {priority:"P1",text:"Who will use the resulting product, model, or report?",context:"The dataset does not identify the intended audience."},
    {priority:"P2",text:"What does each column represent, and which is the target variable?",context:"Column names alone are not enough to assign field meaning."},
    {priority:"P2",text:"What accuracy, quality, or business outcome is expected?",context:"Success criteria need to be agreed with the client."}
   ];
   return {text:clean,req,confirmed:0,unclear:1,miss:3,score:0,questions,brief:[
    {label:"Source type",content:`${datasetMatch[1]} is recognised as a structured dataset. The preview below shows the header and a few rows only.`,tbc:false},
    {label:"What can be confirmed",content:"A tabular data source was supplied. No product features, scope, or client commitments are inferred from its records.",tbc:false},
    {label:"Open decisions",content:"Project objective, target users, field definitions, expected outcome, acceptance criteria, and timeline remain to be confirmed.",tbc:true}
   ],conflicts:[],contradiction:false,checklist:[],sourceKind:"dataset",sourcePreview:preview,sourceLength:clean.length,duplicateCount:0};
 }
 const sentences=clean.split(/(?<=[.!?])\s+|\n+|(?<=;)\s+/).map(x=>x.trim().replace(/^[•*-\s\d.)]+/,"")).filter(x=>x.length>12);
 const req=[],seen=new Set();
 const actionPattern=/\b(will|must|shall|need(?:s)? to|required to|should|build|create|develop|provide|allow|enable|support|include|integrate|implement|deliver|design|automate|track|manage|display|send|generate|store|export|upload|notify|users can|customer can|system can|administrator can)\b/i;
 const uncertaintyPattern=/\b(maybe|might|may|possibly|perhaps|not sure|tbd|to be decided|depends|could be|open question|unclear|approximately|around|for example|such as)\b/i;
 const negation=/\b(no|not|never|without|exclude|doesn't|does not|won't|will not|cannot|can't)\b/i;
 const add=(title,desc,status,quote,category="Requirement")=>req.push({id:`REQ-${String(req.length+1).padStart(2,"0")}`,title,desc,status,quote,category});
 for(const sentence of sentences){
   const normalized=sentence.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
   if(seen.has(normalized))continue;seen.add(normalized);
   if(!actionPattern.test(sentence))continue;
   const uncertain=uncertaintyPattern.test(sentence)||/\b(or|either|unless|but|subject to|pending)\b/i.test(sentence);
   add(sentence.replace(/[.!?;]+$/,"").slice(0,125),
     uncertain?"Tentative, conditional, or alternative wording appears in the source. Confirm the exact decision before approval.":"The source explicitly describes this action, capability, or expected outcome.",
     uncertain?"unclear":"confirmed",sentence,/security|privacy|encrypt|permission|access|login|authentication/i.test(sentence)?"Security":/deadline|launch|date|week|month|day/i.test(sentence)?"Timeline":/budget|cost|price|₹|\$|€|payment/i.test(sentence)?"Commercial":/user|customer|admin|staff|client/i.test(sentence)?"User / workflow":"Requirement");
 }
 if(!req.length){
   sentences.slice(0,8).forEach(sentence=>add(sentence.slice(0,125),"Source context captured, but no explicit commitment was detected. Clarify whether this is a requirement or background information.","unclear",sentence,"Context"));
 }
 // Contradictions are only flagged when the same subject/feature is described positively and negatively.
 const conflicts=[];
 const featureTerms=["online payment","card payment","cash payment","offline payment","mobile app","web app","email notification","sms notification","user registration","guest checkout","data export","cloud storage"];
 for(const term of featureTerms){
   const related=sentences.filter(x=>x.toLowerCase().includes(term));
   if(related.some(x=>negation.test(x))&&related.some(x=>!negation.test(x))){
     conflicts.push({term,quotes:related});
     related.forEach(line=>{const r=req.find(x=>x.quote===line);if(r)r.status="unclear";});
   }
 }
 const missing=[];
 if(!/\b(deadline|due date|launch date|delivery date|by\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d)|within\s+\d+\s+(day|week|month))\b/i.test(clean))missing.push(["Delivery timeline","No deadline or delivery window was found."]);
 if(!/\b(budget|cost|price|pricing|₹|\$|€|inr)\b/i.test(clean))missing.push(["Budget / commercial constraints","No budget, pricing, or cost constraint was found."]);
 if(!/\b(acceptance criteria|success criteria|definition of done|done when|approved when)\b/i.test(clean))missing.push(["Acceptance criteria","No measurable completion or approval criteria were found."]);
 if(!/\b(target user|end user|customer|admin|administrator|staff|operator|audience)\b/i.test(clean))missing.push(["Primary users","The intended users or audience were not clearly identified."]);
 missing.forEach(([title,desc])=>add(title,desc,"missing",null,"Clarification area"));
 const confirmed=req.filter(r=>r.status==="confirmed").length,unclear=req.filter(r=>r.status==="unclear").length,miss=req.filter(r=>r.status==="missing").length;
 const score=req.length?Math.round((confirmed*100+unclear*40)/req.length):0;
 const questions=[];
 req.filter(r=>r.status!=="confirmed").forEach((r,i)=>questions.push({priority:i<3?"P1":i<6?"P2":"P3",text:r.status==="missing"?`What should be agreed for ${r.title.toLowerCase()}?`:`Can you confirm the exact expectation for: ${r.title}?`,context:r.desc}));
 const brief=[
  {label:"Project overview",content:"To be completed with the client’s agreed objective, target users, and intended outcome. These details are not inferred from the source.",tbc:true},
  {label:"Confirmed scope",content:req.filter(r=>r.status==="confirmed").map(r=>"• "+r.title).join("\n")||"No confirmed commitments were detected. Confirm scope with the client.",tbc:false},
  {label:"Open decisions",content:req.filter(r=>r.status!=="confirmed").map(r=>"• To be confirmed: "+r.title).join("\n")||"No open decisions were detected by the local review rules.",tbc:true}
 ];
 const categoryCounts={};req.forEach(r=>categoryCounts[r.category]=(categoryCounts[r.category]||0)+1);
 const duplicateCount=Math.max(0,clean.split(/\n/).filter(Boolean).length-new Set(clean.split(/\n/).filter(Boolean).map(x=>x.toLowerCase().trim())).size);
 return {text:clean,req,confirmed,unclear,miss,score,questions,brief,conflicts,contradiction:conflicts.length>0,categoryCounts,duplicateCount,sourceLength:clean.length,checklist:req.filter(r=>r.status==="confirmed").map((r,i)=>({id:i+1,text:r.title,done:false}))};
}

async function sharedAnalysis(text){
 try{const r=await fetch('/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal:AbortSignal.timeout(8000)});if(!r.ok)return null;const a=await r.json();
 const req=a.requirements.map(x=>({id:x.id,title:x.title,desc:x.description+(x.reason?' ('+x.reason+')':''),status:x.status,quote:x.verbatim_quote,category:x.category||'General',priority:x.priority,start:x.start_offset,end:x.end_offset}));
 const un=req.filter(r=>r.status!=='confirmed');const cats={};req.forEach(r=>cats[r.category]=(cats[r.category]||0)+1);
 const conflicts=a.conflicts.map(c=>({term:c.title,quotes:(c.quotes||[]).map(q=>q.quote)}));
 return {text,req,confirmed:a.readiness.confirmed,unclear:a.readiness.unclear,miss:a.readiness.missing,score:a.readiness_score,mode:'Local rule-based analysis (shared engine, no AI key used)',readiness:a.readiness,
  questions:a.clarification_questions.map(q=>({priority:q.priority,text:q.question,context:q.reason||q.context})),
  brief:[{label:'Confirmed scope',content:a.brief[0].content},{label:'Unresolved items (To be confirmed)',content:un.map(r=>r.title).join('\n')||'None',tbc:true}],
  conflicts,contradiction:conflicts.length>0,categoryCounts:cats,duplicateCount:0,sourceLength:text.length,checklist:req.filter(r=>r.status==='confirmed').map((r,i)=>({id:i+1,text:r.title,done:false}))};
 }catch{return null}
}
function extract(text,re){const m=text.match(re);return m?m[0].trim():null}
async function runAnalysis(){const fullSource=[input.value.trim(),attachedDocumentText.trim()].filter(Boolean).join('\n\n');current=await sharedAnalysis(fullSource);if(!current){current=makeAnalysis(fullSource);current.mode='Offline browser fallback (server unavailable)'}closeModal();activeTab='audit';$('#sourceText').textContent=current.sourceKind==='dataset'?current.sourcePreview+'\n\n[Preview limited to the header and first rows.]':current.text.slice(0,10000)+(current.text.length>10000?'\n\n[Source preview truncated.]':'');$('#readinessValue').textContent=current.score;$('#readinessRing').style.background=`conic-gradient(#8a70dd ${current.score}%, #e7e0fb 0)`;$('#auditCount').textContent=current.req.length;$('#questionCount').textContent=current.questions.length;results.classList.add('open');results.setAttribute('aria-hidden','false');document.body.classList.add("results-open");renderTab();}
$('#backHome').onclick=()=>{results.classList.remove('open');results.setAttribute('aria-hidden','true');document.body.classList.remove("results-open");};
$("#toggleSourcePanel")?.addEventListener("click",()=>{
 const layout=$(".results-layout"),btn=$("#toggleSourcePanel");if(!layout||!btn)return;
 const collapsed=layout.classList.toggle("source-collapsed");
 btn.textContent=collapsed?"Show source +":"Collapse −";
 btn.setAttribute("aria-expanded",String(!collapsed));
});

document.querySelectorAll('.tab-btn').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');activeTab=b.dataset.tab;renderTab()});
function conflictHtml(){return '<div class="conflict-banner"><strong>⚠ Conflicting instructions detected</strong><p>The source contains opposing statements about: '+current.conflicts.map(x=>escapeHtml(x.term)).join(', ')+'. Review the linked source wording and ask the client to resolve each conflict.</p></div>'}
function renderTab(){const c=$('#tabContent');if(!current)return;if(activeTab==='audit'){c.innerHTML=`${current.sourceKind==='dataset'?'<div class="dataset-notice"><strong>Structured dataset detected — not a client brief</strong><p>Dataset rows are not treated as confirmed requirements. Add the client request or describe the intended project outcome for a meaningful requirements review.</p></div>':''}<div class="analysis-insight"><div><strong>Review snapshot</strong><small>${current.req.length} review item(s) · ${current.sourceLength.toLocaleString()} source characters</small></div><span>${current.conflicts.length} potential conflict(s)</span><span>${current.duplicateCount} repeated line(s)</span></div><div class="finding-summary"><div class="summary-chip confirmed"><strong>${current.confirmed}</strong><small>Confirmed</small></div><div class="summary-chip unclear"><strong>${current.unclear}</strong><small>Unclear</small></div><div class="summary-chip missing"><strong>${current.miss}</strong><small>Missing</small></div></div>${current.contradiction?conflictHtml():''}<div class="requirement-tools"><input id="requirementSearch" placeholder="Search requirements or evidence…" aria-label="Search requirements"><select id="requirementFilter" aria-label="Filter requirements"><option value="all">All statuses</option><option value="confirmed">Confirmed</option><option value="unclear">Unclear</option><option value="missing">Missing</option></select></div><div id="requirementList">${current.req.map(r=>`<article class="requirement"><div class="req-top"><span class="req-id">${r.id}</span><span class="req-status ${r.status}">${r.status[0].toUpperCase()+r.status.slice(1)}</span></div><h3>${escapeHtml(r.title)}</h3><p>${escapeHtml(r.desc)}</p>${r.quote?`<div class="evidence">“${escapeHtml(r.quote)}”</div>`:'<div class="evidence">No direct evidence found in the source. This is marked missing rather than assumed.</div>'}</article>`).join('')}</div>`;const rq=$("#requirementSearch"),rf=$("#requirementFilter"),list=$("#requirementList");const filterReq=()=>{const term=(rq.value||"").toLowerCase(),status=rf.value;let shown=0;list.querySelectorAll(".requirement").forEach((card,i)=>{const req=current.req[i],ok=(status==="all"||req.status===status)&&(!term||(req.title+" "+req.desc+" "+(req.quote||"")).toLowerCase().includes(term));card.style.display=ok?"":"none";if(ok)shown++;});let empty=$("#noRequirementMatches");if(!shown){if(!empty){empty=document.createElement("p");empty.id="noRequirementMatches";empty.className="subtitle";empty.textContent="No requirements match these filters.";list.after(empty);}}else empty?.remove();};rq.oninput=filterReq;rf.onchange=filterReq;}
if(activeTab==='brief'){c.innerHTML=`<button class="copy-btn" id="copyBrief">Copy project brief</button>${current.brief.map(b=>`<article class="brief-section"><h3>${escapeHtml(b.label)}</h3>${b.tbc?'<span class="tbc">Contains items to be confirmed</span>':''}<p>${escapeHtml(b.content)}</p></article>`).join('')}<h3 class="checklist-title">Confirmed deliverables checklist</h3>${current.checklist.map((x,i)=>`<label class="check-row"><input type="checkbox" data-check="${i}" ${x.done?'checked':''}> ${escapeHtml(x.text)}</label>`).join('')||'<p class="subtitle">No confirmed deliverables yet.</p>'}`;$('#copyBrief').onclick=()=>copyText(current.brief.map(b=>b.label+'\n'+b.content).join('\n\n')) ;c.querySelectorAll('[data-check]').forEach(el=>el.onchange=()=>{current.checklist[Number(el.dataset.check)].done=el.checked;toast('Checklist updated')})}
if(activeTab==='questions'){c.innerHTML=`<button class="copy-btn" id="copyQuestions">Copy clarification questions</button>${current.questions.map(q=>`<article class="question-card"><span class="priority ${q.priority}">${q.priority}</span><div><strong>${escapeHtml(q.text)}</strong><p>${escapeHtml(q.context)}</p></div></article>`).join('')||'<p class="subtitle">No clarification questions were generated.</p>'}`;$('#copyQuestions').onclick=()=>copyText(current.questions.map((q,i)=>`${i+1}. [${q.priority}] ${q.text}`).join('\n'))}}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function copyText(t){try{await navigator.clipboard.writeText(t);toast('Copied to clipboard')}catch{toast('Clipboard access is unavailable in this browser')}}
$('#analysisModal').addEventListener('click',e=>{if(e.target===modal)closeModal()});document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeModal();results.classList.remove('open')}});


/* Studio enhancements: saved workspace, templates, import, search and export */
const requestFile = $("#requestFile");
const dropzone = $("#uploadDropzone");
const fileList = $("#fileList");
const loadedFiles = [];
let attachedDocumentText = "";
let uploadBusy = false;
const helperScripts = {
 pdf:"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
 mammoth:"https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js",
 xlsx:"https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js",
 jszip:"https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",
 tesseract:"https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"
};
const helperPromises={};
function loadHelper(name){
 if(window[name==="pdf"?"pdfjsLib":name==="mammoth"?"mammoth":name==="xlsx"?"XLSX":name==="jszip"?"JSZip":"Tesseract"])return Promise.resolve();
 if(!helperPromises[name])helperPromises[name]=new Promise((resolve,reject)=>{
  const s=document.createElement("script");s.src=helperScripts[name];s.onload=resolve;s.onerror=()=>reject(new Error("Could not load "+name+" reader"));document.head.appendChild(s);
 });
 return helperPromises[name];
}
function addFileChip(file){const chip=document.createElement("span");chip.className="file-chip";chip.textContent="✓ "+file.name;chip.title=file.name;fileList?.appendChild(chip);}
function stripHtml(text){const d=new DOMParser().parseFromString(text,"text/html");return d.body.textContent||"";}
async function extractFileText(file){
 const ext=file.name.split(".").pop().toLowerCase();
 if(["txt","md","csv","json","yaml","yml","log","xml","html","htm"].includes(ext)){
  const raw=await file.text();return ext==="html"||ext==="htm"?stripHtml(raw):raw;
 }
 if(ext==="rtf"){const raw=await file.text();return raw.replace(/\\par[d]?/g,"\n").replace(/\\'[0-9a-f]{2}/gi," ").replace(/\\[a-z]+-?\d* ?/gi,"").replace(/[{}]/g," ");}
 if(ext==="pdf"){
  await loadHelper("pdf");const pdfjs=window.pdfjsLib;pdfjs.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;let out=[];
  for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n);const c=await page.getTextContent();out.push(c.items.map(x=>x.str).join(" "));}
  return out.join("\n\n");
 }
 if(ext==="docx"){
  await loadHelper("mammoth");const r=await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});return r.value;
 }
 if(["xls","xlsx"].includes(ext)){
  await loadHelper("xlsx");const wb=window.XLSX.read(await file.arrayBuffer(),{type:"array"});return wb.SheetNames.map(n=>"SHEET: "+n+"\n"+window.XLSX.utils.sheet_to_csv(wb.Sheets[n])).join("\n\n");
 }
 if(ext==="pptx"){
  await loadHelper("jszip");const zip=await window.JSZip.loadAsync(await file.arrayBuffer());const slides=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort();
  const out=[];for(const n of slides){const xml=await zip.files[n].async("text");const doc=new DOMParser().parseFromString(xml,"text/xml");out.push([...doc.getElementsByTagName("a:t")].map(x=>x.textContent).join(" "));}return out.join("\n\n");
 }
 if(["png","jpg","jpeg","webp","tif","tiff"].includes(ext)){
  await loadHelper("tesseract");const r=await window.Tesseract.recognize(file,"eng");return r.data.text;
 }
 if(["doc","ppt"].includes(ext))throw new Error("Legacy ."+ext+" files are not supported. Please save as .docx or .pptx.");
 throw new Error("Unsupported file type: ."+ext);
}
function showUploadProgress(label,percent,detail){
 const dz=document.getElementById("uploadDropzone");if(!dz)return;
 let panel=document.getElementById("uploadProgress");
 if(!panel){panel=document.createElement("div");panel.id="uploadProgress";panel.className="upload-progress";dz.appendChild(panel);}
 const finished=percent>=100 && /ready/i.test(label);
 const failed=/no files/i.test(label);
 const waves=Array.from({length:32},(_,i)=>`<i style="--n:${i}"></i>`).join("");
 panel.innerHTML=`<div class="upload-progress-top"><span class="${finished?"upload-complete-icon":failed?"upload-error-icon":"upload-spinner"}">${finished?"✓":failed?"!":""}</span><div><strong>${label}</strong><small>${detail||"Reading your files. Please keep this window open."}</small></div><b>${finished?"READY":failed?"RETRY":"IN PROGRESS"}</b></div><div class="upload-wave ${finished?"is-done":failed?"is-error":""}" aria-label="${finished?"Files ready":"Files being processed"}">${waves}</div>`;
}
const wait=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
async function importFiles(files){
 const selected=[...files];if(!selected.length||uploadBusy)return;
 if(selected.some(f=>f.size>20*1024*1024)){toast("Each file must be smaller than 20 MB.");return;}
 if(selected.reduce((n,f)=>n+f.size,0)>50*1024*1024){toast("The combined selection must be smaller than 50 MB.");return;}
 uploadBusy=true;const started=Date.now(),analyze=$("#analyzeBtn");analyze.disabled=true;analyze.textContent="Preparing files…";
 const previousProgress=$("#uploadProgress");if(previousProgress)previousProgress.remove();
 let sections=[],errors=[];
 showUploadProgress("Preparing your documents",8,`${selected.length} file(s) selected · Checking file types and sizes`);
 await wait(420);
 for(let i=0;i<selected.length;i++){
  const file=selected[i],base=Math.round((i/selected.length)*82);
  showUploadProgress("Reading document content",Math.max(18,base+12),`Opening ${file.name} · ${i+1} of ${selected.length}`);
  try{
   const text=await extractFileText(file);
   if(!text.trim())throw new Error("No readable text found in this file");
   sections.push("SOURCE FILE: "+file.name+"\n"+text.trim());
   loadedFiles.push(file.name);window.clarityflowImportedFiles=loadedFiles;addFileChip(file);
  }catch(err){errors.push(file.name+": "+err.message);}
  showUploadProgress("Organising extracted content",Math.min(88,base+72),`${file.name} · Preparing source text for analysis`);
  await wait(220);
 }
 const elapsed=Date.now()-started;
 if(elapsed<2500){
   showUploadProgress("Finalising your files",94,"Checking extracted content and preparing the analysis source");
   await wait(2500-elapsed);
 }
 if(sections.length){
   attachedDocumentText+=(attachedDocumentText?"\n\n":"")+sections.join("\n\n--------------------\n\n");
   showUploadProgress("Files ready",100,`${sections.length} document(s) read successfully. You can now analyse the source.`);
 }else showUploadProgress("No files processed",0,errors.join(" · ")||"Try another supported file.");
 uploadBusy=false;analyze.disabled=false;analyze.innerHTML='Analyze request <span>✦</span>';
 if(errors.length)toast("Some files could not be read: "+errors.join("; ").slice(0,180));
 else toast(sections.length+" file(s) ready for analysis.");
}
requestFile?.addEventListener("change",async e=>{await importFiles(e.target.files);e.target.value="";});
$("#browseFiles")?.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();requestFile?.click();});
dropzone?.addEventListener("click",e=>{if(e.target===dropzone||e.target.closest(".upload-dropzone > div"))requestFile?.click();});
$("#quickNew")?.addEventListener("click",openModal);
$("#quickUpload")?.addEventListener("click",()=>{openModal();setTimeout(()=>requestFile?.click(),120)});
$("#quickRecent")?.addEventListener("click",()=>document.querySelector("#recentGrid")?.scrollIntoView({behavior:"smooth",block:"center"}));
$("#quickGuide")?.addEventListener("click",()=>{$("#helpPopover")?.classList.add("open")});
$("#toolkitNav")?.addEventListener("click",()=>document.querySelector("#toolLibrary")?.scrollIntoView({behavior:"smooth",block:"start"}));
let starredFilterActive=false;
function applyStarredFilter(){
 const ids=getStarredIds();
 document.querySelectorAll("#recentGrid .recent-card").forEach(card=>{
  const star=card.querySelector(".star-project-btn");
  card.hidden=starredFilterActive && !(star && ids.includes(star.dataset.analysisId));
 });
 const heading=$("#recentAnalysesSection h2");if(heading)heading.textContent=starredFilterActive?"Starred analyses":"Recent analyses";
 const nav=$("#starredNav");if(nav)nav.setAttribute("aria-pressed",String(starredFilterActive));
}
$("#starredNav")?.addEventListener("click",()=>{
 starredFilterActive=!starredFilterActive;applyStarredFilter();
 $("#recentAnalysesSection")?.scrollIntoView({behavior:"smooth",block:"start"});
});
$("#recentAnalysesNav")?.addEventListener("click",()=>{
 const target=$("#recentAnalysesSection");
 if(target){target.scrollIntoView({behavior:"smooth",block:"start"});target.classList.add("nav-highlight");setTimeout(()=>target.classList.remove("nav-highlight"),1300);}
});

["dragenter","dragover"].forEach(name=>dropzone?.addEventListener(name,e=>{e.preventDefault();dropzone.classList.add("dragover");}));
["dragleave","drop"].forEach(name=>dropzone?.addEventListener(name,e=>{e.preventDefault();dropzone.classList.remove("dragover");}));
dropzone?.addEventListener("drop",e=>importFiles(e.dataTransfer.files));
$("#helpBtn")?.addEventListener("click",()=>$("#helpPopover").classList.toggle("open"));
$("#closeHelp")?.addEventListener("click",()=>$("#helpPopover").classList.remove("open"));
$("#helpStart")?.addEventListener("click",()=>{$("#helpPopover").classList.remove("open");openModal()});
$("#globalSearch")?.addEventListener("input",e=>{
 const q=e.target.value.toLowerCase();
 document.querySelectorAll(".recent-card").forEach(card=>card.style.display=card.innerText.toLowerCase().includes(q)?"":"none");
});
$("#statusFilter")?.addEventListener("change",e=>{
 const v=e.target.value;
 document.querySelectorAll(".recent-card").forEach(card=>{
  const pill=card.querySelector(".pill");
  card.style.display=(v==="all" || (v==="needs"&&pill.classList.contains("needs")) || (v==="ready"&&pill.classList.contains("ready")) || (v==="draft"&&pill.classList.contains("draft")) )?"":"none";
 });
});
document.addEventListener("keydown",e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#globalSearch")?.focus();}
});
$("#exportAnalysis")?.addEventListener("click",()=>{
 if(!current){toast("Run an analysis first.");return;}
 const payload={product:"ClarityFlow",created_at:new Date().toISOString(),readiness_score:current.score,requirements:current.req,conflicts:current.conflicts.map(x=>({subject:x.term,evidence:x.quotes})),project_brief:current.brief,clarification_questions:current.questions,checklist:current.checklist};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="clarityflow-analysis.json";a.click();URL.revokeObjectURL(url);toast("Analysis report exported.");
});
const STARRED_KEY="clarityflow_starred_ids";
function getStarredIds(){try{return JSON.parse(localStorage.getItem(STARRED_KEY)||"[]")}catch{return []}}
function setStarredIds(ids){localStorage.setItem(STARRED_KEY,JSON.stringify([...new Set(ids)]));}
function updateStarredCount(){const el=$("#starredCount");if(el)el.textContent=getStarredIds().length;}
function refreshDashboard(){
 try{
  const saved=JSON.parse(localStorage.getItem("clarityflow_analyses")||"[]");
  let idsChanged=false;saved.forEach((item,index)=>{if(!item.id){item.id="legacy-"+index+"-"+String(item.date||"saved").replace(/\W/g,"");idsChanged=true;}});if(idsChanged)localStorage.setItem("clarityflow_analyses",JSON.stringify(saved));const total=saved.length,confirmed=saved.reduce((n,a)=>n+(a.confirmed||0),0),unclear=saved.reduce((n,a)=>n+(a.unclear||0),0),missing=saved.reduce((n,a)=>n+(a.missing||0),0),review=saved.reduce((n,a)=>n+(a.review||0),0),all=confirmed+unclear+missing,avg=total?Math.round(saved.reduce((n,a)=>n+(a.score||0),0)/total):null;
  $("#metricAnalyses").textContent=total;$("#metricConfirmed").textContent=confirmed;$("#metricReview").textContent=review;$("#metricReadiness").textContent=avg===null?"—":avg+"%";$("#recentCount").textContent=total;
  $("#dashConfirmed").textContent=confirmed;$("#dashUnclear").textContent=unclear;$("#dashMissing").textContent=missing;$("#dashReviewTotal").textContent=review+" items";
  const denom=Math.max(all,1);$("#barConfirmed").style.width=(confirmed/denom*100)+"%";$("#barUnclear").style.width=(unclear/denom*100)+"%";$("#barMissing").style.width=(missing/denom*100)+"%";
  const bars=$("#activityBars");if(bars){bars.replaceChildren();const recent=saved.slice(0,7).reverse();if(!recent.length){bars.innerHTML='<div class="activity-empty">Your analysis activity will appear here.</div>';}else{recent.forEach((item,i)=>{const bar=document.createElement("div");bar.className="activity-bar-wrap";const barFill=document.createElement("span");barFill.className="activity-bar";barFill.style.height=Math.max(12,Math.round((item.requirements||item.confirmed+item.review||1)/Math.max(1,...recent.map(x=>x.requirements||x.confirmed+x.review||1))*82))+"%";barFill.title=(item.title||"Analysis")+" · "+(item.requirements||0)+" requirements";const label=document.createElement("small");label.textContent=String(i+1);bar.append(barFill,label);bars.append(bar);});}}
  const queue=$("#dashboardQueue");if(queue){queue.replaceChildren();const latest=saved.slice(0,4);if(!latest.length)queue.innerHTML='<div class="queue-empty">No projects waiting for review yet.</div>';else latest.forEach(item=>{const row=document.createElement("div");row.className="queue-row";const title=document.createElement("b");title.textContent=(item.title||"Untitled project").replace(/^SOURCE FILE:\s*/i,"");const meta=document.createElement("small");meta.textContent=(item.review||0)+" item(s) to review";const pill=document.createElement("span");pill.className="queue-pill";pill.textContent=(item.review||0)>0?"Review":"Clear";row.append(title,meta,pill);queue.append(row);});}
  const grid=$("#recentGrid");
  if(grid && total && !grid.querySelector(".recent-card")){const empty=$("#emptyProjects");if(empty)empty.remove();saved.slice(0,8).forEach((item,index)=>{if(!item.id)item.id="legacy-"+index+"-"+(item.date||"saved").replace(/\W/g,"");const card=document.createElement("article");card.className="recent-card";card.innerHTML='<div class="recent-card-top"><span class="file-icon">▤</span><div class="recent-card-actions"><button class="star-project-btn" type="button" aria-label="Star project">☆</button><span class="pill needs project-status"></span></div></div><h3></h3><p>Saved analysis · stored in this browser</p><div class="recent-meta"><span></span><span class="score"><b></b> readiness</span></div><div class="progress"><span></span></div><button class="project-complete-btn" data-analysis-id=""></button>';card.querySelector("h3").textContent=(item.title||"Untitled analysis").replace(/^SOURCE FILE:\s*/i,"");card.querySelector(".recent-meta span").textContent=item.date||"Previously saved";card.querySelector(".score b").textContent=item.score??0;card.querySelector(".progress span").style.width=(item.score||0)+"%";const isStarred=getStarredIds().includes(item.id);card.querySelector(".star-project-btn").textContent=isStarred?"★":"☆";card.querySelector(".star-project-btn").classList.toggle("starred",isStarred);card.querySelector(".star-project-btn").dataset.analysisId=item.id;card.querySelector(".project-status").textContent=item.completed?"Completed":"In progress";card.querySelector(".project-status").classList.toggle("completed",!!item.completed);card.querySelector(".project-status").classList.toggle("in-progress",!item.completed);card.querySelector(".project-complete-btn").classList.toggle("is-complete",!!item.completed);card.querySelector(".project-complete-btn").dataset.analysisId=item.id;card.querySelector(".project-complete-btn").textContent=item.completed?"Mark in progress":"Mark project complete";grid.appendChild(card);});}
 }catch(e){console.warn("Dashboard summary unavailable",e)}
}
refreshDashboard();updateStarredCount();
const originalRunAnalysis=runAnalysis;
runAnalysis=function(){
 originalRunAnalysis();
 try{
  const saved=JSON.parse(localStorage.getItem("clarityflow_analyses")||"[]");
  const sourceNames=[...new Set(loadedFiles||[])];const displayTitle=sourceNames.length?sourceNames.join(", "):(input.value.trim().split(/\s+/).slice(0,9).join(" ")||"Untitled project");saved.unshift({id:"analysis-"+Date.now(),title:displayTitle,completed:false,score:current.score,confirmed:current.confirmed,unclear:current.unclear,missing:current.miss,review:current.unclear+current.miss,requirements:current.req.length,date:new Date().toLocaleString(),text:current.text});
  localStorage.setItem("clarityflow_analyses",JSON.stringify(saved.slice(0,30)));
  const count=$("#recentCount");if(count)count.textContent=String(saved.length);
  const empty=$("#emptyProjects");if(empty)empty.style.display="none";
  const recent=$("#recentGrid");if(recent){const card=document.createElement("article");card.className="recent-card";card.innerHTML=`<div class="recent-card-top"><span class="file-icon">▤</span><div class="recent-card-actions"><button class="star-project-btn" type="button" aria-label="Star project" data-analysis-id="${saved[0].id}">☆</button><span class="pill needs project-status in-progress">In progress</span></div></div><h3></h3><p>Analysis saved in this browser.</p><div class="recent-meta"><span>${new Date().toLocaleString()}</span><span class="score"><b>${current.score}</b> readiness</span></div><div class="progress"><span style="width:${current.score}%"></span></div><button class="project-complete-btn" data-analysis-id="${saved[0].id}">Mark project complete</button>`;card.querySelector("h3").textContent=saved[0].title;recent.prepend(card);updateStarredCount();}
  $("#syncLabel").textContent="Saved in this browser";refreshDashboard();refreshBusinessPulse();updateStarredCount();loadedFiles.length=0;window.clarityflowImportedFiles=loadedFiles;attachedDocumentText="";
 }catch(err){console.warn("Local history unavailable",err);}
};


/* ClarityFlow Plus: practical project toolkit */
const toolDefinitions={
 scope:{title:"Scope planner",desc:"A working scope outline. Items are suggestions for review, not client-approved commitments.",make:()=>{const yes=current?.req.filter(x=>x.status==="confirmed").map(x=>"- IN SCOPE: "+x.title)||[];const open=current?.req.filter(x=>x.status!=="confirmed").map(x=>"- TO CONFIRM: "+x.title)||[];return ["PROJECT SCOPE",...yes,"","EXCLUSIONS / NOT YET AGREED","- No exclusions were explicitly confirmed in the source.","","OPEN SCOPE QUESTIONS",...open].join("\n")}},
 risks:{title:"Risk register",desc:"Starter risk register based on gaps and uncertainty found in this analysis.",make:()=>{const rows=(current?.req.filter(x=>x.status!=="confirmed")||[]).map((x,i)=>`${i+1}. ${x.title}\n   Risk: Work may proceed with an unresolved expectation.\n   Mitigation: Obtain written client confirmation before implementation.\n   Owner: To be assigned · Status: Open`);return ["PROJECT RISK REGISTER",...(rows.length?rows:["1. Scope uncertainty\n   Risk: Requirements may be incomplete.\n   Mitigation: Validate the brief with the client.\n   Owner: To be assigned · Status: Open"]),"","Review likelihood and impact with the project team before using this register."].join("\n\n")}},
 stakeholders:{title:"Stakeholder map",desc:"Capture roles and decision ownership with your team.",make:()=>["STAKEHOLDER MAP","Client sponsor — confirms business goals and priorities.","Product owner — approves scope and requirement changes.","Project manager — coordinates delivery, risks and communication.","Design / engineering leads — estimate and deliver agreed work.","End users — validate workflows and usability.","","Names, authority and availability: TO BE CONFIRMED."].join("\n")},
 priority:{title:"Priority matrix",desc:"Initial priority suggestions. Confirm priority with stakeholders.",make:()=>{const items=current?.req.filter(x=>x.status==="confirmed")||[];return ["PRIORITY MATRIX","P1 — Essential / confirm first",...items.slice(0,3).map(x=>"- "+x.title),"","P2 — Important / plan next",...items.slice(3,8).map(x=>"- "+x.title),"","P3 — Not prioritised yet","- Remaining items need stakeholder review.","","Priority is a draft based on source order, not an AI impact assessment."].join("\n")}},
 acceptance:{title:"Acceptance criteria",desc:"Draft testable acceptance prompts. Replace placeholders with agreed values.",make:()=>{const items=current?.req.filter(x=>x.status==="confirmed")||[];return ["ACCEPTANCE CRITERIA — DRAFT",...(items.length?items.map((x,i)=>`${i+1}. ${x.title}\n   Given: the agreed user and starting condition are defined.\n   When: the requirement is exercised.\n   Then: the expected result is demonstrated and approved.`):["No confirmed requirements available yet. Add a client brief first."]),"","All measurable thresholds and test data remain TO BE CONFIRMED."].join("\n\n")}},
 meeting:{title:"Meeting notes",desc:"Use this template to capture outcomes without inventing decisions.",make:()=>["PROJECT MEETING NOTES","Date / time: TO BE ADDED","Attendees: TO BE ADDED","","OBJECTIVE","- TO BE ADDED","","DECISIONS CONFIRMED","- None recorded in this analysis.","","OPEN QUESTIONS",...(current?.questions||[]).map((q,i)=>`${i+1}. ${q.text}`),"","ACTION ITEMS","- Action: TO BE ADDED · Owner: TO BE ASSIGNED · Due: TO BE CONFIRMED"].join("\n")},
 change:{title:"Change impact",desc:"Paste a proposed change below to produce a structured impact review.",make:()=>"PROPOSED CHANGE:\n[Describe the requested change]\n\nAFFECTED REQUIREMENTS:\n[Identify related requirements]\n\nSCOPE IMPACT:\n[New work, removed work, changed behaviour]\n\nDEPENDENCIES:\n[Teams, systems, data or approvals affected]\n\nCOST / TIMELINE IMPACT:\nTO BE ESTIMATED\n\nDECISION:\nPending stakeholder approval."},
 dependencies:{title:"Dependency map",desc:"A starter dependency view from the current review.",make:()=>["DEPENDENCY MAP — STARTER","1. Confirm project objective and users","   ↓","2. Confirm scope and acceptance criteria","   ↓","3. Validate dependencies with technical owners","   ↓","4. Estimate effort, budget and timeline","   ↓","5. Approve delivery plan","",...(current?.req.filter(x=>x.status!=="confirmed").map(x=>"- Dependency / decision: "+x.title)||[]),"","Sequence is indicative; validate actual technical dependencies with the team."].join("\n")},
 decisions:{title:"Decision log",desc:"Track unresolved decisions and record approvals as they happen.",make:()=>["DECISION LOG","ID | Decision | Owner | Due date | Status",...(current?.questions||[]).map((q,i)=>`D-${String(i+1).padStart(2,"0")} | ${q.text} | To assign | To confirm | Open`),"","No decisions are marked approved unless recorded by your team."].join("\n")},
 release:{title:"Release checklist",desc:"A practical checklist to adapt to your delivery process.",make:()=>["RELEASE READINESS CHECKLIST","[ ] Scope and exclusions approved by client","[ ] Acceptance criteria agreed and testable","[ ] Dependencies and integrations verified","[ ] Security and privacy review completed","[ ] Test plan and test data prepared","[ ] Critical defects resolved or accepted","[ ] User documentation and support plan ready","[ ] Rollback / recovery plan prepared","[ ] Stakeholder sign-off recorded","[ ] Release date and communication confirmed"].join("\n")},
 glossary:{title:"Project glossary",desc:"Capture domain terms and definitions agreed by stakeholders.",make:()=>["PROJECT GLOSSARY","Term | Agreed definition | Confirmed by","Business objective | TO BE DEFINED | Pending","Primary user | TO BE DEFINED | Pending","Deliverable | TO BE DEFINED | Pending","Acceptance criteria | TO BE DEFINED | Pending","Integration | TO BE DEFINED | Pending","Data owner | TO BE DEFINED | Pending"].join("\n")},
 export:{title:"Export centre",desc:"Choose an output to download or copy.",make:()=>{if(!current)return "Run an analysis first to create project outputs.";return ["CLARITYFLOW PROJECT EXPORT",`Readiness: ${current.score}%`,"", "REQUIREMENTS",...current.req.map(r=>`${r.id} [${r.status.toUpperCase()}] ${r.title}`),"","CLARIFICATION QUESTIONS",...current.questions.map((q,i)=>`${i+1}. ${q.text}`),"","PROJECT BRIEF",...current.brief.map(b=>b.label+"\n"+b.content)].join("\n")}}
};
let activeToolKey=null;
function openToolkitTool(key){
 const d=toolDefinitions[key];if(!d)return;activeToolKey=key;
 const backdrop=$("#studioBackdrop"),title=$("#studioModalTitle"),desc=$("#studioModalDesc"),body=$("#studioModalBody");
 title.textContent=d.title;desc.textContent=d.desc;
 const area=document.createElement("textarea");area.id="toolOutput";area.className="tool-output";area.value=d.make();area.setAttribute("aria-label",d.title+" content");
 body.replaceChildren(area);
 const actions=document.createElement("div");actions.className="tool-actions";
 const copy=document.createElement("button");copy.className="secondary-btn";copy.textContent="Copy content";copy.onclick=()=>copyText(area.value);
 const download=document.createElement("button");download.className="secondary-btn";download.textContent="Download .txt";download.onclick=()=>{const blob=new Blob([area.value],{type:"text/plain"});const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=`clarityflow-${key}.txt`;a.click();URL.revokeObjectURL(u);toast("Tool output downloaded.");};
 actions.append(copy,download);body.append(actions);
 $("#studioSave").style.display="none";
 backdrop.classList.add("open");
}
document.querySelectorAll("[data-tool]").forEach(btn=>btn.addEventListener("click",()=>openToolkitTool(btn.dataset.tool)));
$("#studioClose")?.addEventListener("click",()=>$("#studioBackdrop").classList.remove("open"));
$("#studioCancel")?.addEventListener("click",()=>$("#studioBackdrop").classList.remove("open"));
$("#studioBackdrop")?.addEventListener("click",e=>{if(e.target.id==="studioBackdrop")e.currentTarget.classList.remove("open")});
$("#quickRecent")?.addEventListener("click",()=>document.querySelector("#recentGrid")?.scrollIntoView({behavior:"smooth",block:"center"}));


/* Business pulse: user-entered planning figures and weekly delivery log */
const BUSINESS_KEY="clarityflow_business_metrics_v1";
const WEEKLY_KEY="clarityflow_weekly_updates_v1";
const readStore=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||"null")??fallback}catch{return fallback}};
const writeStore=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
const moneyUSD=value=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(Number(value)||0);
function refreshBusinessPulse(){
 const data=readStore(BUSINESS_KEY,{revenueUSD:0});
 const revenue=Math.max(0,Number(data.revenueUSD)||0);
 let analyses=[];try{analyses=JSON.parse(localStorage.getItem("clarityflow_analyses")||"[]")}catch{}
 const requested=analyses.length,completed=analyses.filter(x=>x.completed===true).length;
 $("#pipelineRevenue").textContent=moneyUSD(revenue);
 $("#clientsRequested").textContent=requested.toLocaleString("en-US");
 $("#clientsCompleted").textContent=completed.toLocaleString("en-US");
 $("#projectsInWorkspace").textContent=requested.toLocaleString("en-US");
 $("#clientCompletionRate").textContent=requested?Math.round(completed/requested*100)+"%":"0%";
 $("#inputRevenueUSD").value=revenue||"";
 renderWeeklyWork();
}
function renderWeeklyWork(){
 const updates=readStore(WEEKLY_KEY,[]);
 const chart=$("#weeklyChart"),log=$("#weeklyLog");if(!chart||!log)return;
 chart.replaceChildren();log.replaceChildren();
 if(!updates.length){chart.innerHTML='<div class="weekly-empty">No weekly updates yet. Add your first update to start tracking delivery.</div>';return;}
 const shown=updates.slice(-8),max=Math.max(1,...shown.map(x=>Number(x.tasks)||0));
 shown.forEach((item,i)=>{
  const col=document.createElement("div");col.className="week-bar-col";
  const val=document.createElement("b");val.textContent=Number(item.tasks)||0;
  const track=document.createElement("div");track.className="week-bar-track";
  const fill=document.createElement("span");fill.style.height=Math.max(5,(Number(item.tasks)||0)/max*100)+"%";track.append(fill);
  const label=document.createElement("small");label.textContent=item.week;
  col.append(val,track,label);chart.append(col);
 });
 [...updates].reverse().forEach((item,idx)=>{
  const row=document.createElement("article");row.className="weekly-log-row";
  const left=document.createElement("div"),week=document.createElement("b"),summary=document.createElement("small");
  week.textContent=item.week;summary.textContent=item.summary||"No summary added";left.append(week,summary);
  const right=document.createElement("div"),count=document.createElement("strong"),del=document.createElement("button");
  count.textContent=(Number(item.tasks)||0)+" tasks";del.type="button";del.className="weekly-delete";del.textContent="Remove";del.setAttribute("aria-label","Remove weekly update");
  del.addEventListener("click",()=>{const arr=readStore(WEEKLY_KEY,[]);arr.splice(arr.length-1-idx,1);writeStore(WEEKLY_KEY,arr);renderWeeklyWork();});
  right.append(count,del);row.append(left,right);log.append(row);
 });
}
$("#toggleBusinessForm")?.addEventListener("click",()=>{$("#businessForm").hidden=!$("#businessForm").hidden;});
$("#cancelBusinessForm")?.addEventListener("click",()=>{$("#businessForm").hidden=true;});
$("#businessForm")?.addEventListener("submit",e=>{
 e.preventDefault();
 const revenueUSD=Number($("#inputRevenueUSD").value||0);
 if(!Number.isFinite(revenueUSD)||revenueUSD<0){toast("Enter a valid non-negative revenue estimate.");return;}
 writeStore(BUSINESS_KEY,{revenueUSD});refreshBusinessPulse();$("#businessForm").hidden=true;toast("Revenue estimate saved in this browser.");
});
$("#toggleWeeklyForm")?.addEventListener("click",()=>{$("#weeklyForm").hidden=!$("#weeklyForm").hidden;});
$("#cancelWeeklyForm")?.addEventListener("click",()=>{$("#weeklyForm").hidden=true;});
$("#weeklyForm")?.addEventListener("submit",e=>{
 e.preventDefault();const week=$("#weekLabel").value.trim(),tasks=Number($("#weekTasks").value),summary=$("#weekSummary").value.trim();
 if(!week||!Number.isInteger(tasks)||tasks<0){toast("Add a week label and a valid task count.");return;}
 const updates=readStore(WEEKLY_KEY,[]);updates.push({week,tasks,summary,createdAt:new Date().toISOString()});writeStore(WEEKLY_KEY,updates.slice(-52));e.target.reset();$("#weeklyForm").hidden=true;renderWeeklyWork();toast("Weekly progress added.");
});
$("#recentGrid")?.addEventListener("click",e=>{
 const starBtn=e.target.closest(".star-project-btn");
 if(starBtn){
  const id=starBtn.dataset.analysisId;if(!id)return;
  const ids=getStarredIds();const nowStarred=!ids.includes(id);
  setStarredIds(nowStarred?[...ids,id]:ids.filter(x=>x!==id));
  starBtn.textContent=nowStarred?"★":"☆";starBtn.classList.toggle("starred",nowStarred);
  updateStarredCount();if($("#starredNav")?.getAttribute("aria-pressed")==="true")applyStarredFilter();
  toast(nowStarred?"Added to Starred.":"Removed from Starred.");return;
 }
 const btn=e.target.closest(".project-complete-btn");if(!btn)return;
 const id=btn.dataset.analysisId;const saved=readStore("clarityflow_analyses",[]);
 const item=saved.find(x=>x.id===id);if(!item)return;
 item.completed=!item.completed;writeStore("clarityflow_analyses",saved);
 const card=btn.closest(".recent-card"),pill=card?.querySelector(".project-status");
 if(pill){pill.textContent=item.completed?"Completed":"In progress";pill.classList.toggle("completed",!!item.completed);pill.classList.toggle("in-progress",!item.completed);}
 btn.textContent=item.completed?"Mark in progress":"Mark project complete";
 btn.classList.toggle("is-complete",!!item.completed);
 refreshDashboard();refreshBusinessPulse();
 toast(item.completed?"Project marked complete.":"Project moved back to in progress.");
});
refreshBusinessPulse();

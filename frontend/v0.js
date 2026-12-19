(()=>{const $=s=>document.querySelector(s);
const hero=$('#heroPrompt'),modalInput=$('#requestInput');
function send(){const t=hero.value.trim();$('#startBtn').click();if(t){modalInput.value=t;modalInput.dispatchEvent(new Event('input'));if(t.length>=20)setTimeout(()=>$('#analyzeBtn').click(),150)}}
$('#heroForm').addEventListener('submit',e=>{e.preventDefault();send()});
hero.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();send()}});
$('#heroAttach').onclick=()=>{$('#startBtn').click();setTimeout(()=>$('#requestFile')?.click(),120)};
document.querySelectorAll('.v0-chips button').forEach(b=>b.onclick=()=>{hero.value=b.dataset.sample;hero.focus()});
$('#problemNav').onclick=()=>$('#problemSection').scrollIntoView({behavior:'smooth'});
const V={modern:['minimal & clean','animated / bold','dark mode','matches an existing brand'],quickly:['live in days','within 2 weeks','fast page speed','quick replies from us'],quick:['live in days','fast page speed'],simple:['few pages','minimal features','easy for staff to edit'],fast:['delivery speed','page load speed'],clean:['lots of white space','few colours'],premium:['luxury look','high-end materials/photos','paid-tier features'],soon:['this week','this month','before a specific event'],asap:['today','this week'],professional:['corporate tone','polished visuals'],easy:['no training needed','mobile friendly'],attractive:['photo-heavy','brand-coloured'],secure:['HTTPS only','user logins','payment compliance'],responsive:['works on phones','works on tablets too']};
function enhance(el){if(el.dataset.enh)return;el.dataset.enh=1;
const st=el.querySelector('.req-status'),s=(st?.textContent||'').toLowerCase(),txt=el.textContent.toLowerCase(),ev=el.querySelector('.evidence');
if(!s.includes('missing')){const hits=Object.keys(V).filter(k=>new RegExp('\\b'+k+'\\b').test(txt)).slice(0,2);
if(!hits.length&&!s.includes('unclear')){}else{const opts=hits.length?hits.flatMap(k=>V[k]).slice(0,6):['Ask the client for a concrete example','Ask for a measurable target'];
el.insertAdjacentHTML('beforeend','<div class="why-unclear"><b>Why is this unclear? It could mean:</b>'+opts.map(o=>'<span>'+o+'</span>').join('')+'</div>')}}
const evidence=document.createElement('p');evidence.className='conf';evidence.textContent=s.includes('missing')?'No supporting evidence found. Client confirmation required.':s.includes('unclear')?'Interpretation requires clarification':ev?'Exact evidence verified in source':'Evidence unavailable';el.append(evidence)}
const root=$('#tabContent');if(root){const run=()=>root.querySelectorAll('.requirement').forEach(enhance);new MutationObserver(run).observe(root,{childList:true,subtree:true});run()}})();

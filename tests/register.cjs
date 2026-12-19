const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('node:fs')
const w=new JSDOM(fs.readFileSync('frontend/index.html','utf8'),{url:'http://localhost/',runScripts:'outside-only'}).window
w.scrollTo=()=>{}
w.HTMLElement.prototype.scrollIntoView=()=>{}
w.eval([...w.document.scripts].at(-1).textContent.replace(/render\(\);(?![\s\S]*render\(\);)/,'render();window.fixture={state,activeProject,render};'))
const q=s=>w.document.querySelector(s)
q('header [data-nav=dashboard]').click();q('#btn-load-demo').click()
const {state,activeProject,render}=w.fixture,p=activeProject()
p.originalInputText='Export reports. Budget $18,000.'
p.requirements=['Export reports','$18',''].map((quotation,i)=>({id:'a'+i,code:'REQ-0'+(i+1),title:['Reporting','Budget','Assets'][i],category:'functional',status:i===2?'missing':'confirmed',evidence:quotation?[{quotation}]:[]}))
state.activeTab='requirements';render()
q('[data-select-req=a1]').click()
assert.equal(q('mark').textContent,'$18,000')
q('[aria-label="Previous requirement"]').click()
assert.equal(q('mark').textContent,'Export reports')
q('[data-req-filter=missing]').click()
assert.equal(q('.req-detail .req-no').textContent,'REQ-03')
assert(!q('mark'))
console.log('PASS: requirement switch, previous, full amount and missing evidence')
assert.equal(w.document.querySelectorAll('.tools > button').length,9)
assert.equal(w.document.querySelectorAll('[data-bucket-filter]').length,4)
for(const [key,n] of Object.entries({confirmed:2,unclear:0,missing:1,proposed_assumption:0})){
 const card=()=>q('[data-bucket-filter='+key+']')
 q('[data-req-filter=""]').click()
 assert.equal(card().querySelector('b').textContent,String(n))
 card().click()
 assert.equal(w.document.querySelectorAll('.req-list button').length,n)
 card().click()
 assert.equal(w.document.querySelectorAll('.req-list button').length,3)
}
console.log('PASS: nine direct tabs and four live summary filters')
w.close()

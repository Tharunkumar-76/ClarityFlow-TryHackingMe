const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('node:fs')
const w=new JSDOM(fs.readFileSync('frontend/index.html','utf8'),{url:'http://localhost/#login',runScripts:'outside-only'}).window
const q=s=>w.document.querySelector(s)
w.scrollTo=()=>{}
w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
w.eval(fs.readFileSync('frontend/transfer.js','utf8'))
w.eval([...w.document.scripts].at(-1).textContent.replace(/render\(\);(?![\s\S]*render\(\);)/,'render();window.fixture={state,activeProject,render,detectCategory};'))
assert.equal(w.fixture.detectCategory('Users must be able to export monthly billing reports in CSV and PDF'),'functional')
assert(q('#auth21'));q('#demo21').click()
assert.equal(w.localStorage.getItem('clarityflow_standalone_state_v1'),null)
const p=w.fixture.activeProject()
p.questions=[{question:'How many pages?',requirementCode:'REQ-02',status:'answered',responses:[{responseText:'Five pages'}]}]
q('#kit21').click()
assert.match(q('dialog textarea').value,/REQ-02 How many pages\? • Five pages/)
assert(!q('dialog textarea').value.includes('cf_session'))
assert.equal(w.document.querySelectorAll('dialog a').length,3)
q('dialog').remove();q('#leave21').click()
assert.equal(w.sessionStorage.getItem('cf21sample'),null)
assert(q('#auth21'))
console.log('PASS: demo isolation, category, handoff answers, provider links, exit')
w.close()

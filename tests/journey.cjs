const {JSDOM}=require('jsdom'),assert=require('node:assert/strict')
const base=process.env.CF_URL||'http://127.0.0.1:8766',url=base+'/round3.html'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function open(href){
 const html=await(await fetch(href)).text()
 let w=new JSDOM(html,{url:href,runScripts:'outside-only'}).window
 w.AbortSignal=AbortSignal
 w.fetch=(path,opts)=>fetch(base+path,opts)
 w.HTMLElement.prototype.scrollIntoView=function(){}
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
 w.HTMLDialogElement.prototype.close=function(){this.open=false}
 w.eval(await(await fetch(base+'/round3.js')).text())
 let q=s=>w.document.querySelector(s)
 async function click(action){const target=q('[data-a="'+action+'"]');assert(target,action+' '+q('#notice').textContent);await w.document.onclick({target});assert.equal(q('#notice').textContent,'')}
 async function ready(s){for(let i=0;i<100&&!q(s);i++)await wait(40);assert(q(s),s+' '+q('#notice').textContent)}
 return {q,w,click,ready}
}
async function run(){
 const a=await open(url)
 await a.click('sample');await a.click('compare')
 assert.equal(a.q('h1').textContent,'2 conflicts')
 for(const [index,expected] of ['five pages','eight pages'].entries()){
 await a.click('jump:R1:'+index);assert.equal(a.q('mark').textContent,expected);await a.click('close')
 }
 await a.click('jump:R2:0');console.log('Quote',a.q('mark').textContent);await a.click('close')
 await a.click('jump:R2:1');console.log('Quote',a.q('mark').textContent);await a.click('close')
 const b=await open(a.q('a[target]').href);await b.ready('article')
 let answers=['5 pages','Exclude login','Online store','Stripe','INR 50,000','Deferred','Client','Simple grid']
 for(const id of [...b.w.document.querySelectorAll('article')].map(x=>x.id)){
 let question=b.q('#'+id+' h2').textContent
 let v=answers[['pages','sign in','delivering','payment','budget','due','supplies','design'].findIndex(x=>question.includes(x))]
 assert(v,question);b.q('#answer'+id).value=v
 for(let op of ['draft','approve']){
 await b.click(op+':'+id);b.q('#actor').value='Demo reviewer';await b.click('confirm:'+id+':'+op)
 }}
 await a.click('refresh');await a.click('step:2');await a.click('lock')
 for(let [k,v] of Object.entries({request:'Add three additional product pages',kind:'Addition',units:3,low:2,high:3,rate:1000,capacity:3})){
 let el=a.q('[name='+k+']');el.value=v;el.dispatchEvent(new a.w.Event('input',{bubbles:true}))}
 await wait(600);console.log(a.q('#total').textContent);assert.match(a.q('#total').textContent,/6,000.00–9,000.00/)
 await a.click('extra')
 for(const [k,v] of Object.entries({ref:'QA',task:'Testing',units:1,low:1,high:2,rate:500})){
 const el=a.q('[data-key='+k+']');el.value=v;el.dispatchEvent(new a.w.Event('input',{bubbles:true}))}
 await wait(550);assert.match(a.q('#total').textContent,/6,500.00–10,000.00/)
 await a.click('drop')
 await a.w.document.onsubmit({preventDefault(){},target:a.q('#sheet')})
 await b.click('refresh');await b.click('accept');await b.click('confirm:x:accept')
 let c=await open(a.w.location.href);await c.ready('article')
 assert.equal(c.q('h2').textContent,'v1.1')
 assert.equal(c.w.document.querySelectorAll('article').length,2)
 assert(!c.q('article').textContent.includes('additional product pages'))
 const state=await(await fetch(base+'/round3',{headers:{'X-Review':c.w.location.hash.slice(1)}})).json()
 assert.equal(state.state.versions.length,2)
 let exported
 c.w.URL.createObjectURL=blob=>{exported=blob;return 'blob:test'}
 c.w.URL.revokeObjectURL=()=>{}
 c.w.HTMLAnchorElement.prototype.click=function(){assert.equal(this.download,'scope-review.json')}
 await c.click('export')
 assert.deepEqual(JSON.parse(await exported.text()),state.state)
 c.w.HTMLAnchorElement.prototype.click=function(){assert.equal(this.download,'scope-review.html')}
 await c.click('report')
 const report=await exported.text()
 for(const term of ['five pages','eight pages','v1.0','v1.1','6,000.00'])assert(report.includes(term),term)
 assert(state.state.versions[1].lines.some(x=>x.includes('8 pages')))
 console.log('PASS: two roles, baseline, amended version and reload')
}
run().catch(e=>{console.error(e);process.exitCode=1})

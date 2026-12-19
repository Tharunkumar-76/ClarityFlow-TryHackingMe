const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),fs=require('node:fs')
const base=process.env.CF_URL||'http://127.0.0.1:8766'
function page(html){
 let w=new JSDOM(html,{url:base,runScripts:'outside-only'}).window
 w.scrollTo=()=>{}
 w.HTMLElement.prototype.scrollIntoView=()=>{}
 w.eval([...w.document.scripts].at(-1).textContent)
 return w
}
async function run(){
 let html=await(await fetch(base)).text()
 let w=page(html),q=s=>w.document.querySelector(s)
 if(process.argv[2]){
 const ref=page(fs.readFileSync(process.argv[2],'utf8'))
 assert.equal(q('#app').innerHTML,ref.document.querySelector('#app').innerHTML)
 console.log('Identical landing DOM')
 ref.close()
 }
 for(const s of w.document.querySelectorAll('script[src]'))assert.equal((await fetch(s.src)).status,200)
 q('header [data-nav=dashboard]').click()
 q('#review-start').click()
 assert(q('#scope-review').src.includes('project=standalone'))
 q('main [data-nav=dashboard]').click()
 q('#btn-load-demo').click()
 q('[data-tab=review3]').click()
 const frame=q('#scope-review')
 assert(frame.src.includes('project=prj'))
 const child=frame.contentWindow
 const source=await(await fetch(frame.src)).text()
 child.document.open();child.document.write(source);child.document.close()
 child.eval(await(await fetch(base+'/round3.js')).text())
 assert(child.document.querySelector('.source').value.includes('portal'))
 console.log('PASS: dashboard, demo project, scope review, imported source')
 w.close()
}
run().catch(e=>{console.error(e);process.exitCode=1})

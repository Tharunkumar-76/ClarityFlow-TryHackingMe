import test from 'node:test'
import assert from 'node:assert/strict'
import {applyChanges,blank,documentFor,parseBlueprint} from '../frontend/src/builder.ts'
test('targeted patch preserves other sources',()=>{
 const files={...blank,'index.html':'<h1>Hello</h1>'}
 assert.deepEqual(applyChanges(files,{'app.js':'run()'}),{...files,'app.js':'run()'})
})
test('rejects invalid paths and empty entry',()=>{
 for(const patch of [{'../secret':'x'},{'app.js':5},{}]) assert.throws(()=>applyChanges(blank,patch))
})
test('preview has restrictive policy and export contains executable source',()=>{
 const f={...blank,'index.html':'<main>Hello</main>','app.js':'const end="</script>"'}
 assert.match(documentFor(f,true),/default-src 'none'/)
 assert.match(documentFor(f,false),/<main>Hello<\/main>/)
 assert.equal(documentFor(f,false).match(/<\/script>/g).length,1)
})
test('validates blueprint paths and packages nested sources',()=>{
 const blueprint={pages:['Home'],components:['List'],files:['index.html','views/detail.html','assets/list.js']}
 assert.deepEqual(parseBlueprint(blueprint),blueprint)
 assert.throws(()=>parseBlueprint({...blueprint,files:['index.html','../escape.js']}))
 const files=applyChanges({}, {'index.html':'<main>Home</main>','views/detail.html':'<main>Details</main>','assets/list.js':'let count = 0'})
 assert.match(documentFor(files,true,'views/detail.html'),/<main>Details<\/main>/)
 assert.match(documentFor(files,true),/clarityflow-source:assets\/list.js/)
 assert.doesNotMatch(documentFor(files,false),/clarityflow-preview-error/)
})

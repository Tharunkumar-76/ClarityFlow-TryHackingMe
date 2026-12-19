;(()=>{
 const media=window.matchMedia?.('(prefers-color-scheme: dark)')
 function resolveMode(){
  let saved=''
  try{saved=localStorage.getItem('clarity-mode')||''}catch{}
  if(saved==='light'||saved==='dark')return saved
  return media?.matches?'dark':'light'
 }
 function refresh(){
  const mode=resolveMode()
  document.documentElement.dataset.mode=mode
  document.documentElement.dataset.theme=mode
  document.querySelectorAll('.theme-switch').forEach(b=>{
   const next=mode==='dark'?'light':'dark'
   b.title='Theme: '+mode+' · Switch to '+next
   b.setAttribute('aria-label',b.title)
   b.textContent=mode==='dark'?'☾':'☀'
  })
 }
 refresh()
 media?.addEventListener('change',()=>{
  let saved=''
  try{saved=localStorage.getItem('clarity-mode')||''}catch{}
  if(saved!=='light'&&saved!=='dark')refresh()
 })
 window.addEventListener('storage',refresh)
 document.addEventListener('DOMContentLoaded',refresh)
 document.addEventListener('click',e=>{
  if(e.target.closest('.theme-switch')){
   const next=document.documentElement.dataset.theme==='dark'?'light':'dark'
   try{localStorage.setItem('clarity-mode',next)}catch{}
   refresh()
  }
 })
})()

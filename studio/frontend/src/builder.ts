export const paths = ['index.html','style.css','app.js'] as const
export type Path = string
export type Files = Record<Path,string>
export const blank:Files = {'index.html':'','style.css':'','app.js':''}
export const validPath = (path:string) => ['DESIGN.md','README.md'].includes(path) || /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:html|css|js)$/.test(path) && path.length <= 160
export type Blueprint = {pages:string[],components:string[],files:string[]}
export function parseBlueprint(value:unknown):Blueprint {
  if (!value || typeof value !== 'object') throw Error('Invalid blueprint')
  const {pages,components,files} = value as Blueprint
  if (![pages,components,files].every(list=>Array.isArray(list)&&list.length<=64&&list.every(item=>typeof item==='string'&&item.trim()&&item.length<=160))
      || !pages.length || !files.includes('index.html') || files.some(file=>!validPath(file)) || new Set(files).size!==files.length) {
    throw Error('Include at least one page and a unique, valid tree containing index.html')
  }
  return {pages,components,files}
}
export function applyChanges(files:Files, input:unknown):Files {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid file changes')
  const next = {...files}
  for (const [key,value] of Object.entries(input)) {
    if (!validPath(key) || typeof value !== 'string' || value.length > 80000) throw Error('Unsupported file or size')
    next[key as Path] = value
  }
  if (Object.keys(next).length > 64 || !next['index.html']?.trim()) throw Error('index.html is empty')
  return next
}
export function documentFor(f:Files,preview:boolean, entry='index.html', inspect=false) {
  const styles = Object.entries(f).filter(([name])=>name.endsWith('.css')).map(([,source])=>source).join('\n')
  const scripts = Object.entries(f).filter(([name])=>name.endsWith('.js'))
  const policy = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"
  const primitives=typeof document==='undefined'?'':document.getElementById('cf-motion')?.textContent??''
  const fontLink=!preview&&typeof document!=='undefined'?document.querySelector('link[data-cf-fonts]')?.outerHTML??'':''
  const body = f[entry] ?? ''
  const template = inspect || body.includes('data-cf-include') ? document.createElement('template') : null
  if(template){
    template.innerHTML=body
    function compose(fragment:DocumentFragment,file:string,ancestors:string[]){
      const nodes=Array.from(fragment.querySelectorAll('*'))
      for(const [index,node] of nodes.entries()){
        if(inspect){
          node.setAttribute('data-cf-element',String(index))
          node.setAttribute('data-cf-file',file)
        }
        const include=node.getAttribute('data-cf-include')
        if(!include||!include.endsWith('.html')||!Object.hasOwn(f,include)||ancestors.includes(include)||ancestors.length>=8)continue
        const part=document.createElement('template')
        part.innerHTML=f[include]
        compose(part.content,include,[...ancestors,include])
        node.replaceChildren(part.content)
      }
    }
    compose(template.content,entry,[entry])
  }
  const monitor = preview ? `<script>
    (() => {
      const report = (message, file) => parent.postMessage({type:'clarityflow-preview-error', message:String(message).slice(0,1000), file}, '*');
      const locate = (stack) => String(stack || '').match(/clarityflow-source:([\\w./-]+)/)?.[1];
      const original = console.error;
      console.error = (...args) => {
        original.apply(console,args);
        report(args.map(String).join(' '),locate(new Error().stack));
      };
      if (${inspect}) addEventListener('click',event=>{
        const node=event.target.closest('[data-cf-element]');
        if(!node)return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const computed=getComputedStyle(node);
        parent.postMessage({type:'clarityflow-inspect',file:node.dataset.cfFile,index:Number(node.dataset.cfElement),
          text:node.children.length?null:node.textContent,color:computed.color,padding:computed.padding},'*');
      },true);
      addEventListener('error', event => {
        if (event.message) report(event.message, locate(event.filename) || locate(event.error?.stack) || document.currentScript?.dataset.file);
      });
      addEventListener('unhandledrejection', event => report(event.reason?.message || event.reason, locate(event.reason?.stack)));
    })();
  </script>` : ''
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    (preview ? '<meta http-equiv="Content-Security-Policy" content="'+policy+'">' : '')+
    fontLink+'<title>Generated application</title><style>'+primitives+'\n'+styles.replace(/<\/style/gi,'<\\/style')+'</style>'+monitor+'</head><body>'+ (template?.innerHTML ?? body)+
    scripts.map(([name,source])=>'<script data-file="'+name+'">'+source.replace(/<\/script/gi,'<\\/script')+(preview?'\n//# sourceURL=clarityflow-source:'+name:'')+'</script>').join('')+'</body></html>'
}

export function designNotes(files:Files){
  const css=Object.entries(files).filter(([path])=>path.endsWith('.css')).map(([,content])=>content).join('\n')
  const colors=[...new Set(css.match(/#[0-9a-f]{3,8}\b/gi)??[])].slice(0,16)
  const fonts=[...new Set(Array.from(css.matchAll(/font-family\s*:\s*([^;}]+)/gi),match=>match[1].trim()))].slice(0,8)
  const spacing=[...new Set(Array.from(css.matchAll(/(?:padding|margin|gap)\s*:\s*([^;}]+)/gi),match=>match[1].trim()))].slice(0,12)
  return '# Design system\n\n- Palette: '+(colors.join(', ')||'Inherit existing colors')+
    '\n- Typography: '+(fonts.join('; ')||'Inherit existing type')+
    '\n- Spacing: '+(spacing.join('; ')||'Use existing layout spacing')+'\n'
}

import {useState,useLayoutEffect,useRef} from 'react'

const templates = [
  ['SaaS Dashboard','SaaS','Dark UI','#a4a7ff','Revenue overview','₹84,620'],
  ['Café Storefront','E-Commerce','Minimal','#e9bb8d','Sunday Coffee','Order ahead'],
  ['Developer Portfolio','Portfolio','Minimal','#a7e7bb','Hi, I’m Alex.','Selected work'],
  ['Kanban Board','SaaS','Minimal','#b4c4f8','Sprint planning','In progress'],
  ['Analytics Landing Page','SaaS','Minimal','#e0aafa','Know what works.','Explore analytics'],
  ['AI Chat UI','SaaS','Dark UI','#b4a8ff','What’s on your mind?','Start a conversation'],
]
export function Gallery({onRemix}:{onRemix:(prompt:string)=>void}){
  const [category,setCategory]=useState('All')
  const [query,setQuery]=useState('')
  const [pinned,setPinned]=useState<string[]>(()=>JSON.parse(localStorage.getItem('cf.moodboard')??'[]'))
  const filters=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const bar=filters.current
    if(!bar)return
    function measure(){
      const active=bar?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')
      if(!active||!bar)return
      bar.style.setProperty('--pill-x',active.offsetLeft+'px')
      bar.style.setProperty('--pill-y',active.offsetTop+'px')
      bar.style.setProperty('--pill-width',active.offsetWidth+'px')
      bar.style.setProperty('--pill-height',active.offsetHeight+'px')
    }
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(bar)
    return ()=>observer.disconnect()
  },[category])
  const visible=templates.filter(([title,type,vibe])=>(category==='All'||category===type||category===vibe||(category==='Moodboard'&&pinned.includes(title)))&&[title,type,vibe].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="discovery">
    <h2>Explore templates</h2>
    <div className="gallery-filters" ref={filters}>{['All','SaaS','E-Commerce','Portfolio','Dark UI','Minimal','Moodboard'].map(label=><button key={label} aria-pressed={category===label} onClick={()=>setCategory(label)}>{label}</button>)}<input aria-label="Search templates" placeholder="Search templates" value={query} onChange={event=>setQuery(event.target.value)}/></div>
    {category==='Moodboard'&&<details key="board" open className="motion-panel"><summary>Pinned templates ({pinned.length})</summary><div className="board-list">{pinned.map(title=><button key={title} onClick={()=>setQuery(title)}>{title}</button>)}</div></details>}
    <div key={category+query} className="masonry">{visible.map(([title,type,vibe,color,headline,detail],index)=><article key={title} style={{animationDelay:index*35+'ms'}}>
      <div className={'template-preview template-'+templates.findIndex(item=>item[0]===title)} style={{color}}>
        <div className="mini-nav">{type}<span>•••</span></div><strong>{headline}</strong><p>{detail}</p>
        <div className="mini-content" aria-hidden="true">
        {title==='SaaS Dashboard'||title==='Analytics Landing Page'?[31,62,45,79,65,94].map(height=><i key={height} style={{height:height+'%'}}/>):
         title==='Kanban Board'?['To do','Doing','Done'].map(lane=><b key={lane}>{lane}</b>):
         title==='Café Storefront'?['Espresso','Latte','Pastries'].map(item=><b key={item}>{item}</b>):
         title==='Developer Portfolio'?<><b>01 / Projects</b><b>02 / About</b></>:
         <b className="mini-chat">Ask anything… <span>↑</span></b>}
        </div>
      </div>
      <div className="template-info"><h3>{title}</h3><small>HTML · CSS · JavaScript</small><p>{type} · {vibe}</p>
      <div className="template-actions"><button onClick={()=>onRemix('Build a responsive '+title+' in a '+vibe+' style. Include working interactions and realistic demo data.')}>Remix Prompt</button><button aria-pressed={pinned.includes(title)} onClick={()=>{const next=pinned.includes(title)?pinned.filter(item=>item!==title):[...pinned,title];localStorage.setItem('cf.moodboard',JSON.stringify(next));setPinned(next)}}>{pinned.includes(title)?'Pinned':'Pin to Board'}</button></div></div>
    </article>)}</div>
    {!visible.length&&<p>No matching templates.</p>}
  </div>
}

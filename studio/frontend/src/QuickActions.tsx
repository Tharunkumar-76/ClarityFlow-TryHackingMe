import {useEffect,useRef,useState} from 'react'
import {Command,PanelBottomClose,PanelBottomOpen} from 'lucide-react'
import type {LucideIcon} from 'lucide-react'

export type Action={label:string,icon:LucideIcon,run:()=>void,active?:boolean}
export function QuickActions({actions,disabled}:{actions:Action[],disabled:boolean}){
  const [expanded,setExpanded]=useState(true)
  const [query,setQuery]=useState('')
  const dialog=useRef<HTMLDialogElement>(null)
  function open(){setQuery('');dialog.current?.showModal()}
  useEffect(()=>{
    function shortcut(event:KeyboardEvent){
      if(!disabled&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
        event.preventDefault()
        if(dialog.current?.open)dialog.current.close()
        else if(!document.querySelector('dialog[open]'))open()
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[disabled])
  const Toggle=expanded?PanelBottomClose:PanelBottomOpen
  return <><div className="quick-dock" role="toolbar" aria-label="Builder shortcuts">
    {expanded&&actions.map(({label,icon:Icon,run,active})=><button key={label} aria-label={label} data-tip={label} aria-pressed={active} onClick={run} disabled={disabled}><Icon size={18}/></button>)}
    <button aria-label="Command palette" data-tip="Command palette · ⌘K" disabled={disabled} onClick={open}><Command size={18}/></button>
    <button aria-expanded={expanded} aria-label="Toggle shortcuts" data-tip="Toggle shortcuts" onClick={()=>setExpanded(!expanded)}><Toggle size={18}/></button>
  </div><dialog aria-label="Command palette" className="provider-dialog command-menu" ref={dialog}>
    <h2>Command palette</h2><input autoFocus aria-label="Search commands" placeholder="Search commands" value={query} onChange={event=>setQuery(event.target.value)}/>
    {actions.filter(action=>action.label.toLowerCase().includes(query.toLowerCase())).map(({label,run})=><button key={label} onClick={()=>{dialog.current?.close();run()}}>{label}</button>)}
    <button onClick={()=>dialog.current?.close()}>Close</button>
  </dialog></>
}

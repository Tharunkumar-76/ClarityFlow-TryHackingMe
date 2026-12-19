import {useEffect,useRef,useState} from 'react'

export type Provider = {provider:'openai'|'anthropic'|'gemini'|'ollama', model:string, key?:string, base_url?:string}
export function ProviderSettings({value,onSave,onClose}:{value:Provider,onSave:(value:Provider)=>void,onClose:()=>void}){
  const [draft,setDraft]=useState(value)
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>dialog.current?.showModal(),[])
  return <dialog ref={dialog} onCancel={onClose} className="provider-dialog">
    <form onSubmit={event=>{event.preventDefault();onSave(draft)}}>
      <h2>Model settings</h2>
      <label>Provider<select value={draft.provider} onChange={event=>setDraft({provider:event.target.value as Provider['provider'],model:''})}>
        <option value="openai">OpenAI</option><option value="anthropic">Anthropic</option><option value="gemini">Gemini</option><option value="ollama">Ollama</option>
      </select></label>
      <label>Model<input value={draft.model} placeholder="Use provider default" onChange={event=>setDraft({...draft,model:event.target.value})}/></label>
      {draft.provider==='ollama'?<label>Local base URL<input type="url" placeholder="http://host.docker.internal:11434" value={draft.base_url??''} onChange={event=>setDraft({...draft,base_url:event.target.value})}/></label>:
      <label>API key<input type="password" autoComplete="off" placeholder="Use server environment key" value={draft.key??''} onChange={event=>setDraft({...draft,key:event.target.value})}/></label>}
      <p>Provider preferences are saved locally. Entered keys stay in this tab’s memory until reload.</p>
      <button className="primary">Save settings</button> <button type="button" onClick={onClose}>Cancel</button>
    </form>
  </dialog>
}

import React,{useEffect,useId,useRef,useState,type ReactNode,type KeyboardEvent} from "react";
import { useL } from "./ui";

export function useBeforeUnload(dirty:boolean) {
  useEffect(()=>{
    if(!dirty)return;
    const handler=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    window.addEventListener("beforeunload",handler);
    return ()=>window.removeEventListener("beforeunload",handler);
  },[dirty]);
}

export function Modal({title,children,onClose,testId,wide=false}:{title:string;children:ReactNode;onClose:()=>void;testId?:string;wide?:boolean}) {
  const {t}=useL(), id=useId(), ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog?.showModal();
    return ()=>{if(dialog?.open)dialog.close();};
  },[]);
  return <dialog ref={ref} data-testid={testId} className={"p0-modal "+(wide?"wide":"")} aria-labelledby={id}
    onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===ref.current)onClose();}}>
    <div className="p0-modal-body">
      <div className="p0-modal-header"><h2 id={id}>{title}</h2><button type="button" className="p0-icon-button" aria-label={t("Close dialog","Dialog schließen")} onClick={onClose}>×</button></div>
      {children}
    </div>
  </dialog>;
}

export type Choice={value:string;label:string;group?:string};
export function MultiCombo({id,label,options,selected,onChange,placeholder,multiple=true}:{id:string;label:string;options:Choice[];selected:string[];onChange:(value:string[])=>void;placeholder?:string;multiple?:boolean}){
  const {t}=useL(),[open,setOpen]=useState(false),[search,setSearch]=useState(""),[active,setActive]=useState(-1);
  const ref=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null);
  const items=options.filter(o=>o.label.toLocaleLowerCase().includes(search.toLocaleLowerCase())||o.value.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  useEffect(()=>{
    const close=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false);};
    document.addEventListener("pointerdown",close);
    return ()=>document.removeEventListener("pointerdown",close);
  },[]);
  const choose=(value:string)=>{
    if(multiple)onChange(selected.includes(value)?selected.filter(v=>v!==value):[...selected,value]);
    else {onChange([value]);setOpen(false);setSearch("");}
    input.current?.focus();
  };
  const onKey=(e:KeyboardEvent<HTMLInputElement>)=>{
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault();setOpen(true);setActive(i=>items.length?(i<0?(e.key==="ArrowDown"?0:items.length-1):(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length):-1);
    }else if(e.key==="Enter"&&open&&active>=0&&active<items.length){
      e.preventDefault();choose(items[active].value);
    }else if(e.key==="Escape"){e.preventDefault();setOpen(false);}
  };
  return <div className="field p0-combo" ref={ref}>
    <label htmlFor={id}>{label}</label>
    <div className="p0-combo-input">
      <input ref={input} id={id} data-testid={id} role="combobox" aria-autocomplete="list" aria-expanded={open}
        aria-controls={open?id+"-list":undefined} aria-activedescendant={open&&active>=0&&items[active]?id+"-opt-"+active:undefined}
        value={search} placeholder={placeholder||t("Search options","Optionen suchen")} onFocus={()=>{setOpen(true);setActive(-1);}} onChange={e=>{setSearch(e.target.value);setOpen(true);setActive(-1);}} onKeyDown={onKey}/>
      <button type="button" className="p0-icon-button" aria-label={t("Toggle options","Optionen umschalten")} onClick={()=>{setOpen(v=>!v);if(!open)input.current?.focus();}}>⌄</button>
    </div>
    {selected.length>0&&<div className="p0-chips">{selected.map(v=><button type="button" key={v} className="p0-chip" aria-label={t("Remove ","Entfernen ")+(options.find(o=>o.value===v)?.label||v)} onClick={()=>onChange(selected.filter(x=>x!==v))}>{options.find(o=>o.value===v)?.label||v} ×</button>)}</div>}
    {open&&<div id={id+"-list"} className="p0-options" role="listbox" aria-label={label} aria-multiselectable={multiple||undefined}>
      {items.length?items.map((o,i)=><React.Fragment key={o.value}>
        {o.group&&o.group!==items[i-1]?.group&&<div className="p0-option-group" role="presentation">{o.group}</div>}
        <button type="button" id={id+"-opt-"+i} role="option" aria-selected={selected.includes(o.value)} className={"p0-option "+(active===i?"is-active":"")} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(o.value)}>{o.label}{selected.includes(o.value)&&<span aria-hidden="true">✓</span>}</button>
      </React.Fragment>):<p className="p0-option-empty">{t("No matching options","Keine passenden Optionen")}</p>}
    </div>}
  </div>;
}

const iso=(y:number,m:number,d:number)=>`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
export function CalendarPicker({id,label,value,onChange,min,max}:{id:string;label:string;value:string;onChange:(v:string)=>void;min?:string;max?:string}){
  const {t,lang}=useL(),[open,setOpen]=useState(false),[month,setMonth]=useState(()=>value?new Date(value+"T12:00:00"):new Date());
  const ref=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
  const y=month.getFullYear(),m=month.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,days=new Date(y,m+1,0).getDate();
  const weekdays=Array.from({length:7},(_,i)=>new Intl.DateTimeFormat(lang==="de"?"de-DE":"en-GB",{weekday:"short"}).format(new Date(2024,0,1+i,12)));
  useEffect(()=>{
    const close=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false);};
    document.addEventListener("pointerdown",close);return()=>document.removeEventListener("pointerdown",close);
  },[]);
  const choose=(v:string)=>{onChange(v);setOpen(false);button.current?.focus();};
  return <div className="p0-cal" ref={ref} onKeyDown={e=>{if(e.key==="Escape"&&open){e.stopPropagation();setOpen(false);button.current?.focus();}}}>
    <button ref={button} className="secondary compact" type="button" data-testid={id} aria-label={label} aria-expanded={open} aria-controls={open?id+"-calendar":undefined} onClick={()=>{if(!open&&value)setMonth(new Date(value+"T12:00:00"));setOpen(v=>!v);}}>{label} ▦</button>
    {open&&<div className="p0-calendar" id={id+"-calendar"} aria-label={label}>
      <div className="p0-calendar-header">
        <button className="p0-icon-button" type="button" aria-label={t("Previous month","Vorheriger Monat")} onClick={()=>setMonth(new Date(y,m-1,1,12))}>‹</button>
        <b>{new Intl.DateTimeFormat(lang==="de"?"de-DE":"en-GB",{month:"long",year:"numeric"}).format(new Date(y,m,1,12))}</b>
        <button className="p0-icon-button" type="button" aria-label={t("Next month","Nächster Monat")} onClick={()=>setMonth(new Date(y,m+1,1,12))}>›</button>
      </div>
      <div className="p0-calendar-grid">
        {weekdays.map((w,i)=><small key={i}>{w}</small>)}
        {Array.from({length:first},(_,i)=><span key={"blank"+i}/>)}
        {Array.from({length:days},(_,i)=>{const v=iso(y,m,i+1);return <button key={v} type="button" aria-label={v} aria-pressed={v===value} disabled={!!min&&v<min||!!max&&v>max} onClick={()=>choose(v)}>{i+1}</button>;})}
      </div>
      <div className="p0-calendar-footer"><button className="text-button" type="button" onClick={()=>choose("")}>{t("Clear date","Datum löschen")}</button><button type="button" className="text-button" onClick={()=>setMonth(new Date())}>{t("Current month","Aktueller Monat")}</button></div>
    </div>}
  </div>;
}

export function VerificationFrames({onCode}:{onCode:(s:string)=>void}){
  const {t,lang}=useL(),[open,setOpen]=useState(false),[message,setMessage]=useState(false),ref=useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    if(!open)return;
    const listener=(e:MessageEvent)=>{
      if(e.origin!==window.location.origin||e.source!==ref.current?.contentWindow||e.data?.type!=="eb-provider-code"||!/^\d{6}$/.test(e.data?.code||""))return;
      onCode(e.data.code);setMessage(true);setOpen(false);
    };
    window.addEventListener("message",listener);return()=>window.removeEventListener("message",listener);
  },[open,onCode]);
  return <div className="p0-verification">
    <button type="button" className="secondary compact" data-testid="open-verification-widget" onClick={()=>{setMessage(false);setOpen(true);}}>{t("Use secure verification widget","Sicheres Bestätigungsfenster nutzen")} ↗</button>
    {message&&<span className="p0-small-success" role="status">{t("Code received. Review and authorize.","Code erhalten. Prüfen und freigeben.")}</span>}
    {open&&<Modal title={t("Demo secure verification","Sichere Demo-Bestätigung")} onClose={()=>setOpen(false)} testId="verification-modal" wide>
      <iframe ref={ref} name="verification-provider" id="verification-provider" title={t("Verification provider","Bestätigungsanbieter")} src={"/verification-frame/provider.html?lang="+lang} className="p0-frame provider" />
      <iframe name="verification-guidance" id="verification-guidance" title={t("Verification guidance","Hinweise zur Bestätigung")} src={"/verification-frame/info.html?lang="+lang} className="p0-frame guidance" />
    </Modal>}
  </div>;
}

export const WIDGETS=["balance","actions","accounts","service","recent"] as const;
type Widget=typeof WIDGETS[number];

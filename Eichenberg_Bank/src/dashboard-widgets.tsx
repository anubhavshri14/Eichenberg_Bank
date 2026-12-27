import React,{useEffect,useRef,useState,type ReactNode} from "react";
import {api} from "./api";
import {useL,useData,ErrorBox,errText,Success} from "./ui";
import {WIDGETS} from "./p0-components";
type Widget=typeof WIDGETS[number];
const defaultOrder=[...WIDGETS];
export function DashboardWidgets({widgets}:{widgets:Record<Widget,ReactNode>}){
 const {t}=useL(),r=useData<{order:Widget[]}>("/api/preferences/dashboard");
 const [order,setOrder]=useState<Widget[]>(defaultOrder),[saved,setSaved]=useState<Widget[]>(defaultOrder),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState(""),[over,setOver]=useState<Widget|null>(null);
 const dragging=useRef<Widget|null>(null);
 const labels:Record<Widget,string>={balance:t("Balance","Kontostand"),actions:t("Quick actions","Schnellaktionen"),accounts:t("Accounts","Konten"),service:t("Service","Service"),recent:t("Recent transactions","Letzte Umsätze")};
 useEffect(()=>{if(r.data?.order?.length===WIDGETS.length){setOrder(r.data.order);setSaved(r.data.order);}},[r.data]);
 function move(from:Widget,to:Widget){if(from===to)return;setOrder(prev=>{const out=prev.filter(x=>x!==from),i=prev.indexOf(to);out.splice(i,0,from);return out;});}
 async function save(){
  setBusy(true);setError("");
  try{const data=await api<{order:Widget[]}>("/api/preferences/dashboard","PUT",{order});setSaved(data.order);setEditing(false);setSuccess(t("Dashboard layout saved.","Dashboard-Layout gespeichert."));}catch(e){setError(errText(e));}finally{setBusy(false);}
 }
 return <>
  <div className="p0-dashboard-actions">
   {editing?<><span className="muted">{t("Drag widgets to rearrange, or use the move buttons.","Widgets ziehen oder mit den Pfeiltasten verschieben.")}</span><button type="button" className="secondary compact" disabled={busy} onClick={()=>setOrder(defaultOrder)}>{t("Reset order","Reihenfolge zurücksetzen")}</button><button type="button" className="primary compact" data-testid="save-dashboard-layout" disabled={busy} onClick={save}>{t("Save layout","Layout speichern")}</button><button type="button" className="text-button" disabled={busy} onClick={()=>{setOrder(saved);setEditing(false);setError("");}}>{t("Cancel","Abbrechen")}</button></>:<button type="button" className="secondary compact" data-testid="customize-dashboard" disabled={r.loading} onClick={()=>{setSuccess("");setEditing(true);}}>{t("Customise dashboard","Dashboard anpassen")}</button>}
  </div>
  <ErrorBox error={error||r.error}/>{success&&<Success>{success}</Success>}
  <div className={"p0-dashboard-grid "+(editing?"is-editing":"")} data-testid="dashboard-widgets">
   {order.map((widget,i)=><div key={widget} className={"p0-widget "+(widget==="recent"?"wide ":"")+(over===widget?"drop-active":"")} data-testid={"widget-"+widget}
      draggable={editing&&!busy} onDragStart={e=>{if(!editing||busy){e.preventDefault();return;}dragging.current=widget;e.dataTransfer.setData("text/plain",widget);e.dataTransfer.effectAllowed="move";}}
      onDragOver={e=>{if(editing&&dragging.current){e.preventDefault();e.dataTransfer.dropEffect="move";setOver(widget);}}}
      onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setOver(v=>v===widget?null:v);}}
      onDrop={e=>{e.preventDefault();const from=dragging.current||e.dataTransfer.getData("text/plain") as Widget;if(editing&&WIDGETS.includes(from))move(from,widget);dragging.current=null;setOver(null);}}
      onDragEnd={()=>{dragging.current=null;setOver(null);}}>
     {editing&&<div className="p0-widget-handle"><span>⠿ {labels[widget]}</span><div><button type="button" className="p0-icon-button" aria-label={t("Move ","Verschieben ")+labels[widget]+t(" earlier"," nach vorne")} disabled={i===0||busy} onClick={()=>move(widget,order[i-1])}>↑</button><button type="button" className="p0-icon-button" aria-label={t("Move ","Verschieben ")+labels[widget]+t(" later"," nach hinten")} disabled={i===order.length-1||busy} onClick={()=>move(widget,order[i+1])}>↓</button></div></div>}
     {widgets[widget]}
   </div>)}
  </div>
 </>;
}

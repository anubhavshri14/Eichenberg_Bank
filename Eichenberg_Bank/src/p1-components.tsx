import React,{useEffect,useRef,useState,type ReactNode} from "react";
import {api} from "./api";
import {useL,useData,DataState,Panel,ErrorBox,Success,money,errText} from "./ui";
type Agg={count:number;bookedCount:number;incomeMinor:number;expenseMinor:number;netMinor:number;categories:{category:string;amountMinor:number}[]};
export function SpendingInsights({query,onCategory}:{query:string;onCategory:(s:string)=>void}){
 const {t,lang}=useL(),r=useData<Agg>("/api/transactions/analytics?"+query),canvas=useRef<HTMLCanvasElement>(null),[active,setActive]=useState(-1),[mode,setMode]=useState<"canvas"|"svg">("canvas");
 const items=r.data?.categories||[],max=Math.max(1,...items.map(x=>x.amountMinor)),height=Math.max(100,items.length*34+18);
 function draw(){const c=canvas.current;if(!c)return;const rect=c.getBoundingClientRect();const w=Math.max(1,rect.width),dpr=window.devicePixelRatio||1;c.width=Math.round(w*dpr);c.height=Math.round(height*dpr);const x=c.getContext("2d");if(!x)return;x.scale(dpr,dpr);x.clearRect(0,0,w,height);x.font="12px system-ui";const left=Math.min(115,w*.38);items.forEach((it,i)=>{const y=8+i*34;x.fillStyle="#324c40";x.fillText(it.category,left>90?4:1,y+15,left-6);x.fillStyle=active===i?"#987129":"#28664d";x.fillRect(left,y,(w-left-8)*it.amountMinor/max,22);});}
 useEffect(()=>{draw();const c=canvas.current;if(!c)return;const ro=new ResizeObserver(draw);ro.observe(c);return()=>ro.disconnect();},[r.data,active,mode,height]);
 useEffect(()=>setActive(-1),[r.data,mode]);
 const idx=(e:React.PointerEvent<HTMLCanvasElement>)=>Math.max(-1,Math.min(items.length-1,Math.floor((e.clientY-e.currentTarget.getBoundingClientRect().top-8)/34)));
 const choose=(i:number)=>{if(items[i])onCategory(items[i].category);};
 return <section className="p1-insights" data-testid="spending-insights"><DataState {...r} onRetry={r.reload}>{r.data&&<>
  <div className="p1-metrics">
   {[[t("Booked income","Gebuchte Einnahmen"),r.data.incomeMinor],[t("Booked outflow","Gebuchte Ausgaben"),r.data.expenseMinor],[t("Net activity","Nettoaktivität"),r.data.netMinor]].map(([label,v])=><div key={String(label)}><small>{label}</small><strong>{money(Number(v),"EUR",lang)}</strong></div>)}
  </div><p className="muted">{t("Booked transactions matching the filters, converted at demo EUR rates. Choose a category to filter the history.","Gebuchte gefilterte Umsätze, zu Demo-EUR-Kursen umgerechnet. Kategorie wählen, um die Historie zu filtern.")}</p>
  {items.length?<><div className="p1-chart-heading"><h3>{t("Spending by category","Ausgaben nach Kategorie")}</h3><div className="seg-control" role="group" aria-label={t("Chart type","Diagrammtyp")}><button type="button" data-testid="chart-canvas-mode" aria-pressed={mode==="canvas"} onClick={()=>setMode("canvas")}>Canvas</button><button type="button" data-testid="chart-svg-mode" aria-pressed={mode==="svg"} onClick={()=>setMode("svg")}>SVG</button></div></div>
  {mode==="canvas"?<canvas ref={canvas} data-testid="spending-canvas" role="img" aria-label={t("Spending category bar chart; accessible category buttons follow","Balkendiagramm der Ausgaben; zugängliche Kategorietasten folgen")} style={{height,width:"100%"}} onPointerMove={e=>setActive(idx(e))} onPointerLeave={()=>setActive(-1)} onClick={()=>choose(active)}/>:<svg data-testid="spending-svg" viewBox={"0 0 500 "+height} role="img" aria-label={t("Spending category bars","Ausgabenkategorien")} className="p1-chart-svg">{items.map((x,i)=><g key={x.category} data-testid={"svg-bar-"+x.category} onPointerEnter={()=>setActive(i)} onPointerLeave={()=>setActive(-1)} onClick={()=>choose(i)}><text x="2" y={23+i*34} fontSize="12" fill="#324c40">{x.category}</text><rect x="115" y={8+i*34} width={375*x.amountMinor/max} height="22" rx="3" fill={active===i?"#987129":"#28664d"}/><title>{x.category+": "+money(x.amountMinor,"EUR",lang)}</title></g>)}</svg>}
  {active>=0&&items[active]&&<p role="status" className="p1-chart-tooltip" data-testid="chart-tooltip">{items[active].category}: {money(items[active].amountMinor,"EUR",lang)}</p>}
  <div className="p1-category-list">{items.map((x,i)=><button key={x.category} type="button" className="secondary compact" data-testid={"chart-category-"+x.category} onFocus={()=>setActive(i)} onBlur={()=>setActive(-1)} onClick={()=>choose(i)}><span>{x.category}</span><b>{money(x.amountMinor,"EUR",lang)}</b></button>)}</div></>:<p className="muted">{t("No booked outflows match the current filters.","Keine gebuchten Ausgaben für die aktuellen Filter.")}</p>}
 </>}</DataState></section>;
}

const shadowStyle=":host{display:block;color:#234237;font:inherit}button{font:inherit;cursor:pointer;color:#214b39;background:#f5f7f1;border:1px solid #cbd8cd;border-radius:8px;padding:8px 12px}button:focus-visible{outline:3px solid #ad9057;outline-offset:2px}.identifier{overflow-wrap:anywhere;font-weight:600;letter-spacing:.025em;margin:7px 0}.row{display:flex;align-items:center;flex-wrap:wrap;gap:9px}small{color:#526957;display:block;margin-top:4px}";
class AccountIdentifier extends HTMLElement{
 static observedAttributes=["iban","lang"];
 root=this.attachShadow({mode:"open"}); shown=false;
 connectedCallback(){this.draw();}
 attributeChangedCallback(){if(this.isConnected)this.draw();}
 draw(){const de=this.getAttribute("lang")==="de",iban=this.getAttribute("iban")||"";this.root.replaceChildren();const style=document.createElement("style");style.textContent=shadowStyle;const display=document.createElement("div");display.className="identifier";display.dataset.testid="shadow-iban-value";display.textContent=this.shown?iban:"•••• "+iban.replace(/\s/g,"").slice(-4);const row=document.createElement("div");row.className="row";const toggle=document.createElement("button");toggle.type="button";toggle.dataset.testid="shadow-iban-toggle";toggle.setAttribute("aria-pressed",String(this.shown));toggle.textContent=this.shown?(de?"IBAN verbergen":"Hide IBAN"):(de?"IBAN anzeigen":"Reveal IBAN");toggle.onclick=()=>{this.shown=!this.shown;this.draw();(this.root.querySelector("button") as HTMLButtonElement)?.focus();};row.append(toggle);this.root.append(style,display,row);}
}
class AccountShare extends HTMLElement{
 static observedAttributes=["iban","lang"];
 root=this.attachShadow({mode:"open"});
 connectedCallback(){this.draw();}
 attributeChangedCallback(){if(this.isConnected)this.draw();}
 draw(){const de=this.getAttribute("lang")==="de";this.root.replaceChildren();const style=document.createElement("style");style.textContent=shadowStyle;const title=document.createElement("strong");title.textContent=de?"Kontoverbindung teilen":"Share account details";const note=document.createElement("small");note.textContent=de?"Zeigen Sie die vollständige Demo-IBAN nur bei Bedarf an.":"Reveal the full synthetic IBAN only when needed.";const child=document.createElement("eb-account-identifier");child.setAttribute("iban",this.getAttribute("iban")||"");child.setAttribute("lang",de?"de":"en");this.root.append(style,title,note,child);}
}
if(!customElements.get("eb-account-identifier"))customElements.define("eb-account-identifier",AccountIdentifier);
if(!customElements.get("eb-account-share"))customElements.define("eb-account-share",AccountShare);
export function ShadowAccount({iban}:{iban:string}){
 const {lang}=useL(),ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{const h=document.createElement("eb-account-share");h.dataset.testid="shadow-account-share";h.setAttribute("iban",iban);h.setAttribute("lang",lang);ref.current?.replaceChildren(h);return()=>h.remove();},[iban,lang]);
 return <div className="p1-account-share" ref={ref}/>;
}

type Run={text:string;bold:boolean;italic:boolean;underline:boolean};
function extract(node:Node,marks={bold:false,italic:false,underline:false}):Run[]{
 if(node.nodeType===Node.TEXT_NODE)return node.textContent?[{text:node.textContent,...marks}]:[];
 if(!(node instanceof HTMLElement))return [];
 const tag=node.tagName.toLowerCase();if(tag==="br")return [{text:"\n",...marks}];
 const next={bold:marks.bold||["b","strong"].includes(tag)||node.style.fontWeight==="bold"||Number(node.style.fontWeight)>=600,italic:marks.italic||["i","em"].includes(tag)||node.style.fontStyle==="italic",underline:marks.underline||tag==="u"||node.style.textDecoration.includes("underline")};
 const runs=Array.from(node.childNodes).flatMap(n=>extract(n,next));
 if(["div","p","li"].includes(tag)&&node.nextSibling)runs.push({text:"\n",...marks});
 return runs;
}
function displayRuns(el:HTMLElement,runs:Run[]){el.replaceChildren();for(const r of runs){const span=document.createElement("span");span.textContent=r.text;span.style.fontWeight=r.bold?"700":"normal";span.style.fontStyle=r.italic?"italic":"normal";span.style.textDecoration=r.underline?"underline":"none";el.append(span);}}
export function ReviewNote({id,readOnly}:{id:string;readOnly:boolean}){
 const {t}=useL(),r=useData<{runs:Run[]}>("/api/documents/"+encodeURIComponent(id)+"/review-note"),ref=useRef<HTMLDivElement>(null),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[success,setSuccess]=useState(false),[error,setError]=useState("");
 useEffect(()=>{if(ref.current&&r.data&&!dirty)displayRuns(ref.current,r.data.runs);},[r.data,dirty,r.loading]);
 const format=(cmd:string)=>{if(document.activeElement!==ref.current)ref.current?.focus();document.execCommand(cmd,false);setDirty(true);setSuccess(false);};
 async function save(){if(!ref.current)return;const runs=Array.from(ref.current.childNodes).flatMap(n=>extract(n));setBusy(true);setError("");try{const out=await api<{runs:Run[]}>("/api/documents/"+encodeURIComponent(id)+"/review-note","PUT",{runs});r.setData(out);setDirty(false);setSuccess(true);}catch(e){setError(errText(e));}finally{setBusy(false);}}
 return <Panel title={t("Review notes","Prüfnotizen")} className="top-space"><DataState {...r} onRetry={r.reload}>{r.data&&<>
  <p className="muted">{t("Add formatted internal review notes. Only synthetic information; formatting is stored as text and style flags.","Formatierte interne Prüfnotizen hinzufügen. Nur fiktive Angaben; Formatierung wird als Text und Stilmerkmale gespeichert.")}</p>
  {!readOnly&&<div className="p1-editor-toolbar" role="group" aria-label={t("Text formatting","Textformatierung")}>{[["bold",t("Bold","Fett"),"B"],["italic",t("Italic","Kursiv"),"I"],["underline",t("Underline","Unterstrichen"),"U"]].map(([cmd,label,symbol])=><button type="button" key={cmd} className="secondary compact" aria-label={label} data-testid={"note-format-"+cmd} onMouseDown={e=>e.preventDefault()} onClick={()=>format(cmd)}>{symbol}</button>)}<button className="secondary compact" type="button" onMouseDown={e=>e.preventDefault()} onClick={()=>format("removeFormat")}>{t("Clear formatting","Formatierung löschen")}</button></div>}
  <div ref={ref} data-testid="review-note-editor" className="p1-note-editor" role="textbox" aria-label={t("Review note","Prüfnotiz")} aria-multiline="true" aria-readonly={readOnly} contentEditable={!readOnly&&!busy} suppressContentEditableWarning tabIndex={0} onInput={()=>{setDirty(true);setSuccess(false);}} onPaste={e=>{e.preventDefault();document.execCommand("insertText",false,e.clipboardData.getData("text/plain"));setDirty(true);}}/>
  {!readOnly&&<div className="form-actions"><button type="button" data-testid="save-review-note" className="primary" disabled={!dirty||busy} onClick={save}>{t("Save review note","Prüfnotiz speichern")}</button><button type="button" className="secondary" disabled={!dirty||busy} onClick={()=>{setDirty(false);setError("");}}>{t("Discard changes","Änderungen verwerfen")}</button></div>}
  <ErrorBox error={error}/>{success&&<Success>{t("Review note saved.","Prüfnotiz gespeichert.")}</Success>}
 </>}</DataState></Panel>;
}

export function ContextActions({x,y,onClose,returnFocus,items}:{x:number;y:number;onClose:()=>void;returnFocus:()=>void;items:{label:string;action:()=>void}[]}){
 const ref=useRef<HTMLDivElement>(null),{t}=useL();
 useEffect(()=>{ref.current?.querySelector<HTMLButtonElement>("button")?.focus();const dismiss=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))onClose();};document.addEventListener("pointerdown",dismiss);return()=>document.removeEventListener("pointerdown",dismiss);},[]);
 return <div ref={ref} role="menu" aria-label={t("Transaction actions","Umsatzaktionen")} data-testid="transaction-context-menu" className="p1-context-menu" style={{left:Math.max(8,Math.min(x,innerWidth-215)),top:Math.max(8,Math.min(y,innerHeight-items.length*40-20))}} onKeyDown={e=>{const b=Array.from(ref.current?.querySelectorAll("button")||[]),i=b.indexOf(document.activeElement as HTMLButtonElement);if(["ArrowDown","ArrowUp","Home","End"].includes(e.key)){e.preventDefault();b[e.key==="Home"?0:e.key==="End"?b.length-1:(i+(e.key==="ArrowDown"?1:-1)+b.length)%b.length]?.focus();}if(e.key==="Escape"||e.key==="Tab"){onClose();returnFocus();}}}>{items.map((it,i)=><button key={it.label} role="menuitem" type="button" data-testid={"context-action-"+i} onClick={()=>{onClose();it.action();returnFocus();}}>{it.label}</button>)}</div>;
}

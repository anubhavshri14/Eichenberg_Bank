import React,{useEffect,useRef,useState,type KeyboardEvent} from "react";
import { api,download,type Account,type Transaction,type TxPage } from "./api";
import { useL,useAuth,useData,Intro,Panel,ErrorBox,Empty,DataState,Status,money,date,errText } from "./ui";
import { SpendingInsights, ContextActions } from "./p1-components";
import { CalendarPicker,MultiCombo } from "./p0-components";

const categories=["income","groceries","housing","transport","dining","health","shopping","leisure","utilities","transfer","card","fee","interest","investment","loan"];
const currencies=["EUR","USD","GBP","CHF","INR","SGD"];
const columns=["date","description","status","amount","note","category","currency"] as const;
type Column=typeof columns[number];
type Filters={q:string;accountId:string;status:string;category:string;from:string;to:string;sort:string};
const clean=(accountId=""):Filters=>({q:"",accountId,status:"",category:"",from:"",to:"",sort:"date_desc"});
const limit=100000;

function useDebounce(value:string,ms=300){
  const [result,setResult]=useState(value);
  useEffect(()=>{const timer=setTimeout(()=>setResult(value),ms);return()=>clearTimeout(timer);},[value,ms]);
  return result;
}
function SearchInput({value,onChange}:{value:string;onChange:(v:string)=>void}){
  const {t}=useL(),debounced=useDebounce(value,250),[suggestions,setSuggestions]=useState<string[]>([]),[open,setOpen]=useState(false),[active,setActive]=useState(-1);
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    let live=true;
    setSuggestions([]);setActive(-1);
    if(debounced.trim().length>=2)api<string[]>("/api/transactions/suggestions?"+new URLSearchParams({q:debounced.trim()})).then(x=>{if(live)setSuggestions(x);}).catch(()=>{});
    return()=>{live=false;};
  },[debounced]);
  useEffect(()=>{
    const close=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false);};
    document.addEventListener("pointerdown",close);return()=>document.removeEventListener("pointerdown",close);
  },[]);
  const visible=open&&suggestions.length>0&&value===debounced;
  const choose=(v:string)=>{onChange(v);setOpen(false);setActive(-1);};
  function key(e:KeyboardEvent<HTMLInputElement>){
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      if(suggestions.length){e.preventDefault();setOpen(true);setActive(v=>v<0?(e.key==="ArrowDown"?0:suggestions.length-1):(v+(e.key==="ArrowDown"?1:-1)+suggestions.length)%suggestions.length);}
    }else if(e.key==="Enter"&&visible&&active>=0){e.preventDefault();choose(suggestions[active]);}
    else if(e.key==="Escape")setOpen(false);
  }
  return <div className="field p0-combo" ref={ref}>
    <label htmlFor="tx-search">{t("Search","Suchen")}</label>
    <input id="tx-search" data-testid="transaction-search" role="combobox" aria-autocomplete="list" aria-expanded={visible}
      aria-controls={visible?"tx-suggestions":undefined} aria-activedescendant={visible&&active>=0?"tx-suggestion-"+active:undefined}
      placeholder={t("Merchant or reference","Händler oder Referenz")} value={value} onChange={e=>{onChange(e.target.value);setOpen(true);}} onFocus={()=>setOpen(true)} onKeyDown={key}/>
    {visible&&<div id="tx-suggestions" role="listbox" aria-label={t("Search suggestions","Suchvorschläge")} className="p0-options">
      {suggestions.map((v,i)=><button type="button" key={v} id={"tx-suggestion-"+i} role="option" aria-selected={active===i} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(v)} className={"p0-option "+(active===i?"is-active":"")}>{v}</button>)}
    </div>}
  </div>;
}

function TransactionStream({query}:{query:string}){
  const {t,lang}=useL(),[rows,setRows]=useState<Transaction[]>([]),[total,setTotal]=useState(0),[page,setPage]=useState(0),[scroll,setScroll]=useState(0),[loading,setLoading]=useState(false),[error,setError]=useState("");
  const busy=useRef(false),alive=useRef(true),box=useRef<HTMLDivElement>(null),height=72;
  async function load(p:number){
    if(busy.current||p<1)return;
    busy.current=true;setLoading(true);setError("");
    const params=new URLSearchParams(query);params.set("page",String(p));params.set("pageSize","8");
    try{
      const data=await api<TxPage>("/api/transactions?"+params.toString());
      if(alive.current){setRows(old=>p===1?data.items:[...old,...data.items]);setTotal(data.total);setPage(p);}
    }catch(e){if(alive.current)setError(errText(e));}finally{busy.current=false;if(alive.current)setLoading(false);}
  }
  useEffect(()=>{alive.current=true;load(1);return()=>{alive.current=false;};},[]);
  const start=Math.max(0,Math.floor(scroll/height)-2),end=Math.min(rows.length,start+11);
  return <div className="p0-stream">
    <p className="muted" role="status">{t("Loaded","Geladen")} {rows.length} / {total} · {t("Scroll to load the next records","Scrollen, um weitere Datensätze zu laden")}</p>
    <ErrorBox error={error}/>
    <div className="p0-virtual-viewport" data-testid="transaction-virtual-list" role="region" tabIndex={0} aria-label={t("Scrollable transaction stream","Scrollbare Umsatzliste")} ref={box}
      onScroll={e=>{const node=e.currentTarget;setScroll(node.scrollTop);if(node.scrollHeight-node.scrollTop-node.clientHeight<height*2&&rows.length<total&&!loading&&!error)load(page+1);}}>
      <div role="list" className="p0-virtual-canvas" style={{height:rows.length*height}}>
        {rows.slice(start,end).map((tx,i)=><div role="listitem" key={tx.id} data-testid={"stream-"+tx.id} className="p0-virtual-row" style={{top:(start+i)*height,height}}>
          <div><b>{tx.description}</b><small>{date(tx.date,lang)} · {tx.currency}</small></div><strong>{money(tx.amountMinor,tx.currency,lang)}</strong>
        </div>)}
      </div>
    </div>
    {loading&&<p className="muted" role="status">{t("Loading transactions…","Umsätze werden geladen…")}</p>}
    {(rows.length<total||error)&&<button type="button" className="secondary top-space" data-testid="load-more-transactions" disabled={loading} onClick={()=>load(page+1)}>{t("Load more","Weitere laden")}</button>}
    {!loading&&!error&&rows.length===0&&<Empty text={t("No transactions match your filters.","Keine Umsätze entsprechen Ihren Filtern.")}/>}
  </div>;
}

export function Transactions(){
  const {t,lang}=useL(),{path,user}=useAuth(),accounts=useData<Account[]>("/api/accounts"),notes=useData<{transactionId:string;note:string}[]>("/api/transaction-notes");
  const initial=new URLSearchParams(path.split("?")[1]||"").get("accountId")||"";
  const [filters,setFilters]=useState<Filters>(()=>clean(initial)),[page,setPage]=useState(1),[size,setSize]=useState(8);
  const [advanced,setAdvanced]=useState(false),[multiCategories,setMultiCategories]=useState<string[]>([]),[selectedCurrencies,setSelectedCurrencies]=useState<string[]>([]);
  const [range,setRange]=useState<[number,number]>([-limit,limit]),[orders,setOrders]=useState<string[]>([]),[selected,setSelected]=useState<string[]>([]),[visible,setVisible]=useState<Column[]>(["date","description","status","amount","note"]),[Expanded,setExpanded]=useState<string|null>(null),[view,setView]=useState<"table"|"stream">("table"),[error,setError]=useState(""),[editing,setEditing]=useState<string|null>(null),[noteValue,setNoteValue]=useState(""),[saving,setSaving]=useState(false);
  const [insights,setInsights]=useState(false),[menu,setMenu]=useState<{tx:Transaction;x:number;y:number;trigger:HTMLElement}|null>(null);
  const debounced=useDebounce(filters.q),selectAll=useRef<HTMLInputElement>(null);
  const readOnly=user?.role==="business"&&user.corporateRole!=="owner";
  useEffect(()=>{setFilters(f=>({...f,accountId:initial}));setPage(1);setSelected([]);},[initial]);
  function invalidate(clearSelection=true){setPage(1);setExpanded(null);setEditing(null);if(clearSelection)setSelected([]);setMenu(null);}
  function set(k:keyof Filters,v:string){setFilters(f=>({...f,[k]:v}));invalidate();if(k==="sort")setOrders([]);}
  const query=new URLSearchParams(Object.entries({...filters,q:debounced}).filter(([,v])=>v));
  if(multiCategories.length)query.set("categories",multiCategories.join(","));
  if(selectedCurrencies.length)query.set("currencies",selectedCurrencies.join(","));
  if(range[0]>-limit)query.set("minAmountMinor",String(range[0]*100));
  if(range[1]<limit)query.set("maxAmountMinor",String(range[1]*100));
  if(orders.length)query.set("sorts",orders.join(","));
  const allQuery=query.toString();
  query.set("page",String(page));query.set("pageSize",String(size));
  const r=useData<TxPage>("/api/transactions?"+query.toString()),rows=r.data?.items||[],pages=Math.max(1,Math.ceil((r.data?.total||0)/size));
  const allChecked=!!rows.length&&rows.every(x=>selected.includes(x.id)),someChecked=rows.some(x=>selected.includes(x.id));
  useEffect(()=>{if(selectAll.current)selectAll.current.indeterminate=someChecked&&!allChecked;},[someChecked,allChecked,r.loading]);
  useEffect(()=>{if(!r.loading&&r.data&&page>pages)setPage(pages);},[r.loading,r.data,page,pages]);
  const currentOrders=orders.length?orders:[filters.sort];
  const labels:Record<Column,string>={date:t("Date","Datum"),description:t("Description","Beschreibung"),status:t("Status","Status"),amount:t("Amount","Betrag"),note:t("Personal note","Persönliche Notiz"),category:t("Category","Kategorie"),currency:t("Currency","Währung")};
  const sortClick=(c:Column,shift:boolean)=>{
    if(c==="note")return;
    const existing=currentOrders.find(v=>v.startsWith(c+"_")),direction=existing?.endsWith("_asc")?"desc":"asc",next=c+"_"+direction;
    setOrders(shift?(existing?currentOrders.map(v=>v===existing?next:v):[...currentOrders,next]):[next]);invalidate(false);
  };
  const changePage=(value:number)=>{setPage(Math.min(pages,Math.max(1,value)));setExpanded(null);setEditing(null);};
  const clear=()=>{setFilters(clean());setMultiCategories([]);setSelectedCurrencies([]);setRange([-limit,limit]);setOrders([]);invalidate();};
  const exportCsv=async(onlySelected=false)=>{
    try{const params=new URLSearchParams(allQuery);if(filters.q)params.set("q",filters.q);else params.delete("q");if(onlySelected)params.set("ids",selected.join(","));await download("/api/transactions/export?"+params.toString(),"eichenberg-transactions.csv");setError("");}catch(e){setError(errText(e));}
  };
  async function saveNote(id:string){
    setSaving(true);setError("");
    try{await api("/api/transactions/"+encodeURIComponent(id)+"/note","PUT",{note:noteValue});notes.reload();setEditing(null);}catch(e){setError(errText(e));}finally{setSaving(false);}
  }
  const noteFor=(id:string)=>notes.data?.find(n=>n.transactionId===id)?.note||"";
  const pageNumbers=[...new Set([1,...Array.from({length:5},(_,i)=>page-2+i).filter(n=>n>=1&&n<=pages),pages])].sort((a,b)=>a-b);
  const cell=(x:Transaction,col:Column)=>{
    if(col==="date")return date(x.date,lang);
    if(col==="description")return <><b>{x.description}</b><small>{x.category} · {x.reference}</small></>;
    if(col==="status")return <Status status={x.status}/>;
    if(col==="amount")return <span className={"account-amount "+(x.amountMinor>0?"positive":"")}>{x.amountMinor>0?"+":""}{money(x.amountMinor,x.currency,lang)}</span>;
    if(col==="category")return x.category;
    if(col==="currency")return x.currency;
    if(editing===x.id)return <div className="p0-inline-note">
      <input aria-label={t("Personal note","Persönliche Notiz")} data-testid={"note-input-"+x.id} value={noteValue} maxLength={140} onChange={e=>setNoteValue(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();saveNote(x.id);}if(e.key==="Escape")setEditing(null);}}/>
      <button type="button" className="text-button" data-testid={"save-note-"+x.id} disabled={saving} onClick={()=>saveNote(x.id)}>{t("Save","Speichern")}</button><button type="button" className="text-button" onClick={()=>setEditing(null)}>{t("Cancel","Abbrechen")}</button>
    </div>;
    return readOnly?<span>{noteFor(x.id)||"—"}</span>:<button type="button" className="text-button p0-note-btn" data-testid={"edit-note-"+x.id} onClick={()=>{setNoteValue(noteFor(x.id));setEditing(x.id);}}>{noteFor(x.id)||t("Add note","Notiz hinzufügen")} ✎</button>;
  };
  return <>
    <Intro title={t("Transactions","Umsätze")} subtitle={t("Search and filter your account activity.","Kontoumsätze suchen und filtern.")} action={<button type="button" className="primary" data-testid="export-csv" onClick={()=>exportCsv()}>{t("Export CSV","CSV exportieren")} ↓</button>}/>
    <ErrorBox error={error}/>
    <Panel title={t("Transaction history","Umsatzhistorie")}>
      <div className="filter-grid">
        <SearchInput value={filters.q} onChange={v=>set("q",v)}/>
        <div className="field"><label htmlFor="tx-account">{t("Account","Konto")}</label><select id="tx-account" value={filters.accountId} onChange={e=>set("accountId",e.target.value)}><option value="">{t("All accounts","Alle Konten")}</option>{accounts.data?.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
        <div className="field"><label htmlFor="tx-status">{t("Status","Status")}</label><select id="tx-status" value={filters.status} onChange={e=>set("status",e.target.value)}><option value="">{t("All statuses","Alle Status")}</option><option value="booked">{t("Booked","Gebucht")}</option><option value="pending">{t("Pending","Ausstehend")}</option></select></div>
        <div className="field"><label htmlFor="tx-category">{t("Category","Kategorie")}</label><select id="tx-category" value={filters.category} onChange={e=>set("category",e.target.value)}><option value="">{t("All categories","Alle Kategorien")}</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select></div>
        <div className="field"><label htmlFor="tx-from">{t("From date","Von Datum")}</label><input id="tx-from" type="date" value={filters.from} onChange={e=>set("from",e.target.value)}/></div>
        <div className="field"><label htmlFor="tx-to">{t("To date","Bis Datum")}</label><input id="tx-to" type="date" value={filters.to} onChange={e=>set("to",e.target.value)}/></div>
        <div className="field"><label htmlFor="tx-sort">{t("Sort by","Sortieren nach")}</label><select id="tx-sort" value={filters.sort} onChange={e=>set("sort",e.target.value)}><option value="date_desc">{t("Newest first","Neueste zuerst")}</option><option value="date_asc">{t("Oldest first","Älteste zuerst")}</option><option value="amount_desc">{t("Amount: high to low","Betrag: absteigend")}</option><option value="amount_asc">{t("Amount: low to high","Betrag: aufsteigend")}</option></select></div>
        <button className="secondary reset-filter" type="button" onClick={clear}>{t("Clear filters","Filter zurücksetzen")}</button>
      </div>
      <div className="p0-action-bar">
        <button className="secondary compact" type="button" data-testid="advanced-filters" aria-expanded={advanced} onClick={()=>setAdvanced(v=>!v)}>{t("Advanced filters","Erweiterte Filter")} {advanced?"−":"+"}</button>
        <div className="seg-control p0-view-toggle" role="group" aria-label={t("View mode","Ansicht")}>
          <button type="button" aria-pressed={view==="table"} data-testid="table-view" onClick={()=>setView("table")}>{t("Table","Tabelle")}</button>
          <button type="button" aria-pressed={view==="stream"} data-testid="stream-view" onClick={()=>setView("stream")}>{t("Activity stream","Umsatzliste")}</button>
        </div>
        {view==="table"&&<details className="p0-column-menu"><summary>{t("Columns","Spalten")}</summary><div className="p0-column-options">{columns.map(c=><label key={c}><input type="checkbox" checked={visible.includes(c)} disabled={c==="description"} onChange={e=>setVisible(prev=>e.target.checked?columns.filter(v=>v===c||prev.includes(v)):prev.filter(v=>v!==c))}/>{labels[c]}</label>)}</div></details>}
        <button type="button" className="secondary compact" data-testid="toggle-spending-insights" aria-expanded={insights} onClick={()=>setInsights(v=>!v)}>{t("Spending insights","Ausgabenanalyse")} {insights?"−":"+"}</button>
        {selected.length>0&&view==="table"&&<><span className="muted" role="status">{selected.length} {t("selected","ausgewählt")}</span><button className="secondary compact" type="button" data-testid="export-selected" onClick={()=>exportCsv(true)}>{t("Export selected","Auswahl exportieren")} ↓</button><button className="text-button" type="button" onClick={()=>setSelected([])}>{t("Clear selection","Auswahl löschen")}</button></>}
      </div>
      {advanced&&<div className="p0-advanced">
        <div className="p0-advanced-grid">
          <MultiCombo id="tx-categories" label={t("Multiple categories","Mehrere Kategorien")} options={categories.map(c=>({value:c,label:c}))} selected={multiCategories} onChange={v=>{setMultiCategories(v);invalidate();}}/>
          <MultiCombo id="tx-currencies" label={t("Currencies","Währungen")} options={currencies.map(c=>({value:c,label:c,group:c==="EUR"?t("Base currency","Basiswährung"):t("Foreign currencies","Fremdwährungen")}))} selected={selectedCurrencies} onChange={v=>{setSelectedCurrencies(v);invalidate();}}/>
          <div className="field"><label>{t("Calendar range","Kalenderzeitraum")}</label><div className="p0-action-bar"><CalendarPicker id="tx-calendar-from" label={t("Select start date","Startdatum wählen")} value={filters.from} max={filters.to||undefined} onChange={v=>set("from",v)}/><CalendarPicker id="tx-calendar-to" label={t("Select end date","Enddatum wählen")} value={filters.to} min={filters.from||undefined} onChange={v=>set("to",v)}/></div></div>
        </div>
        <fieldset className="p0-amount-range"><legend>{t("Amount range · EUR equivalent","Betragsbereich · EUR-Gegenwert")}</legend>
          <div className="p0-range-values"><span>{money(range[0]*100,"EUR",lang)}</span><span>{money(range[1]*100,"EUR",lang)}</span></div>
          <div className="p0-range-overlay"><div className="p0-range-track" style={{background:`linear-gradient(to right,#dce3d7 ${(range[0]+limit)/(2*limit)*100}%,#38684c ${(range[0]+limit)/(2*limit)*100}%,#38684c ${(range[1]+limit)/(2*limit)*100}%,#dce3d7 ${(range[1]+limit)/(2*limit)*100}%)`}}/>
            <input type="range" id="tx-min-slider" data-testid="tx-min-slider" aria-label={t("Minimum amount","Mindestbetrag")} min={-limit} max={limit} step={100} value={range[0]} onChange={e=>{setRange([Math.min(Number(e.target.value),range[1]),range[1]]);invalidate();}}/>
            <input type="range" id="tx-max-slider" data-testid="tx-max-slider" aria-label={t("Maximum amount","Höchstbetrag")} min={-limit} max={limit} step={100} value={range[1]} onChange={e=>{setRange([range[0],Math.max(Number(e.target.value),range[0])]);invalidate();}}/>
          </div><button type="button" className="text-button" onClick={()=>{setRange([-limit,limit]);invalidate();}}>{t("Reset amount range","Betragsbereich zurücksetzen")}</button>
        </fieldset>
      </div>}
      {insights&&<SpendingInsights query={allQuery} onCategory={v=>{setMultiCategories([]);set("category",v);}}/>}
      {menu&&<ContextActions x={menu.x} y={menu.y} onClose={()=>setMenu(null)} returnFocus={()=>menu.trigger.focus()} items={[{label:t("View details","Details anzeigen"),action:()=>setExpanded(menu.tx.id)},{label:selected.includes(menu.tx.id)?t("Deselect transaction","Umsatz abwählen"):t("Select transaction","Umsatz auswählen"),action:()=>setSelected(v=>v.includes(menu.tx.id)?v.filter(x=>x!==menu.tx.id):[...v,menu.tx.id])},...(!readOnly?[{label:t("Edit personal note","Persönliche Notiz bearbeiten"),action:()=>{setNoteValue(noteFor(menu.tx.id));setEditing(menu.tx.id);}}]:[])]}/>}
      {view==="stream"?<TransactionStream key={allQuery} query={allQuery}/>:<DataState {...r} onRetry={r.reload}>
        {r.data&&<>
          <div className="p0-result-bar"><div className="results-count" aria-live="polite">{r.data.total} {r.data.total===1?t("transaction","Umsatz"):t("transactions","Umsätze")}</div>
          <div className="field p0-page-size"><label htmlFor="tx-page-size">{t("Rows per page","Zeilen pro Seite")}</label><select id="tx-page-size" data-testid="tx-page-size" value={size} onChange={e=>{setSize(Number(e.target.value));invalidate(false);}}>{[5,8,10,25,50,100].map(n=><option key={n}>{n}</option>)}</select></div></div>
          {rows.length?<div className="table-wrap p0-transaction-table" tabIndex={0} role="region" aria-label={t("Scrollable table","Scrollbare Tabelle")}>
            <table data-testid="transactions-table"><thead><tr><th className="p0-checkbox-cell"><input ref={selectAll} type="checkbox" aria-label={t("Select all rows on this page","Alle Zeilen dieser Seite auswählen")} data-testid="select-all-transactions" checked={allChecked} onChange={e=>setSelected(prev=>e.target.checked?[...new Set([...prev,...rows.map(x=>x.id)])]:prev.filter(id=>!rows.some(x=>x.id===id)))}/></th>
              {visible.map(c=>{const idx=currentOrders.findIndex(v=>v.startsWith(c+"_")),order=idx>=0?currentOrders[idx]:null;return <th key={c} className={c==="amount"?"right":""} aria-sort={idx===0?(order?.endsWith("asc")?"ascending":"descending"):undefined}>
                {c==="note"?labels[c]:<button type="button" className="p0-sort" data-testid={"sort-"+c} onClick={e=>sortClick(c,e.shiftKey)} title={t("Click to sort; Shift-click adds another sort column","Klick zum Sortieren; Umschalt-Klick fügt weitere Spalte hinzu")}>{labels[c]} <span aria-hidden="true">{order?order.endsWith("asc")?"↑":"↓":"↕"}{idx>=0&&currentOrders.length>1?idx+1:""}</span></button>}
              </th>;})}<th><span className="sr-only">{t("Details","Details")}</span></th></tr></thead>
              <tbody>{rows.map(x=><React.Fragment key={x.id}><tr data-testid={"transaction-"+x.id} className={selected.includes(x.id)?"selected-row":""} onContextMenu={e=>{e.preventDefault();const trigger=e.currentTarget.querySelector<HTMLElement>("[data-testid^=row-menu-]")!;setMenu({tx:x,x:e.clientX,y:e.clientY,trigger});}}><td className="p0-checkbox-cell"><input type="checkbox" aria-label={t("Select transaction ","Umsatz auswählen ")+x.reference} data-testid={"select-"+x.id} checked={selected.includes(x.id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,x.id]:prev.filter(v=>v!==x.id))}/></td>{visible.map(c=><td key={c} className={c==="amount"?"right":""}>{cell(x,c)}</td>)}<td><div className="p1-row-actions"><button type="button" className="p0-icon-button" aria-label={t("Transaction details ","Umsatzdetails ")+x.reference} data-testid={"expand-"+x.id} aria-expanded={Expanded===x.id} onClick={()=>setExpanded(v=>v===x.id?null:x.id)}>{Expanded===x.id?"−":"+"}</button><button type="button" data-testid={"row-menu-"+x.id} className="p0-icon-button" aria-label={t("More actions ","Weitere Aktionen ")+x.reference} aria-haspopup="menu" aria-expanded={menu?.tx.id===x.id} onClick={e=>{const rect=e.currentTarget.getBoundingClientRect();setMenu({tx:x,x:rect.left,y:rect.bottom,trigger:e.currentTarget});}} onKeyDown={e=>{if(e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10")){e.preventDefault();const rect=e.currentTarget.getBoundingClientRect();setMenu({tx:x,x:rect.left,y:rect.bottom,trigger:e.currentTarget});}}}>⋯</button></div></td></tr>
                {Expanded===x.id&&<tr className="p0-expanded-row"><td colSpan={visible.length+2}><div className="p0-detail-grid"><div><small>{t("Transaction ID","Umsatz-ID")}</small><b className="mono">{x.id}</b></div><div><small>{t("Account","Konto")}</small><b>{accounts.data?.find(a=>a.id===x.accountId)?.name||x.accountId}</b></div><div><small>{t("Reference","Referenz")}</small><b>{x.reference}</b></div><div><small>{t("Category","Kategorie")}</small><b>{x.category}</b></div></div></td></tr>}
              </React.Fragment>)}</tbody></table></div>:<Empty text={t("No transactions match your filters.","Keine Umsätze entsprechen Ihren Filtern.")}/>}
          <div className="pagination p0-pagination"><div className="p0-page-controls">
            <button className="secondary p0-icon-button" type="button" aria-label={t("First page","Erste Seite")} disabled={page<=1} onClick={()=>changePage(1)}>«</button><button className="secondary" type="button" disabled={page<=1} onClick={()=>changePage(page-1)}>{t("Previous","Zurück")}</button>
            {pageNumbers.map((n,i)=><React.Fragment key={n}>{i>0&&n-pageNumbers[i-1]>1&&<span>…</span>}<button type="button" className={"p0-page-number "+(n===page?"selected":"")} aria-label={t("Page ","Seite ")+n} aria-current={n===page?"page":undefined} onClick={()=>changePage(n)}>{n}</button></React.Fragment>)}
            <button className="secondary" type="button" disabled={page>=pages} onClick={()=>changePage(page+1)}>{t("Next","Weiter")}</button><button className="secondary p0-icon-button" type="button" aria-label={t("Last page","Letzte Seite")} disabled={page>=pages} onClick={()=>changePage(pages)}>»</button>
          </div><span>{t("Page","Seite")} {page} / {pages}</span></div>
        </>}
      </DataState>}
    </Panel>
  </>;
}

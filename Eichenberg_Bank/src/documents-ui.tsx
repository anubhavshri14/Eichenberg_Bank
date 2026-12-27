import { ReviewNote } from "./p1-components";
import React,{useEffect,useRef,useState} from "react";
import {api,download,type Account,type TxPage} from "./api";
import {useL,useAuth,useData,DataState,Intro,Panel,Empty,ErrorBox,Success,Link,errText,date,money} from "./ui";
import {Modal,CalendarPicker,useBeforeUnload} from "./p0-components";

type Doc={id:string;name:string;category:string;kind:string;size:number;mime:string;sha256:string;createdAt:string;reviewDate:string|null;reviewTime:string|null};
type Detail=Doc&{integrity:boolean;previewText?:string;previewImage?:string};
const maxBytes=100*1024;
const accepted=/\.(pdf|xml|csv|txt|png|jpe?g)$/i;
const fileToBase64=(f:File)=>new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");reader.onerror=()=>reject(reader.error);reader.readAsDataURL(f);});
const formatSize=(n:number)=>n<1024?n+" B":(n/1024).toFixed(1)+" KB";

function useDocumentLabels(){
 const {t}=useL();
 const categories=[
   {value:"statements",label:t("Statements & tax","Auszüge & Steuern"),group:t("Banking documents","Bankdokumente"),kinds:[["statement",t("Account statement","Kontoauszug")],["tax",t("Tax document","Steuerdokument")]]},
   {value:"payments",label:t("Payments","Zahlungen"),group:t("Banking documents","Bankdokumente"),kinds:[["payment-confirmation",t("Payment confirmation","Zahlungsbestätigung")],["invoice",t("Invoice","Rechnung")],["payment-instruction",t("Payment instruction","Zahlungsauftrag")]]},
   {value:"personal",label:t("Supporting documents","Begleitdokumente"),group:t("Personal records","Persönliche Dokumente"),kinds:[["identity-demo",t("Synthetic identity example","Fiktives Identitätsbeispiel")],["supporting-document",t("Supporting document","Begleitdokument")]]},
 ];
 const kindLabel=(v:string)=>categories.flatMap(c=>c.kinds).find(k=>k[0]===v)?.[1]||v;
 const categoryLabel=(v:string)=>categories.find(c=>c.value===v)?.label||v;
 return {categories,kindLabel,categoryLabel};
}

function FileReview({file,onClose}:{file:File;onClose:()=>void}){
 const {t}=useL(),[text,setText]=useState("");
 useEffect(()=>{if(/\.(txt|csv|xml)$/i.test(file.name))file.text().then(v=>setText(v.slice(0,10000))).catch(()=>{});},[file]);
 return <Modal title={t("Selected file preview","Vorschau der ausgewählten Datei")} onClose={onClose} testId="nested-file-preview">
   <div className="summary-row"><span>{t("Filename","Dateiname")}</span><b>{file.name}</b></div>
   <div className="summary-row"><span>{t("Size","Größe")}</span><b>{formatSize(file.size)}</b></div>
   {text?<pre className="p0-text-preview" tabIndex={0} data-testid="queued-text-preview">{text}</pre>:<p className="muted">{t("Binary documents can be downloaded after upload. Uploaded content is never executed.","Binärdokumente können nach dem Hochladen heruntergeladen werden. Hochgeladene Inhalte werden nicht ausgeführt.")}</p>}
   <button type="button" className="secondary top-space" onClick={onClose}>{t("Back to upload review","Zurück zur Upload-Prüfung")}</button>
 </Modal>;
}

export function DocumentsPage(){
 const {t,lang}=useL(),{user}=useAuth(),{categories,categoryLabel,kindLabel}=useDocumentLabels(),r=useData<Doc[]>("/api/documents");
 const readOnly=user?.role==="business"&&user.corporateRole!=="owner";
 const [category,setCategory]=useState(""),[kind,setKind]=useState(""),[files,setFiles]=useState<File[]>([]),[drag,setDrag]=useState(false),[review,setReview]=useState(false),[preview,setPreview]=useState<File|null>(null),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[error,setError]=useState(""),[success,setSuccess]=useState(""),[search,setSearch]=useState("");
 const fileInput=useRef<HTMLInputElement>(null),depth=useRef(0);
 useBeforeUnload(files.length>0);
 useEffect(()=>{
   if(!files.length)return;
   const guard=(e:Event)=>{
     if(!window.confirm(t("Discard the selected files and leave the document centre?","Ausgewählte Dateien verwerfen und Dokumentencenter verlassen?")))e.preventDefault();
   };
   window.addEventListener("eb-before-navigate",guard);
   return()=>window.removeEventListener("eb-before-navigate",guard);
 },[files.length,t]);
 const kinds=categories.find(x=>x.value===category)?.kinds||[];
 function addFiles(list:FileList|File[]){
   setError("");setSuccess("");
   const incoming=Array.from(list);
   if(!incoming.length)return;
   const all=[...files,...incoming];
   if(all.length>5){setError(t("Select at most five files per batch.","Höchstens fünf Dateien pro Stapel auswählen."));return;}
   if(all.some(f=>!accepted.test(f.name)||!f.size||f.size>maxBytes)){setError(t("Choose PDF, CSV, XML, TXT, PNG or JPEG files of up to 100 KB.","PDF, CSV, XML, TXT, PNG oder JPEG mit up to 100 KB auswählen."));return;}
   if(new Set(all.map(f=>f.name)).size!==all.length){setError(t("Duplicate filenames in the selected batch.","Doppelte Dateinamen im ausgewählten Stapel."));return;}
   setFiles(all);
 }
 function discard(){
   if(!files.length||window.confirm(t("Discard all selected files?","Alle ausgewählten Dateien verwerfen?"))){
     setReview(false);setPreview(null);setFiles([]);setError("");setProgress(0);
   }
 }
 async function upload(){
   if(busy||!files.length||!category||!kind)return;
   setBusy(true);setError("");setSuccess("");setProgress(0);
   try{
     const payload=[];
     for(let i=0;i<files.length;i++){payload.push({name:files[i].name,content:await fileToBase64(files[i])});setProgress(Math.round((i+1)/(files.length+1)*100));}
     const created=await api<Doc[]>("/api/documents","POST",{category,kind,files:payload});
     setProgress(100);setReview(false);setPreview(null);setFiles([]);setSuccess(t("Uploaded documents: ","Hochgeladene Dokumente: ")+created.length);r.reload();
   }catch(e){setError(errText(e));}finally{setBusy(false);}
 }
 const docs=(r.data||[]).filter(d=>(d.name+" "+kindLabel(d.kind)+" "+categoryLabel(d.category)).toLowerCase().includes(search.toLowerCase()));
 return <>
   <Intro title={t("Document centre","Dokumentencenter")} subtitle={t("Manage synthetic statements, payment files and supporting documents.","Fiktive Kontoauszüge, Zahlungsdateien und Begleitdokumente verwalten.")}/>
   <ErrorBox error={error}/>{success&&<Success>{success}</Success>}
   {!readOnly&&<Panel title={t("Upload documents","Dokumente hochladen")} className="p0-upload-panel">
     <div className="notice bank-info">{t("Use synthetic files only. Files stay in the local demo. Maximum five files, 100 KB each.","Nur fiktive Dateien verwenden. Dateien bleiben in der lokalen Demo. Höchstens fünf Dateien mit je 100 KB.")}</div>
     <div className="form-grid">
       <div className="field"><label htmlFor="document-category">{t("Document category","Dokumentenkategorie")}</label><select id="document-category" data-testid="document-category" value={category} disabled={busy} onChange={e=>{setCategory(e.target.value);setKind("");}}>
         <option value="">{t("Choose a category","Kategorie wählen")}</option>
         {[...new Set(categories.map(c=>c.group))].map(g=><optgroup label={g} key={g}>{categories.filter(c=>c.group===g).map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</optgroup>)}
       </select></div>
       <div className="field"><label htmlFor="document-kind">{t("Document type","Dokumententyp")}</label><select id="document-kind" data-testid="document-kind" value={kind} disabled={!category||busy} onChange={e=>setKind(e.target.value)}><option value="">{t("Choose a document type","Dokumententyp wählen")}</option>{kinds.map(([v,label])=><option value={v} key={v}>{label}</option>)}</select></div>
     </div>
     <div className={"p0-dropzone "+(drag?"drag-active":"")} data-testid="document-dropzone"
       onDragEnter={e=>{e.preventDefault();if(!busy){depth.current++;setDrag(true);}}}
       onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect=busy?"none":"copy";}}
       onDragLeave={e=>{e.preventDefault();depth.current=Math.max(0,depth.current-1);if(!depth.current)setDrag(false);}}
       onDrop={e=>{e.preventDefault();depth.current=0;setDrag(false);if(!busy)addFiles(e.dataTransfer.files);}}>
       <div className="p0-upload-symbol" aria-hidden="true">↑</div>
       <h3>{t("Drag and drop documents here","Dokumente hier ablegen")}</h3>
       <p className="muted">{t("PDF, XML, CSV, TXT, PNG and JPEG","PDF, XML, CSV, TXT, PNG und JPEG")}</p>
       <label className="sr-only" htmlFor="document-files">{t("Choose files","Dateien auswählen")}</label>
       <input type="file" id="document-files" aria-label={t("Choose files","Dateien auswählen")} data-testid="document-files" ref={fileInput} multiple accept=".pdf,.xml,.csv,.txt,.png,.jpg,.jpeg" disabled={busy} onChange={e=>{if(e.target.files)addFiles(e.target.files);e.target.value="";}}/>
       <button type="button" className="secondary" data-testid="choose-documents" disabled={busy} onClick={()=>fileInput.current?.click()}>{t("Browse files","Dateien durchsuchen")}</button>
     </div>
     {files.length>0&&<div className="p0-upload-list" data-testid="selected-documents">
       {files.map(f=><div className="p0-file-row" key={f.name}><span className="product-symbol" aria-hidden="true">▤</span><div><b>{f.name}</b><small>{formatSize(f.size)}</small></div><button type="button" className="text-button" aria-label={t("Remove ","Entfernen ")+f.name} disabled={busy} onClick={()=>setFiles(v=>v.filter(x=>x.name!==f.name))}>{t("Remove","Entfernen")}</button></div>)}
     </div>}
     <div className="form-actions"><button type="button" className="primary" data-testid="review-document-upload" disabled={!files.length||!category||!kind||busy} onClick={()=>{setError("");setReview(true);}}>{t("Review upload","Upload prüfen")} ↗</button><button type="button" className="secondary" data-testid="discard-document-upload" disabled={!files.length||busy} onClick={discard}>{t("Discard selection","Auswahl verwerfen")}</button></div>
     {review&&<Modal title={t("Confirm document upload","Dokumenten-Upload bestätigen")} onClose={()=>{if(!busy){setReview(false);setPreview(null);}}} testId="upload-review">
       <div className="summary-row"><span>{t("Document category","Dokumentenkategorie")}</span><b>{categoryLabel(category)}</b></div>
       <div className="summary-row"><span>{t("Document type","Dokumententyp")}</span><b>{kindLabel(kind)}</b></div>
       {files.map(f=><div className="p0-file-row" key={f.name}><div><b>{f.name}</b><small>{formatSize(f.size)}</small></div><button type="button" className="text-button" disabled={busy} onClick={()=>setPreview(f)}>{t("Preview","Vorschau")}</button></div>)}
       {busy&&<div className="p0-upload-progress"><progress max={100} value={progress} aria-label={t("Upload preparation progress","Upload-Vorbereitung")}/><span role="status">{progress}% · {t("Preparing and saving files…","Dateien werden vorbereitet und gespeichert…")}</span></div>}
       <ErrorBox error={error}/>
       <div className="form-actions"><button type="button" className="primary" data-testid="confirm-document-upload" disabled={busy} onClick={upload}>{t("Upload documents","Dokumente hochladen")}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setReview(false)}>{t("Edit selection","Auswahl bearbeiten")}</button></div>
       {preview&&<FileReview file={preview} onClose={()=>setPreview(null)}/>}
     </Modal>}
   </Panel>}
   <Panel title={t("Your documents","Ihre Dokumente")} className="top-space">
     <div className="field"><label htmlFor="document-search">{t("Search documents","Dokumente suchen")}</label><input id="document-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("Filename or document type","Dateiname oder Dokumententyp")}/></div>
     <DataState {...r} onRetry={r.reload}>
       {docs.length? <div className="p0-documents-grid">{docs.map(d=><article key={d.id} className="p0-document-card" data-testid={"document-"+d.id}><div className="p0-document-title"><span className="product-symbol" aria-hidden="true">▤</span><div><h3>{d.name}</h3><p className="muted">{kindLabel(d.kind)} · {formatSize(d.size)}</p></div></div><small>{date(d.createdAt,lang)}</small><div className="p0-document-actions"><Link to={"/documents/"+d.id} className="secondary compact" testId={"view-document-"+d.id}>{t("Details","Details")}</Link><a className="inline-link" target="_blank" rel="noopener noreferrer" href={"/documents/"+d.id} data-testid={"document-new-tab-"+d.id}>{t("Open in new tab","In neuem Tab öffnen")} ↗</a></div></article>)}</div>:<Empty text={t("No matching documents.","Keine passenden Dokumente.")}/>}
     </DataState>
   </Panel>
 </>;
}

export function DocumentDetail({id}:{id:string}){
 const {t,lang}=useL(),{user,navigate}=useAuth(),{kindLabel,categoryLabel}=useDocumentLabels(),r=useData<Detail>("/api/documents/"+encodeURIComponent(id)),[error,setError]=useState(""),[success,setSuccess]=useState(""),[busy,setBusy]=useState(false),[reviewDate,setDate]=useState(""),[reviewTime,setTime]=useState("");
 const readOnly=user?.role==="business"&&user.corporateRole!=="owner";
 useEffect(()=>{if(r.data){setDate(r.data.reviewDate||"");setTime(r.data.reviewTime||"");}},[r.data]);
 const act=async(fn:()=>Promise<void>)=>{setBusy(true);setError("");setSuccess("");try{await fn();}catch(e){setError(errText(e));}finally{setBusy(false);}};
 return <>
   <Link className="inline-link" to="/documents">{t("← All documents","← Alle Dokumente")}</Link>
   <DataState {...r} onRetry={r.reload}>
    {r.data&&<>
      <div className="top-space"><Intro title={r.data.name} subtitle={kindLabel(r.data.kind)+" · "+formatSize(r.data.size)} action={<button className="primary" type="button" data-testid="download-document" disabled={busy} onClick={()=>act(()=>download("/api/documents/"+id+"/download",r.data!.name))}>{t("Download document","Dokument herunterladen")} ↓</button>}/></div>
      <ErrorBox error={error}/>{success&&<Success>{success}</Success>}
      <div className="transfer-grid">
        <Panel title={t("Document information","Dokumentinformationen")}>
          <div className="summary-row"><span>{t("Category","Kategorie")}</span><b>{categoryLabel(r.data.category)}</b></div>
          <div className="summary-row"><span>{t("Uploaded","Hochgeladen")}</span><b>{date(r.data.createdAt,lang)}</b></div>
          <div className="summary-row"><span>{t("Size","Größe")}</span><b>{formatSize(r.data.size)}</b></div>
          <div className="summary-row"><span>SHA-256</span><b className="mono">{r.data.sha256}</b></div>
          <div className="summary-row"><span>{t("Integrity","Integrität")}</span><b>{r.data.integrity?t("Verified","Bestätigt"):t("Mismatch","Abweichung")}</b></div>
          <div className="form-actions">
            <button type="button" className="secondary" data-testid="verify-document-integrity" disabled={busy} onClick={()=>act(async()=>{const d=await api<Detail>("/api/documents/"+id);window.alert(d.integrity?t("Document integrity verified.","Dokumentintegrität bestätigt."):t("Document integrity check failed.","Dokumentintegrität fehlgeschlagen."));})}>{t("Verify integrity","Integrität prüfen")}</button>
            {!readOnly&&<><button type="button" className="secondary" data-testid="rename-document" disabled={busy} onClick={()=>{const name=window.prompt(t("Rename document (keep extension)","Dokument umbenennen (Dateiendung behalten)"),r.data!.name);if(name!==null&&name!==r.data!.name)act(async()=>{await api("/api/documents/"+id,"PATCH",{name});r.reload();setSuccess(t("Document renamed.","Dokument umbenannt."));});}}>{t("Rename","Umbenennen")}</button>
            <button type="button" className="danger" data-testid="delete-document" disabled={busy} onClick={()=>{if(window.confirm(t("Delete this synthetic document?","Dieses fiktive Dokument löschen?")))act(async()=>{await api("/api/documents/"+id,"DELETE");navigate("/documents");});}}>{t("Delete","Löschen")}</button></>}
          </div>
          <div className="form-actions"><a className="inline-link" href={"/documents/"+id} target="_blank" rel="noopener noreferrer" data-testid="open-document-tab">{t("Open in new tab","In neuem Tab öffnen")} ↗</a><button className="text-button" type="button" data-testid="open-document-window" onClick={()=>window.open("/documents/"+id+"?window=popup","_blank","noopener,noreferrer,width=900,height=720,resizable=yes,scrollbars=yes")}>{t("Open preview window","Vorschaufenster öffnen")} ↗</button>{new URLSearchParams(location.search).get("window")==="popup"&&<button className="secondary compact" type="button" onClick={()=>window.close()}>{t("Close preview window","Vorschaufenster schließen")}</button>}</div>
        </Panel>
        <Panel title={t("Document preview","Dokumentvorschau")}>
          {r.data.previewText!==undefined?<pre className="p0-text-preview" tabIndex={0} data-testid="document-preview-text">{r.data.previewText}</pre>:r.data.previewImage?<img className="p0-document-image" alt={r.data.name} src={"data:"+r.data.mime+";base64,"+r.data.previewImage}/>:<Empty text={t("Download the document to view binary contents. Uploaded PDF content is not executed in the portal.","Laden Sie das Dokument herunter, um Binärinhalte anzusehen. Hochgeladene PDF-Inhalte werden im Portal nicht ausgeführt.")}/>}
        </Panel>
      </div>
      <ReviewNote id={id} readOnly={readOnly}/>
      <Panel title={t("Plan document review","Dokumentenprüfung planen")} className="form-panel">
        <p className="muted">{t("Save a local review date and time. This does not schedule an external service or notification.","Lokalen Prüfungstermin speichern. Es wird kein externer Dienst oder eine Benachrichtigung geplant.")}</p>
        <form className="top-space" onSubmit={e=>{e.preventDefault();act(async()=>{await api("/api/documents/"+id,"PATCH",{review:{reviewDate:reviewDate||null,reviewTime:reviewTime||null}});r.reload();setSuccess(t("Review plan saved.","Prüfungstermin gespeichert."));});}}>
          <div className="form-grid">
            <div className="field"><label htmlFor="document-review-date">{t("Review date","Prüfdatum")}</label><input id="document-review-date" data-testid="document-review-date" type="date" value={reviewDate} onChange={e=>setDate(e.target.value)} disabled={readOnly}/>{!readOnly&&<div className="top-space"><CalendarPicker id="document-review-calendar" label={t("Choose review date","Prüfdatum wählen")} value={reviewDate} onChange={setDate}/></div>}</div>
            <div className="field"><label htmlFor="document-review-time">{t("Review time (local)","Prüfzeit (lokal)")}</label><input id="document-review-time" data-testid="document-review-time" type="time" value={reviewTime} onChange={e=>setTime(e.target.value)} disabled={readOnly}/></div>
          </div>
          {!readOnly&&<div className="form-actions"><button className="primary" data-testid="save-review-plan" disabled={busy||(Boolean(reviewDate)!==Boolean(reviewTime))}>{t("Save review plan","Prüfungstermin speichern")}</button><button type="button" className="secondary" onClick={()=>{setDate("");setTime("");}}>{t("Clear fields","Felder leeren")}</button></div>}
        </form>
      </Panel>
    </>}
   </DataState>
 </>;
}

export function StatementPreview({id}:{id:string}){
 const {t,lang}=useL(),account=useData<Account>("/api/accounts/"+encodeURIComponent(id)),rows=useData<TxPage>("/api/transactions?"+new URLSearchParams({accountId:id,pageSize:"100"})),[error,setError]=useState("");
 return <>
   <Link to={"/accounts/"+id} className="inline-link">{t("← Account details","← Kontodetails")}</Link>
   <div className="top-space"><Intro title={t("Statement preview","Kontoauszug-Vorschau")} subtitle={account.data?.name||t("Account activity","Kontoumsätze")} action={<button className="primary" data-testid="download-preview-statement" type="button" onClick={()=>download("/api/accounts/"+id+"/statement","eichenberg-"+id+"-statement.pdf").catch(e=>setError(errText(e)))}>{t("Download PDF","PDF herunterladen")} ↓</button>}/></div>
   <ErrorBox error={error}/>
   <Panel title={t("Account summary","Kontoübersicht")}><DataState {...account} onRetry={account.reload}>{account.data&&<><div className="summary-row"><span>{t("IBAN","IBAN")}</span><b>{account.data.iban}</b></div><div className="summary-row"><span>{t("Booked balance","Gebuchter Saldo")}</span><b>{money(account.data.balanceMinor,account.data.currency,lang)}</b></div></>}</DataState></Panel>
   <Panel title={t("Statement activity (latest 100 records)","Auszugsumsätze (letzte 100 Datensätze)")} className="top-space"><DataState {...rows} onRetry={rows.reload}>{rows.data?.items.length?<div className="table-wrap" role="region" tabIndex={0} aria-label={t("Statement table","Auszugstabelle")}><table><thead><tr><th>{t("Date","Datum")}</th><th>{t("Description","Beschreibung")}</th><th>{t("Status","Status")}</th><th className="right">{t("Amount","Betrag")}</th></tr></thead><tbody>{rows.data.items.map(tx=><tr key={tx.id}><td>{date(tx.date,lang)}</td><td>{tx.description}</td><td>{tx.status}</td><td className="right">{money(tx.amountMinor,tx.currency,lang)}</td></tr>)}</tbody></table></div>:<Empty text={t("No transactions","Keine Umsätze")}/>}</DataState></Panel>
 </>;
}

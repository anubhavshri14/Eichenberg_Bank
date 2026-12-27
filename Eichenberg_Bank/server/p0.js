import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { read, mutate } from "./store.js";

export const dashboardWidgets = ["balance", "actions", "accounts", "service", "recent"];
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const maxBytes = 100 * 1024;
const categories = {
  statements: ["statement", "tax"],
  payments: ["payment-confirmation", "invoice", "payment-instruction"],
  personal: ["identity-demo", "supporting-document"],
};
const categorySchema = z.enum(Object.keys(categories));
const fileSchema = z.object({
  name: z.string().trim().min(1).max(100).regex(/^[\p{L}\p{N} _().-]+$/u),
  content: z.string().min(4).max(Math.ceil(maxBytes / 3) * 4),
});
const reviewSchema = z.object({
  reviewDate: z.iso.date().nullable(),
  reviewTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
}).refine((v) => (!!v.reviewDate === !!v.reviewTime), "Provide both a local date and time or clear both.");

export function registerP0(app, { authenticate, customer, err, ownedAccount, audit, myAccounts }) {
  const noteFor = (r, id) => {
    const tx = read("transactions").find((x) => x.id === id);
    if (!tx) err(404, "transaction_not_found", "Transaction not found.");
    ownedAccount(r, tx.accountId);
    return tx;
  };
  app.get("/api/transactions/suggestions", authenticate, (r, res) => {
    const q = z.string().trim().min(2).max(120).parse(r.query.q).toLowerCase();
    const ids = new Set(myAccounts(r).map((a) => a.id));
    const rows = read("transactions").filter((x) => ids.has(x.accountId));
    const values = [...new Set(rows.flatMap((x) => [x.description, x.reference, x.category]).filter((x) => x && x.toLowerCase().includes(q)))].sort((a,b)=>a.localeCompare(b)).slice(0,8);
    res.json(values);
  });
  app.get("/api/transaction-notes", authenticate, (r, res) => {
    customer(r);
    const ids = new Set(myAccounts(r).map((a) => a.id));
    const owned = new Set(read("transactions").filter((x) => ids.has(x.accountId)).map((x)=>x.id));
    res.json(read("transactionNotes").filter((n) => n.userId === r.user.id && owned.has(n.transactionId)).map(({transactionId,note})=>({transactionId,note})));
  });
  app.put("/api/transactions/:id/note", authenticate, (r, res) => {
    const tx = noteFor(r, r.params.id);
    const { note } = z.object({note:z.string().trim().max(140)}).parse(r.body);
    mutate("transactionNotes", (rows) => {
      const i = rows.findIndex((n) => n.transactionId === tx.id && n.userId === r.user.id);
      if (i >= 0) rows.splice(i,1);
      if (note) rows.push({ transactionId:tx.id, userId:r.user.id, note });
    });
    res.json({transactionId:tx.id,note});
  });
  app.get("/api/preferences/dashboard", authenticate, (r,res) => {
    customer(r);
    const p = read("dashboardPreferences").find((x)=>x.userId===r.user.id);
    res.json({order:p?.order || dashboardWidgets});
  });
  app.put("/api/preferences/dashboard", authenticate, (r,res) => {
    customer(r);
    const {order} = z.object({order:z.array(z.enum(dashboardWidgets)).length(dashboardWidgets.length).refine((v)=>new Set(v).size===dashboardWidgets.length,"Each widget must appear once.")}).parse(r.body);
    mutate("dashboardPreferences",(rows)=>{
      const i=rows.findIndex((x)=>x.userId===r.user.id);
      if(i>=0)rows[i]={userId:r.user.id,order};else rows.push({userId:r.user.id,order});
    });
    res.json({order});
  });
  const meta = ({content,...d}) => d;
  const docFor = (r,id) => {
    const cid=customer(r);
    const d=read("documents").find((x)=>x.id===id&&x.customerId===cid);
    if(!d)err(404,"document_not_found","Document not found.");
    return d;
  };
  function decode(f) {
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(f.content))
      err(422,"invalid_file","Invalid file encoding.");
    const bytes=Buffer.from(f.content,"base64");
    if(!bytes.length||bytes.length>maxBytes||bytes.toString("base64")!==f.content)err(422,"invalid_file_size","Choose a non-empty file up to 100 KB.");
    const ext=f.name.split(".").pop().toLowerCase();
    let mime;
    if(ext==="pdf"&&bytes.subarray(0,5).toString()==="%PDF-")mime="application/pdf";
    else if(ext==="png"&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))mime="image/png";
    else if(["jpg","jpeg"].includes(ext)&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)mime="image/jpeg";
    else if(["txt","csv","xml"].includes(ext)) {
      let value;
      try { value=new TextDecoder("utf-8",{fatal:true}).decode(bytes); } catch { err(422,"invalid_file","Text files must be UTF-8."); }
      if(value.includes("\0"))err(422,"invalid_file","Invalid text file.");
      if(ext==="xml"&&(!value.trim().startsWith("<")||/<!DOCTYPE|<!ENTITY/i.test(value)))err(422,"invalid_file","Only plain XML without a DTD is accepted.");
      mime=ext==="xml"?"application/xml":ext==="csv"?"text/csv":"text/plain";
    }
    if(!mime)err(422,"invalid_file_type","Use a valid PDF, XML, CSV, TXT, PNG or JPEG file.");
    return {size:bytes.length,mime,sha256:sha(bytes),ext};
  }
  app.get("/api/documents", authenticate, (r,res)=>{
    const cid=customer(r);
    res.json(read("documents").filter((x)=>x.customerId===cid).map(meta).reverse());
  });
  app.post("/api/documents", authenticate, (r,res)=>{
    const cid=customer(r);
    const b=z.object({
      category:categorySchema,
      kind:z.string(),
      files:z.array(fileSchema).min(1).max(5),
    }).parse(r.body);
    if(!categories[b.category].includes(b.kind))err(422,"invalid_document_kind","Select a document type in the selected category.");
    const files=b.files.map((f)=>({...f,...decode(f)}));
    if(new Set(files.map((f)=>f.name)).size!==files.length)err(409,"duplicate_file","Duplicate filenames in the upload batch.");
    const stamp=new Date().toISOString();
    const created=files.map((f)=>({id:randomUUID(),customerId:cid,uploadedBy:r.user.id,category:b.category,kind:b.kind,createdAt:stamp,reviewDate:null,reviewTime:null,...f}));
    mutate("documents",(rows)=>{
      const own=rows.filter((x)=>x.customerId===cid);
      if(own.length+created.length>100)err(409,"document_limit","This demo supports 100 stored documents per customer.");
      if(own.some((x)=>created.some((f)=>f.sha256===x.sha256&&f.name===x.name)))err(409,"duplicate_file","A document with the same name and content already exists.");
      rows.push(...created);
    });
    audit("document_upload",r.user.id,{count:created.length});
    res.status(201).json(created.map(meta));
  });
  app.get("/api/documents/:id", authenticate,(r,res)=>{
    const d=docFor(r,r.params.id),bytes=Buffer.from(d.content,"base64");
    const isText=["text/plain","text/csv","application/xml"].includes(d.mime);
    const isImage=["image/png","image/jpeg"].includes(d.mime);
    res.json({...meta(d),integrity:sha(bytes)===d.sha256,...(isText?{previewText:bytes.toString("utf8").slice(0,10000)}:{}),...(isImage?{previewImage:d.content}:{})});
  });
  app.get("/api/documents/:id/download",authenticate,(r,res)=>{
    const d=docFor(r,r.params.id),bytes=Buffer.from(d.content,"base64");
    if(sha(bytes)!==d.sha256)err(409,"integrity_error","File integrity check failed.");
    // Always download uploaded content, never render active markup from this endpoint.
    res.attachment(d.name).type("application/octet-stream").send(bytes);
  });
  app.patch("/api/documents/:id",authenticate,(r,res)=>{
    const d=docFor(r,r.params.id);
    const b=z.object({name:fileSchema.shape.name.optional(),review:reviewSchema.optional()}).refine((v)=>!!v.name||!!v.review,"Provide a change.").parse(r.body);
    if(b.name&&b.name.split(".").pop().toLowerCase()!==d.ext)err(422,"extension_change","The original file extension must be retained.");
    const changed=mutate("documents",(rows)=>{
      const x=rows.find((v)=>v.id===d.id);
      if(b.name){
        if(rows.some((v)=>v.customerId===d.customerId&&v.id!==d.id&&v.name===b.name&&v.sha256===d.sha256))err(409,"duplicate_file","A matching document exists.");
        x.name=b.name;
      }
      if(b.review)Object.assign(x,b.review);
      return meta(x);
    });
    audit("document_update",r.user.id,{documentId:d.id});
    res.json(changed);
  });
  app.delete("/api/documents/:id",authenticate,(r,res)=>{
    const d=docFor(r,r.params.id);
    mutate("documents",(rows)=>{rows.splice(rows.findIndex((x)=>x.id===d.id),1);});
    audit("document_delete",r.user.id,{documentId:d.id});
    res.status(204).end();
  });
}

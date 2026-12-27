import {z} from "zod";
import {read,mutate,atomic} from "./store.js";
const fixturePrefix="qa-history-";
export function seedHistory(pairs=1000,seed=42){
  if(!Number.isInteger(pairs)||pairs<0||pairs>2500||!Number.isInteger(seed)||seed<0||seed>1000000)throw Error("Invalid fixture parameters (0–2500 pairs, seed 0–1000000).");
  const merchants=["Groceries","Transport","Utilities","Dining","Shopping","Health","Leisure"];
  const cats=["groceries","transport","utilities","dining","shopping","health","leisure"];
  const start=Date.UTC(2024,0,1), rows=[];
  for(let i=0;i<pairs;i++){
    const idx=(i+seed)%merchants.length;
    const date=new Date(start+((i*17+seed)%700)*86400000).toISOString().slice(0,10);
    const amount=1000+((i*7919+seed*37)%45000);
    const n=String(i+1).padStart(5,"0");
    rows.push({id:fixturePrefix+n+"-debit",accountId:"acc1",date,description:"QA "+merchants[idx]+" "+n,category:cats[idx],amountMinor:-amount,currency:"EUR",status:"booked",reference:"QA-"+n+"-D",syntheticFixture:true});
    rows.push({id:fixturePrefix+n+"-credit",accountId:"acc1",date,description:"QA history offset "+n,category:"income",amountMinor:amount,currency:"EUR",status:"booked",reference:"QA-"+n+"-C",syntheticFixture:true});
  }
  atomic(()=>{mutate("transactions",xs=>{const keep=xs.filter(x=>!x.id.startsWith(fixturePrefix));xs.splice(0,xs.length,...keep,...rows);});
  mutate("transactionNotes",xs=>{const keep=xs.filter(x=>!x.transactionId.startsWith(fixturePrefix));xs.splice(0,xs.length,...keep);});});
  return {pairs,seed,generated:rows.length,netMinor:0,total:read("transactions").length};
}
export function installQaFaults(app,{enabled,guard,err}){
  const rules=new Map();
  const allowed=["/api/accounts","/api/dashboard","/api/transactions","/api/transactions/suggestions","/api/documents","/api/transactions/analytics","/api/notifications","/api/payments","/api/cards","/api/products/overview"];
  const schema=z.object({path:z.enum(allowed),mode:z.enum(["delay","unavailable","rate-limit"]),count:z.number().int().min(1).max(5).default(1),delayMs:z.number().int().min(50).max(3000).default(750)});
  const check=(r)=>{guard(r);if(!enabled)err(403,"qa_mode_disabled","Start a dedicated loopback instance with DEMO_QA_MODE=1.");};
  app.use((r,res,next)=>{
    if(!enabled||r.method!=="GET")return next();
    const rule=rules.get(r.path);
    if(!rule)return next();
    if(rule.until<Date.now()){rules.delete(r.path);return next();}
    rule.count--;if(rule.count===0)rules.delete(r.path);
    res.set("X-Eichenberg-QA-Fault",rule.mode);
    if(rule.mode==="delay")return setTimeout(()=>{if(!res.destroyed)next();},rule.delayMs);
    if(rule.mode==="rate-limit")res.set("Retry-After","1");
    res.status(rule.mode==="rate-limit"?429:503).json({code:"qa_"+rule.mode,message:rule.mode==="rate-limit"?"Demo request limit reached. Retry shortly.":"Demo service temporarily unavailable. Retry."});
  });
  app.post("/api/test/faults",(r,res)=>{check(r);const rule=schema.parse(r.body);rules.set(rule.path,{...rule,until:Date.now()+60000});res.json({path:rule.path,mode:rule.mode,count:rule.count,delayMs:rule.delayMs,expiresInSeconds:60});});
  app.get("/api/test/faults",(r,res)=>{check(r);res.json([...rules.values()].filter(x=>x.until>Date.now()));});
  app.delete("/api/test/faults",(r,res)=>{check(r);rules.clear();res.json({status:"cleared"});});
  app.post("/api/test/fixtures",(r,res)=>{check(r);const p=z.object({pairs:z.number().int().min(0).max(2500),seed:z.number().int().min(0).max(1000000).default(42)}).parse(r.body);res.json(seedHistory(p.pairs,p.seed));});
  return ()=>rules.clear();
}
export function registerReviewNotes(app,{authenticate,customer,err,audit}){
  const owned=(r)=>{const doc=read("documents").find(x=>x.id===r.params.id&&x.customerId===customer(r));if(!doc)err(404,"document_not_found","Document not found.");return doc;};
  const run=z.object({text:z.string().max(1500),bold:z.boolean(),italic:z.boolean(),underline:z.boolean()}).strict();
  const note=z.object({runs:z.array(run).max(200).refine(v=>v.reduce((n,x)=>n+x.text.length,0)<=3000,"Note exceeds 3000 characters.")}).strict();
  app.get("/api/documents/:id/review-note",authenticate,(r,res)=>{const doc=owned(r);res.json({runs:doc.reviewNote||[]});});
  app.put("/api/documents/:id/review-note",authenticate,(r,res)=>{const doc=owned(r),b=note.parse(r.body);mutate("documents",rows=>{rows.find(x=>x.id===doc.id).reviewNote=b.runs;});audit("document_review_note",r.user.id,{documentId:doc.id});res.json(b);});
}

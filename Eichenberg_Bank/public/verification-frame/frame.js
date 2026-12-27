"use strict";
const lang = new URLSearchParams(location.search).get("lang")==="de"?"de":"en";
document.documentElement.lang=lang;
for(const e of document.querySelectorAll("[data-en][data-de]")) e.textContent=e.dataset[lang];
const t=(en,de)=>lang==="de"?de:en;
const origin=location.origin;
if(document.body.dataset.mode==="provider"){
  const child=document.getElementById("verification-challenge");
  child.title=t("Verification challenge","Bestätigungscode");
  if(lang==="de")child.src="/verification-frame/challenge.html?lang=de";
  window.addEventListener("message",e=>{
    if(e.origin!==origin||e.source!==child.contentWindow||e.data?.type!=="eb-frame-code"||typeof e.data.code!=="string"||!/^\d{6}$/.test(e.data.code))return;
    document.getElementById("provider-status").textContent=t("Code returned to the banking portal.","Code an das Banking-Portal übergeben.");
    if(parent!==window)parent.postMessage({type:"eb-provider-code",code:e.data.code},origin);
  });
}
if(document.body.dataset.mode==="challenge"){
  const input=document.getElementById("frame-code");
  input.addEventListener("input",()=>{input.value=input.value.replace(/\D/g,"").slice(0,6);});
  document.getElementById("challenge-form").addEventListener("submit",e=>{
    e.preventDefault();
    if(!/^\d{6}$/.test(input.value))return;
    if(parent!==window)parent.postMessage({type:"eb-frame-code",code:input.value},origin);
    document.getElementById("challenge-status").textContent=t("Code returned. Authorize in the portal.","Code übernommen. Im Portal freigeben.");
  });
}

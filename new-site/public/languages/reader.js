// Only local, pretranslated public copy. The language change never sends page text anywhere.
(()=>{
 if(window.__siteEditions)return;
 window.__siteEditions=true;
 const names={en:"English",es:"Español","pt-BR":"Português (Brasil)",fr:"Français",fil:"Filipino",sw:"Kiswahili","zh-Hans":"简体中文",ko:"한국어"};
 const prompts={en:"Choose your language",es:"Elige tu idioma","pt-BR":"Escolha seu idioma",fr:"Choisissez votre langue",fil:"Piliin ang iyong wika",sw:"Chagua lugha yako","zh-Hans":"选择语言",ko:"언어 선택"};
 const store="reading-language-v1",normalize=s=>s.replace(/\s+/gu," ").trim();
 const el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text)x.textContent=text;return x};
 const shell=el("div","lng-control"),trigger=el("button","lng-trigger"),label=el("span","lng-label"),short=el("span","lng-short");
 shell.translate=false;trigger.type="button";trigger.setAttribute("aria-haspopup","dialog");
 const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");
 icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute("aria-hidden","true");
 const line=document.createElementNS(icon.namespaceURI,"path");
 line.setAttribute("d","M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20M12 2c6 5 6 15 0 20");

 const flags={en:"us",es:"es","pt-BR":"br",fr:"fr",fil:"ph",sw:"ke","zh-Hans":"cn",ko:"kr"};
 const flagPath=l=>"/languages/flags/"+flags[l]+".svg";
 function makeFlag(l){const image=el("img","lng-flag");image.alt="";image.width=22;image.height=16;image.src=flagPath(l);return image}
 const flag=makeFlag("en"),chevron=el("span","lng-chevron");chevron.setAttribute("aria-hidden","true");
 const pathLang=path=>Object.keys(names).find(code=>code!=="en"&&code.toLowerCase()===path.split("/")[1]);
 const initialPathLang=pathLang(location.pathname);
 function englishPath(path){const code=pathLang(path);return code?path.slice(code.length+1)||"/":path}
 function route(path,l){
  let base=englishPath(path);
  if(tag==="stone"){base=base.replace(/\/index\.html$/,"/").replace(/\.html$/,"/");if(!/^\/(?:(?:privacy-policy|terms-of-use|inquiry)\/)?$/.test(base))return path}
  if(tag==="tests"&&!/^\/(?:how-it-works|privacy)?$/.test(base))return path;
  if(tag==="md"&&!/^\/(?:(?:hospitals|needs|news)(?:\/[a-z0-9-]+)?|about|contact|apply|privacy)?$/.test(base))return path;
  if(tag==="mms"){
    if(base==="/")base="/index.html";
    if(!base.endsWith(".html")||base==="/measurement.html"||base==="/404.html")return path;
  }
  if(l==="en")return base;
  return "/"+l.toLowerCase()+((tag==="tests"||tag==="md")&&base==="/"?"":base);
 }
 function syncEdition(l,manual){
  const url=new URL(location.href);
  if(manual||l!=="en"||initialPathLang){
   url.pathname=route(url.pathname,l);
   if(url.searchParams.has("lang"))url.searchParams.set("lang",l);
   if(url.href!==location.href)history.replaceState(history.state,"",url);
  }
  const head=window.__publicEdition;
  if(head?.lang===l){
   document.title=head.title;
   for(const [key,val]of head.metadata){
    if(!val)continue;
    const meta=[...document.head.querySelectorAll('meta[name],meta[property]')].find(n=>(n.name||n.getAttribute("property"))===key);
    if(meta)meta.content=val;
   }
  }
  const canonical=document.querySelector('link[rel=canonical]');
  if(canonical){
    const link=new URL(canonical.href);
    link.pathname=route(link.pathname,l);
    canonical.href=link.href;
    const og=document.querySelector('meta[property="og:url"]');if(og)og.content=link.href;
  }
 }
 // Preserve the site's native handlers for forms, downloads, and links within the current page.
 document.addEventListener("click",event=>{
  if(current==="en"||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const a=event.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||a.target||a.getAttribute('href').startsWith("#"))return;
  const url=new URL(a.href,location.href);
  if(url.origin!==location.origin)return;
  const localized=route(url.pathname,current);
  if(localized===url.pathname)return;
  url.pathname=localized;
  if(url.pathname===location.pathname&&url.search===location.search&&url.hash){event.preventDefault();event.stopPropagation();location.hash=url.hash;return}
  event.preventDefault();event.stopPropagation();location.assign(url.href);
 },true);


 icon.append(line);trigger.append(flag,short,label,chevron);shell.append(trigger);
 const modal=el("dialog","lng-panel"),head=el("h2","lng-title"),close=el("button","lng-close","×"),grid=el("div","lng-grid"),msg=el("div","lng-note");
 modal.setAttribute("aria-labelledby","lng-heading");head.id="lng-heading";modal.translate=false;
 close.type="button";msg.setAttribute('role','status');modal.append(head,close,grid,msg);
 const tag="mms";modal.dataset.skin=tag;shell.dataset.skin=tag;
 const choices={};
 let current="en",dictionary={},version=0;
 const cache={},memory=new WeakMap();
 const attrs=["aria-label","title","placeholder","alt","aria-description","aria-valuetext"];
 const block='[translate="no"],[contenteditable="true"],[data-private],script,style,noscript,textarea,code,pre,template,canvas,iframe,.brand-name,.marketing-brand-name,.psy-brand-name,.cds--header__name,.lng-panel,.lng-control';
 function apply(node,attr){
 const raw=attr?node.getAttribute(attr):node.data;if(!raw||!raw.trim())return;
 let entry=memory.get(node);
 const prior=entry?.[attr];
 const original=prior?.output===raw?prior.original:raw;
 const key=normalize(original);
 let mapped=Object.hasOwn(dictionary,key)?dictionary[key]:undefined;
 if(!mapped&&tag==="tests"&&current!=="en"){
 const option=attr==="aria-label"&&key.match(/^([1-7] )(.+)$/);
 if(option&&Object.hasOwn(dictionary,option[2]))mapped=option[1]+dictionary[option[2]];
 const progress=attr==="aria-valuetext"&&key.match(/^(\d+) of (\d+) answered \((\d+)%\)$/);
 if(progress){
 const [,n,total,pct]=progress;
 const status={es:"Respondidas",fr:"Réponses","pt-BR":"Respondidas",fil:"Nasagutan",sw:"Yaliyojibiwa",ko:"응답 완료","zh-Hans":"已回答"};
 mapped=status[current]+" "+n+"/"+total+" ("+pct+"%)"
 }
 }
 const out=mapped?original.replace(original.trim(),()=>mapped):original;
 if(out===raw)return;
 if(!entry){entry={};memory.set(node,entry)}
 entry[attr]={original,output:out};
 if(attr)node.setAttribute(attr,out);else node.data=out;
 }
 function walk(root){
 if(root.nodeType===3){if(!root.parentElement?.closest(block))apply(root,"");return}
 if(root.nodeType!==1||root.closest(block))return;
 function visit(x){
 if(x.nodeType===3){apply(x,"");return}
 if(x.nodeType!==1||x.matches(block))return;
 if(x.tagName==="OPTION"&&!x.hasAttribute("value"))return;
 for(const attr of attrs)if(x.hasAttribute(attr))apply(x,attr);
 if(x.tagName==="INPUT")return;
 for(const child of x.childNodes)visit(child)
 }
 visit(root)
 }
 const mount=()=>{
 const slot=document.querySelector('[data-language-slot]');
 if(slot){
  if(shell.parentNode!==slot){shell.classList.remove("lng-corner");slot.append(shell)}
 }else if(shell.parentNode!==document.body){shell.classList.add("lng-corner");document.body.append(shell)}
 if(!modal.isConnected)document.body.append(modal)
 };
 const observer=new MutationObserver(entries=>{
 if(!shell.isConnected||shell.classList.contains("lng-corner")||!modal.isConnected)mount();
 if(current==="en")return;
 for(const change of entries){
 if(change.type==="childList"){for(const n of change.addedNodes)if(n.isConnected)walk(n)}
 else if(change.type==="characterData")walk(change.target);
 else if(!change.target.closest(block))apply(change.target,change.attributeName)
 }
 });
 function refresh(){
 const l=current;document.documentElement.lang=l;flag.src=flagPath(l);
 label.textContent=names[l];short.textContent=({ko:"한국어","zh-Hans":"中文"})[l]||l.split("-")[0].toUpperCase();
 trigger.setAttribute("aria-label",prompts[l]+" · "+names[l]);trigger.title=prompts[l];head.textContent=prompts[l];close.setAttribute("aria-label",({en:'Close',es:'Cerrar','pt-BR':'Fechar',fr:'Fermer',ko:'닫기','zh-Hans':'关闭',sw:'Funga',fil:'Isara'})[l]);
 for(const code in choices)choices[code].setAttribute("aria-pressed",String(code===l))
 }
 async function choose(l,manual){
 if(!Object.hasOwn(names,l))return;
 const epoch=++version;msg.textContent="";trigger.setAttribute("aria-busy","true");
 try{
 if(l!=="en"&&!cache[l]){
 try{const r=await fetch("/languages/"+l+".json?v=20261222b",{credentials:"omit",referrerPolicy:"no-referrer"});
 if(!r.ok)throw Error("Language unavailable");
 const payload=await r.json();if(payload.locale!==l||!payload.strings||!Object.keys(payload.strings).length)throw Error('Missing language');
 cache[l]=payload.strings}catch(e){if(window.__publicEdition?.lang!==l)throw e; cache[l]=window.__publicEdition.copy}
 }
 if(epoch!==version)return;
 dictionary=cache[l]||{};current=l;
 if(tag==='mms'||tag==='md')window.publicSearchStrings=dictionary;
 observer.disconnect();refresh();walk(document.body);const title=document.querySelector("title");if(title)walk(title);
 observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
 if(tag==='mms'||tag==='md')window.dispatchEvent(new Event("editionchange"));
 if(manual||initialPathLang||new URL(location.href).searchParams.get("lang")===l){try{localStorage.setItem(store,l)}catch{}}
 syncEdition(l,manual);
 if(manual){

 modal.close();trigger.focus({preventScroll:true});
 }
 }catch{
 if(epoch===version){
 const failed={en:"Couldn’t load that language. Try again.",es:"No se pudo cargar el idioma. Inténtalo de nuevo.","pt-BR":"Não foi possível carregar o idioma. Tente novamente.",fr:"Impossible de charger cette langue. Réessayez.",fil:"Hindi ma-load ang wika. Subukang muli.",sw:"Lugha haikupatikana. Jaribu tena.",ko:"언어를 불러오지 못했습니다. 다시 시도해 주세요.","zh-Hans":"无法加载该语言，请重试。"};
 msg.textContent=failed[l];msg.lang=l;
 }
 }finally{if(epoch===version)trigger.removeAttribute("aria-busy")}
 }
 for(const [l,name]of Object.entries(names)){
 const button=el("button","lng-choice",name);button.prepend(makeFlag(l));button.type="button";button.lang=l;button.onclick=()=>choose(l,true);grid.append(button);choices[l]=button;
 }
 close.onclick=()=>modal.close();trigger.onclick=()=>{msg.textContent="";modal.showModal();choices[current].focus({preventScroll:true})};
 modal.addEventListener("click",e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
 function init(){
 mount();refresh();
 let requested=new URL(location.href).searchParams.get("lang")||initialPathLang;try{requested=requested||localStorage.getItem(store)}catch{}
 // The current page already contains the translation. Render it before fetching the rest of the site.
 const initial=window.__publicEdition;
 if(initial && initial.lang===requested && Object.hasOwn(names,requested)){
   current=requested;dictionary=initial.copy;
   refresh();walk(document.body);syncEdition(current,false);
   observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
 }
 choose(Object.hasOwn(names,requested)?requested:"en",false);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();

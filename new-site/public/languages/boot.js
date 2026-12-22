// The HTML edition is fully readable without JavaScript. Hydrate with the English app's source values.
(()=>{
 const root=document.documentElement;
 const lang=root.lang;
 const copy={};
 for(const node of document.querySelectorAll('[data-edition-patch]')){
  const changes=JSON.parse(node.getAttribute("data-edition-patch"));
  for(const [key,original] of Object.entries(changes)){
   const text=/^\d+$/.test(key)?node.childNodes[Number(key)]:null;
   if(text?.nodeType===3){copy[original.trim().replace(/\s+/gu," ")]=text.data.trim();text.data=original}
   else if(!/^\d+$/.test(key)){
    if(key!=='href')copy[original.trim().replace(/\s+/gu," ")]=node.getAttribute(key).trim();
    node.setAttribute(key,original)
   }
  }
  node.removeAttribute("data-edition-patch")
 }
 window.__publicEdition={lang,copy,title:document.title,metadata:[...document.querySelectorAll("meta[name=description],meta[property^='og:'],meta[name^='twitter:'],link[rel=canonical]")].map(x=>[x.name||x.getAttribute("property")||"canonical",x.content||x.href])};
 root.lang='en';
})();

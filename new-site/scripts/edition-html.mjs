import { parse, serialize } from "parse5";
export const locales=["en","es","pt-BR","fr","fil","sw","zh-Hans","ko"];
const attr=(node,k)=>node.attrs?.find(a=>a.name===k)?.value;
function set(node,k,v){
 const a=node.attrs.find(a=>a.name===k);
 if(a)a.value=v;else node.attrs.push({name:k,value:v});
}
const elements=function*(node){
 if(node.tagName)yield node;
 for(const c of node.childNodes||[])yield* elements(c);
};
const content=node=>node?.nodeName==='#text'?node.value:(node?.childNodes||[]).map(content).join('');
const clean=s=>s.replace(/\s+/gu," ").trim();
const prefix=(lang,path)=>lang==="en"?path:"/"+lang.toLowerCase()+(path==="/"?"":path);
export function localize(html,{lang,canonical,strings={},paths,brand,staticSite=false}){
 const url=new URL(canonical),doc=parse(html),all=[...elements(doc)],one=t=>all.find(n=>n.tagName===t);
 const localized=(language,path=url.pathname)=>url.origin+prefix(language,path)+(staticSite&&language!=="en"&&path==="/" ? "/" : "");
 const target=localized(lang),translate=s=>Object.hasOwn(strings,clean(s))?s.replace(s.trim(),()=>strings[clean(s)]):s;
 const head=one('head'),body=one('body'),root=one('html');
 const react=all.some(n=>n.tagName==='script'&&/^(\/_next|\/assets)/.test(attr(n,'src')||''));
 const href=value=>{
  if(!value||!value.startsWith('/')&& !value.startsWith(url.origin))return value;
  const dest=new URL(value,url);
  if(dest.origin!==url.origin)return value;
  let path=dest.pathname;
  if(!paths.has(path)&&path==='/'&&paths.has('/index.html'))path='/index.html';
  if(!paths.has(path)&&path.endsWith('.html')&&paths.has(path.slice(0,-5)+'/'))path=path.slice(0,-5)+'/';
  if(!paths.has(path))return value;
  return localized(lang,path).slice(url.origin.length)+dest.search+dest.hash;
 };
 const alternate=locales.concat('x-default').map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+localized(l==='x-default'?'en':l)+'">').join("");
 if(lang==="en")return html.replace('</head>',alternate+'</head>');
 set(root,"lang",lang);
 // Keep a small, reversible patch for hydration. Leave form values and inline application data unchanged.
 function walk(n){
  if(!n.tagName||/^(script|style|template|noscript|svg|iframe|canvas|pre|textarea|code)$/.test(n.tagName)||attr(n,'translate')==='no'||attr(n,'contenteditable')==='true')return;
  const changes={};
  function update(k,s,v){if(s!==v){changes[k]=s;set(n,k,v)}}
  for(const k of ["alt","title","placeholder","aria-label","aria-description","aria-valuetext"]){
   const v=attr(n,k);if(v)update(k,v,translate(v));
  }
  if(n.tagName==='a'&&attr(n,'href'))update("href",attr(n,"href"),href(attr(n,"href")));
  if(n.tagName==='option'&&attr(n,'value')===undefined)return;
  n.childNodes?.forEach((c,i)=>{
   if(c.nodeName==="#text"&&c.value.trim()){
    const s=translate(c.value);if(s!==c.value){changes[i]=c.value;c.value=s}
   }else walk(c);
  });
  if(react&&Object.keys(changes).length)set(n,"data-edition-patch",JSON.stringify(changes));
 }
 walk(body);
 const title=one('title'),h1=clean(content(one('h1')));
 const old=clean(content(title)),mapped=translate(old);
 const name=(mapped!==old?mapped:h1||mapped);
 const heading=name.includes(brand)?name:name+' | '+brand;
 if(title?.childNodes.length)title.childNodes[0].value=heading;
 const meta=all.filter(n=>n.tagName==='meta'),key=n=>attr(n,'name')||attr(n,'property');
 const original=attr(meta.find(n=>key(n)==="description")||{},"content")||"";
 const desc=translate(original);
 const paragraphs=all.filter(n=>n.tagName==='p'&&n.attrs.some(a=>a.name==='data-edition-patch')).map(n=>clean(content(n)));
 const intro=paragraphs.find(p=>p.length>58)||paragraphs.find(p=>p.length>24)||h1||heading;
 const snippet=desc&&desc!==original?desc:(intro.length>178?Array.from(intro).slice(0,172).join("").replace(/\s+\S*$/u,"")+"…":intro);
 for(const n of meta){
  const k=key(n);
  if(['description','og:description','twitter:description'].includes(k))set(n,'content',snippet);
  if(['og:title','twitter:title'].includes(k))set(n,'content',heading);
  if(['og:url','twitter:url'].includes(k))set(n,'content',target);
  if(k==='og:locale')set(n,'content',({es:'es_ES',fr:'fr_FR',fil:'fil_PH',sw:'sw_KE','pt-BR':'pt_BR','zh-Hans':'zh_CN',ko:'ko_KR'})[lang]);
 }
 const canonicalLink=all.find(n=>n.tagName==='link'&&attr(n,'rel')==='canonical');
 if(canonicalLink)set(canonicalLink,'href',target);
 for(const n of all.filter(n=>n.tagName==='script')){
  if(react&&attr(n,'src')?.startsWith('/_next/')){
   n.attrs=n.attrs.filter(a=>a.name!=="async");set(n,"defer","");
  }
  if(attr(n,'type')!=='application/ld+json'||!n.childNodes.length)continue;
  function update(x){
   if(!x||typeof x!=='object')return;
   const page=/Article|Page|Posting|FAQ/.test(x['@type']||"");
   if(page)x.inLanguage=lang;
   for(const [k,v]of Object.entries(x)){
    if(typeof v!=="string"){update(v);continue}
    if(['name','text','headline','description','articleBody','alternateName'].includes(k)){
     x[k]=v===original?snippet:translate(v);
    }else if(['url','@id','item','mainEntityOfPage'].includes(k)&&v.startsWith(url.origin)&&!(/Organization|WebSite/.test(x['@type']||""))){
     const dest=href(v);if(dest.startsWith('/'))x[k]=url.origin+dest;
    }
   }
  }
  const data=JSON.parse(content(n));update(data);
  n.childNodes[0].value=JSON.stringify(data).replaceAll("<","\\u003c");
 }
 const hints=alternate+(canonicalLink?"":'<link rel="canonical" href="'+target+'">')+
 (react?'<script defer src="/languages/boot.js"></script>':'');
 // First deferred script runs after the HTML was parsed, before React or the Vite entrypoint.
 return serialize(doc).replace(/<head[^>]*>/,m=>m+hints);
}

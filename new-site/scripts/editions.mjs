import fs from 'node:fs';
import path from 'node:path';
import {locales,localize} from './edition-html.mjs';
const folder="dist",brand="Med Mission Supplies";
const file=path.join(folder,"sitemap.xml");
const pages=[...fs.readFileSync(file,"utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
const paths=new Set(pages.map(p=>p.pathname));
if(!paths.size||pages.length!==paths.size)throw Error('Invalid set of canonical pages');
const output=[];
const cache=Object.fromEntries(locales.slice(1).map(l=>[l,JSON.parse(fs.readFileSync('public/languages/'+l+'.json')).strings]));
for(const page of pages){
 const target=p=>path.join(folder,p,p.endsWith('/')?'index.html':'');
 const html=fs.readFileSync(target(page.pathname),'utf8');
 for(const lang of locales){
  const route=(lang==='en'?'':'/'+lang.toLowerCase())+page.pathname;
  const rendered=localize(html,{lang,canonical:page.href,strings:cache[lang],paths,brand,staticSite:true});
  const dest=target(route);
  fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,rendered);
  if(lang==='en'&&route.endsWith('/')&&route!=='/')fs.writeFileSync(path.join(folder,route.slice(0,-1)+'.html'),rendered);
  output.push('<url><loc>'+page.origin+route+'</loc></url>');
 }
}
fs.writeFileSync(file,'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+output.join('\n')+'\n</urlset>\n');
console.log('Verified language route count',output.length);

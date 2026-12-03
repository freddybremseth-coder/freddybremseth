// Generate static SEO pages, exact routes and sitemap entries for guide editions.
// Run from repository root: node scripts/generate-guide-seo.cjs [--check]
// Deliberately limited to guide-* titles in Let Me Guide You; no purchase claims.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');
const exists = p => fs.existsSync(path.join(root,p));
const base = 'https://books.freddybremseth.com';
const context = vm.createContext({window:{}});
for (const name of ['books-data.js','books-extra.js','books-catalog-fixes.js']) {
  vm.runInContext(read('books/assets/'+name), context, {timeout:3000,filename:name});
}
const guides = context.window.BOOKS_SERIES.find(s=>s.id==='let-me-guide-you').books.filter(b=>/^guide-[a-z0-9-]+$/.test(b.id));
const lang = b=>b.editionLang || (b.id.endsWith('-no')?'no':b.id.endsWith('-en')?'en':null);
const prefix = l=>l==='no'?'':'/'+l;
const url = b=>base+prefix(lang(b))+'/book/'+b.id;
const esc = s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const outputs = new Map();
assert(guides.length>0);
assert.equal(new Set(guides.map(b=>b.id)).size,guides.length);
const scripts=['books-data.js','books-extra.js','books-catalog-fixes.js','sample-overrides.js','books-i18n.js','books-app.js','books-latest.js','books-sample-links.js','books-growth.js','seo-referral-tracker.js'];
for(const name of scripts) assert(exists('books/assets/'+name),'Missing script '+name);
function alternates(b) {
 const l=lang(b);
 return [b,...guides.filter(x=>x.id!==b.id && /-(no|en|es)$/.test(b.id) && x.id.replace(/-(no|en|es)$/,'')===b.id.replace(/-(no|en|es)$/,'') && lang(x)!==l)];
}
for(const b of guides){
 const l=lang(b);
 assert(['no','en','es'].includes(l),'Unknown edition language: '+b.id);
 assert(b.descShort?.[l] && b.descFull?.[l], 'Missing localized copy: '+b.id);
 const u=url(b), alt=alternates(b), p=prefix(l);
 const title=b.title+' — '+({no:'områdeguide Costa Blanca',en:'Costa Blanca guide',es:'guía de Costa Blanca'}[l])+' | Freddy Bremseth';
 const image=b.cover && /^assets\/covers\/[a-zA-Z0-9._-]+$/.test(b.cover) && exists('books/'+b.cover)?b.cover:null;
 const schema={'@context':'https://schema.org','@type':'Book',name:b.title,description:b.descFull[l],url:u,inLanguage:l==='no'?'nb':l,author:{'@type':'Person',name:'Freddy Bremseth'},isPartOf:{'@type':'CreativeWorkSeries',name:'Let Me Guide You'},...(image?{image:base+'/'+image}:{})};
 const lines=['<!doctype html>','<html lang="'+l+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">','<title>'+esc(title)+'</title>','<meta name="description" content="'+esc(b.descShort[l])+'">','<link rel="canonical" href="'+u+'">',...alt.map(x=>'<link rel="alternate" hreflang="'+lang(x)+'" href="'+url(x)+'">'),'<meta property="og:type" content="book"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(b.descShort[l])+'"><meta property="og:url" content="'+u+'">',...(image?['<meta property="og:image" content="'+base+'/'+image+'">']:[]),'<link rel="stylesheet" href="/assets/books.css"><script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script></head>','<body><div id="app"></div><noscript><main style="max-width:850px;margin:40px auto;padding:0 24px;font-family:Georgia,serif"><nav><a href="'+p+'/library">'+({no:'Bokkatalog',en:'Book catalogue',es:'Catálogo'}[l])+'</a> · <a href="'+p+'/series/let-me-guide-you">Let Me Guide You</a></nav><h1>'+esc(b.title)+'</h1>'+(image?'<img src="/'+image+'" alt="'+esc(b.title)+'" width="240">':'')+'<p>'+esc(b.subtitle)+'</p><p>'+esc(b.descFull[l])+'</p></main></noscript>',...scripts.map(s=>'<script src="/assets/'+s+'"></script>'),'</body></html>',''];
 outputs.set('books/seo/'+l+'/'+b.id+'.html',lines.join('\n'));
}
const cfg=JSON.parse(read('vercel.json'));
const host=[{type:'host',value:'books.freddybremseth.com'}];
const isGuideRule=r=>r.src?.startsWith('/en/book/(guide-')||r.src?.startsWith('/book/(guide-')||r.src?.startsWith('/es/book/(guide-');
cfg.routes=cfg.routes.filter(r=>!isGuideRule(r));
const idx=cfg.routes.findIndex(r=>r.dest==='/books/seo/$1/$2.html');
assert(idx>=0,'Existing book route not found');
const newRoutes=[];
for(const l of ['en','no','es']){
 const ids=guides.filter(b=>lang(b)===l).map(b=>b.id).sort();
 if(ids.length)newRoutes.push({has:host,src:prefix(l)+'/book/('+ids.join('|')+')/?',dest:'/books/seo/'+l+'/$1.html'});
}
cfg.routes.splice(idx,0,...newRoutes);
outputs.set('vercel.json',JSON.stringify(cfg,null,2)+'\n');
let xml=read('books/sitemap.xml').replace(/  <url>\s*<loc>https:\/\/books\.freddybremseth\.com\/(?:en\/|es\/)?book\/guide-[a-z0-9-]+<\/loc>[\s\S]*?<\/url>\r?\n/g,'');
assert(xml.includes('</urlset>'));
const entries=guides.map(b=>'  <url>\n    <loc>'+url(b)+'</loc>\n'+alternates(b).map(x=>'    <xhtml:link rel="alternate" hreflang="'+lang(x)+'" href="'+url(x)+'"/>\n').join('')+'  </url>\n').join('');
xml=xml.replace('</urlset>',entries+'</urlset>');
outputs.set('books/sitemap.xml',xml);
const check=process.argv.includes('--check');
const stale=[];
for(const [p,body] of outputs){
 if(check){if(!exists(p)||read(p)!==body)stale.push(p);}
 else {fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),body);}
}
if(stale.length){console.error('Stale generated files:',stale.join(', '));process.exitCode=1;}
else console.log((check?'Verified ':'Generated ')+guides.length+' localized guide pages, exact routes and sitemap.');

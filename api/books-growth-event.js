// Shared-root Books statistics API. No raw referrer, search terms or URLs.
const allowedEvents=new Set(['book_view','amazon_click','sample_click','direct_buy_click','topic_to_book_click','series_to_book_click']);
const sources=new Set(['books','zenecohomes','donaanna','pinosoecolife','facebook','instagram','linkedin','newsletter','google','bing','chatgpt']);
const campaigns=new Set(['costa_blanca_books','olive_life','book_market_test','freddyb_books_art']);
const placements=new Set(['property_detail','region_profile','region_showcase','recipe_article','olive_oil_article']);
const media=new Set(['referral','organic','social','email','cpc']);
const origin='https://ereapsfcsqtdmzosgnnn.supabase.co';
function parseEvent(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||!allowedEvents.has(body.eventType))return null;
 if(typeof body.bookSlug!=='string'||!/^[a-z0-9][a-z0-9-]{0,159}$/.test(body.bookSlug))return null;
 const locale=['no','en','es'].includes(body.locale)?body.locale:null;
 const prefix=locale==='en'||locale==='es'?'/'+locale:'';
 const type=body.eventType;
 // Only catalog paths, never query strings, arbitrary URLs or user metadata.
 let path=null;
 if(typeof body.path==='string'&&body.path.length<=200){
   const match=body.path.match(/^\/(?:en\/|es\/)?(book|topics|series)\/([a-z0-9][a-z0-9-]{0,159})\/?$/);
   if(match)path=body.path.replace(/\/$/,'');
 }
 if(type==='book_view'&&path!==prefix+'/book/'+body.bookSlug)return null;
 if(type==='topic_to_book_click'&&!path?.includes('/topics/'))return null;
 if(type==='series_to_book_click'&&!path?.includes('/series/'))return null;
 return {book_slug:body.bookSlug,event_type:type,locale,path,referrer:null,
   utm_source:sources.has(body.utmSource)?body.utmSource:null,
   utm_medium:media.has(body.utmMedium)?body.utmMedium:null,
   utm_campaign:campaigns.has(body.utmCampaign)?body.utmCampaign:null,
   utm_content:placements.has(body.utmContent)?body.utmContent:(body.utmCampaign==='freddyb_books_art'&&body.utmSource==='facebook'&&body.utmMedium==='organic'&&typeof body.utmContent==='string'&&/^freddyb-organic-(?:20261228-)?\d{4}-\d{2}-\d{2}$/.test(body.utmContent)?body.utmContent:null),utm_term:null,
   metadata:{collector:'books_root_v1'}};
}
async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
 if(req.headers.origin!=='https://books.freddybremseth.com'||!String(req.headers['content-type']||'').startsWith('application/json'))return res.status(403).json({error:'origin_required'});
 let body=req.body;
 if(typeof body==='string'){if(body.length>4096)return res.status(400).json({error:'invalid_event'});try{body=JSON.parse(body)}catch{body=null}}
 const event=parseEvent(body);
 if(!event)return res.status(400).json({error:'invalid_event'});
 let valid=false;try{valid=new URL(process.env.SUPABASE_URL||'').origin===origin}catch{}
 const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!valid||!secret)return res.status(503).json({error:'collector_unavailable'});
 try{
   const headers={apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'};
   const params=new URLSearchParams({select:'id,series_id,slug',slug:'eq.'+event.book_slug,limit:'2'});
   const lookup=await fetch(origin+'/rest/v1/book_titles?'+params,{headers,signal:AbortSignal.timeout(6000),redirect:'error'});
   if(!lookup.ok)return res.status(503).json({error:'collector_unavailable'});
   const books=await lookup.json();
   if(!Array.isArray(books)||books.length!==1||books[0].slug!==event.book_slug)return res.status(404).json({error:'book_not_found'});
   const book=books[0];
   const response=await fetch(origin+'/rest/v1/book_growth_events',{method:'POST',headers:{...headers,Prefer:'return=minimal'},body:JSON.stringify({...event,book_id:book.id,series_id:book.series_id}),signal:AbortSignal.timeout(6000),redirect:'error'});
   if(!response.ok)return res.status(503).json({error:'collector_unavailable'});
   return res.status(204).end();
 }catch{return res.status(503).json({error:'collector_unavailable'})}
}
module.exports=handler;
module.exports.parseEvent=parseEvent;

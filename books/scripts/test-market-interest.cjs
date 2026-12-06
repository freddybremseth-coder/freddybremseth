const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const handler=require('../api/market-interest.js');
const eventId='12345678-1234-4234-8234-123456789abc';
test('each displayed offer has the same server-controlled EUR price',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../market-test.html'),'utf8');
 const visible=[...html.matchAll(/data-offer="([^"]+)" data-price-cents="(\d+)"/g)];
 assert.equal(visible.length,6);
 assert.equal(new Set(visible.map(m=>m[1])).size,6);
 for(const [,offer,price] of visible)assert.equal(handler.parseSignal({eventId,offer,source:'books'}).price_cents,Number(price));
 assert.match(html,/noindex,follow/);
});
test('reject price injection, extra personal data, unknown offers and channels',()=>{
 const body={eventId,offer:'olive-guide',source:'donaanna'};
 assert.equal(handler.parseSignal(body).price_cents,999);
 for(const item of [{...body,price_cents:1},{...body,email:'fixture@example.invalid'},{...body,offer:'toString'},{...body,source:'untrusted'},{...body,eventId:'invalid'}])assert.equal(handler.parseSignal(item),null);
});
test('pilot fails closed when disabled',async()=>{
 const previous=process.env.BOOK_MARKET_PILOT_ENABLED;
 delete process.env.BOOK_MARKET_PILOT_ENABLED;
 let status;
 const res={setHeader(){},status(s){status=s;return this;},json(body){return body;}};
 try{const body=await handler({method:'GET',headers:{}},res);assert.equal(status,503);assert.equal(body.error,'pilot_not_active');}
 finally{if(previous===undefined)delete process.env.BOOK_MARKET_PILOT_ENABLED;else process.env.BOOK_MARKET_PILOT_ENABLED=previous;}
});

test('enabled pilot refuses a different database without loading the database client',async()=>{
 const previousFlag=process.env.BOOK_MARKET_PILOT_ENABLED;
 const previousUrl=process.env.SUPABASE_URL;
 process.env.BOOK_MARKET_PILOT_ENABLED='true';
 process.env.SUPABASE_URL='https://wrong-project.supabase.co';
 let status;
 const res={setHeader(){},status(s){status=s;return this;},json(body){return body;}};
 try{const body=await handler({method:'GET',headers:{}},res);assert.equal(status,503);assert.equal(body.error,'pilot_unavailable');}
 finally{
   if(previousFlag===undefined)delete process.env.BOOK_MARKET_PILOT_ENABLED;else process.env.BOOK_MARKET_PILOT_ENABLED=previousFlag;
   if(previousUrl===undefined)delete process.env.SUPABASE_URL;else process.env.SUPABASE_URL=previousUrl;
 }
});

test('root function reaches fixed database RPCs and never returns raw counts or credentials',async()=>{
 const rootHandler=require('../../api/books-market-interest.js');
 const keys=['BOOK_MARKET_PILOT_ENABLED','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY'];
 const prev=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 const originalFetch=global.fetch;
 const calls=[];
 process.env.BOOK_MARKET_PILOT_ENABLED='true';
 process.env.SUPABASE_URL='https://ereapsfcsqtdmzosgnnn.supabase.co';
 process.env.SUPABASE_SERVICE_ROLE_KEY='fixture-only-not-a-real-key';
 global.fetch=async(url,options)=>{
   calls.push({url,body:JSON.parse(options.body),method:options.method,redirect:options.redirect});
   assert.equal(options.headers.apikey,'fixture-only-not-a-real-key');
   return {ok:true,json:async()=>url.endsWith('book_market_interest_summary')?[{signals:123}]: 'recorded'};
 };
 let status;
 const res={setHeader(){},status(s){status=s;return this;},json(body){return body;}};
 try{
   assert.deepEqual(await rootHandler({method:'GET',headers:{}},res),{available:true,experiment:'books-pilot-20261205-v1'});
   assert.equal(status,200);
   assert.equal(calls.length,1);
   const payload={eventId:'12345678-1234-4234-8234-123456789abc',offer:'olive-guide',source:'donaanna'};
   assert.deepEqual(await rootHandler({method:'POST',headers:{origin:'https://books.freddybremseth.com','x-market-interest':'1','content-type':'application/json'},body:payload},res),{recorded:true,duplicate:false});
   assert.equal(status,201);
   assert.equal(calls.length,2);
   assert.deepEqual(calls[1].body,{p_id:payload.eventId,p_offer:'olive-guide',p_source:'donaanna'});
   assert.ok(calls.every(c=>c.url.startsWith('https://ereapsfcsqtdmzosgnnn.supabase.co/rest/v1/rpc/')&&c.method==='POST'&&c.redirect==='error'));
   await rootHandler({method:'POST',headers:{origin:'https://example.invalid'},body:payload},res);
   assert.equal(status,403);assert.equal(calls.length,2);
 }finally{
   global.fetch=originalFetch;
   for(const k of keys){if(prev[k]===undefined)delete process.env[k];else process.env[k]=prev[k];}
 }
});

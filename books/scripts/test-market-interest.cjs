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

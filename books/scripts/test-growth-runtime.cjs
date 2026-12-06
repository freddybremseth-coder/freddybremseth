const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../../api/books-growth-event.js');
const event={eventType:'book_view',bookSlug:'the-olive-oil-cure',locale:'en',path:'/en/book/the-olive-oil-cure',utmSource:'donaanna',utmMedium:'referral',utmCampaign:'olive_life',utmContent:'recipe_article'};
test('collect approved catalogue attribution only',()=>{
 const row=handler.parseEvent({...event,referrer:'https://example.invalid/?email=x',utmTerm:'private',metadata:{email:'fixture@example.invalid'}});
 assert.equal(row.referrer,null);assert.equal(row.utm_term,null);
 assert.deepEqual(row.metadata,{collector:'books_root_v1'});
 assert.equal(row.utm_source,'donaanna');
 assert.equal(handler.parseEvent({...event,utmSource:'fixture@example.invalid'}).utm_source,null);
 assert.equal(handler.parseEvent({...event,path:event.path+'?secret=1'}),null);
 assert.equal(handler.parseEvent({...event,bookSlug:'other'}),null);
 assert.equal(handler.parseEvent({...event,eventType:'sale'}),null);
});
test('reject other origins and non-POST methods before database access',async()=>{
 let status;
 const res={setHeader(){},status(s){status=s;return this;},json(v){return v;}};
 await handler({method:'GET',headers:{}},res);assert.equal(status,405);
 await handler({method:'POST',headers:{origin:'https://example.invalid'},body:event},res);assert.equal(status,403);
});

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

test('retain narrowly scoped Freddy organic post identifiers and strip arbitrary values',()=>{
 const tagged={...event,utmSource:'facebook',utmMedium:'organic',utmCampaign:'freddyb_books_art',utmContent:'freddyb-organic-20261228-2027-01-04'};
 assert.equal(handler.parseEvent(tagged).utm_campaign,'freddyb_books_art');
 assert.equal(handler.parseEvent(tagged).utm_content,tagged.utmContent);
 assert.equal(handler.parseEvent({...tagged,utmContent:'freddyb-organic-2027-02-01'}).utm_content,'freddyb-organic-2027-02-01');
 assert.equal(handler.parseEvent({...tagged,utmContent:'private@email.example'}).utm_content,null);
 assert.equal(handler.parseEvent({...tagged,utmSource:'newsletter'}).utm_content,null);
 assert.equal(handler.parseEvent({...tagged,utmCampaign:'olive_life'}).utm_content,null);
});

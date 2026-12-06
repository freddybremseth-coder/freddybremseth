// Separate anonymous, non-binding market experiment. No checkout or lead.
const experiment = 'books-pilot-20261205-v1';
const offers = Object.freeze({
  'spain-guide': 999, 'spain-toolkit': 2900,
  'olive-guide': 999, 'olive-workbook': 2900,
  'homestead-guide': 999, 'homestead-workbook': 3900
});
const channels = new Set(['books','zenecohomes','donaanna','pinosoecolife','other']);
function parseSignal(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (Object.keys(body).some(k => !['eventId','offer','source'].includes(k))) return null;
  if (typeof body.eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.eventId)) return null;
  if (typeof body.offer !== 'string' || !Object.hasOwn(offers, body.offer) || !channels.has(body.source)) return null;
  return { id:body.eventId.toLowerCase(), experiment_key:experiment, offer_key:body.offer, price_cents:offers[body.offer], currency:'EUR', source_channel:body.source };
}
async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({error:'method_not_allowed'});
  if (process.env.BOOK_MARKET_PILOT_ENABLED !== 'true') return res.status(503).json({error:'pilot_not_active'});
  // Never send experiment data to a different project from the RealtyFlow
  // result dashboard. URL is checked server-side; credentials stay secret.
  let targetMatches=false;
  try {targetMatches=new URL(process.env.SUPABASE_URL||'').hostname==='ereapsfcsqtdmzosgnnn.supabase.co';}catch(_){}
  if(!targetMatches)return res.status(503).json({error:'pilot_unavailable'});
  const { getSupabase, readBody } = require('./_supabase');
  const sb=getSupabase();
  if (!sb) return res.status(503).json({error:'pilot_unavailable'});
  if (req.method==='GET') {
    const {error}=await sb.from('book_market_interest_signals').select('id').limit(1);
    return error?res.status(503).json({error:'pilot_unavailable'}):res.status(200).json({available:true,experiment});
  }
  if (req.headers.origin !== 'https://books.freddybremseth.com' || req.headers['x-market-interest'] !== '1' || !String(req.headers['content-type']||'').startsWith('application/json')) return res.status(403).json({error:'origin_or_action_required'});
  const row=parseSignal(readBody(req));
  if(!row)return res.status(400).json({error:'invalid_signal'});
  const saved=await sb.rpc('record_book_market_interest',{p_id:row.id,p_offer:row.offer_key,p_source:row.source_channel});
  if(!saved.error){
    if(saved.data==='recorded')return res.status(201).json({recorded:true,duplicate:false});
    if(saved.data==='duplicate')return res.status(200).json({recorded:true,duplicate:true});
    if(saved.data==='conflict')return res.status(409).json({error:'signal_conflict'});
    if(saved.data==='invalid')return res.status(400).json({error:'invalid_signal'});
    if(saved.data==='rate_limited')return res.status(429).json({error:'pilot_rate_limited'});
  }
  return res.status(503).json({error:'pilot_unavailable'});
}
module.exports=handler;
module.exports.parseSignal=parseSignal;
module.exports.offers=offers;

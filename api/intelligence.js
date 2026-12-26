/* Batch 30: free no-key sources, server-side to respect CSP. */
async function getJson(url){
  const r=await fetch(url,{headers:{'user-agent':'jarvis-android-intelligence'}});
  if(!r.ok)throw new Error('HTTP '+r.status);
  return r.json();
}
async function source(name,fn){
  try{return {source:name,items:await fn()};}
  catch(e){return {source:name,error:true,items:[]};}
}
module.exports=async function handler(req,res){ const _o=(req.headers||{}).origin; if(_o==='https://karakokliai-ux.github.io'){res.setHeader('Access-Control-Allow-Origin',_o);res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');res.setHeader('Vary','Origin');} if(req.method==='OPTIONS')return res.status(204).end();
  const q=String((req.query&&req.query.q)||'').trim().slice(0,120);
  if(q.length<2){res.status(400).json({ok:false,error:'missing q'});return;}
  const e=encodeURIComponent(q);
  const results=await Promise.all([
    source('GDELT',async()=>{const d=await getJson('https://api.gdeltproject.org/api/v2/doc/doc?query='+e+'&mode=ArtList&maxrecords=5&format=json');return (d.articles||[]).map(a=>({title:a.title,url:a.url,time:a.seendate||'',by:a.domain||''}));}),
    source('Hacker News (Algolia)',async()=>{const d=await getJson('https://hn.algolia.com/api/v1/search?query='+e+'&hitsPerPage=5');return (d.hits||[]).filter(h=>h.title).map(h=>({title:h.title,url:h.url||('https://news.ycombinator.com/item?id='+h.objectID),time:h.created_at||'',by:h.author||''}));}),
    source('Wikipedia',async()=>{const d=await getJson('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch='+e);return (((d.query||{}).search)||[]).map(h=>({title:h.title,url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(h.title.replace(/ /g,'_')),time:h.timestamp||'',by:'Wikipedia'}));})
  ]);
  res.setHeader('cache-control','s-maxage=300, stale-while-revalidate=600');
  res.status(200).json({ok:true,q:q,retrievedAt:new Date().toISOString(),results:results});
};

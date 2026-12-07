export default async function handler(req,res){
 res.setHeader('Cache-Control','public, s-maxage=60, stale-while-revalidate=120');
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY||process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return res.status(503).json({error:'Database unavailable'});
 const endpoint=url.replace(/\/$/,'')+'/rest/v1/';
 const headers={apikey:key,Authorization:'Bearer '+key,'Accept':'application/json'};
 try{
  const [entries,links]=await Promise.all([
   fetch(endpoint+'codex_entries?status=eq.published&select=id,entry_type,name,summary,image_url,region,coordinate_x,coordinate_y,details,updated_at&order=name.asc',{headers}),
   fetch(endpoint+'codex_links?select=source_id,target_id,relation',{headers})
  ]);
  if(!entries.ok||!links.ok)return res.status(502).json({error:'Codex unavailable'});
  return res.status(200).json({entries:await entries.json(),links:await links.json()});
 }catch{return res.status(502).json({error:'Codex unavailable'});}
}

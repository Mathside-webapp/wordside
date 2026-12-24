// Bulk adapters reuse the single-student handlers. No role, identity, or
// password is accepted from the browser. Each child request is separately authorized.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const json = (body: object,status=200) => Response.json(body,{status,headers});
const uuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function studentBatch(
  kind: "create" | "reset", single: (request: Request) => Promise<Response>,
) {
  return async (req: Request) => {
    if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
    if(req.method!=="POST")return json({error:"POST required"},405);
    const auth=req.headers.get("authorization");
    if(!auth?.match(/^Bearer \S+$/i))return json({error:"Sign in required"},401);
    const input=await req.json().catch(()=>null);
    if(!input||!uuid(input.class_id)||input.confirm!==true)
      return json({error:"Confirm a valid class and batch operation"},400);
    const list=kind==="create"?input.students:input.student_ids;
    if(!Array.isArray(list)||!list.length||list.length>20)
      return json({error:"Select one to twenty students per batch"},400);
    if(kind==="create"&&!list.every(r=>typeof r?.name==="string"&&r.name.trim().length>=1&&r.name.trim().length<=100))
      return json({error:"Enter valid names for all students"},400);
    if(kind==="reset"&&(!list.every(uuid)||new Set(list.map((id:string)=>id.toLowerCase())).size!==list.length))
      return json({error:"Select distinct, valid student accounts"},400);
    const results=[];
    // Process sequentially to avoid spamming Auth; partial failures are returned
    // explicitly. Do not retry successful creations, since each creates a new account.
    for(let i=0;i<list.length;i++){
      const detail=kind==="create"?{name:list[i].name.trim()}:{student_id:list[i]};
      try{
        const response=await single(new Request(req.url,{method:"POST",
          headers:{authorization:auth,"content-type":"application/json"},
          body:JSON.stringify({...detail,class_id:input.class_id,confirm:true})}));
        const data=await response.json().catch(()=>({}));
        if(response.status===401&&i===0) return json({error:"Invalid session"},401);
        results.push({index:i,...detail,ok:response.ok,status:response.status,...(response.ok
          ?kind==="create"?{username:data.username,password:data.password}:{temporary_password:data.temporary_password}
          :{error:data.error??"Student operation failed"})});
        if(response.status===401||(kind==="create"&&[403,429].includes(response.status)))break;
      }catch{
        results.push({index:i,...detail,ok:false,status:500,error:"Student operation unavailable; check the roster before retrying."});
        break;
      }
    }
    const complete=results.length===list.length&&results.every(r=>r.ok);
    return json({ok:complete,requested:list.length,processed:results.length,results},complete?200:207);
  };
}

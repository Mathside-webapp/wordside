export async function onRequest({request,params,env}){
 const file=params.file
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405})
 if(!/^(latest\.json|[1-9]\d{0,9}\.apk)$/.test(file)||!env.WORDSIDE_RELEASES)return new Response(null,{status:404})
 const entry=await env.WORDSIDE_RELEASES.get(file)
 if(!entry)return new Response(null,{status:404})
 const apk=file.endsWith('.apk')
 const headers={'Content-Type':apk?'application/vnd.android.package-archive':'application/json','Content-Length':String(entry.size),'X-Content-Type-Options':'nosniff','Cache-Control':apk?'public,max-age=86400,immutable':'no-store'}
 if(apk)headers['Content-Disposition']='attachment; filename="Wordside-'+file+'"'
 return new Response(request.method==='HEAD'?null:entry.body,{headers})
}

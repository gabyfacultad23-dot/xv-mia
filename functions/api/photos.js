export async function onRequest({request,env}) {
 const bucket=env.PHOTOS;if(!bucket)return new Response('Almacenamiento no configurado',{status:503});
 const u=new URL(request.url),auth=request.headers.get('Authorization')==='Bearer '+env.ADMIN_SECRET||u.searchParams.get('token')===env.ADMIN_SECRET;
 if(request.method==='POST'){if(request.headers.get('content-type')!=='image/jpeg')return new Response('Formato inválido',{status:400});const b=await request.arrayBuffer();if(b.byteLength>5000000)return new Response('Foto demasiado grande',{status:413});await bucket.put(crypto.randomUUID()+'.jpg',b,{httpMetadata:{contentType:'image/jpeg'}});return new Response('OK');}
 if(!env.ADMIN_SECRET||!auth)return new Response('No autorizado',{status:401});
 if(u.searchParams.has('key')){let key=u.searchParams.get('key');if(!/^[0-9a-f-]+\.jpg$/.test(key))return new Response('Inválido',{status:400});let o=await bucket.get(key);return o?new Response(o.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store'}}):new Response('No encontrado',{status:404});}
 let out=[],cursor;do{let r=await bucket.list({cursor});out.push(...r.objects.map(o=>({key:o.key})));cursor=r.truncated?r.cursor:null}while(cursor&&out.length<1000);return Response.json(out.slice(0,1000));
}

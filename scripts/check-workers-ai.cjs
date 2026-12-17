'use strict';
// Optional, read-only. Do not print response bodies or error objects.
async function probe(env,request=fetch) {
    const id=env.CLOUDFLARE_ACCOUNT_ID,token=env.CLOUDFLARE_API_TOKEN;
    if(!/^[0-9a-f]{32}$/i.test(id||'') || !token) return {configured:false};
    const result={configured:true};
    async function read(route,key){
        try {
            const r=await request('https://api.cloudflare.com/client/v4/'+route,{
                headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(8000)
            });
            result[key]=r.status;
            if(r.ok) return (await r.json()).result;
        } catch { result[key]='unavailable'; }
    }
    const verified=await read('user/tokens/verify','verification');
    result.active=verified?.status==='active';
    const entries=await read('accounts/'+id+'/ai/models/search?per_page=100','catalog');
    if(Array.isArray(entries)) result.imageModels=entries.map(m=>m.name)
        .filter(n=>/^@[-\w./]+$/.test(n)&&/flux|diffusion|image|dreamshaper/i.test(n));
    return result;
}
module.exports={probe};
if(require.main===module) probe(process.env).then(report=>{
    console.log(JSON.stringify(report));
    if(!report.active||!report.imageModels) process.exitCode=1;
});

'use strict';
// One-click mode. Reuse a running factory instead of opening its database twice.
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const url='http://127.0.0.1:4183/factory.html';
async function ready(){
    try {
        const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(3000)});
        return response.ok && (await response.text()).includes('/factory.mjs');
    } catch { return false; }
}
async function open(){
    if(!await ready()){
        const server=require('./serve-avatar-factory.cjs').createServer();
        server.listen(4183,'127.0.0.1');
        await once(server,'listening');
        if(!await ready()) throw Error('Factory failed to start');
    }
    console.log('GradeUp Avatar Factory - '+url);
    if(process.platform==='win32') spawn('explorer.exe',[url],{stdio:'ignore'}).on('error',()=>console.warn('Open '+url));
}
open().catch(e=>{ console.error(e.message);process.exit(1); });

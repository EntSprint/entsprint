'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Readable}=require('node:stream');
const {createServer}=require('../scripts/serve-avatar-factory.cjs');

test('Factory request handler serves the full UI graph and protects the queue without binding a port',async t=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'gradeup-handler-'));
    const server=createServer({root});
    t.after(async()=>{await server.queue.close();fs.rmSync(root,{force:true,recursive:true})});
    const [handle]=server.listeners('request');
    async function call(url,body,token,host='127.0.0.1:4183'){
        const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
        Object.assign(req,{socket:{localPort:4183},url,method:body?'POST':'GET',
            headers:{host,origin:'http://127.0.0.1:4183','x-factory':token,'content-type':'application/json'}});
        const response={setHeader(){},writeHead(code){this.status=code;return this},end(data){this.body=data?.toString()}};
        await handle(req,response);
        return response;
    }
    const html=await call('/factory.html');
    assert.equal(html.status,200);
    assert.match(html.body,/factory\.mjs/);
    for(const url of ['/factory.css','/factory.mjs','/factory-intent.mjs','/rig.mjs'])
        assert.equal((await call(url)).status,200,url);
    assert.equal((await call('/factory/state',null,null,'example.invalid')).status,403);
    assert.equal((await call('/factory/control',{action:'stopAll'})).status,403);
    const {token}=JSON.parse((await call('/factory/state')).body);
    assert.equal((await call('/factory/control',{action:'stopAll'},token)).status,200);
    const request={prompt:'Зимняя коллекция для всех'};
    const first=JSON.parse((await call('/factory/create',request,token)).body);
    assert.ok(first.id);
    assert.equal(JSON.parse((await call('/factory/create',request,token)).body).id,first.id);
    assert.equal(server.queue.state.jobs.length,1);
    assert.equal(server.queue.job(first.id).targets.length,5);
    assert.equal(server.queue.state.active,null);
});

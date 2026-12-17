'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {setup}=require('../scripts/factory-bootstrap.cjs');
const fs=require('fs'),os=require('os'),path=require('path');
test('Windows launcher checks actual locked versions and restores dependencies after failure',t=>{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bootstrap-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const pkg=path.join(dir,'node_modules/pkg/package.json');
    const write=version=>{
        fs.mkdirSync(path.dirname(pkg),{recursive:true});
        fs.writeFileSync(pkg,JSON.stringify({version}));
    };
    fs.writeFileSync(path.join(dir,'package-lock.json'),JSON.stringify({packages:{'node_modules/pkg':{version:'2'}}}));
    write('1');
    assert.throws(()=>setup(dir,['pkg'],()=>{write('bad');throw Error('offline')}),/offline/);
    assert.equal(JSON.parse(fs.readFileSync(pkg)).version,'1');
    setup(dir,['pkg'],()=>write('2'));
    setup(dir,['pkg'],()=>assert.fail());
    assert.equal(JSON.parse(fs.readFileSync(pkg)).version,'2');
});

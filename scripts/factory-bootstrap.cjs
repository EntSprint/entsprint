'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
function setup(dir,deps,install){
    const lock=JSON.parse(fs.readFileSync(path.join(dir,'package-lock.json'),'utf8'));
    function ready(){
        return deps.every(name=>{
            const id='node_modules/'+name,entry=lock.packages[id];
            try {
                return entry && JSON.parse(fs.readFileSync(path.join(dir,id,'package.json'),'utf8')).version===entry.version;
            } catch {return false;}
        });
    }
    if(ready())return;
    // npm ci clears the target directory. Preserve an existing installation
    // until the replacement passes its checks. Do not alter other projects.
    const modules=path.join(dir,'node_modules');
    const previous=modules+'.gradeup-'+Date.now();
    if(fs.existsSync(modules))fs.renameSync(modules,previous);
    try{
        install(dir);
        if(!ready())throw Error('Missing locked dependencies in '+dir);
    }catch(error){
        if(fs.existsSync(modules))fs.renameSync(modules,previous+'-incomplete');
        if(fs.existsSync(previous))fs.renameSync(previous,modules);
        throw error;
    }
}
function install(cwd){
    const cli=path.join(path.dirname(process.execPath),'node_modules/npm/bin/npm-cli.js');
    if(!fs.existsSync(cli))throw Error('This Node installation has no npm');
    const env={...process.env};
    delete env.CLOUDFLARE_API_TOKEN;
    delete env.CLOUDFLARE_ACCOUNT_ID;
    execFileSync(process.execPath,[cli,'ci','--prefer-offline','--include=dev','--include=optional',
        '--ignore-scripts','--no-audit','--no-fund'],{cwd,env,stdio:'inherit'});
}
function main(){
    const [major,minor]=process.versions.node.split('.').map(Number);
    if(major<22||major===22&&minor<13)throw Error('Node.js 22.13+ required');
    require('node:sqlite');
    setup(root,['sharp','@img/sharp-win32-x64','playwright','esbuild','@esbuild/win32-x64',
        'archiver','@electric-sql/pglite','firebase'],install);
    setup(path.join(root,'functions'),['firebase-functions','firebase-admin'],install);
    require('sharp');
    require('esbuild').transformSync('0');
    require('playwright');
}
module.exports={setup};
if(require.main===module){
    try{main();}catch(e){console.error('GradeUp - '+e.message);process.exitCode=1;}
}

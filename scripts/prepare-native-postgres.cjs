'use strict';
// Synthetic-only, per-user portable installation. No Windows service or firewall changes.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),{randomBytes}=require('node:crypto');
const root=path.resolve(__dirname,'..'),bin=path.join(root,'.tools/postgresql/pgsql/bin'),dir=path.join(root,'.private/native-postgres'),data=path.join(dir,'data');
const run=(name,args)=>cp.execFileSync(path.join(bin,name+'.exe'),args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
const out=path.join(dir,'config.json');
(async()=>{
 if(fs.existsSync(out)||fs.existsSync(data))throw Error('Refusing to overwrite a local cluster');
 if(!fs.existsSync(path.join(bin,'initdb.exe')))throw Error('Verified PostgreSQL binaries required');
 fs.mkdirSync(dir,{recursive:true});
 const config={port:5433,operator:'synthetic_operator',operatorPassword:randomBytes(32).toString('base64url'),appPassword:randomBytes(32).toString('base64url'),authPassword:randomBytes(32).toString('base64url')};
 const passwordFile=path.join(dir,'init-password');fs.writeFileSync(passwordFile,config.operatorPassword+'\n',{flag:'wx',mode:0o600});
 fs.writeFileSync(path.join(dir,'init.log'),run('initdb',['-D',data,'-U',config.operator,'--pwfile='+passwordFile,'--auth-host=scram-sha-256','--auth-local=scram-sha-256','--encoding=UTF8','--locale=C']));
 fs.appendFileSync(path.join(data,'postgresql.conf'),"\nlisten_addresses='127.0.0.1'\nport=5433\nmax_connections=40\nshared_buffers='32MB'\nlog_statement='none'\nlog_min_error_statement='fatal'\nlog_connections=off\nlog_disconnections=off\n");
 fs.writeFileSync(out,JSON.stringify(config),{flag:'wx',mode:0o600});
 cp.execFileSync(path.join(bin,'pg_ctl.exe'),['-D',data,'-l',path.join(dir,'server.log'),'-w','start'],{cwd:root,stdio:'ignore',timeout:30000});
 fs.writeFileSync(path.join(dir,'start.log'),'Loopback synthetic PostgreSQL started.\n');
 const {Pool,escapeLiteral}=require('pg'),admin=new Pool({host:'127.0.0.1',port:config.port,user:config.operator,password:config.operatorPassword,database:'postgres'});
 try{
 await admin.query('CREATE ROLE synthetic_app LOGIN PASSWORD '+escapeLiteral(config.appPassword));
 await admin.query('CREATE ROLE synthetic_auth LOGIN PASSWORD '+escapeLiteral(config.authPassword));
 await admin.query('CREATE DATABASE gradeup_synthetic_app OWNER synthetic_app');
 await admin.query('CREATE DATABASE gradeup_synthetic_auth OWNER synthetic_auth');
 await admin.query('REVOKE CONNECT ON DATABASE gradeup_synthetic_app FROM PUBLIC');
 await admin.query('REVOKE CONNECT ON DATABASE gradeup_synthetic_auth FROM PUBLIC');
 await admin.query('GRANT CONNECT ON DATABASE gradeup_synthetic_app TO synthetic_app,synthetic_operator');
 await admin.query('GRANT CONNECT ON DATABASE gradeup_synthetic_auth TO synthetic_auth,synthetic_operator');
 const version=await admin.query('SELECT version()');console.log(JSON.stringify({nativePostgresReady:true,port:config.port,loopbackOnly:true,version:version.rows[0].version,syntheticOnly:true}));
 }finally{await admin.end();}
})().catch(error=>{console.error('Synthetic PostgreSQL setup failed: '+error.message.split('\n')[0]);process.exitCode=1;});

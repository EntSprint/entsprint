'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),config=JSON.parse(fs.readFileSync(path.join(root,'.private/native-postgres/config.json')));
const url=new URL('postgresql://127.0.0.1:'+config.port+'/gradeup_synthetic_app');url.username='synthetic_app';url.password=config.appPassword;
const restored=process.argv.includes('--restored');
const env={...process.env,GRADEUP_KZ_TEST_DATABASE_URL:url.href,GRADEUP_KZ_TEST_RESTORED:restored?'1':'0'};
const tests=restored ? ['tests/keycloak-frontend.test.cjs']
 : process.argv.includes('--mfa') ? ['tests/keycloak-mfa.test.cjs']
 : ['tests/kz.test.cjs','tests/keycloak-live.test.cjs','tests/keycloak-frontend.test.cjs','tests/native-isolation.test.cjs','tests/keycloak-mfa.test.cjs'];
const result=cp.spawnSync(process.execPath,['--test','--test-concurrency=1',...tests],{cwd:root,env,stdio:'inherit'});
process.exitCode=result.status??1;

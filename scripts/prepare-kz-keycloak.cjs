'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomBytes}=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.private/kz-local');
fs.mkdirSync(out,{recursive:true});
const secret=()=>randomBytes(32).toString('base64url');
const configPath=path.join(out,'identity.json');
if(fs.existsSync(configPath))throw Error('Refusing to overwrite local identities');
const config={issuer:'http://127.0.0.1:8180/realms/gradeup-local',clientSecret:secret(),adminClientId:'gradeup-admin-ops',adminClientSecret:secret(),adminUsername:'local-operator',adminPassword:secret(),studentUsername:'synthetic-student',studentPassword:secret()};
const attributes=[{name:'username',validations:{length:{min:3,max:64}},permissions:{view:['admin','user'],edit:['admin','user']},required:{roles:['admin','user']}},{name:'email',validations:{email:{}},permissions:{view:['admin','user'],edit:['admin','user']}},{name:'firstName',permissions:{view:['admin','user'],edit:['admin','user']}},{name:'lastName',permissions:{view:['admin','user'],edit:['admin','user']}}];
const realm={realm:'gradeup-local',enabled:true,displayName:'GradeUp - синтетический локальный прототип',registrationAllowed:false,resetPasswordAllowed:true,editUsernameAllowed:true,loginWithEmailAllowed:false,duplicateEmailsAllowed:false,verifyEmail:false,
 bruteForceProtected:true,failureFactor:5,waitIncrementSeconds:60,maxFailureWaitSeconds:900,permanentLockout:false,
 accessTokenLifespan:120,ssoSessionIdleTimeout:1800,ssoSessionMaxLifespan:28800,passwordPolicy:'length(12) and maxLength(128) and notUsername',
 eventsEnabled:true,eventsExpiration:604800,adminEventsEnabled:true,adminEventsDetailsEnabled:false,
 components:{'org.keycloak.userprofile.UserProfileProvider':[{name:'declarative-user-profile',providerId:'declarative-user-profile',config:{'kc.user.profile.config':[JSON.stringify({attributes,groups:[]})]}}]},
 clients:[{clientId:'gradeup-api',enabled:true,publicClient:false,secret:config.clientSecret,directAccessGrantsEnabled:true,standardFlowEnabled:false,serviceAccountsEnabled:false,protocol:'openid-connect',
 defaultClientScopes:['basic','profile','email'],protocolMappers:[{name:'api-audience',protocol:'openid-connect',protocolMapper:'oidc-audience-mapper',config:{'included.client.audience':'gradeup-api','access.token.claim':'true','id.token.claim':'false'}}]},
 {clientId:'gradeup-web',enabled:true,publicClient:true,standardFlowEnabled:true,directAccessGrantsEnabled:false,redirectUris:['http://127.0.0.1:4173/*','http://127.0.0.1:4190/*','http://127.0.0.1:4280/*'],webOrigins:['http://127.0.0.1:4173','http://127.0.0.1:4190','http://127.0.0.1:4280'],attributes:{'pkce.code.challenge.method':'S256'},protocol:'openid-connect',
 defaultClientScopes:['basic','profile','email'],protocolMappers:[{name:'api-audience',protocol:'openid-connect',protocolMapper:'oidc-audience-mapper',config:{'included.client.audience':'gradeup-api','access.token.claim':'true','id.token.claim':'false'}}]},
 {clientId:config.adminClientId,enabled:true,publicClient:false,secret:config.adminClientSecret,standardFlowEnabled:false,directAccessGrantsEnabled:false,serviceAccountsEnabled:true,protocol:'openid-connect',fullScopeAllowed:false,defaultClientScopes:['kc-admin-api']}],
 clientScopeMappings:{'gradeup-admin-ops':[{client:'realm-management',roles:['view-users','manage-users']}]},
 users:[{username:config.studentUsername,enabled:true,emailVerified:false,credentials:[{type:'password',value:config.studentPassword,temporary:false}]}]};
fs.writeFileSync(configPath,JSON.stringify(config),{flag:'wx',mode:0o600});
const importDir=path.join(root,'.tools/keycloak/keycloak-26.8.2/data/import');fs.mkdirSync(importDir,{recursive:true});
fs.writeFileSync(path.join(importDir,'gradeup-local-realm.json'),JSON.stringify(realm),{flag:'wx',mode:0o600});
console.log('Synthetic local realm prepared. Credentials remain private.');

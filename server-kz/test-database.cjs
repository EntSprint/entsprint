'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomBytes}=require('node:crypto');
async function createTestDatabase(){
 const sql=fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'),url=process.env.GRADEUP_KZ_TEST_DATABASE_URL;
 if(url){
  const parsed=new URL(url);if(parsed.hostname!=='127.0.0.1'||!parsed.pathname.startsWith('/gradeup_synthetic_'))throw Error('Native tests require a synthetic loopback database');
  const {Pool}=require('pg'),control=new Pool({connectionString:url}),schema='synthetic_'+randomBytes(8).toString('hex');
  await control.query('CREATE SCHEMA '+schema);
  const pool=new Pool({connectionString:url,options:'-c search_path='+schema,max:12});await pool.query(sql);
  return{pool,pg:{async close(){await pool.end();await control.query('DROP SCHEMA '+schema+' CASCADE');await control.end();}},engine:'native-postgresql'};
 }
 const {PGlite}=require('@electric-sql/pglite'),pg=new PGlite();await pg.exec(sql);let tail=Promise.resolve();
 const pool={query:(...a)=>pg.query(...a),async connect(){const before=tail;let release;tail=new Promise(r=>{release=r;});await before;return{query:(...a)=>pg.query(...a),release};}};
 return{pool,pg,engine:'pglite'};
}
module.exports={createTestDatabase};

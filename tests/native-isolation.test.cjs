const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{Pool}=require('pg');
test('Native PostgreSQL application and identity roles cannot connect to the other database',async()=>{
 assert.ok(process.env.GRADEUP_KZ_TEST_DATABASE_URL,'Run through the synthetic native runner');
 const c=JSON.parse(fs.readFileSync(path.join(__dirname,'../.private/native-postgres/config.json')));
 for(const [user,password,database]of [['synthetic_app',c.appPassword,'gradeup_synthetic_auth'],['synthetic_auth',c.authPassword,'gradeup_synthetic_app']]){
  const pool=new Pool({host:'127.0.0.1',port:c.port,user,password,database});
  try{await assert.rejects(pool.query('SELECT current_database()'),e=>e.code==='42501');}finally{await pool.end();}
 }
});

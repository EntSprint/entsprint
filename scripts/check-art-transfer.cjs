const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const {inspect,snapshot,requirePrivate} = require("./gradeup-art.cjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(),"gradeup-test-"));
try {
    const src=path.join(dir,"src"), dest=path.join(dir,"copy");
    fs.mkdirSync(src);
    const image=fs.readFileSync(path.resolve(__dirname,"../assets/mascots-abu/idle.webp"));
    const add = name=>fs.writeFileSync(path.join(src,name),image);
    for(let i=1;i<=100;i++) add(i+".webp");
    for(let i=1;i<=64;i++) add("part-"+i+".webp");
    for(let i=0;i<=4;i++) for(let j=1;j<=(i?25:16);j++) add("coat-"+i+"-"+j+".webp");
    assert.throws(()=>inspect(src),/profiles.json/);
    fs.writeFileSync(path.join(src,"profiles.json"),JSON.stringify(Array.from({length:101},()=>({eyes:[1,2]}))));
    fs.writeFileSync(path.join(src,".env"),"dummy");
    const hashes=snapshot(src,dest);
    assert.equal(Object.keys(hashes).length,281);
    assert.deepEqual(inspect(dest),hashes);
    assert.ok(!fs.existsSync(path.join(dest,".env")));
    assert.throws(()=>snapshot(src,dest),/Перезапись/);
    assert.throws(()=>snapshot(src,path.join(dir,"other"),{}),/суммы/);
    fs.writeFileSync(path.join(src,"2.webp"),"bad");
    assert.throws(()=>inspect(src),/WebP/);
    const repo="test/gradeup-avatar-art";
    const record={full_name:repo,private:true,visibility:"private",html_url:"https://github.com/"+repo};
    requirePrivate(record,repo);
    for(const attributes of [{private:false},{visibility:"public"},{fork:true},{archived:true},{full_name:"test/entsprint"}])
        assert.throws(()=>requirePrivate({...record,...attributes},repo));
    console.log("Private art pack tests passed. No upload.");
} finally { fs.rmSync(dir,{recursive:true,force:true}); }

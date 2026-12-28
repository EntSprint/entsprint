// Node 20+. No network unless the operator explicitly selects upload or download.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {createHash} = require("node:crypto");
const {execFileSync} = require("node:child_process");
const portraits = Array.from({length:100},(_,i)=>(i+1)+".webp");
const coats = [16,25,25,25,25].flatMap((count,sheet)=>
    Array.from({length:count},(_,i)=>"coat-"+sheet+"-"+(i+1)+".webp"));
const name = "gradeup-avatar-art";
function checkedFile(folder, file) {
    const full = path.join(folder,file);
    const stat = fs.lstatSync(full);
    if (!stat.isFile() || stat.size > 50*1024*1024) throw Error("Проверь файл "+file);
    const data = fs.readFileSync(full);
    if (file.endsWith(".webp") && (data.toString("ascii",0,4)!=="RIFF" ||
        data.toString("ascii",8,12)!=="WEBP" || data.readUInt32LE(4)+8!==data.length ||
        !["VP8 ","VP8L","VP8X"].includes(data.toString("ascii",12,16)))) {
        throw Error("Повреждён или не является WebP - "+file);
    }
    return data;
}
function inspect(folder) {
    if (!fs.existsSync(folder) || !fs.lstatSync(folder).isDirectory()) {
        throw Error("Папка не найдена. Укажи путь к распакованной папке wild-hd-art.");
    }
    const found = new Set(fs.readdirSync(folder));
    const first = found.has("part-0.webp") ? 0 : 1;
    const parts = Array.from({length:64},(_,i)=>"part-"+(i+first)+".webp");
    const files = ["profiles.json",...portraits,...parts,...coats];
    const missing = files.filter(f=>!found.has(f));
    if (missing.length) throw Error("Отсутствуют файлы ("+missing.length+")\n"+missing.join("\n"));
    const profiles = JSON.parse(checkedFile(folder,"profiles.json").toString("utf8").replace(/^\uFEFF/,""));
    for(let i=1;i<=100;i++) {
        if(!profiles?.[i]?.eyes) throw Error("Нет разметки глаз в profiles.json для героя "+i);
    }
    const hashes = {};
    for(const file of files) hashes[file]=createHash("sha256").update(checkedFile(folder,file)).digest("hex");
    return hashes;
}
function snapshot(source,dest,expected) {
    if(fs.existsSync(dest)) throw Error("Папка уже существует. Перезапись отключена.");
    const actual = inspect(source);
    const files = Object.keys(actual);
    if(expected && files.some(f=>actual[f]!==expected[f])) throw Error("Контрольные суммы не совпали");
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    const temp=fs.mkdtempSync(path.join(path.dirname(dest),".art-"));
    try {
        for(const file of files) fs.writeFileSync(path.join(temp,file),checkedFile(source,file),{flag:"wx"});
        const copy=inspect(temp);
        if(files.some(f=>actual[f]!==copy[f])) throw Error("Файлы изменились во время копирования");
        fs.renameSync(temp,dest);
    } finally {fs.rmSync(temp,{recursive:true,force:true});}
    return actual;
}
function run(program,args,cwd) {
    return execFileSync(program,args,{cwd,encoding:"utf8",stdio:["ignore","pipe","inherit"]}).trim();
}
function requirePrivate(info,repo) {
    if(info.full_name!==repo || info.private!==true || info.visibility!=="private" || info.fork ||
        info.archived || info.html_url!=="https://github.com/"+repo) throw Error("Нужен отдельный закрытый репозиторий владельца.");
}
function main() {
    const [action="check",location] = process.argv.slice(2);
    if (action==="download" && !location && !fs.existsSync("scripts/factory-illustrated.cjs")) {
        throw Error("Запусти download из корня ветки codex/avatar-factory-v2 или укажи новую папку.");
    }
    const folder=path.resolve(location || ".private/wild-hd-art");
    if(!["upload","download","check"].includes(action)) throw Error("Команды: check, upload, download");
    if(action!=="download") {
        const hashes=inspect(folder);
        console.log(Object.keys(hashes).length+" файлов. 100 портретов, 64 детали, 116 костюмов и profiles.json.");
        if(action==="check") return;
    } else if(fs.existsSync(folder)) throw Error("Папка назначения уже существует. Выбери новую папку.");
    const account=run("gh",["api","--hostname","github.com","user","--jq",".login"]);
    if(!/^[a-zA-Z0-9-]+$/.test(account)) throw Error("Проверь вход в GitHub CLI.");
    const repo=account+"/"+name;
    const verify=()=>requirePrivate(JSON.parse(run("gh",["api","--hostname","github.com","repos/"+repo])),repo);
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),"gradeup-private-"));
    const git=(...args)=>run("git",["-c","credential.helper=","-c","credential.https://github.com.helper=!gh auth git-credential",...args],dir);
    const url="https://github.com/"+repo+".git";
    const art=path.join(dir,"wild-hd-art");
    const manifest=path.join(dir,"sha256.json");
    try {
        if(action==="upload") {
            const hashes=snapshot(folder,art);
            fs.writeFileSync(manifest,JSON.stringify(hashes,null,2));
            git("init","-b","main");
            git("add","--","wild-hd-art","sha256.json");
            git("-c","user.name=GradeUp Studio","-c","user.email=studio@users.noreply.github.com","commit","-m","Import private art");
            // Create a new private repo only. Never reuse an existing remote or force-push.
            const created=run("gh",["api","--hostname","github.com","--method","POST","user/repos",
                "-f","name="+name,"-F","private=true"],dir);
            requirePrivate(JSON.parse(created),repo);
            verify();
            git("push",url,"HEAD:refs/heads/main");
            if(git("ls-remote",url,"refs/heads/main").split(/\s/)[0]!==git("rev-parse","HEAD")) throw Error("Проверь публикацию в GitHub.");
            console.log("Загружено в закрытый репозиторий "+repo);
        } else {
            verify();
            git("clone","--depth=1","--branch","main",url,".");
            const expected=JSON.parse(checkedFile(dir,"sha256.json"));
            snapshot(art,folder,expected);
            console.log("Проверенная копия сохранена в "+folder);
        }
    } finally {fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module) {
    try { main(); } catch(error) {console.error(error.message);process.exitCode=1;}
}
module.exports={inspect,snapshot,requirePrivate};

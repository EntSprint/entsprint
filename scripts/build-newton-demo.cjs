// Build a standalone presentation. Read only the public client and approved public assets.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname,"..");
const output = process.argv[2];
if (!output || !output.endsWith(".html") || path.resolve(output).startsWith(root+path.sep)) {
    throw Error("Pass an output .html file outside the repository");
}
const read = name => fs.readFileSync(path.join(root,name),"utf8");
function data(file) {
    const type = file.endsWith(".mp3") ? "audio/mpeg" : "image/"+path.extname(file).slice(1);
    return "data:"+type+";base64,"+fs.readFileSync(path.join(root,file)).toString("base64");
}
const demo = `
    function memoryStorage() {
        const items = new Map();
        return { getItem:key=>items.get(key) ?? null, setItem:(key,value)=>items.set(key,String(value)), removeItem:key=>items.delete(key) };
    }
    const localStorage = memoryStorage(), sessionStorage = memoryStorage();
    const profileDemo = {fullName:"Ученик Демо",branch:"Учебный филиал"};
    localStorage.setItem("ent_profile_v2", JSON.stringify(profileDemo));
    localStorage.setItem("ent_session_v2",JSON.stringify(profileDemo.fullName));
    localStorage.setItem("ent_accounts_v2",JSON.stringify([{...profileDemo,showProfile:true,learned:[],streaks:{},examResults:[]}]));
    window.ENTSPRINT_CONFIG={cloudEnabled:false};
    const demoBanks = {
        "./questions.json": ${read("questions.json")},
        "./questions-history-nct.json": ${read("questions-history-nct.json")}
    };
    const fetch = async name => {
        const bank = demoBanks[String(name).split("?")[0]];
        if (!bank) throw Error("No network in demo");
        return {ok:true,json:async()=>bank};
    };
    const abuFrames = ${JSON.stringify(Object.fromEntries(["idle","correct","finish","encourage"].map(s=>[s,data("assets/mascots-abu/"+s+".webp")])))};
`;
const script = value => "<script>"+value.replace(/<\/script/gi,"<\\/script")+"</script>";
let html = read("index.html")
    .replace(/<link [^>]+>/g,"")
    .replace(/<script defer src="https:[^"]+"><\/script>/g,"")
    .replace('<script src="./config.js"></script>',"")
    .replace('<meta charset="UTF-8">',()=>`<meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data:; connect-src 'none'; form-action 'none'">
        ${script(demo)}`)
    .replace("<title>GradeUp - подготовка к ЕНТ</title>","<title>GradeUp · Демо для Newton</title>")
    .replace("</head>",()=>`<style>${read("assets/campus.css")}
        #logoutAccountBtnMenu,#offlineSave,#offlineStatus,.policy-links,.creator-telegram-btn-new,.feedback-section,#reviewDiagram a {display:none!important}
        #demoNote {font-size:12px;color:var(--accent);font-weight:700;margin:0 0 12px}
    </style></head>`)
    .replace('<h2 id="studyTitle">','<p id="demoNote">Демо для Newton · Тестовый профиль<br>При перезагрузке прогресс сбросится.</p><h2 id="studyTitle">')
    .replace("сменить тему и скачать материалы", "сменить тему оформления")
    .replace('<div class="campus-settings">','<div class="campus-settings"><strong>Демо · Данные хранятся до перезагрузки</strong>')
    .replace('`./assets/mascots-abu/${pose}.webp`','abuFrames[pose]')
    .replace(/\.\/(assets\/[\w/-]+\.(?:webp|png)|[\w-]+\.mp3)/g,(_,file)=>data(file))
    .replace(/<script src="\.\/(assets\/[\w/-]+\.js)(?:\?v=\d+)?"><\/script>/g,(_,file)=>{
        let source=read(file);
        if(file.includes("/actors/")) source=source
            .replace('new URL(".",document.currentScript.src)','new URL(".",location.href)')
            .replace(/file:"([\w-]+\.webp)"/g,(_,image)=>'file:"'+data("assets/actors/"+image)+'"');
        if(file==="assets/campus.js") source=source.replace("        offline();","");
        return script(source);
    });
if (html.includes('firestore.googleapis.com/v1/projects/entsprint-') || html.includes('apiKey: "AIza')) throw Error("Unexpected production configuration");
fs.writeFileSync(output,html);

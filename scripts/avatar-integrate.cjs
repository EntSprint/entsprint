const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {assemble,catalog}=require('./avatar-package.cjs');
const css=`
        /* GradeUp actors */
        .actor-canvas { position:absolute; inset:0; width:100%; height:100%; pointer-events:none }
        .mascot-stage:not(.mascot-room) > .actor-canvas { border-radius:50% }
        [data-animated] > :is(.mascot-layers,img), [data-animated] .mascot-figure > :is(.mascot-rig,.mascot-abu-poses) { visibility:hidden!important }
        .mascot-room[data-animated] .mascot-figure { animation:none!important }
        .mascot-room:has(.mascot-reaction-line) .mascot-figure { height:72%; bottom:2% }
        .mascot-room .mascot-reaction .mascot-reaction-line { top:2%; right:50%; translate:50% 0; width:max-content; max-width:94%; font-size:clamp(10px,3vw,13px); line-height:1.1 }
        .mascot-room.mascot-question-stage { container-type:inline-size }
        @container (max-width:120px) {
            .mascot-question-stage .mascot-reaction-line { display:none }
            .mascot-question-stage:has(.mascot-reaction-line) .mascot-figure { height:86%; bottom:5% }
        }
        /* End actors */
`;
async function integrate(site,root,edits={}){
    const index=path.join(site,'index.html');
    let html=fs.readFileSync(index,'utf8');
    const names=html.match(/const AVATAR_CATALOG = \{([\s\S]*?)\n        \};/)[1];
    for(const [group,items] of Object.entries(catalog)){
        const block=names.split('            '+group+': {')[1].split('\n            }')[0];
        const list=Object.fromEntries([...block.matchAll(/^ {16}(\w+): \{ name: "([^"]+)", price: (\d+)/gm)].map(([,id,name,n])=>[id,{name,price:+n}]));
        assert.deepEqual(list,items);
    }
    const pack=await assemble(root,edits);
    const dir=path.join(site,'assets','actors');
    assert(!fs.lstatSync(path.dirname(dir)).isSymbolicLink());
    fs.mkdirSync(dir,{recursive:true});
    assert(!fs.lstatSync(dir).isSymbolicLink());
    for(const [file,bytes] of Object.entries(pack.files)){
        assert(/^(actors-[a-f0-9]{12}\.js|(monkey|fox|wolf|leopard|owl)-[a-f0-9]{12}\.webp)$/.test(file));
        if(file.endsWith('.js'))assert(!/\.private|sqlite|BEGIN PRIVATE|api[_-]?token|github_pat_|ghp_|\/factory\/|CLOUDFLARE/i.test(bytes.toString()));
        const dest=path.join(dir,file);
        if(fs.existsSync(dest))assert(fs.lstatSync(dest).isFile()&&bytes.equals(fs.readFileSync(dest)));
        else fs.writeFileSync(dest,bytes,{flag:'wx'});
    }
    const tag='<script src="./assets/actors/'+pack.script+'"></script>';
    if(html.includes('/* GradeUp actors */')){
        html=html.replace(/<script src="\.\/assets\/actors\/actors-[a-f0-9]+\.js"><\/script>/,tag)
            .replace(/\n        \/\* GradeUp actors \*\/[\s\S]*?\/\* End actors \*\/\n/,css);
    }else{
        for(const [anchor,extra] of [
            ['    </style>',css+'    </style>'],
            ['    <script src="./config.js">','    '+tag+'\n    <script src="./config.js">'],
            ['const stage = figure.closest(".mascot-stage");','const stage = figure.closest(".mascot-stage");\n            window.GradeUpActors?.mount(stage, normalizeAvatar(config), true);'],
            ['figure.dataset.rig = key;','figure.dataset.rig = key;\n            window.GradeUpActors?.mount(stage, normalizeAvatar(config));']
        ]){
            assert.equal(html.split(anchor).length,2,anchor);
            html=html.replace(anchor,extra);
        }
    }
    assert(html.includes(tag)&&html.match(/GradeUpActors\?\.mount/g)?.length===2);
    fs.writeFileSync(index,html);
    return pack;
}
module.exports={integrate};

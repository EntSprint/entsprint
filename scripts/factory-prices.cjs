'use strict';
const {prices:live}=require('../functions/catalog.cjs');

// Local demo only. 75 GC is one day of all three daily quests.
const prices={
    ...live,
    wolf:175,leopard:250,owl:325,
    sweatshirt_black:115,jacket_sport:185,mantle_gold:340,
    shorts_charcoal:50,cargo_olive:110,canvas_blue:60,boots_umber:120,
    glasses:75,cap:100,headphones:155,sunglasses:195,crown:400
};

function garment(cost,{motif,design,accent,relaxed}){
    const extras=(motif==='diamond'?40:motif==='stripe'?25:0)+(design==='steppe'?40:0)
        +(accent==='gold'?40:accent?20:0)+(relaxed?15:0);
    return Math.min(300,5*Math.round(cost/4)+extras);
}

function character(actor){
    if(actor.wild)return [0,75,150,250,400][actor.wild.tier];
    if(Object.hasOwn(prices,actor.species)) return prices[actor.species];
    const parts=new Set(actor.layers.map(l=>l.id));
    if(!['head','torso','hand-left','hand-right','foot-left','foot-right'].every(id=>parts.has(id))) return null;
    return 200+(actor.style==='hd'?50:0)+(parts.has('face-blink')?25:0)
        +(parts.has('face-smile')?25:0)+(parts.has('tail')?25:0)
        +(parts.has('ear-left')&&parts.has('ear-right')?25:0)+(parts.has('muzzle')?25:0);
}
module.exports={prices,garment,character};

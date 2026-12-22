'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const {plan,buildItems} = require('../scripts/factory-clothes.cjs');
const {buildActor} = require('../scripts/factory-art.cjs');
const {categories} = require('../functions/catalog.cjs');
const {prices} = require('../scripts/factory-prices.cjs');

sharp.cache(false);
sharp.concurrency(1);

test('factory plans preserve existing IDs and enforce stable draft prices', () => {
  const basic=plan('Синее худи, синие джинсы, белые кроссовки');
  assert.deepEqual(basic.map(i=>i.id),['hoodie_blue','jeans_blue','sneakers_white']);
  assert.deepEqual(plan('Заверши Абу'),basic);
  const all=new Map();
  for(const prompt of ['Школьная форма','Зимняя коллекция','Спортивный костюм','Казахская коллекция',
    'Синее худи свободнее','Худи в полоску','Пять вариантов кроссовок','Очки и рюкзак','Белая футболка','']) {
    const items=plan(prompt);
    assert.equal(new Set(items.map(i=>i.id)).size,items.length);
    for(const item of items) {
      assert.match(item.id,/^[a-z0-9_]+$/);
      assert.ok(item.name && item.description);
      assert.ok(Object.hasOwn(categories,item.category));
      if (item.catalog==='existing') assert.equal(item.price,prices[item.id]);
      else {
        assert.ok(!Object.hasOwn(prices,item.id));
        assert.ok(item.price>=40 && item.price<=300);
      }
      if(all.has(item.id)) assert.equal(all.get(item.id),item.price);
      all.set(item.id,item.price);
    }
  }
  assert.equal(plan('Пять вариантов кроссовок').length,5);
  assert.equal(plan('Сделай худи свободнее')[0].relaxed,true);
  assert.equal(plan('Красная куртка в полоску')[0].color,'#cb3147');
  const abuJacket=plan('Создай Абу чёрную спортивную куртку с золотыми элементами')[0];
  assert.equal(abuJacket.type,'jacket');
  assert.equal(abuJacket.theme,'sport');
  assert.equal(abuJacket.color,'#17191d');
  assert.equal(abuJacket.accentColor,'#e69421');
  assert.equal(abuJacket.catalog,'draft');
  assert.equal(abuJacket.price,215);
  assert.match(abuJacket.id,/black.*accente69421/);
  const trailingColor=plan('Спортивную куртку чёрного цвета с золотыми деталями')[0];
  assert.equal(trailingColor.color,'#17191d');
  assert.equal(trailingColor.accentColor,'#e69421');
  assert.equal(plan('Добавь очки и рюкзак').length,2);
  assert.equal(plan('Школьная форма').find(i=>i.category==='shoes').id,'sneakers_white');
  assert.equal(plan('Школьная форма').find(i=>i.category==='accessory').id,'glasses');
});

test('incompatible reference is flagged instead of generating disconnected garments', async () => {
  const actor={layers:[{id:'torso'}],warnings:[]};
  assert.deepEqual(await buildItems({actor,prompt:'Создай худи'}),[]);
  assert.match(actor.warnings[0],/не хватает/);
});

test('black sports jacket retains golden details in the generated fitting layers',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'gradeup-black-gold-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const actor=await buildActor({id:'abu',dir});
  const [item]=await buildItems({actor,dir,prompt:'Создай Абу чёрную спортивную куртку с золотыми элементами'});
  assert.equal(item.color,'#17191d');
  assert.equal(item.accentColor,'#e69421');
  const torso=item.layers.find(layer=>layer.parent==='torso');
  const pixels=await sharp(path.join(dir,torso.src)).ensureAlpha().raw().toBuffer();
  let gold=0;
  for(let i=0;i<pixels.length;i+=4) if(pixels[i]>200&&pixels[i+1]>90&&pixels[i+1]<190&&pixels[i+2]<70&&pixels[i+3]>128) gold++;
  assert.ok(gold>10,'generated torso should visibly contain golden trim');
});

for(const id of ['abu','buklya','diego','nick','akela']) {
  test('factory renders from available GradeUp sources for '+id, async t => {
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'gradeup-clothes-'));
    t.after(()=>fs.rm(dir,{recursive:true,force:true}));
    const actor=await buildActor({id,dir});
    const prompt=id==='abu'?'Синее худи, синие джинсы, белые кроссовки':
      id==='akela'?'Школьная форма':id==='nick'?'Спортивный костюм и рюкзак':'Зимняя коллекция';
    const items=await buildItems({actor,prompt,dir});
    assert.equal(items.length,plan(prompt).length);
    if(id==='buklya') assert.ok(items[0].layers.some(l=>l.parent==='wing-left'));
    for(const item of items) {
      assert.deepEqual(item.compatible,[id]);
      for(const layer of item.layers) {
        assert.ok(actor.layers.some(l=>l.id===layer.parent));
        const m=await sharp(path.join(dir,layer.src)).metadata();
        assert.deepEqual([m.width,m.height,m.hasAlpha],[layer.w,layer.h,true]);
        assert.ok(layer.x>=0 && layer.x+layer.w<=actor.width && layer.y>=0 && layer.y+layer.h<=actor.height);
      }
      const thumb=sharp(path.join(dir,item.thumb));
      const meta=await thumb.metadata();
      assert.deepEqual([meta.width,meta.height,meta.hasAlpha],[224,224,true]);
      const alpha=await thumb.extractChannel('alpha').raw().toBuffer();
      assert.ok(alpha.includes(0) && alpha.some(a=>a>128));
    }
  });
}

test('summer, accessories and ten colours have stable catalogue identities',()=>{
  const summer=plan('Создай летнюю одежду');
  assert.deepEqual(summer.map(i=>i.type),['shirt','shorts','sneakers','cap']);
  for (const id of ['shorts_charcoal','cap','sneakers_white']) {
    assert.equal(summer.find(i=>i.id===id).price,prices[id]);
  }
  assert.deepEqual(plan('Коллекция аксессуаров').map(i=>i.type),['cap','glasses','backpack','pendant']);
  const variants=plan('Десять цветовых вариантов худи');
  assert.deepEqual(variants,plan('10 расцветок худи'));
  assert.equal(new Set(variants.map(i=>i.id)).size,10);
  assert.equal(new Set(variants.map(i=>i.color)).size,10);
});

test('reference colours are measured from pixels and produce distinct draft IDs',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'gradeup-colour-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const actor=await buildActor({id:'abu',dir});
  const reference=await sharp({create:{width:40,height:40,channels:4,background:'#af3c26'}})
    .extend({left:80,right:80,top:80,bottom:80,background:'#fff'}).png().toBuffer();
  const prompt='Кепка, рубашка, шорты, шапка, юбка, кулон, цвета по референсу';
  const items=await buildItems({actor,dir,reference,prompt});
  assert.equal(items.length,6);
  for (const item of items) {
    assert.equal(item.color,'#af3c26');
    assert.equal(item.colorSource,'reference');
    assert.equal(item.catalog,'draft');
    assert.match(item.id,/_rgbaf3c26_/);
    assert.ok(item.layers.every(l=>l.x>=0 && l.x+l.w<=actor.width && l.y>=0 && l.y+l.h<=actor.height));
    const alpha=await sharp(path.join(dir,item.thumb)).extractChannel('alpha').raw().toBuffer();
    assert.ok(alpha.includes(0) && alpha.some(c=>c>127));
  }
});

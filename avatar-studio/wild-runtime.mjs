import * as wild from './runtime.mjs';


const base=window.GradeUpActors;
const active=new WeakMap();
window.GradeUpActors={
    ...base,
    actors:{...base.actors,...wild.actors},
    fit:(id,config)=>(wild.actors[id]?wild:base).fit(id,config),
    pose:(actor,...args)=>(wild.actors[actor.species]?wild.pose:base.pose)(actor,...args),
    paint:(canvas,model,...args)=>(wild.actors[model.actor.species]?wild:base).paint(canvas,model,...args),
    mount(stage,config,portrait){
        const api=wild.actors[config.animal]?wild:base;
        const previous=active.get(stage);
        if(previous && previous!==api) previous.mount(stage,null);
        active.set(stage,api);
        return api.mount(stage,config,portrait);
    }
};

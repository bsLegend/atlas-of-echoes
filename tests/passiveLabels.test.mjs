import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './brandTotemFixture.mjs';

const { passiveLabels }=await load('ui/passiveLabels');
const { PASSIVE_NODES }=await load('data/passiveTree');

test('mastery labels stay visible and avoid neighbouring names and nodes across zoom levels',()=>{
  const mastery=PASSIVE_NODES.filter(Boolean).find(n=>n.type==='mastery');
  for(const zoom of [.44,.7,1,1.4,1.8]){
    const boxes=[];
    const transformPoint=({x,y})=>({x:550+(x-mastery.x)*zoom,y:340+(y-mastery.y)*zoom});
    const c={
      canvas:{width:1100,height:680},getTransform:()=>({transformPoint}),
      save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},resetTransform(){},strokeText(){},
      measureText(name){return {width:name.length*7};},
      fillText(name,x,y){boxes.push({name,x,y,w:this.measureText(name).width,h:15});}
    };
    const plan=passiveLabels(c,zoom);
    const nodes=[];
    for(const n of PASSIVE_NODES.filter(Boolean)){
      const r=n.type==='minor'?9.5:n.type==='mastery'?18:n.type==='notable'?15.5:24;
      plan.node(n.x,n.y,r);
      nodes.push({...transformPoint(n),w:r*zoom*2,h:r*zoom*2});
      if(n.type!=='minor') plan.name(n,r,'#ffffff',false,n===mastery);
    }
    plan.draw();
    assert.ok(boxes.length>1, 'missing labels at '+zoom);
    assert.equal(boxes[0].name,mastery.name);
    for(const [i,b] of boxes.entries()){
      for(const other of [...boxes.slice(0,i),...nodes]){
        assert.ok(Math.abs(b.x-other.x)*2>=b.w+other.w || Math.abs(b.y-other.y)*2>=b.h+other.h,
          b.name+' overlaps at '+zoom);
      }
    }
  }
});

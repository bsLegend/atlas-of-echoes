import { hardware, bronze, gold, iron } from './leagueHardware';
import { lens, wisps } from './leagueEffects';
import { tau, type Point } from './leagueGeometry';

export function buildMirage() {
  const { box, finish } = hardware();
  const copper = 0x965944, pearl = 0xffe6d4;
  box(iron,[0,3,0],[56,6,36],2);
  box(bronze,[0,7,0],[45,3,30],1);
  const frame = finish();
  const arch = hardware();
  arch.ring(iron,[0,0,0],30,42,6);
  arch.ring(copper,[0,0,3],30,42,5);
  arch.ring(gold,[0,0,7],26,37,1);
  arch.ring(pearl,[0,0,7],25,36,.48,true);
  arch.ring(bronze,[0,0,5],35,49,1.3);
  for (let i=0;i<32;i++) {
    const a = i*tau/32;
    const p = (r:number, d=0):Point => [r*Math.sin(a+d),r*1.4*Math.cos(a+d),8];
    arch.strand(gold,[p(30,-.10),p(34),p(30,.10),p(26),p(30,-.10)],.65);
    arch.stud(i%4 ? bronze : pearl, p(30), i%4 ? 1.15 : 2, i%4===0);
  }
  for (const s of [-1,1]) {
    arch.box(copper,[s*31,0,3],[10,25,11],2);
    for(const y of [-12,12]) arch.box(gold,[s*31,y,3],[12,3,13],.7);
    arch.shard(pearl,[s*31,0,10],[2,6,2],0,true);
    arch.strand(bronze,[[s*24,34,4],[s*14,45,4],[s*6,49,4],[0,59,4]],[1,3,3,0]);
  }
  arch.shard(gold,[0,47,7],[6,11,4]);
  arch.shard(pearl,[0,47,10],[3,6,2],0,true);
  const mirror = arch.finish(.57);
  mirror.rotation.x = -.35;
  mirror.position.y = 56;
  mirror.add(lens([0,0,3],[26,37,6],'mirage'),wisps(pearl,[[0,-34,10]],40,72,30));
  frame.add(mirror);
  return frame;
}

export function buildDjinn() {
  const { oval, strand, loft, shard, finish } = hardware();
  const azure = 0x2796ae, silk = 0x363175, light = 0xaaffff;
  loft(azure,[[0,0,0,1,1],[10,-9,0,5,4],[22,6,0,9,7],[35,0,0,10,8],[54,0,0,22,12],[61,0,0,17,9],[65,0,0,5,5]],.06);
  oval(gold,[0,37,0],[14,4,10]);
  oval(azure,[0,74,0],[10,13,10]);
  oval(silk,[0,83,0],[13,7,12]);
  oval(gold,[0,80,0],[13,2,13]);
  shard(light,[0,83,13],[3,6,2],0,true);
  strand(silk,[[0,70,6],[0,65,11],[3,54,14]],[7,6,0]);
  for (const s of [-1,1]) {
    oval(light,[s*4,75,9],[2.5,1,1],true);
    oval(gold,[s*11,71,0],[2,4,2]);
    strand(gold,[[s*10,64,5],[s*7,59,10],[0,55,13]],1.6);
    strand(azure,[[s*15,55,0],[s*27,45,2],[s*34,54,10]],[10,7,5]);
    oval(gold,[s*33,53,9],[7,4,7]);
    oval(azure,[s*36,59,11],[6,6,6]);
    oval(light,[s*37,70,11],[4,5,4],true);
  }
  const djinn = finish(.18);
  djinn.add(wisps(light,[[0,1,0]],28,42));
  return djinn;
}

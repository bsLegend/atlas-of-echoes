// Inquisitor, Hierophant and Guardian.
import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise} from '../sdf.mjs';
import {LR,GOLD,LEATHER} from '../shared.mjs';
import {cape,plateLegs,face,torsoOf} from '../armor.mjs';
import {lames,plateArms,start,seams,gemAt,glow,cloth,GRIP,STAFF,casterBones,poly,curve,slab,rim,arc,strokes,etch,spike,beard,eyes,coat,tabard,hood,cowl,belt,haft,flame,mace,halo,shield,robe,slim,sleeves,staff,folds} from '../gear.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min}=Math;
const [GX,GY]=GRIP;
const AU={...GOLD,c:0xd0a04a};

// Divine Judge: crimson habit under steel and gold, white tabard, sun halo, flaming mace and reliquary lantern.
export function asc_inquisitor(){
  const {B,P,add}=start({sh:9.4}),RED=cloth(0x8e1f26,0x44090f,24,.045),IVY={c:0xe6dcc6,rough:.85,wear:.15,vary:.25,c2:0xa8967c,pick:(x,y,z,n)=>(n-.55)*3},ST={c:0x8b8f9c,rough:.34,metal:.88,wear:.75,vary:.45},SKIN={c:0xc7957a,rough:.55,wear:.08,vary:.2},FI=glow(0xe8480c,0xffcf5a,null,.42),t=torsoOf(1.03,1.05);
  add(t,RED,['hips','spine','chest'],.34);
  coat(add,RED,{top:31,len:27,r:6.4,flare:6.6,fold:.8,n:7,slit:1.7,trim:AU});
  // White tabard over the chest with a golden cross, falling to the shins
  add(I(.3,shell(t,.7,.5),box([0,38,5],[4.6,8.4,6],.6)),IVY,['spine','chest'],.25);add(etch(t,rim(poly([[-4.7,29],[4.7,29],[4.7,46.6],[-4.7,46.6]]),.55),'front',1.15,.3),AU,['spine','chest'],.18);
  add(etch(t,strokes([[[0,33.6],[0,42.4]],[[-2.6,39.4],[2.6,39.4]],[[-.9,42.4],[.9,42.4]],[[-.9,33.4],[.9,33.4]],[[-2.8,38.6],[-2.8,40.2]],[[2.8,38.6],[2.8,40.2]]],.42),'front',1.2,.4),AU,['spine','chest'],.17);
  tabard(add,IVY,{w:3.5,top:29,len:24,z:6.2,lean:4.6,tip:3,trim:AU});add(slab('z',poly([[0,22.6],[.9,19],[0,12.4],[-.9,19]]),8.7,{t:.4,k:.6}),AU,'hips',.17);
  belt(add,t,{...LEATHER,c:0x54331f},AU,{off:1.5,w:1.7,pouches:[[1.3,1.1],[-1.4,1]]});
  plateLegs(add,{cloth:{c:0x3a2524,rough:.9},plate:ST,boot:ST,trim:AU,w:1});plateArms(add,{sleeve:RED,plate:ST,trim:AU,glove:{c:0x5a5c66,rough:.45,metal:.7,wear:.6},w:1.03});
  lames(add,{plate:ST,trim:AU,n:3,r:[5.5,4.7,6.2],at:[10.7,45.3,0]});
  for(const [s] of LR){const c=[s*5.6,45,5.2];add(rot(U(.1,cyl(c,1.9,.5,.2),cyl(c,1.1,.85,.25)),'x',PI/2-.2,c),AU,'chest',.17);}add(chain(.1,[-4.6,44.2,6,.3],[0,42.9,7.2,.3],[4.6,44.2,6,.3]),AU,'chest',.17);
  cape(add,RED,{w:7,flare:5.4,len:39,z:-5.4,slope:8,trim:AU});
  // Pale stoles with a sun at the nape
  for(const [s] of LR) add({f:(x,y,z)=>{const k=(44-y)/28,X=x-s*(3.4+k*4.6),zc=-7-k*7.4+.95*sin(x*.95+k*2)*(.3+k)-.012*x*x;return max(abs(z-zc)-.42,abs(X)-1.35-k*.5,y-44,16+abs(X)*.7-y)*.7;},lo:[s>0?1:-12,14,-18],hi:[s>0?12:-1,45,-5]},IVY,['cape1','cape2'],.25);
  const n=[0,43.4,-8];add(U(.2,rot(cyl(n,2.3,.6,.2),'x',PI/2,n),...Array.from({length:8},(_,i)=>{const a=i*PI/4;return cap([1.6*sin(a),n[1]+1.6*cos(a),n[2]],[3.6*sin(a),n[1]+3.6*cos(a),n[2]],.55,.06);})),AU,'chest',.18);
  cowl(add,RED,{r:6,n:2,y:46.6});face(add,SKIN,{y:51,hair:0xbdb6aa});eyes(add,{c:0x3a2c24,rough:.2,wear:0,vary:0},{y:51.1,z:4.05,x:1.3,r:[.36,.26,.36],tilt:0});
  beard(add,{c:0xcfc8bb,rough:.75,wear:.3,vary:.35},{len:4.2,w:2.5,y:48.2,z:3.8});hood(add,RED,AU,{peak:3.6,dark:false,y:50.6,open:[3.4,4.6,5.8]});
  halo(add,{...AU,c:0xffc24a,emit:.42,metal:.3},{c:[0,55.4,-4.4],r:6.8,long:11.4,short:9,w:.5});
  // Mace: a burning gilded head
  const x=-GX;haft(add,x,-7,14,{c:0x5c2a22,rough:.7,wear:.4},'handR',{r:.72,band:AU,bands:[-7.4,-2.2,6.4,12.6],wrap:[-1.6,5.8]});mace(add,x,18,3.6,AU,'handR',{n:6,len:9});
  flame(add,[x,GY+1.2,21.4],2.3,'handR',{up:[0,.8,1],n:7,m:FI});
  B.push({n:'hang',p:'handL',at:[GX,GY,3.4],tip:[GX,12,3.4],main:0});
  // Reliquary lantern under the left fist
  const l=[GX,17.6,3.4],V=(d)=>[l[0]+d[0],l[1]+d[1],l[2]+d[2]];
  add(U(0,rot(ring(V([0,8.4,0]),1.5,1.5,.28,.3),'x',PI/2,V([0,8.4,0])),cap(V([0,7,0]),V([0,5.4,0]),.4)),AU,'hang',.17);
  add(U(.2,{f:(X,Y,Z)=>{const h=Y-l[1]-3.4,r=max(abs(X-l[0]),abs(Z-l[2]));return max(r-2.9+h*1.05,-h,h-2.6)*.65;},lo:V([-3.2,3,-3.2]),hi:V([3.2,6.4,3.2])},box(V([0,3.2,0]),[3,.4,3],.2),box(V([0,-4,0]),[3,.6,3],.2),spike(V([0,-4.4,0]),[0,-1,0],1.6,.9)),AU,'hang',.18);
  for(const a of [-1,1]) for(const b of [-1,1]) add(box(V([a*2.4,-.4,b*2.4]),[.34,3.6,.34],.1),AU,'hang',.17);
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) add(U(0,box(V([a*2.4,-.4,b*2.4]),[b?.18:.2,3.4,a?.18:.2],.05),box(V([a*2.4,.6,b*2.4]),[b?1.6:.2,.18,a?1.6:.2],.05)),AU,'hang',.16);
  add(box(V([0,-.4,0]),[2,3.2,2],.5),glow(0xffb84a,0xfff0b4,(X,Y)=>1-abs(Y-l[1])*.3,.55),'hang',.26);
  return {bones:B,pieces:P};
}

// Arcane Arch-Conduit: mitre and layered blue vestments, white beard, rune mantle, arch-staff and spirit totems.
export function asc_hierophant(){
  const {B,P,add}=start({...casterBones,sh:7.6});for(let i=0;i<1;i++) B.push({n:'orbit',p:'hips',at:[0,40,0],tip:[0,50,0],main:0});
  const BL=cloth(0x2c4480,0x141f48,26,.04),IN={c:0x34549a,rough:.85,wear:.3,vary:.4,c2:0x1c2c5e,pick:(x,y)=>(20-y)*.05},MA=glow(0x2a8dff,0xc4f0ff,(x,y,z,n)=>(n-.4)*2.4,.5),SKIN={c:0xcf9d80,rough:.55,wear:.08,vary:.2},WH={c:0xe9e6de,rough:.7,wear:.2,vary:.3,c2:0xa7a6a8,pick:(x,y,z,n)=>(n-.5)*4};
  const t=slim(1.12),r=robe(add,BL,{w:1.08,flare:6.2});add(t,BL,['spine','chest'],.33);
  add(I(.1,shell(r,.25,.4),box([0,3.2,0],[17,.8,17],.1)),AU,'hips',.27);
  // Overrobe panels edged in gold
  coat(add,IN,{top:31,len:23,r:6.2,flare:6.4,fold:.7,n:8,slit:2.6,trim:AU,bones:'hips'});tabard(add,IN,{w:2.8,top:30,len:23,z:6,lean:4.6,tip:3.4,trim:AU});
  add(slab('z',strokes([[[0,24],[0,13]],[[-1.1,20],[0,18.4],[1.1,20]],[[-1.1,16.4],[0,14.8],[1.1,16.4]]],.26),8.8,{t:.5,k:1,e:.2,bend:(u,v)=>(20-v)*.2}),AU,'hips',.17);
  add(I(.2,shell(t,.7,.5),box([0,30.8,0],[10,1.3,10],.3)),{c:0x5a3a24,rough:.7,wear:.5},'hips',.24);add(rot(U(.1,cyl([0,30.8,6],2,.5,.2),cyl([0,30.8,6],1.1,.9,.3)),'x',PI/2,[0,30.8,6]),AU,'hips',.17);
  for(const [s] of LR) add(etch(t,strokes([[[s*2.2,31.6],[s*3.6,44]]],.45),'front',.5,.4),AU,['spine','chest'],.19);
  // Mantle with mana-etched shoulders
  const man=U(1.8,ell([0,44.4,-.2],[10.4,3.4,6.6]),ell([0,42.4,.2],[10,3.2,6.6]));add(folds(cut(.4,man,slab('z',poly([[0,37],[3.6,49],[-3.6,49]]),8,{t:6,k:9,e:5})),6,.12),BL,['chest','armL','armR'],.3);
  add(I(.1,shell(man,.25,.5),box([0,40.7,0],[14,.55,14],.1)),AU,'chest',.22);add(etch(man,strokes([[[3.7,49],[.7,38.5]]],.42,true),'front',.3,.4),AU,'chest',.19);
  for(const [s] of LR){add(etch(man,strokes([[[s*5,46],[s*6.4,43.4]],[[s*6.4,46],[s*7.2,44.6],[s*6,42.6]],[[s*8,45.4],[s*8.6,43],[s*7.4,42.4]],arc(s*5.4,42.8,.7,0,5.4)],.24),'front',.25,.3),MA,'chest',.16);
    add(etch(man,strokes([[[-2.6,46],[-1.4,44],[-2.8,42.6]],[[0,46.6],[0,43]],[[-1,45],[1,45]],[[2.8,46],[1.6,44.2],[3,43]]],.24),s>0?'L':'R',.25,.3),MA,'chest',.16);
    const c=[s*3.4,43,6.6];add(rot(cyl(c,1.75,.5,.2),'x',PI/2,c),AU,'chest',.17);add(ell([c[0],c[1],c[2]+.5],[1.15,1.15,.6]),MA,'chest',.16);}
  cape(add,BL,{w:7.8,flare:5.4,len:39,z:-5,slope:7.4,trim:AU});
  // Rune of the conduit on the cape
  const on=(S,m,w=.4)=>add({f:(x,y,z)=>{const k=(45-y)/39,zc=-5-k*7.4+.95*sin(x*.95+k*2)*(.3+k)-.012*x*x;return max(abs(z-zc+.82)-.34,S.d(x,y))*.7;},lo:[S.lo[0],S.lo[1],-15],hi:[S.hi[0],S.hi[1],-4]},m,['cape1','cape2'],.19);
  on(strokes([arc(0,31,3,-1.1,4.24,14),[[0,31.8],[0,22.6]],[[-2.6,26.4],[0,24.4],[2.6,26.4]],arc(0,31.6,.9,0,2*PI,8),[[0,36],[0,38.6]],[[-1.4,37],[0,35.4],[1.4,37]]],.34),MA);on(strokes([[[-6.6,10],[-3,16],[0,10.6],[3,16],[6.6,10]],[[0,19.6],[0,13]]],.42),AU);
  sleeves(add,BL,AU,SKIN,{w:1.05});add(U(.5,ell([13.1,33.5,9.1],[1.7,.95,1.9]),...[0,1,2,3].map(i=>chain(.2,[12+i*.75,33.6,10,.6],[11.8+i*.9,34,12.2,.52],[11.7+i*1,35,13.4,.36]))),{...MA,c:0x4aa8ff,emit:.42},'handL',.2);
  // Head
  face(add,SKIN,{y:50.8,hair:0xe0ddd4});eyes(add,{c:0x3f7fd0,rough:.2,wear:0,vary:0},{y:50.9,z:4.05,x:1.3,r:[.36,.26,.36],tilt:0});
  beard(add,WH,{len:9.4,w:2.8,y:48,z:3.9});for(const [s] of LR) add(disp(chain(.8,[s*3.4,52.6,.6,1.1],[s*4,48.6,.2,1.3],[s*4.6,44.4,.8,.8]),(x,y,z)=>.16*sin(x*5+z*4+y*.5),.3),WH,'head',.22);add(ell([0,51,-1.6],[4,4.6,3.4]),WH,'head',.27);
  const mit={f:(x,y,z)=>{const k=(y-53)/11,w=4.1+1.3*sin(min(1,max(0,k))*2.4)-max(0,k-.35)**1.5*7.6,d=3.9+.4*k-k*k*3.4;return max((hypot(x/max(.2,w),(z-.2)/max(.2,d))-1)*2.4,53-y,y-64.6)*.62;},lo:[-6,52.6,-5],hi:[6,65,5.4]};
  add(mit,BL,'head',.24);add(etch(mit,strokes([[[0,53],[0,63.6]]],.6),'front',.1,.4),AU,'head',.18);add(etch(mit,strokes([[[0,53],[0,63.6]]],.5),'back',.1,.4),AU,'head',.18);add(I(.1,shell(mit,.2,.4),box([0,54,0],[9,1,9],.1)),AU,'head',.18);
  add(I(.1,shell(mit,.15,.35),box([0,59,.2],[9,6.4,.6],.1)),AU,'head',.18);for(const y of [54.4,58.6]) add(gemAt([0,y,y>56?5.2:4.9],.85),MA,'head',.15);
  // Arch-staff
  const [x,z]=STAFF,h=62.4;staff(add,{c:0xb3ada2,rough:.5,metal:.3,wear:.6,vary:.4},AU,{bands:[4,30,38,50,53],r:.74});add(cyl([x,3,z],1.05,1.6,.3),AU,'handR',.2);
  add(rot(ring([x,h,z],4.4,4.4,.55,.6),'x',PI/2,[x,h,z]),AU,'handR',.2);for(let i=0;i<8;i++){const a=i*PI/4;add(cap([x+4.6*sin(a),h+4.6*cos(a),z],[x+(i?6.6:9)*sin(a),h+(i?6.6:9)*cos(a),z],.85,.06),AU,'handR',.18);}
  add(gemAt([x,h,z],2.1),MA,'handR',.19);add(U(.3,gemAt([x,55.4,z],1.5),cap([x,56,z],[x,58,z],.7,.5)),AU,'handR',.19);
  // Spirit totems
  const tot=(c,k)=>{const [a,b,d]=c,g=q=>q*k;
    const O=curve([[a,b+g(6.4),1],[a+g(1.5),b+g(3.6)],[a+g(2.6),b+g(1.2)],[a+g(1.7),b-g(1.6)],[a+g(2.2),b-g(2.6),1],[a+g(.9),b-g(3)],[a,b-g(7),1],[a-g(.9),b-g(3)],[a-g(2.2),b-g(2.6),1],[a-g(1.7),b-g(1.6)],[a-g(2.6),b+g(1.2)],[a-g(1.5),b+g(3.6)]]);
    add(slab('z',O,d,{t:.42,k:.5}),{c:0x1c5cc0,c2:0x3f98f0,emit:.36,rough:.3,wear:0,vary:.4,pick:(X,Y)=>(Y-b)*.12+.4},'orbit',.2);
    for(const f of [1,-1]) add(slab('z',strokes([arc(a,b+g(.6),g(1.3),0,2*PI,14),arc(a,b+g(.6),g(.4),0,2*PI,6),[[a,b-g(1.4)],[a,b-g(4.6)]],[[a-g(.7),b+g(3)],[a,b+g(4.2)],[a+g(.7),b+g(3)]]],.22),d+f*.42,{t:.3,k:1,e:.2}),glow(0x9fe0ff,0xe6fbff,null,.75),'orbit',.15);};
  tot([18.6,55,-1],1);tot([22.4,41,3],1.05);tot([-22,33,2],1);
  return {bones:B,pieces:P};
}

// Holy Bastion: white cathedral plate edged in gold, radiant halo, flanged mace and winged-lion tower shield.
export function asc_guardian(){
  const {B,P,add}=start({sh:9.8}),WT={c:0xe2dccf,rough:.34,metal:.35,wear:.45,vary:.3,c2:0xa79d8c,pick:(x,y,z,n)=>(n-.62)*5},IVY={c:0xe9e2d2,rough:.85,wear:.15,vary:.25,c2:0xb3a78e,pick:(x,y)=>(16-y)*.05},ST={c:0x7b7e8a,rough:.32,metal:.9,wear:.85,vary:.45},SUN=glow(0xffbe4a,0xfff0b8,null,.6),t=torsoOf(1.08,1.08);
  add(t,{c:0x4a3a2c,rough:.9},['hips','spine','chest'],.36);
  add(I(.4,shell(t,.75,.58),box([0,38.6,0],[9.4,7.4,9.4],1.4)),WT,['spine','chest'],.25);
  add(etch(t,strokes([[[0,33],[0,36.4],[2.4,38.6],[7.6,38]],[[0,45.4],[4.4,45.4],[8.4,43]],[[2.4,33],[4,35.4],[7,35.6]]],.34,true),'front',1.3,.32),AU,['spine','chest'],.18);
  add(etch(t,strokes([[[0,45],[0,34]],[[0,43],[4,44.6],[8,43]],[[0,37],[4,39],[8,38.4]]],.34,true),'back',1.3,.32),AU,['spine','chest'],.19);
  const c=[0,41.4,7];add(U(.2,rot(cyl(c,1.5,.6,.2),'x',PI/2,c),...Array.from({length:8},(_,i)=>{const a=i*PI/4;return cap([1.2*sin(a),c[1]+1.2*cos(a),c[2]],[(i%2?2.6:3.6)*sin(a),c[1]+(i%2?2.6:3.6)*cos(a),c[2]-.4],.5,.06);})),AU,'chest',.17);
  for(let j=0;j<2;j++) add(rot(ring([0,47.2-j*1.3,.4],5.3+j*1.4,4.9+j*1.2,.8,1.4),'x',.13,[0,47,0]),j?AU:WT,'chest',.23);
  belt(add,t,AU,null,{off:1.3,w:1.3});add(slab('z',curve([[0,31.6,1],[2.6,30],[3.2,28],[0,24.6,1],[-3.2,28],[-2.6,30]]),7.2,{t:.7,k:.7,e:.2}),AU,'hips',.18);add(gemAt([0,28.8,8],.8),SUN,'hips',.15);
  tabard(add,IVY,{w:3.5,len:20,z:6,lean:3,tip:1.6});tabard(add,IVY,{s:-1,w:5.6,top:28,len:12,z:6,lean:2.2,tip:.8,trim:AU});
  for(const [s,k] of LR) for(let j=0;j<2;j++){const S=slab('x',curve([[-4.6+j*.4,29-j*4.4,1],[5-j*.4,29-j*4.4,1],[4.4-j*.4,24-j*4.4],[.2,21.6-j*4.4,1],[-4+j*.4,24-j*4.4]]),s*(7.6+j*.9),{t:.6,k:.7,e:.2}),Q=curve([[-4.6+j*.4,29-j*4.4,1],[5-j*.4,29-j*4.4,1],[4.4-j*.4,24-j*4.4],[.2,21.6-j*4.4,1],[-4+j*.4,24-j*4.4]]);add(rot(S,'z',s*.24,[s*7.2,28,0]),WT,'thigh'+k,.24);add(rot(slab('x',rim(Q,.8),s*(7.6+j*.9),{t:.9,k:1,e:.35}),'z',s*.24,[s*7.2,28,0]),AU,'thigh'+k,.19);}
  plateLegs(add,{cloth:{c:0x4b3a2e,rough:.9},plate:WT,boot:WT,trim:AU,w:1.08});plateArms(add,{sleeve:{c:0x4b3a2e,rough:.86},plate:WT,trim:AU,glove:{c:0x8d857a,rough:.4,metal:.6,wear:.6},w:1.08});
  for(const [s,k] of LR) add(gemAt([s*5,15,5.6],1.3),AU,'shin'+k,.18);
  lames(add,{plate:WT,trim:AU,n:3,r:[5.9,5,6.6],at:[11,45.7,0]});for(const [s,k] of LR){add(rot(etch(ell([s*11,45.7,0],[5.9,5,6.6]),strokes([[[-3,44.6],[-1.6,47],[0,45.2],[1.6,47],[3,44.6]],[[0,45.2],[0,49.4]]],.34),s>0?'L':'R',.05,.36),'z',-s*.32,[s*11,45.7,0]),AU,'arm'+k,.18);
    const o=[s*6.2,46,5.4];add(rot(U(.1,cyl(o,1.8,.5,.2),cyl(o,.9,.9,.3)),'x',PI/2-.2,o),AU,'chest',.17);}
  // Barrel helm with a raised crest
  const hd=U(1,ell([0,52,.6],[4.3,5.2,4.8]),box([0,49.6,2.7],[2.6,3.8,3.1],1.5));
  add(cut(.2,shell(hd,.45,.6),box([0,52,6.4],[3.5,.6,4],.2),box([0,44,0],[9,3.2,9],.1),...LR.flatMap(([s])=>[0,1,2].map(i=>box([s*(1+i*.75),48.6,7],[.2,1.5,3],.08)))),WT,'head',.2);add(ell([0,51,.6],[3.7,4.4,4.1]),{c:0x0a0807,rough:1,wear:0,vary:0},'head',.32);eyes(add,SUN,{y:52,z:4.6,x:1.6,r:[1,.24,.4],tilt:0});
  add(seams(hd,1.05,.4,box([0,52,2],[.6,8,9],.2),box([0,53.2,0],[9,.45,9],.2),box([0,46.9,0],[9,.5,9],.2)),AU,'head',.18);
  add(slab('x',curve([[7,53.4,1],[5.6,57],[2.4,60.4,1],[-2,58.6],[-5,54,1],[-2,55.4],[2,56]]),0,{t:.75,k:.5}),AU,'head',.19);
  halo(add,{...AU,c:0xffc858,emit:.45,metal:.3},{c:[0,55,-4.4],r:7.4,long:11.8,short:9.4,w:.42});
  // Shield
  const S=curve([[-7.6,13,1],[-3.8,14.2],[0,17,1],[3.8,14.2],[7.6,13,1],[8.8,6],[8,-6],[4.4,-13],[0,-17.6,1],[-4.4,-13],[-8,-6],[-8.8,6]]),rel=shield(add,S,{face:WT,edge:AU,rimW:1.4,t:.8});
  for(const s of [1,-1]) for(let i=0;i<6;i++){const a=.35+i*.2,l=7-i*.75,o=[s*(1.4+i*.1),2.6-i*1];rel(curve([[o[0],o[1],1],[o[0]+s*l*.45*cos(a-.6),o[1]+l*.55+1.2-i*.35],[o[0]+s*l*.86*cos(a*.55),o[1]+l*(1-i*.17),1],[o[0]+s*l*.6*cos(a-.5),o[1]+l*.2-i*.3]],4),{...AU,c:i%2?0xc7953f:0xdfb25c},{t:.5,k:.6,h:.18});}
  rel(curve([[0,7.4,1],[2.2,6],[3.2,3],[2.4,-.4],[0,-3.4,1],[-2.4,-.4],[-3.2,3],[-2.2,6]]),{...AU,c:0xc08c3a},{t:.75,k:.6,h:.18});rel(curve([[0,5.6],[1.5,4.6],[1.7,2.6],[.9,.4],[0,-.8],[-.9,.4],[-1.7,2.6],[-1.5,4.6]]),{...AU,c:0xe2b867},{t:1.15,k:.7,h:.17});
  rel(strokes([[[-.8,3.4],[-.75,3.4]],[[.8,3.4],[.85,3.4]],[[-.5,1],[.5,1]]],.3),{c:0x4a3014,rough:.8},{t:1.3,k:1,h:.14});rel(curve([[-.7,-3,1],[.7,-3,1],[.6,-10],[1.7,-12.4,1],[0,-14.8,1],[-1.7,-12.4,1],[-.6,-10]]),AU,{t:.6,k:.7,h:.17});rel(poly([[0,14.6],[1.6,12],[0,9.6],[-1.6,12]]),SUN,{t:.6,k:.7,h:.16});
  // War mace
  const x=-GX;haft(add,x,-7.4,14,{c:0x6a4630,rough:.7,wear:.5},'handR',{r:.76,band:ST,bands:[-7.6,-2.2,6.6,12.4],wrap:[-1.6,6]});mace(add,x,18.6,4.6,ST,'handR',{n:7,len:10});add(rot(ring([x,GY,18.6],2.5,2.5,.4,.6),'x',PI/2,[x,GY,18.6]),AU,'handR',.18);
  return {bones:B,pieces:P};
}

// Bone layouts. L is +x, the figure faces +z. main:0 bones do not extend their parent.
export function humanoid(o={}){
  const {hip=27,chest=38,neck=47,sh=9,shY=44.5,el=[13.6,37,-1.5],wr=[15.6,30,2.5],kn=[5,14.5,1.6],an=[6,3.6,-.6],lean=0,th=3.6}=o;
  const B=[{n:'hips',at:[0,hip,0]},{n:'spine',p:'hips',at:[0,hip+4,lean*.3]},{n:'chest',p:'spine',at:[0,chest,lean*.7]},
    {n:'head',p:'chest',at:[0,neck,lean],tip:[0,neck+8,lean+1]},
    {n:'cape1',p:'chest',at:[0,shY-1,lean-5],main:0},{n:'cape2',p:'cape1',at:[0,shY-15,lean-8],tip:[0,shY-32,lean-10]}];
  for(const [s,k] of [[1,'L'],[-1,'R']]){const m=v=>[s*v[0],v[1],v[2]];
    B.push({n:'arm'+k,p:'chest',at:[s*sh,shY,lean],main:0},{n:'fore'+k,p:'arm'+k,at:m(el)},{n:'hand'+k,p:'fore'+k,at:m(wr),tip:[s*wr[0]*1.02,wr[1]-3,wr[2]+1.5]},
      {n:'thigh'+k,p:'hips',at:[s*th,hip-1.5,0],main:0},{n:'shin'+k,p:'thigh'+k,at:m(kn)},{n:'foot'+k,p:'shin'+k,at:m(an),tip:[s*an[0]*1.05,1,an[2]+6]});
    // A second pair of arms, or a pair of wings, hangs off the chest.
    if(o.arms2) B.push({n:'arm2'+k,p:'chest',at:m(o.arms2[0]),main:0},{n:'fore2'+k,p:'arm2'+k,at:m(o.arms2[1]),tip:m(o.arms2[2])});
    if(o.wings) B.push({n:'wing1'+k,p:'chest',at:m(o.wings[0]),main:0},{n:'wing2'+k,p:'wing1'+k,at:m(o.wings[1]),tip:m(o.wings[2])});
  }
  return B;
}
export function insect({pairs=4,y=15,hipR=6,knee=[20,25],foot=[31,0],spread=.5,head=[0,15,12],tail=[0,17,-9]}={}){
  const B=[{n:'hips',at:[0,y,0]},{n:'head',p:'hips',at:head,tip:[0,head[1]-1,head[2]+7],main:0},{n:'tail',p:'hips',at:tail,tip:[0,tail[1]+4,tail[2]-15],main:0}];
  for(const [s,k] of [[1,'L'],[-1,'R']]) for(let i=0;i<pairs;i++){
    const a=(i-(pairs-1)/2)*spread,c=Math.cos(a),q=-Math.sin(a),at=(r,h)=>[s*r*c,h,r*q+1];
    B.push({n:'leg'+k+i,p:'hips',at:at(hipR,y),main:0},{n:'tip'+k+i,p:'leg'+k+i,at:at(...knee),tip:at(...foot)});
  }
  return B;
}

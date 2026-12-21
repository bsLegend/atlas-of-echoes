import type { Sculpture } from './monsterSculpt';

export function dualWields(id:string) {
  return id==='elementalist'||id==='assassin'||id==='berserker';
}

type Part=Sculpture[number];
type Joint=Part['joint'];
const parent:Partial<Record<Joint,Joint>>={
  head:'body', cape:'body', arm:'body', forearm:'arm', grip:'forearm', shin:'leg', boot:'shin'
};

// Column-major affine transforms work in WebGL and the software sprite baker.
// World-space rotations keep each wrist free to turn through the strike.
function rotate(m:Float64Array,pitch:number,yaw:number,roll:number) {
  const x=Math.cos(pitch),sx=Math.sin(pitch),y=Math.cos(yaw),sy=Math.sin(yaw);
  const z=Math.cos(roll),sz=Math.sin(roll);
  m[0]=y*z; m[1]=x*sz+sx*sy*z; m[2]=sx*sz-x*sy*z;
  m[3]=-y*sz; m[4]=x*z-sx*sy*sz; m[5]=sx*z+x*sy*sz;
  m[6]=sy; m[7]=-sx*y; m[8]=x*y;
}

function ease(t:number) {
  const x=Math.max(0,Math.min(1,t));
  return x*x*(3-2*x);
}

function articulatedPose(id:string,parts:Sculpture) {
  const templar=id==='druid', witch=id==='witch', heavy=id==='berserker'||templar;
  const bones=parts.map(part=>{
    const anchor=parts.find(p=>p.joint===parent[part.joint]&&(!p.side||p.side===part.side));
    const delta=part.pivot.map((v,i)=>v-(anchor?.pivot[i]??0));
    return {part,delta,visible:true,anchor:parts.indexOf(anchor),m:new Float64Array(12)};
  });

  // Solve the thigh and shin together in the walking plane. The ankle
  // follows a planted return stroke and rises on the forward stroke.
  const legs=bones.filter(b=>b.part.joint==='leg').map(leg=>{
    const same=(name:Joint)=>bones.find(b=>b.part.joint===name&&b.part.side===leg.part.side);
    const shin=same('shin'), boot=same('boot');
    const upper=Math.hypot(shin.delta[1],shin.delta[2]);
    const lower=Math.hypot(boot.delta[1],boot.delta[2]);
    const thighRest=Math.atan2(shin.delta[2],-shin.delta[1]);
    const shinRest=Math.atan2(boot.delta[2],-boot.delta[1]);
    return {leg,shin,boot,upper,lower,thighRest,shinRest};
  });
  const upperBody=bones.filter(b=>!['leg','shin','boot'].includes(b.part.joint));
  function pose(t:number,stride:number,lift:number,progress:number,lead:number) {
    if(templar||witch) lead=-1;
    const breath=Math.sin(t*(witch?2.12:heavy?2.54:3.26));
    const peak=witch ? .39:heavy ? .24 : .15;
    const load=ease(progress/peak);
    const drive=ease((progress-peak)/(heavy ? .32 : .27));
    const follow=ease((progress-(heavy ? .56 : .42))/.16);
    const recoverAt=heavy||witch ? .72 : .58;
    const recovery=1-ease((progress-recoverAt)/(1-recoverAt));
    const wind=load*(1-drive), hit=drive*recovery, finish=follow*recovery;
    const turn=lead*(.32*wind-(heavy ? .53 : .69)*hit-.18*finish)+stride*.13;
    const lean=(heavy ? .14 : .24)*hit-.085*wind;
    const lunge=hit*(witch ? .45:heavy?1.12:2.55);
    let rise=breath*.23-Math.abs(stride)*1.12-hit*(heavy?1.26:1.75);
    const stepLength=witch?3:5.82;
    for(const {leg,boot,upper,lower} of legs) {
      const s=leg.part.side;
      const dz=boot.part.pivot[2]-s*stride*stepLength-lunge;
      const reach=Math.sqrt((upper+lower)**2-dz*dz);
      rise=Math.min(rise,reach+boot.part.pivot[1]+Math.max(0,-s*lift)*3.42-leg.part.pivot[1]);
    }
    for(const {leg,shin,boot,upper,lower,thighRest,shinRest} of legs) {
      const s=leg.part.side, step=Math.max(0,-s*lift);
      const hip=leg.m;
      hip[9]=leg.part.pivot[0]; hip[10]=leg.part.pivot[1]+rise;
      hip[11]=lunge;
      const dy=hip[10]-boot.part.pivot[1]-step*3.42;
      const dz=boot.part.pivot[2]-s*stride*stepLength-hip[11];
      const length=Math.min(Math.hypot(dy,dz),upper+lower);
      const angle=Math.atan2(dz,dy);
      const bend=Math.acos(Math.min(1,(upper*upper+length*length-lower*lower)/(2*upper*length)));
      const thigh=angle+bend;
      const calf=Math.atan2(length*Math.sin(angle)-upper*Math.sin(thigh),length*Math.cos(angle)-upper*Math.cos(thigh));
      rotate(hip,thighRest-thigh,0,0);
      rotate(shin.m,shinRest-calf,0,0);
      rotate(boot.m,step*.23,0,0);
      shin.m[9]=shin.part.pivot[0]; shin.m[10]=hip[10]-upper*Math.cos(thigh); shin.m[11]=hip[11]+upper*Math.sin(thigh);
      boot.m[9]=boot.part.pivot[0]; boot.m[10]=hip[10]-dy; boot.m[11]=hip[11]+dz;
    }
    for(const {part,m,delta,anchor} of upperBody) {
      const {joint,side:s}=part;
      const [a,b,c]=delta;
      if(anchor>=0) {
        const p=bones[anchor].m;
        m[9]=p[9]+p[0]*a+p[3]*b+p[6]*c;
        m[10]=p[10]+p[1]*a+p[4]*b+p[7]*c;
        m[11]=p[11]+p[2]*a+p[5]*b+p[8]*c;
      } else {
        m[9]=a+lead*(wind*.77-hit*1.35);
        m[10]=b+rise;
        m[11]=c+lunge;
      }

      if(joint==='body') {
        rotate(m,lean,turn,lead*(wind*.077-hit*.073));
        // Twist the torso around the belt, not around the floor.
        m[9]-=25*m[3]; m[10]+=25*(1-m[4]); m[11]-=25*m[5];
      } else if(joint==='waist') {
        rotate(m,0,turn*.38,0);
        // Compress the long skirt at the belt as the knees bend.
        if(witch) m[4]+=rise/23;
      } else if(joint==='head') rotate(m,lean*.33+breath*.017,turn*.17,0);
      else if(joint==='cape') rotate(m,.06+.21*Math.abs(stride)+hit*.22+breath*.044,turn*.28,-.11*stride);
      else {
        const run=-s*stride*(heavy ? .26 : .37)*(1-load*recovery);
        if(witch) {
          // Raise the staff, then tip its focus forward. Keep the tome level.
          if(joint==='grip') rotate(m,s<0 ? .51*hit-.24*wind:-.08*wind,turn*.42,.05*stride);
          else rotate(m,run*.36+breath*.044-(s<0 ? .81*wind+.48*hit:.22*wind),turn*.45,s*.13*wind);
          continue;
        }
        if(templar&&s>0) {
          rotate(m,run*.23-.18*hit+.12*wind,turn*.34,-.08*wind);
          continue;
        }
        if(id==='elementalist'&&joint==='grip'&&s>0) {
          // Parry across the waist and open the guard before a left-hand cut.
          const strike=s===lead;
          rotate(m,.69+run*.31-(strike?1.02*wind-.21*hit:.18*hit),
            -1.98+(strike?2.31*wind+.9*hit-.71*finish:hit),.04*stride);
          continue;
        }
        const ready=joint==='grip'&&id==='assassin' ? .36 : 0;
        if(s!==lead) {
          // The free hand draws back as the lead shoulder advances.
          const pull=.33*hit-.2*wind;
          rotate(m,run+pull+breath*.025+ready,s*(.42*hit-.14*wind-.62*ready),s*hit*.12);
        } else if(joint==='arm') {
          rotate(m,run+breath*.025-(heavy?1.86 : .63)*wind-(heavy?1.28:1.02)*hit+.42*finish,
            s*(.33*wind-(heavy ? .86:1.13)*hit-.22*finish),s*.13*wind);
        } else if(joint==='forearm') {
          rotate(m,run+breath*.025-(heavy?1.63 : .51)*wind-(heavy ? .87:1.02)*hit+.44*finish,
            s*(.36*wind-(heavy ? .72 : .85)*hit-(heavy ? .48 : .73)*finish),0);
        } else {
          rotate(m,run+breath*.025+ready*(1-wind-hit)-.47*wind+(heavy ? .73 : .51)*hit+.22*finish,
            s*(.31*wind-(heavy?1.45:1.67)*hit-.86*finish-.62*ready*(1-wind-hit)),
            s*(.34*wind-(heavy ? .15 : .61)*hit));
        }
      }
    }
  }
  return {bones,pose};
}

// The archer draws the string independently of the bow.
export function heroPose(id:string,parts:Sculpture) {
  if(id!=='ranger') return articulatedPose(id,parts);
  const bones=parts.map(part=>{
    const sole:number[]=[];
    if(part.joint==='leg') for(let i=0;i<part.xyz.length;i+=3) {
      if(part.xyz[i+1]+part.pivot[1]<4) sole.push(i);
    }
    return {part,m:new Float64Array(12),sole,visible:true};
  });
  const body=bones[0].m;
  const nock=parts.find(p=>p.joint==='arrow'), string=parts.find(p=>p.joint==='bowstring');
  const drawLength=string.pivot[2]-nock.pivot[2];

  function pose(t:number,stride:number,lift:number,progress:number) {
    const breath=Math.sin(t*3.1);
    const peak=.29;
    const gather=ease(progress/peak), release=ease((progress-peak)/.16);
    const settle=ease((progress-peak-.25)/(1-peak-.25));
    const wind=gather*(1-release), cast=release*(1-settle);
    const bob=.32*breath+.66*Math.abs(stride);
    const twist=.04*stride+.18*wind+.036*cast;
    const lean=.046*cast-.055*wind;
    const recoil=ease((progress-.31)/.13)*(1-ease((progress-.47)/.32));
    const draw=1+.14*wind-.98*recoil;
    for(const bone of bones) {
      const {part,m,sole}=bone;
      const {joint,pivot,side:s}=part;
      const [x,y,z]=pivot;
      if(joint==='leg') {
        const angle=s*stride*.4;
        rotate(m,angle,0,0);
        let floor=0;
        for(const i of sole) floor=Math.max(floor,-part.xyz[i+1]*m[4]-part.xyz[i+2]*m[7]);
        m[9]=x; m[10]=floor+Math.max(0,-s*lift)*1.58; m[11]=z;
        continue;
      }
      if(joint==='body') {
        rotate(m,lean,twist,wind*.033-cast*.048);
        m[9]=-25*m[3]; m[10]=25*(1-m[4])+bob; m[11]=-25*m[5];
        continue;
      }
      const p=body, a=x, b=y, c=z;
      m[9]=p[9]+p[0]*a+p[3]*b+p[6]*c;
      m[10]=p[10]+p[1]*a+p[4]*b+p[7]*c;
      m[11]=p[11]+p[2]*a+p[5]*b+p[8]*c;
      if(joint==='cape') {
        rotate(m,.06+.19*Math.abs(stride)+.12*cast+.04*breath,twist*.44,-.088*stride);
      } else {
        // Bow and extended arm rotate with the chest. Draw toward the
        // cheek, release the string, then bring the hand back to the nock.
        for(let i=0;i<9;i++) m[i]=body[i];
        if(joint==='arm'&&s<0) {
          rotate(m,lean-.18*cast,twist-.68*cast,wind*.033+.14*cast);
          for(let i=6;i<9;i++) m[i]*=1-.19*wind-.23*cast;
        } else if(joint==='bowstring') {
          for(let i=6;i<9;i++) m[i]*=draw;
        } else if(joint==='arrow') {
          bone.visible=progress<.41||progress>.88;
          for(let i=0;i<3;i++) m[i+9]+=body[6+i]*drawLength*(1-draw);
        }
      }
    }
  }
  return {bones,pose};
}

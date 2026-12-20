// Leaded tesserae are baked once and shared by the windows and their floor reflections.
const panes=new Map<boolean,HTMLCanvasElement>();
export function stainedGlass(rose:boolean) {
  if(panes.has(rose)) return panes.get(rose);
  const c=document.createElement('canvas');
  c.width=640; c.height=rose?640:960;
  const g=c.getContext('2d');
  const tau=Math.PI*2;
  let seed=217;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const hues=['#57cdfd','#868bff','#c5b7ff','#b15bd1','#355cca','#5446b0','#8cdeff','#ffbf93'];
  g.translate(320,c.height/2);
  g.beginPath();
  if(rose) g.arc(0,0,319,0,tau);
  else {
    g.moveTo(-316,480); g.lineTo(-316,-90);
    g.quadraticCurveTo(-316,-310,0,-478); g.quadraticCurveTo(316,-310,316,-90);
    g.lineTo(316,480); g.closePath();
  }
  g.clip();
  g.fillStyle='#252053';g.fillRect(-320,-480,640,960);
  // Cut glass fragments with darker seams, brighter toward the center of the rose.
  for(let y=-480;y<500;y+=13) for(let x=-330;x<340;x+=14){
    const phi=Math.atan2(y,x),r=Math.hypot(x,y);
    const shade=rose ? Math.cos(phi*12+r*.045) : Math.sin(y*.021+x*.015);
    g.fillStyle=hues[Math.floor(2+rand()*3+shade*1.6)];
    if(rand()<.13)g.fillStyle=rand()<.6?'#fff5ce':'#65f1ff';
    g.globalAlpha=.64+rand()*.36;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+13,y-rand()*6);g.lineTo(x+17,y+14);g.lineTo(x+rand()*5,y+15);g.fill();
  }
  g.globalAlpha=1;
  g.globalCompositeOperation='screen';
  for(let i=0;i<36;i++){
    const x=rand()*620-310,y=rand()*c.height-c.height/2;
    const glow=g.createRadialGradient(x,y,0,x,y,83);
    glow.addColorStop(0,i%3===0?'#99efffad':i%3===1?'#8540ffaa':'#ffb88daa');
    glow.addColorStop(1,'#00000000');
    g.fillStyle=glow;g.fillRect(x-83,y-83,166,166);
  }
  g.globalCompositeOperation='source-over';
  function lead(width:number){
    g.strokeStyle='#16142e';g.lineWidth=width;g.stroke();
    g.strokeStyle='#b29573';g.lineWidth=width*.21;g.stroke();
  }
  function round(x:number,y:number,r:number,w:number){
    g.beginPath();g.arc(x,y,r,0,tau);lead(w);
  }
  function rosette(x:number,y:number,r:number,n:number){
    g.save();g.translate(x,y);g.scale(r/320,r/320);
    for(let i=0;i<n;i++){
      g.rotate(tau/n);
      const w=590/n;
      g.beginPath();g.moveTo(0,-45);g.bezierCurveTo(-w*.8,-100,-w,-185,0,-217);
      g.bezierCurveTo(w,-185,w*.8,-100,0,-45);lead(12);
      round(0,-256,530/n,11);
      g.beginPath();g.moveTo(0,-80);g.lineTo(-17,-153);g.lineTo(0,-182);g.lineTo(17,-153);g.closePath();lead(5);
    }
    for(const radius of [49,62,203,307])round(0,0,radius,10);
    const light=g.createRadialGradient(0,0,0,0,0,315);
    light.addColorStop(0,'#fffada');light.addColorStop(.21,'#8feeff80');light.addColorStop(.71,'#5432bb07');light.addColorStop(1,'#0b144288');
    g.fillStyle=light;g.fillRect(-320,-320,640,640);g.restore();
  }
  if(rose) rosette(0,0,320,12);
  else {
    rosette(0,-252,135,8);
    for(const side of [-1,1]) rosette(side*184,-133,62,6);
    for(let i=-1;i<=1;i++){
      g.save();g.translate(i*202,0);
      g.beginPath();g.moveTo(-96,480);g.lineTo(-96,63);
      g.quadraticCurveTo(-96,-4,0,-81);g.quadraticCurveTo(96,-4,96,63);g.lineTo(96,480);lead(18);
      for(let j=0;j<4;j++){
        const y=j*126+28;
        g.beginPath();g.moveTo(0,y-54);g.lineTo(83,y+10);g.lineTo(0,y+77);g.lineTo(-83,y+10);g.closePath();lead(6);
        round(0,y+10,29,6);
      }
      g.restore();
    }
    const glow=g.createLinearGradient(0,-480,0,480);
    glow.addColorStop(0,'#00063788');glow.addColorStop(.45,'#9952ee11');
    glow.addColorStop(.77,'#ffb37465');glow.addColorStop(1,'#29deff99');
    g.fillStyle=glow;g.fillRect(-320,-480,640,960);
  }
  panes.set(rose,c);
  return c;
}

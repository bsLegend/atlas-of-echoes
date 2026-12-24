// The Court is centred on the encounter. Angles start at the far side of the table.
export const courtAngle=.51;
export function pedestal(i:number){
  const angle=courtAngle+(i-3)*.165;
  return {x:Math.sin(angle)*776,z:-Math.cos(angle)*776,angle};
}

let paving:HTMLCanvasElement;
export function destinyFloor(){
  if(paving) return paving;
  const canvas=paving=document.createElement('canvas');
  canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d')!,tau=2*Math.PI;
  c.translate(1024,1024);c.scale(1024/832,1024/832);
  c.fillStyle='#211722';c.fillRect(-832,-832,1664,1664);
  let seed=873;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  // Individually jointed voussoirs with a worn light edge.
  for(let j=0;j<13;j++){
    const r=j*64,n=Math.max(1,Math.round((r+32)*tau/96)),step=tau/n;
    for(let i=0;i<n;i++){
      const a=step*(i+j*.43),b=a+step;
      c.beginPath();c.arc(0,0,r+63,a,b);c.arc(0,0,r+1,b,a,true);c.closePath();
      const l=rand()*9+29;
      const paint=c.createLinearGradient(0,-r-64,0,r+64);
      paint.addColorStop(0,'hsl(278 10% '+l+'%)');
      paint.addColorStop(1,'hsl(324 9% '+(l-5)+'%)');
      c.fillStyle=paint;c.fill();
      c.strokeStyle='#211627';c.lineWidth=1.6;c.stroke();
      c.beginPath();c.arc(0,0,r+61,a+.003,b-.003);
      c.strokeStyle='#dbc0c44a';c.lineWidth=1.5;c.stroke();
    }
  }
  // Multiscale mottling is baked once, including for the Canvas renderer.
  const grain=document.createElement('canvas');
  for(const size of [32,128,512,1024]){
    grain.width=grain.height=size;
    const g=grain.getContext('2d')!,im=g.createImageData(size,size);
    for(let i=0;i<im.data.length;i+=4){
      im.data[i]=im.data[i+1]=im.data[i+2]=rand()*255;im.data[i+3]=255;
    }
    g.putImageData(im,0,0);c.globalCompositeOperation='overlay';c.globalAlpha=.095;
    c.drawImage(grain,-832,-832,1664,1664);
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  const shadow=c.createRadialGradient(0,0,10,0,0,825);
  shadow.addColorStop(0,'#eeb99338');shadow.addColorStop(.55,'#29132a08');
  shadow.addColorStop(.86,'#1c102345');shadow.addColorStop(1,'#0e0613e5');
  c.fillStyle=shadow;c.fillRect(-832,-832,1664,1664);
  const inlay=(w=2)=>{
    for(const [width,color] of [[w+3,'#211323'],[w+1,'#805133'],[w,'#dcac67'],[w*.3,'#fff0bf']] as const){
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
  };
  function circle(r:number,w=2,y=0){
    c.beginPath();c.arc(0,y,r,0,tau);inlay(w);
  }
  function star(r:number,inner:number,n:number){
    c.beginPath();
    for(let i=0;i<2*n;i++){
      const a=i*Math.PI/n,d=i%2?inner:r;
      c.lineTo(Math.sin(a)*d,-Math.cos(a)*d);
    }
    c.closePath();inlay(2);
  }
  for(let i=0;i<7;i++){
    const {x,z}=pedestal(i);
    const shade=c.createRadialGradient(x,z,38,x,z,130);
    shade.addColorStop(0,'#120918ce');shade.addColorStop(1,'#14072000');
    c.fillStyle=shade;c.fillRect(x-130,z-130,260,260);
  }
  c.rotate(courtAngle);
  for(const r of [62,121,131,229,236,268,310,318,717,724]) circle(r,r===121||r===268?5:2);
  star(226,130,16);
  for(let i=0;i<8;i++){
    c.rotate(tau/8);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      c.beginPath();c.moveTo(74,-309);c.bezierCurveTo(8,-326,7,-390,7,-431);
      c.lineTo(7,-590);c.quadraticCurveTo(9,-633,54,-661);inlay();
      c.beginPath();c.moveTo(0,-316);c.lineTo(18,-348);c.lineTo(0,-386);inlay();
      c.restore();
    }
    circle(42,3,-676);circle(34,1,-676);
    c.save();c.translate(0,-676);star(29,8,4);c.restore();
    c.save();
    for(let j=0;j<6;j++){
      c.rotate(tau/48);
      c.beginPath();c.moveTo(0,-237);c.lineTo(0,j%3===2?-263:-247);inlay(1.3);
      if(j%3===2){c.save();c.translate(0,-290);star(14,4,4);c.restore();}
    }
    c.restore();
  }
  return canvas;
}

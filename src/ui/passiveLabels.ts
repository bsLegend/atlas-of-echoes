import marks from '../render/sigils.json';

// Same codepoint order as the inline icon font, without waiting for font loading on Canvas.
const paths = Object.values(marks);
const shapes = new Map<string,Path2D>();
export function drawMastery(c:CanvasRenderingContext2D,x:number,y:number,icon:string,color:string) {
  const d=paths[icon.charCodeAt(0)-0xe100] || marks.spark;
  if(!shapes.has(icon)) shapes.set(icon,new Path2D(d));
  c.save();
  c.translate(x-11,y-11);
  c.scale(22/24,22/24);
  c.fillStyle=color;
  c.fill(shapes.get(icon),'evenodd');
  c.restore();
}

type Box={x:number,y:number,w:number,h:number};
type Label=Box & {name:string,color:string,priority:number,font:string,radius:number};
function overlaps(a:Box,b:Box){
  return Math.abs(a.x-b.x)*2<a.w+b.w && Math.abs(a.y-b.y)*2<a.h+b.h;
}

// Reserve all visible nodes first. Text stays legible at overview zoom and
// lower-priority names yield to the hover, search matches and keystones.
export function passiveLabels(c:CanvasRenderingContext2D,zoom:number) {
  const occupied:Box[]=[], labels:Label[]=[];
  const transform=c.getTransform();
  return {
    node(x:number,y:number,r:number) {
      const p=transform.transformPoint({x,y});
      const size=(r+4)*2*zoom;
      occupied.push({x:p.x,y:p.y,w:size,h:size});
    },
    name(n:{x:number,y:number,name:string,type:string},rad:number,color:string,match:boolean,hover:boolean) {
      const p=transform.transformPoint({x:n.x,y:n.y});
      if(p.x<0||p.y<0||p.x>c.canvas.width||p.y>c.canvas.height) return;
      const priority=hover?6:match?5:n.type==='keystone'?4:n.type==='start'?3:n.type==='mastery'?2:1;
      const size=Math.max(10,Math.min(15,Math.round((priority>=4?13:11)*zoom)));
      const font='bold '+size+'px sans-serif';
      c.font=font;
      labels.push({name:n.name,color,priority,font,x:p.x,y:p.y,w:c.measureText(n.name).width+8,h:size+6,
        radius:(rad+4)*zoom});
    },
    draw(){
      c.save(); c.resetTransform();
      c.textAlign='center'; c.textBaseline='middle';
      for(const label of labels.sort((a,b)=>b.priority-a.priority)){
        const {x,y,w,h,radius:r}=label;
        const dx=r+w/2+2, dy=r+h/2+2;
        const offsets=[[0,dy],[0,-dy],[dx,0],[-dx,0],[dx,dy],[-dx,dy],[dx,-dy],[-dx,-dy]];
        // A mastery can be surrounded on all sides. Extend a leader beyond
        // the wheel when a hover or search result has no adjacent free slot.
        if(label.priority>=5) {
          for(let gap=10;gap<=120;gap+=10){
            offsets.push([0,dy+gap],[0,-dy-gap],[dx+gap,0],[-dx-gap,0]);
          }
        }
        for(const [a,b] of offsets){
          const box={x:x+a,y:y+b,w,h};
          if(box.x-w/2<0||box.y-h/2<0||box.x+w/2>c.canvas.width||box.y+h/2>c.canvas.height) continue;
          if(occupied.some(other=>overlaps(box,other))) continue;
          if(Math.abs(a)>dx || Math.abs(b)>dy){
            c.lineWidth=1; c.strokeStyle='#e7d09eaa';
            c.beginPath(); c.moveTo(x+Math.sign(a)*r,y+Math.sign(b)*r);
            c.lineTo(box.x-Math.sign(a)*w/2,box.y-Math.sign(b)*h/2); c.stroke();
          }
          occupied.push(box);
          c.font=label.font;
          c.lineWidth=3.5; c.lineJoin='round'; c.strokeStyle='#050817';
          c.strokeText(label.name,box.x,box.y);
          c.fillStyle=label.color; c.fillText(label.name,box.x,box.y);
          break;
        }
      }
      c.restore();
    }
  };
}

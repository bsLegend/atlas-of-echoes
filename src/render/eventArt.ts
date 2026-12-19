import { STRONGBOX_RARITY_META } from '../data/mapEvents';

// Body, edge, light and the engraved motif in a 32-unit square.
export const finishes: Record<string, [number, number, number, string]> = {
  shrine_accel: [0x526372,0xc3ac77,0x65efff,'M18 2L6 18H15L12 30L26 13H16Z'],
  shrine_brutal: [0x50242c,0xa34b42,0xff4836,'M4 3L10 6L26 26M28 3L22 6L6 26M15 25L7 17M17 25L25 17'],
  shrine_diamond: [0xabafa9,0xe9dcc1,0x8be4ff,'M2 12L9 5H23L30 12L16 28ZM2 12H30M9 5L16 28L23 5M11 12L16 5L21 12'],
  shrine_echo: [0x265455,0x599a9c,0x76ffff,'M12 12Q8 16 12 20M20 12Q24 16 20 20M9 8Q1 16 9 24M23 8Q31 16 23 24M6 5Q-4 16 6 27M26 5Q36 16 26 27M16 14V18'],
  shrine_massive: [0x4c6035,0x879c56,0xb6fc78,'M16 3Q20 8 27 8Q27 22 16 29Q5 22 5 8Q12 8 16 3ZM10 18L16 12L22 18M12 22L16 18L20 22'],
  shrine_replenish: [0x386342,0x90ba68,0x71ff85,'M19 2C17 8 6 7 6 18C6 27 19 25 19 17C19 12 11 14 14 19M13 30C15 24 26 25 26 14Q26 7 21 9'],
  shrine_impenetrable: [0x415168,0x8aa4ba,0xace1ff,'M5 26V13L3 10V4H8V8H13V4H18V8H23V4H28V10L26 13M11 26H5M20 12L29 15Q29 24 20 29Q11 24 11 15ZM20 16V24M16 20H24'],
  shrine_gloom: [0x33233e,0x654075,0xce70ff,'M10 26A11 11 0 1 1 22 26M11 19L14 20M18 20L21 19M16 25V27'],
  shrine_covetous: [0xb57423,0xffcf64,0xffdc62,'M4 19A12 6 0 1 0 28 19A12 6 0 1 0 4 19M4 19V23C4 31 28 31 28 23V19M8 14V11A10 5 0 1 1 28 11V16M8 11Q16 18 28 11'],
  shrine_divine: [0xede1ca,0xd4a34b,0xfff1b1,'M10 9A6 6 0 1 0 22 9A6 6 0 1 0 10 9M16 15V30M15 21Q3 18 2 7L11 15M17 21Q29 18 30 7L21 15M5 18L12 23M27 18L20 23'],
  box_armour: [0x394553,0x8c99a7,0x85cbff,'M11 4Q16 11 21 4L29 9L25 15L22 13L24 25L16 28L8 25L10 13L7 15L3 9ZM16 9V24M10 20L16 23L22 20'],
  box_blacksmith: [0x4b3329,0x996c51,0xff9035,'M5 4L20 18M27 4L12 18M2 8L9 2M23 2L30 8M2 17H30L21 22L24 28H8L11 22Z'],
  box_jeweller: [0x215564,0xb69665,0x61eaff,'M13 12C-6 28 14 38 24 13M11 14C0 28 13 32 21 14M10 7L15 3H25L29 7L19 15ZM10 7H29M15 4L19 15L24 4'],
  box_arcanist: [0x422c56,0x92768f,0xce61ff,'M16 16C23 5 33 11 28 22Q25 28 18 30M16 16C4 14 4 25 15 26Q22 26 24 19M16 16C16 26 31 14 19 6Q10 1 4 10M16 16C15 5 3 10 3 18L6 25'],
  box_gemcutter: [0x243b40,0x677e85,0x30fff3,'M8 9L17 2L24 9L22 23L14 30L7 23ZM8 9L13 12L20 11L24 9M13 12L12 23L14 30M20 11L18 23L14 30'],
  box_cartographer: [0x926536,0xc89954,0xffcf75,'M3 13A10 10 0 1 0 23 13A10 10 0 1 0 3 13M13 0V25M0 13H25M6 21L11 11L21 5L15 15ZM16 20L27 15L30 25L19 30Z'],
  box_echo: [0xb8a789,0xe5ae52,0xffeb9c,'M3 9L11 16L16 4L21 16L29 9L25 23H7ZM7 27H25M16 16V19']
};

export function eventColor(id:string) {
  return '#' + finishes[id][2].toString(16).padStart(6,'0');
}

const badges = new Map<string, HTMLCanvasElement>();
export function emblem(id: string, badge: boolean) {
  const key = id + badge;
  if (badges.has(key)) return badges.get(key)!;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const g = canvas.getContext('2d')!;
  const [base, , , path] = finishes[id];
  const color = eventColor(id);
  g.translate(96,96);
  if (badge) {
    const grad = g.createRadialGradient(0,0,5,0,0,83);
    grad.addColorStop(0,'#'+base.toString(16).padStart(6,'0'));
    grad.addColorStop(.8,'#0c101b');
    grad.addColorStop(1,color);
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.fillStyle = grad;
    g.beginPath(); g.arc(0,0,81,0,2*Math.PI); g.fill(); g.stroke();
    g.beginPath(); g.arc(0,0,69,0,2*Math.PI); g.stroke();
    g.fillStyle = color;
    for (let i=0;i<8;i++) {
      g.rotate(Math.PI/4);
      g.fill(new Path2D('M-8 78L0 95L8 78L0 67Z'));
    }
  }
  const scale = badge ? 4 : 5.7;
  g.scale(scale,scale);
  g.translate(-16,-16);
  g.lineJoin = g.lineCap = 'round';
  const mark = new Path2D(path);
  g.strokeStyle = '#100a17'; g.lineWidth = 4; g.stroke(mark);
  g.shadowColor = color; g.shadowBlur = 9;
  g.strokeStyle = color; g.lineWidth = 2.7; g.stroke(mark);
  g.strokeStyle = id === 'shrine_accel' ? '#fff29f' : '#fffcec';
  g.lineWidth = 1.15; g.stroke(mark);
  if (id === 'shrine_accel') { g.fillStyle = '#fff29f'; g.fill(mark); }
  badges.set(key,canvas);
  return canvas;
}

export function drawEventBadge(ctx: CanvasRenderingContext2D,id:string,x:number,y:number,size:number,box?) {
  if (box) {
    ctx.save();
    ctx.strokeStyle = box.state === 'ambush' ? '#ef4444' : STRONGBOX_RARITY_META[box.rarity]?.color ?? '#e2e8f0';
    ctx.lineWidth = box.state === 'ambush' ? 2 : 1;
    ctx.beginPath(); ctx.arc(x,y,size*.5,0,Math.PI*2); ctx.stroke();
    ctx.restore();
  }
  ctx.drawImage(emblem(id,true),x-size/2,y-size/2,size,size);
}

const sprites = new Map<string,HTMLImageElement>();
export function drawEventProp(ctx:CanvasRenderingContext2D,id:string,x:number,y:number,spent:boolean) {
  const key = id + (spent ? '-spent' : '');
  let img = sprites.get(key);
  if (!img) {
    img = new Image();
    img.src = './assets/events/'+key+'.webp';
    sprites.set(key,img);
  }
  if (img.naturalWidth) ctx.drawImage(img,x-64,y-88,128,128);
}

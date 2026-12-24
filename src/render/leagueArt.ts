export const leagueSizes = {
  breach: 97, abyss: 96, ritual: 110, legion: 108, afterlight: 101,
  mirage: 126, djinn: 118, overrealm: 108, expedition: 106, delirium: 106, outlaw: 108
};

export type LeagueArt = keyof typeof leagueSizes;
const images = new Map<string, HTMLImageElement>();

export function leagueImage(id: LeagueArt, kind: 'badge' | 'prop') {
  const url = './assets/leagues/' + id + '-' + kind + '.png';
  let image = images.get(url);
  if (!image) {
    image = new Image();
    image.src = url;
    images.set(url, image);
  }
  return image;
}

export function drawLeagueBadge(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number) {
  if(id==='arcana'){
    const url='./assets/leagues/arcana-badge.svg';
    if(!images.has(url)){
      const badge=new Image();
      badge.src=url;
      images.set(url,badge);
    }
    const badge=images.get(url);
    if(!badge.naturalWidth) return false;
    ctx.drawImage(badge,x-size/2,y-size/2,size,size);
    return true;
  }
  if (!Object.hasOwn(leagueSizes, id)) return false;
  if (id === 'mirage' || id === 'djinn') {
    drawMirage(ctx,x,y,size,id === 'djinn');
    return true;
  }
  const image = leagueImage(id as LeagueArt, 'badge');
  if (!image.naturalWidth) return false;
  ctx.drawImage(image, x - size/2, y - size/2, size, size);
  return true;
}

export function leagueBadgeHtml(id: string, fallback = '') {
  if(id==='arcana') return '<img class="inline-block align-middle" width="17" height="17" alt="" src="./assets/leagues/arcana-badge.svg">';
  return Object.hasOwn(leagueSizes, id)
    ? '<img class="inline-block align-middle" width="17" height="17" alt="" src="./assets/leagues/' + id + '-badge.png">'
    : fallback;
}

export function drawLeagueProp(ctx: CanvasRenderingContext2D, id: LeagueArt, x: number, y: number, size = leagueSizes[id]) {
  if (id === 'mirage' || id === 'djinn') return drawMirage(ctx,x,y-size*.43,size,id === 'djinn');
  const image = leagueImage(id, 'prop');
  if (image.naturalWidth) ctx.drawImage(image, x - size/2, y - size*0.78, size, size);
}

function drawMirage(ctx:CanvasRenderingContext2D,x:number,y:number,size:number,djinn:boolean) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/100,size/100);
  const oval = (x:number,y:number,w:number,h:number,color:string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,w,h,0,0,Math.PI*2);
    ctx.fill();
  };
  if (djinn) {
    oval(0,0,32,41,'#201848');
    oval(0,5,24,16,'#218da5');
    oval(0,-14,17,18,'#38dfea');
    oval(0,-27,20,7,'#f8cb72');
    for (const s of [-1,1]) {
      oval(s*7,-14,4,2,'white');
      oval(s*28,0,7,12,'#66eafa');
      oval(s*30,-18,5,6,'white');
    }
    oval(0,19,16,4,'#fac264');
    oval(0,29,8,7,'#71e7ff');
  } else {
    oval(0,0,36,49,'#573338');
    oval(0,0,33,46,'#ebb783');
    const mist = ctx.createRadialGradient(0,0,1,0,0,42);
    mist.addColorStop(0,'white');
    mist.addColorStop(.55,'#655e82');
    mist.addColorStop(1,'#eeeafa');
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.ellipse(0,0,27,40,0,0,Math.PI*2);
    ctx.fill();
    for(let i=0;i<24;i++) oval(30*Math.sin(i*Math.PI/12),43*Math.cos(i*Math.PI/12),2,3,'#fff5da');
  }
  ctx.restore();
}

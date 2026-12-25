import marks from '../render/sigils.json';
import { ASCENDANCIES } from '../data/ascendancies';

// SVG path data uses the same 24-unit viewBox as the HUD sigils.
const glyphs = {...marks,
  claw:'M1 3Q9 9 5 22L2 12ZM8 1Q17 10 12 23L9 12ZM16 2Q25 12 19 21L17 11Z',
  staff:'M1 21L15 7Q14 0 23 1Q25 11 17 9L4 24ZM18 4V7H21V4Z',
  totem:'M4 3L12 6 20 3 18 15 15 18 20 22H4L9 18 6 15ZM7 8L11 12V9ZM17 8L13 12V9Z',
  aegis:'M12 0L23 5 20 16 12 24 4 16 1 5ZM12 3L5 7 7 15 12 20 17 15 19 7ZM12 5L16 11 12 18 8 11Z'
};
const motifs: [RegExp,keyof typeof glyphs][] = [
  [/strength/,'fist'],[/dexterity/,'leaf'],[/intelligence/,'book'],[/life/,'heart'],[/mana/,'orb'],
  [/energy shield/,'aegis'],[/armor/,'helm'],[/evasion/,'wind'],[/block/,'shield'],[/fire|ignite/,'fire'],
  [/cold|frost|freeze/,'ice'],[/lightning|shock/,'bolt'],[/chaos|poison/,'poison'],[/sword/,'swords'],
  [/axe/,'axe'],[/mace/,'hammer'],[/bow/,'bow'],[/dagger/,'blade'],[/claw/,'claw'],[/wand/,'wand'],
  [/staff|staves/,'staff'],[/critical/,'target'],[/minion/,'skull'],[/totem/,'totem'],[/trap|mine/,'bomb'],
  [/flask/,'flask'],[/aura/,'sun'],[/curse|hex/,'ghost'],[/movement/,'boot'],[/speed/,'time'],
  [/physical/,'blood'],[/projectile/,'rain'],[/jewel/,'gem'],[/brand/,'candle'],[/damage/,'burst']
];
const paths = {
  minor:'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2Z',
  notable:'M12 0L15 3 21 3 21 9 24 12 21 15 21 21 15 21 12 24 9 21 3 21 3 15 0 12 3 9 3 3 9 3Z',
  keystone:'M7 1H17L23 7V17L17 23H7L1 17V7ZM8 3H16L21 8V16L16 21H8L3 16V8Z',
  start:'M12 0L23 6V18L12 24 1 18V6ZM12 3L20 8V16L12 21 4 16V8Z',
  socket:'M12 0L24 12 12 24 0 12ZM12 4L20 12 12 20 4 12Z',
  mastery:'M12 0Q15 7 24 12Q15 17 12 24Q9 17 0 12Q9 7 12 0Z',
  major:'M1 2L8 4 12 0 16 4 23 2 21 15 12 24 3 15Z'
};
const signature = {
  'Chaos Inoculation':'skull','Mind Over Matter':'orb','Iron Reflexes':'helm','Point Blank':'target',
  'Vaal Pact':'blood','Eldritch Battery':'aegis','Resolute Technique':'fist','Ancestral Bond':'totem',
  'Acrobatics':'boot','Elemental Overload':'prism','Ghost Dance':'ghost','Blood Magic':'heart',
  'Oath of Summer':'sun','Oath of Spring':'bolt','Oath of Winter':'ice','Avatar of the Wilds':'paw',
  'Unstoppable':'wall','Aspect of Carnage':'axe','Headsman':'skull','Gathering Winds':'wind',
  'Endless Munitions':'rain','Warden':'leaf','Deadeye':'bow','Pathfinder':'flask',
  'Templar':'staff','Witch':'wand','Marauder':'axe','Berserker':'axe','Duelist':'swords','Shadow':'blade','Ranger':'bow'
};
const sprites = new Map<string,HTMLCanvasElement>();
// Ascendancy crests mark only their own starting node.
const crests = new Set(Object.values(ASCENDANCIES).map(a => a.id as string));
const names = Object.keys(glyphs).filter(name => !crests.has(name));
const keys = new WeakMap<object,string>();
function sprite(n,active:boolean) {
  let key = keys.get(n);
  if (!key) {
    const frame = n.pair?'socket':n.type==='origin'?'start':n.type==='small'?'minor':n.type;
    const subject = (n.name+' '+(n.desc||n.description)).toLowerCase();
    const major = frame==='major'||frame==='keystone'||frame==='start';
    const motif = (n.type==='origin' && crests.has(n.ascendancyId) && n.ascendancyId) || signature[n.name] || motifs.find(([pattern])=>pattern.test(subject))?.[1] || (major ? names[+n.id%names.length] : 'spark');
    key = [frame,motif,major ? +n.id : 0].join('/');
    keys.set(n,key);
  }
  const id = key+Number(active);
  if (!sprites.has(id)) {
    const [frame,motif,seed] = key.split('/');
    const tile = document.createElement('canvas');
    tile.width=tile.height=frame==='minor'?72:144;
    const c=tile.getContext('2d'), scale=tile.width/26;
    c.scale(scale,scale);
    c.translate(1,1);
    const rim = new Path2D(paths[frame]);
    const g=c.createLinearGradient(0,0,0,24);
    const bronze=frame==='minor';
    g.addColorStop(0,active?'#fffbcd':bronze?'#cca989':'#ffe6a3');
    g.addColorStop(.55,active?'#e4a032':bronze?'#664335':'#815324');
    g.addColorStop(1,active?'#fff095':bronze?'#a58a72':'#e6b765');
    c.fillStyle=g; c.fill(rim);
    c.strokeStyle=g; c.lineWidth=.65; c.stroke(rim);
    c.translate(12,12);
    c.fillStyle=active?'#813618':'#111e32';
    c.beginPath(); c.arc(0,0,8.5,0,Math.PI*2); c.fill();
    if (+seed) {
      c.fillStyle=g;
      for(let i=0;i<8;i++) {
        c.rotate(Math.PI/4);
        if (+seed & (1<<i)) c.fill(new Path2D('M-1 -9L0 -12 1 -9 0 -7Z'));
      }
    }
    c.scale(.55,.55); c.translate(-12,-12);
    c.fillStyle=active?'#fff8d8':({fire:'#ff956d',heart:'#fa7581',ice:'#99ecff',bolt:'#ffde73',leaf:'#87dfac',poison:'#ce96fa'})[motif]||'#c5d6e8';
    c.fill(new Path2D(glyphs[motif]),'evenodd');
    sprites.set(id,tile);
  }
  return sprites.get(id);
}

export function bakeTreeIcons(nodes:object[]) {
  for (const n of nodes) { sprite(n,false); sprite(n,true); }
}

export function drawTreeIcon(c:CanvasRenderingContext2D,n,r:number,active:boolean,accent:string,match:boolean,z:number) {
  c.drawImage(sprite(n,active),n.x-r,n.y-r,2*r,2*r);
  if (accent || match) {
    c.beginPath();
    c.arc(n.x,n.y,r+(match?(5+2*Math.sin(performance.now()/210)):1)/z,0,2*Math.PI);
    c.strokeStyle=match?'#ffd84a':accent; c.lineWidth=(match?2.5:1.6)/z; c.stroke();
  }
}

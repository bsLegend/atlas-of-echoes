export const ARCANA_DAMAGE_TIER = 17; // Deep Echo damage in both maps and the Court.
export const TAROT_PATH_COST: number = 30;
export const MAX_ARCANA_NOTES = 90;
// Local to the Court centre. Angles start at the far side of the table.
export const courtAngle=.51;
export const pedestalWidth=114;
export const courtPedestals=Array.from({length:7},(_,i)=>{
  const angle=courtAngle+(i-3)*.165;
  const sin=Math.sin(angle),cos=Math.cos(angle);
  return {x:sin*776,z:-cos*776,angle,sin,cos};
});

export const faces = ['Magician','Chariot','Hermit','Emperor','Devil','Hanged Man','Stars','Judgement','Sun'] as const;
export const suits = ['Green','Blue','Purple','Gold','Red','Rainbow'];
export const inks = ['#52eb98','#5ccaff','#cd8cff','#ffcf55','#ff506a','#8bfff6'];
export const dice = ['1','2','3','4','5','6','-1','-2','-3','-4','-5','-6','1,3,5','2,4,6','-1,-3,-5','-2,-4,-6','?'];
export const pick = <T>(a:readonly T[]) => a[Math.floor(Math.random()*a.length)];
export const roll = () => 1+Math.floor(Math.random()*6);
// In suit order, move one of the four original Rainbow shares to Gold.
const pathChestTiers=[12,12,8,9,4,3].flatMap((weight,tier)=>Array<number>(weight).fill(tier));
export const chestTrials = (tier:number) => Math.max(0,tier-1);
export function chestLootRolls(tier:number,bonus:number,roll:number){
  const base=2**(tier+1)*(1+.5*chestTrials(tier));
  return Math.floor(base*(1+bonus)+roll);
}
export function chestMultiplier(rank:number,roll:number){
  if(rank===2) return roll<.38 ? 3 : 1;
  return rank===1 && roll<.24 ? 2 : 1;
}
export const upgradeCard = () => pick(['Blue','Blue','Purple','Purple','Gold','Red']);
export const randomCard = () => Math.random()<.54 ? pick(dice) : upgradeCard();
export function newPath(ascend=0){
  const tiles = Array.from({length:76},(_,i)=>{
    if(i===75) return 'Finish';
    if(Math.random()<.5) return '';
    // Keep the relative weights of traps, hearts, cards and chests.
    const r=Math.random()*.83;
    if(r<.13) return 'Trap';
    if(r<.18) return Math.random()<.8?'+1':'+2';
    if(r<.5) return randomCard();
    return '#'+Math.min(5,pick(pathChestTiers)+Number(Math.random()<ascend));
  });
  return {tiles,pos:-1,hp:2,die:roll(),chests:[] as number[]};
}
export type Path = ReturnType<typeof newPath>;
export interface ArcanaSave { notes:number; hand:string[]; path?:Path }
export function restoreArcana(raw:Partial<ArcanaSave>):ArcanaSave {
  const validCard=(s:string)=>dice.includes(s)||suits.slice(1,5).includes(s);
  const a:ArcanaSave={
    hand:Array.isArray(raw?.hand)?raw.hand.filter(validCard).slice(0,10):[],
    notes:Number.isSafeInteger(raw?.notes)?Math.min(MAX_ARCANA_NOTES,Math.max(0,raw.notes)):0
  };
  const p=raw?.path;
  if(p && Number.isInteger(p.pos)&&p.pos>=-1&&p.pos<=75 &&
     Number.isSafeInteger(p.hp)&&p.hp>=0 && Number.isInteger(p.die)&&p.die>=1&&p.die<=6 &&
     Array.isArray(p.chests)&&p.chests.length<=7&&p.chests.every(t=>Number.isInteger(t)&&t>=0&&t<6) &&
     Array.isArray(p.tiles)&&p.tiles.length===76&&p.tiles.every(t=>validCard(t)||['','Trap','Finish','+1','+2'].includes(t)||typeof t==='string'&&/^#[0-5]$/.test(t))) a.path=p;
  return a;
}
export const ended = (p:Path) => p.hp<=0 || p.pos===75;
export const choices = (card:string) => card==='?' ? [1,2,3,4,5,6] : card.split(',').map(Number);
export function landing(p:Path,step:number){
  if(ended(p)||!Number.isInteger(step)||(p.pos<0&&step<0)) return null;
  const to=Math.max(0,Math.min(75,p.pos+step));
  return to===p.pos?null:to;
}
export function fatalTrap(p:Path,space:number|null){
  return p.hp===1 && space!=null && p.tiles[space]==='Trap';
}
export function upgradeSlot(chests:number[],tier:number){
  for(let rank=tier;rank>=0;rank--){
    const slot=chests.indexOf(rank);
    if(slot>=0) return slot;
  }
  return -1;
}
export function useCard(a:ArcanaSave, index:number, move?:number){
  const p=a.path, card=a.hand[index];
  if(!p) return;
  const tier=suits.indexOf(card);
  if(tier>0){
    const slot=upgradeSlot(p.chests,tier);
    if(slot<0) return;
    p.chests[slot]++;
  } else {
    const step=index===-1?p.die:move;
    if(index!==-1 && (!dice.includes(card)||!choices(card).includes(step))) return;
    const to=landing(p,step);
    if(to==null) return;
    p.pos=to;
    if(index===-1) p.die=roll();
    const tile=p.tiles[to];
    if(tile==='Trap') p.hp--;
    else if(tile.startsWith('+')) p.hp+=Number(tile);
    else if(tile.startsWith('#')){
      if(p.chests.length===7) return consume(a,index);
      p.chests.push(Number(tile.slice(1)));
    } else if(tile && tile!=='Finish'){
      if(a.hand.length-(index>=0?1:0)>=10) return consume(a,index);
      a.hand.push(tile);
    }
    p.tiles[to]='';
  }
  consume(a,index);
}
function consume(a:ArcanaSave,index:number){
  if(index>=0) a.hand.splice(index,1);
}

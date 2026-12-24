import { choices,dice,ended,inks,newPath,pick,suits,useCard } from '../../data/arcana';
import { book,enterArcana } from '../../engine/leagues/arcana';
import { getLeagueBonuses } from '../../engine/leagues/shared';
import { runtime } from '../../state/store';
import { saveGame } from '../../state/save';
import { closeModal } from './modalManager';
import '../../styles/arcana.css';

const button=(arg:string,label:string,disabled=false,cls='')=>
  `<button class="arpg-btn ${cls}" data-action="arcana" data-arg="${arg}" ${disabled?'disabled':''}>${label}</button>`;
function chest(tier:number){
  return `<b class="acChest tier${tier}" title="${suits[tier]} Chest of Destiny" style="color:${inks[tier]}"><i></i></b>`;
}
function tileArt(tile:string){
  if(tile.startsWith('#')) return chest(+tile[1]);
  if(tile==='Trap') return '<span title="Trap · lose one life">💔</span>';
  if(tile.startsWith('+')) return '<span style="color:#ff658d">♥ '+tile+'</span>';
  if(tile==='Finish') return '⚑';
  const i=suits.indexOf(tile);
  if(i>=0) return `<b style="color:${inks[i]}">⇧ ${tile}</b>`;
  return tile?'⚄ '+tile:'';
}
function xy(i:number){
  const row=Math.floor(i/4),col=row%2?3-i%4:i%4;
  return {x:310+(col-1.5)*93+(row%2?27:-27),y:120+(18-row)*94+(col-1.5)*42};
}
export function renderArcana(selected=-1,gifts=0){
  const b=book(), p=b.path, done=p&&ended(p), card=b.hand[selected];
  const preview=p&&!done?Math.min(75,p.pos+p.die):-1;
  const root=document.getElementById('modal-arcana');
  const controls=runtime.mode!=='hideout'?'Return to the hideout to play.':
    !p?button('start','Begin · 30 Notes',b.notes<30):done?button('arena','Enter Court of Destiny') :
      button('roll','⚄ '+p.die+' · Move',false,'acDie');
  const path=p?.tiles.map((_,i)=>{
    const {x,y}=xy(i),prev=xy(Math.max(0,i-1));
    return `<path d="M${prev.x} ${prev.y} L${x} ${y}"/>`;
  }).join('');
  const tiles=p?.tiles.map((v,i)=>{
    const {x,y}=xy(i);
    return `<div class="acTile ${p.pos===i?'here':preview===i?'acLanding':''}" style="left:${x}px;top:${y}px">
      <small>${i+1}</small>${tileArt(v)}${p.pos===i?'<strong>♥ '+p.hp+'<br>♟</strong>':''}</div>`;
  }).join('');
  const hand=b.hand.map((c,i)=>button('select '+i,tileArt(c),false,
    'acCard '+(i===selected?'acActive ':'')+(i>=b.hand.length-gifts?'acGift':''))).join('');
  let options='';
  if(card){
    options=dice.includes(card)?choices(card).map(n=>button('play '+selected+' '+n,String(n),!p||done||p.pos<=0&&n<0)).join(''):
      button('play '+selected,'Upgrade '+card+' → '+suits[suits.indexOf(card)+1],!p?.chests.includes(suits.indexOf(card)));
    options+=button('discard '+selected,'Discard');
  }
  root.innerHTML=`<header><h2 class="font-arpg" id="arcTitle">✧ Tarot Path</h2>
    <span>${b.notes} Notes of Arcana</span><button class="arpg-btn" data-action="close-modal">Close [Esc]</button></header>
    <div class="acMain"><aside><h3 class="font-arpg">Destiny</h3>
    ${p?`<p>♥ ${p.hp} · ${p.pos+1} / 76</p><p>${p.chests.length} / 7 chests</p>
    ${p.chests.map(t=>'<div>'+chest(t)+' '+suits[t]+'</div>').join('')}`:''}
    <p>Land on a chest or card to take it. Broken hearts cost one life. Match an upgrade to a chest of the same colour.</p>
    <p>Keep up to ten cards. Use or discard one to make room.</p>
    <p>Green and Blue pay immediately. Purple through Rainbow summon one to four trials. Entering spends your path.</p>
    </aside><section class="acScroll">${p?`<div class="acBoard"><svg width="660" height="1940">${path}</svg>${tiles}</div>`:
    `<div class="acIntro"><img src="./assets/pets/lucia_arcana.png" alt="Lucia"><h3 class="font-arpg">The Court of Destiny</h3>
    Complete Tarot Trials in maps to earn Notes. Spend 30 to walk the 76 spaces of the Tarot Path with two lives. Reach the end or lose your last heart to fight for your chests.</div>`}</section></div>
    <footer><div>${options|| (done?'Upgrade your chests before entering. Five deaths end the arena.': p?'The die lands on '+(preview+1)+'. Dice cards preserve the roll.':'Lucia needs a free hand slot for each starting die.')}</div>
    <div><span>${b.hand.length}/10</span>${hand}${controls}</div></footer>`;
  if(p){
    const scroller=root.querySelector('.acScroll'),at=xy(Math.max(p.pos,0));
    scroller.scrollTop=at.y-scroller.clientHeight*.65;
    scroller.scrollLeft=at.x-scroller.clientWidth/2;
  }
}
export function arcanaAction(arg:string){
  if(runtime.modalOpen!=='arcana') return;
  const [action,i,n]=arg.split(' '), b=book();
  if(action==='select') return renderArcana(+i);
  if(runtime.mode!=='hideout') return;
  let gifts=0;
  if(action==='start'&&!b.path&&b.notes>=30){
    b.notes-=30;b.path=newPath();
    gifts=Math.min(10-b.hand.length,getLeagueBonuses().arcanaRank);
    for(let k=0;k<gifts;k++) b.hand.push(pick(dice));
  } else if(action==='arena'&&b.path&&ended(b.path)){
    closeModal();enterArcana();return;
  } else if(action==='discard') b.hand.splice(+i,1);
  else if(action==='play') useCard(b,+i,+n);
  else if(action==='roll') useCard(b,-1);
  saveGame();renderArcana(-1,gifts);
}

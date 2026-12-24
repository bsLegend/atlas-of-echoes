import { TAROT_PATH_COST,choices,dice,ended,newPath,pick,suits,useCard,type Path } from '../../data/arcana';
import { book,enterArcana } from '../../engine/leagues/arcana';
import { getLeagueBonuses } from '../../engine/leagues/shared';
import { runtime } from '../../state/store';
import { saveGame } from '../../state/save';
import { closeModal } from './modalManager';
import '../../styles/arcana.css';

const button=(arg:string,label:string,disabled=false,cls='')=>
  `<button class="arpg-btn ${cls}" data-action="arcana" data-arg="${arg}" ${disabled?'disabled':''}>${label}</button>`;

function token(index:number,label='',cls=''){
  return `<i class="acToken ${cls}" style="background-position:${index%4*100/3}% ${Math.floor(index/4)*100/3}%" title="${label}" aria-label="${label}"></i>`;
}

function die(value:string){
  const n=Number(value);
  const pips=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][Math.abs(n)-1];
  return `<i class="acCube ${value.startsWith('-')?'back':''}">${pips?pips.map(i=>
    '<b style="grid-area:'+(1+Math.floor(i/3))+'/'+(1+i%3)+'"></b>').join(''):value==='?'?'?':'✦'}</i>`;
}

function art(v:string){
  if(!v) return '';
  if(v.startsWith('#')) return token(+v[1],suits[+v[1]]+' Chest of Destiny');
  if(v==='Trap') return token(7,'Trap · lose one life');
  if(v.startsWith('+')) return token(6,'Gain '+v[1]+' life')+'<em>'+v+'</em>';
  if(v==='Finish') return token(15,'Finish');
  const tier=suits.indexOf(v);
  if(tier>=0) return token(7+tier,'Upgrade a '+v+' chest','upgrade');
  return `<span class="acDiceArt">${die(v)}<em>${v.replaceAll(',',' · ')}</em></span>`;
}

function xy(i:number){
  if(i<0) return {x:74,y:2310};
  const row=Math.floor(i/4),col=row%2?3-i%4:i%4;
  return {x:355+(col-1.5)*118+(row%2?34:-34),y:2320-row*118+(col-1.5)*52};
}

function board(p:Path,targets:number[]){
  const points=[...Array.from({length:77},(_,i)=>xy(i-1))];
  const route=points.map(({x,y})=>x+','+y).join(' ');
  const tiles=points.map(({x,y},idx)=>{
    const i=idx-1,here=p.pos===i,next=targets.includes(i);
    const item=here?token(14,'Your position','hero')+`<strong>${token(6,'Lives')} ${p.hp}</strong>`:art(p.tiles[i]);
    return `<div class="acTile ${here?'here':next?'landing':''}" style="left:${x}px;top:${y}px;z-index:${Math.round(y)}">
      ${token(here?13:12,'','floor')}<div>${item}</div><small>${idx||'Start'}</small></div>`;
  }).join('');
  return `<div class="acBoard"><svg width="710" height="2570"><polyline points="${route}" stroke="#10091e" stroke-width="9"/>
    <polyline points="${route}" stroke="#ae8d76" stroke-width="4"/><polyline points="${route}" stroke="#fff1b7" stroke-width="2" stroke-dasharray="3 7"/></svg>${tiles}</div>`;
}

function gallery(p:Path){
  return `<aside><h3>Destiny</h3><span>${p.chests.length} / 7</span><ol>${Array.from({length:7},(_,i)=>{
    const tier=p.chests[i];
    return `<li>${tier==null?'✧':token(tier,suits[tier]+' chest')}</li>`;
  }).join('')}</ol></aside>`;
}

const costLabel=TAROT_PATH_COST+' '+(TAROT_PATH_COST===1?'Note':'Notes');

function intro(notes:number){
  return `<div class="acIntro"><img src="./assets/pets/lucia_arcana.png" alt="Lucia, Fool of Fate">
    <article><small>✦ &nbsp; ARCANA &nbsp; ✦</small><h3>The Court of Destiny</h3>
    <p>Win Tarot Trials in maps to collect Notes of Arcana. Spend ${costLabel} of Arcana to enter the path with two lives.</p>
    <p>Land on a chest to claim it. Match a card to its colour to upgrade it. Broken hearts cost one life.</p>
    <p>Reach the final space or lose your last heart to fight for your chests. Five deaths end the arena.</p>
    <meter min="0" max="${TAROT_PATH_COST}" value="${Math.min(TAROT_PATH_COST,notes)}"></meter><small>Notes of Arcana · ${notes} / ${TAROT_PATH_COST}</small></article></div>`;
}

function moveToken(root:HTMLElement,from:number,to:number){
  const count=Math.abs(to-from);
  if(!count || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const marker=root.querySelector('.acTile.here>div');
  const end=xy(to);
  const frames:Keyframe[]=[];
  for(let i=0;i<=count;i++){
    const at=xy(from+Math.sign(to-from)*i);
    const delta=at.x-end.x, height=at.y-end.y;
    frames.push({translate:delta+'px '+height+'px'});
    if(i<count){
      const next=xy(from+Math.sign(to-from)*(i+1));
      frames.push({translate:(delta+next.x-end.x)/2+'px '+((height+next.y-end.y)/2-19)+'px'});
    }
  }
  marker.animate(frames,{duration:count*135,easing:'ease-in-out'});
  root.querySelector('.acDie .acCube')?.animate([{rotate:'-150deg',scale:.5},{rotate:'0deg',scale:1}],{duration:350});
}

export function renderArcana(selected=-1,gifts=0,from?:number){
  const b=book(), p=b.path, done=p&&ended(p), card=b.hand[selected];
  const root=document.getElementById('modal-arcana');
  const targets=!p||done?[]:(dice.includes(card)?choices(card):[p.die])
    .filter(n=>n>0||p.pos>0).map(n=>Math.max(0,Math.min(75,p.pos+n))).filter(i=>i!==p.pos);
  const controls=runtime.mode!=='hideout'?'Return to the hideout to play.':
    !p?button('start','Begin · '+costLabel,b.notes<TAROT_PATH_COST):done?button('arena','Enter Court') :
      button('roll',die(String(p.die))+'<span>Move '+p.die+'</span>',false,'acDie');
  const hand=b.hand.map((c,i)=>button('select '+i,art(c),false,
    'acCard '+(i===selected?'acActive ':'')+(i>=b.hand.length-gifts?'acGift':''))).join('');
  let options='';
  if(card){
    options=dice.includes(card)?choices(card).map(n=>button('play '+selected+' '+n,'Move '+n,!p||done||p.pos<=0&&n<0)).join(''):
      button('play '+selected,'Upgrade '+card+' → '+suits[suits.indexOf(card)+1],!p?.chests.includes(suits.indexOf(card)));
    options+=button('discard '+selected,'Discard');
  }
  root.innerHTML=`<header><span>${p?'Space '+(p.pos+1)+' / 76':b.notes+' Notes of Arcana'}</span>
    <h2 id="arcTitle" class="font-arpg">Tarot Path</h2>
    <button class="arpg-btn" data-action="close-modal">Close [Esc]</button></header>
    <div class="acMain">${p?gallery(p)+'<section class="acScroll">'+board(p,targets)+'</section>':intro(b.notes)}</div>
    <footer><div class="acOptions">${options|| (done?'Make your final upgrades. Entering the Court spends this path.': p?'Land on the glowing space or play a card to change your move.':'Keep a free slot for each starting die from Lucia.')}</div>
    <div class="acTray"><span>Hand<br>${b.hand.length} / 10</span><div class="acHand">${hand}</div>${controls}</div></footer>`;
  if(p){
    const scroller=root.querySelector('.acScroll'),at=xy(p.pos);
    const scale=root.querySelector('.acBoard').getBoundingClientRect().width/710;
    scroller.scrollTop=at.y*scale-scroller.clientHeight*.65;
    scroller.scrollLeft=at.x*scale-scroller.clientWidth/2;
    if(from!=null) moveToken(root,from,p.pos);
  }
}
export function arcanaAction(arg:string){
  if(runtime.modalOpen!=='arcana') return;
  const [action,i,n]=arg.split(' '), b=book();
  if(action==='select') return renderArcana(+i);
  if(runtime.mode!=='hideout') return;
  const from=b.path?.pos;
  let gifts=0;
  if(action==='start'&&!b.path&&b.notes>=TAROT_PATH_COST){
    b.notes-=TAROT_PATH_COST;b.path=newPath(getLeagueBonuses().arcanaAscend);
    gifts=Math.min(10-b.hand.length,getLeagueBonuses().arcanaRank);
    for(let k=0;k<gifts;k++) b.hand.push(pick(dice));
  } else if(action==='arena'&&b.path&&ended(b.path)){
    closeModal();enterArcana();return;
  } else if(action==='discard') b.hand.splice(+i,1);
  else if(action==='play') useCard(b,+i,+n);
  else if(action==='roll') useCard(b,-1);
  saveGame();renderArcana(-1,gifts,from);
}

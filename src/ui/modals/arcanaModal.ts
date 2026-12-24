import { TAROT_PATH_COST,choices,dice,ended,newPath,pick,suits,useCard,type Path } from '../../data/arcana';
import { book,enterArcana } from '../../engine/leagues/arcana';
import { getLeagueBonuses } from '../../engine/leagues/shared';
import { runtime } from '../../state/store';
import { saveGame } from '../../state/save';
import { closeModal } from './modalManager';
import '../../styles/arcana.css';

const BOARD_W=800, BOARD_H=2460, BOTTOM_Y=2240, ROW_STEP=118, COL_STEP=152, START_X=172;

const button=(arg:string,label:string,disabled=false,cls='',extra='')=>
  `<button class="arpg-btn ${cls}" data-action="arcana" data-arg="${arg}" ${extra} ${disabled?'disabled':''}>${label}</button>`;

function token(index:number,label='',cls=''){
  return `<i class="acToken ${cls}" style="background-position:${index%4*100/3}% ${Math.floor(index/4)*100/3}%" title="${label}" aria-label="${label}"></i>`;
}

// Project (u, v) in [-1,1]^2 onto an isometric cube face defined by origin + two half-axes.
const pipLayouts:Record<number,Array<[number,number]>>={
  1:[[0,0]],
  2:[[-.5,-.5],[.5,.5]],
  3:[[-.52,-.52],[0,0],[.52,.52]],
  4:[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]],
  5:[[-.52,-.52],[.52,-.52],[0,0],[-.52,.52],[.52,.52]],
  6:[[-.5,-.58],[.5,-.58],[-.5,0],[.5,0],[-.5,.58],[.5,.58]]
};

function facePips(cx:number,cy:number,ux:number,uy:number,vx:number,vy:number,n:number,fill:string,rx:number,ry:number,rot=0){
  const pts=pipLayouts[n]||pipLayouts[1];
  return pts.map(([u,v])=>{
    const x=(cx+u*ux+v*vx).toFixed(1), y=(cy+u*uy+v*vy).toFixed(1);
    return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="${fill}"/>`;
  }).join('');
}

let dieUid=0;
function isoDieSvg(n:number,back=false,size=48,showBadge=false){
  const abs=Math.max(1,Math.min(6,Math.abs(n)||1));
  const id='ad'+(++dieUid);
  const topA=back?'#c49aff':'#fff3b8', topB=back?'#8e52e8':'#f4bd46';
  const leftA=back?'#7840c9':'#d99828', leftB=back?'#532496':'#a86a12';
  const rightA=back?'#5b2ba3':'#a86d14', rightB=back?'#39176b':'#6d3f05';
  const edge=back?'#eadbff':'#fff7cf';
  const pipTop=back?'#250c45':'#3b1c05';
  const pipSide=back?'#1f0a3b':'#2b1404';
  const leftN=abs===1?2:abs===2?3:abs===3?5:abs===4?2:abs===5?4:3;
  const rightN=abs===1?3:abs===2?1:abs===3?2:abs===4?5:abs===5?1:4;
  const faceDetail=back
    ? `<path d="M29 13 C22 10 15 16 17 21 C19 25 26 24 27 20" fill="none" stroke="#f5ecff" stroke-width="2.5" stroke-linecap="round"/>
       <polygon points="31.5,14 27.5,9.5 25.5,16.5" fill="#f5ecff"/>
       <path d="M13 33 C11 27 16 25 20 28 C23 30 22 36 18 39" fill="none" stroke="#e4ceff" stroke-width="2.1" stroke-linecap="round" opacity=".9"/>
       <polygon points="10.5,31 15.8,31.5 12.2,37" fill="#e4ceff" opacity=".9"/>`
    : facePips(24,13.5,12,6.5,-12,6.5,abs,pipTop,2.35,1.4,0)+
      facePips(14.5,29,7.5,4.2,0,8.2,leftN,pipSide,1.8,2.25,-26)+
      facePips(33.5,29,7.5,-4.2,0,8.2,rightN,pipSide,1.8,2.25,26);
  const badge=showBadge
    ? `<text x="36" y="45" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="14" stroke="#160624" stroke-width="3.8" paint-order="stroke" fill="#ffffff">−${abs}</text>`
    : '';
  return `<svg class="acIsoDie" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${topA}"/><stop offset="1" stop-color="${topB}"/></linearGradient>
      <linearGradient id="${id}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${leftA}"/><stop offset="1" stop-color="${leftB}"/></linearGradient>
      <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rightA}"/><stop offset="1" stop-color="${rightB}"/></linearGradient>
    </defs>
    <polygon points="24,44 6,34 6,14 24,4 42,14 42,34" fill="#13081c" stroke="#13081c" stroke-width="2.6" stroke-linejoin="round"/>
    <polygon points="24,4.5 41.5,14 24,23.5 6.5,14" fill="url(#${id}t)"/>
    <polygon points="6.5,14 24,23.5 24,43.5 6.5,33.8" fill="url(#${id}l)"/>
    <polygon points="41.5,14 24,23.5 24,43.5 41.5,33.8" fill="url(#${id}r)"/>
    <polyline points="6.8,14.2 24,23.5 41.2,14.2" fill="none" stroke="${edge}" stroke-width=".95" opacity=".75"/>
    <line x1="24" y1="23.5" x2="24" y2="43.2" stroke="${edge}" stroke-width=".75" opacity=".45"/>
    ${faceDetail}${badge}</svg>`;
}

function wildcardSvg(size=46){
  return `<svg class="acWild" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <defs>
      <linearGradient id="acWG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff9cf"/><stop offset=".48" stop-color="#f7c852"/><stop offset="1" stop-color="#b87414"/>
      </linearGradient>
    </defs>
    <text x="24" y="38" text-anchor="middle" font-family="Cinzel,Georgia,serif" font-weight="800" font-size="38"
      stroke="#231003" stroke-width="4.5" stroke-linejoin="round" paint-order="stroke" fill="url(#acWG)">?</text>
    <path d="M10 10l1.4 3 3 1.4-3 1.4-1.4 3-1.4-3-3-1.4 3-1.4zM38 14l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#fff2b2" opacity=".9"/>
  </svg>`;
}

function die(value:string,size=48){
  if(value==='?') return wildcardSvg(size);
  const back=value.startsWith('-');
  if(value.includes(',')){
    const nums=value.split(',').map(Number);
    const s=Math.round(size*.56);
    return `<span class="acCluster">${isoDieSvg(nums[0],back,s)}${isoDieSvg(nums[1],back,s)}${isoDieSvg(nums[2],back,s)}</span>`;
  }
  const n=Number(value);
  return isoDieSvg(n,back,size,back);
}

function art(v:string,inCard=false){
  if(!v) return '';
  if(v.startsWith('#')) return token(+v[1],suits[+v[1]]+' Chest of Destiny');
  if(v==='Trap') return token(7,'Trap · lose one life');
  if(v.startsWith('+')) return token(6,'Gain '+v[1]+' life')+'<em>'+v+'</em>';
  if(v==='Finish') return token(15,'Finish');
  const tier=suits.indexOf(v);
  if(tier>=0) return token(7+tier,'Upgrade a '+v+' chest','upgrade');
  if(v==='?') return `<span class="acDiceArt">${die(v,inCard?54:46)}</span>`;
  const multi=v.includes(','), neg=v.startsWith('-');
  const label=multi?v.replaceAll(',','·'):neg?'':'';
  return `<span class="acDiceArt ${multi?'isCluster':''}">${die(v,inCard?48:46)}${label?'<em>'+label+'</em>':''}</span>`;
}

function xy(i:number){
  if(i<0) return {x:START_X,y:BOTTOM_Y+ROW_STEP};
  const row=Math.floor(i/4), col=row%2?3-i%4:i%4;
  return {x:START_X+col*COL_STEP,y:BOTTOM_Y-row*ROW_STEP};
}

function routeSvg(){
  const segs:string[]=[];
  for(let idx=0;idx<76;idx++){
    const a=xy(idx-1), b=xy(idx);
    let d='';
    if(idx===0){
      d=`M ${a.x} ${a.y-36} L ${b.x} ${b.y+40}`;
    } else if(a.y===b.y){
      const dir=Math.sign(b.x-a.x);
      d=`M ${a.x+dir*54} ${a.y-2} L ${b.x-dir*58} ${b.y-2}`;
    } else if(a.x>BOARD_W/2){
      d=`M ${a.x+50} ${a.y-8} C ${a.x+98} ${a.y-26}, ${b.x+98} ${b.y+26}, ${b.x+56} ${b.y+6}`;
    } else {
      d=`M ${a.x-50} ${a.y-8} C ${a.x-98} ${a.y-26}, ${b.x-98} ${b.y+26}, ${b.x-56} ${b.y+6}`;
    }
    segs.push(`<path class="acArrowGlow" d="${d}"/><path class="acArrowLine" d="${d}" marker-end="url(#acArrow)"/>`);
  }
  return `<svg class="acRoute" width="${BOARD_W}" height="${BOARD_H}" viewBox="0 0 ${BOARD_W} ${BOARD_H}" aria-hidden="true">
    <defs>
      <marker id="acArrow" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
        <path d="M 0 1.2 L 8.5 5 L 0 8.8 L 1.8 5 z" fill="#ffe596"/>
      </marker>
    </defs>
    ${segs.join('')}
  </svg>`;
}

function board(p:Path,targets:number[]){
  const tiles=Array.from({length:77},(_,idx)=>{
    const i=idx-1,{x,y}=xy(i),here=p.pos===i,next=targets.includes(i);
    const item=here?token(14,'Your position','hero')+`<strong>${token(6,'Lives')} ${p.hp}</strong>`:art(p.tiles[i]);
    return `<div class="acTile ${here?'here':next?'landing':''}" style="left:${x}px;top:${y}px;z-index:${Math.round(y)}">
      ${token(here||next?13:12,'','floor')}<div>${item}</div><small>${idx||'Start'}</small></div>`;
  }).join('');
  return `<div class="acBoard">${routeSvg()}${tiles}</div>`;
}

const emptyStarSvg='<svg class="acEmptyStar" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.1 7.1L21 12l-6.9 2.9L12 22l-2.1-7.1L3 12l6.9-2.9zM12 6l-1.1 3.9L7 12l3.9 2.1L12 18l1.1-3.9L17 12l-3.9-2.1z"/></svg>';

function gallery(p:Path){
  return `<aside><h3>Destiny</h3><span>${p.chests.length} / 7</span><ol>${Array.from({length:7},(_,i)=>{
    const tier=p.chests[i];
    return tier==null?`<li>${emptyStarSvg}</li>`:`<li data-tier="${tier}">${token(tier,suits[tier]+' chest')}</li>`;
  }).join('')}</ol></aside>`;
}

const headerFlourish=(flip=false)=>`<svg class="acFlourish ${flip?'flip':''}" viewBox="0 0 110 22" aria-hidden="true">
  <path d="M2 11 H66 C74 11 76 4 83 4 C88 4 89 9 85 11 C89 13 88 18 83 18 C76 18 74 11 66 11" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
  <path d="M98 11l2.4-4.2L104.6 11l-4.2 4.2z" fill="currentColor"/>
  <circle cx="91" cy="11" r="1.4" fill="currentColor"/>
</svg>`;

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
  marker?.animate(frames,{duration:count*135,easing:'ease-in-out'});
  root.querySelector('.acDie .acIsoDie')?.animate([{rotate:'-150deg',scale:.55},{rotate:'0deg',scale:1}],{duration:350});
}

export function renderArcana(selected=-1,gifts=0,from?:number){
  const b=book(), p=b.path, done=p&&ended(p), card=b.hand[selected];
  const root=document.getElementById('modal-arcana');
  const targets=!p||done?[]:(dice.includes(card)?choices(card):[p.die])
    .filter(n=>n>0||p.pos>0).map(n=>Math.max(0,Math.min(75,p.pos+n))).filter(i=>i!==p.pos);
  const controls=runtime.mode!=='hideout'?'<span class="acHint">Return to the hideout to play.</span>':
    !p?button('start','Begin · '+costLabel,b.notes<TAROT_PATH_COST,'acBegin'):done?button('arena','Enter Court',false,'acBegin') :
      button('roll',die(String(p.die),46)+'<span>Move '+p.die+'</span>',false,'acDie');
  const hand=b.hand.map((c,i)=>{
    const tier=suits.indexOf(c);
    const extra=tier>=0?`data-tier="${tier}"`:'';
    return button('select '+i,art(c,true),false,
      'acCard '+(i===selected?'acActive ':'')+(i>=b.hand.length-gifts?'acGift':''),extra);
  }).join('');
  let options='';
  if(card){
    options=dice.includes(card)?choices(card).map(n=>button('play '+selected+' '+n,'Move '+n,!p||done||p.pos<=0&&n<0)).join(''):
      button('play '+selected,'Upgrade '+card+' → '+suits[suits.indexOf(card)+1],!p?.chests.includes(suits.indexOf(card)));
    options+=button('discard '+selected,'Discard');
  }
  root.innerHTML=`<header><span>${p?'Space '+(p.pos+1)+' / 76':b.notes+' Notes of Arcana'}</span>
    <div class="acTitleWrap">${headerFlourish()}<h2 id="arcTitle" class="font-arpg">Tarot Path</h2>${headerFlourish(true)}</div>
    <button class="arpg-btn" data-action="close-modal">Close [Esc]</button></header>
    <div class="acMain">${p?gallery(p)+'<section class="acScroll">'+board(p,targets)+'</section>':intro(b.notes)}</div>
    <footer><div class="acOptions">${options|| (done?'Make your final upgrades. Entering the Court spends this path.': p?'Land on the glowing space or play a card to change your move.':'Keep a free slot for each starting die from Lucia.')}</div>
    <div class="acTray"><span class="acHandPlaque"><b>Hand</b><em>${b.hand.length} / 10</em></span><div class="acHand">${hand}</div>${controls}</div></footer>`;
  if(p){
    const scroller=root.querySelector('.acScroll'),at=xy(p.pos);
    const scale=root.querySelector('.acBoard').getBoundingClientRect().width/BOARD_W;
    scroller.scrollTop=at.y*scale-scroller.clientHeight*.62;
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

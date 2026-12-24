import {test} from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,castSkill} from './brandTotemFixture.mjs';

const {SKILLS}=await load('data/skills');
const {computeSkillMetrics,showSkillTooltip}=await load('ui/tooltip');
const box=document.getElementById('itemTooltip');
function tooltip(id,expanded=true,level=0){
  showSkillTooltip({clientX:300,clientY:100},id,level,-1,expanded);
  return box.innerHTML;
}
function stat(label){
  const found=box.innerHTML.split('<dt>'+label+'</dt><dd>')[1];
  assert.ok(found,'Missing '+label);
  return found.split('</dd>')[0];
}
function link(id,links,stats={}){
  const hero=setup([],stats);
  hero.skillSockets[id]=5;
  hero.skillSupports[id]=links;
  return hero;
}

test('every active skill renders a compact hint and expanded level preview',()=>{
  setup();
  for(const id of Object.keys(SKILLS)){
    const compact=tooltip(id,false);
    assert.match(compact,/Hold <kbd>Alt/);
    assert.doesNotMatch(compact,/NaN|undefined|Infinity|Damage Type Breakdown|Linked supports| XP|<dt>/,id);
    const html=tooltip(id,true,20);
    assert.ok(html.includes('skill-details-body')&&html.includes('Lv.20'),id);
    assert.doesNotMatch(html,/NaN|undefined|Infinity/,id);
    assert.doesNotMatch(tooltip(id,false),/skill-details-body/);
  }
});

test('compact skill cards keep cost and timing while Alt reveals links and hit mechanics',()=>{
  link('fireball',['gmp','chain','pierce','greater_fork','return_proj']);
  const compact=tooltip('fireball',false);
  for(const field of ['Fireball','Lv.1','Est. DPS','Mana','cooldown']) assert.ok(compact.includes(field),field);
  assert.doesNotMatch(compact.replace(/<div class="skill-summary-tags">[^]*?<\/div>/,''),/Chains|Projectiles|Pierce|Fork|Critical/);
  const full=tooltip('fireball');
  assert.match(full,/Linked supports · 5\/5/);
  assert.equal(stat('Chains'),'2');
  assert.equal(stat('Pierce'),'3');
  assert.match(tooltip('split_arrow',false),/Requires Bow/);
  assert.match(tooltip('arcanist_brand',false),/No spells linked/);
  assert.match(tooltip('frostbite',false),/Curse duration/);
});

test('compact skill cards show tags, damage split and conversion',()=>{
  setup();
  const text=id=>tooltip(id,false).replace(/<[^>]+>/g,'');
  const pills=id=>[...tooltip(id,false).matchAll(/skill-tag-pill[^>]*>([^<]+)</g)].map(x=>x[1]);
  assert.deepEqual(pills('arc'),['Spell','Arcane','Chaining','Lightning']);
  assert.ok(!SKILLS.arc.tags.includes('Lightning'));
  assert.equal(pills('ice_spear').filter(t=>t==='Cold').length,1);
  assert.ok(!pills('phase_run').includes('Physical'));
  assert.match(text('lightning_strike'),/Physical 50%/);
  assert.match(text('lightning_strike'),/50% Physical converted to Lightning/);
  assert.match(text('arc'),/Lightning 100%/);
  assert.doesNotMatch(text('arc'),/converted/);
  assert.doesNotMatch(tooltip('frostbite',false),/skill-summary-split/);
});

test('projectile totals match live casts, including gear, pierce, fork, chains and return',()=>{
  link('fireball',['gmp','chain','pierce','greater_fork','return_proj'],{extraProj:2,projChain:1});
  castSkill('fireball',500,200);
  const shot=r.projectiles[0];
  tooltip('fireball');
  assert.equal(+stat('Projectiles'),r.projectiles.length);
  assert.equal(+stat('Pierce'),shot.pierces);
  assert.equal(+stat('Chains'),shot.chains);
  assert.equal(stat('Fork'),'3 shots × '+shot.forkDepthRemaining+' stages');
  assert.equal(stat('Return'),shot.returnDamageMult*100+'% damage');
  tooltip('fireball',true,1);
  assert.equal(stat('Projectiles'),'3');
  assert.equal(stat('Chains'),'1');
  assert.equal(stat('Pierce'),'0');
});

test('each Nova minimum agrees with the volley and unlimited pierce suppresses chains',()=>{
  for(const id of ['spark','ethereal_knives','tornado_shot','frostbolt']){
    const hero=link(id,['nova','chain']);
    if(id==='tornado_shot') hero.equipped.weapon.weaponType='bow';
    castSkill(id,500,200);
    tooltip(id);
    assert.equal(+stat(id==='tornado_shot'?'Primary arrows':'Projectiles'),r.projectiles.length,id);
    if(id==='tornado_shot') assert.equal(+stat('Secondary arrows'),3*r.projectiles.length);
    if(id==='frostbolt'){
      assert.equal(stat('Pierce'),'All');
      assert.equal(stat('Chains'),'0');
    }
  }
});

test('chaining spells, brands and bouncing orbs report their own mechanics',()=>{
  link('arc',['chain']);
  tooltip('arc');
  assert.equal(+stat('Chains'),computeSkillMetrics('arc').sk.chains+2);
  assert.equal(+stat('Maximum targets'),+stat('Chains')+1);
  const hero=setup(['Runebinder','Storm Weaver'],{projChain:1});
  hero.skillSupports.storm_brand=['chain'];
  tooltip('storm_brand');
  assert.equal(stat('Chains per beam'),'3');
  assert.equal(stat('Per enemy'),'2');
  assert.equal(stat('Maximum brands'),'3');
  link('rolling_magma',['chain']);
  tooltip('rolling_magma');
  assert.equal(stat('Bounces'),'4');
  assert.doesNotMatch(box.innerHTML,/<dt>Pierce/);
});

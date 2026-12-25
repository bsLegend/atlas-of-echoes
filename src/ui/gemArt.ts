import marks from '../render/sigils.json';

// Related stones share a central engraving. The setting and accent cuts distinguish variants.
const families: Partial<Record<keyof typeof marks,string>> = {
  shield:'determination fortify ecom',
  leaf:'grace second_wind',
  orb:'discipline frost_orb ball_lightning winter_orb archmage arcane_surge volatile_dead',
  crown:'pride empower iron_will',
  ice:'hatred ice_nova frostbite cold flat_cold cold_penetration hypothermia bonechill ice_bite frost_blades ice_spear cold_snap',
  bolt:'wrath arc storm_brand lightning_arrow conductivity light flat_light lightning_penetration conv_p2l overcharge lightning_strike galvanic_arrow',
  fire:'anger fireball flammability righteous_fire flame_dash fire flat_fire burning_damage combustion fire_penetration conv_l2f conv_c2f molten_strike incinerate',
  target:'power_siphon power_siphon_of_the_archmage precision snipers_mark pinpoint point_blank crit crit_strike_affliction elemental_focus mark_on_hit',
  spark:'purity spark inspiration prismatic_burst innervate pcoc shock_nova',
  gem:'herald_agony herald_ice herald_of_the_hive frostbolt crystalfall amplification',
  burst:'kinetic_blast kinetic_blast_of_clustering herald_thunder sunder shockwave trauma void_shockwave fissure rupture',
  bomb:'herald_ash meteor armageddon_brand impending_doom explosive_arrow rolling_magma',
  heart:'vitality life_gain_on_hit damage_on_full_life',
  poison:'bursting_toad malevolence toxic_rain alchemists_mark poison vile_toxins withering_touch decay hextoad deadly_ailments caustic_arrow',
  sun:'zealotry consecrated_nova penance_brand penance_brand_of_dissipation nova aoe',
  mirror:'arcanist_brand spell_echo spell_cascade',
  gate:'brand_recall mana_siphon phase_dash swiftbrand return_proj conversion frostblink',
  swords:'whirling_blades cleave punishment melee_phys_dmg multistrike greater_multistrike close_combat elem_dmg_attacks flat_phys double_strike',
  hammer:'ground_slam hammer_of_gods leap_slam earthbreaker pulverise earthquake tectonic_slam',
  wind:'whirlwind tornado_shot freezing_pulse phase_run wind_burst wind_rhythm faster_casting momentum swift_affliction creeping_frost vortex echo_twister',
  bow:'split_arrow frost_shot blink_arrow poachers_mark lmp gmp pierce focused_ballista faster_projectiles slower_projectiles scourge_arrow',
  rain:'rain_of_arrows barrage volley greater_volley vicious_proj blazing_salvo bladefall',
  wall:'flame_wall cursed_ground',
  prism:'glacial_cascade elem_weakness trinity_support elem_prolif elemental_hit',
  blade:'blade_vortex ethereal_knives flicker flicker_leap assassins_mark nightblade critical_damage faster_attacks cull_the_weak reave blade_flurry',
  ghost:'soulrend summon_phantasm sacred_wisps ancestral_call contagion essence_drain',
  bone:'bone_shatter skeletal_volley maim',
  skull:'doom_blast soul_vortex despair bane devour cull annihilation brutality detonate_dead hexblast',
  blood:'vulnerability bloodlust bloodthirst leech mana_leech energy_leech lifetap chance_to_bleed forbidden_rite',
  time:'temporal_chains less_duration more_duration efficacy',
  moon:'enfeeble blind void_manipulation flat_chaos wintertide_brand',
  axe:'warlords_mark execute ruthless melee_splash',
  fist:'fist_of_war knockback rage stun still_attack',
  link:'chain greater_chain hextouch awakened_hextouch coc cwc restrain',
  purple:'fork greater_fork blasphemy awakened_blasphemy eldritch_blasphemy hexpass hex_bloom',
  helm:'spell_totem ballista_totem multiple_totems',
  cycle:'rhythm unleash unbound_ailments infused_channelling',
  red:'sadism cruelty volatility controlled_destruction',
  blue:'intensify conc fcos'
};
const engravings = new Map<string,{path:string,cut:number}>();
for (const [mark,ids] of Object.entries(families)) {
  ids.split(' ').forEach((id,cut)=>engravings.set(id,{path:marks[mark],cut}));
}
// Active skills with shared elements still need distinct silhouettes on the hotbar.
const activeCuts: Record<string,string> = {
  whirlwind:'M1 14Q1 2 15 1L11 5Q21 3 24 11L16 8Q21 15 15 18Q20 18 23 15Q19 25 6 22L10 19Q2 19 1 14ZM6 13Q12 21 15 12Q12 4 6 13Z',
  blade_vortex:'M12 9L5 2Q19 -2 23 9L16 6ZM15 12L24 10Q23 22 12 24L18 17ZM9 13L9 23Q-2 17 2 6L5 14Z',
  ethereal_knives:'M12 0L15 10 12 22 9 10ZM0 5L7 10 9 22 3 14ZM24 5L17 10 15 22 21 14Z',
  frost_shot:'M0 19L4 13 9 12 16 5 13 3 24 0 21 11 19 8 12 15 11 20 5 24 7 17Z',
  lightning_arrow:'M0 17L10 7 12 11 17 5 14 2 24 0 22 10 20 8 10 19 9 14 1 24Z',
  fireball:'M1 22L5 12 2 13 13 2Q24 -2 23 10L10 23 11 19ZM18 5L10 9 14 14 19 10Z',
  flame_dash:'M0 22L12 10 4 12 18 2 16 8 24 6 12 22 13 15Z',
  righteous_fire:'M11 0L17 8 21 5Q27 18 13 24Q-2 20 3 6L8 10ZM12 8L7 17 12 21 17 17Z',
  glacial_cascade:'M0 21L3 10 7 20 9 4 14 17 19 0 24 21Z',
  winter_orb:'M12 1L21 6V16L12 23 3 16V6ZM12 5L7 15 12 19 17 15Z',
  ball_lightning:'M2 14Q-1 1 13 1L7 5ZM22 9Q26 23 10 23L18 18ZM14 2L5 14 11 13 9 22 19 9 13 10Z',
  flicker:'M1 20L14 3 22 1 20 7 4 23ZM0 12L7 4 10 4ZM10 22L21 12 20 16Z',
  hammer_of_gods:'M0 3H24L21 12H15L12 24 9 12H3ZM12 4L9 8 12 11 15 8Z',
  leap_slam:'M0 15Q3 -1 19 3L12 7Q5 7 0 15ZM9 13L15 7 24 16 18 22 14 18 7 24 5 22 11 15Z',
  soul_vortex:'M0 12Q2 -2 17 1L21 5 24 3 22 9 15 8 8 24 5 23 11 7Q5 7 0 12Z',
  tornado_shot:'M0 3Q13 7 24 1L19 9 3 7ZM5 10L19 12 8 17ZM9 18L15 17 10 24Z',
  echo_twister:'M1 3Q12 -2 23 3L20 7Q12 3 4 7ZM5 9Q12 6 19 9L17 13Q12 10 7 13ZM8 15Q12 13 16 15L14 19Q12 17 10 19ZM11 20H14L12 24ZM21 11L24 17 20 16Q19 21 15 22Q18 18 17 15Z',
  toxic_rain:'M4 1H9L0 16ZM14 1H19L9 14ZM17 10Q30 24 17 24Q7 24 17 10Z'
};
const cache=new Map<string,string>();

export function gemArt(id:string,color:string,kind='active',size=24) {
  const key=id+kind+color;
  let src=cache.get(key);
  if (!src) {
    const {path,cut}=engravings.get(id) || {path:marks.gem,cut:0};
    const hue=/^#[0-9a-f]{6}$/i.test(color)?color:'#b58fff';
    const support=kind==='support'||kind==='auraSupport';
    const outline=support?'M32 2L58 17V47L32 62 6 47V17Z':
      kind==='aura'?'M32 1Q63 16 60 36Q56 54 32 63Q8 54 4 36Q1 16 32 1Z':
      'M32 1L54 9 63 32 54 55 32 63 10 55 1 32 10 9Z';
    const facets=Array.from({length:8},(_,i)=>
      '<path transform="rotate('+45*i+' 32 32)" d="M32 6L41 13 32 11 23 13Z" fill="'+
        (i%2?'#fff5cf':hue)+'" opacity="'+(i<3?.69:.36)+'"/>').join('');
    const etching=Array.from({length:cut%4+1},(_,i)=>
      '<path transform="rotate('+(i*360/(cut%4+1)+Math.floor(cut/4)*30)+' 32 32)" d="M28 10L32 4 36 10 32 15Z"/>').join('');
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="metal" x2=".28" y2="1"><stop stop-color="#fffad7"/><stop offset=".31" stop-color="#aa692c"/><stop offset=".62" stop-color="#482219"/><stop offset=".86" stop-color="#ffdc8a"/><stop offset="1" stop-color="#88562f"/></linearGradient>
        <radialGradient id="stone" cy=".35" r=".66"><stop stop-color="${hue}"/><stop offset=".65" stop-color="#0d0a1e"/><stop offset=".83" stop-color="${hue}"/><stop offset="1" stop-color="#03030c"/></radialGradient>
        <linearGradient id="ink" x2=".2" y2="1"><stop stop-color="white"/><stop offset=".54" stop-color="#fff6cd"/><stop offset="1" stop-color="${hue}"/></linearGradient>
      </defs>
      <path d="${outline}" fill="url(#stone)" stroke="url(#metal)" stroke-width="2.6"/>
      ${facets}
      <circle cx="32" cy="32" r="21" fill="#050818" fill-opacity=".41" stroke="url(#metal)" stroke-width="1.5"/>
      <g fill="#fff3bc" stroke="#693205" stroke-width=".8">${etching}</g>
      <path transform="translate(15 15) scale(1.42)" d="${activeCuts[id] || path}" fill="url(#ink)" fill-rule="evenodd" stroke="#160d12" stroke-linejoin="round" stroke-width=".8" paint-order="stroke"/>
      <path d="M14 16Q25 4 43 12L19 20Z" fill="white" opacity=".24"/>
    </svg>`;
    src='data:image/svg+xml,'+encodeURIComponent(svg);
    cache.set(key,src);
  }
  return `<img class="gem-art" width="${size}" height="${size}" src="${src}" alt="" draggable="false">`;
}

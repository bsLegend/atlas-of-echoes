import { COMBAT_CUES, type CombatCue } from './render/combatCues';
import { audio } from './render/audio';
import { applyEffects, soundscape, updateStageAudio } from './render/stageAudio';
import { initAudioControls } from './ui/audioControls';
import { BIOMES } from './data/biomes';

const stage = document.querySelector('select');
const transport = document.getElementById('transport');
let playing = false;
for (const { id, name } of [
  { id: 'hideout', name: 'Sanctuary' }, ...BIOMES,
  { id: 'breach_domain', name: 'Breach Domain' },
  { id: 'legion_domain', name: 'Legion Domain' },
  { id: 'overrealm', name: 'Overrealm' },
  { id: 'echo_maw', name: 'The Green Maw' },
]) stage.add(new Option(name, id));

// A side tap keeps the preview meter out of the game's playback path.
let meter: AnalyserNode;
function startMeter() {
  if (meter || !audio.master) return;
  meter = audio.ctx.createAnalyser();
  meter.fftSize = 2048;
  audio.master.connect(meter);
  const bins = new Uint8Array(meter.frequencyBinCount);
  const canvas = document.querySelector('canvas'), pen = canvas.getContext('2d');
  const paint = pen.createLinearGradient(0, 0, 0, canvas.height);
  paint.addColorStop(0, '#f4d293');
  paint.addColorStop(1, '#38bdf8');
  pen.fillStyle = paint;
  function draw() {
    meter.getByteFrequencyData(bins);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 80; i++) {
      const value = bins[Math.floor(2 ** (i / 9))] / 255;
      const height = 2 + value * 170;
      pen.fillRect(i * 10, 172 - height, 6, height);
    }
    requestAnimationFrame(draw);
  }
  draw();
}

function refresh() {
  const { music, ambience } = soundscape(stage.value);
  const score = { haven: 'Sanctuary strings', hunt: 'Exploration', rift: 'War drums' };
  const environment = { sea: 'coastal waves', wind: 'open wind', deep: 'cavern echoes' };
  document.getElementById('description').textContent = score[music] + ' · ' + environment[ambience];
  applyEffects();
  updateStageAudio(stage.value, false, !playing || document.hidden);
}
initAudioControls(document.getElementById('mix'), refresh);
transport.addEventListener('click', () => {
  audio.init();
  startMeter();
  playing = !playing;
  transport.textContent = playing ? '■ Stop' : '▶ Play';
  refresh();
  audio.ctx?.addEventListener('statechange', refresh);
});
stage.addEventListener('change', refresh);
document.addEventListener('visibilitychange', refresh);
refresh();

function cue(parent: HTMLElement, label: string, play: () => void) {
  const button = document.createElement('button');
  button.textContent = label;
  button.addEventListener('click', () => {
    audio.init();
    startMeter();
    applyEffects();
    play();
  });
  parent.append(button);
  return button;
}

const sequences: Record<string, [number, CombatCue][]> = {
  Duelist: [[0,'dash'], [220,'knife'], [365,'crit'], [540,'knife'], [770,'trigger'], [900,'light'], [1240,'slam']],
  Ranger: [[0,'bow'], [190,'bow'], [310,'crit'], [480,'lightningArrow'], [660,'wind'], [980,'dash'], [1270,'lightningArrow'], [1420,'crit']],
  Arcanist: [[0,'brand'], [280,'frost'], [500,'shatter'], [750,'recall'], [970,'fire'], [1160,'ash'], [1440,'penance']],
};
const buttons = new Map<CombatCue, HTMLButtonElement>();
const status = document.getElementById('status');
let sequence = 0;

async function audition(steps: [number, CombatCue][], combo?: HTMLButtonElement) {
  const token = ++sequence;
  document.querySelectorAll('#combos .active').forEach(el => el.classList.remove('active'));
  if (!audio.ctx) { status.textContent = 'Audio is unavailable in this browser.'; return; }
  if (!audio.effects.gain.value) { status.textContent = 'Turn up Effects to hear these cues.'; return; }
  status.textContent = 'Loading combat sounds…';
  const bank = await audio._loadSample('combat');
  if (token !== sequence) return;
  if (!bank) { status.textContent = 'Could not load combat sounds. Try again.'; return; }
  combo?.classList.add('active');
  for (const [ms, key] of steps) {
    setTimeout(() => {
      if (token !== sequence) return;
      audio.playCombat(key);
      status.textContent = COMBAT_CUES[key].label;
      const button = buttons.get(key);
      button.classList.add('active');
      setTimeout(() => button.classList.remove('active'), 200);
    }, ms);
  }
  setTimeout(() => {
    if (token === sequence) {
      combo?.classList.remove('active');
      status.textContent = '';
    }
  }, steps.at(-1)[0] + 800);
}

for (const key of Object.keys(COMBAT_CUES) as CombatCue[]) {
  buttons.set(key, cue(document.getElementById('cues'), COMBAT_CUES[key].label, () => audition([[0, key]])));
}
for (const [name, steps] of Object.entries(sequences)) {
  const button = cue(document.getElementById('combos'), '▶ ' + name, () => audition(steps, button));
}
['Small drop', 'Breach Splinter', 'Chaos Orb'].forEach((label, index) => {
  const row = document.createElement('div');
  row.textContent = label;
  cue(row, 'Original', () => audio.playDrop(index + 1, null, true));
  cue(row, 'New', () => audio.playDrop(index + 1));
  document.getElementById('drops').append(row);
});

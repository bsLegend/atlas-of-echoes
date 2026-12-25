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
}

const attacks = {
  Slam: audio.playSlam, Bow: audio.playBow, Lightning: audio.playLightning, Shatter: audio.playShatter,
  'Critical hit': audio.playCrit, Dash: audio.playDash, Frost: audio.playFrostCast,
  'Knife fan': audio.playKnifeFan, 'Wind burst': audio.playWindBurst, 'Cast on crit': audio.playCoC,
};
for (const [label, play] of Object.entries(attacks)) {
  cue(document.getElementById('cues'), label, () => play.call(audio));
}
['Small drop', 'Breach Splinter', 'Chaos Orb'].forEach((label, index) => {
  const row = document.createElement('div');
  row.textContent = label;
  cue(row, 'Original', () => audio.playDrop(index + 1, null, true));
  cue(row, 'New', () => audio.playDrop(index + 1));
  document.getElementById('drops').append(row);
});

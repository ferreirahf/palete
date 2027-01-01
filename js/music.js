// Plays the soundtrack from one file kept in the offline copy.
// The file holds the 32-bar loop with a little of its end before it and of its start after it,
// so looping between these two points has no gap whatever padding the decoder adds.
const PAD = .25, LOOP = 32 * 4 * 60 / 152;

let ac = null, gain = null, source = null, building = null, on = false;
// Must be called from a tap the first time: iPhone only starts audio after one.
export function setMusic(want) {
  on = want;
  if (!on) { if (ac) { gain.gain.setTargetAtTime(0, ac.currentTime, .04); setTimeout(() => { if (!on) ac.suspend(); }, 250); } return; }
  const Ctx = self.AudioContext || self.webkitAudioContext; if (!Ctx) return;
  if (!ac) {
    try { navigator.audioSession.type = 'ambient'; } catch {}
    ac = new Ctx(); gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination);
  }
  ac.resume().catch(() => {});
  gain.gain.setTargetAtTime(.42, ac.currentTime, .12);
  building ||= fetch('audio/music.mp3').then(r => r.arrayBuffer()).then(raw => new Promise((ok, no) => ac.decodeAudioData(raw, ok, no))).then(buf => {
    source = ac.createBufferSource(); source.buffer = buf; source.connect(gain);
    source.loop = true; source.loopStart = PAD; source.loopEnd = PAD + LOOP; source.start(0, PAD);
  }).catch(() => { building = null; });
}
export const musicState = () => ({ state: ac?.state || 'none', playing: !!source && on });

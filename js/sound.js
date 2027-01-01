// Plays the soundtrack and the win and lose sounds, all kept in the offline copy.
// The music file holds its 60-second loop with a little of its end before it and of its start
// after it, so looping between these two points has no gap whatever padding the decoder adds.
const PAD = .25, LOOP = 60, MUSIC = .5;
const Ctx = self.AudioContext || self.webkitAudioContext;
const buffers = {};
let ac = null, gain = null, source = null, on = false, ran = false;

// Everything is decoded before the first tap, so that the tap itself can start the sound.
// (An iPhone may ignore sound that starts later than the tap.)
const ready = Promise.all(['music', 'cheer', 'lose'].map(async name => {
  const raw = await (await fetch(`audio/${name}.mp3`)).arrayBuffer();
  const Off = self.OfflineAudioContext || self.webkitOfflineAudioContext;
  buffers[name] = await new Promise((ok, no) => new Off(1, 1, 44100).decodeAudioData(raw, ok, no));
})).catch(() => {});

function startMusic() {
  if (source || !ac || !buffers.music) return;
  source = ac.createBufferSource(); source.buffer = buffers.music; source.connect(gain);
  source.loop = true; source.loopStart = PAD; source.loopEnd = PAD + LOOP; source.start(0, PAD);
}
// An iPhone stays silent until a call comes from a tap (`tap`). A player that was made before
// the first tap may never wake up there, so that tap makes a new one.
export function setSound(want, tap = false) {
  on = want;
  if (!Ctx) return;
  if (tap && ac && !ran) { ac.close().catch(() => {}); ac = source = null; }
  if (!on) { if (ac) { gain.gain.cancelScheduledValues(0); gain.gain.setTargetAtTime(0, ac.currentTime, .04); setTimeout(() => { if (!on) ac.suspend(); }, 250); } return; }
  if (!ac) {
    try { navigator.audioSession.type = 'ambient'; } catch {}
    ac = new Ctx(); const mine = ac; ac.onstatechange = () => { if (mine === ac && ac.state === 'running') ran = true; }; gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination);
  }
  ac.resume().catch(() => {});
  gain.gain.cancelScheduledValues(0); gain.gain.setTargetAtTime(MUSIC, ac.currentTime, .15);
  startMusic(); ready.then(startMusic);
}
// Plays 'cheer' or 'lose' while the music steps back.
export function effect(name) {
  if (!on || !ac || !buffers[name]) return;
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; g.gain.value = .8;
  s.buffer = buffers[name]; s.connect(g); g.connect(ac.destination); s.start();
  gain.gain.cancelScheduledValues(0); gain.gain.setTargetAtTime(MUSIC * .2, t, .08); gain.gain.setTargetAtTime(MUSIC, t + s.buffer.duration - .6, .5);
  last = name;
}
let last = null;
export const soundState = () => ({ state: ac?.state || 'none', playing: !!source && on, last });

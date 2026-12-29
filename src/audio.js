// every sound is synthesised here, so there are no audio files or licences
export const vol = { music: .5, sfx: .7 };
try { Object.assign(vol, JSON.parse(localStorage.getItem('mazeVolume'))); } catch {}
let ctx, music, sfx, noiseBuf, level = 1;
const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
export function setVolume(k, v) {
  vol[k] = v;
  if (ctx) (k === 'music' ? music : sfx).gain.value = v;
  try { localStorage.setItem('mazeVolume', JSON.stringify(vol)); } catch {}
}
function env(src, dur, v, out, at) {
  const g = gain(0, out);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(v, at + Math.min(.02, dur / 4));
  g.gain.exponentialRampToValueAtTime(.001, at + dur);
  src.connect(g); src.start(at); src.stop(at + dur);
}
function tone(f, dur, v = .3, type = 'sine', to = f, delay = 0, out = sfx) {
  const o = ctx.createOscillator(), at = ctx.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(to, at + dur);
  env(o, dur, v, out, at);
}
function noise(dur, f, v = .3, delay = 0) {
  const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), at = ctx.currentTime + delay;
  s.buffer = noiseBuf; s.loop = true; lp.frequency.value = f;
  s.connect(lp);
  env({ connect: g => lp.connect(g), start: t => s.start(t), stop: t => s.stop(t) }, dur, v, sfx, at);
}
const notes = (list, gap, dur, type, v) => list.forEach((f, i) => tone(f, dur, v, type, f, i * gap));
const SFX = {
  step: () => noise(.08, 500, .25),
  appear: () => notes([523, 659, 880], .09, .5, 'sine', .25),
  vanish: () => notes([660, 440, 294], .09, .35, 'sine', .2),
  collect: () => notes([440, 554, 659, 880], .07, .4, 'triangle', .3),
  invisible: () => tone(900, .8, .25, 'sine', 180),
  visible: () => tone(180, .6, .25, 'sine', 900),
  shield: () => notes([220, 330, 440], .04, 1, 'triangle', .25),
  shieldEnd: () => { noise(.4, 3000, .3); tone(440, .4, .2, 'square', 90); },
  fire: () => { noise(.35, 1200, .5); tone(200, .3, .2, 'sawtooth', 60); },
  impact: () => { noise(.7, 700, .6); tone(90, .6, .4, 'sine', 35); },
  enemy: v => tone(70, .15, .5 * v, 'sine', 40),
  growl: v => tone(95, .9, .25 * v, 'sawtooth', 55),
  capture: () => { tone(400, 1.2, .5, 'sawtooth', 40); noise(1, 900, .5); },
  door: () => { tone(60, 1.4, .4, 'sawtooth', 95); noise(1.4, 250, .7); },
  transition: () => notes([196, 247, 294, 392], .18, .9, 'triangle', .3),
  victory: () => notes([392, 494, 587, 784, 587, 784, 988], .22, 1, 'triangle', .3),
};
export const play = (name, v = 1) => ctx?.state === 'running' && SFX[name](v);

export function startAudio(n) {
  level = n;
  const unlock = () => {
    if (ctx) return ctx.resume();
    ctx = new AudioContext();
    music = gain(vol.music, ctx.destination); sfx = gain(vol.sfx, ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const [root, scale, every] = [[55, [220, 262, 330], 2600], [49, [196, 208, 294, 311], 1900], [41, [165, 175, 233, 247], 1300]][level - 1];
    for (const f of [root, root * 1.006, root * 1.5]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(gain(.16, music)); o.start(); }
    setInterval(() => {
      const f = scale[Math.random() * scale.length | 0];
      tone(f, 3, .08, level > 1 ? 'triangle' : 'sine', f * .98, 0, music);
      if (level === 3) tone(root * 2, .25, .3, 'sine', root, .1, music);
    }, every);
  };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock);
}

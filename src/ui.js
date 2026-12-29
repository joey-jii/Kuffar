const css = `body{margin:0;overflow:hidden;background:#000;color:#e4d3a8;font-family:Georgia,serif;touch-action:none;user-select:none;-webkit-user-select:none}
#shade{position:fixed;inset:0;pointer-events:none;background:radial-gradient(circle,transparent 35%,#000d 100%)}
h1{font-family:'Cinzel Decorative',Georgia,serif;text-align:center}label{margin:6px}input{vertical-align:middle}
button{font:inherit;font-size:1.2rem;color:inherit;background:#1c1813cc;border:2px solid #9a7436;border-radius:10px;padding:10px 18px;margin:6px;cursor:pointer}
#over{position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;background:#000c;z-index:3}
.pad{position:fixed;bottom:16px;display:none;gap:6px;z-index:2}.pad button{width:68px;height:68px;margin:0;touch-action:none}
@media(pointer:coarse){.pad{display:flex}}#pause{position:fixed;top:8px;right:8px;z-index:2}`;
import { vol, setVolume } from './audio.js';
export const held = {};
export function setup(onPause) {
  const pad = (side, keys) => `<div class="pad" style="${side}:16px">${keys.map(([k,s]) => `<button data-k="${k}" aria-label="${k}">${s}</button>`).join('')}</div>`;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
  document.body.insertAdjacentHTML('beforeend', '<div id="shade"></div><button id="pause">Pause</button><div id="over"></div>' +
    pad('left', [['left','◀'],['right','▶']]) + pad('right', [['up','▲'],['down','▼']]));
  for (const b of document.querySelectorAll('[data-k]')) {
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); held[b.dataset.k] = true; };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => held[b.dataset.k] = false;
  }
  document.getElementById('pause').onclick = onPause;
}
export function show(title, buttons) {
  const o = document.getElementById('over');
  o.style.display = title ? 'flex' : 'none';
  o.innerHTML = `<h1>${title || ''}</h1>`;
  if (title === 'Paused') for (const [k, name] of [['music', 'Music'], ['sfx', 'Sound effects']]) {
    const row = document.createElement('label');
    row.innerHTML = `${name} <input type="range" min="0" max="1" step="0.05" value="${vol[k]}">`;
    row.lastChild.oninput = e => setVolume(k, +e.target.value);
    o.append(row);
  }
  for (const [label, fn] of buttons || []) {
    const b = document.createElement('button');
    b.textContent = label; b.onclick = fn; o.append(b);
  }
}

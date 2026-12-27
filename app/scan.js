// Reads barcodes: with the camera, from a picture, from a USB or Bluetooth scanner, or typed by hand. What a code means is in codes.js.
// The reader is zxing-wasm, in the folder zxing/. It loads from this app only, and only when somebody scans.
import {toast, icon} from './app.js';
const reads = [], $ = s => document.querySelector(s);
// Pages say what to do with a code: onScan('#ask', (text, typed) => ...). typed: a person typed it and pressed Enter.
export const onScan = (where, fn) => reads.push([where, fn]);
function send(text, typed = false) { text = String(text ?? '').trim(); if (!text) return false; return reads.find(([w]) => $(w))?.[1](text, typed); } // a page can give back words to show under the camera
export const scanButton = (more = '') => `<button type="button" class="fam-btn" data-camera${more}>${icon('scan')}Scan</button>`;

/* A scanner that is a keyboard: it types very fast and ends with Enter. A person never types six letters with less than 45 ms between them. */
const FAST = 45; let keys = '', when = 0, field = null, was = '';
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || !reads.some(([w]) => $(w)) || $('#camera[open]')) return;
  const t = e.target, input = t.matches?.('input,textarea,select'), own = t.matches?.('[data-scan]');
  if (e.key === 'Enter') {
    const text = keys, fast = text.length >= 6 && e.timeStamp - when < FAST * 2; keys = '';
    if (own) { e.preventDefault(); const v = t.value; send(v, !fast); return; }
    if (fast) { e.preventDefault(); e.stopPropagation(); if (field === t && input && 'value' in t && t.type !== 'checkbox') { t.value = was; t.dispatchEvent(new Event('input', {bubbles: true})); } send(text); } // the code went into a wrong field: put back what was there
    return;
  }
  if (e.key.length !== 1) return;
  if (e.timeStamp - when > FAST || field !== t) { keys = ''; field = t; was = input ? t.value : ''; }
  keys += e.key; when = e.timeStamp;
  if (!input && !t.closest?.('dialog') && e.key !== ' ') { const f = $('[data-scan]'); if (f) { f.focus(); f.select?.(); field = f; was = ''; } } // nothing has the focus: the code goes in the scan field
}, true);

/* Camera and pictures */
let reader = null, stream = null, stay = false, last = '', lastAt = 0, turn = 0;
const load = () => reader ??= import('./zxing/reader/index.js').then(async z => { await z.prepareZXingModule({overrides: {locateFile: f => new URL(`./zxing/reader/${f}`, import.meta.url).href}, fireImmediately: true}); return z; }).catch(e => { reader = null; throw e; });
export async function readPicture(blobOrPixels) {
  const z = await load(), found = await z.readBarcodes(blobOrPixels, {formats: [], tryHarder: true, tryRotate: true, tryInvert: true, maxNumberOfSymbols: 4});
  const good = found.filter(b => b.isValid && b.text), b = good.find(b => b.contentType === 'GS1') ?? good[0]; return b?.text ?? null;
}
function box() {
  let d = $('#camera'); if (d) return d;
  d = Object.assign(document.createElement('dialog'), {id: 'camera', className: 'fam-dialog'}); d.setAttribute('aria-labelledby', 'cameraName');
  d.innerHTML = `<div class="fam-dialog-head"><h2 id="cameraName">Scan a code</h2><button type="button" class="fam-btn" data-kind="quiet" data-icon data-off aria-label="Close">${icon('close')}</button></div>
    <div class="lens"><video muted playsinline></video><i></i></div><p id="cameraSay" role="status"></p>
    <form class="scan"><label class="fam-field">Or type the code<input class="fam-input" name="code" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"></label><button class="fam-btn" data-kind="main">Use it</button></form>
    <label class="fam-btn file">${icon('scan')}Read a picture<input type="file" accept="image/*"></label>`;
  document.body.append(d);
  d.querySelector('[data-off]').onclick = cameraOff; d.addEventListener('close', stop);
  d.querySelector('form').onsubmit = e => { e.preventDefault(); const v = e.target.code.value; if (!v.trim()) return; e.target.code.value = ''; hit(v, true); };
  d.querySelector('[type=file]').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; say('Reading the picture'); try { const t = await readPicture(f); if (t) hit(t); else say('There is no code in this picture. Come closer, with good light.'); } catch { say('This picture cannot be read.'); } };
  return d;
}
const say = t => { const p = $('#cameraSay'); if (p) p.textContent = t; };
function hit(text, typed) { if (!typed) { navigator.vibrate?.(60); beep(); } if (stay && !typed) { say(text); const words = send(text); if (typeof words === 'string') say(words); } else { cameraOff(); send(text); } }
let sound = null; function beep() { try { sound ??= new AudioContext(); const o = sound.createOscillator(), g = sound.createGain(); g.gain.value = .06; o.frequency.value = 1500; o.connect(g).connect(sound.destination); o.start(); o.stop(sound.currentTime + .07); } catch {} }
function stop() { turn++; stream?.getTracks().forEach(t => t.stop()); stream = null; const v = $('#camera video'); if (v) v.srcObject = null; }
export function cameraOff() { const d = $('#camera'); if (d?.open) d.close(); else if (stream) stop(); }
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) cameraOff(); });
// many: the camera stays open for the next code, for example when somebody counts.
export async function camera(many = false) {
  const d = box(), v = d.querySelector('video'), mine = ++turn; stay = many; last = ''; d.querySelector('.lens').hidden = true; d.showModal(); say('Starting the camera');
  if (!navigator.mediaDevices?.getUserMedia) return say('The camera needs a safe address that begins with https. Type the code, or read a picture.');
  try {
    const s = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}}, audio: false}); if (mine !== turn || !d.open) return s.getTracks().forEach(t => t.stop());
    stream = s; v.srcObject = s; d.querySelector('.lens').hidden = false; await v.play(); await load(); if (mine !== turn) return; say('Hold the code in the frame.');
  } catch (e) { if (mine === turn) { stop(); d.querySelector('.lens').hidden = true; say(e.name === 'NotAllowedError' ? 'The camera is not allowed. Allow it in the settings of the browser, or type the code.' : e.name === 'NotFoundError' ? 'There is no camera here. Type the code, or read a picture.' : 'The camera does not start. Type the code, or read a picture.'); } return; }
  const c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently: true});
  while (mine === turn) {
    if (v.videoWidth) {
      const k = Math.min(1, 1280 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height);
      const text = await readPicture(x.getImageData(0, 0, c.width, c.height)).catch(() => null), now = performance.now(); if (mine !== turn) return;
      if (text) { if (text !== last || now - lastAt > 1500) { last = text; lastAt = now; hit(text); } else lastAt = now; } // the same code counts again only after it left the picture
    }
    await new Promise(r => setTimeout(r, 120));
  }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-camera]'); if (b) camera(b.dataset.camera === 'many').catch(() => toast('The camera does not start.')); });

/* Makes the QR codes for labels. */
let writer = null;
export async function qr(text) {
  writer ??= import('./zxing/writer/index.js').then(async z => { await z.prepareZXingModule({overrides: {locateFile: f => new URL(`./zxing/writer/${f}`, import.meta.url).href}, fireImmediately: true}); return z; }).catch(e => { writer = null; throw e; });
  const r = await (await writer).writeBarcode(text, {format: 'QRCode', scale: 4, addQuietZones: true}); if (r.error || !r.svg) throw new Error(r.error || 'No code'); const n = /<svg width="(\d+)"/.exec(r.svg)[1];
  return r.svg.slice(r.svg.indexOf('<svg')).replace(/<svg width="\d+" height="\d+"/, `<svg viewBox="0 0 ${n} ${n}" aria-hidden="true"`).replace(/<desc>.*?<\/desc>/s, '');
}

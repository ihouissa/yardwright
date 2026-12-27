// The look: hide buttons, keyboard focus, contrast of the plan's own colours, logos. node tests/looktest.mjs NAME 1440 900
import {execFileSync} from 'child_process';
const S = process.argv[2], [W, H] = [process.argv[3], process.argv[4]], B = process.env.BASE ?? 'http://127.0.0.1:3260', G = process.env.BROWSER_ARGS ?? '--no-sandbox,--ignore-gpu-blocklist,--enable-gpu,--use-gl=angle,--use-angle=vulkan,--enable-features=Vulkan';
const ab = (...a) => { try { return execFileSync('agent-browser', ['--session', S, ...a], {stdio: ['ignore', 'pipe', 'ignore']}).toString().trim(); } catch { return ''; } }, sleep = n => new Promise(r => setTimeout(r, n));
const ev = c => { const r = ab('eval', `(async()=>{const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)],w=n=>new Promise(r=>setTimeout(r,n)),seen=s=>q(s).getClientRects().length>0;return JSON.stringify(await(async()=>{${c}})()??null)})()`); try { return JSON.parse(JSON.parse(r)); } catch { return 'ERR ' + r; } };
let bad = 0; const ok = (n, v) => { if (v !== true) bad++; console.log(v === true ? 'pass' : 'FAIL', S, n, v === true ? '' : JSON.stringify(v)); };
ab('close'); ab('--args', G, 'set', 'viewport', W, H, '1');

const library = (await fetch(B + '/assets.html')).ok; // not every copy has the asset library
for (const [name, path, hide, show, gone, ready] of [['map', '/app.html#/map', '#mapHide', '#mapShow', ['#mapTop', '#mapBar'], '#labels a'], ['viewer', '/', '#panel-hide', '#panel-show', ['#panel'], '#things details'], ['assets', '/assets.html', '#panel-hide', '#panel-show', ['#panel'], '#list button']]) {
  if (name === 'assets' && !library) continue;
  ab('open', B + path); ev(`for(let i=0;i<80&&!q('${ready}');i++)await w(100);q('${hide}').focus()`);
  ab('press', 'Enter');
  ok(name + ': Enter hides the panels, focus goes to the show button', ev(`return ${JSON.stringify(gone)}.every(s=>!seen(s))&&document.activeElement===q('${show}')`));
  if (name === 'map') ok('map: the line about the map data stays', ev(`return seen('#credit')`));
  ab('open', 'about:blank'); ab('open', B + path); ev(`for(let i=0;i<80&&!q('${ready}');i++)await w(100)`);
  ok(name + ': still hidden after a reload', ev(`return !seen('${gone[0]}')&&seen('${show}')`));
  ev(`q('${show}').focus()`); ab('press', 'Enter');
  ok(name + ': the panels come back', ev(`return ${JSON.stringify(gone)}.every(seen)&&document.activeElement===q('${hide}')`));
}
// Tab through each page: the focus must always be on something you can see, with a line round it.
for (const [p, n] of [['app.html#/plan', 16], ['app.html#/boats', 14], ['app.html#/rules', 22], ['app.html#/crew/paint', 8], ['app.html#/boat/B62/costs/s6', 20], ['app.html#/store', 14], ['app.html#/store/stock', 12], ['app.html#/store/thing/p1', 20], ['app.html#/store/in/p1', 16], ['app.html#/store/count', 14], ['app.html#/store/orders', 20], ['app.html#/store/new/5012345678900', 14], ['app.html#/crew/paint/store', 10], ['app.html#/runner', 8], ['app.html#/book', 9], ['app.html#/map', 11], ['', 16]]) {
  ab('open', 'about:blank'); ab('open', `${B}/${p}`); await sleep(p === '' || /map/.test(p) ? 2500 : 500); const wrong = []; let count = 0;
  for (let i = 0; i < n; i++) { ab('press', 'Tab'); const r = ev(`await w(30);const a=document.activeElement;if(a===document.body)return 0;const t=a.matches('.opt input')?a.nextElementSibling:a,s=getComputedStyle(t),b=t.getBoundingClientRect();return [(a.ariaLabel||a.innerText||a.id||a.tagName).slice(0,30),s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2,b.width>0&&b.bottom>0&&b.top<innerHeight&&b.right>0&&b.left<innerWidth]`); if (r === 0) break; count++; if (!r[1] || !r[2]) wrong.push(r); }
  ok(`Tab on ${p || 'viewer'}: ${count} things, focus always seen`, count > 4 && !wrong.length || wrong);
}
const CONTRAST = `const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),L=v=>{const d=document.createElement('i');d.style.color='var('+v+')';q('.fam-shell').append(d);c.fillStyle=getComputedStyle(d).color;d.remove();c.clearRect(0,0,1,1);c.fillRect(0,0,1,1);const [r,g,b]=[...c.getImageData(0,0,1,1).data].map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b},k=(a,b)=>{const [x,y]=[L(a),L(b)].sort((p,q)=>q-p);return +((x+.05)/(y+.05)).toFixed(2)};`;
for (const t of ['light', 'dark']) {
  ab('set', 'media', t); ab('open', 'about:blank'); ab('open', B + '/app.html#/plan'); await sleep(500);
  ok(t + ': words on the plan have 4.5 to 1, bars and marks 3 to 1', ev(`${CONTRAST}const r=[['--on-done','--done',4.5],['--plan-ink','--plan',4.5],['--on-pick','--pick',4.5],['--late','--fam-bg',4.5],['--fam-soft','--fam-bg',4.5],['--done','--plan',3],['--pick','--fam-bg',3],['--wait','--fam-bg',3]].map(([a,b,m])=>[a,b,k(a,b),m]).filter(x=>x[2]<x[3]);return r.length?r:true`));
  ok(t + ': the logo for this theme shows', ev(`const r=[];for(const h of ['#/owner/x1','#/crew/paint','#/book']){location.hash=h;await w(400);const v=qa('.thin .fam-logo img').filter(i=>i.getClientRects().length);r.push(v.length===1&&v[0].naturalWidth>0&&v[0].src.includes('-dark')===${t === 'dark'})}return r.every(Boolean)||r`));
}
ab('set', 'media', 'light');
ok('one font, all pages', ev(`await document.fonts.ready;return getComputedStyle(document.body).fontFamily.includes('Inter')&&document.fonts.check('16px "Inter Variable"')`));
console.log(S, 'errors', ab('errors') || 'none', 'failed', bad); ab('close');
process.exitCode = bad ? 1 : 0;

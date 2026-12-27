// All browser tests, at the size of a computer and of a phone, two at a time. It starts its own server and stops it at the end. node tests/browser.mjs
import {spawn} from 'child_process';
import {existsSync} from 'fs';
import {dirname, join} from 'path';
import {fileURLToPath} from 'url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), app = ['app', 'yard-model'].map(d => join(root, d)).find(d => existsSync(join(d, 'serve.py')));
const port = process.env.TEST_PORT ?? '3291', base = `http://127.0.0.1:${port}`, server = spawn('python3', [join(app, 'serve.py')], {env: {...process.env, HOST: '127.0.0.1', PORT: port}, stdio: 'ignore'});
let up = false; for (let i = 0; i < 50 && !up; i++) { up = await fetch(base + '/app.html').then(r => r.ok, () => false); if (!up) await new Promise(r => setTimeout(r, 100)); }
if (!up) { server.kill(); console.error('The server did not start. Is python3 there, and is the port free?'); process.exit(1); }
const jobs = [['apptest', 1440, 900], ['apptest', 390, 844], ['jobtest', 1440, 900], ['jobtest', 390, 844], ['pricetest', 1440, 900], ['pricetest', 390, 844], ['storetest', 1440, 900], ['storetest', 390, 844], ['scantest', 1440, 900], ['scantest', 390, 844], ['stocktest', 1440, 900], ['stocktest', 390, 844], ['rulestest', 1440, 900], ['rulestest', 390, 844], ['looktest', 1440, 900], ['looktest', 390, 844]]; let bad = 0;
const run = ([name, w, h]) => new Promise(done => {
  let out = ''; const p = spawn('node', [join(root, 'tests', name + '.mjs'), `yardwright-${name}-${w}`, w, h], {env: {...process.env, BASE: base}}); p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  p.on('close', code => { const passed = (out.match(/^pass/gm) ?? []).length, failed = code !== 0 || !passed; bad += failed; console.log(`${failed ? 'FAIL' : 'pass'} ${name} ${w}x${h}: ${passed} checks`); if (failed) console.log(out.split('\n').filter(l => !l.startsWith('pass')).join('\n')); done(); });
});
const lane = async () => { while (jobs.length) await run(jobs.shift()); };
await Promise.all([lane(), lane()]);
server.kill();
process.exit(bad ? 1 : 0);

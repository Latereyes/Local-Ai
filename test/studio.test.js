import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

// «Immagini locali» e «Video locali» finte, con le stesse regole di quelle vere (intestazione, stati, nomi dei campi)
function fakeApp(header, conf, result) {
  const app = { conf, jobs: new Map(), asked: [], polls: 1 };
  app.srv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      const send = (o, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.method === 'POST' && req.headers[header] !== '1') return send({ errore: 'Richiesta non ammessa.' }, 403);
      if (req.url === '/api/config') return send(app.conf);
      if (req.url === '/api/galleria' || req.url === '/api/lavori') return send({});
      if (req.url === '/api/carica') { app.uploaded = body; return send(header === 'x-video' ? { file: '0123456789abcdef.png', w: 1, h: 1 } : { rif: '0123456789abcdef.png' }); }
      if (req.url === '/api/lavoro') {
        const q = JSON.parse(body); app.asked.push(q);
        if (q.frase === 'sbagliata') return send({ errore: 'Non si può.' }, 400);
        const j = { id: 'aaaaaaaaaaaa', stato: 'coda', fase: 'In coda', immagini: [], video: [], n: 0 }; app.jobs.set(j.id, j); return send(j);
      }
      const m = /^\/api\/lavoro\/(\w+)(\/annulla)?$/.exec(req.url);
      if (m) {
        const j = app.jobs.get(m[1]);
        if (m[2]) { app.cancelled = true; return send({ ok: true }); }
        if (++j.n >= app.polls) Object.assign(j, { stato: 'fatto' }, result); else j.stato = 'lavoro';
        return send(j);
      }
      if (/^\/(img|video)\/bbbbbbbbbbbb$/.test(req.url)) return res.end('FILE');
      send({ errore: 'Non trovato.' }, 404);
    });
  });
  return app;
}
const images = fakeApp('x-immagini', { stili: { foto: { nome: 'Foto naturale' } }, formati: { verticale: { nome: 'V', w: 832, h: 1248 }, cinema: { nome: 'C', w: 1664, h: 928 } }, riferimenti: { modifica: { nome: 'M' } } }, { immagini: [{ id: 'bbbbbbbbbbbb', file: 'x.png', w: 832, h: 1248, prompt: 'P' }] });
const video = fakeApp('x-video', { qualita: { buona: {} }, durate: { 5: 124, 6.5: 158, 10: 243 }, formati: { orizzontale: { piccolo: [864, 480] }, verticale: { piccolo: [480, 864] } }, aspetti: {} }, { video: [{ id: 'bbbbbbbbbbbb', file: 'x.mp4', w: 864, h: 480, prompt: 'PV' }] });
for (const a of [images, video]) await new Promise((r) => a.srv.listen(0, '127.0.0.1', r));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'localai-studio-'));
Object.assign(process.env, { DATA_DIR: tmp, WORKSPACE_DIR: path.join(tmp, 'ws'), GPU_ARBITER: '0', COMFY_URL: 'http://127.0.0.1:1', OLLAMA_URL: 'http://127.0.0.1:1', IMMAGINI_URL: `http://127.0.0.1:${images.srv.address().port}`, VIDEO_URL: `http://127.0.0.1:${video.srv.address().port}` });
const studio = await import('../src/studio.js');
const { assignStudio } = await import('../src/chat.js');
const { enqueue } = await import('../src/jobs.js');
const store = await import('../src/store.js');
const { adminUser } = await import('../src/auth.js');
after(() => { for (const a of [images, video]) { a.srv.closeAllConnections(); a.srv.close(); } setTimeout(() => process.exit(), 300).unref(); });

test('stili e formati sono quelli dell\'app in questo momento', async () => {
  assert.deepEqual((await studio.describe('images')).styles.map((s) => s.id), ['foto']);
  images.conf = { ...images.conf, stili: { ...images.conf.stili, nuovo: { nome: 'Stile nuovo' } } };
  await new Promise((r) => setTimeout(r, 5100));
  assert.deepEqual((await studio.describe('images')).styles.map((s) => s.id), ['foto', 'nuovo']);
});

test('immagine: formato più vicino, stile sconosciuto ignorato, errore dell\'app riportato', async () => {
  const [o] = await studio.createImage({ text: 'un gatto', ratio: 16 / 9, style: 'inventato', seed: 5 }, { pollMs: 5 });
  assert.equal(o.id, 'bbbbbbbbbbbb');
  assert.deepEqual(images.asked.at(-1), { azione: 'crea', frase: 'un gatto', quante: 1, formato: 'cinema', seed: 5 });
  await assert.rejects(studio.createImage({ text: 'sbagliata' }), /Non si può/);
  assert.equal(String(await studio.fetchFile('images', o.id)), 'FILE');
});

test('video: durata e formato più vicini, primo fotogramma caricato, annullamento passato all\'app', async () => {
  await studio.createVideo({ text: 'corre', seconds: 9, ratio: 9 / 16, first: Buffer.from('foto') }, { pollMs: 5 });
  const q = video.asked.at(-1);
  assert.deepEqual([q.durata, q.formato, q.primo, String(video.uploaded)], ['10', 'verticale', '0123456789abcdef.png', 'foto']);
  video.polls = 1e9;
  const ac = new AbortController();
  const p = studio.createVideo({ text: 'x' }, { pollMs: 5, signal: ac.signal });
  setTimeout(() => ac.abort(), 60);
  await assert.rejects(p, (e) => e.aborted);
  assert.ok(video.cancelled);
  video.polls = 1;
});

test('chat: le foto nuove vanno a Immagini locali, un modello scelto a mano resta ai workflow interni', async () => {
  const conv = store.create(adminUser().id);
  const md = { id: 'm1', type: 'image', mode: 'text2img', description: 'un faro', width: 832, height: 1248, seed: 1, status: 'engineering' };
  const msg = { id: 'x', role: 'assistant', content: '', media: [md] };
  conv.messages.push(msg);
  await assignStudio(conv, [md], { imageModel: 'krea2-real' }, 'faro');
  assert.equal(md.studio, undefined);
  await assignStudio(conv, [md], { imageModel: 'auto' }, 'faro');
  assert.equal(md.studio, 'images');
  await enqueue(conv, msg, md);
  assert.equal(md.status, 'done', md.error);
  assert.equal(fs.readFileSync(path.join(tmp, 'media', md.file), 'utf8'), 'FILE');
  // la correzione di quella foto torna all'app che l'ha creata; una foto allegata no
  const fix = { id: 'm2', type: 'image', mode: 'edit', sourceFile: md.file, description: 'più luce' };
  const other = { id: 'm3', type: 'image', mode: 'edit', sourceFile: 'u/up-1.jpg', description: 'x' };
  await assignStudio(conv, [fix, other], {}, 'x');
  assert.deepEqual([fix.studioFix, other.studio], ['bbbbbbbbbbbb', undefined]);
});

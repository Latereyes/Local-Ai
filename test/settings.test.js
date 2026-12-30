import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'set-'));
process.env.DATA_DIR = dir;
for (const k of ['OLLAMA_URL', 'COMFY_URL', 'OLLAMA_MODEL', 'ORCHESTRATOR_MODEL']) delete process.env[k];
fs.writeFileSync(path.join(dir, 'impostazioni.json'), JSON.stringify({ ollamaUrl: 'ftp://x', codeModel: 'mio-coder', altro: 1 }));
const { default: config } = await import('../src/config.js');
const settings = await import('../src/settings.js');
const ollama = await import('../src/ollama.js');

const fake = (n) => http.createServer((q, r) => { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(q.url === '/api/version' ? { version: `0.${n}` } : q.url === '/api/show' ? { parameters: `num_ctx ${n}` } : {})); });
const a = fake(1000), b = fake(2000);
await Promise.all([a, b].map((s) => new Promise((ok) => s.listen(0, '127.0.0.1', ok))));
const at = (s) => `http://127.0.0.1:${s.address().port}`;
after(() => { a.close(); b.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('all\'avvio valgono le scelte salvate; un campo guasto si ignora', () => {
  assert.deepEqual([config.projects.models.code, config.projects.models.page, config.workspace.model], ['mio-coder', 'mio-coder', 'mio-coder']);
  assert.equal(config.ollama.url, 'http://127.0.0.1:11434');
});

test('un indirizzo nuovo vale subito, senza riavvio', async () => {
  settings.bus.on('changed', (keys) => { if (keys.includes('ollamaUrl')) ollama.forget(); });
  settings.save({ ollamaUrl: `${at(a)}/` });
  assert.equal(await ollama.contextSize('m'), 1000);
  settings.save({ ollamaUrl: at(b) });
  assert.equal(await ollama.contextSize('m'), 2000);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'impostazioni.json'))).ollamaUrl, at(b));
});

test('nome del PC senza porta, campo vuoto e valori sbagliati', () => {
  assert.equal(settings.save({ comfyUrl: 'latereyes-pc' }).values.comfyUrl, 'http://latereyes-pc:8188');
  assert.equal(settings.save({ comfyUrl: '' }).values.comfyUrl, 'http://127.0.0.1:8188');
  assert.equal(settings.save({ longModel: '' }).values.longModel, '');
  assert.notEqual(settings.save({ longModel: null }).values.longModel, '');
  assert.throws(() => settings.save({ comfyUrl: 'file:///c:/x', slots: 2 }), /ComfyUI/);
  assert.throws(() => settings.save({ slots: 99 }), /da 1 a 8/);
  assert.equal(config.agents.slots, 1);
});

test('la prova riconosce il programma giusto', async () => {
  assert.deepEqual(await settings.probe('ollamaUrl', at(a)), { ok: true, text: 'Ollama 0.1000', url: at(a) });
  assert.match((await settings.probe('comfyUrl', at(a))).text, /altro programma/);
  assert.equal((await settings.probe('ollamaUrl', 'http://127.0.0.1:1')).ok, false);
});

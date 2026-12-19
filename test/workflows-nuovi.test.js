import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGraph } from '../src/workflows.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (id) => ({ id, ...JSON.parse(fs.readFileSync(path.join(root, 'workflows', id, 'manifest.json'), 'utf8')), graph: JSON.parse(fs.readFileSync(path.join(root, 'workflows', id, 'workflow.json'), 'utf8')) });
const of = (g, type) => Object.entries(g).filter(([, n]) => n.class_type === type);
const refsOk = (g) => { for (const [id, n] of Object.entries(g)) for (const v of Object.values(n.inputs || {})) if (Array.isArray(v)) assert.ok(g[v[0]], `${id} → ${v[0]} mancante`); };

test('video MiniMax: niente LoRA NSFW, turbo 0.5 e 12 passi (come i video normali di ChatBz dal 2026-10-15)', () => {
  for (const id of ['minimax-h3-t2v', 'minimax-h3-i2v']) {
    const w = load(id);
    const loras = of(w.graph, 'LoraLoaderModelOnly').map(([, n]) => n.inputs.lora_name);
    assert.ok(!loras.some((f) => /unlocked|mystic|nsfw/i.test(f)), `${id}: ${loras}`);
    assert.ok(!(w.requires || []).some((r) => /unlocked|mystic|nsfw/i.test(r.file)));
    assert.equal(of(w.graph, 'LoraLoaderModelOnly').find(([, n]) => /turbo/.test(n.inputs.lora_name))[1].inputs.strength_model, 0.5);
    assert.equal(of(w.graph, 'BasicScheduler')[0][1].inputs.steps, 12);
    refsOk(buildGraph(w, { prompt: 'p', seed: 1, width: 480, height: 864, frames: 124, image: 'a.png' }));
  }
});

test('image to video: la seconda immagine diventa l\'ultimo fotogramma, senza si stacca tutto', () => {
  const w = load('minimax-h3-i2v');
  const one = buildGraph(w, { prompt: 'p', seed: 1, frames: 124, image: 'a.png' });
  refsOk(one);
  assert.equal(of(one, 'LoadImage').length, 1);
  assert.equal(of(one, 'ImageScale').length, 0);
  assert.equal(of(one, 'MiniMaxH3ImageToVideo')[0][1].inputs.last_frame, undefined);
  const two = buildGraph(w, { prompt: 'p', seed: 1, frames: 124, image: 'a.png', image2: 'b.png' });
  refsOk(two);
  const [sid] = of(two, 'ImageScale')[0];
  assert.deepEqual(of(two, 'MiniMaxH3ImageToVideo')[0][1].inputs.last_frame, [sid, 0]);
});

test('Flux.2 Klein: testo → immagine con prompt, misure e seed; versione Real con la LoRA Lenovo', () => {
  for (const id of ['flux2-klein', 'flux2-klein-real']) {
    const g = buildGraph(load(id), { prompt: 'a red fox', seed: 7, width: 832, height: 1216 });
    refsOk(g);
    assert.equal(of(g, 'CLIPTextEncode')[0][1].inputs.text, 'a red fox');
    assert.equal(of(g, 'EmptyFlux2LatentImage')[0][1].inputs.width, 832);
    assert.equal(of(g, 'Flux2Scheduler')[0][1].inputs.height, 1216);
    assert.equal(of(g, 'RandomNoise')[0][1].inputs.noise_seed, 7);
    assert.equal(of(g, 'LoraLoaderModelOnly').length, id === 'flux2-klein-real' ? 1 : 0);
  }
});

test('Flux.2 Klein modifica: con 1, 2 o 3 immagini la catena dei riferimenti resta collegata', () => {
  const w = load('flux2-klein-edit');
  for (const extra of [{}, { image2: 'b.png' }, { image2: 'b.png', image3: 'c.png' }]) {
    const g = buildGraph(w, { prompt: 'p', seed: 1, width: 1024, height: 1024, image: 'a.png', ...extra });
    refsOk(g);
    const n = 1 + Object.keys(extra).length;
    assert.equal(of(g, 'LoadImage').length, n);
    assert.equal(of(g, 'VAEEncode').length, n);
    assert.equal(of(g, 'ReferenceLatent').length, 2 * n);
    // dal guider si risale ai riferimenti fino al prompt, passando da tutti
    const guider = of(g, 'CFGGuider')[0][1];
    for (const side of ['positive', 'negative']) {
      let id = guider.inputs[side][0], hops = 0;
      while (g[id].class_type === 'ReferenceLatent') { id = g[id].inputs.conditioning[0]; hops++; }
      assert.equal(hops, n, `${side} con ${n} immagini`);
      assert.equal(g[id].class_type, side === 'positive' ? 'CLIPTextEncode' : 'ConditioningZeroOut');
    }
  }
});

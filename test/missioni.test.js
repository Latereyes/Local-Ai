import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';

// Ollama finto: recita la parte dell'orchestratore (JSON) e degli agenti (strumenti) secondo un copione
const script = { json: [], agents: {}, seen: [] };
let working = 0, maxWorking = 0;
const fake = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', async () => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    if (req.url === '/api/show') return res.end(JSON.stringify({ capabilities: ['completion', 'tools'], parameters: 'num_ctx 32768' }));
    if (req.url === '/api/tags' || req.url === '/api/ps') return res.end(JSON.stringify({ models: [] }));
    if (req.url !== '/api/chat') return res.end('{"version":"0"}');
    const j = JSON.parse(body);
    working += 1; maxWorking = Math.max(maxWorking, working);
    await new Promise((r) => setTimeout(r, 15));
    working -= 1;
    if (j.stream === false) {
      script.seen.push(j.messages.at(-1).content);
      return res.end(JSON.stringify({ message: { role: 'assistant', content: JSON.stringify(script.json.shift() || { say: 'Fine copione', done: true }) } }));
    }
    const name = /You are «(.+?)»/.exec(j.messages[0].content)[1];
    const next = script.agents[name]?.shift();
    const calls = typeof next === 'function' ? next(j.messages) : next;
    res.end(`${JSON.stringify({ message: { role: 'assistant', content: '', tool_calls: (calls || [['finish', { report: 'fine' }]]).map(([n, a]) => ({ function: { name: n, arguments: a } })) }, done: true, done_reason: 'stop', eval_count: 5 })}\n`);
  });
});
await new Promise((r) => fake.listen(0, '127.0.0.1', r));
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'localai-missioni-')));
Object.assign(process.env, { DATA_DIR: path.join(tmp, 'data'), WORKSPACE_DIR: path.join(tmp, 'ws'), OLLAMA_URL: `http://127.0.0.1:${fake.address().port}`, GPU_ARBITER: '0', COMFY_URL: 'http://127.0.0.1:1', STUDIO: '0', PDF_BROWSER: '' });
const missions = await import('../src/agents/missions.js');
const { adminUser, listUsers } = await import('../src/auth.js');
const { compact } = await import('../src/agents/agent.js');
const user = adminUser();
after(() => { fake.closeAllConnections(); fake.close(); setTimeout(() => process.exit(), 300).unref(); });

const until = async (fn, what) => { for (let i = 0; i < 400; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 25)); } throw new Error(`non è successo: ${what}`); };
const option = (title, unusual) => ({ title, how: 'così', pro: 'p', con: 'c', unusual });
const ideas = { title: 'Prova', understanding: 'Capito', simple: false, options: [option('Diretta', false), option('Riuso', false), option('Strana', true)] };
const agent = (name, extra = {}) => ({ name, title: `Lavoro ${name}`, kind: 'text', task: 'do it', after: [], files: [], ...extra });
const step = (extra) => ({ look: [], say: '', start: [], message: [], stop: [], rethink: false, ask: '', done: false, ...extra });
const folder = (name, files = {}) => { const d = path.join(tmp, name); fs.mkdirSync(d); for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(d, f), t); return d; };

test('propone strade, aspetta la scelta, poi più agenti lavorano separati e i risultati si uniscono', async () => {
  const dir = folder('uno', { 'base.txt': 'riga uno\nriga due\n' });
  // un repository dell'utente nella cartella non va toccato
  execFileSync('git', ['init', '-q'], { cwd: dir });
  const gitBefore = fs.readdirSync(path.join(dir, '.git')).sort().join();
  script.json = [ideas, { best: 3, why: 'è meglio' }, step({ say: 'Parto', start: [agent('A'), agent('B'), agent('C', { after: ['A', 'B'] })] }), step({ say: 'Fatto', done: true })];
  script.agents = {
    A: [[['write_file', { path: 'a.txt', content: 'da A' }]], () => { assert.ok(!fs.existsSync(path.join(dir, 'a.txt')), 'A scrive solo nella sua copia finché non ha finito'); return [['finish', { report: 'ho fatto A' }]]; }],
    B: [[['write_file', { path: 'b.txt', content: 'da B' }]], [['finish', { report: 'ho fatto B', better_idea: 'si può fare senza C' }]]],
    C: [(msgs) => { assert.match(msgs[1].content, /ho fatto A/); return [['read_file', { path: 'a.txt' }], ['read_file', { path: 'b.txt' }]]; },
      (msgs) => { assert.match(msgs.filter((x) => x.role === 'tool').map((x) => x.content).join(), /da A[\s\S]*da B/); return [['write_file', { path: 'c.txt', content: 'insieme' }]]; }],
  };
  const m = await missions.create(user, { goal: 'Fai la prova', folder: dir });
  await until(() => m.status === 'choice', 'la scelta');
  assert.equal(m.messages.at(-1).best, 2);
  missions.choose(m, 2);
  await until(() => m.status === 'done', 'la fine');
  assert.deepEqual(m.agents.map((a) => a.status), ['done', 'done', 'done']);
  assert.deepEqual(['a.txt', 'b.txt', 'c.txt'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')), ['da A', 'da B', 'insieme']);
  assert.match(script.seen.at(-1), /si può fare senza C/, 'l\'orchestratore legge le idee degli agenti');
  assert.equal(maxWorking, 1, 'un modello alla volta sulla GPU');
  assert.equal(fs.readdirSync(path.join(dir, '.git')).sort().join(), gitBefore, 'il .git dell\'utente resta intatto');
  // annulla tutto, poi annulla l'annullamento
  await missions.restore(m, 'start');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['.git', 'base.txt']);
  await missions.undoRestore(m, m.messages.at(-1).id);
  assert.ok(fs.existsSync(path.join(dir, 'c.txt')));
});

test('due agenti cambiano la stessa riga: il conflitto torna al secondo e la cartella resta pulita', async () => {
  const dir = folder('due', { 'x.txt': 'originale\n' });
  script.json = [{ ...ideas, simple: true }, step({ start: [agent('Uno'), agent('Due')] }), step({ say: 'ok', done: true })];
  const edit = (t) => [['read_file', { path: 'x.txt' }], ['edit_file', { path: 'x.txt', old_text: 'originale', new_text: t }]];
  let conflict = false;
  const solve = (msgs) => {
    if (!/Merge conflict/.test(msgs.at(-1).content)) return [['finish', { report: 'fatto' }]];
    conflict = true;
    assert.doesNotMatch(fs.readFileSync(path.join(dir, 'x.txt'), 'utf8'), /<<<</);
    return [['read_file', { path: 'x.txt' }], ['write_file', { path: 'x.txt', content: 'uno e due\n' }], ['finish', { report: 'unito' }]];
  };
  script.agents = { Uno: [edit('uno'), solve, solve], Due: [edit('due'), solve, solve] };
  const m = await missions.create(user, { goal: 'Conflitto', folder: dir });
  await until(() => m.status === 'done', 'la fine');
  assert.ok(conflict);
  assert.equal(fs.readFileSync(path.join(dir, 'x.txt'), 'utf8'), 'uno e due\n');
});

test('un comando insolito aspetta l\'approvazione; il rifiuto torna all\'agente', async () => {
  const dir = folder('tre');
  script.json = [{ ...ideas, simple: true }, step({ start: [agent('Cmd')] }), step({ done: true, say: 'ok' })];
  let told = '';
  script.agents = { Cmd: [[['run_command', { command: 'curl http://esempio.test > f.txt' }]], (msgs) => { told = msgs.at(-1).content; return [['write_file', { path: 'z.txt', content: 'z' }], ['finish', { report: 'ok' }]]; }] };
  const m = await missions.create(user, { goal: 'Comando', folder: dir });
  await until(() => m.approvals.length, 'la richiesta');
  assert.equal(m.agents[0].status, 'approval');
  missions.answerApproval(m, m.approvals[0].id, { approve: false });
  await until(() => m.status === 'done', 'la fine');
  assert.match(told, /refused/);
  assert.ok(!fs.existsSync(path.join(dir, 'f.txt')));
});

test('pausa e ripresa: l\'agente continua con la sua conversazione', async () => {
  const dir = folder('quattro');
  script.json = [{ ...ideas, simple: true }, step({ start: [agent('P')] }), step({ done: true, say: 'ok' })];
  let m;
  script.agents = { P: [[['write_file', { path: 'p.txt', content: 'p' }]], () => { missions.pause(m); return [['finish', { report: 'x' }]]; }, (msgs) => { assert.match(JSON.stringify(msgs), /p\.txt/); return [['finish', { report: 'ripreso' }]]; }] };
  m = await missions.create(user, { goal: 'Pausa', folder: dir });
  await until(() => m.status === 'paused' && m.agents[0]?.status === 'queued', 'la pausa');
  missions.resume(m);
  await until(() => m.status === 'done', 'la fine');
  assert.equal(m.agents[0].report, 'ripreso');
  assert.ok(fs.existsSync(path.join(dir, 'p.txt')));
});

test('un agente che non cambia niente non passa, e l\'orchestratore lo viene a sapere', async () => {
  const dir = folder('cinque');
  script.json = [{ ...ideas, simple: true }, step({ start: [agent('Pigro')] }), step({ ask: 'Come faccio?' })];
  script.agents = { Pigro: Array.from({ length: 5 }, () => [['finish', { report: 'tutto fatto!' }]]) };
  const m = await missions.create(user, { goal: 'Pigrizia', folder: dir });
  await until(() => m.status === 'waiting', 'la domanda');
  assert.equal(m.agents[0].status, 'failed');
  assert.match(script.seen.at(-1), /Pigro» failed/);
});

test('cartelle troppo ampie, di sistema o di altri si rifiutano', () => {
  const other = listUsers().find((u) => u.role !== 'admin');
  for (const d of ['/', os.homedir(), process.env.DATA_DIR, tmp]) assert.throws(() => missions.checkFolder(user, d), missions.MissionError, d);
  assert.throws(() => missions.checkFolder(other, path.join(tmp, 'uno')), /tua cartella/);
  assert.ok(missions.checkFolder(user, path.join(tmp, 'nuova')).endsWith('nuova'));
});

test('contesto pieno: i giri vecchi spariscono interi, senza segnaposti nei contenuti', () => {
  const convo = [{ role: 'system', content: 's' }, { role: 'user', content: 'compito' }];
  for (let i = 0; i < 30; i++) convo.push({ role: 'assistant', content: '', tool_calls: [{ function: { name: 'write_file', arguments: { path: `f${i}.js`, content: 'x'.repeat(2000) } } }] }, { role: 'tool', tool_name: 'write_file', content: 'ok' });
  const c = compact(convo, 5000);
  assert.ok(JSON.stringify(c).length < JSON.stringify(convo).length / 2);
  assert.match(c[2].content, /write_file f0\.js/);
  c.forEach((x, i) => { if (x.role === 'tool') assert.ok(['assistant', 'tool'].includes(c[i - 1].role)); });
  assert.match(compact([...c, ...convo.slice(2)], 5000)[2].content, /f0\.js/, 'il riassunto si porta dietro quello di prima');
});

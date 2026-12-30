import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import config from '../config.js';
import * as projects from '../projects.js';
import * as memory from '../memory.js';

import { userRoot, folderName } from '../workspace.js';
import { getUser } from '../auth.js';
import { Repo, tooBig } from './repo.js';
import { work } from './agent.js';
import { mediaAvailable } from './tools.js';
import * as orchestrator from './orchestrator.js';
import { isServiceError } from '../runner.js';

const OLLAMA_DOWN = 'Ollama non risponde. Accendilo e premi Riprendi: si riparte da qui.';

/**
 * Missioni: un obiettivo, una cartella, un orchestratore e i suoi agenti.
 * Stati: thinking (l'orchestratore ragiona), choice (aspetta la strada), working, waiting (aspetta l'utente), paused, done, error.
 * Tutto si salva su disco: dopo un riavvio la missione resta in pausa e riprende da dov'era.
 */
export const bus = new EventEmitter();
bus.setMaxListeners(100);

const all = new Map();       // id → missione
const live = new Map();      // id → { stop: AbortController, agents: Map(id → AbortController), approvals: Map, events: [], busy }
const file = (id) => path.join(config.paths.missions, `${id}.json`);
const convoFile = (m, a) => path.join(config.paths.missions, 'conversazioni', `${m.id}-${a.id}.json`);
const ACTIVE = new Set(['waiting', 'queued', 'working', 'checking', 'merging', 'approval']);
const RUNNING = new Set(['queued', 'working', 'checking', 'merging', 'approval']);
export class MissionError extends Error { status = 400; }

const runtime = (m) => {
  if (!live.has(m.id)) live.set(m.id, { stop: new AbortController(), agents: new Map(), approvals: new Map(), events: [], busy: false });
  return live.get(m.id);
};

// ---- Salvataggio ed eventi ----
const timers = new Map();
const writes = new Map();
function write(m) {
  const next = (writes.get(m.id) || Promise.resolve()).then(async () => {
    if (!all.has(m.id)) return;
    await fsp.mkdir(config.paths.missions, { recursive: true });
    await fsp.writeFile(`${file(m.id)}.tmp`, JSON.stringify(m));
    await fsp.rename(`${file(m.id)}.tmp`, file(m.id));
  }).catch((e) => console.error('[missioni] salvataggio:', e.message));
  writes.set(m.id, next);
  return next;
}
/** Segna la missione come cambiata: l'interfaccia la riceve e il disco la salva, al massimo ogni 250 ms. */
export function save(m) {
  m.updatedAt = Date.now();
  if (timers.has(m.id)) return;
  timers.set(m.id, setTimeout(() => { timers.delete(m.id); if (all.has(m.id)) { bus.emit('mission', m); write(m); } }, 250));
}
function say(m, from, text, extra = {}) {
  const x = { id: randomUUID().slice(0, 8), from, text, at: Date.now(), ...extra };
  m.messages.push(x);
  save(m);
  return x;
}
const notify = (m, title, body, level = 'info') => projects.notify({ ownerId: m.ownerId, id: `missione-${m.id}`, name: m.title }, { title, body, level });
const setStatus = (m, status) => { m.status = status; m.phase = null; save(m); };

function load() {
  let names = [];
  try { names = fs.readdirSync(config.paths.missions).filter((f) => f.endsWith('.json')); } catch {}
  for (const n of names) {
    try {
      const m = JSON.parse(fs.readFileSync(path.join(config.paths.missions, n), 'utf8'));
      if (['thinking', 'working'].includes(m.status)) {
        m.resumeAs = m.status; m.status = 'paused';
        for (const a of m.agents) if (RUNNING.has(a.status)) a.status = 'queued';
        m.messages.push({ id: randomUUID().slice(0, 8), from: 'system', text: 'LocalAI si è riavviato: la missione è in pausa. Premi Riprendi per continuare da dov\'era.', at: Date.now() });
      }
      m.approvals = [];
      all.set(m.id, m);
    } catch (e) { console.warn(`[missioni] ${n} illeggibile: ${e.message}`); }
  }
}
load();

// ---- Lettura ----
export const summary = (m) => ({ id: m.id, title: m.title, status: m.status, folder: m.folder, updatedAt: m.updatedAt, createdAt: m.createdAt, agents: m.agents.map((a) => ({ name: a.name, status: a.status })), approvals: m.approvals.length });
export const list = (ownerId) => [...all.values()].filter((m) => m.ownerId === ownerId).sort((a, b) => b.updatedAt - a.updatedAt).map(summary);
export function get(ownerId, id) {
  const m = all.get(String(id));
  if (!m || m.ownerId !== ownerId) throw Object.assign(new MissionError('Missione non trovata'), { status: 404 });
  return m;
}
const agentOf = (m, key) => m.agents.find((a) => a.id === key) || m.agents.findLast((a) => a.name.toLowerCase() === String(key).trim().toLowerCase());

// ---- Cartelle ----
/** Cartella valida per una missione: dentro lo spazio dell'utente, oppure ovunque sul PC per l'amministratore. */
export function checkFolder(user, folder, name) {
  if (!folder) {
    const base = folderName(name) || `missione-${Date.now().toString(36)}`;
    const root = userRoot({ username: user.username });
    let dir = path.join(root, base);
    for (let i = 2; fs.existsSync(dir) && fs.readdirSync(dir).length; i++) dir = path.join(root, `${base}-${i}`);
    return dir;
  }
  if (!path.isAbsolute(folder)) throw new MissionError('Serve il percorso completo della cartella');
  let dir = path.resolve(folder);
  if (fs.existsSync(dir)) { dir = fs.realpathSync(dir); if (!fs.statSync(dir).isDirectory()) throw new MissionError('Il percorso scelto è un file, non una cartella'); }
  else if (!fs.existsSync(path.dirname(dir))) throw new MissionError(`La cartella «${path.dirname(dir)}» non esiste`);
  const inside = (a, b) => { const r = path.relative(b, a); return !r || (!r.startsWith('..') && !path.isAbsolute(r)); };
  if (user.role !== 'admin' && !inside(dir, fs.realpathSync(userRoot({ username: user.username })))) throw new MissionError('Puoi lavorare solo nella tua cartella di lavoro');
  const forbidden = [config.paths.data, process.env.SystemRoot, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.APPDATA].filter(Boolean).map((x) => path.resolve(x));
  if (dir === path.parse(dir).root || inside(os.homedir(), dir) || inside(config.paths.data, dir) || forbidden.some((f) => inside(dir, f))) {
    throw new MissionError('Questa cartella è troppo ampia o di sistema: scegli la cartella del progetto');
  }
  return dir;
}

// ---- Ciclo della missione ----
export async function create(user, { goal, folder, name, auto = false }) {
  goal = String(goal || '').trim();
  if (!goal) throw new MissionError('Scrivi l\'obiettivo');
  const dir = checkFolder(user, folder, name || goal.split(/\s+/).slice(0, 5).join(' '));
  if (fs.existsSync(dir)) { const why = await tooBig(dir); if (why) throw new MissionError(why[0].toUpperCase() + why.slice(1)); }
  const now = Date.now();
  const m = { id: randomUUID(), ownerId: user.id, title: name || goal.replace(/\s+/g, ' ').slice(0, 60), goal: goal.slice(0, 12000), folder: dir, auto: !!auto, status: 'thinking', phase: null, approach: '', messages: [], agents: [], approvals: [], allowed: [], reviews: 0, start: null, createdAt: now, updatedAt: now };
  m.start = await new Repo(dir).snapshot('Prima della missione');
  all.set(m.id, m);
  say(m, 'user', goal);
  push(m, { type: 'ideas' });
  return m;
}

/** Eventi in coda per l'orchestratore: uno alla volta, così non decide due cose insieme. */
function push(m, event) {
  const rt = runtime(m);
  rt.events.push(event);
  pump(m);
}
async function pump(m) {
  const rt = runtime(m);
  if (rt.busy || m.status === 'paused') return;
  rt.busy = true;
  try {
    while (rt.events.length && m.status !== 'paused' && all.has(m.id)) {
      const e = rt.events.shift();
      m.pending = e;                       // se LocalAI si chiude qui, alla ripresa si rifà questo passo
      try { await (e.type === 'ideas' ? think(m, e) : react(m, e)); m.pending = null; }
      catch (err) {
        if (err.aborted || rt.stop.signal.aborted) break;
        m.pending = null;
        console.error('[missioni]', err.message);
        say(m, 'system', isServiceError(err.message) ? OLLAMA_DOWN : `L'orchestratore si è fermato: ${err.message}`);
        m.pending = e;
        setStatus(m, m.agents.some((a) => RUNNING.has(a.status)) ? 'working' : 'error');
        notify(m, 'serve un\'occhiata', err.message, 'warn');
      }
    }
  } finally { rt.busy = false; save(m); }
}

async function brain() {
  if (config.agents.orchestratorModel) return config.agents.orchestratorModel;
  return projects.modelFor('read');
}
const ownerOf = (m) => { const u = getUser(m.ownerId); if (!u) throw new Error('L\'utente della missione non esiste più'); return u; };
const folderUser = (m) => ({ ...ownerOf(m), root: m.folder });
const notesFor = (m) => { try { return memory.pack(m.ownerId, m.goal).text; } catch { return ''; } };
async function mediaNote() {
  const x = await mediaAvailable().catch(() => ({}));
  const have = [x.images && `images (${x.images.styles.length} styles, any subject)`, x.video && `short videos with sound (up to ${Math.max(...x.video.durations)} s, slow)`, x.audio && 'music and sound effects'].filter(Boolean);
  return have.length ? `The agents can also create, on this PC and for free: ${have.join('; ')}. Consider it when it makes the result better.` : '';
}
const phase = (m, text) => { m.phase = text; save(m); };

async function think(m, { focus = '' }) {
  const rt = runtime(m);
  const { signal } = rt.stop;
  setStatus(m, 'thinking');
  phase(m, 'Aspetto il turno sulla GPU');
  const [model, media] = await Promise.all([brain(), mediaNote()]);
  const r = await orchestrator.ideas(m, { user: folderUser(m), model, signal, notes: notesFor(m), media, focus, onStart: () => phase(m, 'Cerco strade diverse per arrivarci') });
  if (r.title && !focus) m.title = String(r.title).slice(0, 60);
  if (r.simple) {
    m.approach = `${r.options[0].title}: ${r.options[0].how}`;
    rt.events.unshift({ type: 'approach', text: 'The goal is simple and the approach is set. Start the work.' });
    return;
  }
  say(m, 'orchestrator', r.understanding, { options: r.options, best: r.best, why: r.why });
  if (m.auto) return choose(m, r.best, '', { internal: true });
  setStatus(m, 'choice');
  notify(m, 'scegli la strada', r.options.map((o) => o.title).join(' · '));
}

/** L'utente (o l'orchestratore, in automatico) sceglie una strada. */
export function choose(m, index, note = '', { internal = false } = {}) {
  const x = m.messages.findLast((y) => y.options);
  const o = x?.options[index];
  if (!o) throw new MissionError('Strada non trovata');
  if (!internal && m.status !== 'choice') throw new MissionError('La strada è già stata scelta: scrivi all\'orchestratore per cambiarla');
  x.chosen = index;
  m.approach = `${o.title}: ${o.how}${note ? `\nUser's note: ${note}` : ''}`;
  if (!internal) say(m, 'user', `${o.title}${note ? `. ${note}` : ''}`);
  m.reviews = 0;
  const event = { type: 'approach', text: `${internal ? 'You picked' : 'The user picked'} the approach «${o.title}».${note ? ` Their note: ${note}` : ''} Start the work.` };
  if (internal) { runtime(m).events.unshift(event); return; }
  setStatus(m, 'thinking');
  push(m, event);
}

const diffOf = (m) => async (key) => {
  const a = agentOf(m, key);
  if (!a) throw new Error('unknown agent');
  const repo = new Repo(m.folder);
  return a.merged ? (await repo.diff(a.merged.before, a.merged.commit)).text : repo.treeDiff(a.id, a.from);
};

async function react(m, e) {
  const rt = runtime(m);
  const { signal } = rt.stop;
  if (!m.agents.some((a) => RUNNING.has(a.status))) setStatus(m, 'thinking');
  const [model, media] = await Promise.all([brain(), mediaNote()]);
  const d = await orchestrator.decide(m, e.text, {
    user: folderUser(m), model, signal, urgent: e.type !== 'review', media, notes: notesFor(m), diffOf: diffOf(m),
    onStart: () => phase(m, 'Decido il prossimo passo'),
    onLook: (l) => phase(m, `Guardo ${l.what}`),
  });
  m.phase = null;
  if (d.say) say(m, 'orchestrator', d.say);
  if (d.rethink) {
    for (const a of m.agents) if (ACTIVE.has(a.status)) stopAgent(m, a);
    rt.events.unshift({ type: 'ideas', focus: `${e.text}\n${m.agents.filter((a) => a.error).map((a) => `${a.name}: ${a.error}`).join('\n')}` });
    return;
  }
  for (const key of d.stop) { const a = agentOf(m, key); if (a && ACTIVE.has(a.status)) stopAgent(m, a); }
  for (const x of d.message) { const a = agentOf(m, x.agent); if (a && ACTIVE.has(a.status)) a.inbox.push({ from: 'orchestrator', text: x.text, at: Date.now() }); }
  if (m.agents.length + d.start.length > config.agents.maxAgents) {
    d.start = [];
    say(m, 'system', `Raggiunto il limite di ${config.agents.maxAgents} agenti per missione.`);
  }
  if (!m.approach && d.start.length) m.approach = e.text.slice(0, 3000);   // strada scelta a parole
  await hire(m, d.start);
  if (d.ask) say(m, 'orchestrator', d.ask, { question: true });
  runReady(m);

  if (m.agents.some((a) => ACTIVE.has(a.status))) return setStatus(m, 'working');
  if (d.done && !d.ask) {
    setStatus(m, 'done');
    notify(m, 'missione finita', d.say || m.title, 'ok');
  } else {
    if (!d.say && !d.ask) say(m, 'orchestrator', 'Mi fermo qui: dimmi come vuoi andare avanti.');
    setStatus(m, 'waiting');
    notify(m, 'aspetta te', d.ask || d.say || 'Dimmi come andare avanti.');
  }
}

async function hire(m, items) {
  const made = [];
  for (const x of items) {
    let name = x.name;
    for (let i = 2; m.agents.some((a) => a.name.toLowerCase() === name.toLowerCase()); i++) name = `${x.name} ${i}`;
    const a = {
      id: randomUUID().slice(0, 12), name, title: x.title, task: x.task, kind: x.kind, files: x.files, after: [],
      model: await projects.modelFor(x.kind === 'text' ? 'chat' : x.kind), status: 'waiting', steps: [], inbox: [], changes: [], checks: [], report: '', createdAt: Date.now(),
    };
    m.agents.push(a);
    made.push([a, x]);
  }
  // le dipendenze per nome: prima tra gli agenti appena creati, poi tra quelli di prima; mai verso sé o in cerchio
  for (const [a, x] of made) {
    for (const n of x.after) {
      const dep = made.find(([b, y]) => y.name.toLowerCase() === n.toLowerCase() && b !== a)?.[0] || agentOf(m, n);
      if (dep && dep !== a && !reaches(m, dep, a.id)) a.after.push(dep.id);
    }
  }
  save(m);
}
const reaches = (m, from, id, seen = new Set()) => from.after.some((x) => x === id || (!seen.has(x) && seen.add(x) && m.agents.some((a) => a.id === x && reaches(m, a, id, seen))));

/** Fa partire gli agenti che non aspettano più nessuno. */
function runReady(m) {
  if (m.status === 'paused') return;
  for (const a of m.agents) {
    if (a.status !== 'waiting' && a.status !== 'queued') continue;
    if (runtime(m).agents.has(a.id)) continue;
    const deps = a.after.map((id) => m.agents.find((x) => x.id === id)).filter(Boolean);
    if (deps.some((d) => ACTIVE.has(d.status))) continue;
    if (deps.some((d) => d.status === 'failed' || d.status === 'stopped')) {
      Object.assign(a, { status: 'stopped', error: `Non è partito: «${deps.find((d) => d.status !== 'done').name}», da cui dipendeva, non ha finito` });
      continue;
    }
    runAgent(m, a);
  }
  save(m);
}

async function runAgent(m, a) {
  const rt = runtime(m);
  const ac = new AbortController();
  rt.agents.set(a.id, ac);
  a.status = 'queued'; a.error = null; a.startedAt ||= Date.now();
  const owner = ownerOf(m);
  const repo = new Repo(m.folder);
  try {
    const t = await repo.addTree(a.id);
    a.from ||= t.from;
    if (ac.signal.aborted) throw Object.assign(new Error('Fermato'), { aborted: true });
    a.status = 'working'; save(m);
    let convo = [];
    try { convo = JSON.parse(await fsp.readFile(convoFile(m, a), 'utf8')); } catch {}
    const ctx = {
      user: { ...owner, root: t.dir }, repo, canRun: owner.role === 'admin', signal: ac.signal, convo,
      save: () => save(m),
      live: liveSender(m, a),
      saveConvo: async () => { await fsp.mkdir(path.dirname(convoFile(m, a)), { recursive: true }); await fsp.writeFile(convoFile(m, a), JSON.stringify(convo)); },
      approve: (command) => approval(m, a, command, ac.signal),
      note: (text) => { say(m, 'agent', text, { agentId: a.id }); push(m, { type: 'note', text: `Agent «${a.name}» wrote to you while working: ${text}` }); },
    };
    for (let tries = 0; ; tries++) {
      const r = await work(m, a, ctx);
      Object.assign(a, { report: r.report, betterIdea: r.betterIdea });
      if (a.kind === 'read' && !a.changes.length) break;
      a.status = 'merging'; save(m);
      if (!(await repo.commitTree(a.id, `${a.name}: ${a.title}`))) break;
      const merged = await repo.merge(a.id, `${a.name}: ${a.title}`);
      if (merged.ok) { a.merged = { before: merged.before, commit: merged.commit }; a.changes = (await repo.diff(merged.before, merged.commit, 0)).files; break; }
      if (tries >= 2) throw new Error(`Non sono riuscito a unire il lavoro: conflitti in ${merged.conflicts.join(', ')}`);
      a.steps.push({ id: randomUUID().slice(0, 8), type: 'check', status: 'info', text: `Un altro agente ha cambiato gli stessi punti: ${merged.conflicts.join(', ')}`, at: Date.now() });
      convo.push({ role: 'user', content: `[Merge conflict]\nAnother agent changed the same lines while you were working. Your copy now has both versions, with conflict markers (<<<<<<<, =======, >>>>>>>) in: ${merged.conflicts.join(', ')}.\nRead these files, keep what is needed from BOTH versions, remove every marker, test, then call finish.` });
      a.status = 'working'; a.attempts = 0; save(m);
    }
    a.status = 'done';
    if (a.betterIdea) say(m, 'agent', a.betterIdea, { agentId: a.id, idea: true });
  } catch (e) {
    if (e.aborted || ac.signal.aborted) {
      // pausa: l'agente resta in coda con la sua copia e la sua conversazione; fermato: ha già il suo stato
      if (a.status !== 'stopped') a.status = 'queued';
    } else if (isServiceError(e.message) && m.status !== 'paused') {
      // Ollama spento non è colpa dell'agente: la missione si mette in pausa e riprende da qui
      a.status = 'queued';
      if (m.status === 'working' || m.status === 'thinking') { pause(m); say(m, 'system', OLLAMA_DOWN); notify(m, 'Ollama non risponde', 'La missione è in pausa.', 'warn'); }
    } else {
      a.status = 'failed'; a.error = e.message;
      console.error(`[agente ${a.name}]`, e.message);
    }
  }
  a.finishedAt = Date.now(); a.waitingGpu = false;
  rt.agents.delete(a.id);
  bus.emit('live', { ownerId: m.ownerId, missionId: m.id, agentId: a.id, text: '' });
  for (const [id, x] of rt.approvals) if (x.agentId === a.id) { rt.approvals.delete(id); m.approvals = m.approvals.filter((y) => y.id !== id); }
  if (['done', 'stopped'].includes(a.status)) await repo.removeTree(a.id).catch((e) => console.warn('[missioni]', e.message));
  save(m);
  if (!all.has(m.id) || m.status === 'paused' || a.status === 'queued') return;
  runReady(m);
  afterAgent(m, a);
}

/** Quando svegliare l'orchestratore: subito se qualcosa è andato storto, altrimenti a lavoro finito (ogni giro costa un cambio di modello). */
function afterAgent(m, a) {
  const active = m.agents.some((x) => ACTIVE.has(x.status));
  if (active && a.status !== 'failed') return;
  if (a.status === 'stopped' && active) return;
  if (++m.reviews > config.agents.maxReviews) {
    if (active) return;
    say(m, 'system', `L'orchestratore ha già fatto ${config.agents.maxReviews} giri senza arrivare alla fine: controlla tu e scrivigli come proseguire.`);
    setStatus(m, 'waiting');
    return notify(m, 'serve un\'occhiata', 'Troppi giri senza arrivare alla fine.', 'warn');
  }
  push(m, { type: 'review', text: a.status === 'failed'
    ? `Agent «${a.name}» failed: ${a.error}${active ? ' Others are still working.' : ''}`
    : 'All agents have stopped working. Compare the results with the goal: is it really reached? Look at what was changed if the reports are not enough. Then finish, or start what is missing.' });
}

function liveSender(m, a) {
  let last = 0, timer = null;
  return (text) => {
    clearTimeout(timer);
    const send = () => { last = Date.now(); bus.emit('live', { ownerId: m.ownerId, missionId: m.id, agentId: a.id, text: text.slice(-1500) }); };
    if (Date.now() - last > 150) send(); else timer = setTimeout(send, 150);
  };
}

// ---- Comandi da approvare ----
function approval(m, a, command, signal) {
  if (m.allowed.includes(command)) return true;
  const rt = runtime(m);
  const x = { id: randomUUID().slice(0, 8), agentId: a.id, command, at: Date.now() };
  m.approvals.push(x);
  const before = a.status;
  a.status = 'approval'; save(m);
  notify(m, `${a.name} chiede di eseguire un comando`, command);
  return new Promise((ok, ko) => {
    const end = (fn, v) => { rt.approvals.delete(x.id); m.approvals = m.approvals.filter((y) => y !== x); if (a.status === 'approval') a.status = before; save(m); fn(v); };
    rt.approvals.set(x.id, { agentId: a.id, answer: (yes) => end(ok, yes) });
    signal.addEventListener('abort', () => end(ko, Object.assign(new Error('Fermato'), { aborted: true })), { once: true });
  });
}
export function answerApproval(m, id, { approve, always }) {
  const x = m.approvals.find((y) => y.id === id);
  const w = runtime(m).approvals.get(id);
  if (!x || !w) throw new MissionError('Questo comando non aspetta più una risposta');
  if (approve && always) m.allowed.push(x.command);
  w.answer(!!approve);
}

// ---- Interventi dell'utente ----
export function message(m, text, agentId) {
  text = String(text || '').trim().slice(0, 12000);
  if (!text) throw new MissionError('Messaggio vuoto');
  if (agentId) {
    const a = agentOf(m, agentId);
    if (!a || !ACTIVE.has(a.status)) throw new MissionError('Questo agente ha finito: scrivi all\'orchestratore');
    a.inbox.push({ from: 'user', text, at: Date.now() });
    say(m, 'user', text, { agentId: a.id });
    return;
  }
  say(m, 'user', text);
  m.reviews = 0;
  if (m.status === 'paused') resume(m);
  // finché non c'è una strada scelta, un messaggio la sceglie o la cambia
  const asked = m.status === 'choice' ? 'You had proposed the options in your last message (numbered in order). The user answered with their own words: follow them (they may pick, combine or reject options; use "rethink" if they want other options). ' : '';
  const options = m.status === 'choice' ? `Options: ${m.messages.findLast((x) => x.options)?.options.map((o, i) => `${i + 1}. ${o.title}: ${o.how}`).join(' ')}\n` : '';
  push(m, { type: 'user', text: `${asked}${options}The user wrote: ${text}` });
}

function stopAgent(m, a) {
  a.status = 'stopped'; a.error ||= 'Fermato';
  const ac = runtime(m).agents.get(a.id);
  if (ac) ac.abort(); else new Repo(m.folder).removeTree(a.id).catch(() => {});
}
export function stopOne(m, agentId) {
  const a = agentOf(m, agentId);
  if (!a || !ACTIVE.has(a.status)) throw new MissionError('Questo agente non sta lavorando');
  a.error = 'Fermato da te';
  stopAgent(m, a);
  runReady(m);
  // nessun agente in corso a chiudere il giro: ci pensa questa chiamata
  if (!runtime(m).agents.size) afterAgent(m, a);
  save(m);
}
export function retry(m, agentId) {
  const a = agentOf(m, agentId);
  if (!a || !['failed', 'stopped'].includes(a.status)) throw new MissionError('Si può riprovare solo un agente fermo o non riuscito');
  Object.assign(a, { status: 'waiting', error: null, attempts: 0 });
  a.inbox.push({ from: 'user', text: 'Try again. Look at what went wrong and change approach.', at: Date.now() });
  m.reviews = 0;
  if (m.status !== 'paused') { setStatus(m, 'working'); runReady(m); }
}

export function pause(m) {
  if (!['thinking', 'working'].includes(m.status)) throw new MissionError('La missione non sta lavorando');
  const rt = runtime(m);
  m.resumeAs = m.status;
  setStatus(m, 'paused');
  rt.stop.abort();
  for (const ac of rt.agents.values()) ac.abort();
  if (m.pending) rt.events.unshift(m.pending);
  rt.stop = new AbortController();
}
export function resume(m) {
  if (!['paused', 'error'].includes(m.status)) throw new MissionError('La missione non è in pausa');
  const rt = runtime(m);
  if (m.pending && !rt.events.includes(m.pending)) rt.events.unshift(m.pending);
  m.pending = null;
  setStatus(m, m.agents.some((a) => ACTIVE.has(a.status)) ? 'working' : 'thinking');
  const go = () => {
    if (m.status === 'paused') return;
    // gli agenti messi in pausa devono prima lasciare la loro copia
    if (rt.busy || rt.agents.size) return setTimeout(go, 200);
    runReady(m);
    if (!rt.events.length && !m.agents.some((a) => ACTIVE.has(a.status))) rt.events.push({ type: 'review', text: 'The mission was paused and is now resuming. Check where things stand and decide the next step.' });
    pump(m);
  };
  go();
}

export async function restore(m, to) {
  if (m.agents.some((a) => RUNNING.has(a.status)) && m.status !== 'paused') throw new MissionError('Prima metti in pausa la missione');
  const a = to === 'start' ? null : agentOf(m, to);
  const commit = to === 'start' ? m.start : a?.merged?.before;
  if (!commit) throw new MissionError('Non c\'è una versione da rimettere');
  const r = await new Repo(m.folder).restore(commit, a ? `Prima di ${a.name}` : 'Prima della missione');
  say(m, 'system', a ? `La cartella è tornata a prima del lavoro di ${a.name}.` : 'La cartella è tornata a prima della missione.', { undo: r.before });
}
export async function undoRestore(m, messageId) {
  const x = m.messages.find((y) => y.id === messageId && y.undo);
  if (!x) throw new MissionError('Non c\'è niente da annullare');
  await new Repo(m.folder).restore(x.undo, 'Ripristino annullato');
  delete x.undo;
  say(m, 'system', 'Ripristino annullato: la cartella è di nuovo com\'era.');
}

export async function changes(m, agentId) {
  const repo = new Repo(m.folder);
  if (!agentId) { const now = await repo.snapshot('Stato della cartella'); return repo.diff(m.start, now, 200000); }
  const a = agentOf(m, agentId);
  if (!a) throw new MissionError('Agente non trovato');
  if (a.merged) return repo.diff(a.merged.before, a.merged.commit, 200000);
  if (!a.from || !fs.existsSync(repo.tree(a.id))) return { files: [], text: '' };
  return { files: await repo.changes(a.id, a.from), text: await repo.treeDiff(a.id, a.from, 200000) };
}

/** Elimina la missione. I file del progetto restano dove sono. */
export async function remove(m) {
  const rt = runtime(m);
  all.delete(m.id);
  rt.stop.abort();
  for (const a of m.agents) if (ACTIVE.has(a.status)) stopAgent(m, a);
  const repo = new Repo(m.folder);
  for (const a of m.agents) { await repo.removeTree(a.id).catch(() => {}); await fsp.rm(convoFile(m, a), { force: true }); }
  live.delete(m.id);
  await writes.get(m.id);
  await fsp.rm(file(m.id), { force: true });
  bus.emit('removed', { ownerId: m.ownerId, id: m.id });
}
export const isBusy = () => [...all.values()].some((m) => ['thinking', 'working'].includes(m.status));

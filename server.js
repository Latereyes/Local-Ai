import express from 'express';
import os from 'node:os';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import config from './src/config.js';
import * as settings from './src/settings.js';      // per primo: applica gli indirizzi e i modelli scelti
import * as auth from './src/auth.js';
import * as store from './src/store.js';
import * as ollama from './src/ollama.js';
import * as comfy from './src/comfy.js';
import * as chat from './src/chat.js';
import { gpu } from './src/gpu.js';
import { bus, cancel, mediaUrl, recoverInterrupted } from './src/jobs.js';
import { workflows, loadWorkflows, publicInfo, checkAvailability } from './src/workflows.js';
import { extractText } from './src/documents.js';
import { ocrBuffer } from './src/ocr.js';
import { checkMelody } from './src/melody.js';
import * as snapshots from './src/snapshots.js';
import * as workspace from './src/workspace.js';
import * as projects from './src/projects.js';
import * as runner from './src/runner.js';
import * as launcher from './src/launcher.js';
import * as vision from './src/vision.js';
import * as memory from './src/memory.js';
import * as proposte from './src/proposte.js';
import * as plancheck from './src/plancheck.js';
import * as voice from './src/voice.js';
import * as studio from './src/studio.js';
import * as missions from './src/agents/missions.js';
import { router as agentRoutes } from './src/agents/routes.js';

// Un errore fuori da ogni richiesta non deve chiudere LocalAI (e con lui la coda dei progetti): si scrive in
// data/errori.log e si va avanti. Prova torrent-cli del 2026-10-19: un assert di undici chiudeva tutto senza traccia.
const logCrash = (kind) => (e) => {
  const text = `${new Date().toISOString()} ${kind}: ${e?.stack || e}\n`;
  console.error(`[${kind}]`, e);
  fs.appendFile(path.join(config.paths.data, 'errori.log'), text).catch(() => {});
};
process.on('uncaughtException', logCrash('uncaughtException'));
process.on('unhandledRejection', logCrash('unhandledRejection'));

const app = express();
app.set('trust proxy', false);
app.use(express.json({ limit: '2mb' }));
app.use(express.static(config.paths.public, { index: 'index.html' }));
app.use('/vendor', express.static(path.join(config.root, 'node_modules', 'marked', 'lib')));
app.use('/vendor', express.static(path.join(config.root, 'node_modules', 'dompurify', 'dist')));
app.use('/vendor/katex', express.static(path.join(config.root, 'node_modules', 'katex', 'dist'), { maxAge: '30d' }));
app.use(auth.session);

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => {
  res.status(e.status || 500).json({ error: e.message });
});
const httpError = (status, message) => Object.assign(new Error(message), { status });

/** Conversazione dell'utente corrente (404 se non esiste o è di un altro utente). */
function ownConv(req) {
  const c = store.get(req.params.id);
  if (!c || c.ownerId !== req.user.id) throw httpError(404, 'Conversazione non trovata');
  return c;
}

const withUrls = (c) => ({
  ...c,
  running: chat.isRunning(c.id),
  messages: c.messages.map((m) => ({
    ...m,
    ...(m.media ? { media: m.media.map((md) => ({ ...md, url: mediaUrl(md.file), sourceUrl: mediaUrl(md.sourceFile) })) } : {}),
    ...(m.attachments ? { attachments: m.attachments.map((a) => ({ ...a, url: mediaUrl(a.file) })) } : {}),
  })),
});

// ---- Autenticazione ----
app.post('/api/auth/login', wrap(async (req, res) => {
  const { username, password } = req.body || {};
  const { token, user } = auth.login(username, password, req.socket.remoteAddress);
  auth.setSessionCookie(res, token);
  res.json({ user: auth.publicUser(user) });
}));

// App desktop: riconosce un LocalAI già acceso e ci entra con la chiave che sta sul disco del PC
app.get('/api/desktop', (req, res) => res.json({ app: 'localai', desktop: 1 }));
app.post('/api/auth/desktop', wrap(async (req, res) => {
  const { token, user } = auth.desktopLogin(req.body?.key, req.socket.remoteAddress);
  auth.setSessionCookie(res, token);
  res.json({ user: auth.publicUser(user) });
}));

app.post('/api/auth/logout', (req, res) => {
  auth.logout(req.token);
  auth.clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Accesso richiesto', code: 'auth_required' });
  res.json({ user: auth.publicUser(req.user) });
});

app.post('/api/auth/password', wrap(async (req, res) => {
  if (!req.user) throw httpError(401, 'Accesso richiesto');
  const { current, next } = req.body || {};
  auth.changePassword(req.user, current, next, req.token);
  res.json({ user: auth.publicUser(req.user) });
}));

// Tutto ciò che segue richiede un utente autenticato con password definitiva
app.use('/api', auth.requireUser);
app.use('/api', agentRoutes);

// ---- Amministrazione utenti ----
app.get('/api/users', auth.requireAdmin, (req, res) => res.json(auth.listUsers()));
app.post('/api/users', auth.requireAdmin, wrap(async (req, res) => res.json(auth.createUser(req.body || {}))));
app.post('/api/users/:id/reset-password', auth.requireAdmin, wrap(async (req, res) => {
  res.json(auth.resetPassword(req.params.id, req.body?.password));
}));

// ---- Stato e configurazione ----
// Versione del codice in esecuzione (commit git all'avvio): serve a capire se dopo un git pull LocalAI va riavviato
let codeVersion = process.env.LOCALAI_VERSION || null;
try { codeVersion ||= execFileSync('git', ['rev-parse', 'HEAD'], { cwd: config.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim(); } catch {}

app.get('/api/status', wrap(async (req, res) => {
  const [o, c] = await Promise.all([ollama.isUp(), comfy.isUp()]);
  res.json({ ollama: o, comfy: c, gpu: gpu.state(), version: codeVersion });
}));

app.get('/api/config', wrap(async (req, res) => {
  let models = [];
  try { models = (await ollama.listModels()).filter((m) => m.tools); } catch {}
  res.json({
    assistantName: config.assistantName,
    defaultModel: config.ollama.model,
    models,
    workflows: workflows().map(publicInfo),
    workspace: { port: config.workspace.port, httpsPort: config.workspace.httpsPort, token: workspace.linkToken(req.user), canRun: req.user.role === 'admin' },
  });
}));

// ---- Impostazioni (indirizzi, modelli, contesto) ----
app.get('/api/settings', auth.requireAdmin, wrap(async (req, res) => {
  const models = await ollama.listModels().catch(() => []);
  res.json({ ...settings.current(), models: models.map((m) => ({ name: m.name, label: m.label, size: m.size, tools: m.tools, vision: m.vision })) });
}));
app.put('/api/settings', auth.requireAdmin, wrap(async (req, res) => {
  const now = settings.current().values, b = req.body || {};
  const moves = ['ollamaUrl', 'comfyUrl', 'agentUrl'].some((k) => k in b && b[k] !== now[k]);
  if (moves && gpu.state().active) throw httpError(409, 'C\'è un lavoro sulla GPU: cambia gli indirizzi quando ha finito, o fermalo');
  res.json(settings.save(b));
}));
app.post('/api/settings/probe', auth.requireAdmin, wrap(async (req, res) => res.json(await settings.probe(req.body?.key, req.body?.value))));
settings.bus.on('changed', (keys) => {
  if (keys.includes('ollamaUrl')) ollama.forget();
  if (keys.some((k) => /^(images|video)/.test(k))) studio.forget();
  if (keys.includes('comfyUrl')) { comfy.reset(); checkAvailability(comfy.listModels, comfy.hasNode).catch(() => {}); }
});

app.post('/api/workflows/reload', auth.requireAdmin, wrap(async (req, res) => {
  loadWorkflows();
  res.json((await checkAvailability(comfy.listModels, comfy.hasNode)).map(publicInfo));
}));

app.post('/api/gpu/release', wrap(async (req, res) => { await gpu.release(); res.json(gpu.state()); }));

// ---- Eventi in tempo reale (SSE), solo quelli delle proprie conversazioni ----
app.get('/api/events', (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  const userId = req.user.id;
  const send = (evt) => res.write(`data: ${JSON.stringify(evt)}\n\n`);
  const onEvent = (evt) => { if (store.get(evt.conversationId)?.ownerId === userId) send(evt); };
  const onGpu = (state) => send({ type: 'gpu', state });
  const onProject = (evt) => { if (evt.ownerId === userId) send({ type: 'project', project: evt.project }); };
  const onNotify = (n) => { if (n.ownerId === userId) send({ type: 'notify', ...n }); };
  const onMission = (m) => { if (m.ownerId === userId) send({ type: 'mission', mission: m }); };
  const onLive = (e) => { if (e.ownerId === userId) send({ type: 'agent-live', ...e }); };
  const onRemoved = (e) => { if (e.ownerId === userId) send({ type: 'mission-removed', id: e.id }); };
  send({ type: 'gpu', state: gpu.state() });
  missions.bus.on('mission', onMission);
  missions.bus.on('live', onLive);
  missions.bus.on('removed', onRemoved);
  bus.on('event', onEvent);
  gpu.on('state', onGpu);
  projects.bus.on('project', onProject);
  projects.bus.on('notify', onNotify);
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => { clearInterval(ping); missions.bus.off('mission', onMission); missions.bus.off('live', onLive); missions.bus.off('removed', onRemoved); bus.off('event', onEvent); gpu.off('state', onGpu); projects.bus.off('project', onProject); projects.bus.off('notify', onNotify); });
});

// ---- Conversazioni ----
// Le chat dei task della coda non vanno nello storico: sono tante e si aprono dalla pagina del progetto
app.get('/api/conversations', (req, res) => res.json(store.list(req.user.id).filter((c) => !c.task)));

app.post('/api/conversations', wrap(async (req, res) => {
  const c = store.create(req.user.id);
  await store.save(c);
  res.json(withUrls(c));
}));

app.get('/api/conversations/:id', wrap(async (req, res) => res.json(withUrls(ownConv(req)))));

app.patch('/api/conversations/:id', wrap(async (req, res) => {
  const c = ownConv(req);
  if (typeof req.body.title === 'string') c.title = req.body.title.trim().slice(0, 80) || c.title;
  if (typeof req.body.pinned === 'boolean') c.pinned = req.body.pinned;
  if (typeof req.body.computer === 'boolean') c.computer = req.body.computer;
  await store.save(c, { touch: false });
  res.json({ ok: true });
}));

app.delete('/api/conversations/:id', wrap(async (req, res) => {
  const c = ownConv(req);
  chat.stop(c.id);
  for (const m of c.messages) for (const md of m.media || []) cancel(md.id);
  await store.remove(c.id);
  res.json({ ok: true });
}));

app.post('/api/conversations/:id/messages', wrap(async (req, res) => {
  const c = ownConv(req);
  const { text, tool, imageModel, aspect, duration, think, model, attachments, computer, voice: spoken } = req.body || {};
  res.json(await chat.send(c, { text, tool, imageModel, aspect, duration, think, model, attachments, computer: typeof computer === 'boolean' ? computer : undefined, voice: spoken === true }));
}));

// Conferma (o rifiuto) di un comando proposto dall'assistente in modalità Computer
app.post('/api/conversations/:id/commands/:stepId', wrap(async (req, res) => {
  const c = ownConv(req);
  if (req.user.role !== 'admin') throw httpError(403, 'Solo per amministratori');
  if (!chat.confirmCommand(c.id, req.params.stepId, req.body?.approve === true)) throw httpError(404, 'Nessun comando in attesa');
  res.json({ ok: true });
}));

// ---- Cartella di lavoro (modalità Computer) ----
app.get('/api/workspace', wrap(async (req, res) => {
  res.json({ files: await workspace.listFiles(req.user, '', { limit: 1000 }) });
}));

app.delete('/api/workspace', wrap(async (req, res) => {
  try { res.json(await workspace.deleteFile(req.user, String(req.query.path || ''))); }
  catch (e) { throw httpError(e instanceof workspace.WorkspaceError ? 400 : 500, e.message); }
}));

// ---- Progetti con piano e coda di task ----
function ownProject(req) {
  const p = projects.get(req.user, String(req.params.id || ''));
  if (!p) throw httpError(404, 'Progetto non trovato');
  return p;
}
const projectErr = (fn) => wrap(async (req, res) => {
  try { await fn(req, res); }
  catch (e) { throw e.status ? e : httpError(e instanceof workspace.WorkspaceError ? 400 : 500, e.message); }
});
const ownTask = (p, id) => {
  const t = p.tasks.find((x) => x.id === id);
  if (!t) throw httpError(404, 'Task non trovato');
  return t;
};
const fullProject = async (req, p) => ({
  ...projects.summary(p),
  autoTest: p.autoTest, testCommand: p.testCommand, coordinator: p.coordinator !== false, autoResume: !!p.autoResume, memory: p.memory !== false, reviewPlan: !!p.reviewPlan,
  maxAttempts: p.maxAttempts || null, defaultAttempts: config.projects.maxAttempts,
  history: await snapshots.history(projects.dirOf(req.user, p), 15),
  git: await snapshots.hasGit(), log: p.log.slice(-60),
  tasks: p.tasks.map((t) => ({ ...t, checks: t.checks.map((c) => ({ ...c, screenshotUrl: mediaUrl(c.screenshot) })) })),
  plan: await projects.readPlan(req.user, p),
  files: await workspace.listFiles(projects.scoped(req.user, p), '', { limit: 400 }).catch(() => []),
  current: runner.state(),
  types: projects.TYPES,
  // chat del progetto (dalla più recente): domande, modifiche e nuovi task a voce
  chats: (p.chats || []).map((id) => store.get(id)).filter((c) => c && c.ownerId === req.user.id)
    .map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt, messages: c.messages.filter((m) => m.role === 'user').length, running: chat.isRunning(c.id) }))
    .sort((a, b) => b.updatedAt - a.updatedAt),
  models: Object.fromEntries(await Promise.all(Object.keys(projects.TYPES).map(async (k) => [k, await projects.modelFor(k)]))),
  // tasto «Apri»: pagina statica o server da avviare (launcher.js), e il server già acceso
  launch: await launcher.detect(projects.dirOf(req.user, p)).then((d) => ({ kind: d.kind, framework: d.framework || null, entry: d.entry || null, index: d.index })).catch(() => ({ kind: null })),
  server: launcher.status(req.user, p),
});

app.get('/api/projects', projectErr(async (req, res) => res.json(await projects.list(req.user))));
app.post('/api/projects', projectErr(async (req, res) => res.json(projects.summary(await projects.create(req.user, req.body?.name)))));
app.get('/api/projects/:id', projectErr(async (req, res) => res.json(await fullProject(req, ownProject(req)))));
app.patch('/api/projects/:id', projectErr(async (req, res) => {
  const p = ownProject(req);
  const b = req.body || {};
  if (typeof b.name === 'string' && b.name.trim()) p.name = b.name.trim().slice(0, 80);
  if (typeof b.autoTest === 'boolean') p.autoTest = b.autoTest;
  if (typeof b.coordinator === 'boolean') p.coordinator = b.coordinator;
  if (typeof b.autoResume === 'boolean') p.autoResume = b.autoResume;
  if (typeof b.memory === 'boolean') p.memory = b.memory;
  if (typeof b.reviewPlan === 'boolean') p.reviewPlan = b.reviewPlan;
  if (b.maxAttempts !== undefined) p.maxAttempts = Math.min(5, Math.max(0, Math.floor(Number(b.maxAttempts)) || 0)) || null;
  if (typeof b.testCommand === 'string') {
    if (req.user.role !== 'admin' && b.testCommand.trim()) throw httpError(403, 'Solo per amministratori');
    p.testCommand = b.testCommand.trim().slice(0, 300);
  }
  await projects.save(p);
  res.json(await fullProject(req, p));
}));
app.delete('/api/projects/:id', projectErr(async (req, res) => {
  const p = ownProject(req);
  runner.stopProject(p);
  launcher.stop(req.user, p);
  await projects.remove(req.user, p);
  res.json({ ok: true });
}));
app.put('/api/projects/:id/plan', projectErr(async (req, res) => {
  const p = ownProject(req);
  await projects.writePlan(req.user, p, req.body?.text);
  res.json(await fullProject(req, p));
}));
// Bozza del piano scritta da un modello locale (quello per la lettura: segue bene il formato) a partire dall'obiettivo
app.post('/api/projects/:id/plan/draft', projectErr(async (req, res) => {
  const p = ownProject(req);
  const goal = String(req.body?.goal || '').trim();
  if (!goal) throw httpError(400, 'Scrivi l\'obiettivo del progetto nel riquadro del piano');
  const model = await projects.modelFor('read');
  const files = await workspace.overview(projects.scoped(req.user, p), 40).catch(() => '');
  const notes = memory.pack(req.user.id, goal, { project: p.id, projectOn: p.memory !== false }).text;
  // bozza + controllo (lunghezza, parti dell'obiettivo, strumenti, task troppo grandi) e una riscrittura se serve
  const { plan, problems } = await plancheck.draftPlan({ goal, files: files === '(vuota)' ? '' : files, notes, model, run: (fn) => gpu.run('ollama', 'Bozza del piano', fn) });
  if (!projects.parsePlan(plan).length) throw httpError(502, 'Il modello non ha scritto un piano valido: riprova o scrivilo a mano');
  await projects.writePlan(req.user, p, plan);
  if (problems.length) projects.addLog(p, `Piano scritto, ma il controllo segnala ancora: ${problems.join(' ')}`);
  res.json(await fullProject(req, p));
}));

// Crea i task dai punti del piano (PIANO.md, scritto dall'utente o da Claude Code)
app.post('/api/projects/:id/plan/tasks', projectErr(async (req, res) => {
  const p = ownProject(req);
  const added = await projects.tasksFromPlan(req.user, p);
  if (req.body?.start && added.length) runner.setActive(p, true);
  res.json(await fullProject(req, p));
}));
app.post('/api/projects/:id/tasks', projectErr(async (req, res) => {
  const p = ownProject(req);
  const text = String(req.body?.text || '').trim().slice(0, 4000);
  if (!text) throw httpError(400, 'Scrivi il task');
  const t = projects.newTask(text, req.body?.type);
  p.tasks.push(t);
  projects.addLog(p, `Task aggiunto: «${t.title}»`);
  await projects.save(p);
  if (p.active) runner.kick();
  res.json(await fullProject(req, p));
}));
app.post('/api/projects/:id/tasks/:taskId', projectErr(async (req, res) => {
  const p = ownProject(req);
  const t = ownTask(p, req.params.taskId);
  const busy = t.status === 'running' || t.status === 'testing';
  switch (req.body?.action) {
    case 'retry':
      if (busy) throw httpError(409, 'Il task è in corso');
      // rimesso in coda dall'utente: il coordinatore riparte da zero interventi
      Object.assign(t, { status: 'queued', attempts: 0, error: null, coordinated: 0, modelsTried: [] });
      projects.addLog(p, `«${t.title}» di nuovo in coda`);
      break;
    case 'skip':
      if (busy) throw httpError(409, 'Il task è in corso');
      t.status = 'done'; t.skipped = true;
      projects.addLog(p, `«${t.title}» segnato come fatto a mano`);
      break;
    case 'stop':
      runner.cancelTask(p, t);
      break;
    case 'delete':
      if (busy) throw httpError(409, 'Ferma prima il task');
      p.tasks.splice(p.tasks.indexOf(t), 1);
      break;
    case 'type':
      if (!projects.TYPES[req.body.type]) throw httpError(400, 'Tipo non valido');
      if (busy) throw httpError(409, 'Il task è in corso');
      t.type = req.body.type;
      break;
    case 'undo': {
      // annulla le modifiche del task: la cartella torna a prima del task (anche le modifiche successive spariscono,
      // ma il ripristino stesso è una fotografia e si può annullare dalla storia)
      if (busy) throw httpError(409, 'Il task è in corso');
      if (!t.snapBefore) throw httpError(400, 'Per questo task non c\'è la fotografia di prima (serve Git)');
      if (p.tasks.some((x) => x.status === 'running' || x.status === 'testing')) throw httpError(409, 'Un altro task sta lavorando: aspetta che finisca');
      await snapshots.restore(projects.dirOf(req.user, p), t.snapBefore, `Annullato «${t.title}»`);
      Object.assign(t, { status: 'cancelled', error: 'Modifiche annullate: la cartella è tornata a prima del task' });
      projects.addLog(p, `Annullate le modifiche di «${t.title}»`);
      break;
    }
    case 'up': case 'down': {
      const i = p.tasks.indexOf(t), j = i + (req.body.action === 'up' ? -1 : 1);
      if (j >= 0 && j < p.tasks.length) [p.tasks[i], p.tasks[j]] = [p.tasks[j], p.tasks[i]];
      break;
    }
    default: throw httpError(400, 'Azione sconosciuta');
  }
  await projects.save(p);
  res.json(await fullProject(req, p));
}));
// Chat del progetto: l'ultima (o una nuova con { new: true }). Lavora nella cartella del progetto,
// conosce piano e task e può aggiungere task alla coda (chat.js, strumenti add_project_tasks e check_project).
app.post('/api/projects/:id/chat', projectErr(async (req, res) => {
  const c = await runner.projectChat(ownProject(req), req.user, { fresh: !!req.body?.new });
  res.json({ id: c.id });
}));
// Tasto «Apri»: avvia il server del progetto (Flask, FastAPI, Node…) e dice su che porta risponde, oppure la pagina statica
app.post('/api/projects/:id/open', projectErr(async (req, res) => {
  const p = ownProject(req);
  try {
    const out = await launcher.open(req.user, p, { dir: projects.dirOf(req.user, p), canRun: req.user.role === 'admin' });
    if (out.kind === 'server' && !out.already) projects.addLog(p, `Server avviato sulla porta ${out.port}`);
    res.json({ ...out, server: launcher.status(req.user, p) });
  } catch (e) { throw httpError(422, e.message); }
}));
app.post('/api/projects/:id/open/stop', projectErr(async (req, res) => {
  const p = ownProject(req);
  if (launcher.stop(req.user, p)) projects.addLog(p, 'Server fermato');
  res.json(await fullProject(req, p));
}));
// Ripristino di una versione della storia (fotografie git del progetto)
app.post('/api/projects/:id/restore', projectErr(async (req, res) => {
  const p = ownProject(req);
  if (p.tasks.some((x) => x.status === 'running' || x.status === 'testing')) throw httpError(409, 'Un task sta lavorando: mettilo in pausa o aspetta che finisca');
  const commit = String(req.body?.commit || '');
  const h = (await snapshots.history(projects.dirOf(req.user, p), 200)).find((x) => x.commit === commit);
  if (!h) throw httpError(404, 'Versione non trovata');
  await snapshots.restore(projects.dirOf(req.user, p), commit, `Ripristinata la versione «${h.message}»`);
  projects.addLog(p, `Ripristinata la versione «${h.message}»`);
  await projects.save(p);
  res.json(await fullProject(req, p));
}));
app.post('/api/projects/:id/start', projectErr(async (req, res) => { const p = ownProject(req); runner.setActive(p, true); res.json(await fullProject(req, p)); }));
app.post('/api/projects/:id/pause', projectErr(async (req, res) => {
  const p = ownProject(req);
  runner.setActive(p, false);
  if (req.body?.stop) runner.stopProject(p);
  res.json(await fullProject(req, p));
}));

// ---- Memoria: note scritte dall'utente, aggiunte al prompt quando sono pertinenti (src/memory.js) ----
const memoryErr = (fn) => wrap(async (req, res) => {
  try { await fn(req, res); }
  catch (e) { throw e.status ? e : httpError(500, e.message); }
});
const scopeOf = (v) => (v === undefined || v === 'tutte' ? undefined : String(v));
app.get('/api/memory', memoryErr(async (req, res) => {
  const { q = '', scope, status } = req.query;
  res.json({
    enabled: memory.isEnabled(req.user.id),
    types: memory.TYPES,
    notes: memory.list(req.user.id, { q: String(q), scope: scopeOf(scope), status: memory.STATUSES.includes(status) ? status : undefined }),
    // note proposte dopo i task: sempre in cima alla pagina, qualunque filtro
    proposed: memory.list(req.user.id, { status: memory.PROPOSED, limit: 50 }),
    projects: (await projects.list(req.user).catch(() => [])).map((p) => ({ id: p.id, name: p.name })),
  });
}));
app.post('/api/memory', memoryErr(async (req, res) => {
  const { text, type, scope } = req.body || {};
  res.json(memory.add(req.user.id, { text, type, scope }));
}));
app.put('/api/memory/settings', memoryErr(async (req, res) => {
  res.json({ enabled: memory.setEnabled(req.user.id, req.body?.enabled !== false) });
}));
app.patch('/api/memory/:id', memoryErr(async (req, res) => {
  const { text, type, scope, status } = req.body || {};
  const n = memory.update(req.user.id, req.params.id, { text, type, scope, status });
  if (!n) throw httpError(404, 'Nota non trovata');
  res.json(n);
}));
app.delete('/api/memory/:id', memoryErr(async (req, res) => {
  if (!memory.remove(req.user.id, req.params.id)) throw httpError(404, 'Nota non trovata');
  res.json({ ok: true });
}));

// ---- Verifica dei modelli che leggono le immagini (giudizio degli screenshot) ----
app.get('/api/vision', (req, res) => res.json(vision.lastCheck() || {}));
app.post('/api/vision/check', auth.requireAdmin, wrap(async (req, res) => res.json(await vision.runCheck(req.user.id))));

app.post('/api/conversations/:id/stop', wrap(async (req, res) => { chat.stop(ownConv(req).id); res.json({ ok: true }); }));

// ---- Immagini allegate (già ridimensionate dal browser) ----
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const looksLikeImage = (b) => (b[0] === 0xff && b[1] === 0xd8) // JPEG
  || (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) // PNG
  || (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP');

const DOC_TYPES = { 'application/pdf': 'pdf', 'text/plain': 'txt', 'text/markdown': 'md' };

// Melodie canticchiate: il browser converte la registrazione in WAV mono (src/melody.js)
const AUDIO_TYPES = ['audio/wav', 'audio/x-wav', 'audio/wave'];

app.post('/api/uploads', express.raw({ type: [...Object.keys(IMAGE_TYPES), ...Object.keys(DOC_TYPES), ...AUDIO_TYPES], limit: '60mb' }), wrap(async (req, res) => {
  const ctype = (req.headers['content-type'] || '').split(';')[0];
  if (DOC_TYPES[ctype]) return res.json(await saveDocument(req, DOC_TYPES[ctype]));
  if (AUDIO_TYPES.includes(ctype)) return res.json(await saveMelody(req));
  if (req.body?.length > 15 * 1024 * 1024) throw httpError(413, 'Immagine troppo grande (max 15 MB)');
  const ext = IMAGE_TYPES[ctype];
  if (!ext || !Buffer.isBuffer(req.body) || req.body.length < 16 || !looksLikeImage(req.body)) {
    throw httpError(400, 'Formato non supportato: servono immagini JPEG, PNG o WebP');
  }
  const file = `${req.user.id}/up-${randomUUID()}.${ext}`;
  await fs.mkdir(path.join(config.paths.media, req.user.id), { recursive: true });
  await fs.writeFile(path.join(config.paths.media, file), req.body);
  res.json({ file, url: mediaUrl(file), width: Number(req.query.w) || 0, height: Number(req.query.h) || 0 });
}));

/** Salva una melodia canticchiata dopo averla controllata (durata, voce intonata) e ne stima tonalità e tempo. */
async function saveMelody(req) {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw httpError(400, 'Registrazione vuota');
  if (req.body.length > 20 * 1024 * 1024) throw httpError(413, 'Registrazione troppo grande');
  let info;
  try { info = checkMelody(req.body); } catch (e) { throw httpError(400, e.message); }
  const file = `${req.user.id}/up-${randomUUID()}.wav`;
  await fs.mkdir(path.join(config.paths.media, req.user.id), { recursive: true });
  await fs.writeFile(path.join(config.paths.media, file), req.body);
  return { kind: 'audio', file, url: mediaUrl(file), ...info };
}

/** Salva un documento e ne estrae subito il testo (pagina per pagina). */
async function saveDocument(req, ext) {
  let buf = req.body;
  if (!Buffer.isBuffer(buf) || !buf.length) throw httpError(400, 'File vuoto');
  if (ext === 'pdf' && buf.toString('ascii', 0, 5) !== '%PDF-') throw httpError(400, 'Il file non è un PDF valido');
  let name = 'documento';
  try { name = decodeURIComponent(req.headers['x-filename'] || name); } catch {}
  name = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120);
  let extracted;
  try { extracted = await extractText(buf, `x.${ext}`); }
  catch (e) { throw httpError(400, `Impossibile leggere il documento (${e.message.includes('password') ? 'protetto da password' : 'file danneggiato o non supportato'})`); }
  const id = randomUUID();
  const base = `${req.user.id}/doc-${id}`;
  await fs.mkdir(path.join(config.paths.media, req.user.id), { recursive: true });
  // PDF scansionato: OCR sul PC (ocrmypdf), così Gemma può leggerlo. Si tiene anche l'originale.
  let ocr = false;
  if (ext === 'pdf' && extracted.scanned) {
    const searchable = await ocrBuffer(buf).catch(() => null);
    const again = searchable && await extractText(searchable, 'x.pdf').catch(() => null);
    if (again && !again.scanned) {
      await fs.writeFile(path.join(config.paths.media, `${base}-originale.pdf`), buf);
      buf = searchable;
      extracted = again;
      ocr = true;
    }
  }
  await fs.writeFile(path.join(config.paths.media, `${base}.${ext}`), buf);
  await fs.writeFile(path.join(config.paths.media, `${base}.json`), JSON.stringify({ name, pages: extracted.pages, ...(ocr ? { ocr } : {}) }));
  const chars = extracted.pages.reduce((n, p) => n + p.length, 0);
  return { kind: 'document', file: `${base}.${ext}`, textFile: `${base}.json`, url: mediaUrl(`${base}.${ext}`), name, pages: extracted.pages.length, chars, scanned: extracted.scanned, ocr };
}

// ---- Voce: riconoscimento e sintesi vocale dal servizio locale (src/voice.js) ----
app.get('/api/voice', wrap(async (req, res) => res.json(await voice.status({ fresh: req.query.fresh !== undefined }) || { off: true })));

// Una frase detta dall'utente (WAV mono dal browser) → testo da mandare in chat
app.post('/api/voice/transcribe', express.raw({ type: AUDIO_TYPES, limit: '20mb' }), wrap(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length < 64) throw httpError(400, 'Registrazione vuota');
  res.json(await voice.transcribe(req.body, { language: typeof req.query.language === 'string' ? req.query.language : undefined }));
}));

// Una frase della risposta → audio WAV
app.post('/api/voice/speak', wrap(async (req, res) => {
  const text = String(req.body?.text || '').slice(0, 2000);
  const wav = await voice.speak(text, { voice: req.body?.voice || undefined, speed: Number(req.body?.speed) || undefined });
  if (!wav) return res.sendStatus(204);
  res.type('audio/wav').send(wav);
}));

// ---- Media ----
app.post('/api/conversations/:id/media/:mediaId/cancel', wrap(async (req, res) => {
  ownConv(req);
  res.json({ ok: cancel(req.params.mediaId) });
}));

app.post('/api/conversations/:id/messages/:messageId/media/:mediaId/continue', wrap(async (req, res) => {
  const { text, seconds, model } = req.body || {};
  res.json(chat.continueVideo(ownConv(req), req.params.messageId, req.params.mediaId, { text, seconds, model }));
}));
app.post('/api/conversations/:id/messages/:messageId/media/:mediaId/regenerate', wrap(async (req, res) => {
  res.json(chat.regenerate(ownConv(req), req.params.messageId, req.params.mediaId, { prompt: req.body?.prompt }));
}));

app.get('/api/media', (req, res) => res.json(store.allMedia(req.user.id).map((m) => ({ ...m, url: mediaUrl(m.file) }))));

// I file generati sono visibili solo al proprietario
app.get('/media/:owner/:file', (req, res) => {
  if (!req.user || req.user.mustChangePassword || req.user.id !== req.params.owner) return res.sendStatus(404);
  if (!/^[\w-]+\.\w+$/.test(req.params.file)) return res.sendStatus(404);
  res.sendFile(path.join(config.paths.media, req.params.owner, req.params.file), { maxAge: '7d', immutable: true }, (err) => {
    if (err && !res.headersSent) res.sendStatus(404);
  });
});

app.get('/{*path}', (req, res) => res.sendFile(path.join(config.paths.public, 'index.html')));

const adopted = store.adoptOwnerless(auth.adminUser().id);
if (adopted) console.log(`  ${adopted} conversazioni esistenti assegnate all'utente ${auth.adminUser().displayName}`);
recoverInterrupted();
projects.recoverInterrupted();
// code dei progetti con «riprendi dopo un riavvio»: ripartono appena il server è su
setTimeout(() => runner.kick(), 5000);
// File della cartella di lavoro su una porta a parte (origine diversa dall'app): pagine e giochi creati
// dall'assistente girano liberi (anche localStorage) ma non possono leggere chat o dati dell'app.
// L'accesso è con il codice dell'utente nell'URL, non con i cookie.
const files = express();
files.disable('x-powered-by');
files.get('/:token/{*path}', (req, res) => {
  const user = workspace.userByToken(auth.listUsers(), req.params.token);
  if (!user) return res.sendStatus(404);
  let target;
  try { target = workspace.resolve(user, [].concat(req.params.path || []).join('/')); } catch { return res.sendStatus(404); }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.query.download !== undefined) res.attachment(path.basename(target.abs));
  res.sendFile(target.abs, { dotfiles: 'deny' }, (err) => {
    if (!err) return;
    // cartella: si apre index.html se c'è
    if (!res.headersSent) res.sendFile(path.join(target.abs, 'index.html'), (e2) => { if (e2 && !res.headersSent) res.sendStatus(404); });
  });
});
files.listen(config.workspace.port, config.host).on('error', (e) => console.warn(`  ⚠ Server dei file della cartella di lavoro non avviato (porta ${config.workspace.port}): ${e.message}`));

auth.desktopKey();
const server = app.listen(config.port, config.host, () => {
  // app desktop: il motore gira dentro di lei e le dice quando è pronto
  process.parentPort?.postMessage({ type: 'ready', port: config.port });
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i?.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`\n  LocalAI pronto${codeVersion ? ` (versione ${codeVersion.slice(0, 7)})` : ''}`);
  console.log(`  → su questo PC:     http://localhost:${config.port}`);
  for (const ip of ips) console.log(`  → telefono/tablet: http://${ip}:${config.port}   (stessa rete Wi-Fi)`);
  if (config.notify.appUrl) console.log(`  → in HTTPS:        ${config.notify.appUrl}   (microfono e notifiche anche dal telefono)`);
  else console.log('  (Microfono e notifiche dal telefono richiedono HTTPS: tools/attiva-https.ps1, vedi README)');
  console.log(`\n  Ollama:  ${config.ollama.url}  (${config.ollama.model})`);
  console.log(`  ComfyUI: ${config.comfy.url}`);
  if (config.voice.url) voice.start().then(() => voice.status({ fresh: true })).then((v) => console.log(v ? `  Voce: ${config.voice.url} (Whisper ${v.stt?.model || '?'} + ${v.tts?.engine || '?'})` : '  Voce: servizio non installato (tools/installa-voce.ps1, vedi README)'));
  console.log(`  Cartella di lavoro: ${config.paths.workspace} (file aperti dalla porta ${config.workspace.port})`);
  console.log(`  Workflow: ${workflows().map((w) => `${w.name} [${w.type}]`).join(', ')}\n`);
  comfy.connect().catch(() => console.warn('  ⚠ ComfyUI non raggiungibile per ora'));
  // note proposte per la memoria: a GPU libera e con la coda dei progetti ferma
  proposte.start({ isBusy: () => missions.isBusy() || !!runner.state() || projects.activeProjects().length > 0 });
  // Workflow utilizzabili = quelli con tutti i modelli presenti su ComfyUI (ricontrollo ogni 5 minuti)
  const refresh = () => checkAvailability(comfy.listModels, comfy.hasNode).then((list) => {
    const off = list.filter((w) => w.available === false);
    if (off.length) console.log(`  Workflow non disponibili (modelli o nodi mancanti): ${off.map((w) => `${w.name} → ${w.missing.join(', ')}`).join(' | ')}`);
  });
  refresh();
  setInterval(refresh, 5 * 60 * 1000);
});
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`\n  ⚠ La porta ${config.port} è già in uso: LocalAI è probabilmente già avviato in un'altra finestra.\n    Chiudi quella finestra oppure usa un'altra porta (set PORT=3001 prima di avviare).\n`);
  else console.error(e);
  process.exit(1);
});

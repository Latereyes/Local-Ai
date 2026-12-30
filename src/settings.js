import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import config from './config.js';

/**
 * Indirizzi, modelli e contesto scelti dalla schermata Impostazioni (data/impostazioni.json).
 * Valgono subito, senza riavvio: chi li usa legge config ogni volta. Un campo assente segue il valore di
 * config.js (o la sua variabile d'ambiente), quindi un predefinito nuovo arriva anche a chi non l'ha cambiato.
 */
const file = path.join(config.paths.data, 'impostazioni.json');

export class SettingsError extends Error { constructor(m) { super(m); this.status = 400; } }

function url(v, name, usual) {
  let u;
  const text = String(v).trim();
  try { u = new URL(/^[a-z]+:\/\//i.test(text) ? text : `http://${text}`); } catch { throw new SettingsError(`${name}: indirizzo non valido`); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw new SettingsError(`${name}: l'indirizzo deve essere come http://127.0.0.1:11434`);
  // «latereyes-pc» basta: la porta è quella di sempre
  if (usual && u.protocol === 'http:' && !u.port && !/:80(\/|$)/.test(text)) u.port = new URL(usual).port;
  return (u.origin + u.pathname).replace(/\/+$/, '');
}
const text = (v, name) => { const t = String(v).trim(); if (t.length > 400) throw new SettingsError(`${name}: testo troppo lungo`); return t; };
const whole = (min, max) => (v, name) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) throw new SettingsError(`${name}: un numero intero da ${min} a ${max}`); return n; };

// chiave: [nome, controllo, posti in config]. Con «empty» il campo vuoto è una scelta (spento o automatico).
const FIELDS = {
  ollamaUrl: ['Ollama', url, ['ollama.url']],
  comfyUrl: ['ComfyUI', url, ['comfy.url']],
  imagesUrl: ['Immagini locali', url, ['studio.images.url']],
  imagesDir: ['Cartella di Immagini locali', text, ['studio.images.dir']],
  videoUrl: ['Video locali', url, ['studio.video.url']],
  videoDir: ['Cartella di Video locali', text, ['studio.video.dir']],
  agentUrl: ['Agent del PC', url, ['agent.url']],
  voiceUrl: ['Voce', url, ['voice.url']],
  chatModel: ['Chat', text, ['ollama.model']],
  orchestratorModel: ['Orchestratore', text, ['agents.orchestratorModel'], 'empty'],
  codeModel: ['Codice e pagine', text, ['projects.models.code', 'projects.models.page', 'workspace.model']],
  readModel: ['Lettura e analisi', text, ['projects.models.read']],
  textModel: ['Testi', text, ['projects.models.chat']],
  visionModel: ['Descrizione delle immagini', text, ['vision.describeModel']],
  longModel: ['Documenti lunghi', text, ['documents.longModel'], 'empty'],
  context: ['Contesto', whole(2048, 1048576), ['ollama.numCtx']],
  slots: ['Agenti insieme', whole(1, 8), ['agents.slots']],
};
const get = (p) => p.split('.').reduce((o, k) => o[k], config);
const set = (p, v) => { const keys = p.split('.'), last = keys.pop(); keys.reduce((o, k) => o[k], config)[last] = v; };
const original = Object.fromEntries(Object.values(FIELDS).flatMap(([, , at]) => at.map((p) => [p, get(p)])));

let saved = {};
export const bus = new EventEmitter();     // «changed» con i campi cambiati: chi tiene collegamenti o copie li rifà
function apply() { for (const [k, [, , at]] of Object.entries(FIELDS)) for (const p of at) set(p, k in saved ? saved[k] : original[p]); }

/** Tiene solo i campi validi; null (o vuoto, dove non è una scelta) torna al predefinito. */
function merge(base, patch) {
  const next = { ...base };
  for (const [k, v] of Object.entries(patch || {})) {
    if (!Object.hasOwn(FIELDS, k)) continue;
    const [name, check, at, empty] = FIELDS[k];
    if (v === null || (String(v).trim() === '' && !empty)) delete next[k];
    else next[k] = check(v, name, original[at[0]]);
  }
  return next;
}

export function load() {
  saved = {};
  let raw = {};
  try { raw = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.warn(`  [impostazioni] file non leggibile, uso i predefiniti: ${e.message}`); }
  // un campo guastato a mano non deve impedire a LocalAI di accendersi
  for (const [k, v] of Object.entries(raw || {})) { try { saved = merge(saved, { [k]: v }); } catch (e) { console.warn(`  [impostazioni] ${e.message}`); } }
  apply();
}

export function save(patch) {
  const next = merge(saved, patch);
  const before = current().values;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(next, null, 2));
  fs.renameSync(`${file}.tmp`, file);
  saved = next;
  apply();
  const now = current();
  bus.emit('changed', Object.keys(now.values).filter((k) => now.values[k] !== before[k]));
  return now;
}

/** Valori in uso e predefiniti. */
export function current() {
  const of = (read) => Object.fromEntries(Object.entries(FIELDS).map(([k, [, , at]]) => [k, read(at[0])]));
  return { values: of(get), defaults: of((p) => original[p]), changed: Object.keys(saved) };
}

// indirizzo che risponde solo se dall'altra parte c'è il programma giusto
const PROBES = {
  ollamaUrl: ['/api/version', (d) => d.version && `Ollama ${d.version}`],
  comfyUrl: ['/system_stats', (d) => d.system && `ComfyUI ${d.system.comfyui_version || ''}`.trim()],
  imagesUrl: ['/api/config', (d) => typeof d === 'object' && 'Collegata'],
  videoUrl: ['/api/config', (d) => typeof d === 'object' && 'Collegata'],
};
export async function probe(key, value) {
  const p = Object.hasOwn(PROBES, key) && PROBES[key];
  if (!p) throw new SettingsError('Campo sconosciuto');
  const base = url(value, FIELDS[key][0], original[FIELDS[key][2][0]]);
  try {
    const res = await fetch(base + p[0], { signal: AbortSignal.timeout(6000) });
    if (!res.ok) { await res.body?.cancel(); return { ok: false, text: `Risponde, ma con errore ${res.status}` }; }
    const name = p[1]((await res.json()) || {});
    return name ? { ok: true, text: name, url: base } : { ok: false, text: 'A questo indirizzo c\'è un altro programma' };
  } catch (e) {
    const code = e.cause?.code || '';
    return { ok: false, text: e.name === 'SyntaxError' ? 'A questo indirizzo c\'è un altro programma' : code === 'ECONNREFUSED' ? 'Spento, oppure non accetta collegamenti da questo PC' : code === 'ENOTFOUND' || code === 'EAI_AGAIN' ? 'Nome del PC non trovato in rete' : 'Non risponde' };
  }
}

load();

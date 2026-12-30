import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import config from './config.js';

/**
 * «Immagini locali» e «Video locali»: due app a sé (C:\AI, Python) che Andrea migliora di continuo.
 * LocalAI non ne copia niente: chiede a loro stili, formati e qualità (/api/config) e manda a loro i lavori
 * (/api/lavoro). Uno stile o un modello nuovo aggiunto lì è disponibile qui subito, senza toccare questo codice.
 * Le due app chiedono la GPU all'agent del PC da sole: chi chiama queste funzioni NON deve stare dentro gpu.run(),
 * altrimenti aspetterebbero la GPU che teniamo noi.
 */
const APPS = {
  images: { header: 'X-Immagini', name: 'Immagini locali', list: 'immagini', file: 'img' },
  video: { header: 'X-Video', name: 'Video locali', list: 'video', file: 'video' },
};
const CONFIG_MS = 5000;     // le ricette si rileggono spesso: le app le aggiornano senza riavvio
const cache = new Map();
const starting = new Map();
const failed = new Map();

// indirizzo e cartella si leggono ogni volta: si cambiano dalle Impostazioni
const appOf = (kind) => { const a = APPS[kind]; if (!a) throw new Error(`App sconosciuta: ${kind}`); return { ...a, ...config.studio[kind] }; };
export function forget() { cache.clear(); failed.clear(); }

async function call(kind, route, { body, raw, timeoutMs = 30000 } = {}) {
  const a = appOf(kind);
  let res;
  try {
    res = await fetch(a.url + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? {} : { [a.header]: '1', 'Content-Type': Buffer.isBuffer(body) ? 'application/octet-stream' : 'application/json' },
      body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) { throw Object.assign(new Error(`${a.name} non risponde (${e.cause?.code || e.message})`), { offline: true }); }
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw Object.assign(new Error(d.errore || `${a.name}: errore ${res.status}`), { status: res.status });
  }
  return raw ? Buffer.from(await res.arrayBuffer()) : res.json();
}

export async function isUp(kind) {
  if (!config.studio.enabled) return false;
  try { await call(kind, kind === 'video' ? '/api/lavori' : '/api/galleria', { timeoutMs: 2500 }); return true; } catch { return false; }
}

export const canStart = (kind) => process.platform === 'win32' && fs.existsSync(path.join(appOf(kind).dir, 'avvia.bat'));

/** Accende l'app con il suo avvia.bat, se è spenta. true quando risponde. */
export async function ensure(kind) {
  if (!config.studio.enabled) return false;
  if (await isUp(kind)) return true;
  if (!canStart(kind) || Date.now() - (failed.get(kind) || 0) < 120000) return false;
  if (!starting.has(kind)) {
    starting.set(kind, (async () => {
      // niente ambiente di Electron o di LocalAI che possa confondere l'app (es. PORT)
      spawn('cmd.exe', ['/d', '/c', 'avvia.bat'], { cwd: appOf(kind).dir, windowsHide: true, detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 500));
        if (await isUp(kind)) return true;
      }
      failed.set(kind, Date.now());   // non si riprova per due minuti: chi aspetta va avanti senza
      return false;
    })().finally(() => starting.delete(kind)));
  }
  return starting.get(kind);
}

/** Configurazione viva dell'app: stili, formati, qualità, durate… così come sono adesso. */
export async function info(kind) {
  const hit = cache.get(kind);
  if (hit && Date.now() - hit.at < CONFIG_MS) return hit.data;
  const data = await call(kind, '/api/config', { timeoutMs: 20000 });
  cache.set(kind, { at: Date.now(), data });
  return data;
}

/** Riassunto per l'interfaccia e per gli agenti. */
export async function describe(kind) {
  const c = await info(kind);
  const names = (o) => Object.entries(o || {}).map(([id, v]) => ({ id, name: v?.nome || id, when: v?.quando || v?.aiuto || '' }));
  return kind === 'images'
    ? { styles: names(c.stili), formats: names(c.formati), references: names(c.riferimenti) }
    : { qualities: names(c.qualita), formats: names(c.formati), looks: names(c.aspetti), durations: Object.keys(c.durate || {}).map(Number).sort((a, b) => a - b) };
}

/** Manda un lavoro e aspetta la fine. onProgress({ phase, value, max }). */
async function job(kind, request, { signal, onProgress = () => {}, pollMs = 1200, maxMinutes = 90 } = {}) {
  const a = appOf(kind);
  if (!(await ensure(kind))) throw Object.assign(new Error(`${a.name} è spenta e non sono riuscito ad accenderla`), { offline: true });
  let j = await call(kind, '/api/lavoro', { body: request, timeoutMs: 60000 });
  const t0 = Date.now();
  let failures = 0;
  while (j.stato === 'coda' || j.stato === 'lavoro') {
    if (signal?.aborted || Date.now() - t0 > maxMinutes * 60000) {
      await call(kind, `/api/lavoro/${j.id}/annulla`, { body: {} }).catch(() => {});
      throw Object.assign(new Error(signal?.aborted ? 'Annullato' : `${a.name}: nessun risultato dopo ${maxMinutes} minuti`), { aborted: !!signal?.aborted });
    }
    onProgress({ phase: j.fase, value: j.fatte || 0, max: j.totale || 0 });
    await new Promise((r) => setTimeout(r, pollMs));
    // un controllo perso non è un lavoro perso: l'app può essere occupata a caricare un modello
    try { j = await call(kind, `/api/lavoro/${j.id}`); failures = 0; } catch (e) { if (e.status || ++failures > 10) throw e; }
  }
  if (j.stato !== 'fatto') throw new Error(j.errore || `${a.name}: lavoro non riuscito`);
  const out = j[a.list] || [];
  if (!out.length) throw new Error(`${a.name} non ha restituito niente`);
  return out;
}

export const fetchFile = (kind, id) => {
  if (!/^[0-9a-f]{12}$/.test(String(id))) throw new Error('Id non valido');
  return call(kind, `/${appOf(kind).file}/${id}`, { raw: true, timeoutMs: 120000 });
};

/** Il più vicino tra i formati dell'app a un rapporto larghezza/altezza (i nomi dei formati li decide l'app). */
export function closestFormat(formats, ratio) {
  const size = (f) => (f.w ? f.w / f.h : f.piccolo ? f.piccolo[0] / f.piccolo[1] : 1);
  return Object.entries(formats || {}).sort(([, a], [, b]) => Math.abs(Math.log(size(a) / ratio)) - Math.abs(Math.log(size(b) / ratio)))[0]?.[0];
}
const closestNumber = (keys, n) => [...keys].sort((a, b) => Math.abs(Number(a) - n) - Math.abs(Number(b) - n))[0];

/**
 * Crea o corregge immagini. text: la richiesta così com'è (il prompt lo scrive l'app con le sue ricette).
 * reference: Buffer; use: come usarla (un riferimento dell'app, es. persona, modifica, stile); fixId: immagine dell'app da correggere.
 */
export async function createImage({ text, style, format, ratio, count = 1, seed, reference, use, fixId }, opts = {}) {
  if (!(await ensure('images'))) throw Object.assign(new Error('Immagini locali è spenta e non sono riuscito ad accenderla'), { offline: true });
  const c = await info('images');
  const req = fixId
    ? { azione: 'correggi', id: fixId, frase: text }
    : { azione: 'crea', frase: text, quante: count, formato: format in (c.formati || {}) ? format : ratio ? closestFormat(c.formati, ratio) : undefined };
  if (style && c.stili?.[style]) req.stile = style;
  if (seed !== undefined) req.seed = seed;
  if (reference) {
    req.rif = (await call('images', '/api/carica', { body: reference, timeoutMs: 60000 })).rif;
    req.modo = use in (c.riferimenti || {}) ? use : 'modifica';
  }
  return job('images', req, opts);
}

/** Crea un video. first: Buffer dell'immagine di partenza; last: Buffer dell'ultimo fotogramma. */
export async function createVideo({ text, seconds, quality, format, ratio, look, seed, first, last }, opts = {}) {
  if (!(await ensure('video'))) throw Object.assign(new Error('Video locali è spenta e non sono riuscito ad accenderla'), { offline: true });
  const c = await info('video');
  const upload = async (b) => (await call('video', '/api/carica', { body: b, timeoutMs: 60000 })).file;
  const req = { azione: 'crea', frase: text, seed };
  if (seconds) req.durata = closestNumber(Object.keys(c.durate || {}), seconds);
  if (quality in (c.qualita || {})) req.qualita = quality;
  if (look in (c.aspetti || {})) req.aspetto = look;
  if (format in (c.formati || {})) req.formato = format; else if (ratio) req.formato = closestFormat(c.formati, ratio);
  if (first) req.primo = await upload(first);
  if (last) req.fotogrammi = [{ file: await upload(last), secondo: null }];
  return job('video', req, opts);
}

/** Stato per la barra dell'app desktop. */
export async function status() {
  const [images, video] = await Promise.all(['images', 'video'].map(async (k) => ({ up: await isUp(k), url: appOf(k).url, name: APPS[k].name, canStart: canStart(k) })));
  return { enabled: config.studio.enabled, images, video };
}

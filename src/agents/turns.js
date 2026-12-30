import * as ollama from '../ollama.js';
import config from '../config.js';
import { gpu } from '../gpu.js';

/**
 * Turni sulla GPU per orchestratore e agenti. Nei 16 GB sta un modello alla volta: gli agenti avanzano insieme
 * alternandosi una risposta per volta, e tra le risposte in attesa si preferisce il modello già caricato, perché
 * ogni cambio costa diversi secondi. La GPU si tiene solo mentre il modello scrive: comandi, test e ricerche
 * degli agenti girano fuori da qui, davvero in parallelo.
 */
const LINGER_MS = 1200;            // attesa prima di cambiare modello: chi ha appena finito uno strumento torna subito
const FAIR_MS = 4 * 60 * 1000;     // oltre questa attesa un altro modello passa comunque
let queue = [];
let pumping = false;
let last = null;

function pick(allowSwitch) {
  if (!queue.length) return null;
  const urgent = queue.find((t) => t.urgent);
  const oldest = queue.reduce((a, b) => (a.at <= b.at ? a : b));
  const same = queue.find((t) => t.model === last);
  if (urgent) return urgent;
  if (same && (oldest.model === last || Date.now() - oldest.at < FAIR_MS)) return same;
  return allowSwitch || !last || Date.now() - oldest.at >= FAIR_MS ? oldest : null;
}

async function pump() {
  if (pumping) return;
  pumping = true;
  try {
    while (queue.length) {
      let first = pick(false);
      if (!first) { await new Promise((r) => setTimeout(r, LINGER_MS)); first = pick(true); }
      if (!first) continue;
      const batch = [first, ...queue.filter((t) => t !== first && t.model === first.model)].slice(0, config.agents.slots);
      queue = queue.filter((t) => !batch.includes(t));
      last = first.model;
      const label = batch.length > 1 ? `${batch.length} agenti` : first.label;
      await gpu.run('ollama', label, () => Promise.all(batch.map(async (t) => {
        if (t.signal?.aborted) return t.ko(aborted());
        t.onStart?.();
        try { const r = await t.fn(); if (t.signal?.aborted) t.ko(aborted()); else t.ok(r); } catch (e) { t.ko(t.signal?.aborted ? aborted() : e); }
      })), { priority: first.urgent ? 'high' : 'normal', model: label })
        .catch((e) => { for (const t of batch) t.ko(e); });
    }
  } finally { pumping = false; }
}

export const aborted = () => Object.assign(new Error('Fermato'), { aborted: true });

/** Mette in coda una risposta del modello. urgent: c'è l'utente che aspetta. */
export function turn({ model, label, urgent = false, signal, onStart }, fn) {
  return new Promise((ok, ko) => {
    if (signal?.aborted) return ko(aborted());
    const t = { model, label, urgent, signal, onStart, fn, ok, ko, at: Date.now() };
    signal?.addEventListener('abort', () => { if (queue.includes(t)) { queue = queue.filter((x) => x !== t); ko(aborted()); } }, { once: true });
    queue.push(t);
    setImmediate(pump);
  });
}

/** Risposta in JSON con lo schema dato (Ollama la vincola). Un secondo tentativo se il JSON non torna. */
export async function json({ model, label, urgent, signal, messages, schema, temperature = 0.3, maxTokens = 4000, onStart }) {
  let err;
  for (let i = 0; i < 2; i++) {
    const text = await turn({ model, label, urgent, signal, onStart }, () => ollama.complete({
      model, messages, format: schema, timeout: 15 * 60000, options: { temperature: i ? 0.1 : temperature, num_predict: maxTokens },
    }));
    try {
      const j = JSON.parse(String(text).replace(/^```(?:json)?|```$/gm, '').trim());
      if (j && typeof j === 'object') return j;
    } catch (e) { err = e; }
  }
  throw new Error(`Il modello non ha dato una risposta valida (${err?.message || 'JSON vuoto'})`);
}

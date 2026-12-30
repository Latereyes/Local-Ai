import fs from 'node:fs';
import path from 'node:path';

/** Cartella con i dati di LocalAI: quella già in uso in Documenti, altrimenti una nuova dell'app. */
export function findHome(documents, userData) {
  const known = path.join(documents, 'LocalAI');
  return fs.existsSync(path.join(known, 'data', 'users.json')) ? known : path.join(userData, 'LocalAI');
}

/** Ambiente del motore: i dati restano nella cartella di sempre, il programma sta nell'app. */
export function coreEnv(env, { home, port, version }) {
  const out = { ...env };
  delete out.ELECTRON_RUN_AS_NODE;
  fs.mkdirSync(home, { recursive: true });
  const voice = path.join(home, 'voice');
  return { ...out, PORT: String(port), DATA_DIR: path.join(home, 'data'), WORKSPACE_DIR: path.join(home, 'workspace'), LOCALAI_VERSION: version, ...(fs.existsSync(path.join(voice, '.venv')) ? { VOICE_DIR: voice } : {}) };
}

export function isAppUrl(url, base) { try { return new URL(url).origin === new URL(base).origin; } catch { return false; } }
export function tail(log, n = 12) {
  const end = log.slice(-n), cause = log.slice(0, -n).findLast((l) => /^\w*Error\b/.test(l.trim()));   // la riga che dice che cosa è successo
  return [...(cause ? [cause] : []), ...end].join('\n');
}

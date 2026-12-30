import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import config from '../config.js';

/**
 * Storia e copie di lavoro delle missioni.
 * Il repository git sta in data/missions/storia, fuori dalla cartella del progetto: se la cartella ha già un suo .git
 * (il repository dell'utente) non lo si tocca mai, né commit né rami. Ogni agente lavora in una sua copia
 * (git worktree) e solo quando ha finito il suo lavoro si unisce alla cartella vera.
 */
const BRANCH = 'principale';
const EXCLUDE = ['node_modules', '__pycache__/', '*.pyc', '.venv', 'venv', '.pytest_cache/', '.DS_Store', 'Thumbs.db', '.git'];
const HEAVY = new Set(['node_modules', '__pycache__', '.venv', 'venv', '.git', '.pytest_cache']);
const MAX_FILES = 20000;
const MAX_BYTES = 1.5 * 1024 ** 3;

const store = () => path.join(config.paths.missions, 'storia');
const trees = () => path.join(config.paths.missions, 'copie');

function run(cwd, args) {
  return new Promise((resolve) => {
    execFile('git', ['-c', 'core.quotepath=false', '-c', 'core.autocrlf=false', '-c', 'core.longpaths=true', '-c', 'core.hooksPath=/dev/null',
      '-c', 'user.name=LocalAI', '-c', 'user.email=localai@localhost', '-c', 'commit.gpgsign=false', '-c', 'gc.auto=0', ...args], {
      cwd, timeout: 180000, maxBuffer: 64 * 1024 * 1024, windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C', GIT_DIR: undefined, GIT_WORK_TREE: undefined, GIT_INDEX_FILE: undefined },
    }, (err, out, stderr) => resolve({ ok: !err, out: String(out || ''), err: String(stderr || err?.message || '') }));
  });
}
const must = async (p, what) => { const r = await p; if (!r.ok) throw new Error(`${what}: ${(r.err || r.out).trim().slice(0, 400)}`); return r; };

// un'operazione alla volta per cartella: due agenti che finiscono insieme non si pestano l'indice
const locks = new Map();
function locked(key, fn) {
  const next = (locks.get(key) || Promise.resolve()).then(fn, fn);
  locks.set(key, next.catch(() => {}));
  return next;
}

/** La cartella è troppo grande (o sbagliata) per lavorarci? Restituisce il motivo oppure ''. */
export async function tooBig(folder) {
  let files = 0, bytes = 0;
  const stack = [folder];
  while (stack.length) {
    const dir = stack.pop();
    for (const e of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (HEAVY.has(e.name) || e.isSymbolicLink()) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) stack.push(p);
      else { files += 1; bytes += (await fsp.stat(p).catch(() => null))?.size || 0; }
      if (files > MAX_FILES || bytes > MAX_BYTES) return `la cartella ha più di ${files > MAX_FILES ? `${MAX_FILES} file` : '1,5 GB di file'}: scegli la sottocartella del progetto`;
    }
  }
  return '';
}

export class Repo {
  constructor(folder) {
    this.folder = path.resolve(folder);
    const key = process.platform === 'win32' ? this.folder.toLowerCase() : this.folder;
    this.dir = path.join(store(), `${createHash('sha256').update(key).digest('hex').slice(0, 16)}.git`);
  }
  // sulla cartella vera
  git(...args) { return run(this.folder, [`--git-dir=${this.dir}`, `--work-tree=${this.folder}`, ...args]); }
  tree(id) { return path.join(trees(), id); }
  branch(id) { return `agente/${id}`; }

  async open() {
    await fsp.mkdir(this.folder, { recursive: true });
    if (fs.existsSync(path.join(this.dir, 'HEAD'))) return this;
    await fsp.mkdir(store(), { recursive: true });
    await must(run(store(), ['init', '-q', '--bare', '-b', BRANCH, this.dir]), 'git init');
    await fsp.mkdir(path.join(this.dir, 'info'), { recursive: true });
    await fsp.writeFile(path.join(this.dir, 'info', 'exclude'), `${EXCLUDE.join('\n')}\n`);
    await fsp.writeFile(path.join(this.dir, 'cartella.txt'), this.folder);
    return this;
  }

  async #commit(message) {
    await must(this.git('add', '-A'), 'git add');
    const head = await this.git('rev-parse', '-q', '--verify', 'HEAD');
    if (head.ok && (await this.git('diff', '--cached', '--quiet')).ok) return head.out.trim();
    await must(this.git('commit', '-q', '--no-verify', '--allow-empty', '-m', String(message).slice(0, 200)), 'git commit');
    return (await this.git('rev-parse', 'HEAD')).out.trim();
  }

  /** Fotografa la cartella vera (anche le modifiche fatte dall'utente) e restituisce il commit. */
  snapshot(message) { return locked(this.dir, async () => { await this.open(); return this.#commit(message); }); }

  /** Copia di lavoro per un agente, dallo stato attuale della cartella. */
  addTree(id) {
    return locked(this.dir, async () => {
      await this.open();
      const from = await this.#commit('Stato della cartella');
      const dir = this.tree(id);
      if (fs.existsSync(path.join(dir, '.git'))) return { dir, from: (await this.git('merge-base', 'HEAD', this.branch(id))).out.trim() || from };
      await fsp.mkdir(trees(), { recursive: true });
      await run(this.folder, [`--git-dir=${this.dir}`, 'worktree', 'prune']);
      await run(this.folder, [`--git-dir=${this.dir}`, 'branch', '-D', this.branch(id)]);
      await must(run(this.folder, [`--git-dir=${this.dir}`, 'worktree', 'add', '-q', '-b', this.branch(id), dir, 'HEAD']), 'copia di lavoro');
      // le librerie già installate si usano dalla cartella vera (collegamento, non copia)
      const nm = path.join(this.folder, 'node_modules');
      if (fs.existsSync(nm)) await fsp.symlink(nm, path.join(dir, 'node_modules'), 'junction').catch(() => {});
      return { dir, from };
    });
  }

  /** Salva il lavoro dell'agente nella sua copia. true se rispetto alla partenza è cambiato qualcosa. */
  async commitTree(id, message) {
    const dir = this.tree(id);
    await must(run(dir, ['add', '-A']), 'git add');
    if (!(await run(dir, ['diff', '--cached', '--quiet'])).ok || fs.existsSync(path.resolve(dir, (await run(dir, ['rev-parse', '--git-path', 'MERGE_HEAD'])).out.trim()))) {
      await must(run(dir, ['commit', '-q', '--no-verify', '-m', String(message).slice(0, 200)]), 'git commit');
    }
    return Number((await run(dir, ['rev-list', '--count', `${BRANCH}..HEAD`])).out.trim()) > 0;
  }

  /** File cambiati dall'agente rispetto a dove è partito: [{ path, status, added, removed }]. */
  async changes(id, from) {
    const dir = this.tree(id);
    await run(dir, ['add', '-A']);
    return parseChanges(await run(dir, ['diff', '--cached', '--name-status', '--no-renames', '-z', from]), await run(dir, ['diff', '--cached', '--numstat', '--no-renames', '-z', from]));
  }
  async treeDiff(id, from, max = 60000) {
    const dir = this.tree(id);
    if (!fs.existsSync(dir)) return '';
    await run(dir, ['add', '-A']);
    return cut((await run(dir, ['diff', '--cached', '--no-renames', from])).out, max);
  }

  /**
   * Unisce il lavoro dell'agente nella cartella vera. { ok, commit, before } oppure { ok: false, conflicts }:
   * con un conflitto la cartella resta com'era e i segni <<<<<<< finiscono nella copia dell'agente, che li risolve.
   */
  merge(id, message) {
    return locked(this.dir, async () => {
      const before = await this.#commit('Modifiche fatte nella cartella');
      const tree = this.tree(id);
      const r = await this.git('merge', '--no-ff', '--no-verify', '-m', String(message).slice(0, 200), this.branch(id));
      if (!r.ok) {
        const conflicts = (await this.git('diff', '--name-only', '--diff-filter=U', '-z')).out.split('\0').filter(Boolean);
        const abort = await this.git('merge', '--abort');
        if (!conflicts.length) throw new Error(`Unione non riuscita: ${(r.err || r.out).trim().slice(0, 300)}`);
        if (!abort.ok) await this.git('reset', '--hard', before);
        await run(tree, ['merge', '--no-verify', '-m', 'Unisco le modifiche degli altri agenti', BRANCH]);
        return { ok: false, conflicts };
      }
      // librerie installate dall'agente quando il progetto non ne aveva: passano alla cartella vera
      const nm = path.join(tree, 'node_modules');
      const st = await fsp.lstat(nm).catch(() => null);
      if (st?.isDirectory() && !fs.existsSync(path.join(this.folder, 'node_modules'))) await fsp.rename(nm, path.join(this.folder, 'node_modules')).catch(() => {});
      return { ok: true, before, commit: (await this.git('rev-parse', 'HEAD')).out.trim() };
    });
  }

  removeTree(id) {
    return locked(this.dir, async () => {
      const dir = this.tree(id);
      // prima il collegamento alle librerie, da solo: così non si rischia di svuotare quelle vere
      const nm = path.join(dir, 'node_modules');
      if ((await fsp.lstat(nm).catch(() => null))?.isSymbolicLink()) await fsp.unlink(nm).catch(() => fsp.rmdir(nm));
      if ((await fsp.lstat(nm).catch(() => null))?.isSymbolicLink()) return;
      await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch((e) => console.warn('[missioni] copia non eliminata:', e.message));
      await run(this.folder, [`--git-dir=${this.dir}`, 'worktree', 'prune']);
      await run(this.folder, [`--git-dir=${this.dir}`, 'branch', '-D', this.branch(id)]);
    });
  }

  /** Differenze tra due momenti della cartella vera. */
  async diff(from, to = 'HEAD', max = 60000) {
    if (!isCommit(from) || (to !== 'HEAD' && !isCommit(to))) return { files: [], text: '' };
    const files = parseChanges(await this.git('diff', '--name-status', '--no-renames', '-z', from, to), await this.git('diff', '--numstat', '--no-renames', '-z', from, to));
    return { files, text: cut((await this.git('diff', '--no-renames', from, to)).out, max) };
  }

  /** Riporta la cartella a un commit. Lo stato attuale viene fotografato prima, quindi anche questo si annulla. */
  restore(commit, message) {
    return locked(this.dir, async () => {
      if (!isCommit(commit) || !(await this.git('cat-file', '-e', `${commit}^{commit}`)).ok) throw new Error('Versione non trovata');
      const before = await this.#commit('Prima del ripristino');
      const added = (await this.git('diff', '-z', '--name-only', '--no-renames', '--diff-filter=A', commit, 'HEAD')).out.split('\0').filter(Boolean);
      for (const f of added) await fsp.rm(path.join(this.folder, f), { force: true });
      if ((await this.git('ls-tree', '--name-only', commit)).out.trim()) await must(this.git('checkout', commit, '--', '.'), 'ripristino');
      return { before, commit: await this.#commit(message || 'Ripristino') };
    });
  }
}

export const isCommit = (s) => /^[0-9a-f]{40}$/.test(String(s || ''));
const cut = (s, max) => (s.length > max ? `${s.slice(0, max)}\n[… differenze troncate …]` : s);
function parseChanges(names, nums) {
  const st = names.out.split('\0').filter(Boolean);
  const count = new Map(nums.out.split('\0').filter(Boolean).map((l) => { const [a, r, ...p] = l.split('\t'); return [p.join('\t'), { added: Number(a) || 0, removed: Number(r) || 0 }]; }));
  const out = [];
  for (let i = 0; i + 1 < st.length; i += 2) out.push({ path: st[i + 1], status: st[i], ...(count.get(st[i + 1]) || { added: 0, removed: 0 }) });
  return out;
}

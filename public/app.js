// LocalAI — frontend (vanilla JS, nessun build step)
import { VoiceMode } from './voice.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Icone (stile lucide) ----------
const P = {
  panel: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  gallery: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  spark: '<path d="M12 2c.5 4.8 2.7 7.6 7.5 8.3v1.4C14.7 12.4 12.5 15.2 12 22h-.1c-.5-6.8-2.7-9.6-7.5-10.3v-1.4C9.2 9.6 11.4 6.8 11.9 2z" fill="currentColor" stroke="none"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  video: '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 5-3v10l-5-3"/>',
  brain: '<path d="M9.5 2A2.5 2.5 0 0 0 7 4.5v.1A3 3 0 0 0 4.6 9 3 3 0 0 0 5 14.6 3 3 0 0 0 8 19.5 2.5 2.5 0 0 0 12 21V4.5A2.5 2.5 0 0 0 9.5 2Z"/><path d="M14.5 2A2.5 2.5 0 0 1 17 4.5v.1A3 3 0 0 1 19.4 9a3 3 0 0 1-.4 5.6 3 3 0 0 1-3 4.9A2.5 2.5 0 0 1 12 21"/>',
  send: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
  down: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
  pencil: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  text: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h10"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
  code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
  bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  chip: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6M9 9h1"/>',
  clip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  page: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3"/><path d="m16 7 3 3"/><path d="m19 4 2 2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  terminal: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m6 9 3 3-3 3"/><path d="M12 15h5"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  audio: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  voice: '<path d="M2 10v4"/><path d="M6 6v12"/><path d="M10 3v18"/><path d="M14 8v8"/><path d="M18 5v14"/><path d="M22 10v4"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  sliders: '<path d="M4 6h10"/><path d="M18 6h2"/><circle cx="16" cy="6" r="2"/><path d="M4 12h2"/><path d="M10 12h10"/><circle cx="8" cy="12" r="2"/><path d="M4 18h10"/><path d="M18 18h2"/><circle cx="16" cy="18" r="2"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path d="M8 21h8"/>',
  open: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
};
const icon = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;
$$('[data-icon]').forEach((el) => { el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon, el.classList.contains('send') ? 18 : 18)); });

// ---------- Stato ----------
const prefs = (() => { try { return JSON.parse(localStorage.getItem('localai.prefs') || '{}'); } catch { return {}; } })();
const savePrefs = () => { try { localStorage.setItem('localai.prefs', JSON.stringify(prefs)); } catch {} };

const state = {
  config: null,
  convs: [],
  conv: null,
  tool: null,
  computer: false,
  think: !!prefs.think,
  gpu: null,
  view: 'chat',
  stick: true,
};

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (!opts.raw && data.code === 'auth_required') showLogin();
    if (!opts.raw && data.code === 'password_change_required') showPasswordForm(true);
    throw Object.assign(new Error(data.error || `Errore ${res.status}`), { status: res.status, code: data.code });
  }
  return data;
}

// ---------- Markdown ----------
marked.use({
  gfm: true, breaks: false,
  renderer: {
    code({ text, lang }) {
      const l = (lang || '').split(/\s/)[0];
      return `<div class="codeblock"><div class="codeblock-head"><span>${esc(l || 'codice')}</span><button type="button" data-copy-code>${icon('copy', 14)}Copia</button></div><pre><code>${esc(text)}</code></pre></div>`;
    },
    link({ href, text }) {
      return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    },
  },
});
// I modelli a volte scrivono simboli in LaTeX ($\rightarrow$): li convertiamo nei caratteri corrispondenti
const LATEX = { rightarrow: '→', to: '→', leftarrow: '←', Rightarrow: '⇒', leftrightarrow: '↔', times: '×', cdot: '·', geq: '≥', ge: '≥', leq: '≤', le: '≤', approx: '≈', neq: '≠', pm: '±', degree: '°', euro: '€' };
const fixLatex = (t) => t.replace(/\$\s*\\(\w+)\s*\$/g, (m, k) => LATEX[k] || m);
// Formule matematiche: $...$ e \(...\) in linea, $$...$$ e \[...\] a blocco (KaTeX, servito in locale)
const tex = (src, display) => {
  try { return katex.renderToString(src, { displayMode: display, throwOnError: false, output: 'html' }); }
  catch { return esc(src); }
};
const looksLikeMath = (t) => /[\\^_=]/.test(t);
marked.use({ extensions: [
  {
    name: 'blockMath', level: 'block',
    start: (src) => src.match(/\$\$|\\\[/)?.index,
    tokenizer(src) {
      const m = /^\$\$([\s\S]+?)\$\$/.exec(src) || /^\\\[([\s\S]+?)\\\]/.exec(src);
      if (m) return { type: 'blockMath', raw: m[0], text: m[1].trim() };
    },
    renderer: (t) => `<div class="math-block">${tex(t.text, true)}</div>`,
  },
  {
    name: 'inlineMath', level: 'inline',
    start: (src) => src.match(/\$|\\\(/)?.index,
    tokenizer(src) {
      const m = /^\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$/.exec(src) || /^\\\(([\s\S]+?)\\\)/.exec(src);
      if (m && looksLikeMath(m[1])) return { type: 'inlineMath', raw: m[0], text: m[1] };
    },
    renderer: (t) => tex(t.text, false),
  },
] });
const renderMd = (text) => DOMPurify.sanitize(marked.parse(fixLatex(text || '')), { ADD_ATTR: ['target', 'data-copy-code'] });

async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  if (btn) {
    const old = btn.innerHTML;
    btn.innerHTML = icon('check', 14) + (btn.textContent.trim() ? 'Copiato' : '');
    setTimeout(() => { btn.innerHTML = old; }, 1400);
  }
}

// ---------- Elementi ----------
const el = {
  app: $('#app'), thread: $('#thread'), scroller: $('#scroller'), welcome: $('#welcome'),
  input: $('#input'), composer: $('#composer'), send: $('#send'), opts: $('#opts'),
  convList: $('#conv-list'), modelName: $('#model-name'), modelMenu: $('#model-menu'),
  gpuPill: $('#gpu-pill'), gpuLabel: $('#gpu-label'), gpuMenu: $('#gpu-menu'),
  toBottom: $('#to-bottom'), gallery: $('#gallery'), lightbox: $('#lightbox'), lbBody: $('#lb-body'),
  projects: $('#projects'), memory: $('#memory'),
};

// ---------- Sidebar ----------
const isMobile = () => matchMedia('(max-width: 860px)').matches;
function setSidebar(open) {
  el.app.classList.toggle('collapsed', !open);
  if (!isMobile()) { prefs.sidebar = open; savePrefs(); }
}
setSidebar(isMobile() ? false : prefs.sidebar !== false);
$('#btn-collapse').onclick = () => setSidebar(false);
$('#btn-open').onclick = () => setSidebar(true);
$('#scrim').onclick = () => setSidebar(false);
$('#btn-new').onclick = () => { newChat(); if (isMobile()) setSidebar(false); };
$('#btn-gallery').onclick = () => { openGallery(); if (isMobile()) setSidebar(false); };
$('#btn-projects').onclick = () => { openProjects(); if (isMobile()) setSidebar(false); };
$('#btn-memory').onclick = () => { openMemory(); if (isMobile()) setSidebar(false); };

function groupLabel(ts) {
  const d = new Date(ts), now = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = (day(now) - day(d)) / 86400000;
  if (diff < 1) return 'Oggi';
  if (diff < 2) return 'Ieri';
  if (diff < 7) return 'Ultimi 7 giorni';
  if (diff < 30) return 'Ultimi 30 giorni';
  return 'Meno recenti';
}

function renderConvList() {
  let html = '', last = null;
  for (const c of state.convs) {
    const g = c.pinned ? 'Fissate' : groupLabel(c.updatedAt);
    if (g !== last) { html += `<div class="conv-group">${g}</div>`; last = g; }
    html += `<div class="conv ${state.conv?.id === c.id ? 'active' : ''}" data-id="${c.id}">
      <span class="conv-title">${esc(c.title)}</span>
      <span class="conv-actions">
        <button data-act="rename" title="Rinomina">${icon('pencil', 14)}</button>
        <button data-act="delete" title="Elimina">${icon('trash', 14)}</button>
      </span></div>`;
  }
  el.convList.innerHTML = html || '<div class="conv-group">Nessuna conversazione</div>';
}

el.convList.addEventListener('click', async (e) => {
  const row = e.target.closest('.conv');
  if (!row) return;
  const id = row.dataset.id;
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'delete') {
    if (!confirm('Eliminare questa conversazione e i media generati?')) return;
    await api(`/api/conversations/${id}`, { method: 'DELETE' });
    state.convs = state.convs.filter((c) => c.id !== id);
    if (state.conv?.id === id) newChat(); else renderConvList();
    return;
  }
  if (act === 'rename') {
    const c = state.convs.find((x) => x.id === id);
    const title = row.querySelector('.conv-title');
    const input = Object.assign(document.createElement('input'), { value: c.title });
    title.replaceWith(input); input.focus(); input.select();
    const done = async (ok) => {
      if (ok && input.value.trim() && input.value.trim() !== c.title) {
        c.title = input.value.trim();
        await api(`/api/conversations/${id}`, { method: 'PATCH', body: { title: c.title } }).catch(() => {});
        if (state.conv?.id === id) state.conv.title = c.title;
      }
      renderConvList();
    };
    input.onkeydown = (ev) => { if (ev.key === 'Enter') done(true); if (ev.key === 'Escape') done(false); };
    input.onblur = () => done(true);
    return;
  }
  openConv(id);
  if (isMobile()) setSidebar(false);
});

async function loadConvs() {
  state.convs = await api('/api/conversations').catch(() => []);
  renderConvList();
}

// ---------- Viste / routing ----------
function showView(v) {
  state.view = v;
  $('#view-chat').hidden = v !== 'chat';
  $('#view-gallery').hidden = v !== 'gallery';
  $('#view-projects').hidden = v !== 'projects';
  $('#view-memory').hidden = v !== 'memory';
  $('#btn-gallery').classList.toggle('active', v === 'gallery');
  $('#btn-projects').classList.toggle('active', v === 'projects');
  $('#btn-memory').classList.toggle('active', v === 'memory');
  // fuori dalla chat il modello non serve: al suo posto il nome della pagina
  const title = { gallery: 'Galleria', projects: 'Progetti', memory: 'Memoria' }[v];
  $('.model-picker').hidden = !!title;
  $('#view-title').hidden = !title;
  $('#view-title').textContent = title || '';
  closeMenus();
}

function newChat(push = true) {
  state.conv = null;
  state.computer = false;
  renderOpts();
  renderConvProject();
  showView('chat');
  el.thread.innerHTML = '';
  el.welcome.hidden = false;
  document.title = 'LocalAI';
  if (push && location.pathname !== '/') history.pushState(null, '', '/');
  renderConvList();
  updateSend();
  focusInput();
}

async function openConv(id, push = true) {
  showView('chat');
  let c;
  try { c = await api(`/api/conversations/${id}`); }
  catch { return newChat(); }
  state.conv = c;
  state.computer = !!c.computer;
  renderOpts();
  renderConvProject();
  el.welcome.hidden = true;
  el.thread.innerHTML = '';
  for (const m of c.messages) renderMessage(m);
  document.title = `${c.title} · LocalAI`;
  if (push && location.pathname !== `/c/${id}`) history.pushState(null, '', `/c/${id}`);
  renderConvList();
  updateSend();
  scrollToBottom(true);
}

window.addEventListener('popstate', route);
function route() {
  const m = location.pathname.match(/^\/c\/([\w-]+)/);
  if (m) openConv(m[1], false);
  else if (location.pathname.startsWith('/galleria')) openGallery(false);
  else if (location.pathname.startsWith('/progetti/')) openProject(decodeURIComponent(location.pathname.slice(10)), false);
  else if (location.pathname.startsWith('/progetti')) openProjects(false);
  else if (location.pathname.startsWith('/memoria')) openMemory(false);
  else newChat(false);
}

// ---------- Scroll ----------
el.scroller.addEventListener('scroll', () => {
  const gap = el.scroller.scrollHeight - el.scroller.scrollTop - el.scroller.clientHeight;
  state.stick = gap < 140;
  el.toBottom.hidden = gap < 400;
});
el.toBottom.onclick = () => scrollToBottom(true);
function scrollToBottom(force) {
  if (force || state.stick) el.scroller.scrollTop = el.scroller.scrollHeight;
}

// ---------- Messaggi ----------
const findMsg = (id) => state.conv?.messages.find((m) => m.id === id);

function upsertMsg(m) {
  if (!state.conv) return m;
  const i = state.conv.messages.findIndex((x) => x.id === m.id);
  if (i >= 0) { Object.assign(state.conv.messages[i], m); return state.conv.messages[i]; }
  state.conv.messages.push(m);
  return m;
}

function renderMessage(m) {
  let node = document.getElementById(`m-${m.id}`);
  if (m.role === 'user') {
    if (node) return;
    if (m.auto) {
      // messaggi automatici: ripresa dopo le immagini, o il coordinatore della coda (con il dettaglio apribile)
      el.thread.insertAdjacentHTML('beforeend', m.autoLabel
        ? `<details class="msg msg-auto" id="m-${m.id}"><summary>${icon('refresh', 13)}${esc(m.autoLabel)}</summary><pre>${esc(m.content)}</pre></details>`
        : `<div class="msg msg-auto" id="m-${m.id}">${icon('refresh', 13)}Immagini pronte: continuo il lavoro</div>`);
      return;
    }
    const TOOL_LABEL = { image: ['image', 'Immagine'], video: ['video', 'Video'], web: ['globe', 'Ricerca web'] };
    const tl = TOOL_LABEL[m.tool];
    const tag = tl ? `<div class="tag">${icon(tl[0], 13)}${tl[1]}</div>` : '';
    const imgs = (m.attachments || []).map((a, i) => a.kind === 'document'
      ? `<a class="doc-chip" href="${esc(a.url)}" target="_blank" rel="noopener">${icon('doc', 18)}<span><b>${esc(a.name)}</b><small>${a.pages} ${a.pages === 1 ? 'pagina' : 'pagine'}${a.scanned ? ' · senza testo' : a.ocr ? ' · OCR' : ''}</small></span></a>`
      : a.kind === 'audio'
        ? `<div class="doc-chip tune-chip">${icon('mic', 18)}<span><b>Melodia canticchiata</b><small>${esc(melodyFacts(a))}</small></span><audio src="${esc(a.url)}" controls preload="none"></audio></div>`
        : `<img src="${esc(a.url)}" alt="" data-att="${i}" loading="lazy">`).join('');
    el.thread.insertAdjacentHTML('beforeend', `<div class="msg msg-user" id="m-${m.id}">${imgs ? `<div class="user-images">${imgs}</div>` : ''}${m.content || tag ? `<div class="bubble">${tag}${esc(m.content)}</div>` : ''}</div>`);
    return;
  }
  if (!node) {
    el.thread.insertAdjacentHTML('beforeend', `<div class="msg msg-ai" id="m-${m.id}">
      <div class="avatar">${icon('spark', 16)}</div>
      <div class="ai-body">
        <details class="thinking" hidden><summary>${icon('right', 14)}<span></span></summary><div class="thinking-text"></div></details>
        <details class="steps" hidden><summary>${icon('globe', 14)}<span class="steps-title"></span>${icon('right', 13)}</summary><div class="steps-list"></div></details>
        <div class="ws-actions" hidden></div>
        <div class="status-line" hidden></div>
        <div class="md"></div>
        <div class="media-grid"></div>
        <div class="sources" hidden></div>
        <div class="msg-error" hidden></div>
        <div class="msg-tools" hidden></div>
      </div></div>`);
    node = document.getElementById(`m-${m.id}`);
  }
  const live = m.status === 'pending' || m.status === 'streaming' || m.status === 'waiting';
  $('.avatar', node).classList.toggle('live', live);

  // Ragionamento
  const th = $('.thinking', node);
  th.hidden = !m.thinking;
  if (m.thinking) {
    $('summary span', th).textContent = live && !m.content ? 'Sto ragionando…' : 'Ragionamento';
    $('.thinking-text', th).textContent = m.thinking;
  }

  renderSteps(node, m, live);
  renderComputer(node, m);

  // Stato (attesa GPU / caricamento)
  const st = $('.status-line', node);
  const showStatus = live && !m.content && !m.thinking && !(m.media || []).length && !(m.steps || []).some((s) => !WS_STEP.has(s.type) || s.status === 'running');
  st.hidden = !showStatus;
  if (showStatus) {
    const txt = m.status === 'waiting' ? 'GPU occupata, attendere...' : '';
    st.innerHTML = `<span class="typing"><i></i><i></i><i></i></span>${txt ? `<span>${txt}</span>` : ''}`;
  }

  const md = $('.md', node);
  md.innerHTML = renderMd(m.content);
  md.classList.toggle('cursor', m.status === 'streaming' && !!m.content && !(m.media || []).length);

  for (const media of m.media || []) renderMedia(m, media);
  $('.media-grid', node).classList.toggle('multi', (m.media || []).filter((x) => x.type === 'image').length > 1);

  renderSources(node, m, live);

  const err = $('.msg-error', node);
  err.hidden = !m.error;
  if (m.error) err.textContent = `⚠ ${m.error}`;

  const tools = $('.msg-tools', node);
  tools.hidden = live || !m.content;
  if (!tools.hidden && !tools.childElementCount) {
    // in "k" da 1024 token, come si indica la finestra (16k = 16384)
    const k = (n) => `${(n / 1024).toFixed(1).replace(/\.0$/, '').replace('.', ',')}k`;
    const stats = [
      m.stats?.evalCount && m.stats?.evalMs ? `${(m.stats.evalCount / (m.stats.evalMs / 1000)).toFixed(0)} tok/s` : '',
      m.stats?.ctxUsed && m.stats?.numCtx ? `contesto ${k(m.stats.ctxUsed)}/${k(m.stats.numCtx)}` : '',
    ].filter(Boolean).join(' · ');
    tools.innerHTML = `<button data-copy-msg title="Copia">${icon('copy', 16)}</button>${stats ? `<span class="stats" title="Velocità di scrittura e token usati della finestra di contesto (stima)">${stats}</span>` : ''}`;
  }
  if (m.status === 'stopped' && !m.content && !(m.media || []).length) md.innerHTML = '<p style="color:var(--faint)">Interrotto.</p>';
}

// ---------- Ricerca web: passaggi ----------
const domain = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

function renderSteps(node, m, live) {
  const box = $('.steps', node);
  const steps = (m.steps || []).filter((s) => !WS_STEP.has(s.type));
  box.hidden = !steps.length;
  if (!steps.length) return;
  const running = steps.find((s) => s.status === 'running');
  const reads = steps.filter((s) => s.type === 'read' && s.status === 'done').length;
  const searches = steps.filter((s) => s.type === 'search').length;
  const visions = steps.filter((s) => s.type === 'vision').length;
  const docSteps = steps.filter((s) => s.type === 'document');
  const memNotes = steps.filter((s) => s.type === 'memory').reduce((n, s) => n + (s.notes?.length || 0), 0);
  const pdfSteps = steps.filter((s) => s.type === 'pdf');
  const parts = [];
  if (memNotes) parts.push(memNotes === 1 ? '1 nota dalla memoria' : `${memNotes} note dalla memoria`);
  if (pdfSteps.length) parts.push(pdfSteps.some((s) => s.status === 'error') ? 'PDF non riuscito' : 'PDF pronto');
  if (docSteps.length) parts.push('Documento consultato');
  if (visions) parts.push(visions === 1 ? 'Immagine analizzata' : `${visions} immagini analizzate`);
  if (searches) parts.push(`${searches} ${searches === 1 ? 'ricerca' : 'ricerche'}`);
  if (reads) parts.push(`${reads} ${reads === 1 ? 'pagina letta' : 'pagine lette'}`);
  $('.steps-title', box).textContent = running
    ? (running.type === 'pdf' ? (running.text || 'Lavoro sui PDF…') : running.type === 'document' ? (running.text || 'Leggo il documento…') : running.type === 'vision' ? `Analizzo l'${running.title}…` : running.type === 'search' ? `Cerco «${running.query}»…` : `Leggo ${domain(running.url)}…`)
    : parts.join(' · ');
  $('summary > svg', box).outerHTML = icon(searches ? 'globe' : docSteps.length || pdfSteps.length ? 'doc' : memNotes && !visions ? 'brain' : 'eye', 14);
  box.classList.toggle('live', !!running);
  // il PDF creato si scarica da qui: il riquadro resta aperto
  if (box.dataset.auto !== 'off') box.open = (live && !m.content) || pdfSteps.some((s) => s.files?.length);
  $('.steps-list', box).innerHTML = steps.map((s) => {
    const state = s.status === 'running' ? '<span class="spin"></span>' : s.status === 'error' ? `<span class="step-err" title="${esc(s.error || '')}">non riuscita</span>` : '';
    if (s.type === 'memory') {
      return `<div class="step">${icon('brain', 14)}<div class="step-body"><div>Note dalla <a href="/memoria" data-memory-link>memoria</a></div>${(s.notes || []).map((n) => `<div class="faint">#${n.id} · ${esc(n.type)}${n.scope ? ' · progetto' : ''}: ${esc(n.text)}</div>`).join('')}</div></div>`;
    }
    if (s.type === 'pdf') {
      const what = (s.ops || []).map((o) => ({ merge: 'unione', ocr: 'OCR', compress: 'riduzione del peso' })[o] || o).join(' + ');
      const files = (s.files || []).map((f) => `<a class="doc-chip" href="${esc(f.url)}" download="${esc(f.name)}">${icon('download', 16)}<span><b>${esc(f.name)}</b><small>${fmtSize(f.size)}</small></span></a>`).join('');
      return `<div class="step">${icon('doc', 14)}<div class="step-body"><div>PDF (${esc(what)}): <b>${esc(s.title || '')}</b> ${state}</div>${s.text && s.status === 'running' ? `<div class="faint">${esc(s.text)}</div>` : ''}${files ? `<div class="srcs">${files}</div>` : ''}</div></div>`;
    }
    if (s.type === 'document') {
      return `<div class="step">${icon('doc', 14)}<div class="step-body"><div>${s.status === 'running' ? 'Analisi' : 'Documento'}: <b>${esc(s.title || '')}</b> ${state}</div>${s.text ? `<div class="faint" style="white-space:pre-wrap">${esc(s.text)}</div>` : ''}</div></div>`;
    }
    if (s.type === 'vision') {
      return `<div class="step">${icon('eye', 14)}<div class="step-body"><div>Lettura dell'${esc(s.title || 'immagine')} con il modello visivo ${state}</div>${s.text ? `<div class="vision-text">${esc(s.text)}</div>` : ''}</div></div>`;
    }
    if (s.type === 'search') {
      const chips = (s.results || []).map((r) => `<a class="src" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" title="${esc(r.title)}">${esc(domain(r.url))}</a>`).join('');
      return `<div class="step">${icon('search', 14)}<div class="step-body"><div>Ricerca: <b>${esc(s.query)}</b> ${state}</div>${chips ? `<div class="srcs">${chips}</div>` : ''}</div></div>`;
    }
    return `<div class="step">${icon('page', 14)}<div class="step-body"><div>Lettura: <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || domain(s.url))}</a> <span class="faint">${esc(domain(s.url))}</span> ${state}</div></div></div>`;
  }).join('');
}

// ---------- Modalità Computer: file creati e comandi ----------
const WS_STEP = new Set(['file', 'command']);
const fmtSize = (n) => (n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1).replace('.', ',')} KB` : `${(n / 1048576).toFixed(1).replace('.', ',')} MB`);
/** URL di un file della cartella di lavoro (porta separata, stesso indirizzo da cui si usa l'app: funziona anche da telefono). */
function wsUrl(p, download = false) {
  const ws = state.config?.workspace;
  if (!ws) return '#';
  const enc = String(p).split('/').map(encodeURIComponent).join('/');
  // in HTTPS (tailscale serve) i file passano da una porta HTTPS a parte: il browser non mescola http e https
  const port = location.protocol === 'https:' && ws.httpsPort ? ws.httpsPort : ws.port;
  return `${location.protocol}//${location.hostname}:${port}/${ws.token}/${enc}${download ? '?download' : ''}`;
}
function wsLinks(p, { dir = false, bare = false } = {}) {
  if (!p) return '';
  const viewable = dir || /\.(html?|txt|md|json|css|js|py|ps1|bat|csv|svg|png|jpe?g|gif|webp|pdf|mp3|wav|ogg)$/i.test(p);
  const web = dir || /\.html?$/i.test(p);
  const links = `${viewable ? `<a href="${esc(wsUrl(dir ? `${p}/` : p))}" target="_blank" rel="noopener">${icon(web ? 'play' : 'open', 13)}${web ? 'Apri' : 'Vedi'}</a>` : ''}${dir ? '' : `<a href="${esc(wsUrl(p, true))}">${icon('download', 13)}Scarica</a>`}`;
  return bare ? links : `<span class="ws-links">${links}</span>`;
}
/** Percorso di un passaggio rispetto alla cartella di lavoro (nei task dei progetti è relativo al progetto). */
const stepPath = (s) => (s.base ? `${s.base}/${s.path}` : s.path);
const FILE_LABEL = { list: 'Elenco file', read: 'Letto', write: 'Scritto', delete: 'Eliminato', word: 'Documento Word', pdf: 'PDF', image: 'Immagine', append: 'Continuo', audio: 'Audio', edit: 'Modificato', restore: 'Ripristinato', install: 'Librerie', script: 'Script eseguito', ocr: 'OCR' };

function renderComputer(node, m) {
  const box = $('.ws-actions', node);
  // le letture e gli elenchi sono dettagli: si mostrano solo mentre sono in corso o se falliscono
  // i blocchi aggiunti a un file (append) si mostrano come dimensione aggiornata del file scritto
  const grown = new Map();
  for (const s of m.steps || []) if (s.action === 'append' && s.status === 'done') grown.set(s.path, s.size);
  const steps = (m.steps || []).filter((s) => WS_STEP.has(s.type) && !(['read', 'list', 'append'].includes(s.action) && s.status === 'done'))
    .map((s) => (s.action === 'write' && grown.has(s.path) ? { ...s, size: grown.get(s.path) } : s));
  box.hidden = !steps.length;
  if (!steps.length) { box.innerHTML = ''; return; }
  box.innerHTML = steps.map((s) => {
    const spin = s.status === 'running' ? '<span class="spin"></span>' : '';
    const err = s.status === 'error' ? `<div class="step-err">${esc(s.error || 'non riuscito')}</div>` : '';
    if (s.type === 'file') {
      if (s.action === 'audio') {
        // musica ed effetti creati nella cartella di lavoro: generati a fine turno, poi si ascoltano qui
        const what = s.kind === 'sfx' ? 'effetto sonoro' : 'musica';
        const head = s.status === 'done' ? `Audio creato (${what})` : s.status === 'error' ? `Audio non creato (${what})` : `Genero ${s.kind === 'sfx' ? 'l\'effetto sonoro' : 'la musica'}…${s.progress ? ` ${s.progress}%` : ''}`;
        const player = s.status === 'done' ? `<audio class="ws-audio" src="${esc(wsUrl(stepPath(s)))}" controls preload="none"></audio>` : '';
        return `<div class="ws-act"><div class="ws-act-head">${icon('audio', 14)}<span>${head}</span><b>${esc(s.path || '')}</b>${s.status === 'done' ? `<span class="faint">${fmtSize(s.size)}</span>${wsLinks(stepPath(s))}` : spin}</div>${player}${err}</div>`;
      }
      if (s.action === 'tasks') {
        // chat del progetto: task messi in coda
        const head = s.status === 'error' ? 'Task non aggiunti' : s.status === 'done' ? `${s.tasks.length === 1 ? 'Task aggiunto' : `${s.tasks.length} task aggiunti`} alla coda${s.started ? ' · coda avviata' : s.active ? '' : ' · coda in pausa'}` : 'Aggiungo i task…';
        const list = (s.tasks || []).map((t) => `<li>${esc(t.title)}</li>`).join('');
        const pid = s.project || state.conv?.project?.id;
        const go = s.status === 'done' && pid ? `<button class="linkish" data-open-project="${esc(pid)}">apri il progetto</button>` : '';
        return `<div class="ws-act"><div class="ws-act-head">${icon('folder', 14)}<span>${head}</span>${spin}${go}</div>${list ? `<ol class="ws-tasks">${list}</ol>` : ''}${err}</div>`;
      }
      if (s.action === 'history') {
        const head = s.status === 'error' ? 'Storia del progetto non disponibile' : s.status === 'done' ? `Storia: ${esc(s.what || '')}` : 'Consulto la storia del progetto…';
        return `<div class="ws-act"><div class="ws-act-head">${icon('refresh', 14)}<span>${head}</span>${spin}</div>${err}</div>`;
      }
      if (s.action === 'queue') {
        const head = s.status === 'error' ? 'Coda non modificata' : s.status === 'done' ? `Coda: ${esc(s.what || '')}` : 'Gestisco la coda…';
        return `<div class="ws-act"><div class="ws-act-head">${icon('folder', 14)}<span>${head}</span>${spin}${s.status === 'done' && state.conv?.project ? `<button class="linkish" data-open-project="${esc(state.conv.project.id)}">apri il progetto</button>` : ''}</div>${err}</div>`;
      }
      if (s.action === 'server') {
        const head = s.status === 'error' ? 'Server del progetto: non riuscito' : s.status === 'done' ? `Server del progetto: ${esc(s.what || '')}` : 'Server del progetto…';
        return `<div class="ws-act"><div class="ws-act-head">${icon('play', 14)}<span>${head}</span>${spin}</div>${err}</div>`;
      }
      if (s.action === 'check') {
        // chat del progetto: test e pagina nel browser, come la verifica della coda
        const checks = (s.checks || []).map((c) => `<div class="${c.ok === true ? 'ws-ok' : c.ok === false ? 'step-err' : 'faint'}">${c.ok === true ? '✓' : c.ok === false ? '✗' : '–'} ${esc(c.summary)}</div>`).join('');
        const head = s.status === 'done' ? 'Verifica del progetto' : s.status === 'error' ? 'Verifica non riuscita' : `Verifico il progetto${s.command ? ` (${esc(s.command)})` : ''}…`;
        const judging = s.judging ? `<div class="faint"><span class="spin"></span> Un modello che legge le immagini guarda lo screenshot…</div>` : '';
        const shot = s.shot ? `<a href="/media/${esc(s.shot)}" target="_blank" rel="noopener"><img class="ws-shot" src="/media/${esc(s.shot)}" alt="Screenshot" loading="lazy"></a>` : '';
        return `<div class="ws-act"><div class="ws-act-head">${icon('search', 14)}<span>${head}</span>${spin}</div>${checks || (s.status === 'done' ? '<div class="faint">Niente da verificare (nessun test e nessuna pagina)</div>' : '')}${judging}${shot}${err}</div>`;
      }
      if (s.action === 'image' && s.status === 'done') return `<div class="ws-act"><div class="ws-act-head">${icon('image', 14)}<span>Immagine salvata</span><b>${esc(s.path)}</b><span class="faint">${fmtSize(s.size)}</span>${wsLinks(stepPath(s))}</div></div>`;
      const label = s.action === 'write' ? (s.status !== 'done' ? 'Scrittura' : s.created ? 'Creato' : 'Aggiornato') : FILE_LABEL[s.action] || s.action;
      const extra = s.action === 'install' && s.what ? `<span class="faint">${esc(s.what)}</span>` : s.action === 'word' && s.method ? `<span class="faint">${esc(s.method)}</span>` : s.action === 'ocr' && s.status === 'done' ? `<span class="faint">${s.converted} ${s.converted === 1 ? 'file convertito' : 'file convertiti'}${s.failed ? `, ${s.failed} no` : ''}</span>` : s.size != null ? `<span class="faint">${fmtSize(s.size)}</span>` : '';
      const links = s.status === 'done' && (['write', 'edit', 'restore', 'word', 'pdf'].includes(s.action) || (s.action === 'ocr' && s.converted === 1)) ? wsLinks(stepPath(s)) : '';
      return `<div class="ws-act"><div class="ws-act-head">${icon(['word', 'pdf', 'ocr'].includes(s.action) ? 'doc' : 'page', 14)}<span>${label}</span><b>${esc(s.path || '')}</b>${extra}${spin}${links}</div>${err}</div>`;
    }
    const where = s.cwd ? ` <span class="faint">in ${esc(s.cwd)}</span>` : '';
    const res = s.status === 'done'
      ? `<span class="${s.exitCode === 0 ? 'ws-ok' : 'step-err'}">${s.timedOut ? 'interrotto (tempo scaduto)' : `uscita ${s.exitCode}`}</span>`
      : s.status === 'declined' ? '<span class="faint">non eseguito</span>' : '';
    const confirm = s.status === 'confirm' ? `<div class="ws-confirm">Vuoi eseguire questo comando sul PC?
        <button class="btn primary" data-cmd="${s.id}" data-approve="1">Esegui</button><button class="btn" data-cmd="${s.id}" data-approve="0">Annulla</button></div>` : '';
    const out = s.output ? `<pre>${esc(s.output)}</pre>` : '';
    return `<div class="ws-act${s.status === 'confirm' ? ' confirm' : ''}"><div class="ws-act-head">${icon('terminal', 14)}<code>${esc(s.command)}</code>${where}${spin}${res}</div>${confirm}${out}${err}</div>`;
  }).join('');
}

document.addEventListener('click', (e) => {
  const op = e.target.closest('[data-open-project]');
  if (op) { e.preventDefault(); openProject(op.dataset.openProject); }
});

/**
 * Notifiche dei progetti: un avviso nell'app (clic = apri il progetto) e, se la scheda non è in primo piano
 * e l'utente le ha permesse, una notifica di sistema.
 */
function showNotice(n) {
  const box = $('#notices') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'notices', className: 'notices' }));
  const el2 = document.createElement('button');
  el2.className = `notice ${n.level || 'info'}`;
  el2.innerHTML = `${icon(n.level === 'warn' ? 'alert' : n.level === 'ok' ? 'check' : 'folder', 16)}<span><b>${esc(n.project)}: ${esc(n.title)}</b>${n.body ? `<small>${esc(n.body)}</small>` : ''}</span>`;
  const close = () => el2.remove();
  el2.onclick = () => { close(); openProject(n.projectId); };
  box.prepend(el2);
  setTimeout(close, n.level === 'warn' ? 30000 : 10000);
  if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const sys = new Notification(`${n.project}: ${n.title}`, { body: n.body || '', tag: `pj-${n.projectId}-${n.at}` });
      sys.onclick = () => { window.focus(); openProject(n.projectId); sys.close(); };
    } catch {}
  }
}

/**
 * Barra in cima alle chat dei progetti: di che progetto è, stato della coda e link al progetto.
 * pj = riepilogo arrivato dagli eventi (altrimenti si chiede la lista dei progetti).
 */
async function renderConvProject(pj) {
  const bar = $('#conv-project');
  const c = state.conv;
  if (!c?.projectChat || !c.project) { bar.hidden = true; bar.innerHTML = ''; return; }
  bar.hidden = false;
  if (!pj) {
    bar.innerHTML = `${icon('folder', 15)}<span>Chat del progetto <b>${esc(c.project.name)}</b></span><span class="grow"></span><button class="btn ghost" data-open-project="${esc(c.project.id)}">Apri il progetto</button>`;
    pj = (await api('/api/projects').catch(() => [])).find((x) => x.id === c.project.id);
    if (!pj || state.conv !== c) return;
  }
  const status = [pj.total ? `${pj.done} di ${pj.total} task fatti` : 'nessun task', pj.queued ? `${pj.queued} in coda` : '', pj.running ? `ora: ${pj.running}` : '', pj.waiting ? 'in attesa di Ollama' : pj.active ? 'coda attiva' : pj.queued ? 'coda in pausa' : ''].filter(Boolean).join(' · ');
  bar.innerHTML = `${icon('folder', 15)}<span>Chat del progetto <b>${esc(c.project.name)}</b> <span class="faint">· ${esc(status)}</span></span><span class="grow"></span><button class="btn ghost" data-open-project="${esc(c.project.id)}">Apri il progetto</button>`;
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cmd]');
  if (!b || !state.conv) return;
  b.parentElement.querySelectorAll('button').forEach((x) => { x.disabled = true; });
  try { await api(`/api/conversations/${state.conv.id}/commands/${b.dataset.cmd}`, { body: { approve: b.dataset.approve === '1' } }); }
  catch (err) { alert(err.message); b.parentElement.querySelectorAll('button').forEach((x) => { x.disabled = false; }); }
});

/** Fonti consultate (dai passaggi reali, mai dal testo del modello): pagine lette, altrimenti i primi risultati. */
function renderSources(node, m, live) {
  const box = $('.sources', node);
  const steps = m.steps || [];
  const read = steps.filter((s) => s.type === 'read' && s.status === 'done').map((s) => ({ url: s.url, title: s.title }));
  const list = read.length ? read : steps.flatMap((s) => s.results || []).slice(0, 4);
  const uniq = [...new Map(list.map((x) => [x.url, x])).values()];
  box.hidden = live || !uniq.length;
  if (box.hidden) return;
  box.innerHTML = `<div class="sources-title">Fonti</div><div class="sources-list">${uniq.map((x, i) => `
    <a class="source" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.url)}">
      <span class="n">${i + 1}</span><span class="t">${esc(x.title || domain(x.url))}</span><span class="d">${esc(domain(x.url))}</span>
    </a>`).join('')}</div>`;
}

// se l'utente apre/chiude a mano il riquadro, non lo tocchiamo più automaticamente
document.addEventListener('click', (e) => {
  const sum = e.target.closest('.steps > summary');
  if (sum) sum.parentElement.dataset.auto = 'off';
});

const pending = new Set();
function scheduleRender(m) {
  if (pending.has(m.id)) return;
  pending.add(m.id);
  requestAnimationFrame(() => { pending.delete(m.id); renderMessage(m); scrollToBottom(); });
}

el.thread.addEventListener('click', (e) => {
  const cc = e.target.closest('[data-copy-code]');
  if (cc) return copyText(cc.closest('.codeblock').querySelector('code').textContent, cc);
  const cm = e.target.closest('[data-copy-msg]');
  if (cm) return copyText(findMsg(cm.closest('.msg').id.slice(2))?.content || '', cm);
  const act = e.target.closest('[data-media-act]');
  if (act) return mediaAction(act);
  const ui = e.target.closest('.user-images img');
  if (ui) {
    const m = findMsg(ui.closest('.msg').id.slice(2));
    const a = m?.attachments?.[ui.dataset.att];
    if (a) openLightbox({ url: a.url, type: 'image', id: a.id || 'img', workflowName: 'Immagine allegata', prompt: a.description || '', width: a.width, height: a.height });
    return;
  }
  const img = e.target.closest('img.result');
  if (img) {
    const card = img.closest('.media-card');
    const m = findMsg(card.dataset.msg);
    openLightbox(m?.media.find((x) => x.id === card.dataset.id));
  }
});

// ---------- Media ----------
const PHASES = {
  'Modello': 'Carico il modello', 'Text encoder': 'Carico il text encoder', 'Video VAE': 'Carico il VAE', 'Audio VAE': 'Carico il VAE audio',
  'VAE': 'Carico il VAE', 'Prompt': 'Codifica del prompt', 'Prompt / dimensioni / durata': 'Codifica del prompt',
  'Sampler': 'Generazione', 'SamplerCustomAdvanced': 'Generazione', 'VAEDecode': 'Decodifica',
  'VAEDecodeAudio': 'Decodifica audio', 'CreateVideo': 'Montaggio video', 'SaveVideo': 'Salvataggio', 'SaveImage': 'Salvataggio',
};
const fmtTime = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; };

function statusText(md) {
  switch (md.status) {
    case 'engineering': return 'Scrivo il prompt…';
    case 'queued': return 'In coda';
    case 'running': return `<span class="elapsed" data-start="${md.startedAt || Date.now()}">${fmtTime(Date.now() - (md.startedAt || Date.now()))}</span>`;
    case 'done': return md.startedAt && md.finishedAt ? `in ${fmtTime(md.finishedAt - md.startedAt)}` : '';
    case 'error': return 'Errore';
    case 'cancelled': return 'Annullato';
    default: return '';
  }
}

function renderMedia(msg, md) {
  const node = document.getElementById(`m-${msg.id}`);
  if (!node) return;
  const grid = $('.media-grid', node);
  let card = grid.querySelector(`[data-id="${md.id}"]`);
  const ratio = (md.width || 1) / (md.height || 1);
  const sig = `${md.status}|${md.url || ''}`;

  if (!card) {
    card = document.createElement('div');
    card.className = 'media-card';
    card.dataset.id = md.id;
    card.dataset.msg = msg.id;
    grid.append(card);
  }
  if (card.dataset.sig !== sig) {
    card.dataset.sig = sig;
    const isAudio = md.type === 'audio';
    card.style.maxWidth = `${isAudio ? 460 : Math.min(560, Math.round(460 * ratio))}px`;
    // video lunghi: «parte 2/3 · 20 s» (ogni pezzo contiene il video intero fin lì)
    const meta = [md.part?.total > 1 ? `parte ${md.part.index}/${md.part.total}` : md.mode === 'continue' ? 'continuazione' : '',
      md.aspect, md.seconds ? `${md.totalSeconds || md.seconds} s` : '', md.width && md.height ? `${md.width}×${md.height}` : '', md.faceKept ? 'volto originale' : '',
      isAudio && md.mode !== 'sfx' ? [md.melodyFile ? 'dalla tua melodia' : '', md.bpm ? `${md.bpm} BPM` : '', md.keyscale, md.lyrics && md.lyrics !== '[Instrumental]' ? 'con voce' : 'strumentale'].filter(Boolean).join(' · ') : ''].filter(Boolean).join(' · ');
    let frame = '';
    if (md.status === 'done' && md.url) {
      frame = md.type === 'video'
        ? `<video src="${md.url}" controls playsinline preload="metadata" loop></video>`
        : isAudio ? `<div class="audio-frame">${icon('audio', 22)}<audio src="${md.url}" controls preload="metadata"></audio></div>`
          : `<img class="result" src="${md.url}" alt="" loading="lazy">`;
    } else if (['engineering', 'queued', 'running'].includes(md.status)) {
      const label = md.status === 'engineering' ? `Preparo il prompt per ${esc(md.workflowName)}…`
        : md.status === 'queued' ? 'In coda: attendo la GPU…' : '';
      frame = `<img class="preview" alt="" ${md._preview ? `src="${md._preview}"` : 'hidden'}><div class="shimmer"></div>
        ${label ? `<div class="media-state"><div class="big">${icon(md.type, 26)}<span>${label}</span></div></div>` : ''}
        ${md.status === 'running' ? `<div class="media-overlay"><div class="row"><span class="phase">${esc(md._phase || 'Avvio…')}</span><span class="pct"></span></div><div class="bar"><i></i></div></div>` : ''}`;
    }
    const showPrompt = md.status === 'engineering' || card.dataset.promptOpen === '1';
    card.innerHTML = `
      <div class="media-head">${md.sourceUrl ? `<img class="src-thumb" src="${esc(md.sourceUrl)}" alt="" title="Immagine di partenza">` : icon(md.melodyFile ? 'mic' : md.type, 15)}<span class="name">${esc(md.workflowName || '')}</span><span class="sep">·</span><span class="meta">${esc(meta)}</span><span class="grow"></span><span class="st">${statusText(md)}</span></div>
      ${frame ? `<div class="media-frame${isAudio ? ' audio' : ''}" style="${isAudio ? '' : `aspect-ratio:${md.width}/${md.height}`}">${frame}</div>` : ''}
      ${isAudio && md.status === 'done' && md.lyrics && md.lyrics !== '[Instrumental]' ? `<details class="media-lyrics"><summary>Testo</summary><pre>${esc(md.lyrics)}</pre></details>` : ''}
      ${md.status === 'error' ? `<div class="media-error">${esc(md.error || 'Errore sconosciuto')}</div>` : ''}
      <div class="media-prompt" ${showPrompt ? '' : 'hidden'}><pre>${esc(md.prompt || md._draft || '')}</pre></div>
      ${mediaActions(md)}`;
  } else {
    $('.st', card).innerHTML = statusText(md);
  }
  if (md.status === 'engineering') $('.media-prompt pre', card).textContent = md._draft || md.prompt || '';
  if (md.status === 'running') patchProgress(card, md);
}

function mediaActions(md) {
  const b = (act, ic, label) => `<button type="button" data-media-act="${act}">${icon(ic, 15)}${label}</button>`;
  if (md.status === 'engineering') return '';
  if (md.status === 'queued' || md.status === 'running') return `<div class="media-actions"><span class="grow"></span>${b('cancel', 'x', 'Annulla')}</div>`;
  const ext = md.type === 'video' ? 'mp4' : md.type === 'audio' ? 'mp3' : 'png';
  return `<div class="media-actions">
    ${md.status === 'done' ? `<a href="${md.url}" download="localai-${md.id.slice(0, 8)}.${ext}">${icon('download', 15)}Scarica</a>` : ''}
    ${b('regenerate', 'refresh', md.status === 'done' ? 'Rigenera' : 'Riprova')}
    ${md.prompt ? b('prompt', 'text', 'Prompt') : ''}
    <span class="grow"></span>
    ${md.status === 'done' && md.type === 'video' ? b('continue', 'video', 'Continua') : ''}
    ${md.status === 'done' && md.type === 'image' ? b('zoom', 'open', '') : ''}
  </div>`;
}

function patchProgress(card, md) {
  const pv = $('.preview', card);
  if (pv && md._preview && pv.src !== md._preview) { pv.src = md._preview; pv.hidden = false; }
  const phase = $('.phase', card);
  if (phase) phase.textContent = md._phase || 'Avvio…';
  const pct = $('.pct', card), bar = $('.bar i', card);
  if (md._max > 1) {
    if (pct) pct.textContent = `${md._value}/${md._max}`;
    if (bar) bar.style.width = `${(md._value / md._max) * 100}%`;
  } else if (pct) pct.textContent = '';
}

function findMedia(mediaId) {
  for (const m of state.conv?.messages || []) {
    const md = (m.media || []).find((x) => x.id === mediaId);
    if (md) return [m, md];
  }
  return [];
}

async function mediaAction(btn) {
  const card = btn.closest('.media-card');
  const [msg, md] = findMedia(card.dataset.id);
  if (!md) return;
  const act = btn.dataset.mediaAct;
  const cid = state.conv.id;
  if (act === 'cancel') return api(`/api/conversations/${cid}/media/${md.id}/cancel`, { method: 'POST' });
  if (act === 'zoom') return openLightbox(md);
  if (act === 'continue') {
    const text = prompt('Cosa succede dopo? (facoltativo: lascia vuoto e decide l\'assistente)', '');
    if (text === null) return;
    const secs = prompt('Quanti secondi in più? (da 2 a 14; in tutto al massimo 45)', '5');
    if (secs === null) return;
    return api(`/api/conversations/${cid}/messages/${msg.id}/media/${md.id}/continue`, { method: 'POST', body: { text, seconds: Number(secs) || 5, model: currentModel() } })
      .catch((e) => alert(e.message));
  }
  if (act === 'regenerate') {
    return api(`/api/conversations/${cid}/messages/${msg.id}/media/${md.id}/regenerate`, { method: 'POST', body: {} })
      .catch((e) => alert(e.message));
  }
  if (act === 'prompt') {
    const box = $('.media-prompt', card);
    const open = box.hidden;
    box.hidden = !open;
    card.dataset.promptOpen = open ? '1' : '';
    if (open) {
      box.innerHTML = `<textarea spellcheck="false">${esc(md.prompt)}</textarea>
        <div class="row"><button type="button" class="btn" data-media-act="copy-prompt">Copia</button><button type="button" class="btn primary" data-media-act="run-edited">Genera con questo prompt</button></div>`;
    }
    return;
  }
  if (act === 'copy-prompt') return copyText($('textarea', card).value, btn);
  if (act === 'run-edited') {
    const prompt = $('textarea', card).value;
    card.dataset.promptOpen = '';
    $('.media-prompt', card).hidden = true;
    return api(`/api/conversations/${cid}/messages/${msg.id}/media/${md.id}/regenerate`, { method: 'POST', body: { prompt } })
      .catch((e) => alert(e.message));
  }
}

setInterval(() => {
  for (const e of $$('.elapsed')) e.textContent = fmtTime(Date.now() - Number(e.dataset.start));
}, 1000);

// ---------- Eventi dal server ----------
let es, esWasOpen = false;
function connectEvents() {
  if (es) es.close();
  es = new EventSource('/api/events');
  es.onopen = () => {
    if (esWasOpen && state.conv) openConv(state.conv.id, false); // risincronizza dopo una disconnessione
    esWasOpen = true;
  };
  es.onmessage = (e) => { try { onEvent(JSON.parse(e.data)); } catch (err) { console.error(err); } };
}

function onEvent(evt) {
  if (evt.type === 'gpu') return renderGpu(evt.state);
  if (evt.type === 'notify') return showNotice(evt);
  if (evt.type === 'project') {
    if (state.view === 'projects' && (!state.project || state.project.id === evt.project.id)) refreshProject();
    if (state.conv?.projectChat && state.conv.project?.id === evt.project.id) renderConvProject(evt.project);
    return;
  }
  if (evt.type === 'title') {
    const c = state.convs.find((x) => x.id === evt.conversationId);
    if (c) { c.title = evt.title; renderConvList(); }
    if (state.conv?.id === evt.conversationId) { state.conv.title = evt.title; document.title = `${evt.title} · LocalAI`; }
    return;
  }
  if (evt.type === 'done') loadConvs();
  if (!state.conv || evt.conversationId !== state.conv.id) return;

  switch (evt.type) {
    case 'message': {
      const m = upsertMsg(evt.message);
      // risposta partita dal server (ripresa automatica in modalità Computer): il tasto diventa «Ferma»
      if (m.role === 'assistant' && m.status === 'pending' && state.conv) { state.conv.running = true; updateSend(); }
      if (m.role === 'assistant') voice.follow(m.id);
      renderMessage(m);
      scrollToBottom(m.role === 'user');
      break;
    }
    case 'status': {
      const m = findMsg(evt.messageId); if (!m) break;
      m.status = evt.status;
      renderMessage(m);
      break;
    }
    case 'delta': {
      const m = findMsg(evt.messageId); if (!m) break;
      m.status = 'streaming';
      if (evt.content) m.content += evt.content;
      if (evt.thinking) m.thinking = (m.thinking || '') + evt.thinking;
      if (evt.content) voice.update(m.id, m.content);
      scheduleRender(m);
      break;
    }
    case 'step': {
      const m = findMsg(evt.messageId); if (!m) break;
      m.steps = m.steps || [];
      const i = m.steps.findIndex((x) => x.id === evt.step.id);
      if (i >= 0) m.steps[i] = evt.step; else m.steps.push(evt.step);
      m.status = 'streaming';
      scheduleRender(m);
      break;
    }
    case 'content': {
      const m = findMsg(evt.messageId); if (!m) break;
      m.content = evt.content;
      voice.update(m.id, m.content);
      scheduleRender(m);
      break;
    }
    case 'media': {
      const m = findMsg(evt.messageId); if (!m) break;
      m.media = m.media || [];
      const i = m.media.findIndex((x) => x.id === evt.media.id);
      const prev = i >= 0 ? m.media[i] : null;
      const md = { ...(prev || {}), ...evt.media };
      if (md.status !== 'running') { delete md._preview; delete md._phase; delete md._value; delete md._max; }
      if (i >= 0) m.media[i] = md; else m.media.push(md);
      renderMessage(m);
      scrollToBottom(!prev);
      break;
    }
    case 'prompt_delta': {
      const [m, md] = findMedia(evt.mediaId); if (!md) break;
      md._draft = (md._draft || '') + evt.delta;
      renderMedia(m, md);
      scrollToBottom();
      break;
    }
    case 'progress': {
      const [m, md] = findMedia(evt.mediaId); if (!md) break;
      if (evt.phase) { md._phase = PHASES[evt.phase] || evt.phase; md._max = 0; }
      if (evt.max) { md._value = evt.value; md._max = evt.max; md._phase = md._phase === 'Codifica del prompt' || !md._phase ? 'Generazione' : md._phase; }
      const card = document.querySelector(`.media-card[data-id="${md.id}"]`);
      if (card) patchProgress(card, md);
      break;
    }
    case 'preview': {
      const [, md] = findMedia(evt.mediaId); if (!md) break;
      md._preview = evt.dataUrl;
      const card = document.querySelector(`.media-card[data-id="${md.id}"]`);
      if (card) patchProgress(card, md);
      break;
    }
    case 'done': {
      const m = findMsg(evt.messageId); if (!m) break;
      m.status = evt.status; m.error = evt.error; m.stats = evt.stats;
      state.conv.running = false;
      voice.update(m.id, m.content || '', true);
      renderMessage(m);
      updateSend();
      break;
    }
  }
}

// ---------- GPU ----------
function renderGpu(s) {
  state.gpu = s;
  const pill = el.gpuPill;
  pill.classList.remove('ollama', 'comfy', 'busy');
  let label;
  if (s.active) {
    pill.classList.add('busy', s.active.who === 'comfy' ? 'comfy' : 'ollama');
    label = s.active.phase || (s.active.who === 'comfy' ? 'ComfyUI al lavoro' : `${s.active.model || 'Ollama'} al lavoro`);
  } else if (s.owner === 'ollama') { pill.classList.add('ollama'); label = `${s.ollamaModel || 'Ollama'} in VRAM`; }
  else if (s.owner === 'comfy') { pill.classList.add('comfy'); label = 'ComfyUI in VRAM'; }
  else label = 'GPU libera';
  if (s.queued?.length) label += ` · +${s.queued.length} in coda`;
  el.gpuLabel.textContent = label;
  if (!el.gpuMenu.hidden) renderGpuMenu();
}

function renderGpuMenu() {
  const s = state.gpu || {};
  const who = { ollama: s.ollamaModel ? `Ollama (${s.ollamaModel})` : 'Ollama', comfy: 'ComfyUI', none: '—' };
  el.gpuMenu.innerHTML = `
    <div class="menu-note"><b>VRAM condivisa</b><br>Ollama e ComfyUI si alternano sulla GPU: quando uno serve, l'altro viene scaricato.</div>
    <div class="menu-sep"></div>
    <div class="menu-note">In memoria: ${who[s.owner] || 'nessuno'}<br>
    ${s.active ? `In corso: ${esc(s.active.label)}${s.active.phase ? ` — ${esc(s.active.phase)}` : ''}<br>` : ''}
    ${s.queued?.length ? `In coda: ${s.queued.map(esc).join(', ')}` : ''}</div>
    <div class="menu-sep"></div>
    <button class="menu-item" id="btn-release">${icon('chip', 16)}<div>Libera la VRAM<small>Scarica tutti i modelli</small></div></button>`;
  $('#btn-release').onclick = async () => { el.gpuMenu.hidden = true; await api('/api/gpu/release', { method: 'POST' }).catch((e) => alert(e.message)); };
}
el.gpuPill.onclick = (e) => { e.stopPropagation(); el.modelMenu.hidden = true; el.gpuMenu.hidden = !el.gpuMenu.hidden; if (!el.gpuMenu.hidden) renderGpuMenu(); };

// ---------- Modello ----------
function currentModel() { return prefs.model || state.config?.defaultModel; }
function renderModel() {
  const name = currentModel() || '';
  const models = state.config?.models || [];
  const cur = models.find((m) => m.name === name);
  el.modelName.textContent = cur?.label || name.replace(/:latest$/, '');
  el.modelName.parentElement.title = name;
  el.modelMenu.innerHTML = models.length
    ? models.map((m) => `<button class="menu-item" data-model="${esc(m.name)}" title="${esc(m.name)}"><div>${esc(m.label || m.name)}<small>${esc([m.params, m.quant, m.thinking ? 'ragionamento' : '', m.vision ? 'vede le immagini' : ''].filter(Boolean).join(' · '))}</small></div>${m.name === name ? `<span class="check">${icon('check', 16)}</span>` : ''}</button>`).join('')
    : '<div class="menu-note">Nessun modello Ollama con supporto ai tool trovato.</div>';
}
$('#model-btn').onclick = (e) => { e.stopPropagation(); el.gpuMenu.hidden = true; el.modelMenu.hidden = !el.modelMenu.hidden; };
el.modelMenu.onclick = (e) => {
  const b = e.target.closest('[data-model]'); if (!b) return;
  prefs.model = b.dataset.model; savePrefs(); renderModel(); el.modelMenu.hidden = true;
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('#model-menu')) el.modelMenu.hidden = true;
  if (!e.target.closest('#gpu-menu')) el.gpuMenu.hidden = true;
});

// ---------- Composer ----------
const coarse = matchMedia('(pointer: coarse)').matches;
/** Sul telefono il focus si lascia al tocco: da solo nascondeva il benvenuto (e su alcuni telefoni apre la tastiera). */
function focusInput() { if (!coarse) el.input.focus(); }

// Menu del composer: «+» (allegati) e, sul telefono, «Strumenti»
const plusMenu = $('#plus-menu'), toolsBox = $('#tools');
function closeMenus(except) {
  if (except !== plusMenu) plusMenu.hidden = true;
  if (except !== toolsBox) toolsBox.classList.remove('open');
}
$('#btn-plus').onclick = (e) => {
  e.stopPropagation();
  if (rec) return stopRecording();   // mentre registri la melodia il «+» è il tasto per fermarla
  closeMenus(plusMenu);
  plusMenu.hidden = !plusMenu.hidden;
};
plusMenu.addEventListener('click', () => { plusMenu.hidden = true; });
$('#btn-tools').onclick = (e) => { e.stopPropagation(); closeMenus(toolsBox); toolsBox.classList.toggle('open'); };
document.addEventListener('click', (e) => {
  if (!e.target.closest('#plus-menu')) plusMenu.hidden = true;
  if (!e.target.closest('#tools')) toolsBox.classList.remove('open');
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
function autosize() { el.input.style.height = 'auto'; el.input.style.height = `${Math.min(el.input.scrollHeight, 220)}px`; }
el.input.addEventListener('input', () => { autosize(); updateSend(); });
el.input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !coarse && !e.isComposing) { e.preventDefault(); el.composer.requestSubmit(); }
});

function updateSend() {
  const running = !!state.conv?.running;
  const uploading = state.attachments.some((a) => !a.file);
  el.send.classList.toggle('stop', running);
  el.send.innerHTML = icon(running ? 'stop' : 'send', 18);
  el.send.title = running ? 'Interrompi' : 'Invia';
  el.send.disabled = !running && (uploading || (!el.input.value.trim() && !state.attachments.length));
}

// ---------- Allegati (immagini) ----------
state.attachments = [];
const MAX_ATT = 4, MAX_SIDE = 1600;
const attBox = $('#attachments');
const fileInput = $('#file-input'), cameraInput = $('#camera-input');

/** Ridimensiona nel browser (max 1600 px, JPEG) rispettando l'orientamento EXIF delle foto del telefono. */
async function prepareImage(file) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { throw new Error(`Formato non supportato: ${file.name || 'immagine'}`); }
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
  return { blob, width: w, height: h };
}

const docType = (f) => (/\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? 'application/pdf'
  : /\.(md|markdown)$/i.test(f.name) ? 'text/markdown' : /\.txt$/i.test(f.name) || f.type === 'text/plain' ? 'text/plain' : null);

const isAudioFile = (f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|oga|opus|webm|flac|3gp|amr)$/i.test(f.name);

async function addFiles(files) {
  const list = [...files].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name) || docType(f) || isAudioFile(f));
  for (const f of list) {
    if (state.attachments.length >= MAX_ATT) { alert(`Massimo ${MAX_ATT} allegati per messaggio`); break; }
    if (isAudioFile(f) && !docType(f)) { await addMelody(f); continue; }
    const dt = docType(f);
    const att = { key: Math.random().toString(36).slice(2), preview: dt ? null : URL.createObjectURL(f), kind: dt ? 'document' : 'image', name: f.name };
    state.attachments.push(att);
    renderAttachments();
    if (dt) {
      try {
        if (f.size > 60 * 1024 * 1024) throw new Error('Documento troppo grande (max 60 MB)');
        const res = await fetch('/api/uploads', { method: 'POST', headers: { 'Content-Type': dt, 'X-Filename': encodeURIComponent(f.name) }, body: f });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Caricamento non riuscito');
        if (data.scanned) alert(`«${f.name}» sembra una scansione senza testo selezionabile e l'OCR non è riuscito (o ocrmypdf non è installato): non potrò leggerne il contenuto.`);
        Object.assign(att, data);
      } catch (err) {
        state.attachments = state.attachments.filter((a) => a !== att);
        alert(err.message);
      }
      renderAttachments();
      continue;
    }
    try {
      const { blob, width, height } = await prepareImage(f);
      const res = await fetch(`/api/uploads?w=${width}&h=${height}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Caricamento non riuscito');
      Object.assign(att, data);
    } catch (err) {
      state.attachments = state.attachments.filter((a) => a !== att);
      alert(err.message);
    }
    renderAttachments();
  }
}

function renderAttachments() {
  attBox.hidden = !state.attachments.length && !rec;
  attBox.innerHTML = (rec ? `<div class="att att-doc att-rec">${icon('mic', 22)}<div class="att-doc-info"><b>Registro la melodia…</b><small class="rec-time">0:00 / ${clock(MELODY_MAX)}</small></div>
      <button type="button" class="att-stop" data-rec-stop title="Ferma la registrazione">${icon('stop', 14)}</button></div>` : '')
    + state.attachments.map((a) => a.kind === 'audio'
    ? `<div class="att att-doc ${a.file ? '' : 'loading'}" data-key="${a.key}">${icon('mic', 22)}<div class="att-doc-info"><b>Melodia</b><small>${a.file ? esc(melodyFacts(a)) : 'analisi…'}</small></div>${a.file ? '' : '<span class="spin"></span>'}
      <button type="button" class="att-x" data-remove="${a.key}" title="Rimuovi">${icon('close', 12)}</button></div>`
    : a.kind === 'document'
    ? `<div class="att att-doc ${a.file ? '' : 'loading'}" data-key="${a.key}">${icon('doc', 22)}<div class="att-doc-info"><b>${esc(a.name)}</b><small>${a.file ? `${a.pages} ${a.pages === 1 ? 'pagina' : 'pagine'}` : 'lettura…'}</small></div>${a.file ? '' : '<span class="spin"></span>'}
      <button type="button" class="att-x" data-remove="${a.key}" title="Rimuovi">${icon('close', 12)}</button></div>`
    : `<div class="att ${a.file ? '' : 'loading'}" data-key="${a.key}">
    <img src="${a.preview}" alt="">${a.file ? '' : '<span class="spin"></span>'}
    <button type="button" class="att-x" data-remove="${a.key}" title="Rimuovi">${icon('close', 12)}</button></div>`).join('');
  const hasDoc = state.attachments.some((a) => a.kind === 'document');
  const hasImg = state.attachments.some((a) => a.kind === 'image');
  const hasTune = state.attachments.some((a) => a.kind === 'audio');
  el.input.placeholder = hasTune && !hasImg && !hasDoc ? 'Che brano ne faccio? (es. rock con chitarre, piano malinconico, canzone pop con testo…)'
    : hasDoc && !hasImg ? 'Chiedi di riassumerlo, analizzarlo o verificarlo sul web…'
    : hasImg ? 'Chiedi qualcosa sull\'immagine, o chiedi di modificarla o animarla…' : 'Scrivi un messaggio…';
  updateSend();
}
attBox.addEventListener('click', (e) => {
  if (e.target.closest('[data-rec-stop]')) return stopRecording();
  const k = e.target.closest('[data-remove]')?.dataset.remove;
  if (!k) return;
  state.attachments = state.attachments.filter((a) => a.key !== k);
  renderAttachments();
});
// ---------- Melodia canticchiata ----------
// Registrata nel browser (o scelta tra i file audio), convertita in WAV mono e analizzata dal server
// (src/melody.js: tonalità e tempo). ACE-Step la usa come melodia del brano (workflow acestep15-melody).
const MELODY_MAX = 60;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const melodyFacts = (a) => [clock(a.seconds || 0), a.key, a.bpm ? `~${a.bpm} BPM` : ''].filter(Boolean).join(' · ');
const humInput = $('#hum-input');
let rec = null; // { recorder, stream, chunks, t0, timer }

/** WAV mono a 16 bit dall'audio decodificato dal browser (massimo MELODY_MAX secondi). */
function toWav(buf) {
  const n = Math.min(buf.length, Math.floor(MELODY_MAX * buf.sampleRate));
  const mono = new Float32Array(n);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels;
  }
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, s) => [...s].forEach((ch, i) => out.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * 2, true);
  out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, mono[i])) * 32767, true);
  return new Blob([out], { type: 'audio/wav' });
}

/** Aggiunge una melodia (registrazione o file audio): una sola per messaggio, la nuova sostituisce la vecchia. */
async function addMelody(blob) {
  state.attachments = state.attachments.filter((a) => a.kind !== 'audio');
  if (state.attachments.length >= MAX_ATT) { alert(`Massimo ${MAX_ATT} allegati per messaggio`); return; }
  const att = { key: Math.random().toString(36).slice(2), kind: 'audio', name: 'Melodia' };
  state.attachments.push(att);
  renderAttachments();
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    let decoded;
    try { decoded = await ctx.decodeAudioData(await blob.arrayBuffer()); }
    catch { throw new Error('Formato audio non supportato dal browser'); }
    finally { ctx.close?.(); }
    const res = await fetch('/api/uploads', { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: toWav(decoded) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Caricamento non riuscito');
    Object.assign(att, data);
  } catch (err) {
    state.attachments = state.attachments.filter((a) => a !== att);
    alert(err.message);
  }
  renderAttachments();
}

async function startRecording() {
  let stream;
  try {
    // senza cancellazione dell'eco e riduzione del rumore: tendono a cancellare le note tenute
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  } catch (err) {
    alert(err.name === 'NotAllowedError' ? 'Permesso del microfono negato: consentilo dalle impostazioni del sito.' : `Microfono non disponibile (${err.message})`);
    return;
  }
  const recorder = new MediaRecorder(stream);
  rec = { recorder, stream, chunks: [], t0: Date.now() };
  recorder.ondataavailable = (e) => { if (e.data.size) rec?.chunks.push(e.data); };
  recorder.onstop = () => {
    const { chunks, stream: s, timer } = rec;
    clearInterval(timer);
    s.getTracks().forEach((t) => t.stop());
    rec = null;
    $('#btn-plus').classList.remove('on');
    renderAttachments();
    if (chunks.length) addMelody(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
  };
  recorder.start(250);
  $('#btn-plus').classList.add('on');
  renderAttachments();
  rec.timer = setInterval(() => {
    const s = (Date.now() - rec.t0) / 1000;
    const t = attBox.querySelector('.rec-time');
    if (t) t.textContent = `${clock(s)} / ${clock(MELODY_MAX)}`;
    if (s >= MELODY_MAX) stopRecording();
  }, 250);
}

function stopRecording() {
  if (rec?.recorder.state === 'recording') rec.recorder.stop();
}

// Il microfono nel browser richiede HTTPS (o localhost): altrimenti si apre il registratore del telefono o la scelta di un file
$('#btn-hum').onclick = () => {
  if (rec) return stopRecording();
  if (window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.MediaRecorder) return startRecording();
  humInput.click();
};
humInput.onchange = () => { if (humInput.files[0]) addMelody(humInput.files[0]); humInput.value = ''; };

/** Il tasto melodia compare solo se su ComfyUI c'è il workflow che la usa. */
function updateHum() {
  $('#btn-hum').hidden = !(state.config?.workflows || []).some((w) => w.type === 'audio' && w.mode === 'melody' && w.available !== false);
}

// ---------- Conversazione a voce (public/voice.js) ----------
const VOICE_STATE = {
  listening: 'Ti ascolto…', recording: 'Ti ascolto…', transcribing: 'Trascrivo…',
  thinking: 'Penso…', speaking: 'Rispondo · tocca il cerchio per interrompere', error: 'Qualcosa non va',
};
const voicePanel = $('#voice-panel'), voiceOrb = $('#voice-orb');
const voice = new VoiceMode({
  send: (text) => sendMessage(text, null, { voice: true }),
  stop: () => state.conv && api(`/api/conversations/${state.conv.id}/stop`, { method: 'POST' }).catch(() => {}),
  onState: (st, info) => {
    voicePanel.dataset.state = st;
    $('#voice-state').textContent = st === 'thinking' && state.gpu?.active && state.gpu.active.who !== 'ollama' ? 'Aspetto la GPU…' : VOICE_STATE[st] || st;
    if (info.heard) $('#voice-heard').textContent = `«${info.heard}»`;
    if (info.error) $('#voice-heard').textContent = info.error;
    if (st === 'listening') voiceOrb.style.setProperty('--lv', 0);
  },
  onLevel: (rms) => { if (voice.state === 'listening' || voice.state === 'recording') voiceOrb.style.setProperty('--lv', Math.min(1, rms * 12).toFixed(2)); },
});
voice.voice = prefs.voice || '';
voice.bargeIn = !!prefs.voiceBarge;
$('#voice-barge').checked = voice.bargeIn;
$('#voice-barge').onchange = (e) => { voice.bargeIn = prefs.voiceBarge = e.target.checked; savePrefs(); };
$('#voice-pick').onchange = (e) => { voice.voice = prefs.voice = e.target.value; savePrefs(); };

/** Il tasto della voce compare solo se il servizio voce del PC risponde (tools/installa-voce.ps1). */
async function updateVoice() {
  const info = await api('/api/voice').catch(() => null);
  const ok = !!info?.ok;
  $('#btn-voice').hidden = !ok;
  if (!ok) return;
  const list = info.voices || [];
  if (!list.some((v) => v.id === voice.voice)) voice.voice = info.tts?.default || '';
  $('#voice-pick').innerHTML = list.map((v) => `<option value="${esc(v.id)}" ${v.id === voice.voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('');
  $('#voice-pick').closest('label').hidden = list.length < 2;
}

function setVoicePanel(on) {
  voicePanel.hidden = !on;
  el.composer.classList.toggle('voice-on', on);
  $('#btn-voice').classList.toggle('on', on);
  if (!on) $('#voice-heard').textContent = '';
}

$('#btn-voice').onclick = async () => {
  if (voice.active) { voice.stopAll(); return setVoicePanel(false); }
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    alert("Il microfono nel browser funziona solo su http://localhost o in HTTPS: dal telefono apri l'indirizzo HTTPS di Tailscale (vedi README).");
    return;
  }
  setVoicePanel(true);
  try { await voice.start(); }
  catch (err) {
    voice.stopAll();
    setVoicePanel(false);
    alert(err.name === 'NotAllowedError' ? 'Permesso del microfono negato: consentilo dalle impostazioni del sito.' : `Microfono non disponibile (${err.message})`);
  }
};
$('#voice-end').onclick = () => { voice.stopAll(); setVoicePanel(false); };
voiceOrb.onclick = () => voice.interrupt();

$('#btn-attach').onclick = () => fileInput.click();
$('#btn-camera').onclick = () => cameraInput.click();
for (const inp of [fileInput, cameraInput]) inp.onchange = () => { addFiles(inp.files); inp.value = ''; };
el.input.addEventListener('paste', (e) => {
  const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/') || docType(f));
  if (files.length) { e.preventDefault(); addFiles(files); }
});
const dropZone = $('#view-chat');
dropZone.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); el.composer.classList.add('drag'); } });
dropZone.addEventListener('dragleave', (e) => { if (!dropZone.contains(e.relatedTarget)) el.composer.classList.remove('drag'); });
dropZone.addEventListener('drop', (e) => {
  if (!e.dataTransfer.files.length) return;
  e.preventDefault();
  el.composer.classList.remove('drag');
  addFiles(e.dataTransfer.files);
});

function renderOpts() {
  updateHum();
  // le chat dei progetti lavorano sempre nella cartella del progetto: niente interruttore Computer
  $('#chip-computer').hidden = !!state.conv?.projectChat;
  $$('.chip[data-tool]').forEach((c) => c.classList.toggle('on', c.dataset.tool === state.tool));
  $('#chip-think').classList.toggle('on', state.think);
  $('#chip-computer').classList.toggle('on', state.computer);
  el.input.placeholder = state.computer ? 'Cosa creo o faccio sul PC? (es. un gioco tipo Tetris, una pagina web, un documento Word…)' : 'Scrivi un messaggio…';
  // telefono: il tasto «Strumenti» dice quali sono accesi, senza aprire il menu
  const on = $$('#tools .chip.on:not([hidden])').map((c) => c.textContent.trim());
  $('#tools-label').textContent = on.length ? on.join(' · ') : 'Strumenti';
  $('#btn-tools').classList.toggle('on', on.length > 0);
  const wf = state.config?.workflows || [];
  const sel = (key, options, title) => `<label class="select-chip" title="${title}"><select data-pref="${key}">${options.map(([v, l]) => `<option value="${v}" ${String(prefs[key] ?? 'auto') === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
  let html = '';
  if (state.tool === 'image') {
    const imgs = wf.filter((w) => w.type === 'image' && w.mode === 'text2img' && w.available !== false);
    if (imgs.length > 1) html += sel('imageModel', [['auto', 'Modello auto'], ...imgs.map((w) => [w.id, w.name])], 'Modello immagine');
    html += sel('aspect', [['auto', 'Formato auto'], ['1:1', '1:1'], ['4:3', '4:3'], ['3:4', '3:4'], ['16:9', '16:9'], ['9:16', '9:16'], ['3:2', '3:2'], ['2:3', '2:3']], 'Formato');
  } else if (state.tool === 'video') {
    const v = wf.find((w) => w.type === 'video');
    const d = v?.duration || { min: 2, max: 10 };
    const durs = [['auto', 'Durata auto']];
    for (let s = d.min; s <= d.max; s++) durs.push([s, `${s} s`]);
    // oltre il massimo di un pezzo: video lunghi in pezzi che si continuano (con image to video)
    if (wf.some((w) => w.type === 'video' && w.mode === 'img2video' && w.available !== false)) for (const s of [20, 25, 30]) if (s > d.max) durs.push([s, `${s} s (in pezzi)`]);
    html += sel('vaspect', [['auto', 'Formato auto'], ['16:9', '16:9'], ['9:16', '9:16'], ['1:1', '1:1']], 'Formato');
    html += sel('duration', durs, 'Durata');
  }
  el.opts.innerHTML = html;
}
el.opts.addEventListener('change', (e) => {
  const s = e.target.closest('select[data-pref]');
  if (s) { prefs[s.dataset.pref] = s.value; savePrefs(); }
});
$$('.chip[data-tool]').forEach((c) => {
  c.onclick = () => { state.tool = state.tool === c.dataset.tool ? null : c.dataset.tool; renderOpts(); focusInput(); };
});
$('#chip-computer').onclick = () => {
  state.computer = !state.computer;
  renderOpts();
  if (state.conv) api(`/api/conversations/${state.conv.id}`, { method: 'PATCH', body: { computer: state.computer } }).catch(() => {});
  focusInput();
};
$('#chip-think').onclick = () => { state.think = !state.think; prefs.think = state.think; savePrefs(); renderOpts(); };

el.composer.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state.conv?.running) {
    return api(`/api/conversations/${state.conv.id}/stop`, { method: 'POST' }).catch(() => {});
  }
  const text = el.input.value.trim();
  if (!text && !state.attachments.length) return;
  if (state.attachments.some((a) => !a.file)) return;
  await sendMessage(text, state.tool);
});

async function sendMessage(text, tool, extra = {}) {
  const atts = state.attachments.filter((a) => a.file);
  el.input.value = ''; autosize();
  state.attachments = [];
  renderAttachments();
  try {
    if (!state.conv) {
      const c = await api('/api/conversations', { method: 'POST' });
      state.conv = c;
      el.welcome.hidden = true;
      el.thread.innerHTML = '';
      history.pushState(null, '', `/c/${c.id}`);
      state.convs.unshift({ id: c.id, title: c.title, updatedAt: c.updatedAt });
      renderConvList();
    }
    state.conv.running = true;
    updateSend();
    state.stick = true;
    const body = {
      text, tool, model: currentModel(), think: state.think && !extra.voice, computer: state.computer, ...extra,
      imageModel: prefs.imageModel || 'auto',
      aspect: tool === 'video' ? (prefs.vaspect || 'auto') : tool === 'image' ? (prefs.aspect || 'auto') : 'auto',
      duration: tool === 'video' ? (prefs.duration || 'auto') : 'auto',
      attachments: atts.map(({ kind, file, textFile, width, height }) => ({ kind, file, textFile, width, height })),
    };
    const out = await api(`/api/conversations/${state.conv.id}/messages`, { body });
    for (const m of [out.userMessage, out.message]) { renderMessage(upsertMsg(m)); }
    scrollToBottom(true);
  } catch (err) {
    if (state.conv) state.conv.running = false;
    if (extra.voice) { updateSend(); throw err; }
    el.input.value = text; autosize();
    state.attachments = atts;
    renderAttachments();
    alert(err.message);
  }
  updateSend();
}

// ---------- Benvenuto ----------
const SUGGESTIONS = [
  { ic: 'image', t: 'Crea un\'immagine', d: 'Un faro su una scogliera durante una tempesta, in stile pittura a olio', tool: 'image' },
  { ic: 'video', t: 'Genera un video', d: 'Un gatto che si stiracchia al sole su un davanzale, con le fusa', tool: 'video' },
  { ic: 'bulb', t: 'Spiegami', d: 'Come funzionano i modelli di diffusione, in parole semplici' },
  { ic: 'code', t: 'Scrivi codice', d: 'Uno script Python che rinomina le foto in base alla data EXIF' },
];
$('#suggestions').innerHTML = SUGGESTIONS.map((s, i) => `<button class="suggestion" data-i="${i}"><b>${icon(s.ic, 15)}${s.t}</b><span>${s.d}</span></button>`).join('');
$('#suggestions').onclick = (e) => {
  const b = e.target.closest('.suggestion'); if (!b) return;
  const s = SUGGESTIONS[b.dataset.i];
  sendMessage(s.d, s.tool || null);
};
function greet() {
  const h = new Date().getHours();
  $('#welcome-title').textContent = h < 6 ? 'Ancora sveglio? Come posso aiutarti?' : h < 13 ? 'Buongiorno, come posso aiutarti?' : h < 18 ? 'Buon pomeriggio, come posso aiutarti?' : 'Buonasera, come posso aiutarti?';
}

// ---------- Galleria ----------
async function openGallery(push = true) {
  showView('gallery');
  state.conv = null;
  renderConvList();
  if (push) history.pushState(null, '', '/galleria');
  document.title = 'Galleria · LocalAI';
  const items = (await api('/api/media').catch(() => [])).filter((m) => m.type !== 'audio');
  state.gallery = items;
  el.gallery.innerHTML = items.length
    ? items.map((m, i) => `<div class="tile" data-i="${i}">${m.type === 'video'
        ? `<video src="${m.url}#t=0.5" muted preload="metadata" playsinline></video><span class="badge">${icon('video', 12)}${m.seconds || ''}s</span>`
        : `<img src="${m.url}" loading="lazy" alt="">`}</div>`).join('')
    : '<div class="empty">Le immagini e i video che generi compariranno qui.</div>';
}
el.gallery.addEventListener('click', (e) => {
  const t = e.target.closest('.tile'); if (!t) return;
  openLightbox(state.gallery[t.dataset.i], true);
});
el.gallery.addEventListener('mouseover', (e) => { const v = e.target.closest('.tile video'); if (v) v.play().catch(() => {}); });
el.gallery.addEventListener('mouseout', (e) => { const v = e.target.closest('.tile video'); if (v) v.pause(); });

// ---------- Progetti: piano, coda di task e verifica automatica ----------
const when = (t) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const TASK_STATUS = { queued: 'In coda', running: 'In corso', testing: 'Verifica', done: 'Fatto', failed: 'Non riuscito', error: 'Errore', cancelled: 'Fermato' };
const TYPE_ICON = { code: 'code', page: 'page', read: 'search', chat: 'text' };
const modelLabel = (name) => (state.config?.models || []).find((m) => m.name === name)?.label || String(name || '').replace(/:latest$/, '');

async function openProjects(push = true) {
  showView('projects');
  state.conv = null;
  state.project = null;
  renderConvList();
  if (push) history.pushState(null, '', '/progetti');
  document.title = 'Progetti · LocalAI';
  const list = await api('/api/projects').catch(() => []);
  delete el.projects.dataset.tab;
  delete el.projects.dataset.project;
  el.projects.innerHTML = `<p class="faint-note page-intro">Ogni progetto ha la sua cartella sul PC, un piano e una coda di task che i modelli locali eseguono uno alla volta, con test e controllo delle pagine automatici. Le cartelle create in chat con <b>Computer</b> compaiono qui.</p>
    <div class="pj-new"><input id="pj-name" placeholder="Nome del nuovo progetto (es. Tetris, Sito ristorante)" maxlength="80"><button class="btn primary" id="pj-create">Crea progetto</button></div>
    ${list.length ? list.map((p) => `<button class="project pj-row" data-open="${esc(p.id)}">
      <h3>${icon('folder', 16)}${esc(p.name)}${p.active ? '<span class="pj-pill on">coda attiva</span>' : ''}${p.waiting ? '<span class="pj-pill wait">in attesa di Ollama</span>' : ''}</h3>
      <div class="faint-note" style="margin:0">${p.total ? `${p.done} di ${p.total} task fatti${p.queued ? ` · ${p.queued} in coda` : ''}${p.failed ? ` · ${p.failed} non riusciti` : ''}` : 'Nessun task'}${p.running ? ` · ora: ${esc(p.running)}` : ''} · modificato ${when(p.modifiedAt || p.updatedAt)}</div>
    </button>`).join('') : '<div class="empty">Ancora nessun progetto. Creane uno qui sopra, oppure in una chat attiva <b>Computer</b> e chiedi, per esempio, «crea un gioco tipo Tetris».</div>'}`;
  const create = async () => {
    const name = $('#pj-name').value.trim();
    if (!name) return $('#pj-name').focus();
    try { const p = await api('/api/projects', { body: { name } }); openProject(p.id); }
    catch (err) { alert(err.message); }
  };
  $('#pj-create').onclick = create;
  $('#pj-name').onkeydown = (e) => { if (e.key === 'Enter') create(); };
}

async function openProject(id, push = true) {
  showView('projects');
  state.conv = null;
  renderConvList();
  if (push) history.pushState(null, '', `/progetti/${encodeURIComponent(id)}`);
  let p;
  try { p = await api(`/api/projects/${encodeURIComponent(id)}`); }
  catch (err) { alert(err.message); return openProjects(); }
  state.project = p;
  document.title = `${p.name} · LocalAI`;
  renderProject();
}

/** Ricarica il progetto aperto quando il server segnala un cambiamento (senza perdere il piano che si sta scrivendo). */
let pjTimer = null;
function refreshProject() {
  clearTimeout(pjTimer);
  pjTimer = setTimeout(async () => {
    if (state.view !== 'projects') return;
    if (!state.project) return openProjects(false);
    try { state.project = await api(`/api/projects/${encodeURIComponent(state.project.id)}`); renderProject(); } catch {}
  }, 300);
}

function renderCheck(c) {
  const cls = c.ok === true ? 'ok' : c.ok === false ? 'ko' : 'na';
  const label = { test: 'Test', page: 'Pagina', vision: 'Screenshot', deps: 'Librerie', text: 'Testo', files: 'File', advice: 'Consigli' }[c.kind] || c.kind;
  return `<div class="pj-check ${cls}"><div><b>${label}</b> <span class="faint">tentativo ${c.attempt || 1}${c.model ? ` · ${esc(modelLabel(c.model))}` : ''}${c.command ? ` · <code>${esc(c.command)}</code>` : ''}</span></div>
    <div>${esc(c.summary || '')}</div>
    ${c.screenshotUrl ? `<a href="${esc(c.screenshotUrl)}" target="_blank" rel="noopener"><img class="pj-shot" src="${esc(c.screenshotUrl)}" alt="Screenshot" loading="lazy"></a>` : ''}
    ${c.output && c.kind !== 'vision' ? `<details><summary>Dettagli</summary><pre>${esc(c.output)}</pre></details>` : ''}</div>`;
}

function renderTask(t, i, p) {
  const busy = t.status === 'running' || t.status === 'testing';
  const open = state.openTasks?.has(t.id);
  const btn = (act, ic, title) => `<button data-task="${t.id}" data-act="${act}" title="${title}">${icon(ic, 14)}</button>`;
  return `<div class="pj-task ${t.status}" data-id="${t.id}">
    <div class="pj-task-head">
      <span class="pj-num">${i + 1}</span>
      <select data-task-type="${t.id}" ${busy ? 'disabled' : ''} title="Tipo: decide il modello">${Object.entries(p.types).map(([k, v]) => `<option value="${k}" ${k === t.type ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button class="pj-title" data-toggle="${t.id}">${esc(t.title)}</button>
      <span class="pj-status">${busy ? '<span class="spin"></span>' : ''}${t.status === 'done' && t.doneBy ? 'Fatto dalla chat' : t.status === 'done' && t.fixedBy ? `Fatto · sistemato ${t.fixedBy === 'coordinator' ? 'dal coordinatore' : 'dalla chat'}` : TASK_STATUS[t.status] || t.status}${t.attempts > 1 || (t.attempts && t.status !== 'done') ? ` · ${t.attempts} tent.` : ''}</span>
      <span class="pj-acts">${busy ? btn('stop', 'stop', 'Ferma') : `${btn('up', 'chevron', 'Su')}${['done', 'queued'].includes(t.status) ? '' : btn('retry', 'refresh', 'Rimetti in coda')}${t.status === 'done' ? btn('retry', 'refresh', 'Rifai') : ''}${btn('delete', 'trash', 'Elimina')}`}</span>
    </div>
    ${open ? `<div class="pj-task-body">
      <div class="pj-text">${esc(t.text)}</div>
      <div class="faint">${t.model ? `Modello: ${esc(modelLabel(t.model))}` : `Modello previsto: ${esc(modelLabel(p.models[t.type]))}`}${t.conversationId ? ` · <a href="/c/${t.conversationId}" data-conv="${t.conversationId}">apri la chat del task</a>` : ''}${t.fromChat ? ` · <a href="/c/${t.fromChat}" data-conv="${t.fromChat}">chiesto in chat</a>` : ''}${!busy && !['done'].includes(t.status) ? ` · <button class="linkish" data-task="${t.id}" data-act="skip">segna come fatto</button>` : ''}${!busy && t.snapBefore && t.snapAfter && t.snapBefore !== t.snapAfter && !/annullate/.test(t.error || '') ? ` · <button class="linkish" data-task="${t.id}" data-act="undo">annulla le modifiche di questo task</button>` : ''}</div>
      ${t.error ? `<div class="step-err">${esc(t.error)}</div>` : ''}
      ${t.summary ? `<div class="pj-summary">${esc(t.summary)}</div>` : ''}
      ${(t.checks || []).map(renderCheck).join('')}
    </div>` : ''}
  </div>`;
}

/** Indirizzo di un server del progetto: stesso nome del PC da cui si usa l'app (anche Tailscale), porta del server, in http. */
const serverUrl = (port, path = '/') => `${location.protocol === 'https:' ? 'http:' : location.protocol}//${location.hostname}:${port}${path || '/'}`;
const SERVER_NAME = { flask: 'Flask', fastapi: 'FastAPI', 'http.server': 'server Python', web: 'server Python', node: 'Node' };

/** Tasto «Apri»: pagina statica come prima; per i server (Flask, Node…) LocalAI avvia il programma e apre la porta. */
function openButton(p, hasIndex) {
  const l = p.launch || {};
  const admin = state.user?.role === 'admin';
  if (p.server) {
    // server di sole API (404 sulla radice): si apre index.html, il server resta acceso dietro
    const href = p.server.path ? serverUrl(p.server.port, p.server.path) : wsUrl(`${p.folder}/index.html`);
    return `<a class="btn" href="${esc(href)}" target="_blank" rel="noopener" title="${esc(p.server.command)} · porta ${p.server.port}">${icon('play', 14)}Apri${p.server.path ? ` :${p.server.port}` : ''}</a><button class="btn ghost" data-pj="server-stop" title="Ferma ${esc(p.server.command)}">Ferma server</button>`;
  }
  if ((l.kind === 'python' || l.kind === 'node') && admin) {
    return `<button class="btn" data-pj="open" title="Avvia ${esc(l.entry || '')} (${esc(SERVER_NAME[l.framework] || 'server')}) e apre la pagina">${icon('play', 14)}Apri</button>`;
  }
  return hasIndex ? `<a class="btn" href="${esc(wsUrl(`${p.folder}/index.html`))}" target="_blank" rel="noopener">${icon('play', 14)}Apri</a>` : '';
}

function renderProject() {
  const p = state.project;
  if (!p) return;
  // il piano che si sta scrivendo resta solo se è di questo progetto: prova torrent-cli del 2026-10-19, aperto dal
  // link di una chat mostrava (e salvava) il piano di Missile Command rimasto nella pagina nascosta
  const keepPlan = $('#pj-plan');
  const draft = keepPlan && keepPlan.dataset.dirty === '1' && keepPlan.dataset.project === p.id ? keepPlan.value : null;
  // idem per quello che si sta scrivendo negli altri campi: la pagina si ridisegna a ogni novità della coda
  const typing = {};
  if (el.projects.dataset.project === p.id) for (const id of ['pj-ask', 'pj-task-text', 'pj-testcmd']) { const n = $(`#${id}`); if (n) typing[id] = n.value; }
  const focused = document.activeElement?.id, caret = document.activeElement?.selectionStart;
  if (el.projects.dataset.project !== p.id) state.projectTab = 'task';
  el.projects.dataset.project = p.id;
  const tab = state.projectTab || 'task';
  const failed = p.tasks.filter((t) => ['failed', 'error'].includes(t.status)).length;
  const admin = state.user?.role === 'admin';
  const hasIndex = p.files.some((f) => f.path === 'index.html');
  const queued = p.tasks.filter((t) => t.status === 'queued').length;
  const files = p.files.filter((f) => !f.dir);
  el.projects.innerHTML = `
    <div class="pj-head">
      <button class="btn ghost" data-back title="Tutti i progetti">${icon('right', 14)}<span class="wide-only">Progetti</span></button>
      <h2>${esc(p.name)}</h2>
      ${p.active ? '<span class="pj-pill on">coda attiva</span>' : ''}${p.waiting ? '<span class="pj-pill wait" title="Ollama non risponde: la coda riparte da sola quando torna">in attesa di Ollama</span>' : ''}
      <span class="spacer"></span>
      ${openButton(p, hasIndex)}
      ${p.active ? `<button class="btn" data-pj="pause">Pausa</button><button class="btn" data-pj="stop">Ferma ora</button>` : `<button class="btn primary" data-pj="start" ${queued ? '' : 'disabled'}>${icon('play', 14)}Avvia coda${queued ? ` (${queued})` : ''}</button>`}
      <button class="btn ghost" data-pj="delete" title="Elimina progetto e cartella">${icon('trash', 14)}</button>
    </div>
    <div class="tabs" id="pj-tabs">
      <button class="tab ${tab === 'task' ? 'active' : ''}" data-tab="task">Lavoro<span class="tab-n ${failed ? 'ko' : ''}">${p.done}/${p.total}</span></button>
      <button class="tab ${tab === 'plan' ? 'active' : ''}" data-tab="plan">Piano</button>
      <button class="tab ${tab === 'files' ? 'active' : ''}" data-tab="files">File<span class="tab-n">${files.length}</span></button>
      <button class="tab ${tab === 'settings' ? 'active' : ''}" data-tab="settings">Impostazioni</button>
    </div>
    <section class="pj-card pj-talk" data-tab-of="task">
      <div class="pj-card-head"><h3>Parla con il progetto</h3><span class="faint">domande, modifiche e nuove funzioni: le piccole le fa subito, le grandi diventano task della coda</span></div>
      <div class="pj-add">
        <textarea id="pj-ask" rows="2" placeholder="Es. «aggiungi un tasto pausa», «il punteggio non sale quando completo una riga», «come funziona il salvataggio?»"></textarea>
        <button class="btn primary" data-pj="ask">Invia</button>
      </div>
      ${(p.chats || []).length ? `<div class="pj-chats">${p.chats.slice(0, 5).map((c, i) => `<a href="/c/${c.id}" data-conv="${c.id}">${icon('chat', 13)}${esc(c.title)}<span class="faint">${c.running ? 'risponde…' : when(c.updatedAt)}${i === 0 ? ' · i nuovi messaggi vanno qui' : ''}</span></a>`).join('')}<button class="linkish" data-pj="new-chat">Nuova chat del progetto</button></div>` : ''}
    </section>

    <p class="faint-note" data-tab-of="settings" style="margin:0">I task partono uno alla volta (anche a browser chiuso): codice e pagine a ${esc(modelLabel(p.models.code))}, lettura e analisi a ${esc(modelLabel(p.models.read))}, testi a ${esc(modelLabel(p.models.chat))}. Dopo ogni task LocalAI fa i test e, per le pagine, apre il browser e guarda lo screenshot; se qualcosa non va il modello corregge. Se si incastra sullo stesso errore, ${esc(modelLabel(p.models.read))} lo analizza e gli scrive dei consigli in CONSIGLI.md.</p>

    <section class="pj-card" data-tab-of="plan">
      <div class="pj-card-head"><h3>Piano</h3><span class="faint">${esc(p.folder)}/PIANO.md · ogni punto «- …» diventa un task; tipo forzabile con [codice], [pagina], [lettura], [testo]</span></div>
      <textarea id="pj-plan" data-project="${esc(p.id)}" rows="8" placeholder="Scrivi qui il piano, oppure solo l'obiettivo (es. «un clone di Tetris giocabile anche da telefono») e premi «Scrivi il piano con l'AI».&#10;&#10;Esempio di piano:&#10;# Obiettivo&#10;Un gioco tipo Tetris per browser&#10;&#10;- [pagina] index.html con griglia 10×20, pezzi, rotazione e punteggio&#10;- [codice] logica in game.js con test in tests/game.test.js&#10;- [testo] README con i comandi">${esc(draft ?? p.plan)}</textarea>
      <div class="pj-row-btns"><button class="btn" data-pj="draft-plan" title="Un modello locale scrive il piano partendo da quello che c'è nel riquadro (anche solo l'obiettivo)">Scrivi il piano con l'AI</button><button class="btn" data-pj="save-plan">Salva piano</button><button class="btn primary" data-pj="plan-tasks">Crea task dal piano</button></div>
    </section>

    <section class="pj-card" data-tab-of="task">
      <div class="pj-card-head"><h3>Task</h3><span class="faint">${p.done} di ${p.total} fatti</span></div>
      ${p.tasks.length ? p.tasks.map((t, i) => renderTask(t, i, p)).join('') : '<div class="faint-note" style="margin:0">Nessun task: crealo dal piano o aggiungilo qui sotto.</div>'}
      <div class="pj-add">
        <textarea id="pj-task-text" rows="2" placeholder="Nuovo task, es. «Aggiungi i livelli di difficoltà al gioco»"></textarea>
        <select id="pj-task-type"><option value="">Tipo automatico</option>${Object.entries(p.types).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <button class="btn" data-pj="add-task">Aggiungi</button>
      </div>
    </section>

    <section class="pj-card" data-tab-of="settings">
      <div class="pj-card-head"><h3>Verifica</h3></div>
      <label class="pj-check-opt"><input type="checkbox" id="pj-autotest" ${p.autoTest ? 'checked' : ''}> Fai girare i test dopo i task di codice${admin ? '' : ' (solo amministratore)'}</label>
      <label class="pj-check-opt"><input type="checkbox" id="pj-coordinator" ${p.coordinator ? 'checked' : ''}> Coordinatore della coda: se un task fallisce o si blocca, l'AI indaga nella chat del progetto, corregge o riscrive il task e fa ripartire la coda</label>
      <label class="pj-check-opt"><input type="checkbox" id="pj-autoresume" ${p.autoResume ? 'checked' : ''}> Se LocalAI si riavvia con la coda attiva, riprendi da solo</label>
      <label class="pj-check-opt"><input type="checkbox" id="pj-memory" ${p.memory ? 'checked' : ''}> Usa la <a href="/memoria" data-memory-link>memoria</a> in questo progetto (note generali e del progetto nella chat, nei task e nella bozza del piano)</label>
      <label class="pj-check-opt"><input type="checkbox" id="pj-review" ${p.reviewPlan ? 'checked' : ''}> Mostrami il piano prima di partire: i task chiesti in chat aspettano che tu prema «Avvia» (con una notifica)</label>
      <label class="pj-check-opt">Tentativi per task prima di fermarsi (o di chiamare il coordinatore): <select id="pj-attempts">${[['', `predefinito (${p.defaultAttempts})`], ...[1, 2, 3, 4, 5].map((n) => [n, n])].map(([v, l]) => `<option value="${v}" ${String(p.maxAttempts || '') === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${'Notification' in window && Notification.permission !== 'granted' ? `<div class="faint-note" style="margin:6px 0 0">${Notification.permission === 'denied' ? 'Notifiche del browser bloccate per questo sito: riattivale dalle impostazioni del sito.' : window.isSecureContext ? '<button class="btn" data-pj="notify">Attiva le notifiche del browser</button> (coda finita, task non riusciti, coordinatore)' : 'Le notifiche del browser richiedono HTTPS (o localhost): vedi il README.'}</div>` : ''}
      ${admin ? `<div class="pj-add"><input id="pj-testcmd" placeholder="Comando di test (vuoto = automatico: npm test, node --test, pytest/unittest)" value="${esc(p.testCommand || '')}"><button class="btn" data-pj="save-test">Salva</button></div>` : ''}
      <div id="pj-vision" class="faint-note" style="margin:6px 0 0"></div>
    </section>

    <section class="pj-card" data-tab-of="files">
      <div class="pj-card-head"><h3>File</h3><span class="faint">${files.length}</span></div>
      ${files.length ? files.map((f) => `<div class="project-file"><span class="name">${esc(f.path)}</span><span class="faint">${fmtSize(f.size)} · ${when(f.mtime)}</span>${wsLinks(`${p.folder}/${f.path}`)}</div>`).join('') : '<div class="faint-note" style="margin:0">Cartella vuota</div>'}
    </section>

    <section class="pj-card" data-tab-of="files">
      <div class="pj-card-head"><h3>Storia della cartella</h3><span class="faint">fotografie prima e dopo ogni task e ogni modifica dalla chat</span></div>
      ${!p.git ? '<div class="faint-note" style="margin:0">Git non è installato sul PC: senza, i task non si possono annullare. Installalo da git-scm.com e riavvia LocalAI.</div>'
        : p.history.length ? p.history.map((h, i) => `<div class="pj-ver"><span class="faint">${when(h.at)}</span><span class="name">${esc(h.message)}</span><span class="faint">${h.files} file</span>${i ? `<button class="linkish" data-restore="${h.commit}" data-label="${esc(h.message)}">ripristina</button>` : '<span class="faint">attuale</span>'}</div>`).join('')
        : '<div class="faint-note" style="margin:0">La prima fotografia si fa al primo task o al primo messaggio nella chat del progetto.</div>'}
    </section>

    <section class="pj-card" data-tab-of="files">
      <div class="pj-card-head"><h3>Cronologia</h3></div>
      <div class="pj-log">${p.log.slice().reverse().map((l) => `<div><span class="faint">${when(l.at)}</span> ${esc(l.text)}</div>`).join('') || '<div class="faint">—</div>'}</div>
    </section>`;
  el.projects.dataset.tab = tab;
  for (const [id, v] of Object.entries(typing)) { const n = $(`#${id}`); if (n) n.value = v; }
  if (focused && typing[focused] !== undefined) { const n = $(`#${focused}`); n.focus(); try { n.setSelectionRange(caret, caret); } catch {} }
  const plan = $('#pj-plan');
  if (draft !== null) plan.dataset.dirty = '1';
  plan.oninput = () => { plan.dataset.dirty = '1'; };
  renderVision();
}

async function renderVision(force) {
  const box = $('#pj-vision');
  if (!box) return;
  const admin = state.user?.role === 'admin';
  let v = state.vision;
  if (!v || force) v = state.vision = await api('/api/vision').catch(() => ({}));
  const rows = (v.results || []).map((r) => `<li>${r.ok ? '✅' : '❌'} ${esc(r.label || r.model)}${r.declared === false ? ' — non dichiara la lettura di immagini' : r.error ? ` — ${esc(r.error)}` : ` — ha letto «${esc((r.answer || '').slice(0, 60))}»${r.ms ? ` in ${Math.round(r.ms / 1000)} s` : ''}`}</li>`).join('');
  box.innerHTML = `<b>Modello che giudica gli screenshot:</b> ${v.at ? (v.chosen ? esc(modelLabel(v.chosen === 'comfy:qwen3-vl' ? 'Qwen3-VL (ComfyUI)' : v.chosen)) : 'nessuno ha letto l\'immagine di prova') : 'non ancora verificato (si verifica al primo task di tipo pagina)'}
    ${v.at ? `<span class="faint"> · verifica del ${when(v.at)}, testo atteso «${esc(v.expected)}»</span><ul class="pj-vis">${rows}</ul>` : ''}
    ${admin ? `<button class="btn" data-pj="vision">${v.at ? 'Ripeti la verifica' : 'Verifica ora quali modelli leggono le immagini'}</button>` : ''}`;
}

el.projects.addEventListener('click', async (e) => {
  const open = e.target.closest('[data-open]');
  if (open) return openProject(open.dataset.open);
  if (e.target.closest('[data-back]')) return openProjects();
  const tabBtn = e.target.closest('#pj-tabs .tab');
  if (tabBtn) {
    state.projectTab = el.projects.dataset.tab = tabBtn.dataset.tab;
    $$('#pj-tabs .tab').forEach((b) => b.classList.toggle('active', b === tabBtn));
    return;
  }
  const conv = e.target.closest('[data-conv]');
  if (conv) { e.preventDefault(); return openConv(conv.dataset.conv); }
  const tog = e.target.closest('[data-toggle]');
  if (tog) {
    state.openTasks = state.openTasks || new Set();
    const id = tog.dataset.toggle;
    if (state.openTasks.has(id)) state.openTasks.delete(id); else state.openTasks.add(id);
    return renderProject();
  }
  const p = state.project;
  if (!p) return;
  const base = `/api/projects/${encodeURIComponent(p.id)}`;
  const run = async (fn) => { try { const out = await fn(); if (out?.tasks) { state.project = out; renderProject(); } return true; } catch (err) { alert(err.message); return false; } };
  const rs = e.target.closest('[data-restore]');
  if (rs) {
    if (!confirm(`Riportare la cartella alla versione «${rs.dataset.label}»? Lo stato attuale resta nella storia e si può ripristinare.`)) return;
    return run(() => api(`${base}/restore`, { body: { commit: rs.dataset.restore } }));
  }
  const tb = e.target.closest('[data-task]');
  if (tb) {
    if (tb.dataset.act === 'delete' && !confirm('Eliminare questo task?')) return;
    if (tb.dataset.act === 'undo' && !confirm('Riportare la cartella a com\'era prima di questo task? Spariscono anche le modifiche fatte dopo (restano nella storia e si possono ripristinare).')) return;
    return run(() => api(`${base}/tasks/${tb.dataset.task}`, { body: { action: tb.dataset.act } }));
  }
  const b = e.target.closest('[data-pj]');
  if (!b) return;
  switch (b.dataset.pj) {
    case 'start': return run(() => api(`${base}/start`, { method: 'POST' }));
    case 'pause': return run(() => api(`${base}/pause`, { method: 'POST' }));
    case 'stop': return run(() => api(`${base}/pause`, { body: { stop: true } }));
    case 'draft-plan': {
      const goal = $('#pj-plan').value.trim();
      if (!goal) { alert('Scrivi prima nel riquadro l\'obiettivo del progetto'); return $('#pj-plan').focus(); }
      if (/^\s*(?:[-*+]|\d+[.)])\s+/m.test(goal) && !confirm('Il riquadro contiene già un piano: riscriverlo da capo con l\'AI?')) return;
      b.disabled = true;
      b.textContent = 'Il modello sta scrivendo il piano…';
      const plan = $('#pj-plan');
      plan.dataset.dirty = '';
      await run(() => api(`${base}/plan/draft`, { body: { goal } }));
      b.disabled = false;
      b.textContent = 'Scrivi il piano con l\'AI';
      return;
    }
    case 'save-plan': case 'plan-tasks': {
      const plan = $('#pj-plan');
      // salvato: il riquadro torna a mostrare PIANO.md (prima restava «in scrittura» per sempre)
      plan.dataset.dirty = '';
      if (!await run(() => api(`${base}/plan`, { method: 'PUT', body: { text: plan.value } }))) { plan.dataset.dirty = '1'; return; }
      if (b.dataset.pj === 'plan-tasks') state.projectTab = 'task';   // i task appena creati si vedono nella scheda Lavoro
      if (b.dataset.pj === 'plan-tasks') await run(() => api(`${base}/plan/tasks`, { method: 'POST' }));
      return;
    }
    case 'ask': case 'new-chat': {
      // la richiesta va nella chat del progetto (l'ultima, o una nuova): lì l'AI lavora nella cartella e aggiunge i task
      const text = b.dataset.pj === 'ask' ? $('#pj-ask').value.trim() : '';
      if (b.dataset.pj === 'ask' && !text) return $('#pj-ask').focus();
      try {
        const { id } = await api(`${base}/chat`, { body: { new: b.dataset.pj === 'new-chat' } });
        await openConv(id);
        if (text) await sendMessage(text, null);
        else el.input.focus();
      } catch (err) { alert(err.message); }
      return;
    }
    case 'add-task': {
      const text = $('#pj-task-text').value.trim();
      if (!text) return $('#pj-task-text').focus();
      return run(() => api(`${base}/tasks`, { body: { text, type: $('#pj-task-type').value || undefined } }));
    }
    case 'open': {
      // la finestra si apre subito (dopo l'attesa il browser del telefono la bloccherebbe) e va all'indirizzo quando il server risponde
      const w = window.open('', '_blank');
      try { w?.document.write('<p style="font:16px system-ui;padding:20px">Avvio del server del progetto…</p>'); } catch {}
      b.disabled = true;
      b.textContent = 'Avvio del server…';
      try {
        const out = await api(`${base}/open`, { method: 'POST' });
        const url = out.kind === 'server' ? serverUrl(out.port, out.path) : wsUrl(`${p.folder}/${out.path}`);
        if (w) w.location.href = url; else window.open(url, '_blank');
      } catch (err) { w?.close(); alert(err.message); }
      return refreshProject();
    }
    case 'server-stop': return run(() => api(`${base}/open/stop`, { method: 'POST' }));
    case 'notify':
      try { await Notification.requestPermission(); } catch {}
      return renderProject();
    case 'save-test': return run(() => api(base, { method: 'PATCH', body: { testCommand: $('#pj-testcmd').value } }));
    case 'vision':
      b.disabled = true;
      b.textContent = 'Verifica in corso (carica ogni modello, qualche minuto)…';
      try { state.vision = await api('/api/vision/check', { method: 'POST' }); } catch (err) { alert(err.message); }
      return renderVision();
    case 'delete':
      if (!confirm(`Eliminare il progetto «${p.name}» e tutta la sua cartella?`)) return;
      try { await api(base, { method: 'DELETE' }); openProjects(); } catch (err) { alert(err.message); }
  }
});
el.projects.addEventListener('change', (e) => {
  const p = state.project;
  if (!p) return;
  const base = `/api/projects/${encodeURIComponent(p.id)}`;
  const sel = e.target.closest('[data-task-type]');
  if (sel) api(`${base}/tasks/${sel.dataset.taskType}`, { body: { action: 'type', type: sel.value } }).then((out) => { state.project = out; renderProject(); }).catch((err) => alert(err.message));
  if (e.target.id === 'pj-autotest') api(base, { method: 'PATCH', body: { autoTest: e.target.checked } }).catch((err) => alert(err.message));
  if (e.target.id === 'pj-attempts') api(base, { method: 'PATCH', body: { maxAttempts: e.target.value || 0 } }).catch((err) => alert(err.message));
  if (e.target.id === 'pj-autoresume') api(base, { method: 'PATCH', body: { autoResume: e.target.checked } }).catch((err) => alert(err.message));
  if (e.target.id === 'pj-coordinator') api(base, { method: 'PATCH', body: { coordinator: e.target.checked } }).catch((err) => alert(err.message));
  if (e.target.id === 'pj-memory') api(base, { method: 'PATCH', body: { memory: e.target.checked } }).catch((err) => alert(err.message));
  if (e.target.id === 'pj-review') api(base, { method: 'PATCH', body: { reviewPlan: e.target.checked } }).catch((err) => alert(err.message));
});

// ---------- Memoria: note dell'utente usate nelle risposte ----------
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-memory-link]');
  if (!a || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  openMemory();
});
const memState = { q: '', scope: 'tutte', status: '', editing: null, data: null };
async function openMemory(push = true) {
  showView('memory');
  state.conv = null;
  state.project = null;
  renderConvList();
  if (push && location.pathname !== '/memoria') history.pushState(null, '', '/memoria');
  document.title = 'Memoria · LocalAI';
  await loadMemory();
}
async function loadMemory() {
  const qs = new URLSearchParams({ q: memState.q, scope: memState.scope, status: memState.status });
  try { memState.data = await api(`/api/memory?${qs}`); }
  catch (err) { el.memory.innerHTML = `<div class="empty">${esc(err.message)}</div>`; return; }
  renderMemory();
}
const scopeLabel = (scope) => (scope ? `Progetto: ${memState.data.projects.find((p) => p.id === scope)?.name || scope}` : 'Generale');
const scopeOptions = (sel, all = false) => [...(all ? [['tutte', 'Tutti gli ambiti']] : []), ['', 'Generale (tutte le chat)'], ...memState.data.projects.map((p) => [p.id, `Progetto: ${p.name}`])]
  .map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
const typeOptions = (sel) => Object.entries(memState.data.types).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');

const PROPOSED = 'da confermare';
function renderMemory() {
  const d = memState.data;
  // note proposte dopo i task: Conferma (entra nel prompt), Modifica (salvare la conferma), Scarta (si elimina)
  const proposed = (n) => memState.editing === n.id ? note(n) : `<div class="project mem-note mem-proposed" data-note="${n.id}">
        <div class="mem-body">${esc(n.text)}</div>
        <div class="mem-row faint-note"><span class="pj-pill on">${esc(d.types[n.type] || n.type)}</span><span class="pj-pill">${esc(scopeLabel(n.scope))}</span>
          <span>#${n.id} · ${esc(n.source)} · ${when(n.createdAt)}</span>
          <span class="spacer"></span>
          <button class="btn primary" data-mem="confirm">Conferma</button>
          <button class="btn ghost" data-mem="edit">Modifica</button>
          <button class="btn ghost" data-mem="discard">Scarta</button></div>
      </div>`;
  const note = (n) => memState.editing === n.id
    ? `<div class="project mem-note" data-note="${n.id}">
        <textarea class="mem-text" rows="3" maxlength="1000">${esc(n.text)}</textarea>
        <div class="mem-row"><select class="mem-type">${typeOptions(n.type)}</select><select class="mem-scope">${scopeOptions(n.scope)}</select>
        <span class="spacer"></span><button class="btn" data-mem="cancel">Annulla</button><button class="btn primary" data-mem="save">${n.status === PROPOSED ? 'Salva e conferma' : 'Salva'}</button></div>
      </div>`
    : `<div class="project mem-note${n.status === 'archiviata' ? ' off' : ''}" data-note="${n.id}">
        <div class="mem-body">${esc(n.text)}</div>
        <div class="mem-row faint-note"><span class="pj-pill on">${esc(d.types[n.type] || n.type)}</span><span class="pj-pill">${esc(scopeLabel(n.scope))}</span>${n.status === 'archiviata' ? '<span class="pj-pill">disattivata</span>' : ''}
          <span>#${n.id} · ${esc(n.source)} · ${when(n.updatedAt)}${n.uses ? ` · usata ${n.uses} ${n.uses === 1 ? 'volta' : 'volte'}` : ''}</span>
          <span class="spacer"></span>
          <button class="btn ghost" data-mem="edit">Modifica</button>
          <button class="btn ghost" data-mem="toggle">${n.status === 'archiviata' ? 'Riattiva' : 'Disattiva'}</button>
          <button class="btn ghost" data-mem="delete">Elimina</button></div>
      </div>`;
  const filtered = memState.q || memState.scope !== 'tutte' || memState.status;
  const notes = memState.status === PROPOSED ? d.notes : d.notes.filter((n) => n.status !== PROPOSED);
  const pending = memState.status === PROPOSED ? [] : d.proposed || [];
  el.memory.innerHTML = `<p class="faint-note page-intro">Note che l'assistente usa quando c'entrano con la domanda: preferenze, fatti, procedure e correzioni. A ogni messaggio si cercano le note pertinenti (per parole chiave) e se ne aggiungono poche al prompt, con il numero della nota. Le note di un progetto valgono solo nelle chat, nei task e nel piano di quel progetto. Chiavi, password e token vengono tolti prima di salvare.</p>
    <label class="pj-check-opt"><input type="checkbox" id="mem-enabled" ${d.enabled ? 'checked' : ''}> Usa la memoria nelle risposte${d.enabled ? '' : ' <b>(spenta: le note restano salvate ma non vengono usate)</b>'}</label>
    ${pending.length ? `<section class="pj-card"><h3 style="margin:0 0 4px">Note proposte da confermare (${pending.length})</h3>
      <p class="faint-note" style="margin:0 0 8px">Le ha proposte un modello locale dopo i task dei progetti (errori, correzioni, cose che hanno funzionato). Non vengono usate finché non le confermi.</p>
      ${pending.map(proposed).join('')}</section>` : ''}
    <section class="pj-card mem-add">
      <textarea id="mem-new" rows="2" maxlength="1000" placeholder="Nuova nota, es. «Preferisco risposte brevi con un esempio» oppure «Il NAS di casa è su 192.168.1.20»"></textarea>
      <div class="mem-row"><select id="mem-new-type">${typeOptions('preferenza')}</select><select id="mem-new-scope">${scopeOptions('')}</select><span class="spacer"></span><button class="btn primary" data-mem="add">Aggiungi</button></div>
    </section>
    <div class="mem-row mem-filters"><input id="mem-q" type="search" placeholder="Cerca nelle note" value="${esc(memState.q)}">
      <select id="mem-f-scope">${scopeOptions(memState.scope, true)}</select>
      <select id="mem-f-status">${[['', 'Attive e disattivate'], ['attiva', 'Solo attive'], ['archiviata', 'Solo disattivate'], [PROPOSED, 'Da confermare']].map(([v, l]) => `<option value="${v}" ${v === memState.status ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${notes.length ? notes.map((n) => (n.status === PROPOSED ? proposed(n) : note(n))).join('') : `<div class="empty">${filtered ? 'Nessuna nota trovata.' : 'Ancora nessuna nota. Scrivine una qui sopra: per esempio come preferisci le risposte o un fatto da ricordare.'}</div>`}`;
}
el.memory.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-mem]');
  if (!b) return;
  const card = b.closest('[data-note]');
  const id = card ? Number(card.dataset.note) : null;
  const n = id && [...memState.data.notes, ...(memState.data.proposed || [])].find((x) => x.id === id);
  const warn = (out) => { if (out.removed) alert(`Tolti dalla nota ${out.removed} ${out.removed === 1 ? 'dato segreto' : 'dati segreti'} (chiavi, password o token).`); };
  try {
    switch (b.dataset.mem) {
      case 'add': {
        const text = $('#mem-new').value.trim();
        if (!text) return $('#mem-new').focus();
        warn(await api('/api/memory', { body: { text, type: $('#mem-new-type').value, scope: $('#mem-new-scope').value } }));
        break;
      }
      case 'edit': memState.editing = id; return renderMemory();
      case 'cancel': memState.editing = null; return renderMemory();
      case 'save':
        warn(await api(`/api/memory/${id}`, { method: 'PATCH', body: { text: $('.mem-text', card).value, type: $('.mem-type', card).value, scope: $('.mem-scope', card).value, ...(n?.status === PROPOSED ? { status: 'attiva' } : {}) } }));
        memState.editing = null;
        break;
      case 'confirm': await api(`/api/memory/${id}`, { method: 'PATCH', body: { status: 'attiva' } }); break;
      case 'discard': await api(`/api/memory/${id}`, { method: 'DELETE' }); break;
      case 'toggle': await api(`/api/memory/${id}`, { method: 'PATCH', body: { status: n.status === 'archiviata' ? 'attiva' : 'archiviata' } }); break;
      case 'delete':
        if (!confirm('Eliminare questa nota? Non si può annullare (per tenerla senza usarla, disattivala).')) return;
        await api(`/api/memory/${id}`, { method: 'DELETE' });
        break;
      default: return;
    }
    await loadMemory();
  } catch (err) { alert(err.message); }
});
el.memory.addEventListener('change', async (e) => {
  try {
    if (e.target.id === 'mem-enabled') { await api('/api/memory/settings', { method: 'PUT', body: { enabled: e.target.checked } }); return loadMemory(); }
    if (e.target.id === 'mem-f-scope') { memState.scope = e.target.value; return loadMemory(); }
    if (e.target.id === 'mem-f-status') { memState.status = e.target.value; return loadMemory(); }
  } catch (err) { alert(err.message); }
});
let memSearch = null;
el.memory.addEventListener('input', (e) => {
  if (e.target.id !== 'mem-q') return;
  clearTimeout(memSearch);
  memSearch = setTimeout(async () => {
    memState.q = e.target.value.trim();
    await loadMemory();
    const q = $('#mem-q');
    q.focus();
    q.setSelectionRange(q.value.length, q.value.length);
  }, 300);
});

// ---------- Lightbox ----------
function openLightbox(md, fromGallery = false) {
  if (!md?.url) return;
  const ext = md.type === 'video' ? 'mp4' : 'png';
  el.lbBody.innerHTML = `${md.type === 'video' ? `<video src="${md.url}" controls autoplay loop playsinline></video>` : `<img src="${md.url}" alt="">`}
    <div class="lb-info">
      <h3>${esc(md.workflowName || '')}</h3>
      <pre>${esc([md.aspect, md.width && `${md.width}×${md.height}`, md.seconds && `${md.seconds} s`, md.seed != null && `seed ${md.seed}`].filter(Boolean).join(' · '))}</pre>
      <h3>Prompt</h3><pre>${esc(md.prompt || '')}</pre>
      <a href="${md.url}" download="localai-${md.id.slice(0, 8)}.${ext}">${icon('download', 14)}Scarica</a>
      ${fromGallery && md.conversationId ? `<button data-goto="${md.conversationId}">${icon('open', 14)}Apri la chat</button>` : ''}
    </div>`;
  el.lightbox.hidden = false;
}
function closeLightbox() { el.lightbox.hidden = true; el.lbBody.innerHTML = ''; }
$('#lb-close').onclick = closeLightbox;
el.lightbox.onclick = (e) => {
  const g = e.target.closest('[data-goto]');
  if (g) { closeLightbox(); openConv(g.dataset.goto); return; }
  if (e.target === el.lightbox || e.target === el.lbBody) closeLightbox();
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.lightbox.hidden) closeLightbox(); });

// ---------- Stato servizi ----------
async function pollStatus() {
  try {
    const s = await api('/api/status');
    $('#svc-ollama').className = `svc ${s.ollama ? 'up' : 'down'}`;
    $('#svc-comfy').className = `svc ${s.comfy ? 'up' : 'down'}`;
    renderGpu(s.gpu);
  } catch {
    $('#svc-ollama').className = 'svc down';
    $('#svc-comfy').className = 'svc down';
  }
}

// ---------- Utente, accesso e amministrazione ----------
const authEl = $('#auth'), loginForm = $('#login-form'), pwForm = $('#password-form');
const showErr = (form, msg) => { const p = $('.auth-error', form); p.textContent = msg || ''; p.hidden = !msg; };

function showLogin() {
  if (es) { es.close(); es = null; }
  authEl.hidden = false; loginForm.hidden = false; pwForm.hidden = true;
  showErr(loginForm);
  loginForm.reset();
  setTimeout(() => loginForm.username.focus(), 50);
}

function showPasswordForm(forced) {
  authEl.hidden = false; loginForm.hidden = true; pwForm.hidden = false;
  pwForm.dataset.forced = forced ? '1' : '';
  pwForm.reset();
  showErr(pwForm);
  $('#pw-title').textContent = forced ? 'Scegli la tua password' : 'Cambia password';
  $('#pw-sub').textContent = forced
    ? `Ciao ${state.user?.displayName || ''}! Stai usando una password temporanea: inseriscila e scegline una personale.`
    : 'Inserisci la password attuale e quella nuova.';
  $('#pw-current-label').textContent = forced ? 'Password temporanea' : 'Password attuale';
  $('#pw-cancel').textContent = forced ? 'Esci' : 'Annulla';
  setTimeout(() => pwForm.current.focus(), 50);
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  showErr(loginForm);
  try {
    const { user } = await api('/api/auth/login', { body: { username: loginForm.username.value, password: loginForm.password.value }, raw: true });
    state.user = user;
    if (user.mustChangePassword) return showPasswordForm(true);
    authEl.hidden = true;
    startApp();
  } catch (err) { showErr(loginForm, err.message); }
});

pwForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  showErr(pwForm);
  if (pwForm.next.value !== pwForm.confirm.value) return showErr(pwForm, 'Le due password non coincidono');
  try {
    const { user } = await api('/api/auth/password', { body: { current: pwForm.current.value, next: pwForm.next.value }, raw: true });
    state.user = user;
    authEl.hidden = true;
    startApp();
  } catch (err) { showErr(pwForm, err.message); }
});

$('#pw-cancel').onclick = () => {
  if (pwForm.dataset.forced) return logout();
  authEl.hidden = true;
};

async function logout() {
  await api('/api/auth/logout', { method: 'POST', raw: true }).catch(() => {});
  location.href = '/';
}

function renderUserBox() {
  const u = state.user;
  document.body.classList.toggle('is-admin', u?.role === 'admin');
  $('#user-avatar').textContent = (u?.displayName || '?').slice(0, 1).toUpperCase();
  $('#user-name').innerHTML = `${esc(u?.displayName)}<small>${u?.role === 'admin' ? 'Amministratore' : 'Utente'}</small>`;
}

const userMenu = $('#user-menu');
$('#user-btn').onclick = (e) => { e.stopPropagation(); userMenu.hidden = !userMenu.hidden; };
document.addEventListener('click', (e) => { if (!e.target.closest('#user-menu')) userMenu.hidden = true; });
userMenu.onclick = (e) => {
  const act = e.target.closest('[data-user-act]')?.dataset.userAct;
  userMenu.hidden = true;
  if (act === 'password') showPasswordForm(false);
  if (act === 'users') openUsers('users');
  if (act === 'workflows') openUsers('workflows');
  if (act === 'logout') logout();
};

// Gestione utenti (solo admin)
const usersModal = $('#users-modal'), addUserForm = $('#add-user-form');
function adminTab(tab) {
  $$('#admin-tabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $$('[data-pane]', usersModal).forEach((p) => { p.hidden = p.dataset.pane !== tab; });
}
$('#admin-tabs').onclick = (e) => { const b = e.target.closest('.tab'); if (b) adminTab(b.dataset.tab); };
async function openUsers(tab = 'users') {
  usersModal.hidden = false;
  adminTab(tab);
  showErr(addUserForm);
  renderWorkflows(state.config?.workflows || []);
  await renderUsers();
}
const MODE_LABEL = { text2img: 'testo → immagine', img2img: 'rielaborazione', edit: 'editing', identity: 'volto di riferimento', scene: 'stessa persona, nuova scena', duo: 'due persone insieme', upscale: 'upscale', text2video: 'testo → video', img2video: 'immagine → video', vision: 'lettura immagini', music: 'testo → musica', sfx: 'effetti sonori' };
function renderWorkflows(list) {
  $('#wf-list').innerHTML = list.map((w) => `<div class="wf-row ${w.available ? '' : 'off'}">
    <span class="wf-dot"></span><div><b>${esc(w.name)}</b> <small>${esc(MODE_LABEL[w.mode] || w.mode)}</small>
    ${w.available ? '' : `<div class="wf-missing">Modelli mancanti su ComfyUI: ${w.missing.map(esc).join(', ')}</div>`}</div></div>`).join('');
}
$('#btn-wf-reload').onclick = async (e) => {
  e.target.disabled = true;
  try {
    const list = await api('/api/workflows/reload', { method: 'POST' });
    state.config.workflows = list;
    renderWorkflows(list);
    renderOpts();
  } catch (err) { alert(err.message); }
  e.target.disabled = false;
};
async function renderUsers() {
  const list = await api('/api/users').catch((e) => { showErr(addUserForm, e.message); return []; });
  $('#user-list').innerHTML = list.map((u) => `<div class="user-row">
      <span class="user-avatar">${esc(u.displayName.slice(0, 1).toUpperCase())}</span>
      <div class="who">${esc(u.displayName)}${u.role === 'admin' ? '<span class="badge-role">admin</span>' : ''}${u.mustChangePassword ? '<span class="badge-temp">password temporanea</span>' : ''}
        <small>@${esc(u.username)}</small></div>
      <button class="btn" data-reset="${u.id}" data-name="${esc(u.displayName)}">Reimposta password</button>
    </div>`).join('');
}
$('#user-list').onclick = async (e) => {
  const b = e.target.closest('[data-reset]'); if (!b) return;
  const pw = prompt(`Nuova password temporanea per ${b.dataset.name} (vuoto = 1234).\nAl prossimo accesso dovrà sceglierne una personale.`, '');
  if (pw === null) return;
  try {
    await api(`/api/users/${b.dataset.reset}/reset-password`, { body: { password: pw.trim() || undefined } });
    if (b.dataset.reset === state.user.id) return location.reload();
    await renderUsers();
  } catch (err) { alert(err.message); }
};
addUserForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  showErr(addUserForm);
  const f = addUserForm;
  try {
    await api('/api/users', { body: { displayName: f.displayName.value, username: f.username.value, password: f.password.value.trim() || undefined, role: f.role.value } });
    f.reset();
    await renderUsers();
  } catch (err) { showErr(addUserForm, err.message); }
});
usersModal.addEventListener('click', (e) => { if (e.target === usersModal || e.target.closest('[data-close]')) usersModal.hidden = true; });

// ---------- Avvio ----------
let started = false;
async function startApp() {
  renderUserBox();
  if (started) { connectEvents(); await loadConvs(); return route(); }
  started = true;
  greet();
  renderOpts();
  updateSend();
  connectEvents();
  pollStatus();
  setInterval(pollStatus, 20000);
  state.config = await api('/api/config').catch(() => ({ models: [], workflows: [] }));
  if (prefs.model && !state.config.models.some((m) => m.name === prefs.model)) delete prefs.model;
  renderModel();
  renderOpts();
  updateVoice();
  await loadConvs();
  route();
}

(async function boot() {
  try {
    const { user } = await api('/api/auth/me', { raw: true });
    state.user = user;
    if (user.mustChangePassword) return showPasswordForm(true);
    startApp();
  } catch {
    showLogin();
  }
})();

// Mobile: segui l'altezza reale visibile (tastiera inclusa), cosi il campo di testo resta sopra la tastiera
if (window.visualViewport) {
  const fit = () => {
    document.documentElement.style.setProperty('--app-h', window.visualViewport.height + 'px');
    if (window.visualViewport.offsetTop) window.scrollTo(0, 0);
  };
  window.visualViewport.addEventListener('resize', fit);
  window.visualViewport.addEventListener('scroll', fit);
  fit();
}

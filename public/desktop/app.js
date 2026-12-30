const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const md = (s) => DOMPurify.sanitize(marked.parse(String(s || ''), { breaks: true }));
// fuori dall'app Windows (stessa pagina aperta in un browser) mancano solo le funzioni del PC
const pc = window.desktop || null;

const STATUS = { thinking: 'L\'orchestratore ragiona', choice: 'Scegli la strada', working: 'Al lavoro', waiting: 'Aspetta te', paused: 'In pausa', done: 'Finita', error: 'Ferma per un errore' };
const AGENT = { waiting: 'Aspetta altri', queued: 'Sta per partire', working: 'Al lavoro', checking: 'Controlli', merging: 'Unisce i file', approval: 'Chiede il permesso', done: 'Finito', failed: 'Non riuscito', stopped: 'Fermato' };
const ACTIVE = ['waiting', 'queued', 'working', 'checking', 'merging', 'approval'];

let missions = [], current = null, view = 'missions', agentId = null, folder = null, studio = null;
const live = new Map();
const drafts = new Map();     // testo non ancora inviato, per missione

async function api(route, body, method) {
  const res = await fetch(`/api${route}`, { method: method || (body === undefined ? 'GET' : 'POST'), headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Errore ${res.status}`);
  return data;
}
let toastTimer;
function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000); }
const run = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message); } };

/** Cambia l'HTML solo se è diverso: non perde la selezione, lo scorrimento e i riquadri aperti a ogni evento. */
function put(el, html) { if (el._html !== html) { el._html = html; el.innerHTML = html; return true; } return false; }

// ---- Viste ----
function show(next) {
  view = next;
  for (const b of $('nav').children) b.toggleAttribute('aria-current', false), b.dataset.view === next && b.setAttribute('aria-current', 'page');
  $('view-new').hidden = !(next === 'missions' && !current);
  $('view-mission').hidden = !(next === 'missions' && current);
  $('view-settings').hidden = next !== 'settings';
  $('open-settings').toggleAttribute('aria-current', next === 'settings');
  const framed = !['missions', 'settings'].includes(next);
  $('view-frame').hidden = !framed;
  if (framed) openFrame(next);
  renderList();
}

// Chat (la web app) e le due app di immagini e video: i riquadri restano vivi quando si cambia vista
async function openFrame(kind) {
  const box = $('view-frame');
  const name = { images: 'Immagini locali', video: 'Video locali' }[kind];
  let url = '/';
  if (name) {
    studio = await api('/studio').catch(() => null);
    if (view !== kind) return;
    const s = studio?.[kind];
    if (!s?.up) {
      for (const f of box.querySelectorAll('iframe')) f.hidden = true;
      $('frame-off').hidden = false;
      $('frame-off').innerHTML = `<h1>${name} è spenta</h1><p>${s?.canStart ? 'LocalAI usa direttamente la tua app: accendila e la trovi qui, sempre alla versione che hai sul PC.' : 'Non la trovo su questo PC. Accendila dal PC dove sta, poi riprova.'}</p>`;
      const b = document.createElement('button');
      b.className = 'primary';
      b.textContent = s?.canStart ? 'Accendi' : 'Riprova';
      b.onclick = async () => { b.disabled = true; b.textContent = 'Accendo…'; const r = await api(`/studio/${kind}/start`, {}).catch(() => ({})); if (!r.up) toast(`${name} non risponde`); if (view === kind) openFrame(kind); };
      $('frame-off').append(b);
      return;
    }
    url = `${s.url}/`;
  }
  $('frame-off').hidden = true;
  let f = box.querySelector(`iframe[data-kind=${kind}]`);
  if (!f) { f = document.createElement('iframe'); f.dataset.kind = kind; f.title = name || 'Chat'; if (kind === 'chat') f.allow = 'microphone; clipboard-write'; f.src = url; box.append(f); }
  for (const x of box.querySelectorAll('iframe')) x.hidden = x !== f;
}

// ---- Elenco ----
function renderList() {
  put($('list'), missions.map((m) => {
    const team = m.agents.filter((a) => ACTIVE.includes(a.status)).length;
    return `<button data-id="${m.id}" aria-current="${view === 'missions' && current?.id === m.id}"><b>${esc(m.title)}</b><small class="s-${m.status}">${esc(STATUS[m.status])}${team && m.status === 'working' ? `, ${team} ${team === 1 ? 'agente' : 'agenti'}` : ''}</small></button>`;
  }).join('') || '<small>Le missioni che avvii compaiono qui.</small>');
}
const brief = (m) => ({ id: m.id, title: m.title, status: m.status, updatedAt: m.updatedAt, agents: m.agents.map((a) => ({ name: a.name, status: a.status })) });

async function open(id) {
  if (current) drafts.set(current.id, $('text').value);
  current = id ? await api(`/missions/${id}`) : null;
  agentId = null;
  $('text').value = current ? drafts.get(current.id) || '' : '';
  $('messages')._html = null;
  show('missions');
  if (current) { render(); $('messages').scrollTop = $('messages').scrollHeight; } else $('goal').focus();
}

// ---- Missione ----
function render() {
  const m = current;
  if (!m) return;
  put($('head'), `<div><h2>${esc(m.title)}</h2><small title="${esc(m.folder)}"><span class="s-${m.status}">${STATUS[m.status]}</span> in ${esc(m.folder)}</small></div>
    ${pc ? '<button data-do="folder">Apri cartella</button>' : ''}<button data-do="changes">Modifiche</button>
    ${['thinking', 'working'].includes(m.status) ? '<button data-do="pause">Pausa</button>' : ''}${['paused', 'error'].includes(m.status) ? '<button data-do="resume" class="primary">Riprendi</button>' : ''}
    <button data-do="delete" class="plain">Elimina</button>`);
  renderMessages(m);
  put($('approvals'), m.approvals.map((x) => `<div class="approval" data-id="${x.id}"><div><b>${esc(m.agents.find((a) => a.id === x.agentId)?.name)}</b> vuole eseguire questo comando sul PC:</div><code>${esc(x.command)}</code>
    <div class="row"><button class="primary" data-ok="1">Consenti</button><button data-ok="2">Consenti sempre in questa missione</button><button data-ok="0">Rifiuta</button></div></div>`).join(''));
  renderTeam(m);
}

function renderMessages(m) {
  const box = $('messages');
  const bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  const lastOptions = m.messages.findLast((x) => x.options);
  const html = m.messages.map((x) => {
    const who = x.agentId && m.agents.find((a) => a.id === x.agentId)?.name;
    if (x.from === 'user') return `<div class="msg user">${who ? `<small>A ${esc(who)}</small>` : ''}${esc(x.text)}</div>`;
    if (x.from === 'agent') return `<div class="msg agent"><b>${esc(who)}</b> ${x.idea ? 'ha un\'idea' : 'segnala'}: ${esc(x.text)}</div>`;
    if (x.from === 'system') return `<div class="msg system">${esc(x.text)}${x.undo ? ` <button data-undo="${x.id}">Annulla ripristino</button>` : ''}</div>`;
    const pickable = x === lastOptions && m.status === 'choice';
    return `<div class="msg">${md(x.text)}${x.options ? `<div class="options">${x.options.map((o, i) => `<div class="option ${i === x.best ? 'best' : ''} ${x.chosen !== undefined && x.chosen !== i ? 'dim' : ''}">
      <h3>${esc(o.title)}${o.unusual ? '<span>Fuori dagli schemi</span>' : ''}${i === x.best ? '<span>Consigliata</span>' : ''}${x.chosen === i ? '<span>Scelta</span>' : ''}</h3>
      <p>${esc(o.how)}</p><p class="pro">A favore: ${esc(o.pro)}</p><p class="con">Contro: ${esc(o.con)}</p>${i === x.best && x.why ? `<p>${esc(x.why)}</p>` : ''}
      ${pickable ? `<button data-choose="${i}" ${i === x.best ? 'class="primary"' : ''}>Vai con questa</button>` : ''}</div>`).join('')}</div>` : ''}</div>`;
  }).join('') + (m.phase ? `<div class="phase">${esc(m.phase)}…</div>` : '');
  if (put(box, html) && bottom) box.scrollTop = box.scrollHeight;
}

const lastStep = (a) => { const s = a.steps.at(-1); return s ? s.progress ? `${s.text}: ${s.progress}` : s.text : a.title; };
const files = (list) => `<ul class="files">${list.map((c) => `<li>${esc(c.path)}${c.status === 'D' ? ' <span class="del">eliminato</span>' : ` <span class="add">+${c.added}</span> <span class="del">-${c.removed}</span>`}</li>`).join('')}</ul>`;

function renderTeam(m) {
  const box = $('team');
  const a = m.agents.find((x) => x.id === agentId);
  if (a) return renderAgent(m, a);
  put(box, `<h2>Agenti</h2>${m.agents.map((x) => {
    const text = ACTIVE.includes(x.status) && live.get(x.id);
    const after = x.status === 'waiting' && x.after.map((id) => m.agents.find((y) => y.id === id)?.name).filter(Boolean).join(', ');
    return `<button class="agent-card" data-agent="${x.id}"><span class="top"><b>${esc(x.name)}</b><span class="s-${x.status}">${x.waitingGpu ? 'In fila per la GPU' : AGENT[x.status]}</span></span><span>${esc(x.title)}</span>
      ${after ? `<span class="now">Parte dopo ${esc(after)}</span>` : ACTIVE.includes(x.status) ? `<span class="now">${esc(lastStep(x))}</span>` : x.error ? `<span class="now s-failed">${esc(x.error)}</span>` : ''}
      ${text ? `<span class="live"><span>${esc(text.slice(-400))}</span></span>` : ''}</button>`;
  }).join('') || `<small>${m.status === 'choice' ? 'Partono quando scegli la strada.' : 'L\'orchestratore li fa partire quando ha deciso come dividere il lavoro.'}</small>`}`);
}

function renderAgent(m, a) {
  const box = $('team');
  // struttura fissa: così il campo per scrivergli non perde il testo a ogni passo
  if (box.dataset.agent !== a.id || !$('agent-body')) {
    box._html = null;
    box.dataset.agent = a.id;
    box.innerHTML = `<div class="row"><button data-back class="plain">Tutti gli agenti</button></div><div id="agent-body" class="detail"></div><form id="agent-form" class="composer" style="padding:0"><textarea id="agent-text" rows="1" placeholder="Scrivi a ${esc(a.name)}"></textarea><button>Invia</button></form>`;
  }
  $('agent-form').hidden = !ACTIVE.includes(a.status);
  const text = live.get(a.id);
  const open = [...box.querySelectorAll('details[open]')].map((d) => d.dataset.step);
  put($('agent-body'), `<div><h2>${esc(a.name)}</h2><span class="s-${a.status}">${a.waitingGpu ? 'In fila per la GPU' : AGENT[a.status]}</span><p>${esc(a.title)}</p><small>${esc(a.model.split('/').pop())}</small></div>
    <div class="row">${ACTIVE.includes(a.status) ? '<button data-agent-do="stop">Ferma</button>' : ''}${['failed', 'stopped'].includes(a.status) ? '<button data-agent-do="retry">Riprova</button>' : ''}<button data-agent-do="changes">Modifiche</button>${a.merged ? '<button data-agent-do="undo">Torna a prima</button>' : ''}</div>
    ${a.error ? `<p class="error">${esc(a.error)}</p>` : ''}${a.report ? `<div><h3>Risultato</h3><p>${esc(a.report)}</p></div>` : ''}
    ${a.screenshot ? `<div><h3>Pagina controllata</h3><img src="${esc(a.screenshot)}" alt="Schermata della pagina creata da ${esc(a.name)}"></div>` : ''}
    ${a.changes.length ? `<div><h3>File cambiati</h3>${files(a.changes)}</div>` : ''}
    <details data-step="task" ${open.includes('task') ? 'open' : ''}><summary>Compito ricevuto</summary><p>${esc(a.task)}</p></details>
    <div><h3>Passaggi</h3><ul class="steps">${a.steps.map((s) => `<li class="${s.type} ${s.status || ''}">${s.type === 'message' ? `${s.from === 'user' ? 'Tu' : 'Orchestratore'}: ` : ''}${esc(s.text)}${s.progress ? `: ${esc(s.progress)}` : ''}${s.error ? `<br>${esc(s.error)}` : ''}${s.detail?.output ? `<details data-step="${s.id}" ${open.includes(s.id) ? 'open' : ''}><summary>Risposta</summary><pre>${esc(s.detail.output)}</pre></details>` : ''}</li>`).join('')}</ul></div>
    ${text ? `<p class="live">${esc(text.slice(-600))}</p>` : ''}`);
}

// ---- Finestre ----
function ask(title, text, action, danger) {
  const d = $('dialog');
  d.className = 'small';
  d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><form method="dialog" class="row"><button value="ok" class="${danger ? '' : 'primary'}">${esc(action)}</button><button value="" ${danger ? 'autofocus' : ''}>Annulla</button></form>`;
  d.returnValue = '';
  d.showModal();
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'ok'), { once: true }));
}
async function showChanges(m, a) {
  const c = await api(`/missions/${m.id}/changes${a ? `?agent=${a.id}` : ''}`);
  const d = $('dialog');
  d.className = '';
  const lines = c.text.split('\n').map((l) => (/^\+(?!\+\+)/.test(l) ? `<span class="add">${esc(l)}</span>` : /^-(?!--)/.test(l) ? `<span class="del">${esc(l)}</span>` : esc(l))).join('\n');
  d.innerHTML = `<h2>${a ? `Modifiche di ${esc(a.name)}` : 'Modifiche dall\'inizio della missione'}</h2>${c.files.length ? `${files(c.files)}<pre>${lines}</pre>` : '<p>Nessun file cambiato.</p>'}
    <form method="dialog" class="row"><button autofocus>Chiudi</button>${!a && c.files.length ? '<button value="undo">Riporta la cartella a prima della missione</button>' : ''}</form>`;
  d.returnValue = '';
  d.showModal();
  d.addEventListener('close', run(async () => {
    if (d.returnValue === 'undo' && await ask('Tornare a prima della missione?', 'I file cambiati o creati dopo l\'inizio, anche da te, tornano com\'erano. Potrai annullare dalla conversazione.', 'Riporta indietro', true)) await api(`/missions/${m.id}/restore`, { to: 'start' });
  }), { once: true });
}

// ---- Azioni ----
$('nav').onclick = (e) => { const v = e.target.dataset.view; if (v) show(v); };
$('new').onclick = run(() => open(null));
$('list').onclick = run((e) => { const b = e.target.closest('[data-id]'); return b && open(b.dataset.id); });
function setFolder(p) { folder = p; $('folder-label').textContent = p || 'Cartella nuova nella tua area di lavoro'; $('unpick').hidden = !p; }
$('pick').hidden = !pc;
$('pick').onclick = run(async () => { const p = await pc.pickFolder(folder || ''); if (p) setFolder((await api(`/folder-check?path=${encodeURIComponent(p)}`)).folder); });
$('unpick').onclick = () => setFolder(null);
$('form-new').onsubmit = async (e) => {
  e.preventDefault();
  $('go').disabled = true; $('new-error').hidden = true;
  try {
    const m = await api('/missions', { goal: $('goal').value, folder, auto: $('auto').checked });
    $('goal').value = ''; setFolder(null);
    await open(m.id);
  } catch (err) { $('new-error').textContent = err.message; $('new-error').hidden = false; }
  $('go').disabled = false;
};
$('goal').onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('form-new').requestSubmit(); };

$('head').onclick = run(async (e) => {
  const what = e.target.dataset.do, m = current;
  if (what === 'folder') return pc.openFolder(m.folder);
  if (what === 'changes') return showChanges(m);
  if (what === 'pause' || what === 'resume') return api(`/missions/${m.id}/${what}`, {});
  if (what === 'delete' && await ask('Eliminare la missione?', 'Spariscono la conversazione e il lavoro degli agenti non ancora unito. I file già nella cartella del progetto restano.', 'Elimina', true)) await api(`/missions/${m.id}`, undefined, 'DELETE');
});
$('messages').onclick = run(async (e) => {
  const { choose, undo } = e.target.dataset;
  if (choose !== undefined) { e.target.disabled = true; const note = $('text').value.trim(); await api(`/missions/${current.id}/choose`, { index: Number(choose), note }); $('text').value = ''; }
  if (undo) await api(`/missions/${current.id}/undo/${undo}`, {});
});
$('approvals').onclick = run(async (e) => {
  const v = e.target.dataset.ok;
  if (v) await api(`/missions/${current.id}/approvals/${e.target.closest('[data-id]').dataset.id}`, { approve: v !== '0', always: v === '2' });
});
async function sendText(input, extra = {}) {
  const text = input.value.trim();
  if (!text) return;
  await api(`/missions/${current.id}/messages`, { text, ...extra });
  input.value = ''; input.style.height = '';
}
$('composer').onsubmit = run(async (e) => { e.preventDefault(); await sendText($('text')); $('messages').scrollTop = $('messages').scrollHeight; });
document.addEventListener('submit', (e) => { if (e.target.id === 'agent-form') { e.preventDefault(); run(() => sendText($('agent-text'), { agentId }))(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.closest?.('.composer')) { e.preventDefault(); e.target.form.requestSubmit(); } });
document.addEventListener('input', (e) => { if (e.target.closest('.composer')) { e.target.style.height = 'auto'; e.target.style.height = `${e.target.scrollHeight + 2}px`; } });
$('team').onclick = run(async (e) => {
  const card = e.target.closest('[data-agent]:not(#team)');
  if (e.target.closest('[data-back]') || card) { agentId = card ? card.dataset.agent : null; $('team')._html = null; delete $('team').dataset.agent; $('team').innerHTML = ''; renderTeam(current); return; }
  const what = e.target.dataset.agentDo, m = current, a = m.agents.find((x) => x.id === agentId);
  if (what === 'changes') return showChanges(m, a);
  if (what === 'stop' || what === 'retry') return api(`/missions/${m.id}/agents/${a.id}/${what}`, {});
  if (what === 'undo' && await ask(`Tornare a prima di ${a.name}?`, 'Spariscono le sue modifiche e tutte quelle fatte dopo nella cartella. Potrai annullare dalla conversazione.', 'Torna a prima', true)) await api(`/missions/${m.id}/restore`, { to: a.id });
});

// ---- Impostazioni ----
const ADDRESSES = [['ollamaUrl', 'Ollama', 'Fa girare i modelli di testo'], ['comfyUrl', 'ComfyUI', 'Musica, effetti e modifiche alle foto'], ['imagesUrl', 'Immagini locali', 'Crea le foto', 'imagesDir'], ['videoUrl', 'Video locali', 'Crea i video', 'videoDir']];
const MODELS = [
  ['orchestratorModel', 'Orchestratore', 'Propone le strade e divide il lavoro', '', 'Lo stesso di «Lettura e analisi»'],
  ['codeModel', 'Codice e pagine', 'Agenti che programmano', 'tools'],
  ['readModel', 'Lettura e analisi', 'Agenti che leggono e confrontano', 'tools'],
  ['textModel', 'Testi', 'Articoli, capitoli, documenti', 'tools'],
  ['chatModel', 'Chat', 'Modello con cui parte una chat', 'tools'],
  ['visionModel', 'Descrizione delle immagini', 'Guarda le foto quando il modello della chat non può', 'vision'],
  ['longModel', 'Documenti lunghi', 'Legge interi quelli oltre 30.000 token circa', '', 'Nessuno'],
];
let setup = null;
const same = (a, b) => a.replace(/:latest$/, '') === b.replace(/:latest$/, '');

async function openSettings() {
  setup = await api('/settings');
  const { values: v, defaults: d, models } = setup;
  const info = await pc?.info().catch(() => null);
  const gb = (n) => (n ? `, ${(n / 1e9).toFixed(1).replace('.', ',')} GB` : '');
  const pick = ([key, name, hint, need, none]) => {
    const fit = models.filter((m) => !need || m[need]);
    const known = fit.some((m) => same(m.name, v[key]));
    const options = [...(none ? [`<option value="" ${v[key] ? '' : 'selected'}>${none}</option>`] : []),
      ...(v[key] && !known ? [`<option value="${esc(v[key])}" selected>${esc(v[key].split('/').pop())}${models.length ? ' (non installato)' : ''}</option>`] : []),
      ...fit.map((m) => `<option value="${esc(m.name)}" ${same(m.name, v[key]) ? 'selected' : ''}>${esc(m.label)} (${esc(m.name.split('/').pop())}${gb(m.size)})</option>`)];
    return `<label class="set"><span>${name}<small>${hint}</small></span><select name="${key}">${options.join('')}</select></label>`;
  };
  $('form-settings').innerHTML = `<h1>Impostazioni</h1>
    <section><h2>Collegamenti</h2>
      <div class="row other"><label for="other-pc">Stanno su un altro PC?</label><input id="other-pc" placeholder="Nome o indirizzo del PC"><button type="button" id="use-pc">Compila gli indirizzi</button><button type="button" id="use-here" class="plain">Sono su questo PC</button></div>
      ${ADDRESSES.map(([key, name, hint, dir]) => `<div class="set"><label for="s-${key}">${name}<small>${hint}</small></label><div><input id="s-${key}" name="${key}" value="${esc(v[key])}" placeholder="${esc(d[key])}" spellcheck="false"><small class="probe" id="p-${key}" role="status"></small>
        ${dir ? `<label class="dir">Cartella, per accenderla da qui<input name="${dir}" value="${esc(v[dir])}" placeholder="${esc(d[dir])}" spellcheck="false"></label>` : ''}</div></div>`).join('')}
    </section>
    <section><h2>Modelli</h2>${models.length ? '' : '<p class="error">Ollama non risponde: l\'elenco dei modelli compare quando è collegato e salvi.</p>'}${MODELS.map(pick).join('')}
      <p class="note">I modelli di foto e video si scelgono dentro Immagini locali e Video locali. I workflow di ComfyUI rimasti a LocalAI sono in Chat, Impostazioni.</p></section>
    <section><h2>Memoria della GPU</h2>
      <label class="set"><span>Contesto, in token<small>Vale per i modelli che non lo fissano da soli. Più è alto, più memoria usa.</small></span><input name="context" type="number" min="2048" max="1048576" value="${v.context}"></label>
      <label class="set"><span>Agenti che pensano insieme<small>Più di 1 richiede OLLAMA_NUM_PARALLEL e memoria libera</small></span><input name="slots" type="number" min="1" max="8" value="${v.slots}"></label></section>
    <details><summary>Altri collegamenti</summary>
      <label class="set"><span>Agent del PC<small>Divide la GPU con le altre app</small></span><input name="agentUrl" value="${esc(v.agentUrl)}" placeholder="${esc(d.agentUrl)}" spellcheck="false"></label>
      <label class="set"><span>Voce<small>Riconoscimento e sintesi vocale</small></span><input name="voiceUrl" value="${esc(v.voiceUrl)}" placeholder="${esc(d.voiceUrl)}" spellcheck="false"></label></details>
    ${info ? `<section><h2>Dati</h2><div class="set"><span>Cartella dei dati<small>${esc(info.home)}</small></span><div><button type="button" id="choose-home">Cambia cartella</button><small>LocalAI si riavvia.</small></div></div></section>` : ''}
    <div class="save"><button class="primary">Salva</button><button type="button" id="reset-settings" class="plain">Torna ai predefiniti</button><span id="settings-note" role="status"></span></div>`;
  for (const [key] of ADDRESSES) probe(key);
}
async function probe(key) {
  const input = $(`s-${key}`), out = $(`p-${key}`), value = input.value.trim() || input.placeholder;
  out.className = 'probe'; out.textContent = 'Provo…';
  const r = await api('/settings/probe', { key, value }).catch((e) => ({ ok: false, text: e.message }));
  if (!input.isConnected || (input.value.trim() || input.placeholder) !== value) return;
  out.textContent = r.ok ? `Collegato: ${r.text}` : r.text;
  out.classList.add(r.ok ? 'good' : 'bad');
}
function fillPc(host) {
  for (const [key] of ADDRESSES) {
    const u = new URL(setup.defaults[key]);
    if (host) u.hostname = host;
    $(`s-${key}`).value = u.origin;
    probe(key);
  }
  $('settings-note').textContent = 'Da salvare';
}
async function saveSettings(patch) {
  await api('/settings', patch, 'PUT');
  studio = null;
  for (const f of document.querySelectorAll('#view-frame iframe')) f.remove();     // si riaprono con gli indirizzi e i modelli nuovi
  await openSettings();
  $('settings-note').textContent = 'Salvato, vale da subito';
  services();
}
$('open-settings').onclick = run(async () => { await openSettings(); show('settings'); });
$('form-settings').onsubmit = run(async (e) => {
  e.preventDefault();
  // ciò che è uguale al predefinito non si salva: seguirà quello nuovo se un giorno cambia
  const patch = {};
  for (const [k, value] of new FormData(e.target)) patch[k] = String(value).trim() === String(setup.defaults[k]) ? null : String(value).trim();
  await saveSettings(patch);
});
$('form-settings').onchange = (e) => { $('settings-note').textContent = e.target.name ? 'Da salvare' : ''; if (ADDRESSES.some(([k]) => k === e.target.name)) probe(e.target.name); };
$('form-settings').onkeydown = (e) => { if (e.target.id === 'other-pc' && e.key === 'Enter') { e.preventDefault(); $('use-pc').click(); } };
$('form-settings').onclick = run(async (e) => {
  if (e.target.id === 'use-pc') {
    const host = $('other-pc').value.trim().replace(/^https?:\/\//, '').replace(/[:/].*$/, '');
    if (!/^[\w.-]+$/.test(host)) throw new Error('Scrivi il nome del PC, per esempio latereyes-pc');
    fillPc(host);
  }
  if (e.target.id === 'use-here') fillPc('');
  if (e.target.id === 'choose-home') await pc.chooseHome();
  if (e.target.id === 'reset-settings' && await ask('Tornare ai predefiniti?', 'Indirizzi, modelli e contesto tornano quelli di partenza. I dati restano.', 'Torna ai predefiniti', true)) await saveSettings(Object.fromEntries(Object.keys(setup.values).map((k) => [k, null])));
});

// ---- Eventi dal motore ----
let frame = 0;
const soon = () => { frame ||= requestAnimationFrame(() => { frame = 0; renderList(); render(); }); };
const notified = new Map();
function listen() {
  const es = new EventSource('/api/events');
  es.onmessage = (e) => {
    const x = JSON.parse(e.data);
    if (x.type === 'mission') {
      const i = missions.findIndex((m) => m.id === x.mission.id);
      if (i >= 0) missions[i] = brief(x.mission); else missions.unshift(brief(x.mission));
      if (current?.id === x.mission.id) current = x.mission;
      soon();
    } else if (x.type === 'mission-removed') {
      missions = missions.filter((m) => m.id !== x.id);
      if (current?.id === x.id) { current = null; if (view === 'missions') show('missions'); }
      soon();
    } else if (x.type === 'agent-live') {
      if (x.text) live.set(x.agentId, x.text); else live.delete(x.agentId);
      if (current?.id === x.missionId) soon();
    } else if (x.type === 'gpu') {
      const s = x.state, busy = s.active;
      $('gpu').textContent = busy ? `GPU: ${busy.phase || busy.label}${s.queued.length ? `, ${s.queued.length} in attesa` : ''}` : 'GPU libera';
      $('gpu').classList.toggle('on', !!busy);
    } else if (x.type === 'notify') {
      const key = `${x.projectId}${x.title}`;
      if (Date.now() - (notified.get(key) || 0) < 3000) return;
      notified.set(key, Date.now());
      pc?.notify({ title: `${x.project}: ${x.title}`, body: x.body, mission: x.projectId?.startsWith('missione-') ? x.projectId.slice(9) : '' });
    }
  };
  // dopo un'interruzione si rilegge tutto: gli eventi persi non tornano
  let first = true;
  es.onopen = run(async () => { if (!first) await refresh(); first = false; });
}
async function refresh() { missions = await api('/missions'); if (current) current = await api(`/missions/${current.id}`).catch(() => null); show(view); render(); }
async function services() {
  const s = await api('/status').catch(() => null);
  const line = (name, up) => `<span ${up ? '' : 'class="off-text"'}>${name} ${up ? 'acceso' : 'spento'}</span>`;
  put($('services'), s ? line('Ollama', s.ollama) + line('ComfyUI', s.comfy) : '<span class="off-text">Motore non raggiungibile</span>');
}
pc?.onOpenMission(run((id) => id && open(id)));

const me = await fetch('/api/auth/me');
if (!me.ok) location.href = '/';       // aperta da un browser senza accesso: prima si entra dalla web app
else { $('open-settings').hidden = (await me.json()).user.role !== 'admin'; await run(refresh)(); listen(); services(); setInterval(services, 20000); }

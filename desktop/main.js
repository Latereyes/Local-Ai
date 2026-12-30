import { app, BrowserWindow, Menu, Tray, Notification, dialog, ipcMain, nativeImage, nativeTheme, session, shell, utilityProcess } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { coreEnv, findHome, isAppUrl, tail } from './lib.js';

/**
 * LocalAI per Windows. Il motore è lo stesso server.js che serve il telefono: qui gira in un processo dell'app
 * (niente finestra nera, niente Node da installare). Chiudendo la finestra resta acceso nell'area di notifica,
 * così il telefono e gli agenti continuano; si spegne con «Esci».
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const CORE = app.isPackaged ? path.join(process.resourcesPath, 'core') : path.join(here, '..');
const ICON = path.join(here, 'icon.png');
const PORT = Number(process.env.PORT || 3000);
const URL_APP = `http://127.0.0.1:${PORT}`;     // 127.0.0.1 e non localhost: le due app di immagini e video accettano i cookie solo così
const settingsFile = path.join(app.getPath('userData'), 'impostazioni.json');

let win = null, tray = null, core = null, quitting = false, restarts = 0;
const log = [];
const read = () => { try { return JSON.parse(fs.readFileSync(settingsFile, 'utf8')); } catch { return {}; } };
const write = (s) => { fs.mkdirSync(path.dirname(settingsFile), { recursive: true }); fs.writeFileSync(settingsFile, JSON.stringify(s, null, 2)); };
let settings = read();

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.setAppUserModelId('it.latereyes.localai');
  app.on('second-instance', show);
  app.on('window-all-closed', () => {});      // resta nell'area di notifica
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => core?.kill());
  app.whenReady().then(start).catch((e) => { dialog.showErrorBox('LocalAI', e.stack || e.message); app.quit(); });
}

async function start() {
  nativeTheme.themeSource = 'dark';      // anche la chat e le due app seguono il tema della finestra
  Menu.setApplicationMenu(process.platform === 'darwin' ? undefined : null);
  settings.home ||= findHome(app.getPath('documents'), app.getPath('userData'));
  write(settings);
  // microfono (voce, melodie) e notifiche solo per LocalAI
  session.defaultSession.setPermissionRequestHandler((wc, permission, ok, d) => ok(['media', 'notifications', 'clipboard-sanitized-write', 'fullscreen'].includes(permission) && isAppUrl(d.requestingUrl || wc.getURL(), URL_APP)));
  makeTray();
  makeWindow();
  await connect();
}

// ---- Motore ----
const probe = () => fetch(`${URL_APP}/api/desktop`, { signal: AbortSignal.timeout(2500) }).then(async (r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? await r.json() : { app: 'altro' }), () => null);

async function connect() {
  splash('Accendo LocalAI…');
  let up = await probe();
  if (up && up.app !== 'localai') return splash(`La porta ${PORT} è occupata da un LocalAI vecchio o da un altro programma. Chiudilo (dal PC Remoto o dalla sua finestra) e riprova.`, true);
  if (!up) {
    runCore();
    for (let i = 0; i < 120 && !up; i++) { await new Promise((r) => setTimeout(r, 500)); up = await probe(); if (!core && !up) break; }
    if (!up) return splash(`LocalAI non si è acceso.\n\n${tail(log)}`, true);
  }
  try { await login(); } catch (e) { return splash(`Non riesco a entrare: ${e.message}`, true); }
  await win?.loadURL(`${URL_APP}/desktop/`);
}

function runCore() {
  const mine = utilityProcess.fork(path.join(CORE, 'server.js'), [], { cwd: settings.home, stdio: 'pipe', serviceName: 'LocalAI motore', env: coreEnv(process.env, { home: settings.home, port: PORT, version: app.getVersion() }) });
  core = mine;
  const out = (d) => { for (const l of String(d).split(/\r?\n/)) if (l.trim()) log.push(l); log.splice(0, Math.max(0, log.length - 400)); };
  mine.stdout?.on('data', out);
  mine.stderr?.on('data', out);
  mine.on('exit', (code) => {
    if (core !== mine) return;
    core = null;
    out(`Motore chiuso (codice ${code})`);
    if (quitting) return;
    // si riaccende da solo un paio di volte; poi lascia leggere l'errore
    if (win && ++restarts <= 2 && win.webContents.getURL().startsWith(URL_APP)) setTimeout(connect, 1500);
  });
}

/** Entra come amministratore con la chiave che sta nella cartella dei dati: niente password sul proprio PC. */
async function login() {
  const key = fs.readFileSync(path.join(settings.home, 'data', 'desktop.key'), 'utf8').trim();
  const r = await fetch(`${URL_APP}/api/auth/desktop`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `errore ${r.status}`);
  const [pair] = (r.headers.getSetCookie()[0] || '').split(';');
  const i = pair.indexOf('=');
  await session.defaultSession.cookies.set({ url: URL_APP, name: pair.slice(0, i), value: pair.slice(i + 1), httpOnly: true, sameSite: 'lax', expirationDate: Date.now() / 1000 + 29 * 86400 });
}

// ---- Finestra ----
function makeWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 980, minHeight: 620, ...(settings.bounds || {}), icon: ICON, show: false, backgroundColor: '#14161a', title: 'LocalAI',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#14161a', symbolColor: '#c9cdd4', height: 40 },
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true },
  });
  if (settings.maximized) win.maximize();
  win.once('ready-to-show', () => { if (!process.argv.includes('--nascosta')) win.show(); });
  win.on('close', (e) => {
    settings.maximized = win.isMaximized();
    if (!settings.maximized) settings.bounds = win.getBounds();
    write(settings);
    if (quitting) return;
    e.preventDefault();
    win.hide();
    if (!settings.trayTold) { settings.trayTold = true; write(settings); new Notification({ title: 'LocalAI resta acceso', body: 'Agenti e telefono continuano a funzionare. Per spegnerlo: icona vicino all\'orologio, Esci.', icon: ICON }).show(); }
  });
  win.on('closed', () => { win = null; });
  // la finestra resta su LocalAI: tutto il resto si apre nel browser
  const external = (url) => { if (/^https?:/.test(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!isAppUrl(url, URL_APP)) { e.preventDefault(); external(url); } });
}
function splash(text, failed = false) { return win?.loadFile(path.join(here, 'attesa.html'), { query: { text, ...(failed ? { failed: '1' } : {}) } }).catch(() => {}); }
function show() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }

function makeTray() {
  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
  tray.setToolTip('LocalAI');
  tray.on('click', show);
  const menu = () => tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Apri LocalAI', click: show },
    { label: 'Avvia con Windows', type: 'checkbox', checked: app.getLoginItemSettings({ args: ['--nascosta'] }).openAtLogin, click: (i) => { app.setLoginItemSettings({ openAtLogin: i.checked, args: ['--nascosta'] }); menu(); } },
    { label: 'Cartella dei dati…', click: chooseHome },
    { type: 'separator' },
    { label: 'Esci', click: () => app.quit() },
  ]));
  menu();
}

async function chooseHome() {
  const r = await dialog.showOpenDialog({ title: 'Cartella di LocalAI (quella che contiene «data» e «workspace»)', defaultPath: settings.home, properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return;
  settings.home = r.filePaths[0];
  write(settings);
  app.relaunch();
  app.quit();
}

// ---- Ponte con la pagina: solo la nostra pagina può chiamarlo, non i riquadri con altre app ----
const handle = (name, fn) => ipcMain.handle(name, (e, ...a) => {
  if (e.senderFrame !== win?.webContents.mainFrame) throw new Error('Non ammesso');
  return fn(...a);
});
handle('pick-folder', async (from) => {
  const r = await dialog.showOpenDialog(win, { title: 'Cartella del progetto', defaultPath: typeof from === 'string' && from ? from : undefined, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
handle('open-folder', async (p) => {
  // solo cartelle: aprire un file vorrebbe dire eseguirlo
  if (typeof p !== 'string' || !path.isAbsolute(p) || !fs.existsSync(p) || !fs.statSync(p).isDirectory()) throw new Error('Cartella non trovata');
  await shell.openPath(p);
});
handle('notify', (n) => {
  if (win?.isFocused()) return;
  const x = new Notification({ title: String(n?.title || 'LocalAI').slice(0, 100), body: String(n?.body || '').slice(0, 300), icon: ICON });
  x.on('click', () => { show(); win?.webContents.send('open-mission', String(n?.mission || '')); });
  x.show();
  win?.flashFrame(true);
});
handle('retry', () => { restarts = 0; return connect(); });
handle('choose-home', () => chooseHome());
handle('info', () => ({ version: app.getVersion(), home: settings.home, port: PORT }));

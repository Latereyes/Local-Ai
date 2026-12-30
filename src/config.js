import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const dataDir = env.DATA_DIR ? path.resolve(env.DATA_DIR) : path.join(root, 'data');

export default {
  root,
  port: Number(env.PORT || 3000),
  host: env.HOST || '0.0.0.0',

  assistantName: env.ASSISTANT_NAME || 'Gemma',

  ollama: {
    url: env.OLLAMA_URL || 'http://127.0.0.1:11434',
    model: env.OLLAMA_MODEL || 'gemma4-12b-uncensored:latest',
    // 128k: misurato su gemma4-12b (10,4 GB, 100% GPU, stessa velocità che a 24k; Gemma usa per lo più attenzione a finestra)
    numCtx: Number(env.OLLAMA_CTX || 131072),
    // Tempo per cui Ollama tiene il modello in VRAM tra un messaggio e l'altro
    keepAlive: env.OLLAMA_KEEP_ALIVE || '30m',
    // Nomi da mostrare nel menu dei modelli (e con cui l'assistente si presenta), per nome Ollama senza ":latest"
    labels: {
      'qwen3.8-coder': 'Qwen Coder',
      'qwen3.8-aggressive': 'Qwen Aggressive',
      'hf.co/HauhauCS/Gemma4-26B-A4B-Uncensored-HauhauCS-Balanced:IQ4_XS': 'Gemma 26B',
      'hf.co/LiquidAI/LFM2.5-24B-A2B-GGUF:QAD-Q4_0': 'LFM2.5',
    },
    // Contesto per modello quando il Modelfile non lo fissa (misurato sul PC)
    ctx: {
      // Gemma 26B non sta mai tutta in GPU: rimisurato il 2026-10-22 con Ollama 0.40.3, 32k ~78 tok/s, 64k 63, 128k 45
      'hf.co/HauhauCS/Gemma4-26B-A4B-Uncensored-HauhauCS-Balanced:IQ4_XS': 32768,
      // LFM2.5 (2026-10-22): 64k 166 tok/s tutto in GPU, 128k 112 tok/s al 93% in GPU; oltre 131072 Ollama risponde 400
      'hf.co/LiquidAI/LFM2.5-24B-A2B-GGUF:QAD-Q4_0': 131072,
    },
    // Modelli che ragionano sempre (ignorano think: false): sotto questi token il ragionamento si mangia la risposta
    minPredict: {
      'hf.co/LiquidAI/LFM2.5-24B-A2B-GGUF:QAD-Q4_0': 16384,
    },
  },

  comfy: {
    url: env.COMFY_URL || 'http://127.0.0.1:8188',
  },

  // Arbitro della GPU condiviso con ChatBz: sta nell'agent del PC (remote-app-controller, porta 7070).
  // Se l'agent è spento si usa l'arbitro interno come prima. GPU_ARBITER=0 lo ignora del tutto.
  agent: {
    enabled: (env.GPU_ARBITER ?? '1') !== '0',
    url: env.AGENT_URL || 'http://127.0.0.1:7070',
    token: env.AGENT_TOKEN || '',   // serve solo se l'agent gira su un altro PC
    app: 'localai',
  },

  // Notifiche dei progetti (coda finita, task non riusciti, coordinatore). Nel browser arrivano sempre;
  // NTFY_URL (es. https://ntfy.sh/un-nome-segreto) le manda anche al telefono con l'app ntfy.
  notify: {
    ntfyUrl: env.NTFY_URL || '',
    ntfyToken: env.NTFY_TOKEN || '',
    // indirizzo dell'app per il link nella notifica (es. https://pc.tuo-tailnet.ts.net)
    appUrl: (env.APP_URL || '').replace(/\/$/, ''),
  },

  // Cartella di lavoro (modalità «Computer»): progetti, file e comandi dell'assistente.
  // I file si aprono nel browser da una porta separata, così pagine e giochi creati non toccano l'app.
  workspace: {
    port: Number(env.WORKSPACE_PORT || 3001),
    // Porta HTTPS da cui arrivano i file quando l'app è aperta in HTTPS (tailscale serve --https=8443, vedi README)
    httpsPort: Number(env.WORKSPACE_HTTPS_PORT || 0) || null,
    // Modello usato in modalità Computer quando è selezionato quello predefinito (se installato)
    model: env.WORKSPACE_MODEL ?? 'qwen3.8-coder:latest',
    maxRounds: Number(env.WORKSPACE_MAX_ROUNDS || 16),
    // Tempo massimo per confermare un comando dall'interfaccia, poi viene annullato
    confirmTimeoutMs: Number(env.WORKSPACE_CONFIRM_SECONDS || 300) * 1000,
  },

  // Progetti con coda di task: un task alla volta (un solo modello sta nei 16 GB di VRAM)
  projects: {
    // Modello per tipo di task (dal benchmark in C:\AI\benchmark-delega). Se non è installato o non supporta
    // gli strumenti si usa il modello predefinito.
    models: {
      code: env.TASK_MODEL_CODE || 'qwen3.8-coder:latest',
      page: env.TASK_MODEL_PAGE || 'qwen3.8-coder:latest',
      read: env.TASK_MODEL_READ || 'hf.co/HauhauCS/Gemma4-26B-A4B-Uncensored-HauhauCS-Balanced:IQ4_XS',
      // testi (capitoli, articoli): Gemma 26B scrive meglio di gemma4-12b ed è più veloce (~90 tok/s); con il 12B i capitoli
      // del libro mindfulness uscivano corti e write_file arrivava senza percorso. TASK_MODEL_CHAT= (vuoto) = modello predefinito
      chat: env.TASK_MODEL_CHAT ?? 'hf.co/HauhauCS/Gemma4-26B-A4B-Uncensored-HauhauCS-Balanced:IQ4_XS',
    },
    // Tentativi per task: dopo un test fallito il modello riceve l'errore e corregge, fino a questo numero di giri
    maxAttempts: Number(env.TASK_MAX_ATTEMPTS || 3),
    // Task bloccato: il modello sta lavorando (ha la GPU) ma non arriva niente da questi minuti → si ferma
    stallMinutes: Number(env.TASK_STALL_MINUTES || 15),
    // Tempo massimo di lavoro del modello su un task (contato solo mentre ha la GPU, non nell'attesa)
    maxMinutes: Number(env.TASK_MAX_MINUTES || 45),
    // Coordinatore della coda: interventi automatici per task (dopo un fallimento o un blocco) prima di chiedere all'utente
    coordinatorRuns: Number(env.TASK_COORDINATOR_RUNS || 2),
    testTimeoutMs: Number(env.TASK_TEST_SECONDS || 120) * 1000,
    // Tempo massimo di un passo della verifica della pagina (avvio del server con le librerie da installare,
    // giudizio dello screenshot): oltre si salta il passo e la coda va avanti invece di restare ferma
    checkStepMs: Number(env.TASK_CHECK_STEP_SECONDS || 360) * 1000,
    // Librerie mancanti (numpy, pygame…): la verifica le installa da sola se esistono su PyPI/npm (solo amministratore).
    // TASK_AUTO_INSTALL=0 le lascia da installare a mano (prova Missile Command 2026-10-11: la coda si fermava su numpy)
    autoInstall: !['0', 'false', 'no'].includes(String(env.TASK_AUTO_INSTALL || '').toLowerCase()),
    // Consigli contro i loop (2026-10-19): dopo questi tentativi falliti un altro modello (TASK_ADVICE_MODEL, vuoto =
    // quello per lettura e analisi, Gemma 26B) analizza l'errore e scrive CONSIGLI.md; al massimo TASK_ADVICE_ROUNDS volte per task
    adviceAfter: Number(env.TASK_ADVICE_AFTER || 2),
    adviceRounds: Number(env.TASK_ADVICE_ROUNDS ?? 2),
    adviceModel: env.TASK_ADVICE_MODEL || '',
    // Ciclo di riscrittura: stesso file riscritto intero più di così in un task (o lo stesso contenuto 3 volte) → task fermato
    maxRewrites: Number(env.TASK_MAX_REWRITES || 10),
    // Modello che giudica gli screenshot delle pagine; vuoto = il primo che ha passato la verifica visiva
    visionModel: env.VISION_MODEL || '',
  },

  // Immagini allegate quando il modello della chat non le vede: le descrive un modello Ollama che le legge
  // (verifica visiva del 2026-10-10 sul PC: Gemma 26B, Qwen Coder e qwen35 leggono bene). Gemma 26B è senza
  // censura come Qwen3-VL heretic. Se non è installato si usa il migliore della verifica, poi Qwen3-VL su ComfyUI.
  // DESCRIBE_MODEL=comfy torna a Qwen3-VL su ComfyUI.
  vision: {
    describeModel: env.DESCRIBE_MODEL ?? 'hf.co/HauhauCS/Gemma4-26B-A4B-Uncensored-HauhauCS-Balanced:IQ4_XS',
  },

  // Memoria: note scritte dall'utente (preferenze, fatti, procedure, correzioni) aggiunte al prompt quando servono
  memory: {
    // caratteri massimi di note per messaggio (il pacchetto si aggiunge solo se la ricerca trova note pertinenti)
    packChars: Number(env.MEMORY_PACK_CHARS || 1500),
    // note proposte dopo i task e a progetto chiuso (da confermare nella pagina Memoria); MEMORY_PROPOSE=0 le spegne
    propose: env.MEMORY_PROPOSE !== '0',
    // modello che legge il resoconto e propone le note (vuoto = quello per lettura e analisi, Gemma 26B)
    proposeModel: env.MEMORY_PROPOSE_MODEL || '',
  },

  // Documenti lunghi (oltre ~30k token): li legge interi LFM2.5, 2–2,5× più veloce di Gemma 26B a quelle lunghezze,
  // e scrive in una volta sintesi e riassunti delle sezioni. Sui testi brevi è 3–8× più lento: lì resta il riassunto
  // a blocchi con il modello della chat. DOC_LONG_MODEL vuoto lo spegne.
  documents: {
    longModel: env.DOC_LONG_MODEL ?? 'hf.co/LiquidAI/LFM2.5-24B-A2B-GGUF:QAD-Q4_0',
    longMinChars: Number(env.DOC_LONG_MIN_CHARS || 90000),
  },

  // «Immagini locali» e «Video locali»: le due app di Andrea in C:\\AI. LocalAI le usa dal vivo con le loro API (src/studio.js),
  // senza copiarne ricette o modelli: quando si aggiornano loro, si aggiorna anche lui. STUDIO=0 torna ai workflow interni.
  studio: {
    enabled: env.STUDIO !== '0',
    images: { url: (env.IMMAGINI_URL || 'http://127.0.0.1:8891').replace(/\/$/, ''), dir: env.IMMAGINI_DIR || 'C:\\AI\\IMMAGINI LOCALI' },
    video: { url: (env.VIDEO_URL || 'http://127.0.0.1:8893').replace(/\/$/, ''), dir: env.VIDEO_DIR || 'C:\\AI\\VIDEO LOCALI' },
  },

  // Missioni: orchestratore e agenti separati (src/agents)
  agents: {
    orchestratorModel: env.ORCHESTRATOR_MODEL || '',          // vuoto = Gemma 26B (config.projects.models.read)
    // richieste contemporanee allo stesso modello: più di 1 solo se OLLAMA_NUM_PARALLEL lo permette (più VRAM per il contesto)
    slots: Math.max(1, Number(env.AGENT_SLOTS || 1)),
    maxRounds: Number(env.AGENT_MAX_ROUNDS || 60),
    maxAgents: Number(env.AGENT_MAX_AGENTS || 24),            // agenti per missione, in tutto
    maxReviews: Number(env.AGENT_MAX_REVIEWS || 8),           // giri dell'orchestratore senza un messaggio dell'utente
    checkAttempts: Number(env.AGENT_CHECK_ATTEMPTS || 3),
  },

  // Conversazione a voce: servizio locale con riconoscimento e sintesi vocale (voice/server.py, vedi README).
  // VOICE_URL vuoto la spegne. Voce e lingua predefinite si possono cambiare dal menu della modalità voce.
  voice: {
    url: env.VOICE_URL ?? 'http://127.0.0.1:8190',
    language: env.VOICE_LANGUAGE ?? 'it',
    voice: env.VOICE_VOICE || '',
    speed: Number(env.VOICE_SPEED || 1),
  },

  search: {
    // Vuoto = DuckDuckGo (nessuna configurazione). Impostando uno dei due si usa quel motore.
    searxngUrl: env.SEARXNG_URL || '',
    braveKey: env.BRAVE_API_KEY || '',
    region: env.SEARCH_REGION || 'it-it',
    maxRounds: Number(env.SEARCH_MAX_ROUNDS || 6),
    // Pagine lette automaticamente dopo la ricerca iniziale
    autoRead: Number(env.SEARCH_AUTO_READ ?? 3),
  },

  paths: {
    workflows: path.join(root, 'workflows'),
    data: dataDir,
    conversations: path.join(dataDir, 'conversations'),
    media: path.join(dataDir, 'media'),
    users: path.join(dataDir, 'users.json'),
    sessions: path.join(dataDir, 'sessions.json'),
    public: path.join(root, 'public'),
    projects: path.join(dataDir, 'projects'),
    // missioni degli agenti, la loro storia git (separata da quella dell'utente) e le copie di lavoro
    missions: path.join(dataDir, 'missions'),
    // chiave con cui l'app desktop entra senza password (la legge dal disco, vedi auth.desktopLogin)
    desktopKey: path.join(dataDir, 'desktop.key'),
    // installazione con i dati e il servizio voce, quando il programma sta altrove (app desktop)
    voice: env.VOICE_DIR ? path.resolve(env.VOICE_DIR) : path.join(root, 'voice'),
    // Memoria (note dell'utente usate nelle risposte): un database SQLite
    memory: path.join(dataDir, 'memory.sqlite'),
    workspace: env.WORKSPACE_DIR ? path.resolve(env.WORKSPACE_DIR) : path.join(root, 'workspace'),
  },
};

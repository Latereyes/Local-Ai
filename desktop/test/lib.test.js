import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { coreEnv, findHome, isAppUrl, tail } from '../lib.js';

test('usa i dati di LocalAI già presenti in Documenti, altrimenti una cartella sua', () => {
  const docs = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-'));
  assert.equal(findHome(docs, '/u'), path.join('/u', 'LocalAI'));
  fs.mkdirSync(path.join(docs, 'LocalAI', 'data'), { recursive: true });
  fs.writeFileSync(path.join(docs, 'LocalAI', 'data', 'users.json'), '[]');
  assert.equal(findHome(docs, '/u'), path.join(docs, 'LocalAI'));
  const env = coreEnv({ A: '1', ELECTRON_RUN_AS_NODE: '1' }, { home: path.join(docs, 'LocalAI'), port: 3000, version: '3' });
  assert.deepEqual([env.A, env.ELECTRON_RUN_AS_NODE, env.DATA_DIR, env.VOICE_DIR], ['1', undefined, path.join(docs, 'LocalAI', 'data'), undefined]);
});

test('la finestra resta solo sulla pagina di LocalAI', () => {
  assert.ok(isAppUrl('http://127.0.0.1:3000/desktop/', 'http://127.0.0.1:3000'));
  for (const u of ['http://127.0.0.1:30000/', 'http://127.0.0.1:3000@evil.test/', 'file:///c:/x', 'x']) assert.ok(!isAppUrl(u, 'http://127.0.0.1:3000'), u);
});

test('se il motore non parte si legge la causa, non solo le ultime righe', () => {
  const log = ["Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'express'", ...Array(14).fill('    at x')];
  assert.match(tail(log), /^Error.*express/);
  assert.equal(tail(['a', 'b']), 'a\nb');
});

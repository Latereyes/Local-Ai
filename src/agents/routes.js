import express from 'express';
import fs from 'node:fs';
import * as missions from './missions.js';
import * as studio from '../studio.js';

/** API delle missioni (app desktop) e delle due app di immagini e video. */
const wrap = (fn) => async (req, res) => {
  try { res.json((await fn(req, res)) ?? { ok: true }); }
  catch (e) { res.status(e.status || (e.constructor.name === 'WorkspaceError' ? 400 : 500)).json({ error: e.message }); }
};
const own = (req) => missions.get(req.user.id, req.params.id);

export const router = express.Router();
router.get('/missions', wrap((req) => missions.list(req.user.id)));
router.post('/missions', wrap(async (req) => missions.create(req.user, req.body || {})));
router.get('/missions/:id', wrap((req) => own(req)));
router.delete('/missions/:id', wrap(async (req) => { await missions.remove(own(req)); }));
router.post('/missions/:id/choose', wrap((req) => { missions.choose(own(req), Number(req.body?.index), String(req.body?.note || '').trim().slice(0, 4000)); }));
router.post('/missions/:id/messages', wrap((req) => { missions.message(own(req), req.body?.text, req.body?.agentId); }));
router.post('/missions/:id/pause', wrap((req) => { missions.pause(own(req)); }));
router.post('/missions/:id/resume', wrap((req) => { missions.resume(own(req)); }));
router.patch('/missions/:id', wrap((req) => {
  const m = own(req);
  if (typeof req.body?.auto === 'boolean') m.auto = req.body.auto;
  if (typeof req.body?.title === 'string' && req.body.title.trim()) m.title = req.body.title.trim().slice(0, 60);
  missions.save(m);
}));
router.post('/missions/:id/approvals/:approval', wrap((req) => {
  if (req.user.role !== 'admin') throw Object.assign(new Error('Solo per amministratori'), { status: 403 });
  missions.answerApproval(own(req), req.params.approval, req.body || {});
}));
router.post('/missions/:id/agents/:agent/stop', wrap((req) => { missions.stopOne(own(req), req.params.agent); }));
router.post('/missions/:id/agents/:agent/retry', wrap((req) => { missions.retry(own(req), req.params.agent); }));
router.get('/missions/:id/changes', wrap((req) => missions.changes(own(req), req.query.agent)));
router.post('/missions/:id/restore', wrap(async (req) => { await missions.restore(own(req), String(req.body?.to || '')); }));
router.post('/missions/:id/undo/:message', wrap(async (req) => { await missions.undoRestore(own(req), req.params.message); }));
router.get('/folder-check', wrap((req) => { const folder = missions.checkFolder(req.user, String(req.query.path || '')); return { folder, exists: fs.existsSync(folder) }; }));
router.get('/studio', wrap(() => studio.status()));
router.post('/studio/:kind/start', wrap(async (req) => ({ up: await studio.ensure(req.params.kind === 'video' ? 'video' : 'images') })));

'use strict';
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { FieldPath, getFirestore } = require('firebase-admin/firestore');
const { onCall } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const fs = require('node:fs'), path = require('node:path');
const { fail } = require('./domain.cjs');
const createService = require('./service.cjs');
const { validatePaidBank } = require('./paid-bank.cjs');
initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 3, minInstances: 0, timeoutSeconds: 30, memory: '256MiB' });
const emulator = process.env.FUNCTIONS_EMULATOR === 'true';
if (emulator && !process.env.GCLOUD_PROJECT?.startsWith('demo-')) throw new Error('Only demo projects may bypass App Check in this codebase');
const db = getFirestore();
const paidFile = path.join(__dirname, 'paid-questions.private.json');
const paidBank = validatePaidBank(emulator ? JSON.parse(process.env.GRADEUP_EMULATOR_PAID_BANK || '{}') :
  fs.existsSync(paidFile) ? JSON.parse(fs.readFileSync(paidFile, 'utf8')) : {});
const service = createService({ db, arenaUids: emulator ? ["synthetic-browser-owner","synthetic-arena-peer"] : [], auth: getAuth(), paidBank, ownerUid: process.env.GRADEUP_OWNER_UID, async listUsers(after) {
  let query = db.collection('users').orderBy(FieldPath.documentId()).limit(50);
  if (after) query = query.startAfter(after);
  return (await query.get()).docs.map(doc => doc.data());
}, async listAudit(before) {
  let query = db.collection('adminAudit').orderBy('at', 'desc').orderBy(FieldPath.documentId(), 'desc').limit(25);
  if (before) query = query.startAfter(before.at, before.id);
  return (await query.get()).docs.map(doc => ({...doc.data(), id:doc.id}));
}, readBank() {
  if (!emulator && process.env.ENABLE_VERIFIED_ATTEMPTS !== 'true') fail('failed-precondition', 'Verified tests await approved content deployment');
  const file = path.join(__dirname, 'questions.private.json');
  if (!fs.existsSync(file)) fail('failed-precondition', 'Private bank is not provisioned');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}});
exports.gradeupApi = onCall({ enforceAppCheck: !emulator, consumeAppCheckToken: !emulator }, service);

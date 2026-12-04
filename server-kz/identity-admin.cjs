'use strict';
const { createHash } = require('node:crypto');
const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const uidPattern = /^[-a-zA-Z0-9_]{1,128}$/;

async function renameLogin({ pool, keycloakAdmin, issuer, actorUid, actorRole, actorSubject, authTime, payload, now = Date.now }) {
  if (!['owner', 'admin'].includes(actorRole)) fail('permission-denied', 'Only an owner or administrator may change logins');
  if (!uidPattern.test(actorUid) || typeof actorSubject !== 'string' || !actorSubject ||
      !Number.isInteger(authTime) || now() / 1000 - authTime > 300) {
    fail('permission-denied', 'Recent administrator authentication is required');
  }
  if (!keycloakAdmin) fail('failed-precondition', 'Keycloak operator is not configured');
  if (!payload || Object.keys(payload).some(key => !['command', 'operationId', 'targetUid', 'username', 'reason'].includes(key)) ||
      payload.command !== 'renameLogin' || typeof payload.operationId !== 'string' ||
      !/^[-a-zA-Z0-9_]{1,64}$/.test(payload.operationId) ||
      typeof payload.targetUid !== 'string' || !uidPattern.test(payload.targetUid) ||
      payload.targetUid === actorUid || typeof payload.reason !== 'string' ||
      payload.reason.trim().length < 10 || payload.reason.trim().length > 500 || /[\x00-\x1f\x7f]/.test(payload.reason) ||
      typeof payload.username !== 'string' || payload.username.trim().length > 64 ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$/.test(payload.username.trim())) {
    fail('invalid-argument', 'Invalid login-change request');
  }

  const username = payload.username.trim().toLowerCase();
  const reason = payload.reason.trim();
  const command = { command: 'renameLogin', targetUid: payload.targetUid, username, reason };
  const digest = fingerprint(command);
  const auditId = `${actorUid}_${payload.operationId}`;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(427136, 1)');
    const receiptPath = `adminAudit/${auditId}`;
    const receipt = await client.query('SELECT value FROM gradeup_documents WHERE path=$1', [receiptPath]);
    const actor = await client.query('SELECT uid,role FROM gradeup_identities WHERE issuer=$1 AND subject=$2 FOR SHARE', [issuer, actorSubject]);
    if (actor.rows.length !== 1 || actor.rows[0].uid !== actorUid || actor.rows[0].role !== actorRole) {
      fail('permission-denied', 'Administrator identity changed');
    }
    if (receipt.rows.length) {
      if (receipt.rows[0].value.fingerprint !== digest) fail('already-exists', 'Operation ID already used');
      await client.query('COMMIT');
      return receipt.rows[0].value.result;
    }

    const mapping = await client.query(
      'SELECT subject FROM gradeup_identities WHERE issuer=$1 AND uid=$2 AND role=$3 FOR SHARE',
      [issuer, payload.targetUid, 'student']
    );
    if (mapping.rows.length !== 1) fail('not-found', 'Student identity not found');
    const student = await client.query('SELECT value FROM gradeup_documents WHERE path=$1 FOR UPDATE', [`users/${payload.targetUid}`]);
    if (student.rows.length !== 1) fail('not-found', 'Student profile not found');

    const subject = mapping.rows[0].subject;
    const providerUser = await keycloakAdmin.getUser(issuer, subject);
    if (providerUser.id !== subject || typeof providerUser.username !== 'string') {
      fail('unavailable', 'Keycloak returned an inconsistent user record');
    }
    const storedUsername = student.rows[0].value.username;
    const previousUsername = typeof storedUsername === 'string' && storedUsername ? storedUsername : providerUser.username;
    if (providerUser.username.toLowerCase() !== username) {
      await keycloakAdmin.setUsername(issuer, subject, username);
    }

    const result = { uid: payload.targetUid, username };
    const userUpdate = await client.query(
      "UPDATE gradeup_documents SET value=jsonb_set(value,'{username}',to_jsonb($2::text),true) WHERE path=$1 RETURNING path",
      [`users/${payload.targetUid}`, username]
    );
    if (!userUpdate.rows.length) fail('not-found', 'Student profile not found');
    const at = now();
    const audit = {
      actor: actorUid,
      targets: [payload.targetUid],
      command: 'renameLogin',
      reason,
      change: { before: previousUsername, after: username },
      fingerprint: digest,
      at,
      result
    };
    await client.query('INSERT INTO gradeup_documents(path,value) VALUES ($1,$2)', [receiptPath, JSON.stringify(audit)]);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { renameLogin };

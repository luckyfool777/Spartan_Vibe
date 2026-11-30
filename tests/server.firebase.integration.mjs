import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.mjs';
import { createFirebaseAuth } from '../server/firebase-auth.mjs';

const emulatorHost = process.env.FIREBASE_TEST_EMULATOR;

test('Firebase Authentication verifies and resets credentials independently of SQLite', { skip: !emulatorHost }, async () => {
  const emulator = new URL(emulatorHost);
  assert.equal(emulator.protocol, 'http:');
  assert.equal(emulator.hostname, '127.0.0.1');
  const projectId = 'demo-spartan-vibe';
  const apiKey = 'fake-api-key';
  const dataDir = await mkdtemp(join(tmpdir(), 'spartan-firebase-test-'));
  const firebaseAuth = createFirebaseAuth({
    projectId, apiKey,
    fetcher: (url, init) => {
      if (url.pathname.endsWith(':sendOobCode')) assert.equal(new Headers(init.headers).get('X-Firebase-Locale'), 'en');
      return fetch(new URL('/identitytoolkit.googleapis.com' + url.pathname + url.search, emulator), init);
    },
  });
  const email = `auth-${randomUUID()}@sjsu.edu`;
  const initialPassword = 'CampusTest2026!';
  const newPassword = 'CampusChanged2026!';
  let app;
  let base;
  let cookie = '';

  async function start(dbDir) {
    app = await createApp({ dataDir: dbDir, appUrl: 'https://demo.example.test', firebaseAuth });
    await new Promise((resolve, reject) => {
      app.server.once('error', reject);
      app.server.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${app.server.address().port}`;
  }

  async function call(path, body, method = body ? 'POST' : 'GET') {
    const response = await fetch(base + '/api' + path, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) },
    });
    const session = response.headers.get('set-cookie');
    if (session) cookie = session.split(';')[0];
    return { status: response.status, data: await response.json(), session };
  }

  async function latestCode(requestType) {
    const response = await fetch(new URL(`/emulator/v1/projects/${projectId}/oobCodes`, emulator));
    assert.equal(response.status, 200);
    const { oobCodes } = await response.json();
    const code = oobCodes.filter(code => code.email === email && code.requestType === requestType).at(-1)?.oobCode;
    assert.ok(code, `Emulator issued a ${requestType} code`);
    return code;
  }

  async function redeem(operation, body) {
    const response = await fetch(new URL(`/identitytoolkit.googleapis.com/v1/accounts:${operation}?key=${apiKey}`, emulator), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.equal(response.status, 200);
  }

  try {
    await start(join(dataDir, 'first'));
    assert.equal((await call('/session')).data.firebaseAuth, true);
    assert.equal((await call('/browse')).status, 200);
    const registered = await call('/auth/register', { email, password: initialPassword, displayName: 'Campus Peer' });
    assert.equal(registered.status, 201);
    assert.equal(registered.data.user, null);
    assert.equal(registered.session, null);
    assert.ok(await latestCode('VERIFY_EMAIL'));

    const blocked = await call('/auth/login', { email, password: initialPassword });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.data.code, 'EMAIL_VERIFICATION_REQUIRED');
    assert.equal((await call('/auth/request-verification', { email, password: initialPassword })).status, 200);
    assert.equal((await call('/auth/request-verification', { email, password: initialPassword })).status, 429);
    await redeem('update', { oobCode: await latestCode('VERIFY_EMAIL') });

    const signedIn = await call('/auth/login', { email, password: initialPassword });
    assert.equal(signedIn.status, 200);
    assert.match(signedIn.session, /Max-Age=3600; Secure$/);
    assert.equal(signedIn.data.user.emailVerified, true);
    assert.equal(signedIn.data.user.displayName, 'Campus Peer');
    assert.ok(signedIn.data.user.canParticipate);
    assert.equal((await call('/profile', { displayName: 'Updated profile' }, 'PATCH')).status, 200);

    await app.close();
    app = undefined;
    await start(join(dataDir, 'second'));
    assert.equal((await call('/state')).status, 401);
    const recreated = await call('/auth/login', { email, password: initialPassword });
    assert.equal(recreated.status, 200);
    assert.equal(recreated.data.user.id, signedIn.data.user.id);
    assert.equal(recreated.data.user.displayName, 'Campus Peer');

    assert.equal((await call('/auth/logout', {})).status, 200);
    const reset = await call('/auth/forgot-password', { email });
    const unknown = await call('/auth/forgot-password', { email: 'unknown-' + email });
    assert.equal(reset.status, 200);
    assert.deepEqual(reset.data, unknown.data);
    await redeem('resetPassword', { oobCode: await latestCode('PASSWORD_RESET'), newPassword });
    assert.equal((await call('/auth/login', { email, password: initialPassword })).status, 401);
    assert.equal((await call('/auth/login', { email, password: newPassword })).status, 200);

    assert.equal((await call('/profile', { confirm: true, password: initialPassword }, 'DELETE')).status, 401);
    assert.equal((await call('/state')).status, 200);
    assert.equal((await call('/profile', { confirm: true, password: newPassword }, 'DELETE')).status, 200);
    assert.equal((await call('/auth/login', { email, password: newPassword })).status, 401);
  } finally {
    await app?.close();
    await rm(dataDir, { recursive: true, force: true });
  }
});

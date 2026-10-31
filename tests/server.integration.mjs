import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.mjs';
import { DEMO_PASSWORD } from '../server/seed.mjs';

test('persistent multi-user campus API', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'spartan-api-test-'));
  let timestamp = Date.parse('2026-10-31T18:00:00.000Z');
  let app;
  let baseUrl;
  async function start() {
    app = await createApp({ dataDir, now: () => timestamp });
    await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${app.server.address().port}`;
  }
  function createClient() {
    let cookie = '';
    return {
      get cookie() { return cookie; },
      async request(path, method = 'GET', body, headers = {}) {
        const response = await fetch(`${baseUrl}${path}`, {
          method,
          headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const nextCookie = response.headers.get('set-cookie');
        if (nextCookie) cookie = nextCookie.split(';')[0];
        return { status: response.status, data: await response.json(), headers: response.headers };
      },
      login(username, password = DEMO_PASSWORD) {
        return this.request('/api/auth/login', 'POST', { username, password });
      },
    };
  }
  await start();
  const alice = createClient();
  const bob = createClient();
  const anonymous = createClient();
  let poll;
  let secondPoll;
  let commentId;
  let aliceSession;

  try {
    await t.test('health and unauthenticated state', async () => {
      assert.deepEqual((await anonymous.request('/api/health')).data, { ok: true, storage: 'sqlite' });
      assert.equal((await anonymous.request('/api/session')).data.user, null);
      assert.equal((await anonymous.request('/api/state')).status, 401);
      assert.equal((await anonymous.request('/api/posts', 'POST', {})).status, 401);
    });

    await t.test('password verification, secure cookie attributes, and separate sessions', async () => {
      assert.equal((await alice.login('skye', 'wrong-password')).status, 401);
      const a = await alice.login('skye');
      const b = await bob.login('hoang');
      assert.equal(a.status, 200);
      assert.equal(b.data.user.username, 'hoang');
      assert.match(a.headers.get('set-cookie'), /HttpOnly/);
      assert.match(a.headers.get('set-cookie'), /SameSite=Lax/);
      assert.notEqual(alice.cookie, bob.cookie);
      aliceSession = alice.cookie;
      assert.equal(a.data.user.password_hash, undefined);
      assert.equal((await alice.request('/api/session')).data.user.username, 'skye');
      assert.equal((await bob.request('/api/session')).data.user.username, 'hoang');
    });

    await t.test('create poll, trust server author/counts, and validate choices', async () => {
      const payload = {
        title: 'Which spot should our study group try?', content: 'Between classes on Tuesday.', type: 'poll',
        phalanxId: 'sjsu_academics', pollOptions: ['MLK Library', 'Student Union'], pollDurationDays: 1,
        author: { username: 'hoang' }, upvotes: 999, poll: { totalVotes: 999 },
      };
      const result = await alice.request('/api/posts', 'POST', payload);
      assert.equal(result.status, 201);
      poll = result.data.post;
      assert.equal(poll.author.username, 'skye');
      assert.equal(poll.upvotes, 0);
      assert.equal(poll.poll.totalVotes, 0);
      assert.equal(poll.poll.expiresAt, new Date(timestamp + 86400000).toISOString());
      assert.ok(Number.isFinite(Date.parse(poll.createdAt)));
      assert.equal((await bob.request('/api/posts/' + poll.id)).data.post.id, poll.id);
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, pollOptions: ['Library', ' library '] })).status, 400);
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, pollOptions: ['Only one'] })).status, 400);
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, pollDurationDays: 999 })).status, 400);
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, phalanxId: 'fake' })).status, 400);
      const result2 = await alice.request('/api/posts', 'POST', { ...payload, title: 'Another poll' });
      secondPoll = result2.data.post;
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, type: 'image', mediaUrl: 'javascript:alert(1)' })).status, 400);
    });

    await t.test('poll retries are idempotent and choices belong to the correct post', async () => {
      const optionId = poll.poll.options[0].id;
      const responses = await Promise.all(Array.from({ length: 6 }, () => alice.request(`/api/posts/${poll.id}/poll-vote`, 'PUT', { optionId })));
      for (const response of responses) assert.equal(response.status, 200);
      const result = (await alice.request(`/api/posts/${poll.id}`)).data.post;
      assert.equal(result.poll.totalVotes, 1);
      assert.equal(result.poll.options[0].votes, 1);
      assert.equal(result.participantCount, 1);
      assert.equal(result.weeklyParticipantCount, 1);
      assert.equal((await bob.request(`/api/posts/${poll.id}`)).data.post.poll.userVotedOptionId, undefined);
      assert.equal((await bob.request(`/api/posts/${poll.id}/poll-vote`, 'PUT', { optionId: secondPoll.poll.options[0].id })).status, 400);
      assert.equal((await bob.request(`/api/posts/${poll.id}/poll-vote`, 'PUT', { optionId: 'nonexistent' })).status, 400);
    });

    await t.test('another account votes and changing a vote keeps one vote per account', async () => {
      await bob.request(`/api/posts/${poll.id}/poll-vote`, 'PUT', { optionId: poll.poll.options[1].id });
      const changed = await alice.request(`/api/posts/${poll.id}/poll-vote`, 'PUT', { optionId: poll.poll.options[1].id });
      assert.equal(changed.data.post.poll.totalVotes, 2);
      assert.deepEqual(changed.data.post.poll.options.map(option => option.votes), [0, 2]);
      assert.equal(changed.data.post.participantCount, 2);
      assert.equal((await bob.request(`/api/posts/${poll.id}`)).data.post.poll.userVotedOptionId, poll.poll.options[1].id);
    });

    await t.test('post reactions are distinct from poll votes and participants', async () => {
      await alice.request(`/api/posts/${secondPoll.id}/vote`, 'PUT', { direction: 1 });
      await alice.request(`/api/posts/${secondPoll.id}/vote`, 'PUT', { direction: 1 });
      const result = (await alice.request(`/api/posts/${secondPoll.id}`)).data.post;
      assert.equal(result.upvotes, 1);
      assert.equal(result.poll.totalVotes, 0);
      assert.equal(result.participantCount, 0);
      assert.equal((await bob.request(`/api/posts/${secondPoll.id}`)).data.post.userVote, 0);
    });

    await t.test('comments, replies, comment reactions, and participation are server backed', async () => {
      const commented = await alice.request(`/api/posts/${poll.id}/comments`, 'POST', { content: 'Let’s meet near the entrance.', parentId: null });
      assert.equal(commented.status, 201);
      commentId = commented.data.post.comments[0].id;
      const reply = await bob.request(`/api/posts/${poll.id}/comments`, 'POST', { content: 'Works for me.', parentId: commentId });
      assert.equal(reply.data.post.commentCount, 2);
      assert.equal(reply.data.post.comments[0].replies[0].author.username, 'hoang');
      assert.equal(reply.data.post.participantCount, 2); // poll + comment still count once
      const reacted = await bob.request(`/api/posts/${poll.id}/comments/${commentId}/vote`, 'PUT', { direction: 1 });
      assert.equal(reacted.data.post.comments[0].upvotes, 1);
      assert.equal((await alice.request(`/api/posts/${poll.id}`)).data.post.comments[0].userVote, 0);
      assert.equal((await bob.request(`/api/posts/${secondPoll.id}/comments`, 'POST', { content: 'Wrong thread', parentId: commentId })).status, 400);
    });

    await t.test('saved posts, interests, and profile changes stay per account', async () => {
      await alice.request(`/api/posts/${poll.id}/saved`, 'PUT', { saved: true });
      await alice.request(`/api/posts/${poll.id}/saved`, 'PUT', { saved: true });
      await alice.request('/api/interests', 'PUT', { categoryIds: ['sjsu_parking', 'sjsu_academics'] });
      const profile = await alice.request('/api/profile', 'PATCH', { displayName: 'Skye Updated', bio: 'Studying software engineering', avatar: 'S' });
      assert.deepEqual(profile.data.user.savedPostIds, [poll.id]);
      assert.deepEqual(profile.data.user.joinedPhalanxes, ['sjsu_academics', 'sjsu_parking']);
      const other = (await bob.request('/api/session')).data.user;
      assert.deepEqual(other.savedPostIds, []);
      assert.deepEqual(other.joinedPhalanxes, []);
      const state = (await alice.request('/api/state')).data;
      assert.equal(state.user.displayName, 'Skye Updated');
      assert.equal(state.phalanxes.find(category => category.id === 'sjsu_parking').memberCount, 1);
      assert.equal((await alice.request('/api/interests', 'PUT', { categoryIds: ['nonexistent'] })).status, 400);
    });

    await t.test('authorization and CSRF are checked on the server', async () => {
      assert.equal((await bob.request(`/api/posts/${poll.id}`, 'DELETE')).status, 403);
      assert.equal((await anonymous.request(`/api/posts/${poll.id}/poll-vote`, 'PUT', { optionId: poll.poll.options[0].id })).status, 401);
      assert.equal((await alice.request(`/api/posts/${poll.id}/saved`, 'PUT', { saved: false }, { Origin: 'https://attacker.example' })).status, 403);
      assert.equal((await alice.request(`/api/posts/${poll.id}/saved`, 'PUT', { saved: false }, { Origin: 'http://localhost:3000' })).status, 200);
      const report = await bob.request(`/api/posts/${poll.id}/reports`, 'POST', { reason: 'Spam', details: 'Test report' });
      assert.equal(report.status, 201);
      await bob.request(`/api/posts/${poll.id}/reports`, 'POST', { reason: 'Other', details: 'Updated test report' });
      assert.equal(app.db.prepare('SELECT COUNT(*) AS count FROM reports WHERE post_id = ?').get(poll.id).count, 1);
    });

    await t.test('registration hashes passwords, enforces uniqueness, and never claims verified school identity', async () => {
      const student = createClient();
      const payload = { username: 'new_student', displayName: 'New Student', email: 'student@example.com', password: 'a-real-password' };
      const result = await student.request('/api/auth/register', 'POST', payload);
      assert.equal(result.status, 201);
      assert.equal(result.data.user.emailVerified, false);
      assert.ok(!JSON.stringify(result.data).includes('password'));
      const row = app.db.prepare('SELECT password_hash FROM users WHERE username = ?').get('new_student');
      assert.notEqual(row.password_hash, payload.password);
      assert.match(row.password_hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
      assert.equal((await anonymous.request('/api/auth/register', 'POST', payload)).status, 409);
      assert.equal((await anonymous.request('/api/auth/register', 'POST', { ...payload, username: 'bad!', email: 'new@example.com' })).status, 400);
      assert.equal((await anonymous.request('/api/auth/register', 'POST', { ...payload, username: 'another', email: 'new@example.com', password: 'short' })).status, 400);
      assert.equal((await student.request('/api/auth/logout', 'POST', {})).status, 200);
      assert.equal((await student.request('/api/state')).status, 401);
      assert.equal((await student.login('new_student', payload.password)).status, 200);
      assert.equal((await student.request('/api/auth/forgot-password', 'POST', { email: payload.email })).status, 503);
    });

    await t.test('database and sessions survive restarting the service', async () => {
      await app.close();
      await start();
      const user = (await alice.request('/api/session')).data.user;
      assert.equal(user.username, 'skye');
      assert.equal(user.displayName, 'Skye Updated');
      assert.equal(alice.cookie, aliceSession);
      assert.equal((await alice.request(`/api/posts/${poll.id}`)).data.post.poll.totalVotes, 2);
      assert.equal((await bob.request(`/api/posts/${poll.id}`)).data.post.comments[0].replies.length, 1);
    });

    await t.test('expired polls reject votes even when called directly', async () => {
      timestamp += 2 * 86400000;
      const result = await bob.request(`/api/posts/${poll.id}/poll-vote`, 'PUT', { optionId: poll.poll.options[0].id });
      assert.equal(result.status, 409);
      assert.equal(result.data.code, 'POLL_CLOSED');
      assert.equal((await alice.request(`/api/posts/${poll.id}`)).data.post.poll.isClosed, true);
      assert.equal((await alice.request(`/api/posts/${poll.id}`)).data.post.poll.totalVotes, 2);
    });

    await t.test('weekly participants count recent activity on old posts and session expiry is enforced', async () => {
      timestamp += 6 * 86400000;
      assert.equal((await alice.request('/api/state')).status, 401);
      await alice.login('skye');
      const before = (await alice.request(`/api/posts/${poll.id}`)).data.post;
      assert.equal(before.participantCount, 2);
      assert.equal(before.weeklyParticipantCount, 0);
      const commented = (await alice.request(`/api/posts/${poll.id}/comments`, 'POST', { content: 'Checking back a week later.' })).data.post;
      assert.equal(commented.participantCount, 2);
      assert.equal(commented.weeklyParticipantCount, 1);
      assert.ok(Date.parse(commented.createdAt) < timestamp - 7 * 86400000);
    });

    await t.test('delete enforces author ownership and removes dependent rows', async () => {
      assert.equal((await alice.request(`/api/posts/${secondPoll.id}`, 'DELETE')).status, 200);
      assert.equal((await alice.request(`/api/posts/${secondPoll.id}`)).status, 404);
      assert.equal(app.db.prepare('SELECT COUNT(*) AS count FROM post_votes WHERE post_id = ?').get(secondPoll.id).count, 0);
    });

    await t.test('repeated invalid sign-ins are throttled', async () => {
      for (let index = 0; index < 10; index++) assert.equal((await anonymous.login('missing_user', 'invalid-password')).status, 401);
      assert.equal((await anonymous.login('missing_user', 'invalid-password')).status, 429);
    });
  } finally {
    await app.close();
    await rm(dataDir, { recursive: true, force: true });
  }
});

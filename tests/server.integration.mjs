import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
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
    app = await createApp({ dataDir, now: () => timestamp, moderatorIds: ['demo-meron'], emailVerification: true });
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
          body: Buffer.isBuffer(body) ? body : body === undefined ? undefined : JSON.stringify(body),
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
  let attachedImage;

  try {
    await t.test('health and unauthenticated state', async () => {
      assert.deepEqual((await anonymous.request('/api/health')).data, { ok: true, storage: 'sqlite' });
      assert.equal((await anonymous.request('/api/session')).data.user, null);
      assert.equal((await anonymous.request('/api/state')).status, 401);
      const browse = await anonymous.request('/api/browse');
      assert.equal(browse.status, 200);
      assert.ok(browse.data.posts.length > 0);
      assert.deepEqual(Object.keys(browse.data).sort(), ['phalanxes', 'posts', 'ratingSubjects']);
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
        pollQuestion: 'Where should we meet next Tuesday?',
        phalanxId: 'sjsu_academics', pollOptions: ['MLK Library', 'Student Union'], pollDurationDays: 1,
        author: { username: 'hoang' }, upvotes: 999, poll: { totalVotes: 999 },
      };
      const result = await alice.request('/api/posts', 'POST', payload);
      assert.equal(result.status, 201);
      poll = result.data.post;
      assert.equal(poll.title, payload.title);
      assert.equal(poll.poll.question, payload.pollQuestion);
      assert.equal(poll.author.username, 'skye');
      assert.equal(poll.upvotes, 0);
      assert.equal(poll.poll.totalVotes, 0);
      assert.equal(poll.poll.expiresAt, new Date(timestamp + 86400000).toISOString());
      assert.ok(Number.isFinite(Date.parse(poll.createdAt)));
      assert.equal((await bob.request('/api/posts/' + poll.id)).data.post.id, poll.id);
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, pollOptions: ['Library', ' library '] })).status, 400);
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, pollOptions: ['Only one'] })).status, 400);
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, pollQuestion: ' ' })).status, 400);
      assert.equal((await alice.request('/api/posts', 'POST', { ...payload, type: 'text', content: ' ' })).status, 400);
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
      const payload = { username: 'new_student', displayName: 'New Student', email: 'student@sjsu.edu', password: 'a-real-password' };
      const result = await student.request('/api/auth/register', 'POST', payload);
      assert.equal(result.status, 201);
      assert.equal(result.data.user.emailVerified, false);
      assert.equal(result.data.user.canParticipate, false);
      assert.equal((await student.request('/api/state')).status, 403);
      assert.ok(!JSON.stringify(result.data).includes('password'));
      const row = app.db.prepare('SELECT password_hash FROM users WHERE username = ?').get('new_student');
      assert.notEqual(row.password_hash, payload.password);
      assert.match(row.password_hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
      assert.equal((await anonymous.request('/api/auth/register', 'POST', payload)).status, 409);
      assert.equal((await anonymous.request('/api/auth/register', 'POST', { ...payload, username: 'bad!', email: 'new@example.com' })).status, 400);
      assert.equal((await anonymous.request('/api/auth/register', 'POST', { ...payload, username: 'another', email: 'new@sjsu.edu', password: 'short' })).status, 400);
      assert.equal((await anonymous.request('/api/auth/register', 'POST', { ...payload, username: 'another', email: 'new@example.com' })).status, 400);
      assert.equal((await anonymous.request('/api/auth/register', 'POST', { ...payload, username: 'another', email: 'new@sjsu.edu', displayName: 'A' })).status, 400);

      const outbox = join(dataDir, 'outbox');
      async function readToken(purpose) {
        const messages = await Promise.all((await readdir(outbox)).map(async name => JSON.parse(await readFile(join(outbox, name), 'utf8'))));
        return new URL(messages.find(message => message.purpose === purpose).link).searchParams.get('token');
      }
      const verifyRequest = await student.request('/api/auth/request-verification', 'POST', {});
      assert.equal(verifyRequest.status, 200);
      const verifyToken = await readToken('verify');
      assert.ok(verifyToken);
      assert.ok(!JSON.stringify(verifyRequest.data).includes(verifyToken));
      assert.equal((await student.request('/api/auth/verify-email', 'POST', { token: verifyToken })).status, 400);
      assert.equal((await student.request('/api/auth/verify-email', 'POST', { token: verifyToken, acceptedRules: true })).status, 200);
      assert.equal((await student.request('/api/auth/verify-email', 'POST', { token: verifyToken, acceptedRules: true })).status, 400);
      assert.equal((await student.request('/api/state')).data.user.emailVerified, true);
      assert.equal((await student.request('/api/auth/logout', 'POST', {})).status, 200);
      assert.equal((await student.request('/api/state')).status, 401);
      assert.equal((await student.login(payload.email, payload.password)).status, 200);
      const unknown = await anonymous.request('/api/auth/forgot-password', 'POST', { email: 'nobody@sjsu.edu' });
      const known = await student.request('/api/auth/forgot-password', 'POST', { email: payload.email });
      assert.deepEqual(known.data, unknown.data);
      assert.equal(known.status, 200);
      const resetToken = await readToken('reset');
      const nextPassword = 'my-replacement-password';
      const resets = await Promise.all(Array.from({ length: 2 }, () => anonymous.request('/api/auth/reset-password', 'POST', { token: resetToken, password: nextPassword })));
      assert.deepEqual(resets.map(response => response.status).sort(), [200, 400]);
      assert.equal((await student.request('/api/state')).status, 401);
      assert.equal((await student.login(payload.email, payload.password)).status, 401);
      assert.equal((await student.login(payload.email, nextPassword)).status, 200);
      const created = await student.request('/api/posts', 'POST', { title: 'Keep this topic', content: 'Campus lunch', phalanxId: 'sjsu_campus', type: 'text' });
      assert.equal(created.status, 201);
      const topic = created.data.post.id;
      const publicProfile = await alice.request('/api/profiles/new_student');
      assert.deepEqual(Object.keys(publicProfile.data.profile).sort(), ['avatar', 'displayName', 'joinedAt', 'topics']);
      assert.equal(publicProfile.data.profile.topics[0].id, topic);
      assert.equal((await student.request('/api/profile', 'DELETE', { confirm: false })).status, 400);
      assert.equal((await student.request('/api/profile', 'DELETE', { confirm: true })).status, 200);
      assert.equal((await student.request('/api/state')).status, 401);
      assert.equal((await student.login(payload.email, nextPassword)).status, 401);
      assert.equal((await alice.request('/api/profiles/new_student')).status, 404);
      assert.equal((await alice.request('/api/posts/' + topic)).data.post.author.displayName, 'Deleted user');
    });

    await t.test('edits preserve the original ballot, author, and publication time', async () => {
      const path = '/api/posts/' + poll.id;
      const before = (await alice.request(path)).data.post;
      assert.equal(before.poll.totalVotes, 2);
      assert.equal((await bob.request(path, 'PATCH', { content: 'Foreign edit' })).status, 403);
      for (const body of [{ title: 'Changed question' }, { pollOptions: ['Wrong', 'New'] }, { pollDurationDays: 7 }, { author: 'hoang' }]) {
        assert.equal((await alice.request(path, 'PATCH', body)).status, 400);
      }
      const edited = (await alice.request(path, 'PATCH', { content: 'Updated logistics' })).data.post;
      assert.equal(edited.content, 'Updated logistics');
      assert.equal(edited.createdAt, before.createdAt);
      assert.equal(edited.author.username, before.author.username);
      assert.deepEqual(edited.poll, before.poll);
      assert.equal(edited.updatedAt, new Date(timestamp).toISOString());
      assert.equal((await bob.request(path)).data.post.content, 'Updated logistics');
    });

    await t.test('uploads are private until attached, and can be reused by their owner', async () => {
      const png = await readFile(new URL('../public/assets/aistudio/image_b3b44c78.png', import.meta.url));
      const headers = { 'Content-Type': 'image/png' };
      assert.equal((await anonymous.request('/api/uploads', 'POST', png, headers)).status, 401);
      assert.equal((await alice.request('/api/uploads', 'POST', png, { 'Content-Type': 'image/svg+xml' })).status, 415);
      assert.equal((await alice.request('/api/uploads', 'POST', Buffer.from('not a png'), headers)).status, 415);
      assert.equal((await alice.request('/api/uploads', 'POST', Buffer.alloc(5 * 1024 * 1024 + 1), headers)).status, 413);

      const upload = await alice.request('/api/uploads', 'POST', png, headers);
      assert.equal(upload.status, 201);
      attachedImage = upload.data.url;
      assert.match(attachedImage, /^\/api\/media\/[a-f0-9-]+$/);
      assert.equal((await anonymous.request(attachedImage)).status, 404);
      assert.equal((await bob.request(attachedImage)).status, 404);
      const input = { type: 'text', title: 'Campus photo', content: 'Study space', phalanxId: 'sjsu_campus', mediaUrl: attachedImage };
      assert.equal((await bob.request('/api/posts', 'POST', input)).status, 403);
      assert.equal((await bob.request('/api/profile', 'PATCH', { avatar: attachedImage })).status, 403);
      const created = await alice.request('/api/posts', 'POST', input);
      assert.equal(created.status, 201);
      const publicImage = await fetch(baseUrl + attachedImage);
      assert.equal(publicImage.status, 200);
      assert.equal(publicImage.headers.get('content-type'), 'image/png');
      assert.equal(publicImage.headers.get('x-content-type-options'), 'nosniff');
      assert.deepEqual(Buffer.from(await publicImage.arrayBuffer()), png);

      const path = '/api/posts/' + created.data.post.id;
      const moved = await alice.request(path, 'PATCH', { title: 'Library photo', phalanxId: 'sjsu_academics', content: 'Updated study space', mediaUrl: null });
      assert.equal(moved.data.post.title, 'Library photo');
      assert.equal(moved.data.post.phalanxId, 'sjsu_academics');
      assert.equal(moved.data.post.mediaUrl, undefined);
      assert.equal((await anonymous.request(attachedImage)).status, 404);
      assert.equal((await alice.request('/api/profile', 'PATCH', { avatar: attachedImage })).status, 200);
      assert.equal((await bob.request('/api/profiles/skye')).data.profile.avatar, attachedImage);
      assert.equal((await fetch(baseUrl + attachedImage, { method: 'HEAD' })).status, 200);
    });

    await t.test('database and sessions survive restarting the service', async () => {
      await app.close();
      await start();
      const user = (await alice.request('/api/session')).data.user;
      assert.equal(user.username, 'skye');
      assert.equal(user.displayName, 'Skye Updated');
      assert.equal(user.avatar, attachedImage);
      assert.equal((await fetch(baseUrl + attachedImage, { method: 'HEAD' })).headers.get('content-type'), 'image/png');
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

    await t.test('only authors edit or delete comments, and replies have one level', async () => {
      assert.equal((await bob.login('hoang')).status, 200);
      const root = `/api/posts/${secondPoll.id}/comments`;
      const added = await alice.request(root, 'POST', { content: 'Top comment' });
      const parent = added.data.post.comments[0].id;
      const replied = await bob.request(root, 'POST', { content: 'Reply', parentId: parent });
      const reply = replied.data.post.comments[0].replies[0].id;
      assert.equal((await bob.request(root, 'POST', { content: 'Nested reply', parentId: reply })).status, 400);
      const parentUrl = `${root}/${parent}`;
      const replyUrl = `${root}/${reply}`;
      assert.equal((await bob.request(parentUrl, 'PATCH', { content: 'Not my comment' })).status, 403);
      assert.equal((await bob.request(parentUrl, 'DELETE')).status, 403);
      assert.equal((await alice.request(parentUrl, 'PATCH', { content: ' ' })).status, 400);
      assert.equal((await alice.request(parentUrl, 'PATCH', { content: '  Updated top comment  ' })).data.post.comments[0].content, 'Updated top comment');
      assert.equal((await bob.request(replyUrl, 'PATCH', { content: 'Updated reply' })).data.post.comments[0].replies[0].content, 'Updated reply');
      const removedReply = await bob.request(replyUrl, 'DELETE');
      assert.equal(removedReply.data.post.commentCount, 1);
      assert.equal(removedReply.data.post.participantCount, 1);
      assert.equal(removedReply.data.post.comments[0].id, parent);
      assert.equal((await bob.request(root, 'POST', { content: 'Another reply', parentId: parent })).status, 201);
      const removedThread = await alice.request(parentUrl, 'DELETE');
      assert.equal(removedThread.data.post.commentCount, 0);
      assert.equal(removedThread.data.post.participantCount, 0);
    });

    await t.test('battle requires two distinct choices and replaces the current vote', async () => {
      const input = { title: 'Battle of study snacks', pollQuestion: 'What should we bring?', content: '', phalanxId: 'sjsu_campus', type: 'battle' };
      for (const pollOptions of [['Tea'], ['Tea', ' tea '], ['Tea', 'Coffee', 'Water']]) {
        assert.equal((await alice.request('/api/posts', 'POST', { ...input, pollOptions })).status, 400);
      }
      const created = await alice.request('/api/posts', 'POST', { ...input, pollOptions: ['Tea', 'Coffee'] });
      assert.equal(created.status, 201);
      const battle = created.data.post;
      assert.equal(battle.type, 'battle');
      assert.equal(battle.poll.options.length, 2);
      const endpoint = `/api/posts/${battle.id}/poll-vote`;
      assert.equal((await anonymous.request(endpoint, 'PUT', { optionId: battle.poll.options[0].id })).status, 401);
      const firstVote = await bob.request(endpoint, 'PUT', { optionId: battle.poll.options[0].id });
      assert.equal(firstVote.data.post.poll.totalVotes, 1);
      const replacement = await bob.request(endpoint, 'PUT', { optionId: battle.poll.options[1].id });
      assert.deepEqual(replacement.data.post.poll.options.map(option => option.votes), [0, 1]);
      assert.equal(replacement.data.post.type, 'battle');
    });

    await t.test('ratings share a subject across topics, preserve one score per account, and rank ties by count', async () => {
      const input = { type: 'rating', title: 'North Garage on weekdays', phalanxId: 'sjsu_parking', ratingSubjectId: 'north-garage' };
      assert.equal((await alice.request('/api/posts', 'POST', { ...input, ratingSubjectId: 'dining-commons' })).status, 400);
      assert.equal((await alice.request('/api/posts', 'POST', { ...input, ratingSubjectId: 'missing' })).status, 400);
      const first = (await alice.request('/api/posts', 'POST', input)).data.post;
      const second = (await bob.request('/api/posts', 'POST', { ...input, title: 'North Garage at night' })).data.post;
      const other = (await alice.request('/api/posts', 'POST', { ...input, ratingSubjectId: 'south-garage', title: 'South Garage' })).data.post;
      assert.equal(first.type, 'rating');
      assert.equal(first.rating.average, null);
      assert.equal(first.rating.ratingCount, 0);
      const rate = (client, post, score) => client.request(`/api/posts/${post.id}/rating`, 'PUT', { score });
      assert.equal((await rate(anonymous, first, 5)).status, 401);
      assert.equal((await rate(alice, first, 1.5)).status, 400);
      assert.equal((await rate(alice, first, 6)).status, 400);
      assert.equal((await rate(alice, poll, 4)).status, 400);
      await alice.request(`/api/posts/${first.id}/comments`, 'POST', { content: 'Testing this garage.' });
      const saved = await rate(alice, first, 3);
      assert.equal(saved.data.post.participantCount, 1, 'Rating and comment from the same account are deduplicated');
      assert.equal(saved.data.post.weeklyParticipantCount, 1);
      assert.equal(saved.data.post.rating.userScore, 3);
      const secondRead = (await bob.request(`/api/posts/${second.id}`)).data.post;
      assert.equal(secondRead.rating.average, 3);
      assert.equal(secondRead.rating.userScore, null);
      assert.equal(secondRead.participantCount, 0, 'Rating participation belongs to the topic used to rate');
      await rate(bob, second, 4);
      await rate(alice, other, 4);
      const change = await rate(alice, second, 4);
      assert.equal(change.data.post.rating.average, 4);
      assert.equal(change.data.post.rating.ratingCount, 2);
      const parkingSubjects = change.data.ratingSubjects.filter(subject => subject.categoryId === 'sjsu_parking' && subject.ratingCount);
      assert.deepEqual(parkingSubjects.map(subject => subject.id), ['north-garage', 'south-garage']);
      const replay = await rate(alice, second, 4);
      assert.equal(replay.data.post.rating.ratingCount, 2);
      const linked = (await alice.request(`/api/posts/${first.id}`)).data.post.rating;
      assert.equal(linked.userScore, 4);
      assert.equal(linked.average, 4);
      assert.equal((await alice.request(`/api/posts/${first.id}`, 'DELETE')).status, 200);
      assert.equal((await alice.request(`/api/posts/${second.id}`)).data.post.rating.ratingCount, 2, 'Deleting a discussion does not delete subject ratings');
    });

    await t.test('only moderators can review reports, and hidden content leaves public views', async () => {
      const moderator = createClient();
      const signingIn = await moderator.login('meron');
      assert.equal(signingIn.data.user.canModerate, true);
      const queue = '/api/moderation/reports';
      assert.equal((await anonymous.request(queue)).status, 401);
      assert.equal((await bob.request(queue)).status, 403);
      const topic = (await alice.request('/api/posts', 'POST', { type: 'text', title: 'Reported topic', content: 'Topic details', phalanxId: 'sjsu_campus' })).data.post;
      const path = `/api/posts/${topic.id}`;
      const comment = (await bob.request(path + '/comments', 'POST', { content: 'Comment to review' })).data.post.comments[0];
      const reply = (await alice.request(path + '/comments', 'POST', { content: 'Reply', parentId: comment.id })).data.post.comments[0].replies[0];
      const report = { commentId: comment.id, reason: 'Spam', details: 'Review this comment' };
      assert.equal((await anonymous.request(path + '/reports', 'POST', report)).status, 401);
      assert.equal((await bob.request(path + '/reports', 'POST', { ...report, commentId: 'other' })).status, 404);
      assert.equal((await alice.request(path + '/reports', 'POST', report)).status, 201);
      assert.equal((await alice.request(path + '/reports', 'POST', { ...report, details: 'Duplicate' })).data.duplicate, true);
      assert.equal((await alice.request(path + '/reports', 'POST', { reason: 'Other' })).status, 201);
      const open = (await moderator.request(queue)).data.reports.filter(report => report.postId === topic.id);
      assert.equal(open.length, 2);
      const commentReport = open.find(report => report.commentId === comment.id);
      const topicReport = open.find(report => report.commentId === null);
      assert.equal(commentReport.details, 'Review this comment');
      assert.equal((await bob.request(queue + '/' + commentReport.id, 'PATCH', { decision: 'hide' })).status, 403);
      assert.equal((await moderator.request(queue + '/' + commentReport.id, 'PATCH', { decision: 'hide', note: 'Private review' })).status, 200);
      assert.equal((await moderator.request(queue + '/' + commentReport.id, 'PATCH', { decision: 'hide' })).status, 409);
      const afterComment = (await anonymous.request('/api/browse')).data.posts.find(post => post.id === topic.id);
      assert.equal(afterComment.commentCount, 0);
      assert.equal(afterComment.comments.length, 0);
      assert.equal(afterComment.participantCount, 0);
      assert.equal((await alice.request(path + '/comments/' + reply.id + '/vote', 'PUT', { direction: 1 })).status, 404);
      const resolved = await moderator.request(queue + '?status=resolved');
      assert.equal(resolved.data.reports.find(report => report.id === commentReport.id).note, 'Private review');
      assert.ok(!JSON.stringify(await anonymous.request('/api/browse')).includes('Private review'));
      assert.equal((await moderator.request(queue + '/' + topicReport.id, 'PATCH', { decision: 'dismiss' })).status, 200);
      assert.equal((await alice.request(path + '/reports', 'POST', { reason: 'Other', details: 'New report after dismissal' })).status, 201);
      const nextReport = (await moderator.request(queue)).data.reports.find(report => report.postId === topic.id);
      assert.equal((await moderator.request(queue + '/' + nextReport.id, 'PATCH', { decision: 'hide' })).status, 200);
      assert.equal((await alice.request(path)).status, 404);
      assert.equal((await bob.request(path + '/comments', 'POST', { content: 'Hidden' })).status, 404);
      assert.ok(!(await anonymous.request('/api/browse')).data.posts.some(post => post.id === topic.id));
      assert.ok(!(await bob.request('/api/profiles/skye')).data.profile.topics.some(post => post.id === topic.id));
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

import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openDatabase, transaction } from './database.mjs';
import { seedDatabase } from './seed.mjs';
import { checkPassword, hashPassword, issueSession, revokeSession, sessionUserId } from './auth.mjs';
import { AccountError, createAccountService } from './account-tokens.mjs';
import { createLocalMailService } from './mail.mjs';
import { FirebaseAuthError, firebaseAuthFromEnv } from './firebase-auth.mjs';
import { createRatings } from './ratings.mjs';
import { createModeration, visibleComment } from './moderation.mjs';
import { createMediaService, MediaError } from './media.mjs';
import { seedShowcase } from './showcase-seed.mjs';

const DAY = 86400000;
const MAX_BODY_BYTES = 65536;
const FIREBASE_SESSION_LIFETIME = 3600000;

class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function requireValue(condition, message, status = 400, code) {
  if (!condition) throw new ApiError(status, message, code);
}

function text(value, label, maximum, required = true) {
  requireValue(typeof value === 'string' || (!required && value === undefined), `${label} must be text.`);
  const clean = (value ?? '').trim();
  requireValue(!required || clean.length > 0, `${label} is required.`);
  requireValue(clean.length <= maximum, `${label} must be ${maximum} characters or fewer.`);
  return clean;
}

function campusEmail(value) {
  const email = text(value, 'Email', 254).toLowerCase();
  requireValue(/^[^\s@]+@sjsu\.edu$/.test(email), 'Enter an @sjsu.edu email address.');
  return email;
}

function requirePassword(password) {
  requireValue(typeof password === 'string' && password.length > 0 && password.length <= 128, 'Enter your password.');
}

function webUrl(value, label) {
  const clean = text(value, label, 2048);
  let parsed;
  try { parsed = new URL(clean); } catch { throw new ApiError(400, `${label} must be an HTTP or HTTPS URL.`); }
  requireValue(['http:', 'https:'].includes(parsed.protocol), `${label} must be an HTTP or HTTPS URL.`);
  return clean;
}

async function readJson(request) {
  requireValue(request.headers['content-type']?.split(';')[0].trim() === 'application/json', 'Send JSON with Content-Type: application/json.', 415);
  requireValue(Number(request.headers['content-length'] || 0) <= MAX_BODY_BYTES, 'Request is too large.', 413);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    requireValue(bytes <= MAX_BODY_BYTES, 'Request is too large.', 413);
    chunks.push(chunk);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ApiError(400, 'Request must contain valid JSON.'); }
  requireValue(data && typeof data === 'object' && !Array.isArray(data), 'Request must be a JSON object.');
  return data;
}

function checkOrigin(request, publicOrigin) {
  const origin = request.headers.origin;
  requireValue(request.headers['sec-fetch-site'] !== 'cross-site', 'Cross-site requests are not allowed.', 403);
  if (!origin) return; // CLI/test clients do not attach an Origin header.
  const allowed = publicOrigin ? [publicOrigin] : [`http://${request.headers.host}`, 'http://localhost:3000', 'http://127.0.0.1:3000'];
  requireValue(allowed.includes(origin), 'This origin is not allowed.', 403);
}

function send(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

export async function createApp({
  dataDir = process.env.DATA_DIR || fileURLToPath(new URL('./.data/', import.meta.url)),
  now = Date.now,
  appUrl = process.env.PUBLIC_APP_URL || 'http://localhost:3000/',
  mailService = createLocalMailService(dataDir),
  moderatorIds = process.env.LOCAL_MODERATOR === 'meron' ? ['demo-meron'] : [],
  showcase = false,
  courseDemo = false,
  emailVerification = process.env.ACCOUNT_MODE === 'email',
  firebaseAuth = showcase ? null : firebaseAuthFromEnv(),
  serveStatic,
} = {}) {
  const db = openDatabase(dataDir, { inMemory: showcase });
  await seedDatabase(db, now(), { showcase: showcase || courseDemo });
  const ratings = createRatings(db, now);
  if (showcase || courseDemo) seedShowcase(db, now());
  const moderation = createModeration(db, now);
  const media = showcase ? null : createMediaService({ db, dataDir, now });
  const moderators = new Set(moderatorIds);
  const accounts = !showcase && emailVerification && !firebaseAuth ? createAccountService({ db, mailService, now, appUrl }) : null;
  const secureCookie = new URL(appUrl).protocol === 'https:';
  const publicOrigin = secureCookie ? new URL(appUrl).origin : null;
  const accountSettings = { emailVerification: emailVerification || Boolean(firebaseAuth), courseDemo, ...(firebaseAuth && { firebaseAuth: true }) };
  const fallbackPasswordHash = showcase ? null : await hashPassword(randomUUID());
  const loginAttempts = new Map();
  const registerAttempts = new Map();
  const accountMailAttempts = new Map();

  function readUser(userId) {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!row || row.deleted_at) return null;
    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      email: row.email.endsWith('@accounts.invalid') ? undefined : row.email,
      emailVerified: Boolean(row.email_verified),
      canParticipate: row.id.startsWith('firebase:') ? Boolean(firebaseAuth && row.email_verified)
        : !emailVerification || row.id.startsWith('demo-') || Boolean(row.email_verified && row.rules_accepted_at),
      canModerate: moderators.has(row.id),
      joinedAt: row.created_at,
      avatar: row.avatar,
      bio: row.bio,
      rank: 'Spartan',
      rankLevel: 1,
      gloryKarma: 0,
      shieldCount: 0,
      joinedPhalanxes: db.prepare('SELECT category_id FROM interests WHERE user_id = ? ORDER BY category_id').all(userId).map(item => item.category_id),
      savedPostIds: db.prepare('SELECT post_id FROM saved_posts WHERE user_id = ? ORDER BY post_id').all(userId).map(item => item.post_id),
    };
  }

  function author(userId) {
    const row = db.prepare('SELECT username, display_name, avatar FROM users WHERE id = ?').get(userId);
    return { username: row.username, displayName: row.display_name, avatar: row.avatar, rank: 'Spartan' };
  }

  function imageReference(value, userId) {
    const reference = text(value, 'Image', 2048);
    if (reference.startsWith('/')) return media.validateReference(reference, userId);
    const url = webUrl(reference, 'Image URL');
    requireValue(!new URL(url).pathname.startsWith('/api/media/'), 'Use the uploaded image reference.');
    return url;
  }

  function voteStats(table, targetColumn, targetId, viewerId) {
    const aggregate = db.prepare(`SELECT
      COALESCE(SUM(CASE WHEN direction = 1 THEN 1 ELSE 0 END), 0) AS upvotes,
      COALESCE(SUM(CASE WHEN direction = -1 THEN 1 ELSE 0 END), 0) AS downvotes
      FROM ${table} WHERE ${targetColumn} = ?`).get(targetId);
    const own = db.prepare(`SELECT direction FROM ${table} WHERE ${targetColumn} = ? AND user_id = ?`).get(targetId, viewerId);
    return { ...aggregate, userVote: own?.direction || 0 };
  }

  function readPost(postId, viewerId) {
    const row = db.prepare('SELECT p.*, c.name AS category_name FROM posts p JOIN categories c ON p.category_id = c.id WHERE p.id = ? AND p.hidden_at IS NULL').get(postId);
    requireValue(row, 'Post not found.', 404, 'POST_NOT_FOUND');
    const commentRows = db.prepare(`SELECT c.* FROM comments c LEFT JOIN comments parent ON parent.id = c.parent_id
      WHERE c.post_id = ? AND ${visibleComment} ORDER BY c.created_at, c.id`).all(postId);
    const commentMap = new Map(commentRows.map(comment => [comment.id, {
      id: comment.id,
      postId,
      parentId: comment.parent_id,
      author: author(comment.author_id),
      content: comment.content,
      createdAt: comment.created_at,
      ...voteStats('comment_votes', 'comment_id', comment.id, viewerId),
      replies: [],
    }]));
    const comments = [];
    for (const comment of commentMap.values()) {
      if (comment.parentId && commentMap.has(comment.parentId)) commentMap.get(comment.parentId).replies.push(comment);
      else comments.push(comment);
    }
    const participants = db.prepare(`SELECT COUNT(DISTINCT user_id) AS total,
      COUNT(DISTINCT CASE WHEN last_at >= ? THEN user_id END) AS weekly FROM (
        SELECT user_id, last_at FROM participation WHERE post_id = ?
        UNION ALL
        SELECT user_id, last_at FROM rating_activity WHERE post_id = ?
      )`).get(new Date(now() - 7 * DAY).toISOString(), postId, postId);
    let poll;
    if (row.type === 'poll') {
      const options = db.prepare(`SELECT o.id, o.text, COUNT(v.user_id) AS votes
        FROM poll_options o LEFT JOIN poll_votes v ON o.id = v.option_id
        WHERE o.post_id = ? GROUP BY o.id ORDER BY o.position`).all(postId);
      poll = {
        id: `poll-${postId}`,
        question: row.poll_question || row.title,
        options,
        totalVotes: options.reduce((total, option) => total + option.votes, 0),
        userVotedOptionId: db.prepare('SELECT option_id FROM poll_votes WHERE post_id = ? AND user_id = ?').get(postId, viewerId)?.option_id,
        expiresAt: row.expires_at,
        isClosed: Boolean(row.is_closed) || Date.parse(row.expires_at) <= now(),
      };
    }
    return {
      id: row.id,
      phalanxId: row.category_id,
      phalanxName: row.category_name,
      author: author(row.author_id),
      title: row.title,
      content: row.content,
      type: row.rating_subject_id ? 'rating' : row.ballot_kind || row.type,
      mediaUrl: row.media_url || undefined,
      linkUrl: row.link_url || undefined,
      poll,
      rating: row.rating_subject_id ? ratings.summary(row.rating_subject_id, viewerId) : undefined,
      ...voteStats('post_votes', 'post_id', row.id, viewerId),
      commentCount: commentRows.length,
      comments,
      createdAt: row.created_at,
      updatedAt: row.updated_at || undefined,
      tags: [],
      awards: { shield: 0, laurel: 0, spear: 0 },
      userSaved: Boolean(db.prepare('SELECT 1 FROM saved_posts WHERE user_id = ? AND post_id = ?').get(viewerId, postId)),
      participantCount: participants.total,
      weeklyParticipantCount: participants.weekly,
    };
  }

  function readCategories(userId) {
    return db.prepare('SELECT * FROM categories ORDER BY rowid').all().map(row => ({
      id: row.id,
      slug: row.id,
      name: row.name,
      tagline: row.tagline,
      description: row.description,
      icon: row.icon,
      bannerGradient: 'from-[#0055a2] via-[#006bd1] to-[#e5a823]',
      memberCount: db.prepare('SELECT COUNT(*) AS count FROM interests WHERE category_id = ?').get(row.id).count,
      activeNow: 0,
      isJoined: Boolean(db.prepare('SELECT 1 FROM interests WHERE user_id = ? AND category_id = ?').get(userId, row.id)),
      rules: ['Be respectful.', 'Protect other students’ privacy.', 'Do not spam or share harmful content.'],
    }));
  }

  function markParticipation(postId, userId, kind) {
    db.prepare(`INSERT INTO participation (post_id, user_id, kind, last_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(post_id, user_id, kind) DO UPDATE SET last_at = excluded.last_at`)
      .run(postId, userId, kind, new Date(now()).toISOString());
  }

  function assertPost(postId) {
    const row = db.prepare('SELECT * FROM posts WHERE id = ? AND hidden_at IS NULL').get(postId);
    requireValue(row, 'Post not found.', 404, 'POST_NOT_FOUND');
    return row;
  }

  function readBrowseData(viewerId) {
    const posts = db.prepare('SELECT id FROM posts WHERE hidden_at IS NULL ORDER BY created_at DESC, id')
      .all().map(row => readPost(row.id, viewerId));
    return { posts, phalanxes: readCategories(viewerId), ratingSubjects: ratings.list() };
  }

  function throttleLogin(request, username) {
    const key = `${request.socket.remoteAddress}:${username}`;
    throttle(loginAttempts, key, 10, 15 * 60000, 'Too many sign-in attempts. Try again in 15 minutes.');
    return key;
  }

  function throttleAccountMail(request, email, action) {
    throttle(accountMailAttempts, `${request.socket.remoteAddress}:${action}`, 30, 60000, 'Too many requests. Try again in a minute.');
    throttle(accountMailAttempts, `${email}:${action}`, 1, 60000, 'Please wait one minute before requesting another email.');
  }

  function throttle(attempts, key, limit, windowMs, message) {
    const timestamp = now();
    for (const [candidate, value] of attempts) if (value.until <= timestamp) attempts.delete(candidate);
    const entry = attempts.get(key) || { count: 0, until: timestamp + windowMs };
    requireValue(entry.count < limit, message, 429, 'RATE_LIMITED');
    // A small local project should not accumulate an unbounded attempt map.
    if (attempts.size >= 2000 && !attempts.has(key)) attempts.delete(attempts.keys().next().value);
    entry.count++;
    attempts.set(key, entry);
  }

  const showcaseBrowse = showcase ? readBrowseData(null) : null;
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      const path = url.pathname;
      const method = request.method;
      if (!path.startsWith('/api/')) {
        if (serveStatic && (method === 'GET' || method === 'HEAD') && await serveStatic(response, path, method)) return;
        throw new ApiError(404, 'Endpoint not found.');
      }
      if (showcase) {
        if (method !== 'GET' && method !== 'HEAD') throw new ApiError(403, 'This showcase is read-only.', 'SHOWCASE_READ_ONLY');
        if (path === '/api/health') return send(response, 200, { ok: true, mode: 'showcase' });
        if (path === '/api/session') return send(response, 200, { user: null, showcase: true });
        if (path === '/api/browse') return send(response, 200, showcaseBrowse);
        throw new ApiError(404, 'Endpoint not found.');
      }
      if (!['GET', 'HEAD'].includes(method)) checkOrigin(request, publicOrigin);
      const userId = sessionUserId(db, request, now());
      if (method === 'GET' && path === '/api/health') return send(response, 200, { ok: true, storage: 'sqlite' });
      if (method === 'GET' && path === '/api/session') return send(response, 200, { user: userId ? readUser(userId) : null, ...accountSettings });
      if (method === 'GET' && path === '/api/browse') return send(response, 200, readBrowseData(null));
      const mediaMatch = path.match(/^\/api\/media\/([^/]+)$/);
      if (mediaMatch && (method === 'GET' || method === 'HEAD')) {
        const { body, mime } = await media.read(mediaMatch[1], userId);
        response.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': body.length,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin',
          'Content-Security-Policy': "default-src 'none'; sandbox",
        });
        return response.end(method === 'HEAD' ? undefined : body);
      }

      if (method === 'POST' && path === '/api/auth/register' && firebaseAuth) {
        const body = await readJson(request);
        const email = campusEmail(body.email);
        const displayName = text(body.displayName, 'Display name', 30);
        requireValue(displayName.length >= 2, 'Display name must be 2–30 characters.');
        requireValue(typeof body.password === 'string' && body.password.length >= 8 && body.password.length <= 128,
          'Password must be 8–128 characters.');
        throttle(registerAttempts, request.socket.remoteAddress, 30, 60000, 'Too many sign-ups. Try again in a minute.');
        const result = await firebaseAuth.register(email, body.password, displayName);
        return send(response, 201, { user: null, ...result });
      }

      if (method === 'POST' && path === '/api/auth/register') {
        const body = await readJson(request);
        const id = randomUUID();
        const username = emailVerification && body.username === undefined
          ? 'student_' + id.replaceAll('-', '').slice(0, 16)
          : text(body.username, 'Username', 24).toLowerCase();
        requireValue(/^[a-z0-9_]{3,24}$/.test(username), 'Username must be 3–24 letters, numbers, or underscores.');
        const displayName = text(emailVerification ? body.displayName : body.displayName ?? username, 'Display name', 30);
        requireValue(displayName.length >= 2 && displayName.length <= 30, 'Display name must be 2–30 characters.');
        const email = emailVerification ? campusEmail(body.email) : `${id}@accounts.invalid`;
        requireValue(typeof body.password === 'string' && body.password.length >= 8 && body.password.length <= 128,
          'Password must be 8–128 characters.');
        if (courseDemo) throttle(registerAttempts, request.socket.remoteAddress, 30, 60000, 'Too many sign-ups. Try again in a minute.');
        const passwordHash = await hashPassword(body.password);
        try {
          db.prepare(`INSERT INTO users (id, username, display_name, email, password_hash, avatar, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`)
            .run(id, username, displayName, email, passwordHash, Array.from(displayName)[0].toUpperCase(), new Date(now()).toISOString());
        } catch (error) {
          if (error.code === 'ERR_SQLITE_ERROR' && error.message.includes('UNIQUE constraint')) throw new ApiError(409,
            emailVerification ? 'That username or email is already registered.' : 'That username is already registered.', 'ACCOUNT_EXISTS');
          throw error;
        }
        revokeSession(db, request, response, secureCookie);
        issueSession(db, id, now(), response, secureCookie);
        return send(response, 201, { user: readUser(id) });
      }

      if (method === 'POST' && path === '/api/auth/login') {
        const body = await readJson(request);
        const username = firebaseAuth ? campusEmail(body.username ?? body.email)
          : text(body.username ?? body.email, emailVerification ? 'Email' : 'Username', 254).toLowerCase();
        requirePassword(body.password);
        const key = throttleLogin(request, username);
        if (firebaseAuth) {
          const account = await firebaseAuth.signIn(username, body.password);
          loginAttempts.delete(key);
          requireValue(account.emailVerified, 'Verify your email before signing in. You can request a new link below.', 403, 'EMAIL_VERIFICATION_REQUIRED');
          const displayName = typeof account.displayName === 'string' ? account.displayName.trim().slice(0, 30) : '';
          const name = displayName.length >= 2 ? displayName : 'Spartan';
          db.prepare(`INSERT INTO users (id, username, display_name, email, password_hash, avatar, email_verified, created_at)
            VALUES (?, ?, ?, ?, 'disabled', ?, 1, ?) ON CONFLICT DO NOTHING`)
            .run(account.id, account.username, name, username, Array.from(name)[0].toUpperCase(), new Date(now()).toISOString());
          const user = readUser(account.id);
          requireValue(user?.email === username, 'This email could not be linked to a Spartan Vibe profile.', 409, 'ACCOUNT_CONFLICT');
          revokeSession(db, request, response, secureCookie);
          issueSession(db, account.id, now(), response, secureCookie, FIREBASE_SESSION_LIFETIME);
          return send(response, 200, { user });
        }
        const row = db.prepare(`SELECT * FROM users WHERE deleted_at IS NULL AND password_hash <> 'disabled'
          AND (email = ? OR (username = ? AND (? = 0 OR id LIKE 'demo-%')))`)
          .get(username, username, Number(emailVerification));
        const valid = await checkPassword(body.password, row?.password_hash || fallbackPasswordHash);
        const currentHash = row && db.prepare('SELECT password_hash FROM users WHERE id = ?').get(row.id)?.password_hash;
        requireValue(row && valid && currentHash === row.password_hash,
          emailVerification ? 'Incorrect email or password.' : 'Incorrect username or password.', 401, 'INVALID_CREDENTIALS');
        loginAttempts.delete(key);
        revokeSession(db, request, response, secureCookie);
        issueSession(db, row.id, now(), response, secureCookie);
        return send(response, 200, { user: readUser(row.id) });
      }

      if (method === 'POST' && path === '/api/auth/logout') {
        await readJson(request);
        revokeSession(db, request, response, secureCookie);
        return send(response, 200, { ok: true });
      }

      if (method === 'POST' && path === '/api/auth/request-verification' && firebaseAuth) {
        const body = await readJson(request);
        const email = campusEmail(body.email);
        requirePassword(body.password);
        throttleLogin(request, email);
        throttleAccountMail(request, email, 'verification');
        return send(response, 200, await firebaseAuth.requestVerification(email, body.password));
      }
      if (method === 'POST' && path === '/api/auth/forgot-password' && firebaseAuth) {
        const body = await readJson(request);
        const email = campusEmail(body.email);
        throttleAccountMail(request, email, 'reset');
        return send(response, 200, await firebaseAuth.requestReset(email));
      }

      if (method === 'POST' && path === '/api/auth/request-verification' && accounts) {
        requireValue(userId, 'Please sign in to continue.', 401, 'AUTH_REQUIRED');
        await readJson(request);
        return send(response, 200, await accounts.requestVerification(userId, request.socket.remoteAddress));
      }
      if (method === 'POST' && path === '/api/auth/forgot-password' && accounts) {
        const body = await readJson(request);
        return send(response, 200, await accounts.requestReset(body.email, request.socket.remoteAddress));
      }
      if (method === 'POST' && path === '/api/auth/verify-email' && accounts) {
        const body = await readJson(request);
        accounts.verify(body.token, body.acceptedRules);
        return send(response, 200, { ok: true });
      }
      if (method === 'POST' && path === '/api/auth/reset-password' && accounts) {
        const body = await readJson(request);
        await accounts.resetPassword(body.token, body.password);
        return send(response, 200, { ok: true });
      }
      if (path.startsWith('/api/auth/')) throw new ApiError(404, 'Endpoint not found.');

      requireValue(userId, 'Please sign in to continue.', 401, 'AUTH_REQUIRED');
      const viewer = readUser(userId);
      requireValue(viewer, 'Please sign in to continue.', 401, 'AUTH_REQUIRED');
      if (method === 'DELETE' && path === '/api/profile') {
        const body = await readJson(request);
        requireValue(body.confirm === true, 'Confirm account closure.');
        requireValue(!userId.startsWith('demo-'), 'Sample accounts are shared development fixtures.');
        if (userId.startsWith('firebase:')) {
          requireValue(firebaseAuth, 'The account service is temporarily unavailable. Try again shortly.', 503);
          requirePassword(body.password);
          const key = throttleLogin(request, viewer.email);
          await firebaseAuth.closeAccount(viewer.email, body.password, userId);
          loginAttempts.delete(key);
        }
        transaction(db, () => {
          db.prepare("UPDATE users SET display_name = 'Deleted user', username = ?, email = ?, password_hash = '', avatar = 'D', bio = '', email_verified = 0, rules_accepted_at = NULL, deleted_at = ? WHERE id = ?")
            .run('deleted-' + userId, userId + '@deleted.invalid', new Date(now()).toISOString(), userId);
          for (const table of ['sessions', 'account_tokens', 'interests', 'saved_posts']) {
            db.prepare('DELETE FROM ' + table + ' WHERE user_id = ?').run(userId);
          }
        });
        revokeSession(db, request, response, secureCookie);
        return send(response, 200, { ok: true });
      }
      requireValue(viewer?.canParticipate, 'Verify your email and accept the community rules to continue.', 403, 'ACTIVATION_REQUIRED');

      if (method === 'POST' && path === '/api/uploads') {
        const uploaded = await media.upload(request, userId, () => sessionUserId(db, request, now()) === userId);
        return send(response, 201, uploaded);
      }
      const reviewMatch = path.match(/^\/api\/moderation\/reports\/([^/]+)$/);
      if (path === '/api/moderation/reports' || reviewMatch) {
        requireValue(moderators.has(userId), 'Moderator access is required.', 403, 'FORBIDDEN');
        if (method === 'GET' && !reviewMatch) {
          const status = url.searchParams.get('status') || 'pending';
          requireValue(['pending', 'resolved'].includes(status), 'Choose a valid queue status.');
          return send(response, 200, { reports: moderation.queue(status) });
        }
        if (method === 'PATCH' && reviewMatch) {
          const body = await readJson(request);
          requireValue(sessionUserId(db, request, now()) === userId, 'Please sign in to continue.', 401, 'AUTH_REQUIRED');
          requireValue(['dismiss', 'hide'].includes(body.decision), 'Choose a review decision.');
          const note = text(body.note, 'Moderator note', 1000, false);
          requireValue(moderation.review(reviewMatch[1], userId, body.decision, note), 'Report is missing or already reviewed.', 409, 'REPORT_NOT_OPEN');
          return send(response, 200, { ok: true });
        }
      }

      const profileMatch = path.match(/^\/api\/profiles\/([a-z0-9_]{3,24})$/);
      if (method === 'GET' && profileMatch) {
        const profile = db.prepare('SELECT id, display_name, avatar, created_at FROM users WHERE username = ? AND deleted_at IS NULL').get(profileMatch[1]);
        requireValue(profile, 'Profile not found.', 404);
        const topics = db.prepare('SELECT id, title, created_at AS createdAt FROM posts WHERE author_id = ? AND hidden_at IS NULL ORDER BY created_at DESC, id').all(profile.id);
        return send(response, 200, { profile: { displayName: profile.display_name, avatar: profile.avatar, joinedAt: profile.created_at, topics } });
      }

      if (method === 'GET' && path === '/api/state') {
        return send(response, 200, { ...readBrowseData(userId), user: viewer });
      }

      if (method === 'PATCH' && path === '/api/profile') {
        const body = await readJson(request);
        const current = readUser(userId);
        const displayName = body.displayName === undefined ? current.displayName : text(body.displayName, 'Display name', 30);
        requireValue(displayName.length >= 2, 'Display name must be 2–30 characters.');
        const bio = body.bio === undefined ? current.bio : text(body.bio, 'Bio', 500, false);
        const avatar = body.avatar === undefined
          ? current.avatar
          : typeof body.avatar === 'string' && body.avatar.startsWith('/')
            ? media.validateReference(body.avatar, userId)
            : text(body.avatar, 'Avatar initial', 8);
        db.prepare('UPDATE users SET display_name = ?, bio = ?, avatar = ? WHERE id = ?').run(displayName, bio, avatar, userId);
        return send(response, 200, { user: readUser(userId) });
      }

      if (method === 'PUT' && path === '/api/interests') {
        const body = await readJson(request);
        requireValue(Array.isArray(body.categoryIds) && body.categoryIds.length <= 20, 'Choose valid interest categories.');
        const categoryIds = [...new Set(body.categoryIds)];
        requireValue(categoryIds.every(id => typeof id === 'string' && db.prepare('SELECT 1 FROM categories WHERE id = ?').get(id)), 'Choose valid interest categories.');
        transaction(db, () => {
          db.prepare('DELETE FROM interests WHERE user_id = ?').run(userId);
          const insert = db.prepare('INSERT INTO interests (user_id, category_id) VALUES (?, ?)');
          categoryIds.forEach(id => insert.run(userId, id));
        });
        return send(response, 200, { user: readUser(userId) });
      }

      if (method === 'POST' && path === '/api/posts') {
        const body = await readJson(request);
        const title = text(body.title, 'Title', 160);
        requireValue(['text', 'poll', 'battle', 'rating', 'image', 'link'].includes(body.type), 'Choose a supported content type.');
        const battle = body.type === 'battle';
        const ballot = body.type === 'poll' || battle;
        const content = text(body.content, 'Description', 10000, body.type === 'text');
        requireValue(typeof body.phalanxId === 'string' && db.prepare('SELECT 1 FROM categories WHERE id = ?').get(body.phalanxId), 'Choose a valid category.');
        let ratingSubjectId = null;
        if (body.type === 'rating') {
          const subject = typeof body.ratingSubjectId === 'string' && ratings.subject(body.ratingSubjectId);
          requireValue(subject?.categoryId === body.phalanxId, 'Choose a rating subject from this category.');
          ratingSubjectId = subject.id;
        }
        const mediaUrl = body.mediaUrl === undefined ? null : imageReference(body.mediaUrl, userId);
        const linkUrl = body.linkUrl ? webUrl(body.linkUrl, 'Link URL') : null;
        requireValue(body.type !== 'image' || mediaUrl, 'Add an image URL.');
        requireValue(body.type !== 'link' || linkUrl, 'Add a link URL.');
        let options = [];
        let expiresAt = null;
        let pollQuestion = null;
        if (ballot) {
          pollQuestion = text(body.pollQuestion, battle ? 'Battle question' : 'Poll question', 160);
          requireValue(Array.isArray(body.pollOptions) && body.pollOptions.length >= 2 && body.pollOptions.length <= (battle ? 2 : 6),
            battle ? 'Battles need exactly two choices.' : 'Polls need 2–6 choices.');
          options = body.pollOptions.map(value => text(value, 'Choice', 120));
          requireValue(new Set(options.map(option => option.toLowerCase())).size === options.length, 'Choices must be different.');
          const duration = body.pollDurationDays ?? 3;
          requireValue([1, 3, 7].includes(duration), 'Choose a poll duration of 1, 3, or 7 days.');
          expiresAt = new Date(now() + duration * DAY).toISOString();
        }
        const id = randomUUID();
        transaction(db, () => {
          // Both ballot types share the same vote constraints and result calculation.
          const storageType = ballot ? 'poll' : ratingSubjectId ? 'text' : body.type;
          db.prepare(`INSERT INTO posts (id, category_id, author_id, title, content, type, media_url, link_url, created_at, expires_at, poll_question, ballot_kind, rating_subject_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(id, body.phalanxId, userId, title, content, storageType, mediaUrl, linkUrl, new Date(now()).toISOString(), expiresAt, pollQuestion, battle ? 'battle' : null, ratingSubjectId);
          options.forEach((option, position) => db.prepare('INSERT INTO poll_options (id, post_id, text, position) VALUES (?, ?, ?, ?)')
            .run(randomUUID(), id, option, position));
        });
        return send(response, 201, { post: readPost(id, userId) });
      }

      const postMatch = path.match(/^\/api\/posts\/([^/]+)(?:\/(.*))?$/);
      if (postMatch) {
        const [, postId, action] = postMatch;
        const post = assertPost(postId);
        const readPostInput = async () => {
          const body = await readJson(request);
          requireValue(sessionUserId(db, request, now()) === userId, 'Please sign in to continue.', 401, 'AUTH_REQUIRED');
          assertPost(postId);
          return body;
        };
        if (method === 'GET' && !action) return send(response, 200, { post: readPost(postId, userId) });
        if (method === 'PATCH' && !action) {
          requireValue(post.author_id === userId, 'Only the author can edit this post.', 403, 'FORBIDDEN');
          const body = await readPostInput();
          const current = assertPost(postId);
          const isDiscussion = current.type !== 'poll' && !current.rating_subject_id;
          const allowedFields = isDiscussion ? ['title', 'phalanxId', 'content', 'mediaUrl'] : ['content', 'mediaUrl'];
          requireValue(Object.keys(body).length && Object.keys(body).every(key => allowedFields.includes(key)),
            'Only editable post fields may be changed. Published ballot and rating settings stay fixed.');
          const title = body.title === undefined ? current.title : text(body.title, 'Title', 160);
          const categoryId = body.phalanxId === undefined ? current.category_id : body.phalanxId;
          requireValue(typeof categoryId === 'string' && db.prepare('SELECT 1 FROM categories WHERE id = ?').get(categoryId), 'Choose a valid category.');
          const descriptionRequired = current.type === 'text' && !current.rating_subject_id;
          const content = body.content === undefined ? current.content : text(body.content, 'Description', 10000, descriptionRequired);
          const image = body.mediaUrl === undefined ? current.media_url
            : body.mediaUrl === null ? null : imageReference(body.mediaUrl, userId);
          const changed = title !== current.title || categoryId !== current.category_id
            || content !== current.content || image !== current.media_url;
          if (changed) {
            db.prepare('UPDATE posts SET title = ?, category_id = ?, content = ?, media_url = ?, updated_at = ? WHERE id = ?')
              .run(title, categoryId, content, image, new Date(now()).toISOString(), postId);
          }
          return send(response, 200, { post: readPost(postId, userId) });
        }
        if (method === 'DELETE' && !action) {
          requireValue(post.author_id === userId, 'Only the author can delete this post.', 403, 'FORBIDDEN');
          db.prepare('DELETE FROM posts WHERE id = ?').run(postId);
          return send(response, 200, { ok: true });
        }

        if (method === 'PUT' && action === 'poll-vote') {
          const body = await readPostInput();
          requireValue(post.type === 'poll', 'This post is not a poll.');
          requireValue(!post.is_closed && Date.parse(post.expires_at) > now(), 'This poll is closed.', 409, 'POLL_CLOSED');
          requireValue(typeof body.optionId === 'string' && db.prepare('SELECT 1 FROM poll_options WHERE id = ? AND post_id = ?').get(body.optionId, postId), 'Choose a valid poll option.');
          const previous = db.prepare('SELECT option_id FROM poll_votes WHERE post_id = ? AND user_id = ?').get(postId, userId);
          if (previous?.option_id !== body.optionId) {
            transaction(db, () => {
              db.prepare(`INSERT INTO poll_votes (post_id, user_id, option_id, updated_at) VALUES (?, ?, ?, ?)
                ON CONFLICT(post_id, user_id) DO UPDATE SET option_id = excluded.option_id, updated_at = excluded.updated_at`)
                .run(postId, userId, body.optionId, new Date(now()).toISOString());
              markParticipation(postId, userId, 'poll');
            });
          }
          return send(response, 200, { post: readPost(postId, userId) });
        }

        if (method === 'PUT' && action === 'rating') {
          const { score } = await readPostInput();
          requireValue(post.rating_subject_id, 'This topic does not have a rating subject.');
          requireValue(Number.isInteger(score) && score >= 1 && score <= 5, 'Choose a whole score from 1 to 5.');
          ratings.save(post.rating_subject_id, postId, userId, score);
          return send(response, 200, { post: readPost(postId, userId), ratingSubjects: ratings.list() });
        }

        if (method === 'PUT' && action === 'vote') {
          const body = await readPostInput();
          requireValue([-1, 0, 1].includes(body.direction), 'Choose a valid post vote.');
          if (body.direction === 0) db.prepare('DELETE FROM post_votes WHERE post_id = ? AND user_id = ?').run(postId, userId);
          else db.prepare(`INSERT INTO post_votes (post_id, user_id, direction) VALUES (?, ?, ?)
            ON CONFLICT(post_id, user_id) DO UPDATE SET direction = excluded.direction`).run(postId, userId, body.direction);
          return send(response, 200, { post: readPost(postId, userId) });
        }

        if (method === 'POST' && action === 'comments') {
          const body = await readPostInput();
          const content = text(body.content, 'Comment', 2000);
          const parentId = body.parentId ?? null;
          if (parentId !== null) {
            const parent = typeof parentId === 'string' && moderation.readComment(postId, parentId);
            requireValue(parent, 'Reply to a comment on this post.');
            requireValue(parent.parent_id === null, 'You can only reply to a top-level comment.');
          }
          transaction(db, () => {
            db.prepare('INSERT INTO comments (id, post_id, author_id, parent_id, content, created_at) VALUES (?, ?, ?, ?, ?, ?)')
              .run(randomUUID(), postId, userId, parentId, content, new Date(now()).toISOString());
            markParticipation(postId, userId, 'comment');
          });
          return send(response, 201, { post: readPost(postId, userId) });
        }

        const commentMatch = action?.match(/^comments\/([^/]+)$/);
        if (commentMatch && (method === 'PATCH' || method === 'DELETE')) {
          const commentId = commentMatch[1];
          const body = method === 'PATCH' ? await readPostInput() : null;
          const comment = moderation.readComment(postId, commentId);
          requireValue(comment, 'Comment not found.', 404);
          requireValue(comment.author_id === userId, 'Only the author can change this comment.', 403, 'FORBIDDEN');
          if (body) {
            const content = text(body.content, 'Comment', 2000);
            db.prepare('UPDATE comments SET content = ? WHERE id = ?').run(content, commentId);
          } else {
            transaction(db, () => {
              db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
              moderation.syncCommentParticipation(postId);
            });
          }
          return send(response, 200, { post: readPost(postId, userId) });
        }

        const commentVoteMatch = action?.match(/^comments\/([^/]+)\/vote$/);
        if (method === 'PUT' && commentVoteMatch) {
          const commentId = commentVoteMatch[1];
          const body = await readPostInput();
          requireValue(moderation.readComment(postId, commentId), 'Comment not found.', 404);
          requireValue([-1, 0, 1].includes(body.direction), 'Choose a valid comment vote.');
          if (body.direction === 0) db.prepare('DELETE FROM comment_votes WHERE comment_id = ? AND user_id = ?').run(commentId, userId);
          else db.prepare(`INSERT INTO comment_votes (comment_id, user_id, direction) VALUES (?, ?, ?)
            ON CONFLICT(comment_id, user_id) DO UPDATE SET direction = excluded.direction`).run(commentId, userId, body.direction);
          return send(response, 200, { post: readPost(postId, userId) });
        }

        if (method === 'PUT' && action === 'saved') {
          const body = await readPostInput();
          requireValue(typeof body.saved === 'boolean', 'Saved must be true or false.');
          if (body.saved) db.prepare('INSERT OR IGNORE INTO saved_posts (user_id, post_id) VALUES (?, ?)').run(userId, postId);
          else db.prepare('DELETE FROM saved_posts WHERE user_id = ? AND post_id = ?').run(userId, postId);
          return send(response, 200, { user: readUser(userId) });
        }

        if (method === 'POST' && action === 'reports') {
          const body = await readPostInput();
          const reason = text(body.reason, 'Report reason', 80);
          const details = text(body.details, 'Report details', 2000, false);
          const comment = typeof body.commentId === 'string' ? moderation.readComment(postId, body.commentId) : null;
          requireValue(body.commentId === undefined || comment, 'Comment not found.', 404);
          const created = moderation.report(post, comment, userId, reason, details);
          return send(response, created ? 201 : 200, { ok: true, duplicate: !created });
        }
      }

      throw new ApiError(404, 'Endpoint not found.');
    } catch (error) {
      if (response.headersSent || response.destroyed) return;
      if (error instanceof ApiError || error instanceof AccountError || error instanceof FirebaseAuthError || error instanceof MediaError) {
        return send(response, error.status, { error: error.message, code: error.code });
      }
      console.error('API request failed:', error);
      send(response, 500, { error: 'Something went wrong. Please try again.', code: 'INTERNAL_ERROR' });
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  return {
    server,
    db,
    async close() {
      if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      db.close();
    },
  };
}

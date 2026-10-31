import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openDatabase, transaction } from './database.mjs';
import { seedDatabase } from './seed.mjs';
import { checkPassword, hashPassword, issueSession, revokeSession, sessionUserId } from './auth.mjs';

const DAY = 86400000;
const MAX_BODY_BYTES = 65536;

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

function checkOrigin(request) {
  const origin = request.headers.origin;
  requireValue(request.headers['sec-fetch-site'] !== 'cross-site', 'Cross-site requests are not allowed.', 403);
  if (!origin) return; // CLI/test clients do not attach an Origin header.
  const allowed = [`http://${request.headers.host}`, 'http://localhost:3000', 'http://127.0.0.1:3000'];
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

export async function createApp({ dataDir = process.env.DATA_DIR || fileURLToPath(new URL('./.data/', import.meta.url)), now = Date.now } = {}) {
  const db = openDatabase(dataDir);
  await seedDatabase(db, now());
  const fallbackPasswordHash = await hashPassword(randomUUID());
  const loginAttempts = new Map();

  function readUser(userId) {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!row) return null;
    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      email: row.email,
      emailVerified: Boolean(row.email_verified),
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
    const row = db.prepare('SELECT username, avatar FROM users WHERE id = ?').get(userId);
    return { username: row.username, avatar: row.avatar, rank: 'Spartan' };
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
    const row = db.prepare('SELECT p.*, c.name AS category_name FROM posts p JOIN categories c ON p.category_id = c.id WHERE p.id = ?').get(postId);
    requireValue(row, 'Post not found.', 404, 'POST_NOT_FOUND');
    const commentRows = db.prepare('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at, id').all(postId);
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
      COUNT(DISTINCT CASE WHEN last_at >= ? THEN user_id END) AS weekly FROM participation WHERE post_id = ?`)
      .get(new Date(now() - 7 * DAY).toISOString(), postId);
    let poll;
    if (row.type === 'poll') {
      const options = db.prepare(`SELECT o.id, o.text, COUNT(v.user_id) AS votes
        FROM poll_options o LEFT JOIN poll_votes v ON o.id = v.option_id
        WHERE o.post_id = ? GROUP BY o.id ORDER BY o.position`).all(postId);
      poll = {
        id: `poll-${postId}`,
        question: row.title,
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
      type: row.type,
      mediaUrl: row.media_url || undefined,
      linkUrl: row.link_url || undefined,
      poll,
      ...voteStats('post_votes', 'post_id', row.id, viewerId),
      commentCount: commentRows.length,
      comments,
      createdAt: row.created_at,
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
    const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId);
    requireValue(row, 'Post not found.', 404, 'POST_NOT_FOUND');
    return row;
  }

  function throttleLogin(request, username) {
    const timestamp = now();
    for (const [key, value] of loginAttempts) if (value.until <= timestamp) loginAttempts.delete(key);
    const key = `${request.socket.remoteAddress}:${username}`;
    const entry = loginAttempts.get(key) || { count: 0, until: timestamp + 15 * 60000 };
    requireValue(entry.count < 10, 'Too many sign-in attempts. Try again in 15 minutes.', 429, 'RATE_LIMITED');
    // A small local project should not accumulate an unbounded attempt map.
    if (loginAttempts.size >= 2000 && !loginAttempts.has(key)) loginAttempts.delete(loginAttempts.keys().next().value);
    entry.count++;
    loginAttempts.set(key, entry);
    return key;
  }

  const server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url, 'http://localhost').pathname;
      const method = request.method;
      if (!path.startsWith('/api/')) throw new ApiError(404, 'Endpoint not found.');
      if (!['GET', 'HEAD'].includes(method)) checkOrigin(request);
      const userId = sessionUserId(db, request, now());
      if (method === 'GET' && path === '/api/health') return send(response, 200, { ok: true, storage: 'sqlite' });
      if (method === 'GET' && path === '/api/session') return send(response, 200, { user: userId ? readUser(userId) : null });

      if (method === 'POST' && path === '/api/auth/register') {
        const body = await readJson(request);
        const username = text(body.username, 'Username', 24).toLowerCase();
        requireValue(/^[a-z0-9_]{3,24}$/.test(username), 'Username must be 3–24 letters, numbers, or underscores.');
        const displayName = text(body.displayName, 'Display name', 60);
        const email = text(body.email, 'Email', 254).toLowerCase();
        requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email address.');
        requireValue(typeof body.password === 'string' && body.password.length >= 8 && body.password.length <= 128,
          'Password must be 8–128 characters.');
        const passwordHash = await hashPassword(body.password);
        const id = randomUUID();
        try {
          db.prepare(`INSERT INTO users (id, username, display_name, email, password_hash, avatar, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`)
            .run(id, username, displayName, email, passwordHash, Array.from(displayName)[0].toUpperCase(), new Date(now()).toISOString());
        } catch (error) {
          if (error.code === 'ERR_SQLITE_ERROR' && error.message.includes('UNIQUE constraint')) throw new ApiError(409, 'That username or email is already registered.', 'ACCOUNT_EXISTS');
          throw error;
        }
        revokeSession(db, request, response);
        issueSession(db, id, now(), response);
        return send(response, 201, { user: readUser(id) });
      }

      if (method === 'POST' && path === '/api/auth/login') {
        const body = await readJson(request);
        const username = text(body.username, 'Username', 254).toLowerCase();
        requireValue(typeof body.password === 'string' && body.password.length > 0 && body.password.length <= 128, 'Enter your password.');
        const key = throttleLogin(request, username);
        const row = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);
        const valid = await checkPassword(body.password, row?.password_hash || fallbackPasswordHash);
        requireValue(row && valid, 'Incorrect username or password.', 401, 'INVALID_CREDENTIALS');
        loginAttempts.delete(key);
        revokeSession(db, request, response);
        issueSession(db, row.id, now(), response);
        return send(response, 200, { user: readUser(row.id) });
      }

      if (method === 'POST' && path === '/api/auth/logout') {
        await readJson(request);
        revokeSession(db, request, response);
        return send(response, 200, { ok: true });
      }

      if (method === 'POST' && ['/api/auth/forgot-password', '/api/auth/request-verification', '/api/auth/verify-email'].includes(path)) {
        await readJson(request);
        throw new ApiError(503, 'Email delivery is not connected yet. Email verification and password reset are not available.', 'EMAIL_NOT_CONFIGURED');
      }

      requireValue(userId, 'Please sign in to continue.', 401, 'AUTH_REQUIRED');

      if (method === 'GET' && path === '/api/state') {
        const posts = db.prepare('SELECT id FROM posts ORDER BY created_at DESC, id').all().map(row => readPost(row.id, userId));
        return send(response, 200, { posts, phalanxes: readCategories(userId), user: readUser(userId) });
      }

      if (method === 'PATCH' && path === '/api/profile') {
        const body = await readJson(request);
        const current = readUser(userId);
        const displayName = body.displayName === undefined ? current.displayName : text(body.displayName, 'Display name', 60);
        const bio = body.bio === undefined ? current.bio : text(body.bio, 'Bio', 500, false);
        const avatar = body.avatar === undefined ? current.avatar : text(body.avatar, 'Avatar', 8);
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
        const content = text(body.content, 'Body', 10000, false);
        requireValue(['text', 'poll', 'image', 'link'].includes(body.type), 'Choose a supported content type.');
        requireValue(typeof body.phalanxId === 'string' && db.prepare('SELECT 1 FROM categories WHERE id = ?').get(body.phalanxId), 'Choose a valid category.');
        const mediaUrl = body.mediaUrl ? webUrl(body.mediaUrl, 'Image URL') : null;
        const linkUrl = body.linkUrl ? webUrl(body.linkUrl, 'Link URL') : null;
        requireValue(body.type !== 'image' || mediaUrl, 'Add an image URL.');
        requireValue(body.type !== 'link' || linkUrl, 'Add a link URL.');
        let options = [];
        let expiresAt = null;
        if (body.type === 'poll') {
          requireValue(Array.isArray(body.pollOptions) && body.pollOptions.length >= 2 && body.pollOptions.length <= 6, 'Polls need 2–6 choices.');
          options = body.pollOptions.map(value => text(value, 'Poll choice', 120));
          requireValue(new Set(options.map(option => option.toLowerCase())).size === options.length, 'Poll choices must be different.');
          const duration = body.pollDurationDays ?? 3;
          requireValue([1, 3, 7].includes(duration), 'Choose a poll duration of 1, 3, or 7 days.');
          expiresAt = new Date(now() + duration * DAY).toISOString();
        }
        const id = randomUUID();
        transaction(db, () => {
          db.prepare(`INSERT INTO posts (id, category_id, author_id, title, content, type, media_url, link_url, created_at, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(id, body.phalanxId, userId, title, content, body.type, mediaUrl, linkUrl, new Date(now()).toISOString(), expiresAt);
          options.forEach((option, position) => db.prepare('INSERT INTO poll_options (id, post_id, text, position) VALUES (?, ?, ?, ?)')
            .run(randomUUID(), id, option, position));
        });
        return send(response, 201, { post: readPost(id, userId) });
      }

      const postMatch = path.match(/^\/api\/posts\/([^/]+)(?:\/(.*))?$/);
      if (postMatch) {
        const [, postId, action] = postMatch;
        const post = assertPost(postId);
        if (method === 'GET' && !action) return send(response, 200, { post: readPost(postId, userId) });
        if (method === 'DELETE' && !action) {
          requireValue(post.author_id === userId, 'Only the author can delete this post.', 403, 'FORBIDDEN');
          db.prepare('DELETE FROM posts WHERE id = ?').run(postId);
          return send(response, 200, { ok: true });
        }

        if (method === 'PUT' && action === 'poll-vote') {
          const body = await readJson(request);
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

        if (method === 'PUT' && action === 'vote') {
          const body = await readJson(request);
          requireValue([-1, 0, 1].includes(body.direction), 'Choose a valid post vote.');
          if (body.direction === 0) db.prepare('DELETE FROM post_votes WHERE post_id = ? AND user_id = ?').run(postId, userId);
          else db.prepare(`INSERT INTO post_votes (post_id, user_id, direction) VALUES (?, ?, ?)
            ON CONFLICT(post_id, user_id) DO UPDATE SET direction = excluded.direction`).run(postId, userId, body.direction);
          return send(response, 200, { post: readPost(postId, userId) });
        }

        if (method === 'POST' && action === 'comments') {
          const body = await readJson(request);
          const content = text(body.content, 'Comment', 2000);
          const parentId = body.parentId ?? null;
          if (parentId !== null) {
            requireValue(typeof parentId === 'string' && db.prepare('SELECT 1 FROM comments WHERE id = ? AND post_id = ?').get(parentId, postId), 'Reply to a comment on this post.');
            // Bound UI nesting and protect rendering from unbounded recursion.
            let ancestor = parentId;
            let depth = 0;
            while (ancestor) {
              depth++;
              ancestor = db.prepare('SELECT parent_id FROM comments WHERE id = ?').get(ancestor)?.parent_id;
            }
            requireValue(depth < 5, 'Reply nesting is limited to five levels.');
          }
          transaction(db, () => {
            db.prepare('INSERT INTO comments (id, post_id, author_id, parent_id, content, created_at) VALUES (?, ?, ?, ?, ?, ?)')
              .run(randomUUID(), postId, userId, parentId, content, new Date(now()).toISOString());
            markParticipation(postId, userId, 'comment');
          });
          return send(response, 201, { post: readPost(postId, userId) });
        }

        const commentVoteMatch = action?.match(/^comments\/([^/]+)\/vote$/);
        if (method === 'PUT' && commentVoteMatch) {
          const commentId = commentVoteMatch[1];
          const body = await readJson(request);
          requireValue(db.prepare('SELECT 1 FROM comments WHERE id = ? AND post_id = ?').get(commentId, postId), 'Comment not found.', 404);
          requireValue([-1, 0, 1].includes(body.direction), 'Choose a valid comment vote.');
          if (body.direction === 0) db.prepare('DELETE FROM comment_votes WHERE comment_id = ? AND user_id = ?').run(commentId, userId);
          else db.prepare(`INSERT INTO comment_votes (comment_id, user_id, direction) VALUES (?, ?, ?)
            ON CONFLICT(comment_id, user_id) DO UPDATE SET direction = excluded.direction`).run(commentId, userId, body.direction);
          return send(response, 200, { post: readPost(postId, userId) });
        }

        if (method === 'PUT' && action === 'saved') {
          const body = await readJson(request);
          requireValue(typeof body.saved === 'boolean', 'Saved must be true or false.');
          if (body.saved) db.prepare('INSERT OR IGNORE INTO saved_posts (user_id, post_id) VALUES (?, ?)').run(userId, postId);
          else db.prepare('DELETE FROM saved_posts WHERE user_id = ? AND post_id = ?').run(userId, postId);
          return send(response, 200, { user: readUser(userId) });
        }

        if (method === 'POST' && action === 'reports') {
          const body = await readJson(request);
          const reason = text(body.reason, 'Report reason', 80);
          const details = text(body.details, 'Report details', 2000, false);
          db.prepare(`INSERT INTO reports (id, post_id, reporter_id, reason, details, created_at) VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(post_id, reporter_id) DO UPDATE SET reason = excluded.reason, details = excluded.details`)
            .run(randomUUID(), postId, userId, reason, details, new Date(now()).toISOString());
          return send(response, 201, { ok: true });
        }
      }

      throw new ApiError(404, 'Endpoint not found.');
    } catch (error) {
      if (response.headersSent || response.destroyed) return;
      if (error instanceof ApiError) return send(response, error.status, { error: error.message, code: error.code });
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

import { randomBytes } from 'node:crypto';
import { hashPassword, hashToken } from './auth.mjs';
import { transaction } from './database.mjs';

const MINUTE = 60_000;
const TOKEN_LIFETIME = { verify: 24 * 60 * MINUTE, reset: 30 * MINUTE };

export class AccountError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function validateAppUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('PUBLIC_APP_URL must be an HTTP or HTTPS URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('PUBLIC_APP_URL must be an HTTP or HTTPS URL without credentials, query, or hash.');
  }
  return url;
}

export function createAccountService({ db, mailService, now = Date.now, appUrl = 'http://localhost:3000/' }) {
  const baseUrl = validateAppUrl(appUrl);
  if (!mailService || typeof mailService.send !== 'function' || typeof mailService.delivery !== 'string') {
    throw new Error('Mail service must supply delivery and send(message).');
  }
  const ipRequests = new Map();

  function throttleIp(ip) {
    const timestamp = now();
    for (const [key, entry] of ipRequests) if (entry.until <= timestamp) ipRequests.delete(key);
    const entry = ipRequests.get(ip) || { count: 0, until: timestamp + 15 * MINUTE };
    if (entry.count >= 20) throw new AccountError(429, 'Too many email requests. Try again in 15 minutes.', 'RATE_LIMITED');
    if (ipRequests.size >= 2000 && !ipRequests.has(ip)) ipRequests.delete(ipRequests.keys().next().value);
    entry.count++;
    ipRequests.set(ip, entry);
  }

  function reserveMail(key, ip) {
    throttleIp(ip);
    const timestamp = now();
    // This reservation is persistent and atomic: concurrent requests cannot send twice.
    db.prepare('DELETE FROM account_mail_requests WHERE requested_at <= ?').run(timestamp - 15 * MINUTE);
    const reserved = db.prepare(`INSERT INTO account_mail_requests (request_key, requested_at) VALUES (?, ?)
      ON CONFLICT(request_key) DO UPDATE SET requested_at = excluded.requested_at
      WHERE account_mail_requests.requested_at <= ?`).run(key, timestamp, timestamp - MINUTE);
    if (!reserved.changes) throw new AccountError(429, 'Please wait one minute before requesting another email.', 'EMAIL_COOLDOWN');
    return timestamp;
  }

  function messageFor(purpose) {
    const condition = purpose === 'reset' ? 'If an account uses this email' : 'If verification is needed';
    return mailService.delivery === 'local-outbox'
      ? `${condition}, a link has been saved to the private local outbox. No email was sent.`
      : `${condition}, an email has been requested. Please check your inbox.`;
  }

  async function sendToken(user, purpose, key, ip) {
    const reservedAt = reserveMail(key, ip);
    const result = { ok: true, delivery: mailService.delivery, message: messageFor(purpose) };
    if (!user || (purpose === 'verify' && user.email_verified)) return result;
    const token = randomBytes(32).toString('hex');
    const link = new URL(baseUrl);
    link.searchParams.set('account', purpose);
    link.searchParams.set('token', token);
    const subject = purpose === 'verify' ? 'Verify your Spartan Vibe email' : 'Reset your Spartan Vibe password';
    const action = purpose === 'verify' ? 'verify your email address' : 'choose a new password';
    const lifetime = purpose === 'verify' ? '24 hours' : '30 minutes';
    try {
      await mailService.send({
        to: user.email, subject, purpose,
        text: `Open this link to ${action}:\n${link.href}\n\nThis link expires in ${lifetime} and can only be used once. If you did not request it, ignore it.\n\nSpartan Vibe does not verify student enrollment or connect to SJSU authentication.`,
        link: link.href, createdAt: new Date(now()).toISOString(),
      });
      // Activate only after a successful send. A failed resend leaves the previous link valid.
      transaction(db, () => {
        if (!db.prepare('SELECT 1 FROM users WHERE id = ? AND deleted_at IS NULL').get(user.id)) return;
        db.prepare('DELETE FROM account_tokens WHERE user_id = ? AND purpose = ?').run(user.id, purpose);
        db.prepare('INSERT INTO account_tokens (token_hash, user_id, purpose, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
          .run(hashToken(token), user.id, purpose, now(), now() + TOKEN_LIFETIME[purpose]);
      });
      return result;
    } catch (error) {
      db.prepare('DELETE FROM account_mail_requests WHERE request_key = ? AND requested_at = ?').run(key, reservedAt);
      // Never log the adapter's error: a provider could include the message or token in it.
      throw new AccountError(503, 'Could not prepare the email. Please try again.', 'EMAIL_DELIVERY_FAILED');
    }
  }

  function findToken(token, purpose) {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
      throw new AccountError(400, 'This link is invalid, expired, or already used. Request a new link.', 'INVALID_ACCOUNT_TOKEN');
    }
    const row = db.prepare('SELECT * FROM account_tokens WHERE token_hash = ? AND purpose = ? AND expires_at > ?')
      .get(hashToken(token), purpose, now());
    if (!row) throw new AccountError(400, 'This link is invalid, expired, or already used. Request a new link.', 'INVALID_ACCOUNT_TOKEN');
    return row;
  }

  return {
    delivery: mailService.delivery,
    requestVerification(userId, ip) {
      const user = db.prepare('SELECT id, email, email_verified FROM users WHERE id = ? AND deleted_at IS NULL').get(userId);
      if (!user) throw new AccountError(401, 'Please sign in to continue.', 'AUTH_REQUIRED');
      if (!/^[^\s@]+@sjsu\.edu$/i.test(user.email)) {
        throw new AccountError(400, 'Activation requires an @sjsu.edu address. Register with your campus email.', 'INVALID_EMAIL');
      }
      return sendToken(user, 'verify', `verify:${userId}`, ip);
    },
    requestReset(email, ip) {
      if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new AccountError(400, 'Enter a valid email address.', 'INVALID_EMAIL');
      }
      const normalized = email.trim().toLowerCase();
      const user = db.prepare('SELECT id, email FROM users WHERE email = ? AND email_verified = 1').get(normalized);
      return sendToken(user, 'reset', `reset:${hashToken(normalized)}`, ip);
    },
    verify(token, acceptedRules) {
      if (acceptedRules !== true) {
        throw new AccountError(400, 'Accept the community rules to activate your account.', 'RULES_REQUIRED');
      }
      transaction(db, () => {
        const row = findToken(token, 'verify');
        db.prepare('UPDATE users SET email_verified = 1, rules_accepted_at = ? WHERE id = ?')
          .run(new Date(now()).toISOString(), row.user_id);
        db.prepare('DELETE FROM account_tokens WHERE user_id = ? AND purpose = ?').run(row.user_id, 'verify');
      });
    },
    async resetPassword(token, password) {
      findToken(token, 'reset');
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        throw new AccountError(400, 'Password must be 8–128 characters.', 'INVALID_PASSWORD');
      }
      const passwordHash = await hashPassword(password);
      return transaction(db, () => {
        // Recheck after asynchronous hashing: another request could have consumed the link.
        const row = findToken(token, 'reset');
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, row.user_id);
        db.prepare('DELETE FROM account_tokens WHERE user_id = ?').run(row.user_id);
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
        return row.user_id;
      });
    },
  };
}

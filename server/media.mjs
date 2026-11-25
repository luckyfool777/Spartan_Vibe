import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const LOCAL_MEDIA = /^\/api\/media\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/;
const FORMATS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export class MediaError extends Error {
  constructor(status, message, code) {
    super(message);
    this.name = 'MediaError';
    this.status = status;
    this.code = code;
  }
}

function requireValue(condition, status, message, code) {
  if (!condition) throw new MediaError(status, message, code);
}

/** Check the raster container itself rather than trusting its name or MIME header. */
function matchesFormat(body, mime) {
  if (mime === 'image/png') {
    return body.length >= 45 && body.subarray(0, 8).equals(PNG_SIGNATURE)
      && body.readUInt32BE(8) === 13 && body.toString('ascii', 12, 16) === 'IHDR'
      && body.readUInt32BE(16) > 0 && body.readUInt32BE(20) > 0
      && body.toString('ascii', body.length - 8, body.length - 4) === 'IEND';
  }
  if (mime === 'image/jpeg') {
    return body.length >= 20 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff
      && body[body.length - 2] === 0xff && body[body.length - 1] === 0xd9;
  }
  if (mime === 'image/webp') {
    return body.length >= 20 && body.toString('ascii', 0, 4) === 'RIFF'
      && body.toString('ascii', 8, 12) === 'WEBP' && body.readUInt32LE(4) + 8 === body.length
      && ['VP8 ', 'VP8L', 'VP8X'].includes(body.toString('ascii', 12, 16));
  }
  return false;
}

/**
 * Read at most 5 MiB. On an oversized request, discard subsequent bytes without
 * retaining them so the caller can still send a useful HTTP 413 response.
 */
function readImageBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let size = 0;
    function cleanup() {
      request.off('data', onData);
      request.off('end', onEnd);
      request.off('error', onError);
      request.off('aborted', onAborted);
    }
    function fail(error) {
      cleanup();
      request.resume();
      rejectBody(error);
    }
    function onData(chunk) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > MAX_IMAGE_BYTES) {
        fail(new MediaError(413, 'Images must be 5 MiB or smaller.', 'IMAGE_TOO_LARGE'));
        return;
      }
      chunks.push(bytes);
    }
    function onEnd() { cleanup(); resolveBody(Buffer.concat(chunks, size)); }
    function onError() { cleanup(); rejectBody(new MediaError(400, 'The image upload could not be read.', 'UPLOAD_INTERRUPTED')); }
    function onAborted() { cleanup(); rejectBody(new MediaError(400, 'The image upload was interrupted.', 'UPLOAD_INTERRUPTED')); }
    request.on('data', onData);
    request.once('end', onEnd);
    request.once('error', onError);
    request.once('aborted', onAborted);
  });
}

/**
 * Local storage adapter shared by post attachments and avatars. Files are private
 * application data, not public/ assets. Unreferenced uploads are retained for now;
 * a later cleanup task must first check both post and profile references.
 */
export function createMediaService({ db, dataDir, now = Date.now }) {
  const directory = resolve(dataDir, 'uploads');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  db.exec(`CREATE TABLE IF NOT EXISTS uploads (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mime TEXT NOT NULL CHECK(mime IN ('image/png', 'image/jpeg', 'image/webp')),
    size INTEGER NOT NULL CHECK(size > 0 AND size <= 5242880),
    filename TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_uploads_user ON uploads(user_id);`);

  function requireUser(userId) {
    requireValue(typeof userId === 'string' && Boolean(db.prepare('SELECT 1 FROM users WHERE id = ? AND deleted_at IS NULL').get(userId)),
      401, 'Please sign in to continue.', 'AUTH_REQUIRED');
  }

  const publicReference = db.prepare(`SELECT 1 FROM posts WHERE media_url = ? AND hidden_at IS NULL
    UNION ALL SELECT 1 FROM users WHERE avatar = ? AND deleted_at IS NULL LIMIT 1`);

  return {
    async upload(request, userId, hasSession) {
      requireUser(userId);
      const mime = String(request.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (!Object.hasOwn(FORMATS, mime)) {
        request.resume();
        throw new MediaError(415, 'Upload a PNG, JPEG, or WebP image.', 'UNSUPPORTED_IMAGE');
      }
      const declaredSize = request.headers['content-length'];
      if (declaredSize !== undefined) {
        requireValue(/^\d+$/.test(String(declaredSize)), 400, 'Invalid image size.', 'INVALID_IMAGE');
        if (Number(declaredSize) > MAX_IMAGE_BYTES) {
          request.resume();
          throw new MediaError(413, 'Images must be 5 MiB or smaller.', 'IMAGE_TOO_LARGE');
        }
      }
      const body = await readImageBody(request);
      requireValue(body.length > 0, 400, 'Choose an image to upload.', 'EMPTY_IMAGE');
      requireValue(matchesFormat(body, mime), 415, 'The file does not match a supported image format.', 'INVALID_IMAGE');
      const id = randomUUID();
      const filename = `${id}.${FORMATS[mime]}`;
      const filePath = join(directory, filename);
      let created = false;
      try {
        await writeFile(filePath, body, { flag: 'wx', mode: 0o600 });
        created = true;
        requireUser(userId);
        requireValue(hasSession(), 401, 'Please sign in to continue.', 'AUTH_REQUIRED');
        db.prepare('INSERT INTO uploads (id, user_id, mime, size, filename, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .run(id, userId, mime, body.length, filename, new Date(now()).toISOString());
      } catch (error) {
        // Never unlink a path when wx creation failed: that file is not ours.
        if (created) await unlink(filePath).catch(() => {});
        throw error;
      }
      return { id, url: `/api/media/${id}` };
    },

    async read(id, userId) {
      requireValue(typeof id === 'string' && UUID.test(id), 404, 'Image not found.', 'IMAGE_NOT_FOUND');
      const row = db.prepare('SELECT user_id, mime, filename FROM uploads WHERE id = ?').get(id);
      requireValue(row && Object.hasOwn(FORMATS, row.mime) && row.filename === `${id}.${FORMATS[row.mime]}`,
        404, 'Image not found.', 'IMAGE_NOT_FOUND');
      const url = '/api/media/' + id;
      const readable = () => row.user_id === userId || Boolean(publicReference.get(url, url));
      requireValue(readable(), 404, 'Image not found.', 'IMAGE_NOT_FOUND');
      try {
        const body = await readFile(join(directory, row.filename));
        requireValue(readable(), 404, 'Image not found.', 'IMAGE_NOT_FOUND');
        return { body, mime: row.mime };
      } catch (error) {
        if (error.code === 'ENOENT') throw new MediaError(404, 'Image not found.', 'IMAGE_NOT_FOUND');
        throw error;
      }
    },

    validateReference(url, userId) {
      requireUser(userId);
      const match = typeof url === 'string' ? url.match(LOCAL_MEDIA) : null;
      requireValue(match, 400, 'Choose a valid uploaded image.', 'INVALID_IMAGE_REFERENCE');
      const row = db.prepare('SELECT user_id FROM uploads WHERE id = ?').get(match[1]);
      requireValue(row, 404, 'Image not found.', 'IMAGE_NOT_FOUND');
      requireValue(row.user_id === userId, 403, 'Use an image uploaded by your own account.', 'IMAGE_NOT_OWNED');
      return url;
    },
  };
}

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export function openDatabase(dataDir, { inMemory = false } = {}) {
  if (!inMemory) mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(inMemory ? ':memory:' : join(dataDir, 'spartan-vibe.sqlite'));
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL COLLATE NOCASE,
      display_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      avatar TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      email_verified INTEGER NOT NULL DEFAULT 0 CHECK(email_verified IN (0, 1)),
      rules_accepted_at TEXT,
      deleted_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS account_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      purpose TEXT NOT NULL CHECK(purpose IN ('verify', 'reset')),
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      UNIQUE(user_id, purpose)
    );
    CREATE TABLE IF NOT EXISTS account_mail_requests (
      request_key TEXT PRIMARY KEY,
      requested_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS interests (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES categories(id),
      PRIMARY KEY(user_id, category_id)
    );
    CREATE TABLE IF NOT EXISTS rating_subjects (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES categories(id),
      name TEXT NOT NULL COLLATE NOCASE,
      UNIQUE(category_id, name)
    );
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES categories(id),
      author_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('text', 'poll', 'image', 'link')),
      media_url TEXT,
      link_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT,
      expires_at TEXT,
      poll_question TEXT,
      ballot_kind TEXT CHECK(ballot_kind IS NULL OR (type = 'poll' AND ballot_kind = 'battle')),
      rating_subject_id TEXT REFERENCES rating_subjects(id) CHECK(rating_subject_id IS NULL OR type = 'text'),
      hidden_at TEXT,
      is_closed INTEGER NOT NULL DEFAULT 0 CHECK(is_closed IN (0, 1))
    );
    CREATE TABLE IF NOT EXISTS ratings (
      subject_id TEXT NOT NULL REFERENCES rating_subjects(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      score INTEGER NOT NULL CHECK(score BETWEEN 1 AND 5 AND typeof(score) = 'integer'),
      PRIMARY KEY(subject_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS rating_activity (
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      last_at TEXT NOT NULL,
      PRIMARY KEY(post_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS poll_options (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      position INTEGER NOT NULL,
      UNIQUE(post_id, id)
    );
    CREATE TABLE IF NOT EXISTS poll_votes (
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      option_id TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY(post_id, user_id),
      FOREIGN KEY(post_id, option_id) REFERENCES poll_options(post_id, id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS post_votes (
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      direction INTEGER NOT NULL CHECK(direction IN (-1, 1)),
      PRIMARY KEY(post_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES users(id),
      parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      hidden_at TEXT
    );
    CREATE TABLE IF NOT EXISTS comment_votes (
      comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      direction INTEGER NOT NULL CHECK(direction IN (-1, 1)),
      PRIMARY KEY(comment_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS saved_posts (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      PRIMARY KEY(user_id, post_id)
    );
    CREATE TABLE IF NOT EXISTS participation (
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK(kind IN ('poll', 'comment')),
      last_at TEXT NOT NULL,
      PRIMARY KEY(post_id, user_id, kind)
    );
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      reporter_id TEXT NOT NULL REFERENCES users(id),
      reason TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      UNIQUE(post_id, reporter_id)
    );
    CREATE TABLE IF NOT EXISTS app_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at);
    CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
    CREATE INDEX IF NOT EXISTS idx_participation_post_date ON participation(post_id, last_at);
    CREATE INDEX IF NOT EXISTS idx_account_tokens_expiry ON account_tokens(expires_at);
  `);
  const postColumns = db.prepare('PRAGMA table_info(posts)').all().map(column => column.name);
  if (!postColumns.includes('poll_question')) {
    db.exec('ALTER TABLE posts ADD COLUMN poll_question TEXT');
  }
  if (!postColumns.includes('ballot_kind')) {
    db.exec("ALTER TABLE posts ADD COLUMN ballot_kind TEXT CHECK(ballot_kind IS NULL OR (type = 'poll' AND ballot_kind = 'battle'))");
  }
  if (!postColumns.includes('rating_subject_id')) {
    db.exec("ALTER TABLE posts ADD COLUMN rating_subject_id TEXT REFERENCES rating_subjects(id) CHECK(rating_subject_id IS NULL OR type = 'text')");
  }
  if (!postColumns.includes('hidden_at')) db.exec('ALTER TABLE posts ADD COLUMN hidden_at TEXT');
  if (!postColumns.includes('updated_at')) db.exec('ALTER TABLE posts ADD COLUMN updated_at TEXT');
  if (!db.prepare('PRAGMA table_info(comments)').all().some(column => column.name === 'hidden_at')) {
    db.exec('ALTER TABLE comments ADD COLUMN hidden_at TEXT');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_posts_rating_subject ON posts(rating_subject_id)');
  if (!db.prepare('PRAGMA table_info(users)').all().some(column => column.name === 'rules_accepted_at')) {
    db.exec('ALTER TABLE users ADD COLUMN rules_accepted_at TEXT');
  }
  if (!db.prepare('PRAGMA table_info(users)').all().some(column => column.name === 'deleted_at')) {
    db.exec('ALTER TABLE users ADD COLUMN deleted_at TEXT');
  }
  if (db.prepare('PRAGMA user_version').get().user_version < 3) {
    transaction(db, () => db.exec(`
      WITH RECURSIVE threads(id, root_id, depth) AS (
        SELECT id, id, 0 FROM comments WHERE parent_id IS NULL
        UNION ALL
        SELECT child.id, threads.root_id, threads.depth + 1
        FROM comments child JOIN threads ON child.parent_id = threads.id AND threads.depth < 5
      )
      UPDATE comments SET parent_id = threads.root_id
      FROM threads WHERE comments.id = threads.id AND threads.depth > 1;
      PRAGMA user_version = 3;
    `));
  }
  if (db.prepare('PRAGMA user_version').get().user_version < 4) {
    transaction(db, () => db.exec(`
      CREATE TABLE moderation_reports (
        id TEXT PRIMARY KEY,
        post_id TEXT NOT NULL,
        comment_id TEXT,
        reporter_id TEXT NOT NULL REFERENCES users(id),
        reason TEXT NOT NULL,
        details TEXT NOT NULL,
        excerpt TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'dismissed', 'hidden')),
        reviewer_id TEXT REFERENCES users(id),
        reviewed_at TEXT,
        note TEXT
      );
      INSERT INTO moderation_reports (id, post_id, reporter_id, reason, details, excerpt, created_at)
      SELECT r.id, r.post_id, r.reporter_id, r.reason, r.details, p.title, r.created_at
      FROM reports r JOIN posts p ON p.id = r.post_id;
      DROP TABLE reports;
      ALTER TABLE moderation_reports RENAME TO reports;
      CREATE UNIQUE INDEX idx_open_topic_report ON reports(post_id, reporter_id)
        WHERE status = 'pending' AND comment_id IS NULL;
      CREATE UNIQUE INDEX idx_open_comment_report ON reports(comment_id, reporter_id)
        WHERE status = 'pending' AND comment_id IS NOT NULL;
      CREATE INDEX idx_moderation_queue ON reports(status, created_at);
      PRAGMA user_version = 4;
    `));
  }
  return db;
}

/** Synchronous SQLite writes cannot interleave while this callback runs. */
export function transaction(db, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = operation();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

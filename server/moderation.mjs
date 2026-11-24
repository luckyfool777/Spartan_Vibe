import { randomUUID } from 'node:crypto';
import { transaction } from './database.mjs';

// A hidden top-level comment also takes its replies out of public conversations.
export const visibleComment = 'c.hidden_at IS NULL AND (c.parent_id IS NULL OR parent.hidden_at IS NULL)';

export function createModeration(db, now) {
  const readComment = db.prepare(`SELECT c.* FROM comments c
    LEFT JOIN comments parent ON parent.id = c.parent_id
    WHERE c.post_id = ? AND c.id = ? AND ${visibleComment}`);
  const insertReport = db.prepare(`INSERT INTO reports
    (id, post_id, comment_id, reporter_id, reason, details, excerpt, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`);
  const reports = db.prepare(`SELECT r.id, r.post_id AS postId, r.comment_id AS commentId, r.reason,
    r.details, r.excerpt, r.status, r.created_at AS createdAt, r.reviewed_at AS reviewedAt, r.note,
    u.display_name AS reporterName, reviewer.display_name AS reviewerName
    FROM reports r JOIN users u ON u.id = r.reporter_id
    LEFT JOIN users reviewer ON reviewer.id = r.reviewer_id
    WHERE r.status = ? ORDER BY r.created_at DESC, r.id LIMIT 100`);
  const anyResolved = db.prepare(`SELECT r.id, r.post_id AS postId, r.comment_id AS commentId, r.reason,
    r.details, r.excerpt, r.status, r.created_at AS createdAt, r.reviewed_at AS reviewedAt, r.note,
    u.display_name AS reporterName, reviewer.display_name AS reviewerName
    FROM reports r JOIN users u ON u.id = r.reporter_id
    LEFT JOIN users reviewer ON reviewer.id = r.reviewer_id
    WHERE r.status <> 'pending' ORDER BY r.reviewed_at DESC, r.id LIMIT 100`);

  function syncCommentParticipation(postId) {
    db.prepare("DELETE FROM participation WHERE post_id = ? AND kind = 'comment'").run(postId);
    db.prepare(`INSERT INTO participation (post_id, user_id, kind, last_at)
      SELECT c.post_id, c.author_id, 'comment', MAX(c.created_at)
      FROM comments c LEFT JOIN comments parent ON parent.id = c.parent_id
      WHERE c.post_id = ? AND ${visibleComment} GROUP BY c.author_id`).run(postId);
  }

  function queue(status) {
    return status === 'resolved' ? anyResolved.all() : reports.all('pending');
  }

  return {
    readComment: (postId, commentId) => readComment.get(postId, commentId),
    syncCommentParticipation,
    queue,
    report(post, comment, userId, reason, details) {
      const excerpt = (comment ? comment.content : post.title).slice(0, 300);
      return insertReport.run(randomUUID(), post.id, comment?.id ?? null, userId, reason, details, excerpt, new Date(now()).toISOString()).changes > 0;
    },
    review(id, userId, decision, note) {
      return transaction(db, () => {
        const report = db.prepare("SELECT * FROM reports WHERE id = ? AND status = 'pending'").get(id);
        if (!report) return false;
        const time = new Date(now()).toISOString();
        const status = decision === 'hide' ? 'hidden' : 'dismissed';
        if (decision === 'hide') {
          if (report.comment_id) {
            db.prepare('UPDATE comments SET hidden_at = COALESCE(hidden_at, ?) WHERE id = ? AND post_id = ?')
              .run(time, report.comment_id, report.post_id);
            syncCommentParticipation(report.post_id);
          } else {
            db.prepare('UPDATE posts SET hidden_at = COALESCE(hidden_at, ?) WHERE id = ?').run(time, report.post_id);
          }
        }
        db.prepare('UPDATE reports SET status = ?, reviewer_id = ?, reviewed_at = ?, note = ? WHERE id = ?')
          .run(status, userId, time, note, id);
        return true;
      });
    },
  };
}

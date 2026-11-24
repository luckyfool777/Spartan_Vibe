import { transaction } from './database.mjs';

// Local catalog fixtures. Stable IDs let different discussions share one aggregate.
const catalog = [
  ['dining-commons', 'sjsu_housing_food', 'Dining Commons'],
  ['student-union-food-court', 'sjsu_housing_food', 'Student Union Food Court'],
  ['north-garage', 'sjsu_parking', 'North Garage'],
  ['south-garage', 'sjsu_parking', 'South Garage'],
  ['west-garage', 'sjsu_parking', 'West Garage'],
];

export function createRatings(db, now) {
  const insertSubject = db.prepare('INSERT OR IGNORE INTO rating_subjects (id, category_id, name) VALUES (?, ?, ?)');
  transaction(db, () => catalog.forEach(subject => insertSubject.run(...subject)));

  const subjectQuery = `SELECT s.id, s.category_id AS categoryId, s.name,
    AVG(r.score) AS average, COUNT(r.user_id) AS ratingCount
    FROM rating_subjects s LEFT JOIN ratings r ON r.subject_id = s.id`;
  const readSubjects = db.prepare(subjectQuery +
    ' GROUP BY s.id ORDER BY s.category_id, average DESC, ratingCount DESC, s.name COLLATE NOCASE, s.id');
  const readSubject = db.prepare(subjectQuery + ' WHERE s.id = ? GROUP BY s.id');
  const readScore = db.prepare('SELECT score FROM ratings WHERE subject_id = ? AND user_id = ?');
  const saveScore = db.prepare(`INSERT INTO ratings (subject_id, user_id, score) VALUES (?, ?, ?)
    ON CONFLICT(subject_id, user_id) DO UPDATE SET score = excluded.score
    WHERE ratings.score <> excluded.score`);
  const markActivity = db.prepare(`INSERT INTO rating_activity (post_id, user_id, last_at) VALUES (?, ?, ?)
    ON CONFLICT(post_id, user_id) DO UPDATE SET last_at = excluded.last_at`);

  return {
    list: () => readSubjects.all(),
    subject: id => readSubject.get(id),
    summary(id, userId) {
      return { ...readSubject.get(id), userScore: readScore.get(id, userId)?.score ?? null };
    },
    save(subjectId, postId, userId, score) {
      transaction(db, () => {
        // A duplicate submission is a no-op, including for weekly participation.
        if (saveScore.run(subjectId, userId, score).changes) {
          markActivity.run(postId, userId, new Date(now()).toISOString());
        }
      });
    },
  };
}

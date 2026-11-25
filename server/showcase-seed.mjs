import { transaction } from './database.mjs';

const DAY = 86_400_000;

/** Add fictional participation only to the disposable showcase database. */
export function seedShowcase(db, now) {
  transaction(db, () => {
    const recently = new Date(now - 45 * 60_000).toISOString();
    const yesterday = new Date(now - DAY).toISOString();
    const twoDaysAgo = new Date(now - 2 * DAY).toISOString();
    const ballot = 'sample-parking-poll';
    const choices = db.prepare('SELECT id FROM poll_options WHERE post_id = ? ORDER BY position').all(ballot);
    const participants = ['demo-skye', 'demo-hoang', 'demo-jingfu', 'demo-meron'];
    const vote = db.prepare('INSERT INTO poll_votes (post_id, user_id, option_id, updated_at) VALUES (?, ?, ?, ?)');
    const activity = db.prepare('INSERT INTO participation (post_id, user_id, kind, last_at) VALUES (?, ?, ?, ?)');
    db.prepare('UPDATE posts SET created_at = ?, expires_at = ?, is_closed = 1 WHERE id = ?').run(twoDaysAgo, recently, ballot);
    [0, 1, 1, 2].forEach((choice, index) => {
      vote.run(ballot, participants[index], choices[choice].id, yesterday);
      activity.run(ballot, participants[index], 'poll', yesterday);
    });

    const battle = 'showcase-study-battle';
    db.prepare(`INSERT INTO posts (id, category_id, author_id, title, content, type, created_at, expires_at, poll_question, ballot_kind)
      VALUES (?, 'sjsu_campus', ?, ?, ?, 'poll', ?, ?, ?, 'battle')`)
      .run(battle, participants[1], 'Pick a group study spot', 'A sample head-to-head vote for the next study session.',
        yesterday, new Date(now + DAY).toISOString(), 'Where should we meet?');
    const insertChoice = db.prepare('INSERT INTO poll_options (id, post_id, text, position) VALUES (?, ?, ?, ?)');
    insertChoice.run('showcase-battle-library', battle, 'MLK Library', 0);
    insertChoice.run('showcase-battle-union', battle, 'Student Union', 1);
    vote.run(battle, participants[0], 'showcase-battle-library', recently);
    vote.run(battle, participants[2], 'showcase-battle-union', recently);
    activity.run(battle, participants[0], 'poll', recently);
    activity.run(battle, participants[2], 'poll', recently);

    const insertRatingTopic = db.prepare(`INSERT INTO posts
      (id, category_id, author_id, title, content, type, created_at, rating_subject_id)
      VALUES (?, ?, ?, ?, ?, 'text', ?, ?)`);
    const score = db.prepare('INSERT INTO ratings (subject_id, user_id, score) VALUES (?, ?, ?)');
    const rateOn = db.prepare('INSERT INTO rating_activity (post_id, user_id, last_at) VALUES (?, ?, ?)');
    for (const item of [
      { id: 'showcase-north-garage', category: 'sjsu_parking', title: 'North Garage for early classes', subject: 'north-garage',
        description: 'How has the garage worked for your morning commute?', values: [4, 4, 5] },
      { id: 'showcase-south-garage', category: 'sjsu_parking', title: 'South Garage between classes', subject: 'south-garage',
        description: 'Share your experience finding a spot around midday.', values: [3, 4] },
      { id: 'showcase-dining-commons', category: 'sjsu_housing_food', title: 'Lunch at Dining Commons', subject: 'dining-commons',
        description: 'How do the lunch options and lines compare on weekdays?', values: [4, 5] },
    ]) {
      insertRatingTopic.run(item.id, item.category, participants[0], item.title, item.description, yesterday, item.subject);
      item.values.forEach((value, index) => {
        score.run(item.subject, participants[index], value);
        rateOn.run(item.id, participants[index], recently);
      });
    }

    const parent = 'showcase-study-comment';
    const comment = db.prepare('INSERT INTO comments (id, post_id, author_id, parent_id, content, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    comment.run(parent, 'sample-study-spaces', participants[1], null, 'The upper floors of the MLK Library work well when I need a quiet afternoon.', recently);
    comment.run('showcase-study-reply', 'sample-study-spaces', participants[2], parent, 'Good tip. I like the Student Union when my group needs to talk.', new Date(now - 15 * 60_000).toISOString());
    activity.run('sample-study-spaces', participants[1], 'comment', recently);
    activity.run('sample-study-spaces', participants[2], 'comment', new Date(now - 15 * 60_000).toISOString());
  });
}

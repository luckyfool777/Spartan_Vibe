import { randomUUID } from 'node:crypto';
import { hashPassword } from './auth.mjs';
import { transaction } from './database.mjs';

export const DEMO_PASSWORD = 'SpartanDemo2026!';

const categories = [
  ['sjsu_campus', 'Campus Life', 'Campus conversations and everyday questions', 'Find study spaces, campus events, and practical advice from fellow Spartans.', '🏛️'],
  ['sjsu_parking', 'Parking', 'Garages, transit, and commuter tips', 'Talk about parking, VTA, and getting to campus.', '🚗'],
  ['sjsu_academics', 'Academics', 'Classes, study groups, and learning', 'Share course planning and study tips. Respect academic integrity.', '📚'],
  ['sjsu_housing_food', 'Dining & Housing', 'Campus food and housing conversations', 'Discuss dining options, housing, and everyday campus life.', '🧋'],
  ['sjsu_career_tech', 'Careers & Tech', 'Internships, career fairs, and projects', 'Exchange career preparation advice and project ideas.', '💼'],
  ['sjsu_memes', 'Memes', 'A lighter side of campus life', 'Keep campus humor friendly and respectful.', '🐿️'],
];

/** Development fixtures only; votes and member counts are never fabricated. */
export async function seedDatabase(db, now, { showcase = false } = {}) {
  if (db.prepare("SELECT value FROM app_metadata WHERE key = 'seed_version'").get()) return;
  const passwordHash = showcase ? 'disabled' : await hashPassword(DEMO_PASSWORD);
  const timestamp = new Date(now).toISOString();
  transaction(db, () => {
    const insertUser = db.prepare(`INSERT INTO users
      (id, username, display_name, email, password_hash, avatar, bio, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    const samples = [['skye', 'Skye', 'Riley', 'riley'], ['hoang', 'Hoang', 'Jordan', 'jordan'], ['jingfu', 'Jingfu', 'Casey', 'casey'], ['meron', 'Meron', 'Avery', 'avery']];
    for (const [account, localName, publicName, publicUsername] of samples) {
      const username = showcase ? publicUsername : account;
      const displayName = showcase ? publicName : localName;
      insertUser.run(`demo-${account}`, username, displayName, `${username}@example.test`, passwordHash,
        displayName[0], showcase ? 'Fictional showcase profile' : 'Development sample account', timestamp);
    }
    const insertCategory = db.prepare('INSERT INTO categories (id, name, tagline, description, icon) VALUES (?, ?, ?, ?, ?)');
    categories.forEach(category => insertCategory.run(...category));
    const samplePosts = [
      ['sample-study-spaces', 'sjsu_campus', 'skye', 'Where do you study between classes?',
        'I have a two-hour gap near Tower Hall. Which quiet spaces do you recommend?', 'text'],
      ['sample-parking-poll', 'sjsu_parking', 'hoang', 'How do you usually get to SJSU?',
        'Let’s compare our campus commutes. Choose the option you use most often.', 'poll'],
      ['sample-study-group', 'sjsu_academics', 'jingfu', 'Tips for planning a software engineering team project?',
        'Our group is breaking a project into small milestones. What has helped your team stay on track?', 'text'],
      ['sample-dining-poll', 'sjsu_housing_food', 'meron', 'What matters most when choosing a campus lunch spot?',
        'A quick question for anyone grabbing lunch between lectures.', 'poll'],
    ];
    const insertPost = db.prepare(`INSERT INTO posts
      (id, category_id, author_id, title, content, type, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    samplePosts.forEach(([id, categoryId, author, title, content, type], index) => {
      insertPost.run(id, categoryId, `demo-${author}`, title, content, type,
        new Date(now - (index + 1) * 3600000).toISOString(), type === 'poll' ? new Date(now + 7 * 86400000).toISOString() : null);
      if (type === 'poll') {
        const labels = id === 'sample-parking-poll'
          ? ['Drive and park', 'VTA or bus', 'Walk or bike', 'Carpool']
          : ['Price', 'Short lines', 'Food variety', 'Location'];
        labels.forEach((label, position) => db.prepare('INSERT INTO poll_options (id, post_id, text, position) VALUES (?, ?, ?, ?)')
          .run(randomUUID(), id, label, position));
      }
    });
    db.prepare("INSERT INTO app_metadata (key, value) VALUES ('seed_version', '1')").run();
  });
}

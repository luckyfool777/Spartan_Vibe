import test from 'node:test';
import assert from 'node:assert/strict';
import { orderFeed } from '../src/lib/feed.ts';

const posts = [
  { id: 'old-active', phalanxId: 'parking', createdAt: '2026-10-05T00:00:00Z', participantCount: 5, weeklyParticipantCount: 5, upvotes: 1, downvotes: 0 },
  { id: 'new-active', phalanxId: 'parking', createdAt: '2026-11-21T00:00:00Z', participantCount: 5, weeklyParticipantCount: 5, upvotes: 0, downvotes: 0 },
  { id: 'top-global', phalanxId: 'dining', createdAt: '2026-10-01T00:00:00Z', participantCount: 30, weeklyParticipantCount: 1, upvotes: 0, downvotes: 0 },
  { id: 'liked-only', phalanxId: 'campus', createdAt: '2026-11-23T00:00:00Z', participantCount: 0, weeklyParticipantCount: 0, upvotes: 40, downvotes: 0 },
];
const ids = entries => entries.map(post => post.id);

test('week ranks actual participants on old posts and prefers the newer post on a tie', () => {
  assert.deepEqual(ids(orderFeed(posts, 'weekly')), ['new-active', 'old-active', 'top-global', 'liked-only']);
  assert.deepEqual(ids(orderFeed(posts, 'hot')), ['top-global', 'new-active', 'old-active', 'liked-only']);
});

test('recommendations alternate, skip duplicates, and continue from the nonempty list', () => {
  assert.deepEqual(ids(orderFeed(posts, 'recommended', ['parking'])), ['new-active', 'top-global', 'old-active', 'liked-only']);
  assert.deepEqual(ids(orderFeed(posts, 'recommended')), ids(orderFeed(posts, 'hot')));
  assert.deepEqual(ids(orderFeed(posts, 'recommended', ['no-matches'])), ids(orderFeed(posts, 'hot')));
});

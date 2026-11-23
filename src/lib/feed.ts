import type { Post } from '../types';

export type FeedSort = 'new' | 'hot' | 'weekly' | 'recommended' | 'top' | 'polls';

function newest(a: Post, b: Post) {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id);
}

function overall(a: Post, b: Post) {
  return (b.participantCount ?? 0) - (a.participantCount ?? 0) || newest(a, b);
}

function weekly(a: Post, b: Post) {
  return (b.weeklyParticipantCount ?? 0) - (a.weeklyParticipantCount ?? 0) || newest(a, b);
}

export function orderFeed(posts: Post[], sort: FeedSort, interests: string[] = []) {
  const ordered = [...posts];
  if (sort === 'hot') return ordered.sort(overall);
  if (sort === 'weekly') return ordered.sort(weekly);
  if (sort === 'top') return ordered.sort((a, b) => (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes) || newest(a, b));
  if (sort !== 'recommended') return ordered.sort(newest);

  const global = ordered.sort(overall);
  if (interests.length === 0) return global;
  const preferred = posts.filter(post => interests.includes(post.phalanxId)).sort(weekly);
  const merged: Post[] = [];
  const seen = new Set<string>();
  let nextPreferred = 0;
  let nextGlobal = 0;

  while (nextPreferred < preferred.length || nextGlobal < global.length) {
    while (nextPreferred < preferred.length && seen.has(preferred[nextPreferred].id)) nextPreferred++;
    if (nextPreferred < preferred.length) {
      const post = preferred[nextPreferred++];
      merged.push(post);
      seen.add(post.id);
    }
    while (nextGlobal < global.length && seen.has(global[nextGlobal].id)) nextGlobal++;
    if (nextGlobal < global.length) {
      const post = global[nextGlobal++];
      merged.push(post);
      seen.add(post.id);
    }
  }
  return merged;
}

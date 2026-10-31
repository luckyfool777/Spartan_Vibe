import type { CreatePostInput, Phalanx, Post, RegisterInput, UserProfile } from './types';

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

// Cookies carry the session. Passwords and access tokens never go to localStorage.
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(data?.error || 'The request could not be completed. Please try again.', response.status);
    if (!data) throw new ApiError('The API returned an invalid response. Check that the backend is running.', 502);
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError('Cannot reach Spartan Vibe. Check your connection and try again.', 0);
  } finally {
    window.clearTimeout(timeout);
  }
}

export interface AppState {
  posts: Post[];
  phalanxes: Phalanx[];
  user: UserProfile;
}

export const api = {
  session: () => request<{ user: UserProfile | null }>('/session'),
  state: () => request<AppState>('/state'),
  login: (username: string, password: string) => request<{ user: UserProfile }>('/auth/login', 'POST', { username, password }),
  register: (input: RegisterInput) => request<{ user: UserProfile }>('/auth/register', 'POST', input),
  logout: () => request('/auth/logout', 'POST', {}),
  createPost: (input: CreatePostInput) => request<{ post: Post }>('/posts', 'POST', input),
  deletePost: (id: string) => request(`/posts/${encodeURIComponent(id)}`, 'DELETE'),
  votePoll: (id: string, optionId: string) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/poll-vote`, 'PUT', { optionId }),
  votePost: (id: string, direction: number) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/vote`, 'PUT', { direction }),
  addComment: (id: string, parentId: string | null, content: string) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/comments`, 'POST', { parentId, content }),
  voteComment: (id: string, commentId: string, direction: number) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}/vote`, 'PUT', { direction }),
  savePost: (id: string, saved: boolean) => request<{ user: UserProfile }>(`/posts/${encodeURIComponent(id)}/saved`, 'PUT', { saved }),
  interests: (categoryIds: string[]) => request<{ user: UserProfile }>('/interests', 'PUT', { categoryIds }),
  profile: (input: { displayName: string; bio?: string; avatar?: string }) => request<{ user: UserProfile }>('/profile', 'PATCH', input),
  report: (id: string, reason: string, details?: string) => request(`/posts/${encodeURIComponent(id)}/reports`, 'POST', { reason, details }),
};

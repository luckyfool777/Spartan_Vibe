import type { CreatePostInput, EditPostInput, ModerationReport, Phalanx, Post, RatingSubject, RegisterInput, UserProfile } from './types';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

// Cookies carry the session. Passwords and access tokens never go to localStorage.
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12_000);
  const file = body instanceof File ? body : null;
  try {
    const response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': file?.type || 'application/json' },
      body: file ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(data?.error || 'The request could not be completed. Please try again.', response.status, data?.code);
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
  ratingSubjects: RatingSubject[];
  user: UserProfile;
}

export type RegistrationResult = { user: UserProfile } | { user: null; message: string };

export interface PublicProfile {
  displayName: string;
  avatar: string;
  joinedAt: string;
  topics: { id: string; title: string; createdAt: string }[];
}

export const api = {
  session: () => request<{ user: UserProfile | null; showcase?: boolean; emailVerification?: boolean; courseDemo?: boolean; firebaseAuth?: boolean }>('/session'),
  state: () => request<AppState>('/state'),
  browse: () => request<Omit<AppState, 'user'>>('/browse'),
  login: (username: string, password: string) => request<{ user: UserProfile }>('/auth/login', 'POST', { username, password }),
  register: (input: RegisterInput) => request<RegistrationResult>('/auth/register', 'POST', input),
  logout: () => request('/auth/logout', 'POST', {}),
  closeAccount: (password?: string) => request('/profile', 'DELETE', { confirm: true, password }),
  publicProfile: (username: string) => request<{ profile: PublicProfile }>('/profiles/' + encodeURIComponent(username)),
  requestVerification: () => request<{ message: string }>('/auth/request-verification', 'POST', {}),
  resendFirebaseVerification: (email: string, password: string) => request<{ message: string }>('/auth/request-verification', 'POST', { email, password }),
  forgotPassword: (email: string) => request<{ message: string }>('/auth/forgot-password', 'POST', { email }),
  verifyEmail: (token: string) => request('/auth/verify-email', 'POST', { token, acceptedRules: true }),
  resetPassword: (token: string, password: string) => request('/auth/reset-password', 'POST', { token, password }),
  createPost: (input: CreatePostInput) => request<{ post: Post }>('/posts', 'POST', input),
  editPost: (id: string, input: EditPostInput) => request<{ post: Post }>('/posts/' + encodeURIComponent(id), 'PATCH', input),
  uploadImage: (file: File) => request<{ id: string; url: string }>('/uploads', 'POST', file),
  ratePost: (id: string, score: number) => request<{ post: Post; ratingSubjects: RatingSubject[] }>('/posts/' + encodeURIComponent(id) + '/rating', 'PUT', { score }),
  deletePost: (id: string) => request(`/posts/${encodeURIComponent(id)}`, 'DELETE'),
  votePoll: (id: string, optionId: string) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/poll-vote`, 'PUT', { optionId }),
  votePost: (id: string, direction: number) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/vote`, 'PUT', { direction }),
  addComment: (id: string, parentId: string | null, content: string) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/comments`, 'POST', { parentId, content }),
  editComment: (id: string, commentId: string, content: string) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}`, 'PATCH', { content }),
  deleteComment: (id: string, commentId: string) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}`, 'DELETE'),
  voteComment: (id: string, commentId: string, direction: number) => request<{ post: Post }>(`/posts/${encodeURIComponent(id)}/comments/${encodeURIComponent(commentId)}/vote`, 'PUT', { direction }),
  savePost: (id: string, saved: boolean) => request<{ user: UserProfile }>(`/posts/${encodeURIComponent(id)}/saved`, 'PUT', { saved }),
  interests: (categoryIds: string[]) => request<{ user: UserProfile }>('/interests', 'PUT', { categoryIds }),
  profile: (input: { displayName: string; bio?: string; avatar?: string }) => request<{ user: UserProfile }>('/profile', 'PATCH', input),
  report: (id: string, reason: string, details?: string, commentId?: string) => request(`/posts/${encodeURIComponent(id)}/reports`, 'POST', { reason, details, commentId }),
  reportQueue: (status: 'pending' | 'resolved') => request<{ reports: ModerationReport[] }>('/moderation/reports?status=' + status),
  reviewReport: (id: string, decision: 'hide' | 'dismiss', note: string) => request('/moderation/reports/' + encodeURIComponent(id), 'PATCH', { decision, note }),
};
